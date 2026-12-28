import { drawTree, isWrittenTreeInput } from '../shared/tree';
import { diagramLanguage } from '../shared/tree-language';
import { maxStructureLength, readTreeJson, syntaxAnalysis, type Analysis, type TreeDiagram } from '../shared/tree-diagram';
export { maxStructureLength } from '../shared/tree-diagram';

export const syntaxDefaults = (original: string, tree:TreeDiagram, choice = 'auto'): Analysis =>
  syntaxAnalysis(original,diagramLanguage(tree,choice));
export function editableTree(tree: TreeDiagram, source: string) {
  return { ...tree, analysis: tree.analysis ?? syntaxDefaults(source,tree) };
}

export function parseStructure(text: string) {
  if (text.trimStart().startsWith('{')) return readTreeJson(text);
  if (text.length > maxStructureLength) throw Error('TREE_TOO_BIG');
  if (!isWrittenTreeInput(text)) throw Error('TREE_INPUT');
  return drawTree(text);
}
