import type { SearchEntry } from '../shared/docs';
import { graphemePrefix, segmentAt } from '../shared/graphemes';
import type { Language } from '../shared/languages';

function fold(text: string, locale: Language) {
  const lower = text.normalize('NFKC').toLocaleLowerCase(locale);
  if (locale === 'ar') return lower.replace(/[\u0640\u064B-\u065F]/gu, '').replace(/[أإآ]/g, 'ا');
  // Keep vowel marks in Hindi, voiced kana and phonetic notation meaningful.
  return /^(fr|es|de|pt|it|id)$/.test(locale) ? lower.normalize('NFD').replace(/\p{M}/gu, '') : lower;
}

type Hit = { entry: SearchEntry; id: string; heading: string; text: string; score: number };
// Diacritics and ligatures can change the code unit count. Map normalized offsets back to the
// original text.
function boundaries(source: string, locale: Language, through: number) {
  const left: number[] = [], right: number[] = [0];
  const graphemes = new Intl.Segmenter(locale, { granularity: 'grapheme' });
  for (const { index, segment } of graphemes.segment(source)) {
    const width = fold(segment, locale).length;
    for (let i = 0; i < width; i++) {
      left.push(index);
      right.push(index + segment.length);
    }
    if (left.length > through) break;
  }
  return { left, right };
}

function excerpt(source: string, normalized: string, locale: Language, match: number, words: Intl.Segmenter, sentences: Intl.Segmenter) {
  if (source.length <= 185) return source;
  const start = Math.max(0, match - 45);
  const end = start + 185;
  const offsets = normalized.length !== source.length || /[\p{M}\p{Cs}\u200d\u{10000}-\u{10ffff}]/u.test(source.slice(Math.max(0, start - 1), end + 1))
    ? boundaries(source, locale, end) : undefined;
  const position = offsets?.left[match] ?? match;
  const sentence = segmentAt(source, sentences.segment(source), position)?.segment.trim();
  if (sentence && sentence.length <= 185) return sentence;
  // Long paragraphs and code can have no sentence breaks. Keep ordinary
  // words intact without expanding an excerpt to include a whole URL.
  let from = start ? offsets?.left[start] ?? start : 0;
  let to = offsets ? offsets.right[end] ?? source.length : Math.min(end, source.length);
  const segments = words.segment(source);
  const first = segmentAt(source, segments, from), last = segmentAt(source, segments, to);
  if (first?.isWordLike && from - first.index <= 20) from = first.index;
  if (last?.isWordLike && last.index > position) to = last.index;
  return (from ? '…' : '') + source.slice(from, to).trim() + (to < source.length ? '…' : '');
}

export function makeSearch(entries: SearchEntry[], locale: Language, groups: Record<string, string>) {
  const normalize = (s: string) => fold(s, locale);
  const index = entries.map(entry => ({
    entry,
    title: normalize(entry.title),
    intro: normalize(entry.description + ' ' + groups[entry.group]),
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
      let best: Hit | undefined;
      const base = title === phrase ? 100 : title.includes(phrase) ? 50 : intro.includes(phrase) ? 15 : 0;
      // A title hit should open the article, even if a later section happens
      // to repeat the same words in a heading, example or attribution.
      if (terms.every(term => title.includes(term))) {
        hits.push({ entry, id: '', heading: '', text: entry.description, score: base + terms.length * 12 });
        continue;
      }
      for (const { section, heading, text } of sections) {
        let score = base + (heading.includes(phrase) ? 24 : text.includes(phrase) ? 8 : 0);
        for (const term of terms) {
          if (title.includes(term)) score += 12;
          else if (heading.includes(term)) score += 6;
          else if (intro.includes(term)) score += 3;
          else if (text.includes(term)) score += 1;
          else { score = 0; break; }
        }
        if (!score || (best && best.score >= score)) continue;
        const contentMatch = terms.find(token => text.includes(token));
        const preview = contentMatch ? excerpt(section.text, text, locale, text.indexOf(contentMatch), segmenter, sentences) : entry.description;
        best = { entry, id: section.id, heading: section.heading, score, text: preview };
      }
      if (best) hits.push(best);
    }
    return { hits: hits.sort((a, b) => b.score - a.score), terms };
  };
}

export function markMatches(target: HTMLElement, source: string, terms: string[], locale: Language) {
  const words = terms.filter(term => term.length > 0);
  const normalized = fold(source, locale);
  const { left, right } = boundaries(source, locale, normalized.length);
  let pos = 0, original = 0;
  while (pos < normalized.length) {
    const first = words.map(word => ({ word, start: normalized.indexOf(word, pos) }))
      .filter(hit => hit.start >= 0).sort((a, b) => a.start - b.start || b.word.length - a.word.length)[0];
    if (!first) break;
    pos = first.start + first.word.length;
    const from = left[first.start], to = right[pos];
    if (from < original || to <= original) continue;
    target.append(source.slice(original, from));
    const mark = document.createElement('mark');
    mark.textContent = source.slice(from, to);
    target.appendChild(mark);
    original = to;
  }
  target.append(source.slice(original));
}
