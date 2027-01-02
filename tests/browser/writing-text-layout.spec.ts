import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'block' });

test('ordinary edits preserve literal plain-text headings, lists, table-like lines, and indentation after reload', async ({ page }, info) => {
  const source = [
    '# Notes\n===\nFirst item  \nNext line\n',
    '- Literal list marker',
    '1. Literal number\n\n',
    'Col A|Col B\n---|---\nAlpha|Beta',
    'Email me@example.org or visit https://example.org/a_b?x=y&z=1. Keep $x$ and $$y$$.',
    '    Indented note',
  ].join('\n\n');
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
  await expect(editor).toBeVisible({ timeout: 20000 });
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

test('line breaks, whitespace and literal addresses reopen without rewriting earlier Word files', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { currentWord, importDocument, projectWord } = await import('/src/app/writing/formats.ts' as string);
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { plainText } = await import('/src/app/writing/markdown.ts' as string);
    const notes = ['a\n \n===  \n\t\nb', '\nStart\nEnd\n', 'a\n\n\nb', 'a\n\n\n\nb', '\n\n', '\u00a0\n\nb',
      'www.example.org\nname@example.org', '\n\nStart\n\nEnd\n\n', 'a\u0085b\u2028c\u2029d'];
    const copies = [];
    for (const text of notes) {
      const markdown = await importDocument(new File([text], 'notes.txt'));
      const { bytes } = await openDocument({ title: 'Notes', markdown });
      copies.push(plainText(await projectWord(bytes)));
    }
    const { bytes } = await openDocument({ title: 'Old', markdown: '<u>Title</u>\n\nFirst &#32;\nNext\n\nname&#64;example.org' });
    const original = encodeWordSource(bytes);
    const { bytes: reopened } = await currentWord(original, '<u>Title</u>\n\nFirst    \nNext\n\nname@example.org');
    const spaced = await openDocument({ title: 'Notes', markdown: 'First\n\n\n\nLast' });
    const saved = encodeWordSource(spaced.bytes);
    const legacy = await currentWord(saved, 'First\n\nLast');
    return { notes, copies, unchanged: encodeWordSource(reopened) === original && encodeWordSource(legacy.bytes) === saved };
  });
  expect(result.copies).toEqual(result.notes);
  expect(result.unchanged).toBe(true);
});
