import { openWritingPanels } from './writing-workspace';
import { expect, test, type Page } from '@playwright/test';

const origin = 'http://127.0.0.1:8787';

async function stubModels(page: Page) {
  await page.route('**/api/writing/models', route => route.fulfill({
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ models: [{ id: 'synthetic-model' }] }),
  }));
}

// A synthetic drop: the workspace listens for real DragEvents with a DataTransfer holding files.
async function dropOn(page: Page, selector: string, files: { name: string; type: string; text?: string; png?: boolean }[]) {
  return page.evaluate(async ({ selector, files }) => {
    const data = new DataTransfer();
    for (const spec of files) {
      if (spec.png) {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const context = canvas.getContext('2d');
        context!.fillStyle = '#3a7';
        context!.fillRect(0, 0, 24, 24);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        data.items.add(new File([blob!], spec.name, { type: spec.type }));
      } else {
        data.items.add(new File([spec.text ?? ''], spec.name, { type: spec.type }));
      }
    }
    const target = document.querySelector(selector)!;
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
    }
    return data.items.length;
  }, { selector, files });
}

test('dropping a document file on the rail imports it, and dropping an image inserts it at the caret', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await page.waitForTimeout(600);

  // The overlay only appears while a drag is in flight, so it cannot cover the toolbar afterwards.
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['x'], 'hint.md', { type: 'text/markdown' }));
    document.querySelector('.writing-layout')!.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data }));
  });
  await expect(page.locator('.writing-drop')).toBeVisible();
  await expect(page.locator('.writing-drop')).toContainText('松开以导入文档');
  await page.keyboard.press('Escape');
  await expect(page.locator('.writing-drop')).toHaveCount(0);

  await dropOn(page, '#writing-documents', [{ name: 'dropped-file.md', type: 'text/markdown', text: '# Dropped\n\nBody text' }]);
  const rail = page.locator('#writing-documents');
  await expect(rail.locator('.writing-documents-title').filter({ hasText: 'dropped-file' })).toBeVisible();
  await expect(page.locator('.writing-editor h1')).toHaveText('Dropped');

  // An image dropped over the editor lands in the document, not in the rail.
  await page.locator('.writing-editor .tiptap').click();
  await page.keyboard.type('Caption');
  await dropOn(page, '.writing-editor', [{ name: 'shot.png', type: 'image/png', png: true }]);
  const image = page.locator('.writing-editor img');
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect.poll(async () => page.evaluate(() => {
    const image = document.querySelector('.writing-editor img');
    return image?.getAttribute('src')?.startsWith('data:image/png') ?? false;
  })).toBe(true);
});

