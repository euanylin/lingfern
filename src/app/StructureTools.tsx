import { drawTree, isWrittenTreeInput } from '../shared/tree';
import { treeDiagramSchema, type Analysis, type TreeDiagram } from '../shared/tree-diagram';

export const syntaxDefaults = (original: string): Analysis => ({ mode: 'syntax', original, language: 'en', convention: 'standard' });
export function editableTree(tree: TreeDiagram, source: string) {
  return { ...tree, analysis: tree.analysis ?? syntaxDefaults(source) };
}
export const maxStructureLength = 4_000_000;
export function parseStructure(text: string) {
  if (text.length > maxStructureLength) throw Error('TREE_TOO_BIG');
  if (text.trimStart().startsWith('{')) return treeDiagramSchema.parse(JSON.parse(text));
  if (!isWrittenTreeInput(text)) throw Error('TREE_INPUT');
  return drawTree(text);
}
