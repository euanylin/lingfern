import { readFileSync } from 'node:fs';
import type { TreeDiagram } from '../../src/shared/tree-diagram';
import { resolvePos, type PosLookup, type WordNetPos } from '../../src/shared/wordnet-pos';

const letters = [...'abcdefghijklmnopqrstuvwxyz0'];
export const buckets = new Map(letters.map(letter => [letter, JSON.parse(readFileSync(`public/dictionary/oewn-2025/pos-${letter}.json`, 'utf8')) as Record<string, number>]));
export const forms = JSON.parse(readFileSync('public/dictionary/oewn-2025/forms.json', 'utf8')) as Record<string, string[]>;
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
export const lookup: PosLookup = word => {
  const counts = resolvePos(word, buckets, forms);
  const ordered = parts.filter(part => counts[part] > 0).map(part => [part, counts[part]] as const);
  return ordered.length ? ordered : undefined;
};

export function shape(diagram: TreeDiagram) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const walk = (id: string): string => {
    const node = byId.get(id)!;
    return node.children.length ? `(${node.label} ${node.children.map(walk).join(' ')})` : node.label;
  };
  return walk(diagram.root);
}
