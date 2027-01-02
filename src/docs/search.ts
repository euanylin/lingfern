import { docsPath, isSearchIndex, type SearchEntry } from '../shared/docs';
import { docFileMaxBytes, offlineDocument, readDocumentText } from '../shared/docCache';
import { referenceJson } from '../shared/referenceJson';
import { graphemePrefix, normalizeWithPhonetics, segmentAt } from '../shared/graphemes';
import type { Language } from '../shared/languages';

function fold(text: string, locale: Language) {
  const lower = normalizeWithPhonetics(text).toLocaleLowerCase(locale).replace(/[‘’]/g, "'");
  if (locale === 'ar') return lower.replace(/[\u0640\u064B-\u065F]/gu, '').replace(/[أإآ]/g, 'ا');
  // Ignore common Latin accents without stripping IPA, kana or Indic marks.
  return /^(fr|es|de|pt|it|id)$/.test(locale)
    ? lower.normalize('NFD').replace(/([a-z])[\u0300-\u030c\u0327\u0328]+/gu, '$1') : lower;
}

type Hit = { entry: SearchEntry; id: string; heading: string; text: string; score: number };
const segmenters = new Map<Language, Intl.Segmenter>();

// Map normalized offsets to whole graphemes in the original text.
function boundaries(source: string, locale: Language, through: number) {
  const left: number[] = [], right: number[] = [0];
  let graphemes = segmenters.get(locale);
  if (!graphemes) {
    graphemes = new Intl.Segmenter(locale, { granularity: 'grapheme' });
    segmenters.set(locale, graphemes);
  }
  for (const { index, segment } of graphemes.segment(source)) {
    // Printable ASCII and basic Han graphemes stay one UTF-16 unit in every supported locale.
    const width = /^[\x20-\x7e\u4e00-\u9fff]$/.test(segment) ? 1 : fold(segment, locale).length;
    for (let i = 0; i < width; i++) {
      left.push(index);
      right.push(index + segment.length);
    }
    if (left.length > through) break;
  }
  return { left, right };
}

function excerpt(source: string, normalized: string, locale: Language, token: string, words: Intl.Segmenter, sentences: Intl.Segmenter) {
  if (source.length <= 185) return source;
  const match = normalized.indexOf(token);
  const matchEnd = match + token.length;
  const start = Math.max(0, match - 45);
  const end = Math.max(start + 185, matchEnd);
  // Expansions and contractions can cancel out across a paragraph.
  const prefix = source.slice(0, end + 1);
  const remap = normalized.length !== source.length || prefix.normalize('NFKC') !== prefix
    || /[\p{M}\p{Cs}\u0130\u0640\u200d\u{10000}-\u{10ffff}]/u.test(prefix);
  const offsets = remap ? boundaries(source, locale, end) : undefined;
  const position = offsets?.left[match] ?? match;
  const through = offsets?.right[matchEnd] ?? matchEnd;
  const sentence = segmentAt(source, sentences.segment(source), position);
  if (sentence && sentence.index + sentence.segment.length >= through && sentence.segment.trim().length <= 185) {
    return sentence.segment.trim();
  }
  // Keep short words intact without expanding a preview to an entire URL.
  let from = start ? offsets?.left[start] ?? start : 0;
  let to = offsets ? offsets.right[end] ?? source.length : Math.min(end, source.length);
  const segments = words.segment(source);
  const first = segmentAt(source, segments, from), last = segmentAt(source, segments, to);
  if (first?.isWordLike && from - first.index <= 20) from = first.index;
  if (last?.isWordLike && last.index >= through) to = last.index;
  return (from ? '…' : '') + source.slice(from, to).trim() + (to < source.length ? '…' : '');
}

export async function loadSearch(locale: Language, groups: Record<string, string>) {
  const path = docsPath(locale, 'search.json');
  try {
    const index = await referenceJson<SearchEntry[]>(path, 'SEARCH', { credentials: 'omit', maxBytes: docFileMaxBytes });
    return makeSearch(index, locale, groups);
  } catch (error) {
    // Keep redirects and client errors visible. An incomplete success can use a saved index.
    if (error instanceof Error && error.message === 'SEARCH') {
      const status = error.cause;
      if (typeof status !== 'number' || status >= 300 && status < 500) throw error;
    }
    const search = await offlineDocument(path, locale, async cached => makeSearch(JSON.parse(await readDocumentText(cached)), locale, groups));
    if (!search) throw error;
    return search;
  }
}

