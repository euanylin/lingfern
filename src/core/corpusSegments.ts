// Check the suffix without scanning the whole passage for every sentence.
export const nameEnding = /(?<=(?:\b(?:Dr|Mr|Mrs|Ms|Prof|Capt|St|Bros|v|vs)\.|\b(?:[A-Z]\.){2,4}|\b(?:[A-Z][a-z]{1,30}|by|with|from|to|after|of|and) [A-Z]\.)(?:\s*[A-Z]\.)*)$/;
// Ignore discretionary breaks from copied text, but preserve script-specific joiners.
export const withoutBreaks = (text: string) => text.replace(/[\u00ad\u200b\u2060\ufeff]/gu, '');
// Compare labels as rendered, without changing the source text or its offsets.
export const questionLabel = (text: string) => withoutBreaks(text).normalize().trim().replace(/\s+/gu, ' ');

let englishSentences: Intl.Segmenter | undefined;
export function splitSentences(text: string) {
  englishSentences ??= new Intl.Segmenter('en', { granularity: 'sentence' });
  return [...englishSentences.segment(text)];
}

// Equal-length spaces preserve source offsets across printed line wraps.
const unwrapLines = (text: string) => text.replace(/(?<![\r\n])\r?\n(?!\r?\n)/g, wrap => ' '.repeat(wrap.length));

// Do not split a source turn at honorifics, initials or company abbreviations.
export function sentenceSegments(text: string, unwrap = false) {
  const segments = splitSentences(unwrap ? unwrapLines(text) : text);
  const merged: { segment: string; index: number }[] = [];
  for (let index = 0; index < segments.length; index++) {
    const first = segments[index];
    let end = first.index + first.segment.length;
    while (segments[index + 1]) {
      const previous = text.slice(first.index, end).trimEnd();
      const next = segments[index + 1], following = next.segment.trim();
      const continuation = unwrap && (/\S\s+No\.$/.test(previous) && /^\d+\b/.test(following)
        || /[!?]["”’']$/.test(previous) && /^[a-z]/.test(following));
      if (!continuation && (!nameEnding.test(previous) || !/^[A-Z][A-Za-z’'.-]*\b/.test(following) || /^[A-Z][a-z]+:/.test(following)
        || /^(?:The|A|An|It|He|She|They|We|This|That|In|By|Before|After|During|Since|Until)\b/.test(following))) break;
      if (/\n\s*\n/.test(text.slice(first.index, next.index))) break;
      index++; end = next.index + next.segment.length;
    }
    merged.push({ segment: text.slice(first.index, end), index: first.index });
  }
  return merged;
}

// A quoted question or parenthetical exclamation can continue in the same sentence.
export function sequenceSegments(parts: ReturnType<typeof sentenceSegments>) {
  let merged: typeof parts | undefined;
  for (let i = 1; i < parts.length; i++) {
    const before = parts[i - 1].segment, next = parts[i];
    const joins = /\b(?:e\.g|i\.e)\.\s*$/i.test(before)
      || /[!?]["”’')]+\s*$/.test(before) && /^\s*[a-z]/.test(next.segment);
    if (!joins || /\n\s*\n/.test(before) || !next.segment.trim()) {
      merged?.push(next);
      continue;
    }
    merged ??= parts.slice(0, i);
    const previous = merged[merged.length - 1];
    merged[merged.length - 1] = { index: previous.index, segment: previous.segment + next.segment };
  }
  return merged ?? parts;
}

export function uniqueQuoteSpan(text: string, quote: string) {
  const start = text.indexOf(quote);
  return start >= 0 && start === text.lastIndexOf(quote) ? { start, end: start + quote.length } : undefined;
}

// Count visible matches in source order, including words outside the generator's vocabulary.
export function gapCue(lines: readonly string[], target: number, gap: string) {
  if (lines.length < 2) return '';
  const [left, right] = questionLabel(gap).split('________');
  if (right === undefined) return '';
  const words = new Set<string>();
  let position = 0, total = 0;
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith(left) || !line.endsWith(right)) continue;
    const word = line.slice(left.length, line.length - right.length);
    if (!/^\p{L}[\p{L}\p{M}]*(?:['’‐‑-]\p{L}[\p{L}\p{M}]*)*$/u.test(word)) continue;
    words.add(word.toLowerCase());
    total++;
    if (index === target) position = total;
  }
  return position && words.size > 1 ? `Use match ${position} of ${total}. ` : '';
}

const numberedMatch = /^(Use match \d+ of \d+)(?: \(about \d+ s\))?\. /;

export function timedGap(prompt: string, start?: number) {
  return start === undefined ? prompt : prompt.replace(numberedMatch, '$1 (about ' + Math.floor(start) + ' s). ');
}

// Ignore retired base-form hints only when the saved gap and any occurrence cue still agree.
export function matchesSavedPrompt(current: string, saved: string) {
  const same = (prompt: string) => current === prompt || current.replace(numberedMatch, '') === prompt;
  if (same(saved)) return true;
  if (!saved.includes('________')) return false;
  const cue = saved.match(numberedMatch)?.[0] ?? '';
  const body = saved.slice(cue.length);
  const plain = body
    .replace(/^Complete with the form of “[a-z]{1,80}” used in the sentence:\n/, 'Fill in the missing word:\n')
    .replace(/^Listen and complete with the form of “[a-z]{1,80}” used by the speaker:\n/, 'Listen and complete the sentence:\n');
  return plain !== body && same(cue + plain);
}

type Span = { start: number; end: number };

export function restorationSentence(text: string, { start, end }: Span, spoken = false) {
  // Preserve transcript offsets and paragraphs while ignoring printed line wraps.
  const parts = spoken ? splitSentences(unwrapLines(text)) : sentenceSegments(text);
  const target = parts.findIndex(item => item.index <= start && item.index + item.segment.length >= end);
  const part = parts[target];
  if (!part) return;
  const gap = text.slice(part.index, start) + '________' + text.slice(end, part.index + part.segment.length);
  const cue = gapCue(parts.map(item => questionLabel(item.segment)), target, gap);
  return { index: part.index, segment: part.segment, gap: gap.trim(), cue };
}
export type ContextPart = Span & { contextEvidence: Span[] };

export function contextFocus(text: string, part: ContextPart) {
  if (!part.contextEvidence.length) return;
  for (const { start, end } of [part, ...part.contextEvidence]) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > text.length) return;
  }
  const focus = text.slice(part.start, part.end);
  return uniqueQuoteSpan(text, focus) ? focus : undefined;
}

export function sentenceEvidence(text: string, part: Span, cue?: RegExp) {
  if (!cue) return [];
  return sentenceSegments(text.slice(part.start, part.end)).filter(s => cue.test(s.segment)).map(({ index, segment }) => ({
    start: part.start + index + segment.length - segment.trimStart().length,
    end: part.start + index + segment.trimEnd().length,
  }));
}
