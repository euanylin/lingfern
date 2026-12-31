import { normalizeTreeInput } from '../shared/tree-movement';
import { glossParts } from '../shared/tree-notation';
import { lookupDictionary } from '../shared/dictionary';
import { offlineGroupReady, offlineGroups } from './offline';
import { loadCachedRuntimeResources } from './runtimeResources';
import type { EnglishParser, ModelAnalysis, ProjectedTree, TreeForm } from '../shared/tree';
import { separatePunctuation } from '../shared/tree-punctuation';
import { supportsAj, ajPack, enginesFor, type Engine, type TreeEngineIssue, type TreeEngineOptions } from './treeEngines';

class ModelProblem extends Error {
  constructor(readonly issue: TreeEngineIssue) { super('TREE_MODEL'); }
}

function engineResources(engine: Engine) {
  const model = offlineGroups.find(group => group.id === engine.pack);
  const pos = engine.requires ? offlineGroups.find(group => group.id === engine.requires) : undefined;
  return { model, pos, version: model?.version + '/' + pos?.version };
}

function requestParse(worker: Worker, source: string, signal: AbortSignal, deadline: number, retain?: (output: string) => void) {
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
      const data = event.data;
      if (retain && data && typeof data === 'object' && 'original' in data && typeof data.original === 'string') {
        retain(data.original);
        return;
      }
      if (data && typeof data === 'object' && 'problem' in data &&
          (data.problem === 'repair' || data.problem === 'pos' || data.problem === 'unsupported' || data.problem === 'failed')) {
        finish();
        reject(new ModelProblem(data.problem));
        return;
      }
      if (data === null) { finish(); reject(new ModelProblem('rejected')); return; }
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

async function finishDependency(result: ProjectedTree, signal: AbortSignal) {
  // Dictionary corrections outside the ambiguous phrase belong to every reading.
  const {refineDictionaryAttachments} = await import('../shared/tree-udpipe');
  const trees = result.readings?.length ? result.readings : [result];
  await Promise.all(trees.map(({diagram}) =>
    refineDictionaryAttachments(diagram, () => offlineGroupReady('dictionary'), lookupDictionary)));
  return signal.aborted ? undefined : result;
}

export function createTreeParser(
  project: (input: ModelAnalysis, signal: AbortSignal) => Promise<ProjectedTree> = async input => (await import('../shared/tree')).projectTreeModel(input),
  { mode: choice, report }: TreeEngineOptions = { mode: 'auto' },
) {
  const modeFor = (form: TreeForm) => typeof choice === 'function' ? choice(form) : choice;
  let active: { worker: Worker; engine: Engine; lifetime: AbortController; pending?: boolean } | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const versions = new Map<Engine, string>();
  let paused: TreeEngineIssue | undefined;
  // Retain just the current sentence's verified raw outputs. Each view
  // reprojects its own fresh nodes, including any dictionary corrections.
  let sentence = '';
  const outputs = new Map<Engine, { output: string; isolatedQuote?: string; baseline?: string }>();
  let lifetime = new AbortController();
  const release = () => {
    clearTimeout(idle);
    idle = undefined;
    if (!active) return;
    const { worker, lifetime } = active;
    active = undefined;
    lifetime.abort();
    worker.terminate();
  };
  function idleRelease() {
    clearTimeout(idle);
    idle = active?.engine.pack === ajPack ? setTimeout(release, 60_000) : undefined;
  }
  const dispose = (keep?: TreeForm) => {
    if (!keep) {
      lifetime.abort();
      lifetime = new AbortController();
      outputs.clear();
      sentence = '';
    } else if (active && !active.pending) {
      if (enginesFor(keep, modeFor(keep)).includes(active.engine)) {
        idleRelease();
        return;
      }
      // Reopening a large WASM graph before the browser has reclaimed
      // its old heap can multiply peak memory during rapid view changes.
      if (active.engine.pack === 'tree-dependency') {
        idle ??= setTimeout(release, 4_000);
        return;
      }
    }
    release();
  };

  const parser = {
    dispose,
    async parse(text: string, signal: AbortSignal, form: TreeForm) {
      return (await parser.parseWithReadings(text,signal,form))?.diagram;
    },
    async parseWithReadings(text: string, caller: AbortSignal, form: TreeForm, selected?: (parser: EnglishParser) => void) {
      const signal = AbortSignal.any([caller, lifetime.signal]);
      const mode = modeFor(form);
      const available = enginesFor(form, mode);
      if (!available.length) { release(); return; }
      // Record the first eligible model before installation state loads, even if this parse
      // falls back.
      let primary = mode === 'auto' ? undefined : available[0].pack;
      if (primary) selected?.(primary);
      const source = normalizeTreeInput(text).trim();
      const dependency = form === 'dependency';
      if (!source || source.length > (dependency ? 8192 : 4096) || source.split(/\s+/u).length > (dependency ? 200 : 120)
          || /\p{C}/u.test(source.replace(/[\t\r\n]/gu, '')) || (!dependency && /[<>]/u.test(source))) return;
      if (signal.aborted) return;
      if (sentence !== source) {
        outputs.clear();
        sentence = source;
      }
      try { await loadCachedRuntimeResources(); } catch {
        if (!signal.aborted && mode === 'aj' && form === 'constituency') report?.('missing');
        return;
      }
      for (const engine of available) {
        if (signal.aborted) return;
        // Never allocate a second large graph after invoking AJ on this sentence.
        if (primary === ajPack && engine.pack === 'tree-stanza') continue;
        const enhanced = engine.pack === 'tree-dependency';
        const aj = engine.pack === ajPack;
        // Usage labels can require several separate UDPipe requests.
        if (enhanced && glossParts(source)) continue;
        const packages = engineResources(engine);
        const current = () => packages.version === engineResources(engine).version;
        const ensureCurrent = () => {
          if (!current()) throw new ModelProblem('missing');
        };
        const finish = async (result: ProjectedTree, request: AbortSignal) => {
          if (request.aborted) return;
          const identified = { ...result, parser: engine.pack };
          if (!dependency) return identified;
          const refined = await finishDependency(identified, request);
          ensureCurrent();
          return refined;
        };
        let worker: Worker | undefined;
        let original: string | undefined;
        let answered = false;
        try {
          if (aj && !supportsAj()) {
            if (mode === 'aj') report?.('unsupported');
            continue;
          }
          // Both the warm worker and cached output depend on the model and its tagger.
          if (versions.get(engine) !== packages.version) {
            if (active?.engine === engine) release();
            outputs.delete(engine);
            if (aj) paused = undefined;
            versions.set(engine, packages.version);
          }
          const ready = await offlineGroupReady(engine.pack) && (!engine.requires || await offlineGroupReady(engine.requires));
          if (signal.aborted) return;
          ensureCurrent();
          if (!ready || (aj && (!packages.model || !packages.pos))) {
            outputs.delete(engine);
            if (active?.engine === engine) release();
            if (aj) { paused = undefined; report?.(mode === 'aj' ? 'missing' : undefined); }
            continue;
          }
          if (!primary) {
            primary = engine.pack;
            selected?.(primary);
          }
          if (aj && paused) { report?.(paused); continue; }
          const cached = sentence === source && outputs.get(engine);
          if (cached) {
            const result = await project({ source, form, ...cached, ...(enhanced && { dependencyEngine: 'stanza' }) }, signal);
            if (signal.aborted) return;
            ensureCurrent();
            if (aj) { report?.(); idleRelease(); }
            return await finish(result, signal);
          }
          const modelInput = dependency ? (await import('../shared/tree')).dependencyModelInput(source) : separatePunctuation(source);
          if (signal.aborted) return;
          clearTimeout(idle);
          idle = undefined;
          if (active?.engine !== engine || active.pending) {
            release();
            active = { worker: new Worker(`/tree-parser/${engine.script}.js`, { type: 'module' }), engine, lifetime: new AbortController() };
            worker = active.worker;
            if (aj) worker.postMessage({ model: packages.model, pos: packages.pos });
          }
          worker = active.worker;
          const request = AbortSignal.any([signal, active.lifetime.signal]);
          const projection = (output: string, isolatedQuote?: string) =>
            project({ source, form, output, isolatedQuote, ...(enhanced && { dependencyEngine: 'stanza', baseline: original }) }, request);
          active.pending = true;
          const deadline = performance.now() + 12_000;
          // Charniak's tokenizer recognizes only a straight apostrophe within a word.
          // AJ aligns Treebank leaves and POS tags against the same original text.
          const engineInput = aj ? source : engine.pack === 'tree-constituency' ? modelInput.replace(/(?<=\p{L})’(?=\p{L})/gu, "'") : modelInput;
          let parsed = await requestParse(worker, engineInput, request, deadline, enhanced ? value => { original = value; } : undefined);
          answered = true;
          ensureCurrent();
          if (!parsed) throw new Error('TREE_MODEL');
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
              release();
              ensureCurrent();
              return await finish(projected, signal);
            }
          }
          ensureCurrent();
          active.pending = false;
          if (aj) { report?.(); idleRelease(); }
          if (sentence === source) outputs.set(engine, { output: parsed, isolatedQuote: quoteOutput, ...(original && { baseline: original }) });
          return await finish(projected, request);
        } catch (error) {
          if (versions.get(engine) !== packages.version || worker && active?.worker !== worker) return;
          const changed = !current();
          // A failed engine yields to the next installed engine or the rule parser.
          if (aj && primary === ajPack && !signal.aborted) {
            const issue = changed ? 'missing' : error instanceof ModelProblem ? error.issue : answered ? 'rejected' : 'failed';
            // Invalid input is sentence-specific. Repeated large heap allocations
            // after a failed start, crash or timeout require an explicit retry.
            if (issue !== 'rejected' && issue !== 'missing') paused = issue;
            report?.(issue);
          }
          if (sentence === source && !signal.aborted) outputs.delete(engine);
          if (changed) {
            if (active?.engine === engine) release();
            continue;
          }
          if (worker) {
            if (active?.worker !== worker) return;
            // A late result from a timed-out graph must never satisfy the next
            // request. A completed but unusable tree can keep its warm worker.
            if (original && !signal.aborted) {
              if (!answered) release();
              const fallback = active ? AbortSignal.any([signal, active.lifetime.signal]) : signal;
              try {
                const result = await project({ source, form, output: original }, fallback);
                if (!fallback.aborted && current()) {
                  const refined = await finishDependency({ ...result, parser: 'tree-parser' }, fallback);
                  if (current()) return refined;
                }
              } catch { /* Invalid original as well: allow the rule parser. */ }
              finally { if (active?.worker === worker) active.pending = false; }
              return;
            }
            // Reuse UDPipe after a rejected result. A multipart gloss may still have a request
            // in flight.
            if (engine.pack === 'tree-parser' && answered && !signal.aborted && !glossParts(source)) {
              active.pending = false;
              return;
            }
            release();
          }
        }
      }
      if (!signal.aborted) {
        if (active && available.includes(active.engine)) release();
        else dispose(form);
      }
    },
  };
  return parser;
}
