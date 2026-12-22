// Score competing chart derivations before normalization or movement mutates their nodes.
import { clausalSubject, isFiniteVerbPhrase, isReportingVerb, markedInfinitive, propositionalNoun, selectsInfinitive, takesRecipientClause, type RawNode } from './tree-forms';
import { fallbackLemmas, fallbackPos, fallbackVerbReadings } from './tree-lexicon';
import { auxiliaryKey } from './tree-auxiliary';

export interface ChartCandidate {
  cost: number;
  node: RawNode;
}

function firstWord(node: RawNode): string {
  while (node.children.length) node = node.children[0];
  return auxiliaryKey(node.label);
}

function nominalEnd(node: RawNode): boolean {
  if (node.label === 'NP') return true;
  const end = node.children.at(-1);
  return !!end && ['PP', 'ADJP'].includes(node.label) && nominalEnd(end);
}

const motionVerbs = new Set('climb drive fall fly go hike hurry jog march move race ride roll run rush sail slide sprint stroll swim travel turn walk wander'.split(' '));
export function describesMotion(word: string) {
  return motionVerbs.has(word) || fallbackLemmas(word, 'verb').some(lemma => motionVerbs.has(lemma));
}

function hasPredicate(node: RawNode): boolean {
  if (node.label === 'VP' || node.label === 'SQ') return true;
  return node.label === 'S' && node.children.some(hasPredicate);
}

// A comma and a final NP absorbed by an initial subordinate clause
// can hide the matrix subject ("When they left Rome, the gates shut").
function absorbedSubject(clause: RawNode) {
  let tail = clause;
  while (tail.children.length) {
    if (tail.label === 'NP' && tail.children.at(-2)?.label === ',' && tail.children.at(-1)?.label === 'NP') return true;
    tail = tail.children.at(-1)!;
  }
  return false;
}

function finitePredicate(node: RawNode) {
  while (node.label === 'VP' && node.children[0]?.label === 'VP' && node.children.some(part => part.label === 'CC')) {
    node = node.children[0];
  }
  return isFiniteVerbPhrase(node);
}

