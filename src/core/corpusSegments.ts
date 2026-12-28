export const nameEnding = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|Capt|St|Bros|v|vs)\.|\b(?:[A-Z]\.){2,4}|\b(?:[A-Z][a-z]{1,30}|by|with|from|to|after|of|and) [A-Z]\.)(?:\s*[A-Z]\.)*$/;
let englishSentences: Intl.Segmenter | undefined;
// Do not split a source turn at honorifics, initials or company abbreviations.
export function sentenceSegments(text: string) {
  englishSentences ??= new Intl.Segmenter('en', { granularity: 'sentence' });
  const segments = [...englishSentences.segment(text)];
  const merged: { segment: string; index: number }[] = [];
  for (let index = 0; index < segments.length; index++) {
    const first = segments[index];
    let end = first.index + first.segment.length;
    while (nameEnding.test(text.slice(first.index, end).trimEnd()) && segments[index + 1]) {
      const next = segments[index + 1];
      if (!/^[A-Z][A-Za-z’'.-]*\b/.test(next.segment.trim()) || /^[A-Z][a-z]+:/.test(next.segment.trim())
        || /^(?:The|A|An|It|He|She|They|We|This|That|In|By|Before|After|During|Since|Until)\b/.test(next.segment.trim())
        || /\n\s*\n/.test(text.slice(first.index, next.index))) break;
      index++; end = next.index + next.segment.length;
    }
    merged.push({ segment: text.slice(first.index, end), index: first.index });
  }
  return merged;
}

export function uniqueQuoteSpan(text: string, quote: string) {
  const start = text.indexOf(quote);
  return start >= 0 && start === text.lastIndexOf(quote) ? { start, end: start + quote.length } : undefined;
}

type Span = { start: number; end: number };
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
