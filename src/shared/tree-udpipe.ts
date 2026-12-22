// Conservative repairs for the bundled English dependency model.
import type { TreeDiagram } from './tree';
import { auxiliaryKey } from './tree-auxiliary';
import { artifactNouns, directObjectFrames, fallbackLemmas, fallbackPos, fallbackVerbReadings, finiteClauseVerbs } from './tree-lexicon';
import {
  bareComplementVerbs, byAdjunct, degreeMeasure, filledPause, pairedPause, gerundCompound, impersonalRaising, isDurationNoun, infinitiveAdjective, licensesFiniteExtraposition, licensesInfinitiveExtraposition,
  medialAdverb, numberedEntity, numeralScales, parallelGerunds, propositionalNoun, rateUnit, selectsAdjectivePreposition, selectsAdjectivalForClause,
  selectsFiniteClause, selectsGerund, selectsInterrogative, selectsNominalPreposition, selectsShortQuestion,
  selectsObjectActivity, selectsObjectInfinitive, selectsObjectPP, selectsPrepositionalVerb, takesObjectControl, takesRecipientClause,
} from './tree-forms';
import { calendarMonth } from './tree-dates';
import { bracketPairs } from './tree-punctuation';
import { numericRange } from './tree-dependency-words';
import { refineModelClauses } from './tree-model-clauses';

export type ModelDependencyRow = { index: number; word: string; head: number; role: string; pos: string; lemma: string; tag: string };

// Only request a chart comparison for a potential selected question,
// temporal wh phrase, or an ambiguous nominal clause boundary.
export function modelClauseMarkers(rows: ModelDependencyRow[]) {
  return rows.filter((row, i) => {
    const word = row.word.toLowerCase();
    if (word.endsWith('ing') && i > 0 && row.word === word) {
      const marked = rows[i - 1].word.toLowerCase() === 'that';
      const governor = rows[i - (marked ? 2 : 1)];
      return governor?.pos === 'VERB' && (selectsFiniteClause(governor.lemma)
        || marked && (artifactNouns.has(word) || gerundCompound(word, rows[i + 1]?.word.toLowerCase() ?? '')));
    }
    const final = row.head > 0 && row.head < row.index && (!rows[i + 1] || rows[i + 1].pos === 'PUNCT');
    if (final && word === 'to' && /^(?:obl|advmod)$/u.test(row.role) && /^(?:IN|TO)$/u.test(row.tag)) return true;
    if (final && row.tag === 'WRB' && /^(?:where|how|when|why)$/u.test(word)
      && selectsShortQuestion(rows[row.head - 1].lemma)) return true;
    if (word === 'to' && row.role === 'mark') {
      const predicate = rows[row.head - 1], previous = rows[i - 1];
      if (!previous || !predicate || predicate.index <= row.index) return false;
      const governor = rows[previous.head - 1];
      return predicate.role === 'acl' && predicate.head === previous.index && previous.role === 'obj'
        && governor && (takesObjectControl(governor.lemma) || governor.lemma === 'need')
        || predicate.role === 'xcomp' && predicate.head === previous.head && previous.role === 'obj'
          && /^(?:some|any|no|every)thing$/iu.test(previous.word);
    }
    if (word === 'that') {
      const noun = rows[i - 1], predicate = rows[row.head - 1];
      if (noun?.pos !== 'NOUN' || !predicate || predicate.index <= row.index) return false;
      if (row.role === 'mark') return predicate.role === 'acl' || noun.role === 'nsubj' && noun.head === predicate.index
        || /^(?:ccomp|advcl)$/u.test(predicate.role) && (predicate.head === noun.index || predicate.head === noun.head);
      if (predicate.role !== 'acl:relcl') return false;
      if (predicate.head === noun.head && noun.role === 'obj') return row.role === 'obj';
      if (predicate.head !== noun.index) return false;
      return row.role === 'obl' || row.role === 'obj' && (propositionalNoun.test(noun.lemma)
        || takesRecipientClause(rows[noun.head - 1]?.lemma ?? '') || /^(?:case|mark)$/u.test(rows[predicate.index]?.role));
    }
    if (!/^(?:which|what|whose|who|whom|where|how|why|when)$/u.test(word)) return false;
    // The time of the matrix event and a question about time are
    // ambiguous after predicates such as "tell" and "know".
    if (word === 'when' && rows[i + 1]?.lemma !== 'to') return false;
    if (!i) return /^(?:which|what)$/u.test(word) && rows[1]?.role === 'obj';
    const previous = rows[i - 1];
    const predicate = rows[previous.head - 1];
    return previous.pos === 'VERB' && selectsInterrogative(previous.lemma)
      || /^(?:obj|iobj)$/u.test(previous.role) && previous.head < row.index
        && predicate && takesRecipientClause(predicate.lemma)
      || previous.role === 'nsubj' && predicate?.role === 'ccomp' && predicate.index > row.index
        && predicate.head < row.index && takesRecipientClause(rows[predicate.head - 1]?.lemma ?? '');
  });
}

type ChartEdge = Pick<ModelDependencyRow, 'head' | 'role'>;

export function modelGerundLists(rows: ModelDependencyRow[]) {
  return rows.flatMap((cc, i) => {
    if (cc.role !== 'cc' || i < 3 || rows[i - 1].tag !== 'NNS' || rows[i + 2]?.tag !== 'NNS') return [];
    const [governor, left, first, , right, last] = rows.slice(i - 3, i + 3);
    const reading = parallelGerunds(governor.word.toLowerCase(), left.word.toLowerCase(), first.word.toLowerCase(),
      right.word.toLowerCase(), last.word.toLowerCase());
    return reading ? [{ governor, left, first, cc, right, last, reading }] : [];
  });
}

// Both half-spans must agree with a complete lexical analysis and be
// closed to outside dependents. Preserve mixed or modified lists.
export function reconcileGerundLists(rows: ModelDependencyRow[], lists: ReturnType<typeof modelGerundLists>, edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const matches = (row: ModelDependencyRow, head: ModelDependencyRow, role: string) =>
    edge(row).head === head.index && edge(row).role === role;
  for (const { governor, left, first, cc, right, last, reading } of lists) {
    const verbal = reading === 'VP';
    const complete = verbal
      ? matches(left, governor, 'xcomp') && matches(first, left, 'obj') && matches(cc, right, 'cc')
        && matches(right, left, 'conj') && matches(last, right, 'obj')
      : matches(left, first, 'compound') && matches(first, governor, 'obj') && matches(cc, last, 'cc')
        && matches(right, last, 'compound') && matches(last, first, 'conj');
    if (!complete) continue;
    const inside = (i: number) => i >= left.index && i <= last.index;
    if (governor.pos === 'VERB') {
      if (governor.head !== edge(governor).head || rows.some(row => inside(row.index)
        ? !inside(row.head) && row.head !== governor.index : inside(row.head))) continue;
    } else {
      // A preposition, noun or adjective reading can leave a plural
      // subject with no finite predicate. Only restore a full clause
      // when the list accounts for the entire predicate and no other
      // subject, possessive, tense marker or modifier competes with it.
      const subject = rows[governor.index - 2];
      if (edge(governor).head !== 0 || subject?.tag !== 'NNS' || !matches(subject, governor, 'nsubj')
        || !fallbackVerbReadings.has(governor.word.toLowerCase()) || !/^(?:IN|NN|JJ)$/u.test(governor.tag)
        || rows.some(row => row.index < subject.index
          ? !/^(?:det|amod|compound|nummod)$/u.test(row.role) || edge(row).head !== subject.index || edge(row).role !== row.role
          : row.index > last.index ? row.role !== 'punct' || edge(row).role !== 'punct'
          : /^(?:aux|cop|ccomp|nsubj:pass|expl|case:poss)$/u.test(row.role) || /^(?:VBD|VBP|VBZ|MD|POS)$/u.test(row.tag))) continue;
      for (const row of rows) if (!inside(row.index)) Object.assign(row, edge(row));
      Object.assign(governor, { pos: 'VERB', tag: 'VBP' });
    }
    for (const part of [left, first, cc, right, last]) Object.assign(part, edge(part));
    for (const part of [left, right]) Object.assign(part, verbal ? { tag: 'VBG', pos: 'VERB' } : { tag: 'NN', pos: 'NOUN' });
  }
}

// Repetition alone is insufficient: require a written interruption and
// an exact match with the immediately resumed words.
export function modelRestarts(rows: ModelDependencyRow[]) {
  const spans: ModelDependencyRow[][] = [];
  for (const [i, row] of rows.entries()) {
    const filled = i + 2 < rows.length && pairedPause(row.word, rows[i + 1].word, rows[i + 2].word);
    if (!filled && !/^(?:--|—|–|,|\.{3}|…)$/u.test(row.word)) continue;
    const next = i + (filled ? 3 : 1);
    for (let size = Math.min(3, i); size > 0; size--) {
      const prefix = rows.slice(i - size, i);
      if (row.word === ',' && !/^(?:DT|PRP\$?)$/u.test(prefix[0].tag)) continue;
      if (!prefix.every((word, j) => auxiliaryKey(word.word) === auxiliaryKey(rows[next + j]?.word ?? ''))) continue;
      spans.push(rows.slice(i - size, next));
      break;
    }
  }
  return spans;
}

export function reconcileRestarts(rows: ModelDependencyRow[], spans: ModelDependencyRow[][], edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  for (const span of spans) {
    const mark = span.at(-1)!;
    const anchor = rows[edge(mark).head - 1];
    if (edge(mark).role !== 'punct' || !span.includes(anchor)) continue;
    const filled = edge(anchor).role === 'discourse' && filledPause.test(anchor.word);
    const edit = filled ? rows[edge(anchor).head - 1] : anchor;
    if (!span.includes(edit) || edge(edit).role !== 'reparandum'
      || span.some(row => row !== edit && !span.includes(rows[edge(row).head - 1]))) continue;
    const resumed = rows[edge(edit).head - 1];
    if (!resumed || resumed.index <= mark.index || !rows.slice(mark.index, mark.index + span.length - (filled ? 3 : 1))
      .some(row => row === resumed || row.head === resumed.index && edge(row).head === resumed.index)) continue;
    const outside = rows.filter(row => !span.includes(row) && span.includes(rows[row.head - 1]));
    if (outside.some(row => row !== resumed && (row.role !== 'punct' || edge(row).head !== resumed.index))) continue;
    // Only the resumed head can inherit the abandoned unit's attachment.
    if (outside.includes(resumed)) {
      if (edge(resumed).head !== edit.head && !(filled && !edge(resumed).head && !anchor.head && edit.head === anchor.index)) continue;
      Object.assign(resumed, edge(resumed));
    } else {
      if (span.some(row => row.head === 0)) continue;
      if (resumed.role === 'parataxis' && edge(resumed).role === 'ccomp' && resumed.head === edge(resumed).head
        && edit.head === resumed.head && edit.role === 'obj') resumed.role = 'ccomp';
    }
    for (const row of span) Object.assign(row, edge(row));
    for (const row of outside) if (row.role === 'punct') row.head = resumed.index;
    // A resumed inverted subject may have become the object of its
    // auxiliary. Do not introduce a second subject of the lexical verb.
    if (!rows.some(row => row.head === resumed.index && row.role.startsWith('nsubj'))) {
      const subject = rows.find(row => row.index > mark.index && row.index < resumed.index
        && row.role === 'obj' && edge(row).head === resumed.index && edge(row).role === 'nsubj'
        && row.head > mark.index && row.head < row.index && rows[row.head - 1].head === resumed.index && edges[row.head - 1].role === 'aux'
        && edges[row.head - 1].head === resumed.index);
      if (subject) Object.assign(subject, edge(subject));
    }
  }
}

