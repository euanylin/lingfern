import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { openWritingPanels } from './writing-workspace';

test.use({ serviceWorkers: 'block' });

async function openMarkdown(page: Page, text: string) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Structure.md', mimeType: 'text/markdown', buffer: Buffer.from(text),
  });
  await expect(page.getByRole('region', { name: '文件', exact: true })).toBeHidden();
}

test('AI replacing text through a bold boundary preserves unselected paragraphs and balanced Markdown', async ({ page }) => {
  await page.goto('/writing');
  await openMarkdown(page, 'Before.\n\nSelected **tail**\n\nAfter.');
  await openWritingPanels(page, 'assistant');
  const editor = page.getByRole('textbox', { name: '文档正文' });
  const middle = editor.locator('p').nth(1);
  await middle.click();
  await middle.evaluate(node => {
    const tail = node.querySelector('strong')!.firstChild!;
    getSelection()!.setBaseAndExtent(node.firstChild!, 0, tail, tail.textContent!.length);
  });
  const assistant = page.locator('#writing-assistant');
  await expect(assistant.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await page.route('**/api/writing/models', route => route.fulfill({ json: { models: [{ id: 'synthetic-model' }] } }));
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.documentScope).toBe('selection');
    expect(context.documents[0].markdown).toBe('Selected **tail**');
    const content = JSON.stringify([{ id: context.documents[0].id, replacement: 'Revised sentence' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  await assistant.getByRole('button', { name: '添加模型', exact: true }).click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: 'synthetic-model' }).click();
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('Rewrite this selection');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect(editor.locator('p')).toHaveText(['Before.', 'Revised sentence', 'After.']);
  await page.reload();
  await expect(editor.locator('p')).toHaveText(['Before.', 'Revised sentence', 'After.']);
});

for (const fixture of [
  { name: 'table', markdown: '| First | **Second** |\n| --- | --- |\n| Third | Fourth |', text: ['First', 'Second', 'Third', 'Fourth'] },
  { name: 'nested numbered list', markdown: '1. Alpha\n   1. Beta\n   2. Gamma\n2. Delta', text: ['Alpha', 'Beta', 'Gamma', 'Delta'] },
]) {
  test('first Word font change preserves a Markdown ' + fixture.name, async ({ page }, info) => {
    await page.goto('/writing');
    await openMarkdown(page, fixture.markdown);
    await page.getByRole('textbox', { name: '文档正文' }).press('ControlOrMeta+a');
    const font = page.getByRole('combobox', { name: '字体', exact: true });
    await font.fill('Arial');
    await font.press('Enter');
    const word = page.locator('.writing-paged');
    await expect(word.getByRole('combobox', { name: '字体', exact: true })).toHaveValue('Arial');
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    await page.reload();
    for (const value of fixture.text) await expect(word.locator('.writing-word-surface')).toContainText(value);
    await page.locator('#root .writing-file-trigger').click();
    await page.getByRole('button', { name: '另存为', exact: true }).click();
    await page.getByRole('button', { name: /^另存为:/ }).click();
    await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="docx"]').click();
    const download = page.waitForEvent('download');
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const output = info.outputPath('structure.docx');
    await (await download).saveAs(output);
    const xml = strFromU8(unzipSync(await readFile(output))['word/document.xml']);
    expect(xml).toContain('Arial');
    if (fixture.name === 'table') {
      expect(xml.match(/<w:tc[ >]/g)).toHaveLength(4);
      expect(xml).toContain('<w:tblHeader');
    } else {
      expect(xml.match(/<w:numPr>/g)).toHaveLength(4);
      expect(xml).toContain('<w:ilvl w:val="1"');
      expect(xml).not.toContain('1. Alpha');
    }
  });
}
