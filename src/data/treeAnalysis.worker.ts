import { projectTreeInput, isWrittenTreeInput, projectTreeModel } from '../shared/tree';
import { loadSentencePos } from '../shared/tree-parse';
import type { TreeAnalysisReply, TreeAnalysisRequest } from './treeAnalysis';

self.addEventListener('message', async ({ data }: MessageEvent<TreeAnalysisRequest>) => {
  const { kind, input } = data;
  let reply: TreeAnalysisReply;
  try {
    switch (kind) {
      case 'classify': reply = { value: isWrittenTreeInput(input) }; break;
      case 'draw': {
        const pos = input.dictionary ? await loadSentencePos(input.source).catch(() => undefined) : undefined;
        reply = { value: projectTreeInput(input.source, input.form, pos, true, input.phrases) };
        break;
      }
      case 'model': reply = { value: projectTreeModel(input) }; break;
    }
  } catch (error) {
    reply = { error: error instanceof Error && error.message === 'TREE_TOO_BIG' ? error.message : 'TREE_PARSE' };
  }
  self.postMessage(reply);
});