// A pair of delimiters can split a determiner from its noun, or a
// subject from its verb. A single comma or a list of nouns is not enough
// evidence to run a second parser on the sentence.
export function modelInterruptions(rows: ModelDependencyRow[]) {
  const pairs: [ModelDependencyRow, ModelDependencyRow][] = [];
  // Each level owns its commas and dashes. A nested aside must
  // neither replace its outer opener nor close an outside comma.
  const brackets: ModelDependencyRow[] = [];
  const levels = [new Map<string, ModelDependencyRow>()];
  for (const close of rows) {
    if (bracketPairs.has(close.word)) {
      brackets.push(close);
      levels.push(new Map());
      continue;
    }
    let open: ModelDependencyRow | undefined;
    if (/^[)\]}]$/u.test(close.word)) {
      open = brackets.pop();
      if (!open) continue;
      levels.pop();
      if (bracketPairs.get(open.word) !== close.word) continue;
    } else {
      if (!/^(?:[,—–]|--?)$/u.test(close.word) || close.tag === 'HYPH') continue;
      const separators = levels.at(-1)!;
      open = separators.get(close.word);
      separators.set(close.word, close);
    }
    if (open && open.index > 1 && close.index < rows.length && close.index > open.index + 1) {
      const first = rows[open.index], left = rows[open.index - 2], right = rows[close.index];
      if (close.index === open.index + 2 && filledPause.test(first.word)
        || (left.tag === 'MD' || /^(?:be|do|have)$/u.test(left.lemma)) && /^(?:VB|JJ)/u.test(right.tag)
        || left.lemma === 'be' && /^(?:PRP|IN)$/u.test(first.tag) && /^(?:DT|PRP\$)$/u.test(right.tag)
        || open.word !== ',' && /^(?:NOUN|PROPN)$/u.test(left.pos)
          && (/^(?:who|whom|whose|which|where|when)$/iu.test(first.word)
            || first.tag === 'DT' && /^(?:VB|MD|IN)/u.test(right.tag))
        || close.index > open.index + 2 && /^(?:JJ|VBN|VBD|RB)/u.test(first.tag)
          && /^(?:NOUN|PROPN|PRON)$/u.test(left.pos) && /^(?:VB|MD)/u.test(right.tag)) pairs.push([open, close]);
    }
  }
  return pairs;
}

export function reconcileInterruptions(rows: ModelDependencyRow[], pairs: ReturnType<typeof modelInterruptions>, edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const parent = (row: ModelDependencyRow) => rows[edge(row).head - 1];
  const verb = rows.find(row => !edge(row).head);
  if (!verb) return;
  const subject = rows.find(row => parent(row) === verb && /^nsubj(?::pass)?$/u.test(edge(row).role));
  const object = rows.find(row => parent(row) === verb && edge(row).role === 'obj' && row.index > verb.index);
  for (const [open, close] of pairs) {
    const inner = parent(open);
    if (!inner || parent(close) !== inner || inner.index <= open.index || inner.index >= close.index
      || edge(open).role !== 'punct' || edge(close).role !== 'punct') continue;
    const owner = parent(inner);
    const left = rows[open.index - 2], first = rows[open.index];
    const localSubject = rows.find(row => row.index > open.index && row.index < close.index
      && parent(row) === inner && edge(row).role === 'nsubj' && row.head === inner.index);
    // An aside can split an auxiliary chain. The model may have stopped
    // at the auxiliary or read the continuation as the aside's complement.
    // Require an independently complete outer clause and a closed aside.
    if (owner === verb && parent(left) === verb && /^(?:aux(?::pass)?|cop)$/u.test(edge(left).role)
      && subject && subject.index < left.index && subject.role.startsWith('nsubj')
      && verb.index > close.index && /^(?:VERB|ADJ)$/u.test(verb.pos)
      && (edge(inner).role === 'advmod' && close.index === open.index + 2 && inner.pos === 'ADV'
        || /^(?:parataxis|advcl)$/u.test(edge(inner).role) && localSubject?.role === 'nsubj')) {
      const frame = [verb.index, left.index, inner.index];
      const between = rows.slice(close.index, verb.index - 1);
      if (!frame.includes(subject.head) || !frame.some(index => rows[index - 1].head === 0)
        || verb.head && !frame.includes(verb.head) || inner.head && !frame.includes(inner.head)
        || between.some(part => parent(part) !== verb || !/^aux(?::pass)?$/u.test(edge(part).role))
        || rows.some(part => part !== subject && part !== localSubject && frame.includes(part.head)
          && /^(?:nsubj|csubj|expl)/u.test(part.role))) continue;
      for (const part of [subject, left, open, inner, close, ...between, verb]) Object.assign(part, edge(part));
      // The chart can take an adjective such as "clear" as a verb.
      if (left.lemma === 'be' && verb.pos === 'ADJ' && !between.length) left.role = 'cop';
      for (const part of rows) if (frame.includes(part.head) && parent(part) === verb
        && part.role === edge(part).role && /^(?:punct|conj|advmod)$/u.test(part.role)) part.head = verb.index;
      continue;
    }
    // An explicit, complete parenthesized question is an aside. Its
    // question mark stays within the brackets.
    const stop = rows[close.index - 2];
    if (bracketPairs.has(open.word) && stop.word === '?' && parent(stop) === inner && localSubject?.role === 'nsubj'
      && edge(inner).role === 'parataxis' && /^(?:acl:relcl|parataxis)$/u.test(inner.role)
      && verb.head === 0 && (owner === left || owner === verb) && [left.index, verb.index].includes(inner.head)) {
      for (const row of [open, inner, stop, close]) Object.assign(row, edge(row));
      continue;
    }
    // When a parenthetical verb heads the clause, its apparent object
    // may be the predicate noun of the interrupted copular clause.
    if (left.lemma === 'be' && parent(left) === verb && edge(left).role === 'cop' && verb.pos === 'NOUN'
      && owner === verb && /^(?:advcl|parataxis)$/u.test(edge(inner).role) && localSubject?.role === 'nsubj'
      && subject && subject.index < left.index && subject.role.startsWith('nsubj')
      && (left.head === 0 || inner.head === 0) && [inner.index, left.index].includes(subject.head)
      && [inner.index, left.index].includes(verb.head) && verb.index > close.index
      && rows.some(row => row.index > close.index && row.head === verb.index && row.role === 'det')) {
      for (const row of [subject, left, open, inner, close, verb]) Object.assign(row, edge(row));
      continue;
    }
    const governor: ModelDependencyRow | undefined = rows[left.head - 1];
    if (owner === left && governor && /^(?:nsubj|obj|iobj|obl)(?::|$)/u.test(left.role)
      && (governor === verb && !verb.head || governor.pos === 'VERB' && inner.role === 'acl:relcl' && inner.head === governor.index)) {
      // Two nouns competing for the same argument slot, with a complete
      // second noun phrase between delimiters, support apposition.
      const duplicate = edge(inner).role === 'appos' && inner.head === left.head && inner.role === left.role
        && /^(?:nsubj|obj)$/u.test(inner.role) && first.head === inner.index && first.role === 'det';
      const relative = edge(inner).role === 'acl:relcl' && localSubject
        && (inner.head === left.index || inner.head === governor.index && /^(?:advcl|parataxis|acl:relcl)$/u.test(inner.role))
        && (localSubject.role === 'nsubj' || localSubject.role === 'compound' && first.role === 'nmod:poss'
          && parent(first) === localSubject);
      if (duplicate || relative) {
        if (relative && localSubject) {
          Object.assign(localSubject, edge(localSubject));
          if (parent(first) === localSubject) Object.assign(first, edge(first));
        }
        for (const row of rows) if (row.index > close.index && row.head > open.index && row.head < close.index
          && parent(row) === governor && /^(?:obl|advcl)(?::|$)/u.test(row.role)
          && row.role.replace(/:tmod$/u, ':unmarked') === edge(row).role) row.head = governor.index;
        for (const row of [open, inner, close]) Object.assign(row, edge(row));
        continue;
      }
    }
    if (!/^VB/u.test(verb.tag) || !subject || subject.index >= verb.index) continue;
    const pause = filledPause.test(inner.word) && edge(inner).role === 'discourse';
    if (pause) {
      if (owner !== verb && owner !== subject && owner !== object) continue;
      if (owner === verb && inner.role === 'discourse' && inner.head > close.index
        && /^(?:WDT|WP|WRB|IN)$/u.test(rows[close.index].tag)) continue;
    } else {
      if (subject.index !== open.index - 1 || verb.index <= close.index) continue;
      const description = owner === verb && edge(inner).role === 'advcl' && inner.pos === 'ADJ';
      const participle = owner === subject && edge(inner).role === 'acl' && /^(?:VBN|VBD)$/u.test(inner.tag);
      if (!description && !participle) continue;
      if (rows.slice(open.index, close.index - 1).some(row => /^nsubj/u.test(edge(row).role))) continue;
    }
    // Admit a root change only with a second, overt argument and a
    // complete local frame. Nothing can point back through an unrelated
    // model edge, even when it made the subject or the aside the root.
    const frame = new Set([subject, verb, inner, open, close]);
    const original = rows.find(row => !row.head);
    if (original !== verb && (!object || original !== inner && original !== subject)) continue;
    if (object && (original !== verb || owner === object || object.head === verb.index && object.role === 'obj')) frame.add(object);
    if (rows.some(row => !frame.has(row) && row.head === verb.index && /^(?:nsubj|csubj|obj)/u.test(row.role))) continue;
    for (const row of rows) {
      if (frame.has(row) || frame.has(parent(row)) && /^(?:det|punct|aux|aux:pass)$/u.test(edge(row).role)) Object.assign(row, edge(row));
    }
  }
}