test('the composer attaches text and images, and the request carries them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Summarise the attachment');
  // The first send without a credential opens the model settings inline; the prompt is kept.
  await composer.press('Enter');
  await assistant.getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: 'synthetic-model' }).click();
  await expect(composer).toHaveValue('Summarise the attachment');
  // Ordinary prose replies stay in the chat; the model chooses ask vs edit without a UI toggle.

  const documentRows = page.locator('#writing-documents .writing-documents-open');
  await expect(documentRows).toHaveCount(1);
  await dropOn(page, '.writing-chat-compose', [{ name: 'notes.csv', type: 'text/csv', text: 'alpha,beta\n1,2' }]);
  await expect(assistant.locator('.writing-attachment-chip')).toHaveCount(1);
  await expect(assistant.locator('.writing-attachment-chip')).toContainText('notes.csv');

  let posted: { attachments?: { kind: string; name: string; text?: string; data?: string; mime?: string }[] } | undefined;
  await page.route('**/api/writing/generate', async route => {
    posted = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'Content-Type': 'text/event-stream' },
      body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Two rows.' } }] }) + '\n\ndata: [DONE]\n\n',
    });
  });
  await composer.press('Enter');
  await expect(assistant.getByRole('log').locator('[data-role=assistant]')).toContainText('Two rows.');
  expect(posted?.attachments).toHaveLength(1);
  expect(posted?.attachments?.[0]).toMatchObject({ kind: 'text', name: 'notes.csv', mime: 'text/csv' });
  expect(posted?.attachments?.[0].text).toContain('alpha,beta');
  await expect(documentRows).toHaveCount(1);
  // Sending clears the chips so the next message does not resend the same file.
  await expect(assistant.locator('.writing-attachment-chip')).toHaveCount(0);
  await dropOn(page, '.writing-chat-compose', [{ name: 'next.txt', type: 'text/plain', text: 'Next question only' }]);
  await expect(assistant.locator('.writing-attachment-chip')).toContainText('next.txt');
  await composer.fill('Next question');
  const again = page.waitForRequest('**/api/writing/generate');
  await assistant.getByRole('button', { name: '重新生成' }).click();
  expect((await again).postDataJSON().attachments ?? []).toEqual([]);
  await expect(composer).toHaveValue('Next question');
  await expect(assistant.locator('.writing-attachment-chip')).toContainText('next.txt');
  await assistant.getByRole('button', { name: /next\.txt/ }).click();

  // A pasted image travels as base64 without a data-URL prefix.
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('.writing-chat-compose input[type=file]')!;
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    canvas.getContext('2d')!.fillRect(0, 0, 32, 32);
    return new Promise<void>(resolve => canvas.toBlob(blob => {
      const data = new DataTransfer();
      data.items.add(new File([blob!], 'shot.png', { type: 'image/png' }));
      input.files = data.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      resolve();
    }, 'image/png'));
  });
  await expect(assistant.locator('.writing-attachment-chip')).toHaveCount(1);
  await page.route('**/api/writing/generate', async route => {
    posted = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'Content-Type': 'text/event-stream' },
      body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Saw the image.' } }] }) + '\n\ndata: [DONE]\n\n',
    });
  });
  await composer.fill('What is in this image?');
  await composer.press('Enter');
  await expect(assistant.getByRole('log').locator('[data-role=assistant]').last()).toContainText('Saw the image.');
  const image = posted?.attachments?.[0];
  expect(image).toMatchObject({ kind: 'image', name: 'shot.png', mime: 'image/png' });
  expect(image?.data?.startsWith('data:')).toBe(false);
  expect((image?.data?.length ?? 0) > 32).toBe(true);
});

test('the assistant picker reads documents, worksheets, slides and source files without a format filter', async ({ page, context }) => {
  const { Document, Packer, Paragraph } = await import('docx');
  const { zipSync, strToU8 } = await import('fflate');
  const pdfPage = await context.newPage();
  await pdfPage.setContent('<p>PDF attachment text</p>');
  const pdf = await pdfPage.pdf();
  await pdfPage.close();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Summarise the files');
  await composer.press('Enter');
  await assistant.getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: 'synthetic-model' }).click();
  const input = assistant.locator('.writing-attach input');
  await expect(input).toBeEnabled();
  expect(await input.getAttribute('accept')).toBeNull();
  const packageFile = (path: string, xml: string) => Buffer.from(zipSync({ [path]: strToU8(xml) }));
  await input.setInputFiles([
    { name: 'notes.ts', mimeType: '', buffer: Buffer.from('const sample = "Source attachment";') },
    { name: 'reading.pdf', mimeType: 'application/pdf', buffer: pdf },
    { name: 'draft.docx', mimeType: '', buffer: await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Word attachment text')] }] })) },
    { name: 'rows.xlsx', mimeType: '', buffer: packageFile('xl/worksheets/sheet1.xml', '<worksheet><row><c r="A1" t="inlineStr"><is><t>Sheet attachment text</t></is></c></row></worksheet>') },
    { name: 'slides.pptx', mimeType: '', buffer: packageFile('ppt/slides/slide1.xml', '<slide><p><r><t>Slide attachment text</t></r></p></slide>') },
  ]);
  await expect(page.locator('.writing-attachment-chip')).toHaveCount(5);
  await page.getByRole('button', { name: '移除: notes.ts', exact: true }).click();
  await input.setInputFiles({ name: 'opaque.bin', mimeType: '', buffer: Buffer.from([0, 255, 1, 2]) });
  await expect(page.getByRole('alert')).toContainText('无法从该文件提取可读内容');
  await expect(page.locator('.writing-attachment-chip')).toHaveCount(4);

  const requested = page.waitForRequest('**/api/writing/generate');
  await page.route('**/api/writing/generate', route => route.fulfill({
    contentType: 'text/event-stream',
    body: 'data: [DONE]\n\n',
  }));
  await composer.press('Enter');
  const payload = (await requested).postDataJSON();
  expect(payload.attachments).toEqual(expect.arrayContaining(
    ['PDF', 'Word', 'Sheet', 'Slide'].map(format => expect.objectContaining({ text: expect.stringContaining(format + ' attachment text') })),
  ));
});
