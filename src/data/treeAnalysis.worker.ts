import { englishWords } from '../shared/tree-language-sample';
import type { PosLookup } from '../shared/wordnet-pos';
import type { TreeAnalysisReply, TreeAnalysisRequest } from './treeAnalysis';

// Workers lack the document's module preloads. Start the small dependencies
// alongside their importers instead of waiting for each large file to arrive.
const lexicon = () => Promise.all([import('../shared/tree-lexicon'), import('../shared/wordnet-pos')]);
const rules = () => Promise.all([import('../shared/tree'), import('../shared/tree-parse'), import('../shared/tree-forms'), lexicon()]);

self.addEventListener('message', async ({ data }: MessageEvent<TreeAnalysisRequest | {kind:'prepare'}>) => {
  // A written diagram needs language evidence but no sentence grammar.
  if (data.kind === 'prepare') {
    void rules().catch(()=>{});
    return;
  }
  const { kind, input } = data;
  let reply: TreeAnalysisReply;
  try {
    switch (kind) {
      case 'english': {
        const [{ fallbackPos }] = await lexicon();
        reply = { value: englishWords(input,fallbackPos) };
        break;
      }
      case 'detect': {
        const { detectSample } = await import('../shared/tree-detector');
        reply = { value: detectSample(input.sample,input.english) };
        break;
      }
      case 'classify': reply = { value: (await import('../shared/tree')).isWrittenTreeInput(input) }; break;
      case 'draw': {
        const [{ projectTreeInput }, { withSentencePos }] = await rules();
        const draw = (pos?:PosLookup) => projectTreeInput(input.source, input.form, pos, true, input.phrases);
        reply = { value: input.dictionary ? await withSentencePos(input.source,draw) : draw() };
        break;
      }
      case 'model': reply = { value: (await import('../shared/tree')).projectTreeModel(input) }; break;
    }
  } catch (error) {
    reply = { error: error instanceof Error && error.message === 'TREE_TOO_BIG' ? error.message : 'TREE_PARSE' };
  }
  self.postMessage({ id:data.id, ...reply });
});
