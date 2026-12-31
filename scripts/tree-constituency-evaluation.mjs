// Convert an editor prediction to the nested Penn representation used by phrase-span scorers.
import { isTraceLabel, movementPairs, normalizeTreeInput, withoutIndex } from '../src/shared/tree-movement.ts';

export function constituencyEvaluationTree(diagram) {
  if (!diagram) return null;
  const nodes = new Map(diagram.nodes.map(node => [node.id, node]));
  const linked = new Set(movementPairs(diagram.nodes, diagram.root).flatMap(pair => [pair.antecedent, pair.trace]));
  function visit(id) {
    const node = nodes.get(id);
    if (isTraceLabel(node.label)) return ['-NONE-', [node.label]];
    const label = linked.has(id) ? withoutIndex(node.label) : node.label;
    return node.children.length ? [label, node.children.map(visit)] : label;
  }
  return visit(diagram.root);
}

const aliases = new Map(Object.entries({
  '-LRB-': '(', '-RRB-': ')', '-LSB-': '[', '-RSB-': ']', '-LCB-': '{', '-RCB-': '}', '``': '"', "''": '"',
}));
const punctuation = new Set([...aliases.keys(), '.', ',', ':', 'PUNCT', '#', '$']);

function constituents(tree) {
  const spans = new Map();
  let surface = '';
  function terminal(word, punct) {
    const token = normalizeTreeInput(aliases.get(word) ?? word)
      .replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/\\([/*])/gu, '$1').replace(/\s+/gu, '');
    surface += token;
    return !punct || /[\p{L}\p{N}]/u.test(token);
  }
  function visit(node) {
    // Flat editor trees can mix an untagged word and a phrase under the same parent.
    if (typeof node === 'string') return terminal(node, /^[\p{P}\p{S}]+$/u.test(node));
    const [label, children] = node;
    if (label === '-NONE-') return false;
    if (children.length === 1 && typeof children[0] === 'string') return terminal(children[0], punctuation.has(label));
    const start = surface.length;
    let lexical = false;
    for (const child of children) if (visit(child)) lexical = true;
    if (lexical && label !== 'ROOT' && label !== 'TOP') {
      const span = JSON.stringify([label.split(/[-=₀-₉]/u, 1)[0], start, surface.length]);
      spans.set(span, (spans.get(span) ?? 0) + 1);
    }
    return lexical;
  }
  if (tree) visit(tree);
  return { spans, surface, count: [...spans.values()].reduce((sum, n) => sum + n, 0) };
}

export function scoreConstituency(reference, prediction) {
  const gold = constituents(reference);
  const observed = constituents(prediction);
  const aligned = Boolean(prediction) && gold.surface === observed.surface;
  let correct = 0;
  if (aligned) for (const [span, count] of gold.spans) correct += Math.min(count, observed.spans.get(span) ?? 0);
  return { aligned, gold: gold.count, predicted: observed.count, correct, exact: aligned && correct === gold.count && correct === observed.count };
}
