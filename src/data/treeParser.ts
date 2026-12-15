import { normalizeTreeInput } from '../shared/tree-movement';
import { glossParts, refineDictionaryAttachments } from '../shared/tree-udpipe';
import { lookupDictionary } from '../shared/dictionary';
import { offlineGroupReady } from './offline';
import { loadCachedRuntimeResources } from './runtimeResources';
import { dependencyModelInput, projectTreeModel, separateModelDashes, type ModelAnalysis, type ProjectedTree, type TreeForm } from '../shared/tree';

function charniakRetryInput(source: string) {
  if (!/[“”‘’[\]{}]/u.test(source)) return source;
  return source.replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/[[\]{}]/gu, ' $& ').replace(/\s+/gu, ' ').trim();
}

type Engine = { pack: string; script: string; requires?: string; retryInput?: (source: string) => string };
const engines: Record<'dependency' | 'constituency' | 'ccg', Engine[]> = {
  dependency: [{ pack: 'tree-parser', script: 'worker-v1' }],
  constituency: [
    { pack: 'tree-stanza', script: 'stanza-v1', requires: 'tree-parser' },
    { pack: 'tree-constituency', script: 'constituency-v1', retryInput: charniakRetryInput },
  ],
  ccg: [{ pack: 'tree-hol-ccg', script: 'hol-ccg-v1' }],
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

export function createTreeParser(project: (input: ModelAnalysis, signal: AbortSignal) => Promise<ProjectedTree> = async input => projectTreeModel(input)) {
  let active: { worker: Worker; engine: Engine; lifetime: AbortController; pending?: boolean; last?: { source: string; output: string; quoteOutput?: string } } | undefined;
  const dispose = (keep?: TreeForm) => {
    if (!active || (keep && engines[engineFamily(keep)].includes(active.engine))) return;
    const { worker, lifetime } = active;
    active = undefined;
    lifetime.abort();
    worker.terminate();
  };

  const parser = {
    dispose,
    async parse(text: string, signal: AbortSignal, form: TreeForm) {
      return (await parser.parseWithReadings(text,signal,form))?.diagram;
    },
    async parseWithReadings(text: string, signal: AbortSignal, form: TreeForm) {
      const available = engines[engineFamily(form)];
      const source = normalizeTreeInput(text).trim();
      const dependency = form === 'dependency';
      if (!source || source.length > (dependency ? 8192 : 4096) || source.split(/\s+/u).length > (dependency ? 200 : 120)
          || /\p{C}/u.test(source.replace(/[\t\r\n]/gu, '')) || (!dependency && /[<>]/u.test(source))) return;
      if (signal.aborted) return;
      const modelInput = dependency ? dependencyModelInput(source) : separateModelDashes(source);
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
          const projection = (output: string, isolatedQuote?: string) => project({ source, form, output, isolatedQuote }, request);
          const finish = async (result: ProjectedTree) => {
            if (dependency) {
              // Dictionary corrections outside the ambiguous phrase belong to every reading.
              const trees = result.readings?.length ? result.readings : [result];
              await Promise.all(trees.map(({diagram}) =>
                refineDictionaryAttachments(diagram, () => offlineGroupReady('dictionary'), lookupDictionary)));
            }
            return request.aborted ? undefined : result;
          };
          if (active.last?.source === source) {
            const { output, quoteOutput } = active.last;
            return finish(await projection(output, quoteOutput));
          }
          active.pending = true;
          const deadline = performance.now() + 12_000;
          // Charniak's tokenizer recognizes only a straight apostrophe within a word.
          const engineInput = engine.pack === 'tree-constituency' ? modelInput.replace(/(?<=\p{L})’(?=\p{L})/gu, "'") : modelInput;
          let parsed = await requestParse(worker, engineInput, request, deadline);
          if (request.aborted) return;
          let projected: ProjectedTree;
          try {
            projected = await projection(parsed);
          }
          catch (error) {
            request.throwIfAborted();
            // Retry attached punctuation and validate against the original words.
            const gloss = dependency ? glossParts(source) : undefined;
            if (gloss) {
              const sections: string[] = [];
              for (const part of gloss) sections.push((await requestParse(worker, part, request, deadline)).trim());
              parsed = sections.join('\n\n');
            } else {
              const adjusted = engine.retryInput?.(engineInput);
              if (!adjusted || adjusted === engineInput) throw error;
              parsed = await requestParse(worker, adjusted, request, deadline);
            }
            request.throwIfAborted();
            projected = await projection(parsed);
          }
          request.throwIfAborted();
          let quoteOutput: string | undefined;
          if (projected.retryQuote && performance.now() < deadline) {
            try {
              const answer = await requestParse(worker, projected.retryQuote, request, deadline);
              const quote = await projection(parsed, answer);
              request.throwIfAborted();
              if (quote.retainedQuote) { projected = quote; quoteOutput = answer; }
            }
            catch {
              request.throwIfAborted();
              dispose();
              return projected;
            }
          }
          active.pending = false;
          active.last = { source, output: parsed, quoteOutput };
          return finish(projected);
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
  return parser;
}
