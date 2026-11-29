import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('draws large trees without hitting the old node and child caps', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto('/library/trees');
  const source = page.getByRole('textbox', { name: '句子、括号、缩进或依存' });
  await expect(source).toBeEnabled();
  const tree = `[S ${Array.from({ length: 400 }, (_, index) => `[X${index}]`).join(' ')}]`;
  await source.fill(tree);
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'X399', exact: true })).toBeVisible();
  await expect(page.locator('.tree-node')).toHaveCount(401);
  await expect(page.getByRole('alert')).toHaveCount(0);
  // A dependency tree keeps every dependent on one head.
  const rows = Array.from({ length: 400 }, (_, index) => `${index + 1} w${index + 1} ${index === 0 ? 0 : 1} ${index === 0 ? 'root' : 'dep'}`).join('\n');
  await source.fill(rows);
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'w400', exact: true })).toBeVisible();
  await expect(page.locator('.tree-node')).toHaveCount(400);
});

test('exports a wide and deep tree within the raster pixel budget', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const chain = '[Branch '.repeat(180) + 'end' + ']'.repeat(180);
  await source.fill('[S ' + 'leaf '.repeat(200) + chain + ']');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'end', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '导出', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#tree-export-extension').click();
  await dialog.getByRole('option', { name: 'PNG', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '保存', exact: true }).click()]);
  const png = readFileSync((await download.path())!);
  expect(png.toString('ascii', 1, 4)).toBe('PNG');
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  expect(width).toBeGreaterThan(4_000);
  expect(height).toBeGreaterThan(3_000);
  expect(width * height).toBeLessThanOrEqual(16_000_000);
});
