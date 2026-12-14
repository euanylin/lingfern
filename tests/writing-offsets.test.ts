import { expect, it } from 'vitest';
import { passageRange, tolerantRange, uniqueRange } from '../src/app/writing/offsets';

it('uses the selection offset inside a unique verbatim paragraph', () => {
  const line = 'word and word';
  expect(passageRange(line, line, 'word', 9)).toEqual({ start: 9, end: 13 });
  expect(passageRange(line + '\n\n' + line, line, 'word', 9)).toBeUndefined();
  expect(passageRange(line, line, ' ', 4)).toBeUndefined();
});

it('keeps a closing emphasis marker in the range for a whole paragraph', () => {
  const source = 'Before.\n\nSelected **tail**\n\nAfter.';
  const range = passageRange(source, 'Selected tail', 'Selected tail', 0)!;
  expect(source.slice(range.start, range.end)).toBe('Selected **tail**');
});

it('finds plain text inside Markdown, skipping inline syntax', () => {
  const markdown = 'Title\n\nSelected **tail**';
  expect(tolerantRange(markdown, 'tail')).toEqual({ start: markdown.indexOf('tail'), end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Selected tail')).toEqual({ start: 7, end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Title')).toEqual({ start: 0, end: 5 });
});

it('collapses whitespace in the native Word text fallback', () => {
  const markdown = 'First paragraph.\n\nSecond paragraph.';
  expect(tolerantRange(markdown, 'First paragraph. Second paragraph.')).toEqual({ start: 0, end: markdown.length });
});

it('returns nothing for text that is absent or empty', () => {
  expect(tolerantRange('Alpha', 'Beta')).toBeUndefined();
  expect(tolerantRange('Alpha', '   ')).toBeUndefined();
  expect(tolerantRange('# Heading', 'Heading')).toEqual({ start: 2, end: 9 });
});

it('rejects repeated or joined words in the native Word text fallback', () => {
  expect(uniqueRange('🌱 **word** and word', 'word')).toBeUndefined();
  expect(tolerantRange('a b', 'ab')).toBeUndefined();
  expect(tolerantRange('a\u00a0\tb', 'a b')).toEqual({ start: 0, end: 4 });
});