// Follow the selected complement path from a fronted argument back
// to its question. Only change this path and its grammatical markers.
// A model object already filling the lower slot blocks the repair.
export function reconcileQuestionPath(rows: ModelDependencyRow[], marker: ModelDependencyRow, edges: ChartEdge[]) {
  const degree = marker.word.toLowerCase() === 'how';
  const locative = marker.word.toLowerCase() === 'where';
  if (!degree && !locative && !/^(?:what|which|who|whom|whose)$/iu.test(marker.word)) return false;
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const parent = (row: ModelDependencyRow) => rows[edge(row).head - 1];
  const argument = /^(?:det|nmod:poss)$/u.test(edge(marker).role) ? parent(marker) : marker;
  if (!argument || argument.index < marker.index || (!degree && !/^(?:obj|obl)$/u.test(edge(argument).role))) return false;
  // In a degree question, "how" modifies a fronted predicate. A
  // selected PP or marked subordinate clause can remain in situ.
  const adjective = degree ? parent(marker) : undefined;
  if (degree && (edge(marker).role !== 'advmod' || adjective?.index !== marker.index + 1
    || !/^(?:JJ|RB)/u.test(adjective.tag) || !rows.some(row => parent(row) === adjective && edge(row).role === 'cop' && row.lemma === 'be'))) return false;
  const modifiers = adjective ? rows.filter(row => {
    if (parent(row) !== adjective || row.index <= adjective.index) return false;
    const prep = rows.find(part => parent(part) === row && part.head === row.index && edge(part).role === 'case');
    if (edge(row).role === 'obl' && prep) {
      return selectsAdjectivePreposition(adjective.lemma, prep.lemma)
        || prep.lemma === 'for' && selectsAdjectivalForClause(adjective.lemma)
        || prep.lemma === 'to' && adjective.lemma === 'far' && rows.some(part => part.index < prep.index && part.lemma === 'from');
    }
    return edge(row).role === 'advcl' && rows.some(part => parent(part) === row && part.head === row.index
      && /^(?:when|before|after|since|until)$/u.test(part.lemma) && /^(?:mark|advmod)$/u.test(part.role));
  }) : [];
  const target = adjective ? rows.find(row => parent(row) === adjective && /^(?:csubj|xcomp|ccomp)$/u.test(edge(row).role)
    && rows.some(part => parent(part) === row && edge(part).role === 'mark' && /^(?:that|to)$/u.test(part.lemma)))
    ?? modifiers[0] : parent(argument);
  if (!target || target.index <= argument.index) return false;
  const stranded = rows.find(row => row.index > target.index && edge(row).role === 'case' && parent(row) === argument);
  if ((locative || edge(argument).role === 'obl') && !stranded) return false;
  if (!degree && !stranded && rows.some(row => row !== marker && row !== argument && row.head === target.index && row.role === 'obj')) return false;
  const changed = new Set([marker, argument, ...modifiers]);
  if (stranded) {
    if (!/^(?:IN|TO|RP|RB)$/u.test(stranded.tag)) return false;
    changed.add(stranded);
    // The two prepositions can have been assigned the same object.
    // Leave the overt adjunct under its predicate, with its own case.
    const next = rows[stranded.index];
    const adjunct = next && parent(next);
    if (adjunct && edge(next).role === 'case' && edge(adjunct).role === 'obl' && parent(adjunct) === target
      && (next.head === adjunct.index || next.head === stranded.index && next.role === 'case'
        || next.role === 'advcl' && next.tag === 'VBG' && adjunct.head === next.index && adjunct.role === 'obj')) {
      changed.add(next);
      changed.add(adjunct);
    }
  }
  const embedded = marker.index > 1;
  let predicate = adjective && modifiers.includes(target) ? adjective : target;
  let nonfinite = false, finite = false, copula = false, interrupted = false;
  while (true) {
    const owner = parent(predicate);
    const parts = rows.filter(row => parent(row) === predicate);
    const subjects = parts.filter(row => /^nsubj(?::pass)?$/u.test(edge(row).role)
      || edge(row).role === 'expl' && row.lemma === 'it' && parts.some(part => edge(part).role === 'csubj'));
    const mark = parts.find(row => edge(row).role === 'mark' && row.lemma === 'to');
    if (mark && /^(?:xcomp|csubj|ccomp)$/u.test(edge(predicate).role)) {
      // A for-infinitive supplies its own subject. A controlled
      // infinitive instead shares the subject of the higher clause.
      const preposition = parts.find(row => edge(row).role === 'mark' && row.lemma === 'for');
      if (preposition ? subjects.length !== 1 || subjects[0].index <= preposition.index || subjects[0].index >= mark.index : subjects.length) return false;
      if (mark.index >= predicate.index || mark.head !== predicate.index && predicate.role !== 'xcomp') return false;
      nonfinite = true;
    } else if (owner && edge(predicate).role === 'xcomp' && !subjects.length
      && (/^(?:VB|VBG|VBP)$/u.test(predicate.tag) || fallbackVerbReadings.has(predicate.word.toLowerCase()))) {
      // A bare predicate after a perception or causative verb needs
      // an overt intervening object or an independently marked passive.
      if (predicate.tag === 'VBG' ? !selectsObjectActivity(owner.lemma) : !bareComplementVerbs.includes(owner.lemma)) return false;
      const controller = rows.find(row => parent(row) === owner && edge(row).role === 'obj'
        && row.index > owner.index && row.index < predicate.index);
      const pass = rows.some(row => parent(row) === owner && edge(row).role === 'aux:pass' && row.lemma === 'be');
      if (controller) {
        if (controller.head !== owner.index && controller.head !== predicate.index && predicate.head !== controller.index) return false;
        changed.add(controller);
      } else if (!pass) return false;
      nonfinite = true;
    } else {
      if (subjects.length !== 1 || subjects[0].index <= argument.index) return false;
      if (predicate === adjective ? subjects[0].index <= predicate.index || subjects[0].index >= target.index
        : subjects[0].index >= predicate.index) return false;
      copula ||= parts.some(row => edge(row).role === 'cop' && row.lemma === 'be');
      // "Who did you see reading ...?" extracts the controller. The
      // participle's subject is not a second overt noun.
      if (predicate === target && edge(argument).role === 'obj') {
        const activity = parts.find(row => row.index > predicate.index && edge(row).role === 'xcomp'
          && (row.tag === 'VBG' && selectsObjectActivity(predicate.lemma)
            || row.tag === 'VB' && bareComplementVerbs.includes(predicate.lemma)));
        if (activity && !rows.some(row => row.head === activity.index && /^nsubj/u.test(row.role) && row !== argument && row !== predicate)) {
          changed.add(activity);
          nonfinite = true;
        }
      }
      // A bracketed adjunct after "that" belongs to its own finite
      // clause. Require both delimiters, a subject and the inner head.
      const that = parts.find(row => edge(row).role === 'mark' && row.lemma === 'that');
      const open = that && rows[that.index];
      if (open?.word === ',' && owner && edge(predicate).role === 'ccomp') {
        const inner = parent(open);
        const close = rows.slice(open.index, subjects[0].index - 1).find(row => row.word === ',');
        if (close && inner && parent(close) === inner && parent(inner) === predicate
          && open.index < inner.index && inner.index < close.index && /^(?:advcl|obl)$/u.test(edge(inner).role)) {
          changed.add(inner);
          interrupted = true;
        }
      }
      finite = true;
    }
    changed.add(predicate);
    for (const part of parts) {
      if (/^(?:aux|cop|mark|nsubj|expl)(?::pass)?$/u.test(edge(part).role)) changed.add(part);
    }
    if (!owner || owner.index < marker.index) break;
    if (owner.index <= argument.index || owner.index >= predicate.index || !/^(?:ccomp|xcomp|csubj)$/u.test(edge(predicate).role)) return false;
    predicate = owner;
  }
  if (!finite || !nonfinite && !stranded && !interrupted && !(copula && target !== predicate)) return false;
  if (embedded) {
    const selector = parent(predicate);
    if (edge(predicate).role !== 'ccomp' || selector?.index !== marker.index - 1
      || !selectsInterrogative(selector.lemma) || selector.pos !== 'VERB') return false;
    // A misattached selector can be a descendant of the question in
    // the original model tree. Do not create a cycle when reattaching.
    for (let owner = selector, hops = 0; owner; owner = rows[owner.head - 1]) {
      if (changed.has(owner) || owner.index >= marker.index || ++hops > rows.length) return false;
    }
    // Do not carry the selecting predicate or a second question into this one.
    if (rows.slice(marker.index - 1, target.index).some(row => row.pos === 'CCONJ' || row.pos === 'PUNCT'
      || row.head < marker.index && row.head !== selector.index)) return false;
  } else {
    const root = rows.find(row => !row.head);
    if (parent(predicate) || !root || !changed.has(root)) return false;
    const doSupport = root.lemma === 'do' && edge(root).role === 'aux' && parent(root) === predicate
      && fallbackVerbReadings.has(predicate.word.toLowerCase());
    const splitReport = interrupted && predicate.role === 'parataxis' && predicate.head === root.index
      && parent(root) === predicate && edge(root).role === 'ccomp';
    if (root !== predicate && !doSupport && !splitReport && !rows.some(row => changed.has(row) && row.lemma === 'be'
      && /^(?:cop|aux)(?::pass)?$/u.test(edge(row).role))) return false;
  }
  // Every changed arc ends on this path or the unchanged selector.
  for (const row of rows) {
    if (changed.has(row) || changed.has(parent(row)) && /^(?:det|punct)$/u.test(edge(row).role)) Object.assign(row, edge(row));
  }
  return true;
}

