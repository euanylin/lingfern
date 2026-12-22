import type { RawNode } from './tree-forms';
import type { TreeDiagram } from './tree-diagram';
import { isTraceLabel, labelIndex, movementPairs } from './tree-movement';
import { annotatedIssue } from './tree-conformance';

// An independent check on the *source*, before trusting a model's
// tokenization or POS tags. Leave names, definite descriptions, relative
// clauses and longer predicates to the grammar and the reading selector.
export function questionEvidence(source: string) {
  if (!/^(?:who|what|which|whose)\b/iu.test(source)) return;
  const words = source.toLowerCase().replaceAll('’', "'").replace(/[?!.]+$/u, '').trim()
    .replace(/^(who|what|which)('s|'re)\b/u, '$1 $2').split(/\s+/u);
  const at = words.findIndex(word => /^(?:(?:is|are|was|were)(?:n't)?|am|'s|'re)$/u.test(word));
  if (at < 1 || at > 2 || at === 2 && !/^(?:exactly|really|precisely)$/u.test(words[1])
    && (words[0] === 'who' || !/^\p{L}+$/u.test(words[1]) || /^(?:i|you|he|she|it|we|they)$/u.test(words[1]))) return;
  const tail = words.slice(at + 1);
  if (!tail.length) return 'incomplete';
  const [first, next] = tail;
  if (tail.length === 1 && /^(?:here|there)$/u.test(first)
    || tail.length === 2 && /^(?:a|an)$/u.test(first) && /^\p{L}+$/u.test(next)) return 'subject';
  if (tail.length === 2 && /^(?:my|your|his|her|our|their|its)$/u.test(first) && /^\p{L}+$/u.test(next)) return 'predicate';
  if (!/^(?:i|you|he|she|it|we|they|this|that|these|those)$/u.test(first)) return;
  if (tail.length === 1 || tail.length === 2 && /^(?:really|exactly|now|then|today|not)$/u.test(next)) return 'predicate';
  if (tail.length === 2 && /^(?:like|for|about|from|with)$/u.test(next)) return 'preposition';
}

type Evidence = ReturnType<typeof questionEvidence>;

// Check the actual binding, not just the number of traces. A trace in
// the subject's own relative clause cannot fill the matrix predicate.
export function matchesQuestion(tree: RawNode, role: Evidence) {
  if (!role) return true;
  if (role === 'incomplete') return false;
  const question = tree.label === 'SBARQ' ? tree : tree.children.find(part => part.label === 'SBARQ');
  if (!question) return false;
  const [wh, clause] = question.children.filter(part => part.label !== '``');
  if (wh?.label !== 'WHNP' || !clause) return false;
  let marker = wh;
  while (marker.children.length) marker = marker.children[0];
  const index = labelIndex(marker.label);
  const bound = (node: RawNode) => isTraceLabel(node.label) && labelIndex(node.label) === index;
  const parts = clause.children;
  if (role === 'subject') return parts.some(bound) && parts.some(part => part.label === 'VP');
  const subject = parts.findIndex(part => part.label === 'NP' && !part.children.some(bound));
  return clause.label === 'SQ' && subject > 0 && /^VB/u.test(parts[0].label)
    && parts.slice(subject + 1).some(part => part.label === (role === 'predicate' ? 'NP' : 'PP') && part.children.some(bound));
}

// The default head movement follows the selected argument analysis.
// Require both lower head positions for inversion, but only V for a
// subject question. Dependency edges and CCG do not license these links.
export function matchesQuestionProjection(tree: TreeDiagram, role: Evidence) {
  if (!role || role === 'incomplete') return true;
  if (tree.form === 'ccg') return !annotatedIssue(tree);
  if (tree.form !== 'xbar' && tree.form !== 'bare') return true;
  const links = movementPairs(tree.nodes,tree.root,{bare:tree.form === 'bare'});
  const heads = new Set(links.map(link => link.antecedent));
  if (heads.size !== 2 || links.length !== (role === 'subject' ? 2 : 3)) return false;
  if (tree.form === 'bare') return true;
  const parents = new Map(tree.nodes.flatMap(node => node.children.map(id => [id,node.label] as const)));
  const higher = role === 'subject' ? 'T' : 'C';
  const steps = links.filter(link => parents.get(link.antecedent) === higher).map(link => parents.get(link.trace));
  return steps.includes('V') && (higher === 'T' || steps.includes('T'))
    && tree.nodes.some(node => node.label === 'TP') && tree.nodes.some(node => node.label === 'VP');
}

// A direct quotation and a second coordinated question may each have
// their own operator. A single matrix gap cannot stand in for both.
export function acceptsModelQuestion(tree: RawNode, source: string) {
  const quotation = /["“]([^"”]+\?)["”]/u.exec(source);
  const coordinated = /\s+(?:and|or)\s+(?=(?:who|what|where|when|which|whose|why|how)\b)/iu.exec(source);
  if (!quotation && !coordinated) return matchesQuestion(tree,questionEvidence(source));
  const role = questionEvidence(quotation?.[1] ?? source.slice(0,coordinated!.index));
  if (!role) return true;
  const questions: RawNode[] = [];
  function visit(node: RawNode) {
    if (node.label === 'SBARQ') questions.push(node);
    node.children.forEach(visit);
  }
  visit(tree);
  if (coordinated && !quotation && questions.length < 2) return false;
  return questions.some(node => matchesQuestion(node,role));
}

export function matchesQuestionDependency(tree: TreeDiagram, role: Evidence) {
  if (!role || role === 'incomplete') return true;
  const root = tree.nodes.find(node => node.id === tree.root)!;
  const copula = tree.nodes.find(node => node.role === 'cop' && root.children.includes(node.id));
  const subjects = tree.nodes.filter(node => node.role === 'nsubj' && root.children.includes(node.id));
  if (!copula || subjects.length !== 1) return false;
  const subject = subjects[0];
  return role === 'subject' ? subject.order! < copula.order! && copula.order! < root.order!
    : root.order! < copula.order! && copula.order! < subject.order!
      && (role !== 'preposition' || tree.nodes.some(node => node.role === 'case' && root.children.includes(node.id)));
}
