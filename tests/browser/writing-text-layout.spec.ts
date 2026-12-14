import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'block' });

test('ordinary edits preserve literal plain-text headings, lists, table-like lines, and indentation after reload', async ({ page }, info) => {
  const source = '# Notes\nFirst item\n\n- Literal list marker\n\n1. Literal number\n\nCol A|Col B\n---|---\nAlpha|Beta\n\n    Indented note';
  const edited = source + ' updated';
  await page.goto('/writing');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Study notes.txt', mimeType: 'text/plain', buffer: Buffer.from(source.replaceAll('\n', '\r\n')),
  });
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toContainText('Indented note', { timeout: 20000 });
  await editor.locator('.layout-run-text').last().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' updated');
  await expect(editor).toContainText('Indented note updated');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor).toContainText('Indented note updated');
  await expect(editor.locator('h1, ul, ol, pre, table')).toHaveCount(0);

  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="txt"]').click();
  const download = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('study-notes.txt');
  await (await download).saveAs(path);
  expect(await readFile(path, 'utf8')).toBe(edited);
});
