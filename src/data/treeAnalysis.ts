import type { TreeDiagram, TreeForm } from '../shared/tree-diagram';
import type { ModelAnalysis, ProjectedTree } from '../shared/tree';

export type TreeAnalysisTasks = {
  classify: { input: string; result: boolean };
  draw: { input: { source: string; form: TreeForm; dictionary: boolean }; result: TreeDiagram };
  model: { input: ModelAnalysis; result: ProjectedTree };
};
export type TreeAnalysisRequest = { [Kind in keyof TreeAnalysisTasks]:
  { kind: Kind; input: TreeAnalysisTasks[Kind]['input'] }
}[keyof TreeAnalysisTasks];
export type TreeAnalysisReply = { error: string } | { value: TreeAnalysisTasks[keyof TreeAnalysisTasks]['result'] };

export function createTreeAnalysis() {
  let worker: Worker | undefined;
  const dispose = () => {
    worker?.terminate();
    worker = undefined;
  };
  function run<Kind extends keyof TreeAnalysisTasks>(kind: Kind, input: TreeAnalysisTasks[Kind]['input'], signal: AbortSignal) {
    return new Promise<TreeAnalysisTasks[Kind]['result']>((resolve, reject) => {
      signal.throwIfAborted();
      const current = worker ??= new Worker(new URL('./treeAnalysis.worker.ts', import.meta.url), { type: 'module' });
      function finish() {
        current.removeEventListener('message', receive);
        current.removeEventListener('messageerror', fail);
        current.removeEventListener('error', fail);
        signal.removeEventListener('abort', fail);
      }
      function fail() {
        finish();
        // Termination releases a running chart immediately, even while its event loop is busy.
        if (worker === current) dispose();
        reject(new Error('TREE_PARSE'));
      }
      function receive(event: MessageEvent<TreeAnalysisReply>) {
        finish();
        if ('error' in event.data) reject(new Error(event.data.error));
        else resolve(event.data.value as TreeAnalysisTasks[Kind]['result']);
      }
      current.addEventListener('message', receive);
      current.addEventListener('messageerror', fail);
      current.addEventListener('error', fail);
      signal.addEventListener('abort', fail, { once: true });
      try { current.postMessage({ kind, input }); } catch { fail(); }
    });
  }
  return { dispose, run };
}
