import { syntaxAnalysis, type TreeDiagram, type TreeForm } from '../shared/tree-diagram';
import { diagramSample } from '../shared/tree-validation';
import type { ModelAnalysis, ProjectedTree } from '../shared/tree';
import { englishWords, languageSample, type LanguageSample } from '../shared/tree-language-sample';
import { commonTreeWords } from '../shared/tree-common-words';

type TreeAnalysisTasks = {
  english: { input: string[]; result: boolean };
  detect: { input: { sample: LanguageSample; english: boolean }; result: string };
  classify: { input: string; result: boolean };
  draw: { input: { source: string; form: TreeForm; dictionary: boolean; phrases?:boolean }; result: ProjectedTree };
  model: { input: ModelAnalysis; result: ProjectedTree };
};
export type TreeAnalysisRequest = { id: number } & { [Kind in keyof TreeAnalysisTasks]:
  { kind: Kind; input: TreeAnalysisTasks[Kind]['input'] }
}[keyof TreeAnalysisTasks];
export type TreeAnalysisReply = { error: string } | { value: TreeAnalysisTasks[keyof TreeAnalysisTasks]['result'] };

export function createTreeAnalysis() {
  let worker: Worker | undefined;
  let lastDetection: { sample:string; language?:string } | undefined;
  let preparing = false;
  let serial = 0;
  const pending = new Set<() => void>();
  const dispose = () => {
    worker?.terminate();
    worker = undefined;
    lastDetection = undefined;
    preparing = false;
    for (const cancel of pending) cancel();
  };
  function start() {
    if (worker) return worker;
    const current = new Worker(new URL('./treeAnalysis.worker.ts', import.meta.url), { type: 'module' });
    current.addEventListener('error', () => { if (worker === current) dispose(); }, { once:true });
    return worker = current;
  }
  function prepare() {
    if (preparing || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    // Warm the worker's local rules only. Load the parser on submission.
    try {
      start().postMessage({kind:'prepare'});
      preparing = true;
    } catch { /* A submitted job retries and reports failures. */ }
  }
  function run<Kind extends keyof TreeAnalysisTasks>(kind: Kind, input: TreeAnalysisTasks[Kind]['input'], signal: AbortSignal) {
    return new Promise<TreeAnalysisTasks[Kind]['result']>((resolve, reject) => {
      signal.throwIfAborted();
      const id = ++serial;
      const current = start();
      // A superseded language hint must not interrupt the user's submitted chart.
      const abort = kind === 'english' || kind === 'detect' ? cancel : fail;
      function finish() {
        current.removeEventListener('message', receive);
        current.removeEventListener('messageerror', fail);
        signal.removeEventListener('abort', abort);
        pending.delete(cancel);
      }
      function cancel() {
        finish();
        reject(new Error('TREE_PARSE'));
      }
      function fail() {
        // Terminate the worker to interrupt a busy chart.
        if (worker === current) dispose();
      }
      function receive(event: MessageEvent<TreeAnalysisReply & {id:number}>) {
        if (event.data.id !== id) return;
        finish();
        if ('error' in event.data) reject(new Error(event.data.error));
        else resolve(event.data.value as TreeAnalysisTasks[Kind]['result']);
      }
      current.addEventListener('message', receive);
      current.addEventListener('messageerror', fail);
      pending.add(cancel);
      signal.addEventListener('abort', abort, { once: true });
      try { current.postMessage({ id, kind, input }); } catch { fail(); }
    });
  }
  function resolveLanguage(choice:string, text:string, signal:AbortSignal) {
    signal.throwIfAborted();
    if (choice !== 'auto') return {autoLanguage:false,language:choice};
    const sample = languageSample(text);
    if (typeof sample === 'string') return {autoLanguage:true,language:sample};
    if (!sample.nonLatin && !sample.sw && !sample.id && englishWords(sample.words,word => commonTreeWords.has(word))) {
      return {autoLanguage:true,language:'en'};
    }
    // A movement or label edit can leave the terminal text unchanged. Apply
    // it synchronously without waiting for a second trip to the worker.
    if (lastDetection?.sample === sample.sample && lastDetection.language) {
      return {autoLanguage:true,language:lastDetection.language};
    }
    const entry: NonNullable<typeof lastDetection> = {sample:sample.sample};
    lastDetection = entry;
    return detect(sample,signal).then(result => {
      if (!signal.aborted) entry.language = result.language;
      return result;
    });
  }
  async function detect(sample:LanguageSample, signal:AbortSignal) {
    // Reuse the worker's offline lexicon. In the absence of conflicting
    // language markers a short, fully recognized sentence always resolves to English.
    let english = false;
    let local = false;
    if (!sample.nonLatin && sample.words.length <= 8) {
      try { english = await run('english',sample.words,signal); }
      catch {
        signal.throwIfAborted();
        // Written diagrams and remote hints still work if workers are unavailable.
        local = true;
        const { fallbackPos } = await import('../shared/tree-lexicon');
        signal.throwIfAborted();
        english = englishWords(sample.words,fallbackPos);
      }
      if (english && !sample.sw && !sample.id) return {autoLanguage:true,language:'en'};
    }
    if (!local) {
      try {
        const language = await run('detect',{sample,english},signal);
        return {autoLanguage:true,language};
      } catch { signal.throwIfAborted(); }
    }
    const { detectSample } = await import('../shared/tree-detector');
    return {autoLanguage:true,language:detectSample(sample,english)};
  }
  async function editableTree(tree:TreeDiagram, source:string, signal:AbortSignal) {
    const analysis = tree.analysis ?? syntaxAnalysis(source,await resolveLanguage('auto',diagramSample(tree),signal));
    signal.throwIfAborted();
    return {...tree,analysis};
  }
  return { dispose, run, prepare, resolveLanguage, editableTree };
}