// A saved reader and a fresh index may use different topic lists.
export function searchGroup(groups: Record<string, string>, id: string) {
  return Object.hasOwn(groups, id) ? groups[id] : '';
}

export function makeSearch(entries: SearchEntry[], locale: Language, groups: Record<string, string>) {
  if (!isSearchIndex(entries)) throw Error('DOCS_SEARCH_INDEX');
  const normalize = (s: string) => fold(s, locale);
  const index = entries.map(entry => ({
    entry,
    title: normalize(entry.title),
    intro: normalize(entry.description + ' ' + searchGroup(groups, entry.group)),
    sections: entry.sections.map(s => ({ section: s, heading: normalize(s.heading), text: normalize(s.text) })),
  }));
  const segmenter = new Intl.Segmenter(locale, { granularity: 'word' });
  const sentences = new Intl.Segmenter(locale, { granularity: 'sentence' });
  return (value: string) => {
    const query = graphemePrefix(value.trim(), 160);
    const phrase = normalize(query);
    const terms = [...new Set(Array.from(segmenter.segment(phrase)).filter(s => s.isWordLike).map(s => s.segment))].slice(0, 10);
    const hits: Hit[] = [];
    if (!phrase) return { hits, terms };
    if (!terms.length) terms.push(phrase);
    for (const { entry, title, intro, sections } of index) {
      let best: { row: typeof sections[number]; score: number } | undefined;
      const base = title === phrase ? 100 : title.includes(phrase) ? 50 : intro.includes(phrase) ? 15 : 0;
      // Open the article at the top when the title already matches every term.
      if (terms.every(term => title.includes(term))) {
        hits.push({ entry, id: '', heading: '', text: entry.description, score: base + terms.length * 12 });
        continue;
      }
      for (const row of sections) {
        const { heading, text } = row;
        let score = base + (heading.includes(phrase) ? 24 : text.includes(phrase) ? 8 : 0);
        for (const term of terms) {
          if (title.includes(term)) score += 12;
          else if (heading.includes(term)) score += 6;
          else if (intro.includes(term)) score += 3;
          else if (text.includes(term)) score += 1;
          else { score = 0; break; }
        }
        const exactTie = best && score === best.score && heading === phrase && best.row.heading !== phrase;
        if (score && (!best || score > best.score || exactTie)) best = { row, score };
      }
      if (best) {
        const { section, text } = best.row;
        const contentMatch = text.includes(phrase) ? phrase : terms.find(token => text.includes(token));
        const preview = contentMatch ? excerpt(section.text, text, locale, contentMatch, segmenter, sentences) : entry.description;
        hits.push({ entry, id: section.id, heading: section.heading, score: best.score, text: preview });
      }
    }
    return { hits: hits.sort((a, b) => b.score - a.score), terms };
  };
}

export function markMatches(target: HTMLElement, source: string, terms: string[], locale: Language) {
  const normalized = fold(source, locale);
  const hits: { start: number; end: number }[] = [];
  let through = 0;
  for (const term of terms) {
    if (!term) continue;
    for (let start = normalized.indexOf(term); start >= 0; start = normalized.indexOf(term, start + 1)) {
      const end = start + term.length;
      hits.push({ start, end });
      through = Math.max(through, end);
    }
  }
  if (!hits.length) return target.append(source);
  hits.sort((a, b) => a.start - b.start);
  const { left, right } = boundaries(source, locale, through);
  let original = 0;
  for (let i = 0; i < hits.length; i++) {
    const from = left[hits[i].start];
    let to = right[hits[i].end];
    // Different normalized matches can share an original grapheme.
    while (i + 1 < hits.length && left[hits[i + 1].start] <= to) {
      i++;
      to = Math.max(to, right[hits[i].end]);
    }
    if (from > original) target.append(source.slice(original, from));
    const mark = document.createElement('mark');
    mark.textContent = source.slice(from, to);
    target.appendChild(mark);
    original = to;
  }
  if (original < source.length) target.append(source.slice(original));
}