// A gerund can be the subject of a finite complement. The older model
// sometimes makes it the predicate, leaving the finite verb inside a
// nominal. Accept only a closed complement with the same governor in
// both analyses. Protect outside dependents and coordinated predicates.
function reconcileActivityClause(rows: ModelDependencyRow[], activity: ModelDependencyRow, edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const before = rows[activity.index - 2];
  const that = before.word.toLowerCase() === 'that' ? before : undefined;
  const governor = that ? rows[that.index - 2] : before;
  if (!governor || edge(governor).head !== governor.head || edge(governor).role !== governor.role) return;
  const start = (that ?? activity).index;
  const stop = rows.find(row => row.index >= start && row.pos === 'PUNCT')?.index ?? rows.length + 1;
  const inside = (index: number) => index >= start && index < stop;
  const span = rows.slice(start - 1, stop - 1);
  const subject = edge(activity).role === 'compound' ? rows[activity.index] : activity;
  if (!subject || !inside(subject.index)) return;
  const nominal = subject === activity ? artifactNouns.has(activity.word.toLowerCase())
    : edge(activity).head === subject.index && gerundCompound(activity.word.toLowerCase(), subject.word.toLowerCase());
  const demonstrative = that && nominal && edge(that).role === 'det' && edge(that).head === subject.index;
  if (demonstrative && edge(subject).role === 'obj') {
    if (edge(subject).head !== governor.index || subject.index !== stop - 1) return;
  } else {
    const predicate = rows[edge(subject).head - 1];
    if (!predicate || !inside(predicate.index) || predicate.index <= subject.index || !selectsFiniteClause(governor.lemma)
      || edge(predicate).role !== 'ccomp' || edge(predicate).head !== governor.index) return;
    if (that && !demonstrative && (edge(that).role !== 'mark' || edge(that).head !== predicate.index)) return;
    // Without "that", verbs accepting both frames need independent
    // support for a finite predicate rather than a gerund complement.
    if (!that && selectsGerund(governor.lemma) && !span.some(row => /^(?:VBD|VBP|VBZ|MD)$/u.test(row.tag)
      && (row === predicate || edge(row).head === predicate.index && /^(?:cop|aux)$/u.test(edge(row).role)))) return;
    if (edge(subject).role === 'csubj') {
      if (subject !== activity || !fallbackLemmas(activity.word.toLowerCase(), 'verb').some(lemma => fallbackVerbReadings.has(lemma))) return;
      // A bare activity can be a nominal subject in its own right.
      if (subject.role === 'nsubj' && subject.head === predicate.index
        && !span.some(row => edge(row).head === subject.index && edge(row).role === 'obj')) return;
    } else if (!nominal || edge(subject).role !== 'nsubj') return;
  }
  if (rows.some(row => !inside(row.index) && row.pos !== 'PUNCT' && inside(row.head))) return;
  if (span.some(row => !inside(row.head) && row.head !== governor.index
    || !inside(edge(row).head) && edge(row).head !== governor.index
    || !/^(?:mark|det|compound|amod|advmod|obj|nsubj|csubj|aux|cop|ccomp)$/u.test(edge(row).role)
      && !(edge(row).role === 'xcomp' && row.role === 'xcomp' && row.head === edge(row).head)
    || /^(?:conj|cc|parataxis|acl|nmod:poss)$/u.test(row.role)
    || row.role === 'advcl' && !(demonstrative && row === activity))) return;
  for (const row of span) Object.assign(row, edge(row));
}

function reconcileThatClause(rows: ModelDependencyRow[], marker: ModelDependencyRow, edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const owner = (row: ModelDependencyRow) => rows[edge(row).head - 1];
  const predicate = rows[marker.head - 1];
  const noun = rows[marker.index - 2];
  if (!predicate || noun?.pos !== 'NOUN' || marker.index >= predicate.index) return;
  const governor = rows[noun.head - 1];
  // A collapsed relative can give the same matrix verb two subjects.
  // Restore only a complete, contiguous relative whose predicate
  // immediately precedes that matrix verb. No outside dependent may
  // be carried into the repaired span.
  if (governor === predicate && noun.role === 'nsubj' && edge(noun).role === 'nsubj' && owner(noun) === governor
    && marker.role === 'mark' && edge(marker).role === 'obj') {
    const verb = owner(marker);
    const frame = rows.slice(marker.index - 1, predicate.index - 1);
    const inside = (index: number) => marker.index <= index && index < predicate.index;
    if (verb && verb.index + 1 === predicate.index && owner(verb) === noun && edge(verb).role === 'acl:relcl'
      && frame.some(row => row.role === 'nsubj' && row.head === predicate.index)
      && frame.some(row => edge(row).role === 'nsubj' && owner(row) === verb)
      && frame.every(row => (inside(row.head) || row.head === predicate.index)
        && (row === verb || inside(edge(row).head)) && !/^(?:punct|cc|conj|parataxis)$/u.test(row.role))
      && !rows.some(row => !inside(row.index) && inside(row.head))) {
      for (const row of frame) Object.assign(row, edge(row));
    }
    return;
  }
  if (owner(marker) !== predicate) return;
  const underNoun = predicate.head === noun.index;
  const sibling = governor && predicate.head === noun.head && governor.index < noun.index;
  const recipient = governor?.pos === 'VERB' && takesRecipientClause(governor.lemma) && /^i?obj$/u.test(noun.role);
  const proposition = propositionalNoun.test(noun.lemma);
  const subject = rows.find(part => part.head === predicate.index && part.role.startsWith('nsubj') && part.index > marker.index
    && owner(part) === predicate && edge(part).role === part.role);
  // A day adverb after a stranded preposition is not its object.
  if (marker.role === 'obj' && edge(marker).role === 'obl' && subject && underNoun && owner(predicate) === noun) {
    const prep = rows[predicate.index], day = rows[predicate.index + 1];
    if (day && (prep.role === 'case' && prep.head === day.index && day.head === predicate.index
      || prep.role === 'mark' && /^(?:nsubj|advmod|obl(?::tmod|:unmarked)?)$/u.test(day.role) && noun.role === 'nsubj'
        && prep.head === noun.head && day.head === noun.head)
      && owner(prep) === marker && edge(prep).role === 'case' && owner(day) === predicate && edge(day).role === 'advmod'
      && /^(?:today|tonight|yesterday|tomorrow)$/u.test(day.lemma)) {
      for (const row of [marker, prep, day]) Object.assign(row, edge(row));
    }
    return;
  }
  // The clause and the addressee are separate arguments of a
  // communication verb. Content clauses on nouns have no open slot.
  if (edge(marker).role === 'mark' && subject) {
    // Require a saturated predicate or a modal with an alternating
    // verb before overriding the model’s direct object.
    if (marker.role !== 'mark') {
      const frame = directObjectFrames.get(predicate.lemma);
      const evidence = rows.some(row => row !== marker && row.head === predicate.index
        && (/^(?:obj|cop|aux:pass)$/u.test(row.role) || row.tag === 'MD' && frame === 'alternating'));
      if (marker.role !== 'obj' || frame && !evidence) return;
    }
    if (underNoun && recipient && !proposition && governor.index < noun.index && owner(noun) === governor
      && edge(noun).role === 'iobj' && owner(predicate) === governor && edge(predicate).role === 'ccomp') {
      Object.assign(predicate, edge(predicate));
      marker.role = 'mark';
      noun.role = 'iobj';
    } else if ((sibling || underNoun) && proposition && owner(predicate) === noun && edge(predicate).role === 'acl') {
      Object.assign(predicate, edge(predicate));
      marker.role = 'mark';
    }
    return;
  }
  if (marker.role === 'obj' && sibling && governor.pos === 'VERB' && predicate.role === 'acl:relcl'
    && owner(predicate) === noun && edge(predicate).role === 'acl:relcl' && edge(marker).role === 'obj' && subject) {
    predicate.head = noun.index;
    return;
  }
  if (marker.role !== 'mark') {
    const hasCase = rows.some(part => part.role === 'case' && (part.head === marker.index
      || part.index === predicate.index + 1 && rows[part.head - 1]?.head !== predicate.index));
    if (marker.role !== 'obl' || edge(marker).role !== 'obj' || !subject || !directObjectFrames.has(predicate.lemma) || hasCase) return;
  }
  const attached = underNoun || sibling && !recipient && (noun.role === 'obj'
    || predicate.role === 'ccomp' && /^(?:obl|nmod)$/u.test(noun.role));
  if (attached && !proposition && owner(predicate) === noun
    && edge(predicate).role === 'acl:relcl' && /^(?:obj|nsubj(?::pass)?)$/u.test(edge(marker).role)
    && !(edge(marker).role === 'obj' && rows.some(part => part.head === predicate.index
      && /^(?:aux:pass|nsubj:pass|cop|ccomp|xcomp|compound:prt)$/u.test(part.role)))
    && !rows.some(part => part.head === noun.index && part.lemma === 'such')
    && !rows.some(part => part.head === predicate.index && part.role === edge(marker).role)) {
    marker.role = edge(marker).role;
    Object.assign(predicate, edge(predicate));
  }
}

