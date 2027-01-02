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

// A title or aside can end in punctuation before the sentence's main verb.
function questionBoundary(before: string, after: string) {
  if (!/[!?]\s*$/.test(before) || !/^\s*[a-z]/.test(after) || /\n\s*\n/.test(before)) return 'break';
  const text = after.trimStart();
  // Dialogue can have several questions or exclamations in lower case.
  if (/^(?:what|why|who|where|how|when|whose)\b/.test(text)
    || text.includes('?') && /^(?:[a-z]+ ){1,2}(?:I|he|she|we|you|it|they|my|your|thou|ye|his|her|there|our|the|this|that|a|an)\b/.test(text)) return 'break';
  const title = /(?:\S\s+["“]?[A-Z][A-Za-z'’-]*|\d|[\s—]an? \w+|\s)[!?]+\s*$/.test(before);
  const aside = /(?:,\s*(?:\w+ )?\w+|(?:—|--)[^!?]{1,48})!\s*$/.test(before);
  const question = /\?\s*$/.test(before);
  const auxiliary = /^(?:is|are|was|were|has|had|could|would|should|did|does)\s+(?!(?:I|he|she|we|you|it|they|thou|ye|there)\b)/.test(text);
  if (auxiliary && (title || aside || question) || title && /^[a-z]{2,}(?:es|ed)\b/.test(text)) return 'join';
  if (title || aside && !/^(?:you|he|she|we|it|my|your|they|the)\b/.test(text)
    || question && /^(?:and|or|they|he|she|we|it)\b/.test(text)) return 'uncertain';
  return 'break';
}

type Segments = ReturnType<typeof sentenceSegments>;
type SequencePart = Segments[number] & { uncertain?: boolean };

// A gap may include both sides of an uncertain break for context. A sorting
// question requires three independently usable sentences.
function questionSegments(parts: Segments, gaps: boolean): SequencePart[] {
  let merged: SequencePart[] | undefined;
  for (let i = 1; i < parts.length; i++) {
    const before = parts[i - 1].segment, next = parts[i];
    const continuation = !gaps && (/\b(?:e\.g|i\.e)\.\s*$/i.test(before)
      || /[!?]["”’')]+\s*$/.test(before) && /^\s*[a-z]/.test(next.segment))
      && !/\n\s*\n/.test(before) && !!next.segment.trim();
    const boundary = continuation ? 'join' : questionBoundary(before, next.segment);
    if (boundary === 'break') {
      merged?.push(next);
      continue;
    }
    merged ??= parts.slice(0, i);
    const previous = merged[merged.length - 1];
    if (gaps && previous.segment.length + next.segment.length > 600) merged.push(next);
    else if (!gaps && boundary === 'uncertain') {
      // Keep both positions for ordering but never score either fragment.
      merged[merged.length - 1] = { ...previous, uncertain: true };
      merged.push({ ...next, uncertain: true });
    } else merged[merged.length - 1] = { ...previous, segment: previous.segment + next.segment };
  }
  return merged ?? parts;
}

export const sequenceSegments = (parts: Segments) => questionSegments(parts, false);
export const gapSegments = (parts: Segments): Segments => questionSegments(parts, true);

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

export function restorationSentence(text: string, { start, end }: Span, spoken = false, legacy = false) {
  // Preserve transcript offsets and paragraphs while ignoring printed line wraps.
  const raw = spoken ? splitSentences(unwrapLines(text)) : sentenceSegments(text);
  const parts = legacy ? raw : gapSegments(raw);
  const target = parts.findIndex(item => item.index <= start && item.index + item.segment.length >= end);
  const part = parts[target];
  if (!part) return;
  const gap = text.slice(part.index, start) + '________' + text.slice(end, part.index + part.segment.length);
  const cue = gapCue(parts.map(item => questionLabel(item.segment)), target, gap);
  return { index: part.index, segment: part.segment, gap: gap.trim(), cue };
}

// Reconstruct the previous prompt only from a reviewed answer at the same source position.
export function matchesShortGap(text: string, current: string, saved: string, answer: string, evidence: Span & { audioStart?: number }) {
  const split = current.indexOf('\n'), gap = current.slice(split + 1);
  const offset = gap.indexOf('________');
  if (split < 0 || offset < 0 || !/[!?]\s/.test(gap)) return false;
  const exact = gap.slice(0, offset) + answer + gap.slice(offset + 8);
  const from = text.indexOf(exact, Math.max(0, evidence.start - offset));
  const start = from + offset, end = start + answer.length;
  if (from < 0 || start < evidence.start || end > evidence.end) return false;
  const part = restorationSentence(text, { start, end }, evidence.audioStart !== undefined, true);
  if (!part || part.gap === gap) return false;
  const header = current.slice(0, split + 1).replace(numberedMatch, '');
  return matchesSavedPrompt(timedGap(part.cue, evidence.audioStart) + header + part.gap, saved);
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
