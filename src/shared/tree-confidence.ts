import { orderedDependencyNodes, type TreeDiagram } from './tree-diagram';

const argument = /^(?:nsubj|csubj|obj|iobj|ccomp|xcomp)(?::|$)/u;
const core = (label?: string) => label && argument.test(label) ? label.split(':')[0] : '';
type Node = TreeDiagram['nodes'][number];
export type OtherHeads = Map<string, { parent: string; role: string }>;

// Compare the worker's two analyses by position. Repeated words and parser-specific IDs are
// ambiguous.
export function compareDependencies(tree: TreeDiagram, baseline: TreeDiagram) {
  const words = orderedDependencyNodes(tree), other = orderedDependencyNodes(baseline);
  if (words.length !== other.length || words.some((node, i) => node.label !== other[i].label)) return;
  const indices = new Map(other.map((node, i) => [node.id, i]));
  const heads: OtherHeads = new Map();
  for (const [i, parent] of other.entries()) for (const child of parent.children) {
    const index = indices.get(child)!;
    heads.set(words[index].id, { parent: words[i].id, role: other[index].role ?? '' });
  }
  const root = words.find(node => node.id === tree.root)!;
  const direct = new Set(root.children);
  let uncertainCore = words[indices.get(baseline.root)!].id !== tree.root;
  for (const node of words) {
    const edge = heads.get(node.id);
    // Differences confined to punctuation, adjuncts or subtypes do not
    // constitute disagreement about the predicate and its arguments.
    const role = direct.has(node.id) ? node.role : undefined;
    const alternate = edge?.parent === root.id ? edge.role : undefined;
    if (core(role) !== core(alternate)) uncertainCore = true;
  }
  return { uncertainCore, heads };
}

type Review = 'reviewCore' | 'reviewClauses' | 'reviewCoordination';

// Name the structure to review. Length and alternative readings alone cannot establish an
// error.
export function syntaxReview(tree: TreeDiagram): Review | undefined {
  const graph = tree.basis ?? tree.phraseSource ?? tree;
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  const root = nodes.get(graph.root)!;
  let words = 0, clauses = 0, coordinations = 0, interruptions = 0;
  if (tree.analysis?.uncertain && !tree.analysis.reading) return 'reviewCore';
  if (graph.kind === 'dependency') {
    for (const node of graph.nodes) {
      const role = node.role?.split(':')[0];
      if (role !== 'punct') words++;
      if (role && /^(?:advcl|acl|ccomp|xcomp|csubj)$/u.test(role)) clauses++;
      if (role === 'conj') coordinations++;
      if (role === 'parataxis') interruptions++;
    }
    const args = root.children.map(id => nodes.get(id)!).filter(n => argument.test(n.role ?? ''));
    const subjects = args.filter(n => /^[nc]subj/u.test(n.role!));
    if (subjects.length > 1 || args.filter(n => n.role === 'obj').length > 1
      || !subjects.length && words >= 12 && (clauses || interruptions)
      || (clauses || interruptions) && args.some(n => Math.abs(n.order! - root.order!) >= 9)) return 'reviewCore';
  } else {
    // Count clauses before display folding. Count SBAR with its S once and noun lists as a
    // single phrase.
    const tag = (node: Node) => node.label.split('|')[0];
    for (const node of graph.nodes) {
      if (!node.children.length) {
        if (/\p{L}|\p{N}/u.test(node.label)) words++;
        continue;
      }
      const label = tag(node);
      if (label === 'SBAR') clauses++;
      if (/^(?:NP|VP|ADJP)$/u.test(label)) clauses += node.children.filter(id => tag(nodes.get(id)!) === 'S').length;
      if (label === 'CC' || label === 'CONJP') coordinations++;
      if (label === 'PRN') interruptions++;
    }
  }
  if (coordinations >= 2 && (clauses || interruptions) && words >= 20) return 'reviewCoordination';
  if (clauses >= 3 || clauses >= 2 && (interruptions || words >= 22)) return 'reviewClauses';
}