// The caller has checked the surface, token indices and matrix root.
// Use the chart's gap and subject only within a closed argument frame.
export function reconcileModelClauses(rows: ModelDependencyRow[], markers: ModelDependencyRow[], edges: ChartEdge[]) {
  const edge = (row: ModelDependencyRow) => edges[row.index - 1];
  const owner = (row: ModelDependencyRow) => rows[edge(row).head - 1];
  for (const marker of markers) {
    if (/ing$/iu.test(marker.word)) {
      reconcileActivityClause(rows, marker, edges);
      continue;
    }
    // In ellipsis the last function word can take the absent
    // clause's relation. Require the same governor in both analyses.
    const head = owner(marker);
    if (head && marker.head === head.index && head.index < marker.index
      && (!rows[marker.index] || rows[marker.index].pos === 'PUNCT') && !rows.some(row =>
        row.head === marker.index && row.pos !== 'PUNCT')) {
      if (marker.tag === 'WRB' && selectsShortQuestion(head.lemma) && edge(marker).role === 'ccomp'
        && /^(?:advmod|obj|ccomp)$/u.test(marker.role)) {
        marker.role = 'ccomp';
        const recipient = rows[marker.index - 2];
        if (recipient?.role === 'obj' && recipient.head === head.index && owner(recipient) === head
          && edge(recipient).role === 'iobj' && takesRecipientClause(head.lemma)) recipient.role = 'iobj';
        continue;
      }
      if (marker.word.toLowerCase() === 'to' && edge(marker).role === 'xcomp'
        && /^(?:obl|advmod)$/u.test(marker.role) && /^(?:VERB|ADJ)$/u.test(head.pos)) {
        marker.role = 'xcomp';
        continue;
      }
    }
    if (marker.word.toLowerCase() === 'to') {
      const predicate = rows[marker.head - 1];
      if (owner(marker) !== predicate || edge(marker).role !== 'mark') continue;
      const noun = rows[marker.index - 2];
      const governor = rows[noun.head - 1];
      if (!governor || edge(noun).head !== noun.head || edge(noun).role !== noun.role) continue;
      // Only change a disputed attachment. A nominal infinitive
      // already linked to its noun retains the model's original acl.
      if (owner(predicate) === noun && edge(predicate).role === 'acl:relcl' && predicate.head === governor.index) {
        if (rows.some(row => row.head === predicate.index && row.role === 'obj' && edge(row).head !== predicate.index)) continue;
        Object.assign(predicate, edge(predicate));
      } else if (predicate.head === noun.index && noun.role === 'obj' && owner(predicate) === governor
        && edge(predicate).role === 'xcomp' && (takesObjectControl(governor.lemma) || governor.lemma === 'need')
        && !rows.some(row => row.head === predicate.index && row.role.startsWith('nsubj'))) {
        Object.assign(predicate, edge(predicate));
      }
      continue;
    }
    if (marker.word.toLowerCase() === 'that') {
      reconcileThatClause(rows, marker, edges);
      continue;
    }
    if (marker.index > 1 && reconcileQuestionPath(rows, marker, edges)) continue;
    const argument = /^(?:det|nmod:poss)$/u.test(edge(marker).role) ? owner(marker) : marker;
    if (!argument || argument.index < marker.index) continue;
    const predicate = owner(argument);
    if (!predicate || predicate.index <= argument.index) continue;
    const role = edge(argument).role;
    if (role === 'obl:unmarked' && argument.role === 'obj' && argument.head === predicate.index) {
      argument.role = role;
    }
    const selector = owner(predicate);
    if (!selector || selector.index >= marker.index || selector.pos !== 'VERB' || edge(predicate).role !== 'ccomp'
      || !selectsInterrogative(selector.lemma) && !takesRecipientClause(selector.lemma)
      || !/^(?:nsubj(?::pass)?|obj|obl(?::unmarked)?|advmod)$/u.test(role)) continue;
    const frame = rows.slice(marker.index - 1, predicate.index);
    const previous = rows[marker.index - 2];
    // An addressee may have taken the following clause as its relative.
    // A single "who/which" after a noun also permits a genuine relative.
    const recipient = (previous?.head === selector.index && /^(?:obj|iobj)$/u.test(previous.role)
      || previous?.head === predicate.index && previous.role === 'nsubj' && predicate.head === selector.index)
      && edge(previous).role === 'iobj' && owner(previous) === selector
      && (argument !== marker || /^(?:what|where|why|how|when)$/iu.test(marker.word)
        || rows[marker.index]?.lemma === 'to' || rows[marker.index]?.lemma === 'of');
    const local = (id: number) => id >= marker.index && id <= predicate.index;
    if (frame.some(row => row.pos === 'PUNCT' || row.pos === 'CCONJ'
      || !local(row.head) && row.head !== selector.index && !(recipient && row.head === previous.index)
      || !local(edge(row).head) && row !== predicate)) continue;
    // A finite question needs an overt subject. A to-infinitive has
    // no overt subject, even if the old model tagged the filler as one.
    const subjects = frame.filter(row => owner(row) === predicate && edge(row).role.startsWith('nsubj'));
    const infinitive = frame.some(row => row.lemma === 'to' && owner(row) === predicate && edge(row).role === 'mark');
    if (subjects.length !== (infinitive ? 0 : 1)) continue;
    if (!infinitive && (predicate.role === 'cop' || marker.role === 'ccomp'
      || argument !== marker && marker.lemma === 'what' && marker.role === 'obj'
      || role === 'obj' && /^(?:obl|advmod)$/u.test(argument.role)
      || subjects[0].role === 'nsubj:pass' && edge(subjects[0]).role !== 'nsubj:pass'
      || subjects[0].role === 'amod' || argument.role === 'compound')) continue;
    const stranded = rows[predicate.index];
    if (role === 'obl' && (!stranded || owner(stranded) !== argument || edge(stranded).role !== 'case'
      || stranded.head !== predicate.index)) continue;
    if (rows.some(part => !local(part.index) && part.head === predicate.index && part.role === role && /^(?:nsubj|obj)/u.test(role))) continue;
    if (recipient) previous.role = 'iobj';
    for (const row of frame) {
      const target = owner(row);
      if (row === marker || row === argument || row === predicate || subjects.includes(row)
        || (target === argument || subjects.includes(target)) && edge(row).role === 'det') Object.assign(row, edge(row));
    }
    if (role === 'obl') Object.assign(stranded, edge(stranded));
  }
}

