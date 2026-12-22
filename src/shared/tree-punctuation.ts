import type { RawNode } from './tree-forms';
import { clockWithMeridiem } from './tree-dates';

// PTB punctuation tags and the literal marks found on reduced projections.
export const isPunctuation = (label: string) =>
  /^(?:PUNCT|[,;:"“”‘’()\[\]{}，、；：「」『』（）《》،؛]|[.!?。！？؟।…]+|—|–|--+|\x60\x60|''|-[LR][RSC]B-)$/u.test(label);

// Separate prose boundaries without splitting clocks, decimals, abbreviations
// or hyphenated words. Preserve the original punctuation as a terminal.
export function separatePunctuation(text: string) {
  return text.replace(/(?<![\p{L}\p{N}:.])(\d{1,2}(?::\d{2}){0,2})([ap]\.?m\.?)(?![\p{L}\p{N}])/giu,
    (raw, hour, marker) => clockWithMeridiem(hour, marker) ? hour + ' ' + marker : raw)
    .replace(/(?<=\S)—|—(?=\S)|。+|(?<=\p{L})–|–(?=\p{L})|(?<=\p{L}):(?=\p{L})|(?<=\p{L})[!?]+(?=\p{L})/gu, ' $& ');
}

// Straight marks may nest in pasted prose. Infer direction only
// when spacing gives a complete, unambiguous sequence of pairs.
// Leave ordinary side-by-side quotations and measurements alone.
function nestedDoubleQuotes(input: string) {
  if (!input.includes('"')) return;
  const pairs = new Map<number, string>();
  let depth = 0, nested = false;
  for (const { index: i } of input.matchAll(/"/gu)) {
    const left = input[i - 1], right = input[i + 1];
    if ((!left || /[\s([{—–]/u.test(left)) && right && !/\s/u.test(right)) {
      pairs.set(i, '“');
      if (++depth > 1) nested = true;
    } else if (left && !/\s/u.test(left) && (!right || /[\s.,;:!?)}\]"—–]/u.test(right)) && depth) {
      pairs.set(i, '”');
      depth--;
    } else return;
  }
  if (nested && !depth) return pairs;
}

// Disambiguate quotation marks before splitting clitics. A trailing
// apostrophe on a plural or a name can be internal to the quotation.
// Use unambiguous delimiters for the chart and retain their spellings.
export function prepareQuotations(input: string) {
  const marks: string[] = [];
  const pairs = nestedDoubleQuotes(input) ?? new Map<number, string>();
  // A straight mark immediately following a numeral can denote
  // inches. A quoted number or title already has an opening mark.
  if (/\d["′]/u.test(input)) {
    let quoted = false;
    for (const { index: i, 0: mark } of input.matchAll(/"|′′/gu)) {
      if (pairs.has(i)) continue;
      if ((mark === '′′' || !quoted) && /\d/u.test(input[i - 1])) pairs.set(i, ' ″ ');
      else if (mark === '"') quoted = !quoted;
    }
  }
  // PTB and legacy ASCII enclosures use two characters for one quote.
  // Match complete pairs before apostrophes. An empty replacement
  // records the second character without introducing a second terminal.
  if (input.includes("''")) {
    const doubled = /(?:^|(?<=[\s(\[{,;:—–]))(''|\x60\x60|")(?:(?!'')[^"\x60\r\n])+''(?=$|[\s.,;:!?)\]}”"—–])/gu;
    for (const { index: i, 0: span, 1: left } of input.matchAll(doubled)) {
      if (!/[\p{L}\p{N}]/u.test(span) || left === '"' && input.indexOf('"') !== input.lastIndexOf('"')) continue;
      pairs.set(i, '“');
      if (left.length === 2) pairs.set(i + 1, '');
      pairs.set(i + span.length - 2, '”');
      pairs.set(i + span.length - 1, '');
    }
  }
  if (!pairs.size && !/['‘]/u.test(input)) return { text: input, marks };
  let open = -1;
  let close = -1;
  for (const { index: i } of input.matchAll(/(?<![\p{L}\p{N}])['‘](?=[\p{L}\p{N}])|(?<=\S)['’](?=$|[\s.,;:!?)\]”"])/gu)) {
    if (pairs.has(i)) continue;
    if (input[i] === '‘' || input[i] === "'" && /[\p{L}\p{N}]/u.test(input[i + 1] ?? '')) {
      open = i;
      close = -1;
    } else if (open >= 0 && (input[open] === "'" ? input[i] === "'" : input[i] === '’')) {
      if (close >= 0) pairs.delete(close);
      pairs.set(open, '“');
      pairs.set(i, '”');
      close = i;
      if (!/[sS]/u.test(input[i - 1]) || !/\s/u.test(input[i + 1] ?? '')) open = -1;
    }
  }
  if (!pairs.size) return { text: input, marks };
  const text = input.replace(/[\x60"'‘’“”]|′′/gu, (mark, i) => {
    if (pairs.get(i) === '') return '';
    if (pairs.has(i) || mark === '“' || mark === '”') {
      marks.push(pairs.get(i + 1) === '' ? input.slice(i, i + 2) : mark);
    }
    return pairs.get(i) ?? mark;
  });
  return { text, marks };
}

// PTB II §3.1.2. Walk the right edge only. A closing quote or bracket
// prevents punctuation inside a quotation from escaping to a reporting S.
export function liftFinalStop(root: RawNode) {
  const quoted = root.children.length === 3 && root.children[0].label === '``' && root.children[2].label === "''";
  const clause = quoted ? root.children[1] : root;
  if (!['S', 'SQ', 'SBARQ', 'SINV'].includes(clause.label)) return;
  let owner = clause;
  while (owner.children.at(-1)?.children.at(-1)?.children.length) owner = owner.children.at(-1)!;
  const mark = owner.children.at(-1);
  if (!mark || mark.children.length !== 1 || !/^[.!?。]+$/u.test(mark.children[0].label) || !isPunctuation(mark.label)) return;
  mark.label = '.';
  if (owner !== clause && owner.children.length > 1) clause.children.push(owner.children.pop()!);
}

type Row = { word: string; head: number; role: string; pos?: string };
export const bracketPairs: ReadonlyMap<string, string> = new Map([['(', ')'], ['[', ']'], ['{', '}']]);
export const pairedMarks: ReadonlyMap<string, string> = new Map([...bracketPairs, ['“', '”'], ['‘', '’'], ['"', '"']]);
const closing = new Map([...pairedMarks, ["'", "'"]]);

// The surface spelling alone cannot tell two adjacent pairs from
// nested quotation. Use the chart's opening tags, or the source
// spacing for installed dependency analyses. Keep original words.
function doubleQuoteOpenings(origin: string | RawNode) {
  if (typeof origin === 'string') {
    const pairs = nestedDoubleQuotes(origin);
    return pairs && Array.from(pairs.values(), mark => mark === '“');
  }
  const result: boolean[] = [];
  const visit = (node: RawNode) => {
    if (node.children.length === 1 && node.children[0].label === '"') result.push(node.label === '``');
    else node.children.forEach(visit);
  };
  visit(origin);
  return result;
}

export function discourseComment(subject: string, predicate: string) {
  return /^you$/iu.test(subject) && /^(?:know|see)$/iu.test(predicate)
    || /^i$/iu.test(subject) && /^mean$/iu.test(predicate);
}

// In English GUM, a reference after the sentence stop is separate
// from the clause. Keep the stop on the clause, pair the brackets
// locally and coordinate consecutive references. Leave inline numbers,
// ranges and notes with attached content untouched.
function attachFinalReferences(rows: Row[], base: 0 | 1) {
  let start = rows.length;
  while (start >= 3 && rows[start - 1].word === ']' && rows[start - 3].word === '['
    && rows[start - 1].role === 'punct' && rows[start - 3].role === 'punct'
    && /^\d{1,4}$/u.test(rows[start - 2].word)) start -= 3;
  if (start === rows.length || start < 2) return;
  const stop = rows[start - 1];
  if (stop.role !== 'punct' || !/^[.!?。]+$/u.test(stop.word)) return;
  const root = rows.findIndex(row => row.head < base);
  if (root < 0 || root >= start - 1 || rows[root].role === 'punct'
    || rows.some((row, i) => i < start - 1 && row.head - base >= start - 1)) return;
  stop.head = root + base;
  for (let i = start; i < rows.length; i += 3) {
    rows[i].head = rows[i + 2].head = i + 1 + base;
    rows[i + 1].head = (i === start ? root : start + 1) + base;
    rows[i + 1].role = i === start ? 'parataxis' : 'conj';
  }
}

// https://universaldependencies.org/u/dep/punct.html
// The chart uses zero-based heads and CoNLL-U uses one-based heads. Only
// automatic analyses pass here. An imported dependency tree owns its edges.
export function attachPunctuation(rows: Row[], base: 0 | 1, joined?: ReadonlySet<number>, origin?: string | RawNode,
  policy: 'all' | 'paired' = 'all', reports?: (word: string) => boolean) {
  if (!rows.some(row => row.role === 'punct')) return;
  const heads = new Set(rows.map(row => row.head - base));
  // An interruption marker belongs to the abandoned speech, even
  // when the resumed word starts another clause or conjunct.
  const movable = (i: number) => rows[i].role === 'punct' && !heads.has(i) && rows[rows[i].head - base]?.role !== 'reparandum';
  // The chart still has compound spellings intact. Model rows can split
  // them, so only count a standalone hyphen with known spaces as a dash.
  const separator = (i: number) => {
    const mark = rows[i].word;
    if (mark !== '-') return mark;
    if (base && (!joined || joined.has(i - 1) || joined.has(i))) return '';
    if (/\d$/u.test(rows[i - 1]?.word) && /^\d/u.test(rows[i + 1]?.word)) return '';
    return '--';
  };
  const openings = origin && rows.some(row => row.word === '"') ? doubleQuoteOpenings(origin) : undefined;
  let quote = 0;
  const stack: number[] = [];
  const boundaries = new Map<string, number>();
  const paired = new Set<number>();
  // Follow the adjacent word to the highest dependent on this side of
  // the separator. Its governor must be on the other side. This works
  // for a full clause as well as for a one-word conjunct.
  function adjacentUnit(mark: number, direction: -1 | 1) {
    let i = mark + direction;
    while (rows[i]?.role === 'punct') i += direction;
    for (let steps = 0; rows[i] && steps < rows.length; steps++) {
      const parent = rows[i].head - base;
      if (!rows[parent] || rows[parent].role === 'punct') break;
      if ((parent - mark) * direction < 0) return i;
      i = parent;
    }
    return -1;
  }
  function pair(left: number, right: number, aside = false) {
    // A single connected span has just one content head outside the span.
    // Do not pull a separator across a coordination or an intervening clause.
    let top = -1;
    for (let i = left + 1; i < right; i++) {
      const row = rows[i];
      if (row.role === 'punct' || row.head - base > left && row.head - base < right) continue;
      if (top !== -1) return;
      top = i;
    }
    if (top < 0) {
      // An editorial omission [...] has no internal word. Its ellipsis
      // cannot introduce a second clause across the closing bracket.
      if (!aside && right === left + 2 && /^\.{3,}$/u.test(rows[left + 1].word)) paired.add(left + 1);
      return;
    }
    const examples = rows[top].role === 'nmod' && rows[left + 1].role === 'case'
      && /^(?:including|excluding|such(?: as)?)$/iu.test(rows[left + 1].word);
    if (aside && !examples && !/^(?:appos|acl:relcl|advcl|parataxis|advmod|obl|discourse|vocative)$/u.test(rows[top].role)) return;
    // Two adjacent pauses need not enclose an aside. Retain the graph
    // parser's reading unless at least one delimiter supports this span.
    if (aside && policy === 'paired' && rows[left].head !== top + base && rows[right].head !== top + base) return;
    // An outside dependent of the same head cannot cross either
    // bracket. For inferred asides still require a complete subtree.
    if (rows.some((row, i) => (i < left || i > right) && row.role !== 'punct' && (aside || row.head - base !== top)
      && row.head - base > left && row.head - base < right)) return;
    // In "However, after the storm, we left" each leading modifier
    // has its own comma. Successive clauses can also have independent
    // separators. Keep the graph's boundaries when it marks both units.
    if (aside && policy === 'paired' && rows[left].word === ',') {
      const before = rows[left].head - base;
      const after = rows[right].head - base;
      const separateLead = before < left && rows[before]?.head === rows[top].head && rows[top].head - base > right
        && /^(?:advmod|discourse)$/u.test(rows[before].role) && adjacentUnit(left, -1) === before;
      const separateClause = after > right && rows[after].head - base < left && adjacentUnit(right, 1) === after
        && (rows[top].role === 'parataxis' && rows[after].role === 'parataxis' && rows[top].head === rows[after].head
          || rows[after].role === 'conj' && rows[right + 1]?.role === 'cc' && rows[right + 1].head - base === after
            && rows.some((part, i) => i > right && part.head - base === after && /^(?:nsubj|csubj)(?::|$)/u.test(part.role)));
      // Short reporting asides such as "she said" can intervene even
      // when the next clause has its own subject.
      const comment = top === left + 2 && top + 1 === right && rows[top].role === 'parataxis' && rows[top].pos === 'VERB'
        && rows[left + 1].role === 'nsubj'
        && (reports?.(rows[top].word.toLowerCase())
          || rows[after]?.role === 'parataxis' && discourseComment(rows[left + 1].word, rows[top].word));
      if (separateLead || separateClause && !comment) {
        paired.add(right);
        return;
      }
    }
    rows[left].head = rows[right].head = top + base;
    paired.add(left);
    paired.add(right);
    // A complete utterance can have a stop or reporting comma before
    // the closing quote. Leave internal attachments and a period
    // printed inside the quotes of a nominal title alone.
    const end = right - 1;
    if (/^["'“‘]$/u.test(rows[left].word) && /^(?:ccomp|parataxis)$/u.test(rows[top].role)
      && movable(end) && /^(?:[.!?。]+|,)$/u.test(rows[end].word)
      && (rows[end].head - base <= left || rows[end].head - base >= right)) rows[end].head = top + base;
  }
  for (let i = 0; i < rows.length; i++) {
    const nested = rows[i].word === '"' && openings?.[quote++];
    if (!movable(i)) continue;
    const mark = separator(i);
    const open = stack.at(-1);
    if (!nested && open !== undefined && closing.get(rows[open].word) === mark) {
      stack.pop();
      pair(open, i);
    } else if (closing.has(mark)) stack.push(i);
    else if (/^(?:,|—|–|--)$/u.test(mark)) {
      const key = (open ?? -1) + mark;
      const previous = boundaries.get(key);
      if (previous !== undefined && !paired.has(previous)) pair(previous, i, true);
      boundaries.set(key, i);
    }
  }
  for (let i = 0; i < rows.length; i++) {
    if (!movable(i) || paired.has(i)) continue;
    if (i === rows.length - 1 && /^[.!?。]+$/u.test(rows[i].word)) {
      const root = rows.findIndex(row => row.head < base);
      if (root >= 0 && rows[root].role !== 'punct') rows[i].head = root + base;
    }
    if (policy === 'paired') continue;
    if (!/^(?:[,;:]|—|–|--|\.\.\.+)$/u.test(separator(i)) || !rows[i + 1]) continue;
    // A date-internal comma belongs to the year, not to the preceding day.
    if (rows[i].word === ',' && rows[i].head - base === i + 1
      && rows[i + 1].role === 'nmod:unmarked' && /^\d{4}$/u.test(rows[i + 1].word)) continue;
    const next = adjacentUnit(i, 1);
    const previous = adjacentUnit(i, -1);
    const following = rows[next]?.role ?? '';
    const preceding = rows[previous]?.role ?? '';
    // A coordinator or postposed supplement introduces the next unit.
    // A fronted modifier closes at the comma before the subject. In
    // "if ..., then ..." the comma can introduce the consequent instead.
    let target = -1;
    if (rows[i].word === ',' && /^["“‘]$/u.test(rows[i + 1].word)
      && rows[rows[i].head - base]?.role === 'parataxis') continue;
    // Within a single NP, successive uncoordinated amods are
    // separate dependents of the same noun. The comma closes the
    // first modifier. An overt coordinator still introduces a conjunct.
    if (rows[i].word === ',' && preceding === 'amod' && rows[previous].head - base > i
      && rows.slice(i + 1, rows[previous].head - base).some(row => row.head === rows[previous].head && row.role === 'amod')) target = previous;
    // The coordinator can precede an entire fronted subordinate
    // clause. Its closing comma belongs to the modifier, as in
    // "and when the rain stopped, we left".
    else if (rows[i].word === ',' && following === 'conj' && /^(?:advcl|obl(?::unmarked)?|advmod)$/u.test(preceding)
      && rows[previous].head - base === next && rows.some((part, j) => part.role === 'cc' && j < previous && part.head - base === next)) target = previous;
    else if (preceding === 'parataxis' && rows[i].word === ',' && /^["“‘]$/u.test(rows[i + 1].word)) target = previous;
    else if (/^(?:conj|parataxis|appos|acl(?::relcl)?|advcl|vocative|discourse)$/u.test(following)) target = next;
    else if (rows[i].word === ',' && preceding === 'ccomp' && paired.has(i - 1)
      && /^["'”’]$/u.test(rows[i - 1].word)) target = previous;
    else if (rows[i].word === ',' && /^(?:advcl|advmod|obl(?::unmarked)?|discourse|vocative|parataxis|cc)$/u.test(preceding)
      && !/^then$/iu.test(rows[i + 1].word)) target = previous;
    else if (/^(?:obl|nmod|ccomp)$/u.test(following)) target = next;
    if (target < 0 || target === rows[i].head - base) continue;
    // Respect non-projective analyses. Do not introduce a crossing arc.
    const inside = (j: number) => Math.min(i, target) < j && j < Math.max(i, target);
    if (!rows.some((row, j) => j !== target && row.role !== 'punct' && row.head - base !== target
      && inside(j) !== inside(row.head - base))) rows[i].head = target + base;
  }
  // A legacy model can put a separator on the path to the lexical
  // governor. Lift its dependents after resolving ordinary pauses so
  // that unrelated commas keep their original clause boundaries.
  if (base === 1 && rows.some((row, i) => row.role === 'punct' && heads.has(i))) {
    const freed = new Set<number>();
    for (const row of rows) {
      for (let depth = 0; depth < rows.length; depth++) {
        const mark = rows[row.head - base];
        if (mark?.role !== 'punct' || mark.pos !== 'PUNCT' || rows[mark.head - base] === row) break;
        freed.add(row.head - base);
        row.head = mark.head;
      }
    }
    // A bracket that used to govern content can now close a coherent span.
    const brackets: number[] = [];
    for (const [i, row] of rows.entries()) {
      if (row.role !== 'punct' || !/^[\p{Ps}\p{Pe}]$/u.test(row.word)) continue;
      if (closing.has(row.word)) brackets.push(i);
      else {
        const left = brackets.pop();
        if (left !== undefined && closing.get(rows[left].word) === row.word && (freed.has(left) || freed.has(i))) pair(left, i);
      }
    }
  }
  attachFinalReferences(rows, base);
}
