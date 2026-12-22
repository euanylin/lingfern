import type { DependencyRow } from './tree-forms';
import { fallbackPos } from './tree-lexicon';

// UD English distinguishes syntactic words within a spelling. Keep the
// spelling intact during chart search (and in PTB), then redirect both
// incoming and outgoing dependencies through its lexical head.
// https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation
const prefix = /^(?:anti|auto|bi|co|counter|de|e|ex|extra|hyper|inter|intra|macro|micro|mid|multi|non|over|post|pre|pro|pseudo|re|semi|sub|super|trans|ultra|un|under)$/iu;
const number = /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/iu;

export function compoundParts(word: string) {
  if (!/^(?:\d+(?:,\d{3})*|\p{L}+)-\p{L}{2,}(?:-\p{L}{2,})?$/u.test(word)
    && !/^\p{Lu}+-\d+$/u.test(word)) return;
  const parts = word.split('-');
  // Keep stutters and initialisms such as "C-Span" together.
  if (/^\p{L}$/u.test(parts[0]) && (/^\p{Lu}/u.test(parts[1])
    || parts[0].toLowerCase() === parts[1][0].toLowerCase())) return;
  if (!prefix.test(parts[0])) return parts;
}

export const currencyAmount = /^([$£€¥])(\d[\d,]*(?:\.\d+)?)(bn|mn|[km])?$/iu;
export const currencyRange = /^([$£€¥])(\d+(?:,\d{3})*(?:\.\d+)?)([-–])\1(\d+(?:,\d{3})*(?:\.\d+)?)$/u;

export function numericRange(word: string) {
  // Keep unspaced five-plus-four postal identifiers intact.
  if (!/^\d/u.test(word) || /^\d{5}-\d{4}$/u.test(word)) return;
  word = word.replace(/ ([-–]) /u, '$1');
  const span = /^(\d+(?:,\d{3})*(?:\.\d+)?)([-–])(\d+(?:,\d{3})*(?:\.\d+)?)(%?)$/u.exec(word);
  if (!span) return /^((?:[01]?\d|2[0-3]):[0-5]\d)([-–])((?:[01]?\d|2[0-3]):[0-5]\d)$/u.exec(word) ?? undefined;
  // Preserve a year-month or a local phone number as a single token.
  if (/^(?:\d{4}-\d{2}|\d{1,3}-\d{4})$/u.test(word)) return;
  return span;
}

function modifier(word: string, participial = false) {
  if (number.test(word) || /^\d{1,3}(?:,\d{3})+$/u.test(word)) return 'nummod';
  if (/^(?:well|more|less|most|least|not|so)$/iu.test(word)) return 'advmod';
  const counts = new Map(fallbackPos(word.toLowerCase()));
  const nouns = counts.get('noun') ?? 0;
  if (!nouns && /ly$/iu.test(word) || participial && (counts.get('adverb') ?? 0) > nouns) return 'advmod';
  return (counts.get('adjective') ?? 0) >= Math.max(1, nouns) ? 'amod' : 'compound';
}

// PTB can group these as adverbs. UD treats them as ordinary PPs,
// including when they restrict a quantity (English EWT issue 553).
// https://universaldependencies.org/en/dep/fixed.html
export const adverbialPP = /^(?:at (?:least|most|best|worst)|in (?:general|particular|fact|contrast|addition)|for (?:example|instance)|by contrast)$/iu;

export function dependencyWords(source: DependencyRow[], fixed: ReadonlySet<string>) {
  const rows: DependencyRow[] = [];
  const heads = source.map(row => {
    const { word } = row;
    const start = rows.length;
    const range = numericRange(word);
    const compound = word.includes('-') && compoundParts(word);
    const principal = (label: string, role = row.role) => rows.push({ ...row, word: label, role });
    const dependent = (label: string, head: number, role: string) => rows.push({ word: label, head: start + head, role });
    if (adverbialPP.test(word)) {
      const [preposition, complement] = word.split(' ');
      dependent(preposition, 1, 'case');
      principal(complement, row.head < 0 ? row.role : row.role === 'nmod' ? 'nmod' : 'obl');
      return start + 1;
    } else if (fixed.has(word.toLowerCase())) {
      const [first, ...rest] = word.split(' ');
      principal(first);
      for (const part of rest) dependent(part, 0, 'fixed');
    } else if (/^[$£€¥]\d/u.test(word)) {
      const amount = currencyAmount.exec(word);
      const prices = currencyRange.exec(word);
      if (amount) {
        principal(amount[1]);
        if (amount[3]) {
          dependent(amount[2], 2, 'compound');
          dependent(amount[3], 0, 'nummod');
        } else dependent(amount[2], 0, 'nummod');
      } else if (prices) {
        principal(prices[1]);
        dependent(prices[2], 0, 'nummod');
        dependent(prices[3], 3, 'case');
        dependent(prices[1], 0, 'nmod');
        dependent(prices[4], 3, 'nummod');
      } else principal(word);
    } else if (/^\d+(?:\.\d+)?%$/u.test(word)) {
      dependent(word.slice(0, -1), 1, 'nummod');
      principal('%');
      return start + 1;
    } else if (range) {
      const [, first, separator, last, percent] = range;
      if (percent) dependent(first, 3, 'nummod');
      else principal(first);
      dependent(separator, 2, 'case');
      dependent(last, 0, 'nmod');
      if (percent) { principal(percent); return start + 3; }
    } else if (/^\p{L}{2,}\/\p{L}{2,}$/u.test(word)) {
      const [first, last] = word.split('/');
      principal(first);
      dependent('/', 2, 'cc');
      dependent(last, 0, 'conj');
    } else if (compound) {
      const [first, second, third] = compound;
      if (/^\d+$/u.test(second)) {
        // A model or flight number names the preceding entity.
        principal(first);
        dependent('-', 2, 'punct');
        dependent(second, 0, 'flat');
      } else if (/^\p{Lu}/u.test(first) && /^\p{Lu}/u.test(second)) {
        principal(first);
        dependent('-', 0, 'punct');
        dependent(second, 0, 'flat');
        if (third) { dependent('-', 0, 'punct'); dependent(third, 0, 'flat'); }
      } else if (third && /^(?:to|of|on|in|by|for|and|or)$/iu.test(second)) {
        const coordination = /^(?:and|or)$/iu.test(second);
        principal(first);
        dependent('-', 2, 'punct');
        dependent(second, 4, coordination ? 'cc' : 'case');
        dependent('-', 2, 'punct');
        dependent(third, 0, coordination ? 'conj' : 'nmod');
      } else {
        // Whole compounds can be attributive even when their internal
        // head is a noun. Classify that head after word segmentation.
        const parts = new Map(fallbackPos(second.toLowerCase()));
        const participial = parts.has('verb') && (!parts.has('noun') || /ing$/iu.test(second));
        dependent(first, 2, modifier(first, participial));
        dependent('-', 0, 'punct');
        if (!third) {
          const nominal = parts.has('noun') && !parts.has('adjective') && !participial;
          principal(second, row.role === 'amod' && nominal ? 'compound' : row.role);
        } else {
          dependent(second, 4, modifier(second));
          dependent('-', 2, 'punct');
          principal(third);
        }
        return rows.length - 1;
      }
    } else principal(word);
    return start;
  });
  source.forEach((row, i) => { if (row.head >= 0) rows[heads[i]].head = heads[row.head]; });
  return rows;
}
