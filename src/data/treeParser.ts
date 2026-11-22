import { normalizeTreeInput } from '../shared/tree-movement';
import { glossParts, refineDictionaryAttachments } from '../shared/tree-udpipe';
import { lookupDictionary } from '../shared/dictionary';
import { offlineGroupReady } from './offline';
import { loadCachedRuntimeResources } from './runtimeResources';
import { dependencyModelInput, drawInstalledDependency, drawModelCcg, drawModelConstituency, type TreeDiagram, type TreeForm } from '../shared/tree';

function charniakRetryInput(source: string) {
  if (!/[“”‘’[\]{}]/u.test(source)) return source;
  return source.replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/[[\]{}]/gu, ' $& ').replace(/\s+/gu, ' ').trim();
}

type ModelConverter = (source: string, output: string, form: TreeForm) => TreeDiagram;
type Engine = { pack: string; script: string; convert: ModelConverter; requires?: string; retryInput?: (source: string) => string };
const engines: Record<'dependency' | 'constituency' | 'ccg', Engine[]> = {
  dependency: [{ pack: 'tree-parser', script: 'worker-v1', convert: drawInstalledDependency }],
  constituency: [
    { pack: 'tree-stanza', script: 'stanza-v1', convert: drawModelConstituency, requires: 'tree-parser' },
    { pack: 'tree-constituency', script: 'constituency-v1', convert: drawModelConstituency, retryInput: charniakRetryInput },
  ],
  ccg: [{ pack: 'tree-hol-ccg', script: 'hol-ccg-v1', convert: drawModelCcg }],
};

function engineFamily(form: TreeForm) {
  return form === 'dependency' || form === 'ccg' ? form : 'constituency';
}

function requestParse(worker: Worker, source: string, signal: AbortSignal, deadline: number) {
  return new Promise<string>((resolve, reject) => {
    signal.throwIfAborted();
    const remaining = deadline - performance.now();
    if (remaining <= 0) { reject(new Error('TREE_MODEL')); return; }
    const timeout = setTimeout(fail, remaining);
    function finish() {
      clearTimeout(timeout);
      worker.removeEventListener('message', receive);
      worker.removeEventListener('error', fail);
      worker.removeEventListener('messageerror', fail);
      signal.removeEventListener('abort', fail);
    }
    function fail() { finish(); reject(new Error('TREE_MODEL')); }
    function receive(event: MessageEvent<unknown>) {
      if (typeof event.data !== 'string') { fail(); return; }
      finish();
      resolve(event.data);
    }
    worker.addEventListener('message', receive);
    worker.addEventListener('error', fail);
    worker.addEventListener('messageerror', fail);
    signal.addEventListener('abort', fail, { once: true });
    try { worker.postMessage(source); } catch { fail(); }
  });
}

export function createTreeParser() {
  let active: { worker: Worker; engine: Engine; lifetime: AbortController; pending?: boolean; last?: { source: string; output: string } } | undefined;
  const dispose = (keep?: TreeForm) => {
    if (!active || (keep && engines[engineFamily(keep)].includes(active.engine))) return;
    const { worker, lifetime } = active;
    active = undefined;
    lifetime.abort();
    worker.terminate();
  };

  return {
    dispose,
    async parse(text: string, signal: AbortSignal, form: TreeForm) {
      const available = engines[engineFamily(form)];
      const source = normalizeTreeInput(text).trim();
      const dependency = form === 'dependency';
      if (!source || source.length > (dependency ? 8192 : 4096) || source.split(/\s+/u).length > (dependency ? 200 : 120)
          || /\p{C}/u.test(source.replace(/[\t\r\n]/gu, '')) || (!dependency && /[<>]/u.test(source))) return;
      if (signal.aborted) return;
      try { await loadCachedRuntimeResources(); } catch { return; }
      for (const engine of available) {
        if (signal.aborted) return;
        let worker: Worker | undefined;
        try {
          if (!await offlineGroupReady(engine.pack) || (engine.requires && !await offlineGroupReady(engine.requires))) continue;
          if (signal.aborted) return;
          if (active?.engine !== engine || active.pending) {
            dispose();
            active = { worker: new Worker(`/tree-parser/${engine.script}.js`, { type: 'module' }), engine, lifetime: new AbortController() };
          }
          worker = active.worker;
          const request = AbortSignal.any([signal, active.lifetime.signal]);
          const finish = async (diagram: TreeDiagram) => {
            if (dependency) await refineDictionaryAttachments(diagram, () => offlineGroupReady('dictionary'), lookupDictionary);
            return request.aborted ? undefined : diagram;
          };
          if (active.last?.source === source) return finish(engine.convert(source, active.last.output, form));
          active.pending = true;
          const deadline = performance.now() + 12_000;
          let parsed = await requestParse(worker, dependency ? dependencyModelInput(source) : source, request, deadline);
          if (request.aborted) return;
          let diagram: TreeDiagram;
          try { diagram = engine.convert(source, parsed, form); }
          catch (error) {
            // Retry attached punctuation and validate against the original words.
            const gloss = dependency ? glossParts(source) : undefined;
            if (gloss) {
              const sections: string[] = [];
              for (const part of gloss) sections.push((await requestParse(worker, part, request, deadline)).trim());
              parsed = sections.join('\n\n');
            } else {
              const adjusted = engine.retryInput?.(source);
              if (!adjusted || adjusted === source) throw error;
              parsed = await requestParse(worker, adjusted, request, deadline);
            }
            if (request.aborted) return;
            diagram = engine.convert(source, parsed, form);
          }
          active.pending = false;
          active.last = { source, output: parsed };
          return finish(diagram);
        } catch {
          // A failed engine yields to the next installed engine or the rule parser.
          if (worker) {
            if (active?.worker !== worker) return;
            dispose();
          }
        }
      }
      if (!signal.aborted) dispose();
    },
  };
}
