let segmenter: Intl.Segmenter | undefined;

// NFKC would turn pʰ into ph and join the digits in 2½ as 21⁄2.
export function normalizeWithPhonetics(value: string) {
  return value.replace(/[^¼½¾\u2150-\u215e\u2189\u02b0-\u02ff\u1d00-\u1dbf\u2071\u207f]+/gu, part => part.normalize('NFKC'));
}

export function segmentAt(text: string, segments: Intl.Segments, index: number) {
  // On a leading surrogate, WebKit can include the preceding segment. Use the trailing unit.
  return segments.containing((text.codePointAt(index) ?? 0) > 0xffff ? index + 1 : index);
}

export function graphemeSegments(value: string) {
  segmenter ??= new Intl.Segmenter('und', { granularity: 'grapheme' });
  return segmenter.segment(value);
}

// Keep only complete graphemes inside the given UTF-16 offsets.
export function graphemeSlice(value: string, start: number, end: number) {
  if (start <= 0 && end >= value.length) return value;
  if (start >= end || start >= value.length || end <= 0) return '';
  const segments = graphemeSegments(value);
  const first = start > 0 ? segmentAt(value, segments, start) : undefined;
  const from = first && first.index < start ? first.index + first.segment.length : Math.max(start, 0);
  const to = end < value.length ? segmentAt(value, segments, end)?.index : value.length;
  return value.slice(from, to ?? 0);
}

export function graphemePrefix(value: string, limit: number) {
  return graphemeSlice(value, 0, limit);
}
