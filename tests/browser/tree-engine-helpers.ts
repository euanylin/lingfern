import { expect, type Page } from '@playwright/test';
import type { TreeEngineMode } from '../../src/data/treeEngines';
import type { EnglishParser } from '../../src/shared/tree';

export async function openParsers(page: Page) {
  await page.locator('.tree-resources-trigger').click();
  const dialog = page.locator('.tree-resources-dialog');
  await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toBeVisible();
  return dialog;
}

export async function closeParsers(page: Page) {
  await page.locator('.tree-resources-dialog .tree-shortcuts-heading button').click();
  await expect(page.locator('.tree-resources-dialog')).toBeHidden();
}

export async function preferParser(page: Page, value: TreeEngineMode) {
  const choice = page.locator('.tree-engine-choice');
  const trigger = choice.locator('.setting-trigger');
  await trigger.click();
  await choice.locator(`[role=option][data-value=${value}]`).press('Enter');
  await expect(trigger).toHaveAttribute('data-value', value);
}

export async function reparse(page: Page, mode: TreeEngineMode, previous: EnglishParser, expected: EnglishParser) {
  const dialog = await openParsers(page);
  await preferParser(page, mode);
  // Preference changes alone must keep both the tree and its provenance.
  await expect(dialog.locator('.tree-engine-current bdi')).toHaveAttribute('data-parser', previous);
  await dialog.getByRole('button', { name: '重新解析' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', expected, { timeout: 18000 });
}
