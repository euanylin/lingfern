let segmenter: Intl.Segmenter | undefined;

export function segmentAt(text: string, segments: Intl.Segments, index: number) {
  // On a leading surrogate, WebKit can include the preceding segment. Use the trailing unit.
  return segments.containing((text.codePointAt(index) ?? 0) > 0xffff ? index + 1 : index);
}

export function graphemePrefix(value: string, limit: number) {
  if (value.length <= limit) return value;
  segmenter ??= new Intl.Segmenter('und', { granularity: 'grapheme' });
  return value.slice(0, segmentAt(value, segmenter.segment(value), limit)?.index ?? 0);
}
