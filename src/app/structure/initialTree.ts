import { syntaxAnalysis } from '../../shared/tree-diagram';
import { exampleSentence } from '../../shared/tree-edit';
import { assign, parseBrackets } from '../../shared/tree-notation';

// Rebuild a fresh editable graph from the parser's fixed example. The parity
// test compares the complete graph and metadata with the live parser.
const brackets = '[S [NP [NP [DT The] [NN man]] [SBAR [WHNP [WP who₁]] [S t₁ [VP [VBD caught] [NP [DT the] [NN ball]]]]]] [VP [VBZ is] [NP [PRP$ my] [NN uncle]]]]';

export function initialTree() {
  const analysis = syntaxAnalysis(exampleSentence,{language:'en',autoLanguage:true});
  return { ...assign(parseBrackets(brackets), 'constituency'), analysis };
}
