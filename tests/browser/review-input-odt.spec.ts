import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';

test('a wrapped phrase in Dictionary keeps its word boundaries and insertion point', async ({ page }) => {
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.fill('ice\n\ncream');
  await expect(query).toHaveValue('ice cream');
  await query.evaluate(field => (field as HTMLTextAreaElement).setSelectionRange(4, 4));
  await page.keyboard.insertText('very\n\n');
  await expect(query).toHaveValue('ice very cream');
  await expect.poll(() => query.evaluate(field => (field as HTMLTextAreaElement).selectionStart)).toBe(9);
});

async function openFile(page: Page, name: string, buffer: Buffer) {
  await page.locator('#root .writing-file-trigger').click();
  const menu = page.getByRole('region', { name: '文件', exact: true });
  await menu.getByLabel('打开', { exact: true }).setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await expect(menu).toBeHidden();
}

test('ODT export and reopen preserve an ordered list starting at four', async ({ page }, info) => {
  await page.goto('http://127.0.0.1:8787/writing');
  await openFile(page, 'Numbering.md', Buffer.from('4. Fourth\n5. Fifth\n\nEnd.'));
  const draft = page.locator('.writing-editor .tiptap');
  await expect(draft.locator('ol')).toHaveAttribute('start', '4');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="odt"]').click();
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('Numbering.odt');
  await (await pending).saveAs(path);
  const file = await readFile(path);
  expect(strFromU8(unzipSync(file)['content.xml'])).toContain('<text:list-item text:start-value="4">');
  await openFile(page, 'Reopened.odt', file);
  await expect(page.locator('.writing-filename')).toHaveValue('Reopened');
  await expect(draft.locator('ol')).toHaveAttribute('start', '4');
  await expect(draft.locator('ol > li')).toHaveText(['Fourth', 'Fifth']);
  await expect(draft.locator(':scope > p')).toHaveText('End.');
});