function structurePenalty(node: RawNode) {
  const parts = node.children;
  if (parts.length < 2) return 0;
  const first = parts[0], last = parts[parts.length - 1];
  if (node.label === 'ADJX' && first.label === 'SBAR' && first.children[0]?.label === 'NP') return 2;
  if (node.label === 'SBAR' && last.label === 'S' && !hasPredicate(last)) return 3;
  if (['NP', 'ADVP', 'ADJP'].includes(node.label) && last.label === 'CC') return 3;
  if (node.label === 'S' && first.label === 'SBAR' && first.children[0]?.label === 'NP' && parts[1].label === 'S') return 3;
  if (node.label === 'S' && (first.label === 'SBAR' || first.label === 'VP')) {
    if (finitePredicate(parts[1]) && absorbedSubject(first)) return 4;
    // Parsing the verb's object as an appositive before that comma
    // leaves the same conflict on the other side of the split.
    const [subject, predicate] = parts[1].children;
    if (parts[1].label === 'S' && subject?.label === 'NP' && predicate && finitePredicate(predicate)
      && first.children.at(-1)?.label !== ',' && absorbedSubject(subject)) return 3;
  }
  if (node.label === 'S' && first.label === 'SBAR' && parts[1].label === 'VP'
    && /^(?:when|while|since|although|because|unless|after|before|if)$/u.test(firstWord(first))
    && isFiniteVerbPhrase(parts[1]) && !clausalSubject(node)) {
    // An initial adjunct does not supply the subject of the following finite predicate.
    return 3;
  }
  if (node.label === 'NP' && first.label === 'NP' && last.label === 'PP'
    && first.children.at(-1)?.label === 'PP' && firstWord(last) === 'of') return 0.7;
  if (node.label !== 'VP') return 0;

  let penalty = 0;
  const coordinator = parts.findIndex(child => child.label === 'CC');
  if (coordinator > 0 && parts[coordinator + 1]?.label === 'VP') {
    const left = parts[coordinator - 1], right = parts[coordinator + 1];
    const firstTag = left.children[0]?.label, secondTag = right.children[0]?.label;
    if (left.label === 'VP' && firstTag && secondTag) {
      // Coordinate like verb forms under a shared modal or infinitive.
      const embedded = left.children.find(part => part.label === 'VP');
      if (secondTag === 'VB' && embedded && (firstTag === 'MD' || markedInfinitive(embedded))
        && !right.children.some(part => part.label === 'SBAR')) penalty += 2;
      // A suffix-compatible noun after an object ("profits and losses")
      // may compete with a verb. Check its frame and agreement together.
      const mismatch = secondTag === 'VB' && /^(?:VBZ|VBD|VBG|VBN)$/u.test(firstTag)
        || secondTag === 'VBZ' && /^(?:VB|VBD|VBG|VBN)$/u.test(firstTag);
      if (mismatch && left.children.some(part => part.label === 'NP' || part.label === 'PP')
        && right.children.slice(1).every(part => part.label === 'PP')
        && fallbackPos(firstWord(right))?.some(([pos]) => pos === 'noun')) penalty += 2.5;
    }
    let tail = left.children.at(-1);
    while (tail?.label === 'VP') tail = tail.children.at(-1);
    if (left.label === 'VP' && /^(?:VBG|VBZ|VBD)$/u.test(left.children[0]?.label) && right.children[0]?.label === 'VB'
      && tail?.label === 'PP') penalty += firstWord(tail) === 'between' ? 3 : 1.8;
    // Keep postverbal arguments and manner modifiers inside their nearest conjunct.
    for (const tail of parts.slice(coordinator + 2)) {
      // A single object following two unsaturated transitive verbs can serve both.
      if (tail.label === 'ADVP' || tail.label === 'NP' && left.children.some(child => child.label === 'NP')) penalty += 1.6;
      // Causal and temporal modifiers frequently scope over both conjuncts.
      if (tail.label === 'PP' && /^(?:at|in|into|for|on|to|with)$/u.test(firstWord(tail))) penalty += 1;
    }
  }
  const verb = parts.find(child => /^VB/u.test(child.label));
  for (let i = 1; i < parts.length; i++) {
    const child = parts[i], previous = parts[i - 1];
    if (child.label === 'SBAR' && previous.label === 'PP' && nominalEnd(previous)
      && firstWord(child) === 'that' && child.children.some(isFiniteVerbPhrase)) penalty += 2;
    if (child.label === 'VP' && previous.label === 'NP' && previous.children.at(-1)?.label === ',' && child.children[0]?.label === 'VBG') penalty += 2;
    if (child.label === 'NP' && previous.label === 'NP') {
      const item = previous.children.at(-1);
      if (previous.children.at(-2)?.label === ',' && item?.label === 'NP' && /ing$/u.test(firstWord(item))) penalty += 2.5;
      if (firstWord(child) === 'that' && child.children.length > 1
        && fallbackVerbReadings.has(firstWord(child.children[1])) && verb && !takesRecipientClause(firstWord(verb))) penalty += 2;
    }
    if (child.label === 'PP' && verb && firstWord(child) === 'to' && selectsInfinitive(firstWord(verb))) {
      const noun = child.children[1];
      if (noun?.label === 'NP' && noun.children[0]?.label !== 'NNP' && fallbackVerbReadings.has(firstWord(noun))) penalty += 2;
    }
    if (previous.label === 'VP' && child.label === 'NP' && (firstWord(previous) === 'to' || markedInfinitive(previous))) penalty += 2;
    if (child.label === 'VP' && previous.label === 'ADVP' && firstWord(previous) === 'not'
      && child.children[0]?.label === 'VBG' && verb && !/^(?:be|is|are|was|were|am|been)$/u.test(firstWord(verb))) penalty += 1.6;
    if (child.label === 'PP' && previous.label === 'PP' && child.children.length > 1) {
      if (firstWord(child) === 'of' && nominalEnd(previous)) penalty += 1.8;
      if (previous.children.at(-1)?.label === 'VP') penalty += 0.9;
    }
    if (child.label === 'WHNP' && nominalEnd(previous) && (i + 1 < parts.length || firstWord(child) === 'that')) penalty += 2.5;
    if (child.label !== 'SBAR' || !nominalEnd(previous)) continue;
    const marker = firstWord(child);
    if (marker === 'that' && previous.label === 'NP' && child.children[0]?.label === 'IN') {
      let end = previous;
      while (end.children.length) end = end.children[end.children.length - 1];
      if (propositionalNoun.test(end.label.toLowerCase())) penalty += 1.4;
    }
    // Addressee + embedded question and copular free relatives also license a VP attachment.
    if (/^(?:who|whom|whose|which)$/u.test(marker) && (!verb || !takesRecipientClause(firstWord(verb)))
      && firstWord(previous) !== 'it') penalty += 2;
    if (child.children[0]?.label === 'NP' && previous.children.length > 1 && verb && /^(?:be|is|are|was|were|am|'s|'re|'m)$/u.test(firstWord(verb))) penalty += 2;
  }
  return penalty;
}

export type CandidatePreference = (candidate: ChartCandidate, previous: ChartCandidate) => boolean;

function frontedDeclarative(part: RawNode): boolean {
  const clause = part.label === 'ADJX' ? part.children[0] : part;
  return clause?.label === 'SBAR' && clause.children[0]?.label === 'NP' && clause.children.some(child => child.label === 'VP')
    || part.label === 'ADJX' && clause?.label === 'VP' && isFiniteVerbPhrase(clause);
}

// Track the matrix predicate by token position to distinguish repeated verbs.
function matrixFinitePosition(root: RawNode, penalty: (node: RawNode) => number): number | undefined {
  let clause = root, displaced = false;
  while (clause.label === 'S') {
    const predicateAt = clause.children.findLastIndex(part => part.label === 'VP');
    const nextClause = clause.children.findIndex(part => part.label === 'S');
    const boundary = predicateAt >= 0 ? predicateAt : nextClause;
    if (boundary < 0) return undefined;
    displaced ||= clause.children.slice(0, boundary).some(frontedDeclarative);
    if (predicateAt >= 0) {
      const subject = clause.children[predicateAt - 1];
      if (structurePenalty(clause)) return undefined;
      const predicateWord = firstWord(clause.children[predicateAt]);
      if (displaced && !isReportingVerb(predicateWord)) return undefined;
      let predicate = clause.children[predicateAt];
      while (predicate.children[0]?.label === 'VP') predicate = predicate.children[0];
      const imperative = !subject && clause !== root && predicate.children[0]?.label === 'VB';
      const nominal = subject?.label === 'NP' && !penalty(subject);
      const nonfinite = subject?.label === 'VP' && /^(?:TO|VBG)$/u.test(subject.children[0]?.label);
      if (!imperative && !nominal && !nonfinite) return undefined;
      if (predicate.children.some(part => part.label === 'SBAR' && part.children[0]?.label === 'VP')) return undefined;
      let noun: RawNode | undefined = subject;
      while (noun?.label === 'NOM' || noun?.label === 'NP') noun = noun.children.at(-1);
      const plural = noun && /^(?:NNS|NNPS)$/u.test(noun.label);
      const finite = predicate.children.find(part => /^(?:MD|VB[DZP])$/u.test(part.label) || (imperative || plural) && part.label === 'VB');
      if (!finite) return undefined;
      let offset = 0;
      function locate(node: RawNode): boolean {
        if (node === finite) return true;
        if (node.children.length) return node.children.some(locate);
        offset++;
        return false;
      }
      locate(root);
      return offset;
    }
    const inner = clause.children.find(part => part.label === 'S');
    if (!inner) break;
    clause = inner;
  }
  return undefined;
}

// Prefix counts make checking whether a chart span intersects a suspect constituent constant time.
function conflictBoundaries(root: RawNode) {
  const counts = [0];
  function visit(node: RawNode, suspect: boolean) {
    if (!node.children.length) {
      counts.push(counts[counts.length - 1] + Number(suspect));
      return;
    }
    const active = suspect || structurePenalty(node) > 0;
    for (const child of node.children) visit(child, active);
  }
  visit(root, false);
  return (start: number, end: number) => counts[start] !== counts[end];
}

export function selectChartTree(search: (prefers?: CandidatePreference, intersects?: (start: number, end: number) => boolean) => ChartCandidate | undefined) {
  const cache = new WeakMap<RawNode, number>();
  // Count each constituent once on its final tree, even after flattening.
  function penalty(node: RawNode): number {
    const known = cache.get(node);
    if (known !== undefined) return known;
    let score = structurePenalty(node);
    for (const child of node.children) if (child.children[0]?.children.length) score += penalty(child);
    cache.set(node, score);
    return score;
  }
  function prefers(candidate: ChartCandidate, previous: ChartCandidate) {
    const limit = previous.cost + penalty(previous.node);
    return candidate.cost < limit && candidate.cost + penalty(candidate.node) < limit;
  }
  const baseline = search();
  if (!baseline) return search(prefers);
  const originalPenalty = penalty(baseline.node);
  if (originalPenalty === 0) return baseline;
  const alternative = search(prefers, conflictBoundaries(baseline.node));
  if (!alternative || penalty(alternative.node) >= originalPenalty || !prefers(alternative, baseline)) return baseline;
  const anchor = matrixFinitePosition(baseline.node, penalty);
  return anchor === undefined || matrixFinitePosition(alternative.node, penalty) === anchor ? alternative : baseline;
}
