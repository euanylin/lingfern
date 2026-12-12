import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pressableControlSelector, pressableLabelSelector, pressableSelectorViolation } from '../src/app/pressableControl';

const historicalSelectors = {
  '62f0100': 'button,a[href],summary,select,[role=option],label.option,label.package-row,label.offline-group-check,label.backup-file-label,label.writing-attach,label.writing-file,label.writing-context-option,input[type=range]',
  c6b9e99: 'button,a[href],summary,select,[role=option],label.option,label.package-row,label.offline-group-check,label.backup-file-label,label.writing-attach,label.writing-file,label.writing-model-option,input[type=range]',
};

function committedSelector(rev: string) {
  try {
    return execFileSync('git', ['show', `${rev}:src/app/touchFeedback.ts`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .match(/closest<HTMLElement>\('([^']+)'\)/)?.[1];
  } catch (error) {
    const missing = typeof error === 'object' && error !== null && 'status' in error && error.status === 128;
    if (missing) return undefined;
    throw error;
  }
}

it('rejects the class lists patched in 62f0100 and c6b9e99', () => {
  for (const [rev, selector] of Object.entries(historicalSelectors)) {
    expect(selector).toContain('label.');
    expect(pressableSelectorViolation(selector)).toBe(
      `Match pressable labels with ${pressableLabelSelector}. A class list misses the next label and breaks when that class is renamed.`,
    );
    const committed = committedSelector(rev);
    if (committed !== undefined) expect(committed).toBe(selector);
  }
  expect(historicalSelectors['62f0100']).not.toContain('label.writing-model-option');
  expect(historicalSelectors.c6b9e99).toContain('label.writing-model-option');
  expect(historicalSelectors.c6b9e99).not.toContain('label.writing-context-option');
});

it('matches pressable controls by element and contained input, including the text-selection rule', () => {
  expect(pressableSelectorViolation(pressableControlSelector)).toBeUndefined();
  expect(pressableSelectorViolation(pressableControlSelector.replace("button", "button.primary"))).toMatch(/Match pressable labels/);
  const touch = readFileSync('src/app/touchFeedback.ts', 'utf8');
  expect(touch).toContain('closest<HTMLElement>(pressableControlSelector)');
  expect(touch).not.toMatch(/closest<HTMLElement>\('/);
  const styles = readFileSync('src/app/style.css', 'utf8');
  expect(styles).toContain(pressableLabelSelector);
  // These two wrappers paint their own control surface instead of the entire label.
  expect(styles).toContain(`${pressableLabelSelector}:not(:has(> input:disabled),.backup-file-label,.writing-attach))[data-touch-active]`);
  expect(styles).toContain('.backup-file-label[data-touch-active]:not(:has(input:disabled)) .backup-file-button{background:');
});
