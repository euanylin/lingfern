import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pressableControlSelector, pressableLabelSelector, pressableSelectorViolation } from '../src/app/pressableControl';

function historicalSelector(rev: string) {
  const source = execFileSync('git', ['show', `${rev}:src/app/touchFeedback.ts`], { encoding: 'utf8' });
  const selector = source.match(/closest<HTMLElement>\('([^']+)'\)/)?.[1];
  expect(selector, rev).toBeTruthy();
  return selector!;
}

it('rejects the class lists patched in 62f0100 and c6b9e99', () => {
  for (const rev of ['62f0100', 'c6b9e99']) {
    const selector = historicalSelector(rev);
    expect(selector).toContain('label.');
    expect(pressableSelectorViolation(selector)).toBe(
      `Match pressable labels with ${pressableLabelSelector}. A class list misses the next label and breaks when that class is renamed.`,
    );
  }
  expect(historicalSelector('62f0100')).not.toContain('label.writing-model-option');
  expect(historicalSelector('c6b9e99')).toContain('label.writing-model-option');
  expect(historicalSelector('c6b9e99')).not.toContain('label.writing-context-option');
});

it('matches pressable controls by element and contained input, including the text-selection rule', () => {
  expect(pressableSelectorViolation(pressableControlSelector)).toBeUndefined();
  const touch = readFileSync('src/app/touchFeedback.ts', 'utf8');
  expect(touch).toContain('closest<HTMLElement>(pressableControlSelector)');
  expect(touch).not.toMatch(/closest<HTMLElement>\('/);
  expect(readFileSync('src/app/style.css', 'utf8')).toContain(pressableLabelSelector);
});
