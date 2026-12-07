import { expect, it } from 'vitest';
import { blockOffsets, selectedRange, tolerantRange, uniqueRange } from '../src/app/writing/offsets';

it('finds plain text inside Markdown, skipping inline syntax', () => {
  const markdown = 'Title\n\nSelected **tail**';
  expect(tolerantRange(markdown, 'tail')).toEqual({ start: markdown.indexOf('tail'), end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Selected tail')).toEqual({ start: 7, end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Title')).toEqual({ start: 0, end: 5 });
});

it('collapses whitespace so a selection can span rendered blocks', () => {
  const markdown = 'First paragraph.\n\nSecond paragraph.';
  const [first, second] = blockOffsets(markdown.split('\n\n'));
  const span = tolerantRange(markdown, 'Second paragraph.', second.start, second.end);
  expect(span).toEqual({ start: second.start, end: second.end });
  // A whole-document selection maps onto the full source, including the blank line.
  expect(tolerantRange(markdown, 'First paragraph. Second paragraph.')).toEqual({ start: 0, end: markdown.length });
  expect(span!.start).toBeGreaterThan(first.end);
});

it('returns nothing for text that is absent or empty', () => {
  expect(tolerantRange('Alpha', 'Beta')).toBeUndefined();
  expect(tolerantRange('Alpha', '   ')).toBeUndefined();
  expect(tolerantRange('# Heading', 'Heading')).toEqual({ start: 2, end: 9 });
});

it('orders block offsets with the blank line between blocks', () => {
  expect(blockOffsets(['a', 'bb', 'ccc'])).toEqual([{ start: 0, end: 1 }, { start: 3, end: 5 }, { start: 7, end: 10 }]);
});

it('anchors repeated selections and rejects ambiguous or joined words', () => {
  const markdown = '🌱 **word** and word';
  expect(selectedRange(markdown, 'word', '🌱 word and ', { start: 0, end: markdown.length }))
    .toEqual({ start: markdown.lastIndexOf('word'), end: markdown.length });
  expect(uniqueRange(markdown, 'word')).toBeUndefined();
  const link = '[word](https://word) word';
  expect(selectedRange(link, 'word', 'word ', { start: 0, end: link.length })).toBeUndefined();
  expect(tolerantRange('a b', 'ab')).toBeUndefined();
  expect(tolerantRange('a\u00a0\tb', 'a b')).toEqual({ start: 0, end: 4 });
});
