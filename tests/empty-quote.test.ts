import { expect, it } from 'vitest';
import { emptyQuoteBreakIndex, emptyQuoteMaxRem, emptyQuoteMinRem, fitEmptyQuote } from '../src/app/writing/emptyQuoteLayout';

const measureChars = (part: string, size = 1) => [...part].length * size;

it('breaks near the middle and avoids splitting Latin words', () => {
  const text = 'Look in thy heart, and write.';
  const index = emptyQuoteBreakIndex(text, part => measureChars(part));
  const left = text.slice(0, index);
  const right = text.slice(index);
  expect(left.endsWith(' ') || right.startsWith(' ') || /[,.]/.test(left.at(-1) ?? '')).toBe(true);
  expect(/[A-Za-z]$/.test(left) && /^[a-z]/.test(right)).toBe(false);
});

it('keeps words and combining marks together in narrow assistant panels', () => {
  for (const text of ['пробное слово сейчас', 'Eine größere Lösung.', 'खाली पृष्ठ पहली पंक्ति का इंतज़ार करता है।']) {
    const { lines } = fitEmptyQuote(text, 196, measureChars, 16);
    expect(lines).toHaveLength(2);
    expect(lines.join(' ')).toBe(text);
  }
  for (const text of ['कु', '👩‍💻']) {
    expect(fitEmptyQuote(text, 12, measureChars, 16).lines).toEqual([text]);
  }
});

it('lets the browser balance long quotes when two lines cannot fit', () => {
  const quote = 'A short note with three groups';
  const fit = (width: number) => fitEmptyQuote(quote, width, measureChars, 16);
  expect(fit(240).wrap).toBeFalsy();
  expect(fit(140)).toMatchObject({ fontSizeRem: emptyQuoteMinRem, wrap: true });
  expect(fit(140).lines.join(' ')).toBe(quote);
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
