import { drawTree, isWrittenTreeInput } from '../shared/tree';
import { diagramLanguage } from '../shared/tree-language';
import { maxStructureLength, readTreeJson, syntaxAnalysis, type TreeDiagram } from '../shared/tree-diagram';
export { maxStructureLength } from '../shared/tree-diagram';

export function editableTree(tree: TreeDiagram, source: string) {
  return { ...tree, analysis: tree.analysis ?? syntaxAnalysis(source, diagramLanguage(tree, 'auto')) };
}

export function parseStructure(text: string) {
  if (text.trimStart().startsWith('{')) return readTreeJson(text);
  if (text.length > maxStructureLength) throw Error('TREE_TOO_BIG');
  if (!isWrittenTreeInput(text)) throw Error('TREE_INPUT');
  return drawTree(text);
}
