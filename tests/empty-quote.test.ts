import { expect, it } from 'vitest';
import { emptyQuoteBreakIndex, emptyQuoteMaxRem, emptyQuoteMinRem, fitEmptyQuote } from '../src/app/writing/emptyQuoteLayout';

const measureChars = (part: string, size = 1) => [...part].length * size;

it('breaks near the middle and avoids splitting Latin words', () => {
  const text = 'Look in thy heart, and write.';
  const index = emptyQuoteBreakIndex(text, part => measureChars(part));
  const left = text.slice(0, index);
  const right = text.slice(index);
  expect(left.endsWith(' ') || right.startsWith(' ') || /[,.]/.test(left.at(-1) ?? '')).toBe(true);
  // The raw break must not land inside a Latin word.
  expect(/[A-Za-z]$/.test(left) && /^[a-z]/.test(right)).toBe(false);
});

it('shrinks to keep one line before falling back to two even lines', () => {
  const root = 16;
  const wide = fitEmptyQuote('短句', 400, (part, px) => measureChars(part, px / root), root);
  expect(wide.lines).toEqual(['短句']);
  expect(wide.fontSizeRem).toBe(emptyQuoteMaxRem);

  const narrow = fitEmptyQuote('True ease in writing comes from art, not chance.', 120,
    (part, px) => measureChars(part, px / root) * 8, root);
  expect(narrow.lines).toHaveLength(2);
  expect(narrow.fontSizeRem).toBeGreaterThanOrEqual(emptyQuoteMinRem);
  expect(narrow.fontSizeRem).toBeLessThanOrEqual(emptyQuoteMaxRem);
  const [left, right] = narrow.lines;
  expect(Math.abs([...left].length - [...right].length)).toBeLessThanOrEqual(8);
});