// An enumerator belongs to the following sentence even when the model splits it off.
export function proseListItem(source: string) {
  return /^(\[\d{1,3}\]|\((?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|(?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|\d{1,2}\.)[ \t]+(?=(?:["“‘][ \t]*)?\p{L})/u.exec(source);
}

const usageLabel = /^(?:obsolete|archaic|dated|colloquial|figurative|poetic|slang|formal|informal|transitive|intransitive|collective|conjunctive|uncountable|countable|considered collectively)$/u;
const regionLabel = /^(?:(?:US|UK|Canada|Australia|Ireland|New Zealand|(?:Northern|Southern) England)(?:, |$))+$/u;
const simpleGlossList = /^\p{Ll}+(?:[ -]\p{Ll}+){0,3}(?:, \p{Ll}+(?:[ -]\p{Ll}+){0,3})+\.?$/u;

// Each qualifier must have its own complete source span. Limit the number of
// standalone parses so a sequence of labels cannot exhaust the worker deadline.
export function glossParts(source: string) {
  const qualifiers: string[] = [];
  let body = source;
  while (qualifiers.length < 4) {
    const match = /^\(([^()\r\n]{1,120})\)(:?) +(?=[(\p{L}])/u.exec(body);
    if (!match) break;
    const [, label, colon] = match;
    const following = body.slice(match[0].length);
    const explicit = colon && /^[a-z]/u.test(label);
    const usage = label.split(/ (?:and|or) /u).every(part => usageLabel.test(part))
      || /^(?:chiefly|usually|especially) [a-z]+$/u.test(label) || /^(?:of|in|with) [a-z]/u.test(label);
    const regional = regionLabel.test(label);
    const list = /^[a-z][a-z -]*$/u.test(label) && simpleGlossList.test(following);
    if (!explicit && !list && !((usage || regional) && /^[A-Z(]/u.test(following))) break;
    qualifiers.push(match[0].trimEnd());
    body = following;
  }
  return qualifiers.length && /^\p{L}/u.test(body) ? [...qualifiers, body] : undefined;
}

type Children = ModelDependencyRow[][];
type HasSubject = (row: ModelDependencyRow) => boolean;

// The older model sometimes heads a nonverbal predicate on be, or
// on the intervening adverb. Require one subject and one postcopular
// NP or PP. Existentials and genuine locative adverbs stay unchanged.
function promoteNominalPredicate(rows: ModelDependencyRow[], be: ModelDependencyRow, hasSubject: HasSubject) {
  const head = be.role === 'cop' ? rows[be.head - 1] : be;
  if (!head || head !== be && (head.pos !== 'ADV' || !medialAdverb(head.word.toLowerCase()))) return;
  const frame = rows.filter(child => child.head === head.index);
  const subjects = frame.filter(child => child.role === 'nsubj');
  if (!subjects.length || subjects[0].index >= be.index
    || frame.some(child => /^(?:expl|xcomp|ccomp|csubj|aux:pass)$/u.test(child.role)
      || child.role === 'conj' && (subjects.length === 1 || !hasSubject(child)))) return;
  const targets = frame.filter(child => child.role === 'obl' || child.role === 'obj');
  // Two subjects straddling a copula can be a subject and its
  // predicate NP. Require a nominal with a determiner and no preposition.
  if (subjects.length > 1) {
    const nominal = subjects[1];
    if (subjects.length !== 2 || targets.length || head !== be || nominal.pos !== 'NOUN'
      || subjects[0].tag === 'EX' || subjects[0].lemma.toLowerCase() === 'there'
      || !rows.some(row => row.head === nominal.index && row.role === 'det' && row.index > be.index && row.index < nominal.index)
      || rows.some(row => row.head === nominal.index && row.role === 'case')
      || rows.slice(be.index, nominal.index - 1).some(row => /^(?:cc|mark|punct|aux|cop)$/u.test(row.role))) return;
    targets.push(nominal);
  }
  if (targets.length !== 1) return;
  const [target] = targets;
  if (target.index <= Math.max(head.index, be.index) || !/^(?:PRON|NOUN|PROPN|NUM)$/u.test(target.pos)) return;
  const prep = rows.find(row => row.head === target.index && row.role === 'case');
  if (target.role === 'obl' && (!prep || prep.index <= be.index || prep.index >= target.index || prep.lemma === 'by')) return;
  if (head !== be && (!prep || head.index >= prep.index)) return;
  // A relative can have a gap as its predicate, and a PP can be an
  // adjunct to an elliptical comparison ("as it was during the war").
  if (prep && (head.role === 'acl:relcl' || frame.some(row => row.lemma === 'as' && row.role === 'mark'))) return;
  target.head = head.head;
  target.role = head.role;
  for (const child of frame) if (child !== target) child.head = target.index;
  head.head = target.index;
  head.role = head === be ? 'cop' : 'advmod';
}

// UD English now heads a clausal predicate on the embedded predicate.
// Keep the inner subject, and carry the copula's own clause (including
// its incoming edge and any higher auxiliaries) to the new head.
function promotePredicateClauses(rows: ModelDependencyRow[], children: Children, subject: HasSubject) {
  for (const be of rows) {
    if (be.lemma !== 'be' || /^aux(?::|$)/u.test(be.role)) continue;
    promoteNominalPredicate(rows, be, subject);
    if (be.role === 'cop') continue;
    // Earlier promotions can have moved a clause since the child index was built.
    const frame = rows.filter(child => child.head === be.index);
    const outer = frame.filter(child => child.role === 'nsubj');
    if (outer.length !== 1 || frame.some(child => /^(?:expl|xcomp)$/u.test(child.role))) continue;
    // A copular interrogative has a fronted predicate followed by
    // its own subject. The legacy model can mark that predicate obj.
    const predicates = frame.filter(child => child.role === 'obj' || child.role === 'ccomp');
    if (predicates.length !== 1) continue;
    const [predicate] = predicates;
    if (predicate.role === 'obj') {
      if (be.role !== 'ccomp' || outer[0].index >= be.index || predicate.index >= outer[0].index
        || !/^(?:who|what|which)$/iu.test(predicate.word)) continue;
    } else {
      if (predicate.index < be.index || !subject(predicate)
        && !children[predicate.index].some(child => child.role === 'mark' && /^(?:that|whether|to)$/u.test(child.lemma))) continue;
      outer[0].role = 'nsubj:outer';
    }
    predicate.head = be.head;
    predicate.role = be.role;
    for (const child of frame) if (child !== predicate) child.head = predicate.index;
    be.head = predicate.index;
    be.role = 'cop';
  }
}

function passiveAgent(row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'obl' || head.pos !== 'VERB' || !/^(?:PRON|PROPN|NOUN)$/u.test(row.pos)
    || !children[row.index].some(child => child.role === 'case' && child.lemma === 'by')) return false;
  if (byAdjunct(row.lemma.toLowerCase())) return false;
  return children[head.index].some(child => child.role === 'aux:pass' || child.role === 'nsubj:pass')
    || head.tag === 'VBN' && head.role === 'acl' && !children[head.index].some(child => child.role === 'aux');
}

function plausibleAdjective(row: ModelDependencyRow) {
  if (row.pos !== 'ADJ') return false;
  const readings = fallbackPos(row.word.toLowerCase());
  return !readings || readings.some(([part]) => part !== 'noun');
}

function adjectivalModifier(row: ModelDependencyRow, head: ModelDependencyRow) {
  if (row.index >= head.index || !['PROPN', 'NOUN'].includes(head.pos)) return false;
  const key = row.word.toLowerCase();
  const readings = new Map(fallbackPos(key));
  const adjective = readings.get('adjective') ?? 0;
  if (!adjective || calendarMonth(key) >= 0) return false;
  const noun = readings.get('noun') ?? 0;
  // Capitalization alone often makes a descriptive adjective part of
  // a name into PROPN + compound. Keep nouns and unknown names intact.
  if (row.pos === 'PROPN' && /^\p{Lu}\p{Ll}/u.test(row.word)) return adjective >= noun;
  return !noun && !readings.has('verb') && (adjective >= 2 || /(?:al|ic|ive|ary|ous|ful|able|less)$/u.test(key));
}

function promoteFollowingClause(rows: ModelDependencyRow[], children: Children, subject: HasSubject) {
  // A subjectless opening participle is sometimes tagged as a finite root.
  // Promote a single independent clause after its comma, keeping its arguments.
  const first = rows[0];
  if (first?.role === 'root' && first.pos === 'VERB' && /(?:ed|en|ing)$/iu.test(first.word) && !subject(first)) {
    const following = children[first.index].filter(child => child.role === 'parataxis' && child.pos === 'VERB' && subject(child));
    const clause = following[0];
    if (following.length !== 1 || !children[first.index].some(child => child.role === 'obl')) return;
    const mainSubject = children[clause.index].find(child => child.role.startsWith('nsubj') && child.index < clause.index);
    const comma = mainSubject && rows.slice(1, mainSubject.index - 1).reverse().find(row => row.word === ',' && row.head === first.index);
    if (!comma) return;
    first.head = clause.index;
    first.role = 'advcl';
    clause.head = 0;
    clause.role = 'root';
    comma.head = clause.index;
    const last = rows.at(-1)!;
    if (last.role === 'punct' && last.head === first.index && /^[.!?]$/u.test(last.word)) last.head = clause.index;
  }
}

function attachComma(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow) {
  const previous = rows[row.index - 2], next = rows[row.index];
  if (previous?.role === 'advmod' && /^(?:however|nevertheless|therefore|moreover|consequently)$/u.test(previous.lemma)
      && rows[0].role === 'mark' && rows[rows[0].head - 1]?.role === 'advcl'
      && previous.head === row.head && rows[previous.index - 2]?.word === ',' && row.index < head.index) row.head = previous.index;
  if (next?.role === 'cc') {
    const conjunct = rows[next.head - 1];
    if (conjunct?.role === 'conj' && conjunct.head === head.index && conjunct.index > next.index) row.head = conjunct.index;
  }
  if (next && /^(?:which|who|whom|whose)$/iu.test(next.word)) {
    const relative = rows[next.head - 1];
    if (relative?.role === 'acl:relcl' && relative.head === head.index && head.index < row.index && head.role === 'nsubj' && relative.index > row.index) row.head = relative.index;
  }
}

function isIntransitiveCall(head: ModelDependencyRow, children: Children) {
  return head.lemma === 'call' && !children[head.index].some(child => ['obj', 'iobj'].includes(child.role)
    || /^(?:on|upon)$/u.test(child.lemma) || children[child.index].some(marker => marker.role === 'case' && /^(?:on|upon)$/u.test(marker.lemma)));
}

// Two bare plural objects can follow parallel transitive gerunds.
// Require an actual object on the first verb and protect attested
// compounds such as "running shoes" on the right.
function attachParallelActivity(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'conj' || head.role !== 'obj' || head.tag !== 'NNS') return;
  const verb = rows[head.head - 1], coordinator = rows[head.index], activity = rows[head.index + 1];
  if (verb?.tag !== 'VBG' || head.index !== verb.index + 1 || coordinator?.role !== 'cc'
    || coordinator.tag !== 'CC' || !activity?.word.endsWith('ing')) return;
  if (row === activity && row.tag === 'VBG' && coordinator.head === row.index
    && children[row.index].some(child => child.role === 'obj' && child.index > row.index)
    && !children[row.index].some(child => child.role.startsWith('nsubj'))) {
    row.head = verb.index;
    return;
  }
  if (activity.role !== 'compound' || activity.head !== row.index || row.tag !== 'NNS' || row.index !== activity.index + 1
    || coordinator.head !== row.index || children[activity.index].length || gerundCompound(activity.word, row.word)) return;
  const lemma = fallbackLemmas(activity.word, 'verb').find(word => directObjectFrames.has(word));
  if (!lemma) return;
  Object.assign(activity, { tag: 'VBG', pos: 'VERB', lemma, head: verb.index, role: 'conj' });
  coordinator.head = row.head = activity.index;
  row.role = 'obj';
}

function attachParallelInfinitive(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'conj' || row.tag !== 'VB' || isIntransitiveCall(head, children)) return;
  const hasTo = (verb: ModelDependencyRow) => children[verb.index].some(child => child.lemma === 'to' && child.role === 'mark');
  if (!hasTo(row) || hasTo(head) || children[row.index].some(child => child.role.startsWith('nsubj'))) return;
  const coordinator = children[row.index].find(child => child.role === 'cc' && child.index < row.index);
  if (!coordinator) return;
  const candidates = rows.slice(head.index, coordinator.index - 1).filter(verb => {
    // Explicitly parallel purpose adjuncts can share the first clause as head.
    if (verb.tag !== 'VB' || !hasTo(verb) || !['acl', 'xcomp', 'advcl'].includes(verb.role)) return false;
    const parent = rows[verb.head - 1];
    return parent === head || verb.role === 'acl' && parent?.role === 'obj' && parent.head === head.index;
  });
  if (candidates.length !== 1) return;
  const first = candidates[0];
  if (rows.slice(first.index, coordinator.index - 1).some(token => token.pos === 'VERB' && hasTo(token))) return;
  row.head = first.index;
  const comma = rows[coordinator.index - 2];
  if (comma?.word === ',' && comma.role === 'punct' && comma.head === head.index) comma.head = row.index;
}

function refineAdjunct(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  const dependents = children[row.index];
  const marker = (lemma: string, role: string) => dependents.some(child => child.lemma === lemma && child.role === role);
  if (row.role === 'obj' && head.pos === 'VERB' && row.index > head.index) {
    const hasObject = children[head.index].some(child => child !== row && child.role === 'obj' && child.index < row.index);
    if (hasObject && /^(?:episode|day|night|week|month|year|morning|afternoon|evening)$/u.test(row.lemma)
        && dependents.some(child => child.role === 'det' && /^(?:this|that|every)$/u.test(child.lemma))) row.role = 'obl:unmarked';
    if (row.lemma === 'step' && marker('every', 'det') && dependents.some(child => child.lemma === 'way' && child.role === 'nmod')
        && /^(?:stand|stay|help|support|be|fight|guide|follow)$/u.test(head.lemma)) row.role = 'obl:unmarked';
  }
  // An emotive adjective can introduce the reason for a reaction
  // ("pleased to hear ..."). Preserve the model's reading there.
  if (row.role === 'advcl' && head.pos === 'ADJ' && infinitiveAdjective.test(head.lemma)
    && !/^(?:happy|pleased)$/u.test(head.lemma)
    && row.pos === 'VERB' && marker('to', 'mark') && rows[head.index]?.lemma === 'to'
    && !children[head.index].some(child => /^(?:too|enough|so)$/u.test(child.lemma))) row.role = 'xcomp';
  if (row.role === 'xcomp' && row.pos === 'VERB' && marker('to', 'mark') && rows[row.index - 2]?.lemma === 'to') {
    // Intransitive phone calls can introduce a purpose clause. An overt
    // addressee still licenses the object-control analysis.
    const trainingPurpose = head.lemma === 'train' && !children[head.index].some(child => child.role === 'obj' && child.index < row.index);
    const activity = trainingPurpose || /^(?:travel|hurry|practice|practise|campaign|compete)$/u.test(head.lemma)
      || head.lemma === 'work' && children[head.index].some(child => child.role === 'mark' && child.lemma === 'to');
    const instrument = head.lemma === 'use' && children[head.index].some(child => child.index < row.index
      && (/^(?:aux:pass|nsubj:pass)$/u.test(child.role) || child.role === 'obj' && child.index > head.index));
    if (isIntransitiveCall(head, children) || activity || instrument) row.role = 'advcl';
  }
  if (row.role === 'conj' && row.word.toLowerCase() === 'provided' && !dependents.some(child => /^(?:cc|nsubj|aux)(?::|$)/u.test(child.role))
      && rows[row.index]?.lemma === 'that' && dependents.some(child => child.role === 'ccomp' && child.index > row.index)) row.role = 'advcl';
  if (row.role === 'nmod' && marker('to', 'case') && head.lemma === 'advance' && head.role === 'obl'
      && children[head.index].some(child => child.role === 'case' && child.lemma === 'in') && rows[head.head - 1]?.pos === 'VERB') {
    row.role = 'obl';
    row.head = head.head;
  }
}

// Only move a dependent to an earlier sibling (or that sibling's first
// conjunct). A nominal predicate with its own subject is a separate clause.
function attachNominalDependents(rows: ModelDependencyRow[], children: Children) {
  const nominal = (row: ModelDependencyRow) => /^(?:NOUN|PROPN|PRON|NUM)$/u.test(row.pos)
    && !children[row.index].some(child => /^(?:nsubj|csubj|cop|aux|mark)(?::|$)/u.test(child.role));
  const marker = (row: ModelDependencyRow, role: string) => children[row.index].find(child =>
    child.role === role && child.index < row.index);
  for (const row of rows) {
    if (row.role !== 'conj' && row.role !== 'obl') continue;
    const governor = rows[row.head - 1];
    const outer = governor?.role === 'nmod' ? rows[governor.head - 1] : undefined;
    const verb = row.role === 'conj' && outer?.role === 'obj' ? rows[outer.head - 1] : governor;
    if (verb?.pos !== 'VERB' || row.index <= verb.index || !nominal(row)) continue;
    const joining = row.role === 'conj';
    const link = marker(row, joining ? 'cc' : 'case');
    if (!link || link.index <= verb.index + 1) continue;
    let prior = rows[link.index - 2];
    if (joining && prior.word === ',') prior = rows[link.index - 3];
    if (!prior || prior.index <= verb.index || !nominal(prior) || governor !== verb && governor !== prior) continue;
    if (!joining) {
      if (prior.head !== verb.index || prior.pos !== 'NOUN' || !['obj', 'obl'].includes(prior.role)
        || !selectsNominalPreposition(prior.lemma, link.lemma)
        || selectsObjectPP(verb.lemma, link.lemma) || selectsPrepositionalVerb(verb.lemma, link.lemma)) continue;
      row.head = prior.index;
      row.role = 'nmod';
      continue;
    }
    if (marker(row, 'case') || !/^(?:and|or|nor)$/u.test(link.lemma)
      || children[row.index].some(child => /^(?:xcomp|ccomp|advcl|parataxis)$/u.test(child.role))) continue;
    // In "A, B and C", the final conjunct belongs to A, even when
    // the model has attached C to the predicate introducing the list.
    if (prior.role === 'conj' && !marker(prior, 'cc')) {
      const first = rows[prior.head - 1];
      if (first && first.index < prior.index && nominal(first)) prior = first;
    }
    if (prior.head === verb.index && (prior.role === 'obj' || prior.role === 'obl' && marker(prior, 'case'))) {
      row.head = prior.index;
    } else if (prior.role === 'nmod') {
      // Two overt determiners and parallel postmodifiers license the
      // higher attachment in "the N of X and the N of Y".
      const outer = rows[prior.head - 1], prep = marker(prior, 'case');
      if (prep && outer?.head === verb.index && outer.role === 'obj' && outer.index < prior.index
        && marker(outer, 'det') && marker(row, 'det')) {
        const modifiers = children[row.index].filter(child => child.role === 'nmod');
        if (modifiers.some(child => marker(child, 'case')?.lemma === prep.lemma)) row.head = outer.index;
        else if (governor === verb && !modifiers.length && prep.lemma === 'of' && outer.tag !== prior.tag
          && row.tag === prior.tag && marker(prior, 'det')?.lemma === marker(row, 'det')?.lemma) row.head = prior.index;
      }
    }
  }
}

// A minimum/maximum has scope over the number when one follows.
// Elsewhere it modifies a predicate or nominal.
// https://universaldependencies.org/en/dep/fixed.html
function refineSuperlativePP(rows: ModelDependencyRow[], at: ModelDependencyRow) {
  const degree = rows[at.index];
  if (!degree || !/^(?:least|most|best|worst)$/iu.test(degree.word)) return;
  const fixed = degree.head === at.index && degree.role === 'fixed';
  const nested = at.head === degree.index && /^(?:advmod|case)$/u.test(at.role);
  if (!fixed && !nested && !(at.head === degree.head && at.role === 'advmod' && degree.role === 'advmod')) return;
  const owner = rows[(fixed ? at.head : degree.head) - 1];
  if (!owner || !/^(?:advmod|obl|nmod)$/u.test(fixed ? at.role : degree.role)) return;
  const count = rows[degree.index];
  const number = count?.pos === 'NUM' && count.role === 'nummod' && rows[count.head - 1]?.head === owner.index;
  if (nested && at.role === 'case' && !number) return;
  const target = number ? count : owner;
  at.head = degree.index;
  at.role = 'case';
  degree.head = target.index;
  degree.role = /^(?:NOUN|PROPN|PRON|NUM|SYM)$/u.test(target.pos) && (target.role !== 'root' || target.pos === 'NUM') ? 'nmod' : 'obl';
}

// A measured interval (overt or questioned) and a to-infinitive
// distinguish impersonal take from motion to a destination.
function refineDuration(subject: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  const frame = children[head.index];
  const activity = frame.find(part => part.index > head.index && /^(?:advcl|xcomp|csubj)$/u.test(part.role)
    && children[part.index].some(mark => mark.lemma === 'to' && mark.role === 'mark'));
  if (!activity) return;
  const duration = frame.find(part => isDurationNoun(part.lemma) && /^(?:obj|obl(?::(?:tmod|unmarked))?)$/u.test(part.role)
    && part.index < activity.index && !children[part.index].some(child => child.role === 'case'));
  const question = frame.some(part => part.lemma === 'long' && part.index < subject.index && part.role === 'advmod'
    && children[part.index].some(mark => mark.lemma === 'how'));
  if (!duration && !question) return;
  // A fronted measured interval licenses a full nominal experiencer.
  if (frame.some(part => part !== duration && part.role === 'obj' && part.pos !== 'PRON' && part.pos !== 'PROPN'
    && !(duration && duration.index < subject.index && part.pos === 'NOUN' && head.index < part.index && part.index < activity.index))) return;
  if (duration) {
    duration.role = 'obj';
    const person = frame.find(part => part !== duration && part.role === 'obj' && part.index > head.index && part.index < activity.index);
    if (person) person.role = 'iobj';
  }
  activity.role = 'csubj';
  subject.role = 'expl';
}

export function refineModelAttachments(rows: ModelDependencyRow[]) {
  refineModelClauses(rows);
  for (const row of rows) if (row.lemma === 'at') refineSuperlativePP(rows, row);
  // Consult the original model dependents when deciding whether to change an edge.
  const children = Array.from({ length: rows.length + 1 }, () => [] as ModelDependencyRow[]);
  for (const row of rows) children[row.head].push(row);
  const subject = (row: ModelDependencyRow) => children[row.index].some(child => /^(?:nsubj|csubj)(?::|$)/u.test(child.role));
  for (const row of rows) {
    const head = rows[row.head - 1];
    if (!head) continue;
    const previous = rows[row.index - 2], next = rows[row.index];
    if (passiveAgent(row, head, children)) row.role = 'obl:agent';
    if (head.lemma === 'take' && row.lemma === 'it' && row.index < head.index && /^(?:nsubj|expl)$/u.test(row.role)) {
      refineDuration(row, head, children);
    }
    if (row.lemma === 'from' && head.lemma === 'where' && row.role === 'obl' && row.pos === 'ADP'
      && !children[row.index].length && children[head.index].some(part => part.role === 'cop')) row.role = 'case';
    if (row.role === 'advmod' && previous?.head === row.head && previous.lemma === 'how' && previous.role === 'advmod'
      && /^(?:RB|JJ)$/u.test(row.tag) && row.lemma !== 'come' && next?.pos === 'AUX') previous.head = row.index;
    // A measured rate is one argument. An animate addressee and
    // an amount remain separate objects.
    if (row.role === 'iobj' && rateUnit(row.word.toLowerCase()) && children[row.index].some(part => part.role === 'nummod')
      && next?.role === 'det' && /^(?:a|an|each|every)$/u.test(next.lemma)) {
      const interval = rows[next.head - 1];
      if (interval?.index === next.index + 1 && interval.head === head.index && interval.role === 'obj' && isDurationNoun(interval.lemma)) {
        interval.head = row.index;
        interval.role = 'nmod:unmarked';
        row.role = 'obj';
      }
    }
    if (row.pos === 'NUM' && row.role === 'nummod' && next?.head === row.head && next.role === 'nummod'
      && numeralScales.includes(next.lemma)) {
      row.head = next.index;
      row.role = 'compound';
    }
    if (row.index < head.index && /^(?:compound|nsubj)$/u.test(row.role) && degreeMeasure(row.lemma, head.lemma)
      && children[row.index].some(part => part.role === 'nummod') && children[head.index].some(part => part.role === 'cop')) {
      row.role = 'obl:unmarked';
    }
    // Productive degree modification before an inverted auxiliary
    // differs from fixed expressions such as "how come".
    if (row.role === 'fixed' && previous === head && head.lemma.toLowerCase() === 'how' && head.role === 'advmod'
      && /^(?:RB|JJ)$/u.test(row.tag) && row.lemma !== 'come' && next?.pos === 'AUX' && children[head.index].length === 1) {
      row.head = head.head;
      row.role = 'advmod';
      head.head = row.index;
    }
    if (row.lemma.toLowerCase() === 'it' && row.role === 'nsubj' && row.index < head.index) {
      const frame = children[head.index];
      if (frame.some(part => part.role === 'csubj' && part.index > head.index)) row.role = 'expl';
      else {
        const finite = frame.find(part => part.role === 'ccomp' && part.index > head.index && subject(part)
          && children[part.index].some(marker => marker.role === 'mark' && marker.lemma === 'that'));
        if (finite && head.pos === 'VERB' && impersonalRaising.test(head.lemma)
          && !frame.some(part => /^(?:obl|obj|xcomp)$/u.test(part.role))) row.role = 'expl';
        if (head.pos === 'ADJ' && frame.some(part => part.role === 'cop')
          && !frame.some(part => /^(?:so|enough)$/u.test(part.lemma))) {
          const clause = finite && licensesFiniteExtraposition(head.lemma) ? finite
            : licensesInfinitiveExtraposition(head.lemma) && frame.find(part => {
              if (part.index <= head.index) return false;
              const marks = children[part.index].filter(marker => marker.role === 'mark');
              return marks.some(marker => marker.lemma === 'to') && (/^(?:xcomp|advcl)$/u.test(part.role)
                || part.role === 'ccomp' && subject(part) && marks.some(marker => marker.lemma === 'for'));
            });
          if (clause) { row.role = 'expl'; clause.role = 'csubj'; }
        }
      }
    }
    if (row.role === 'obj' && head.pos === 'VERB' && row.index > head.index && takesRecipientClause(head.lemma)
      && children[head.index].some(child => child.role === 'ccomp' && child.index > row.index)) row.role = 'iobj';
    // Only the innermost be licenses passive voice, e.g. "is being asked to".
    if (row.role === 'aux' && row.lemma === 'be' && row.index < head.index && head.tag === 'VBN' && selectsObjectInfinitive(head.lemma)
      && !children[head.index].some(part => part.index > row.index && /^aux(?::|$)/u.test(part.role))
      && children[head.index].some(part => part.role === 'xcomp' && children[part.index].some(child => child.lemma === 'to' && child.role === 'mark'))) {
      row.role = 'aux:pass';
      for (const child of children[head.index]) if (child.role === 'nsubj') child.role = 'nsubj:pass';
    }
    // Contracted had/would cannot supply passive voice on its own.
    if (row.role === 'aux:pass' && (row.lemma === 'have' || /^['’]d$/iu.test(row.word))) {
      row.role = 'aux';
      if (!children[head.index].some(child => child.role === 'aux:pass' || child.role === 'aux' && /^(?:be|get)$/u.test(child.lemma))) {
        for (const subject of children[head.index]) {
          if (/^[nc]subj:pass$/u.test(subject.role)) subject.role = subject.role.replace(/:pass$/u, '');
        }
      }
    }
    // A finite conjunct can be attached below an argument of the preceding predicate.
    if (row.role === 'conj' && ['obj', 'obl'].includes(head.role) && !subject(head) && subject(row)
        && (row.pos === 'VERB' || children[row.index].some(child => child.role === 'cop'))
        && children[row.index].some(child => child.role === 'cc')
        && rows[head.head - 1]?.pos === 'VERB' && head.index < row.index) {
      row.head = head.head;
    }
    // "was examined and treated with ..." can put the participle under its own following PP.
    if (row.role === 'conj' && row.pos === 'VERB' && head.role === 'obl' && row.index < head.index
        && children[row.index].some(child => child.role === 'cc')
        && children[head.index].some(child => child.role === 'case' && child.index > row.index)
        && children[head.head].some(child => child.role === 'aux:pass')) {
      row.head = head.head;
      head.head = row.index;
    }
    if (row.role === 'mark' && row.lemma === 'that' && previous?.lemma === 'do' && previous.role === 'advcl'
        && previous.head === row.head && subject(previous) && next?.role === 'nsubj' && next.head === row.head
        && !children[previous.index].some(child => child.role === 'obj')) {
      row.head = previous.index;
      row.role = 'obj';
    }
    if (row.role === 'obl' && subject(row) && finiteClauseVerbs.has(head.lemma) && head.index < row.index
        && children[row.index].some(child => child.role === 'cop' && /^(?:VBD|VBP|VBZ)$/u.test(child.tag))) row.role = 'ccomp';
    if (row.role === 'acl:relcl' && row.tag === 'VBP' && /^(?:pair|group|number|set)$/u.test(head.lemma) && head.tag === 'NN') {
      const who = children[row.index].find(child => child.role === 'nsubj' && child.lemma === 'who');
      const nominal = who && rows[who.index - 2];
      if (nominal?.tag === 'NNS' && nominal.head === head.index && nominal.role === 'nmod'
          && children[nominal.index].some(child => child.role === 'case' && child.lemma === 'of')) row.head = nominal.index;
    }
    if (row.role === 'advmod' && /^(?:longer|more|less|fewer)$/iu.test(row.word) && head.role === 'xcomp'
        && head.pos === 'ADJ' && children[row.index].some(child => child.lemma === 'no')
        && next?.lemma === 'than' && next.role === 'case' && next.head === head.index) {
      row.head = head.head;
      head.head = row.index;
      head.role = 'obl';
    }
    if (row.role === 'obl' && (head.role === 'nsubj' || head.role === 'obj') && /^(?:both|each|either|few|many|most|neither|none|several|some)$/iu.test(head.word)
        && children[row.index].some(child => child.role === 'case' && child.lemma === 'of')) row.role = 'nmod';
    if (row.role === 'advcl' && /^(?:know|ask|wonder|discover|determine)$/u.test(head.lemma)
        && children[row.index].some(child => child.pos === 'ADV' && /^(?:when|where|why|how)$/u.test(child.lemma)
          && /^(?:exactly|precisely)$/u.test(rows[child.index - 2]?.lemma ?? ''))) row.role = 'ccomp';
    if (row.role === 'punct' && row.pos === 'SYM' && /^[$£€¥]$/u.test(row.word) && next === head
        && head.pos === 'NUM' && ['nmod', 'obj', 'obl'].includes(head.role)) {
      row.head = head.head;
      row.role = head.role;
      head.head = row.index;
      head.role = 'nummod';
      for (const child of children[head.index]) if (child.role === 'case' && child.index < row.index) child.head = row.index;
    }
    // Both endpoints of a single range can arrive as independent
    // modifiers of the unit. Preserve the shared governor on the first.
    if (row.role === 'punct' && /^[-–]$/u.test(row.word) && next?.role === 'nummod') {
      const left = rows[row.index - 2];
      if (left?.role === 'nummod' && left.head === next.head && numericRange(left.word + row.word + next.word)) {
        row.role = 'case';
        row.head = next.index;
        next.role = 'nmod';
        next.head = left.index;
      }
    }
    if (row.role === 'nummod' && row.index === head.index + 1 && /^(?:PROPN|NOUN)$/u.test(head.pos)
      && (numberedEntity(head.word, row.word)
        || head.pos === 'PROPN' && /^(?:\p{Lu}\p{Ll}+|\p{L}\.?)$/u.test(head.word)
          && calendarMonth(head.word) < 0 && !/day$/iu.test(head.word) && /^\d{1,3}$/u.test(row.word)
          && next?.word !== '-' && next?.word !== '–')) row.role = 'flat';
    if (row.role === 'conj' && /^\d+$/u.test(row.word) && rows[head.index]?.role === 'flat'
      && rows[head.index].head === head.index && numberedEntity(head.word, rows[head.index].word)) row.head = head.index + 1;
    if (row.role === 'nummod' && /^[a-z]+$/u.test(row.word) && row.index < head.index && head.pos === 'NOUN') {
      const readings = fallbackPos(row.word);
      if (readings?.length === 1 && readings[0][0] === 'adjective') row.role = 'amod';
    }
    if (row.index < head.index && head.pos === 'NOUN' && /^(?:compound|amod)$/u.test(row.role)
      && row.index + 1 === head.index && gerundCompound(row.word.toLowerCase(), head.word.toLowerCase())) row.role = 'compound';
    else if (row.role === 'compound' && (adjectivalModifier(row, head)
      || row.index < head.index && head.pos === 'NOUN' && /^(?:minimum|maximum)$/u.test(row.lemma))) row.role = 'amod';
    if (row.role === 'cc' && previous?.role === 'amod' && next?.role === 'amod'
      && previous.head === head.index && next.head === head.index && next.index < head.index
      && plausibleAdjective(previous) && plausibleAdjective(next)) {
      row.head = next.index;
      next.head = previous.index;
      next.role = 'conj';
    }
    // With a fronted object of a perception verb, the model may leave a
    // nominal modifier directly under a verb, even after inversion
    // has identified the subject and the fronted argument.
    if (row.role === 'acl' && row.tag === 'VBG' && previous === head && head.pos === 'VERB'
      && selectsObjectActivity(head.lemma) && children[head.index].some(child => child.role === 'obj' && child.index < head.index)
      && children[head.index].some(child => child.role === 'aux' && child.lemma === 'do') && !subject(row)) row.role = 'xcomp';
    // An adnominal participle needs a nominal head. A by-agent
    // distinguishes the passive from an ordinary finite predicate.
    if (row.role === 'acl' && row.tag === 'VBN' && head.pos === 'VERB' && previous?.head === head.index
      && previous.role === 'obj' && children[row.index].some(child => passiveAgent(child, row, children))) row.head = previous.index;
    attachParallelActivity(rows, row, head, children);
    attachParallelInfinitive(rows, row, head, children);
    refineAdjunct(rows, row, head, children);
    if (row.role === 'punct' && row.word === ',') attachComma(rows, row, head);
  }
  attachNominalDependents(rows, children);
  promoteFollowingClause(rows, children, subject);
  promotePredicateClauses(rows, children, subject);
}

// Some out-of-vocabulary words ending in -nt are split as if the suffix meant "not".
export function joinFalseNegations(rows: ModelDependencyRow[], joined: Set<number>) {
  return rows.filter((row, i) => {
    const stem = rows[i - 1];
    if (row.word !== 'nt' || row.lemma !== 'not' || !joined.has(i - 1) || !stem || stem.head !== row.head
        || !['amod', 'compound'].includes(stem.role) || rows.some(child => child.head === row.index)) return true;
    const word = stem.word + row.word;
    if (fallbackPos(stem.word) || !fallbackPos(word)) return true;
    stem.word = word;
    return false;
  });
}

type SenseLookup = (word: string) => Promise<{ senses: { id: string; pos: string }[] }>;

export async function refineDictionaryAttachments(diagram: TreeDiagram, installed: () => Promise<boolean>, lookup: SenseLookup) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const candidates = diagram.nodes.flatMap(parent => {
    const siblings = parent.children.map(id => byId.get(id)!);
    const passive = siblings.some(node => node.role === 'aux:pass');
    return siblings.flatMap(node => {
      if (node.role === 'obl' && passive) {
        const dependents = node.children.map(id => byId.get(id)!);
        if (dependents.some(child => child.role === 'case' && child.label.toLowerCase() === 'by')
            && dependents.some(child => child.role === 'det' && /^(?:the|an?)$/iu.test(child.label))) return [{ node, agent: true }];
      }
      if (node.role !== 'amod' || node.children.length || node.order! >= parent.order! || !/^[a-z]+$/u.test(node.label)) return [];
      const readings = fallbackPos(node.label);
      return readings?.length === 1 && readings[0][0] === 'noun' ? [{ node, agent: false }] : [];
    });
  });
  if (!candidates.length || !await installed().catch(() => false)) return diagram;
  await Promise.all(candidates.map(async ({ node, agent }) => {
    const entry = await lookup(node.label).catch(() => undefined);
    // Person senses identify a by-agent. Concrete artifacts and places can be
    // attributive nouns, while an evaluative reading leaves the model's amod intact.
    if (entry?.senses.length && entry.senses.every(sense => sense.pos === 'noun'
        && (agent ? /%1:18:/u : /%1:(?:06|15):/u).test(sense.id))) {
      node.role = agent ? 'obl:agent' : 'compound';
    }
  }));
  return diagram;
}
