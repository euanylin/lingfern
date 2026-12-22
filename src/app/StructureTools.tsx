import { drawTree, isWrittenTreeInput } from '../shared/tree';
import { diagramLanguage } from '../shared/tree-language';
import { treeDiagramSchema, type Analysis, type TreeDiagram } from '../shared/tree-diagram';

export const syntaxDefaults = (original: string, tree:TreeDiagram, choice = 'auto'): Analysis =>
  ({ mode: 'syntax', original, ...diagramLanguage(tree,choice), convention: 'standard' });
export function editableTree(tree: TreeDiagram, source: string) {
  return { ...tree, analysis: tree.analysis ?? syntaxDefaults(source,tree) };
}
export const maxStructureLength = 4_000_000;
export function parseStructure(text: string) {
  if (text.length > maxStructureLength) throw Error('TREE_TOO_BIG');
  if (text.trimStart().startsWith('{')) return treeDiagramSchema.parse(JSON.parse(text));
  if (!isWrittenTreeInput(text)) throw Error('TREE_INPUT');
  return drawTree(text);
}
