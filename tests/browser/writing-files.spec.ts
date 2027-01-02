import { dropOn, longWritingFixturePdf, openWritingPanels, pickCatalogModel, writingFixturePdf } from './writing-workspace';
import { expect, test, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';

const origin = 'http://127.0.0.1:8787';

async function stubModels(page: Page) {
  await page.route('**/api/writing/models', route => route.fulfill({
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ models: [{ id: 'synthetic-model' }] }),
  }));
}

for (const drop of [false, true]) test(`choose an ambiguous ZIP destination before writing any files (drop ${drop})`, async ({ page }) => {
  await page.setViewportSize({ width: drop ? 1280 : 360, height: 780 });
  await page.goto('/today');
  await page.evaluate(async () => {
    const { saveWriting } = await import('/src/data/writing.ts' as string);
    await saveWriting('local-guest', crypto.randomUUID(), undefined, { title: 'Draft', folder: 'A:B', markdown: 'Text', deleted: false });
  });
  await page.goto('/writing');
  await expect(page.locator('.writing-filename')).toHaveValue('Draft');
  const buffer = Buffer.from(zipSync({ 'A_B/Letter.md': strToU8('Letter text') }));
  const destination = page.getByRole('dialog', { name: '将 ZIP 导入到哪里？' });
  const start = async () => {
    if (drop) {
      await page.evaluate(bytes => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File([new Uint8Array(bytes)], 'notes.zip', { type: 'application/zip' }));
        document.querySelector('.writing-layout')!.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
      }, Array.from(buffer));
    } else {
      await page.locator('.writing-file-trigger').click();
      await page.locator('#writing-file-menu input[type=file]').setInputFiles({ name: 'notes.zip', mimeType: 'application/zip', buffer });
    }
    await expect(destination).toBeVisible();
  };
  const folders = () => page.evaluate(async () => {
    const { readWritingDocuments } = await import('/src/data/writing.ts' as string);
    return (await readWritingDocuments('local-guest')).map((row: { folder: string }) => row.folder).sort();
  });
  await start();
  await expect(destination).toContainText('A:B/A_B/Letter.md');
  await page.keyboard.press('Escape');
  await expect(destination).toBeHidden();
  await expect(page.locator('#writing-file-menu')).toBeHidden();
  expect(await folders()).toEqual(['A:B']);
  await start();
  await destination.getByRole('button', { name: drop ? /沿用压缩包内的目录/ : /放入当前文件夹/ }).click();
  await expect(page.locator('.writing-filename')).toHaveValue('Letter');
  expect(await folders()).toEqual(['A:B', drop ? 'A_B' : 'A:B/A_B']);
});

test('writing rejects imports while the document list has failed to load', async ({ page }) => {
  await page.addInitScript(() => {
    const getAll = IDBIndex.prototype.getAll;
    IDBIndex.prototype.getAll = function (...args) {
      if (this.objectStore.name === 'writingDocuments') {
        IDBIndex.prototype.getAll = getAll;
        throw new DOMException('Synthetic read failure', 'InvalidStateError');
      }
      return getAll.apply(this, args);
    };
  });
  await page.goto('/writing');
  const alert = page.locator('.writing-main [role=alert]');
  await expect(alert).toBeVisible();
  const file = [{ name: 'check-import.md', type: 'text/markdown', text: 'Synthetic sample' }];
  await dropOn(page, '.writing-layout', file);
  const trigger = page.locator('.writing-file-trigger');
  await expect(trigger).toBeDisabled();
  await expect(trigger).not.toHaveAttribute('aria-disabled', 'false');
  await expect(page.locator('.writing-drop')).toHaveCount(0);
  await page.locator('.writing-paged[role=alert] button').click();
  await expect(page.locator('.writing-empty-create')).toBeEnabled();
  await expect(trigger).toBeEnabled();
  await dropOn(page, '.writing-layout', file);
  await expect(page.locator('.writing-filename')).toHaveValue('check-import');
  expect(await page.evaluate(async () =>
    (await import('/src/data/db.ts' as string)).db.table('writingDocuments').count())).toBe(1);
});

test('dropping a document file on the rail imports it, and dropping an image inserts it at the caret', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await page.waitForTimeout(600);

  // Drag feedback must clear on Escape.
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
  await expect(page.locator('.docx-pages')).toContainText('Dropped');

  // An image dropped over the editor lands in the document, not in the rail.
  await page.locator('.docx-pages').click();
  await page.keyboard.type('Caption');
  await dropOn(page, '.docx-page', [{ name: 'shot.png', type: 'image/png', png: true }]);
  const image = page.locator('.docx-pages img');
  await expect(image).toHaveCount(1);
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(rail.locator('.writing-documents-title')).toHaveCount(2);
});

test('direct SVG drop and clipboard paste preserve editable content', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await page.keyboard.type('Caption');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><rect width="100" height="80" fill="orange"/></svg>';
  await dropOn(page, '.docx-page', [{ name: 'tree.svg', type: 'image/svg+xml', text: svg }]);
  await expect(page.locator('.writing-drop')).toHaveCount(0);
  await expect(editor.locator('img')).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(editor.locator('img')).toHaveCount(0);
  await expect(editor).toContainText('Caption');
  for (const [index, type] of ['file', 'image/svg+xml', 'text/html', 'text/plain'].entries()) {
    await editor.evaluate((node, { type, svg }) => {
      const data = new DataTransfer();
      if (type === 'file') data.items.add(new File([svg], 'tree.svg', { type: 'image/svg+xml' }));
      else data.setData(type, svg);
      node.dispatchEvent(new ClipboardEvent('paste', { bubbles:true, cancelable:true, clipboardData:data }));
    }, {type, svg});
    await expect(editor.locator('img')).toHaveCount(index + 1);
  }
  await expect(editor).not.toContainText('<svg');
  await expect(page.locator('.writing-main > [role=alert], dialog:modal')).toHaveCount(0);
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor.locator('img')).toHaveCount(4);
});

for (const method of ['drop', 'paste'] as const) test(`a multi-image ${method} keeps every picture in order after reopening`, async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await page.keyboard.type('Caption');
  const svg = (width: number) => ({
    name: `tree-${width}.svg`, type: 'image/svg+xml',
    text: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="30"><rect width="${width}" height="30" fill="orange"/></svg>`,
  });
  if (method === 'drop') {
    await dropOn(page, '.docx-page', [{ name: 'first.png', type: 'image/png', png: true }, svg(60), svg(90)]);
  } else {
    await editor.evaluate((node, files) => {
      const data = new DataTransfer();
      for (const { name, type, text } of files) data.items.add(new File([text], name, { type }));
      node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
    }, [svg(60), svg(90)]);
  }
  const widths = () => editor.locator('img').evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth));
  const expected = method === 'drop' ? [24, 60, 90] : [60, 90];
  await expect.poll(widths).toEqual(expected);
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect.poll(widths).toEqual(expected);
  await expect(editor).toContainText('Caption');
});

test('a document dropped with images opens after the pictures are saved in the original', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await rail.getByRole('button', { name: '新建文档' }).click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await page.keyboard.type('Original');
  const title = await page.locator('.writing-filename').inputValue();
  await dropOn(page, '.docx-page', [
    { name: 'first.png', type: 'image/png', png: true },
    { name: 'another.md', type: 'text/markdown', text: 'Another document' },
    { name: 'last.svg', type: 'image/svg+xml', text: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20"/></svg>' },
  ]);
  await expect(editor).toContainText('Another document');
  await expect(editor.locator('img')).toHaveCount(0);
  await rail.locator('.writing-documents-title').filter({ hasText: title }).click();
  await expect(editor).toContainText('Original');
  await expect(editor.locator('img')).toHaveCount(2);
  await expect(page.locator('.writing-main > [role=alert], dialog:modal')).toHaveCount(0);
});

test('an invalid image reports one error and leaves the other pictures editable', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await dropOn(page, '.docx-page', [
    { name: 'first.png', type: 'image/png', png: true },
    { name: 'invalid.svg', type: 'image/svg+xml', text: '<svg>incomplete' },
    { name: 'last.png', type: '', png: true },
  ]);
  const dialog = page.getByRole('alertdialog', { name: '无法插入图片' });
  await expect(dialog).toHaveCount(1);
  await dialog.getByRole('button', { name: '关闭' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(editor.locator('img')).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(editor.locator('img')).toHaveCount(1);
});

for (const width of [772, 320]) test('unsupported image shows a single Writing dialog at ' + width + 'px', async ({ page }, info) => {
  await page.setViewportSize({ width, height: 740 });
  await page.emulateMedia({ colorScheme: width === 772 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await expect(editor).toBeEditable();
  await editor.click();
  await page.keyboard.type('Caption');
  const svg = { name: 'active.svg', type: 'image/svg+xml', text: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><script/></svg>' };
  await dropOn(page, '.docx-page', [svg]);
  const dialog = page.getByRole('alertdialog', { name: '无法插入图片' });
  const close = dialog.getByRole('button', { name: '关闭' });
  await expect(close).toBeFocused();
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.screenshot({ path: info.outputPath('image-error.png') });
  await expect(page.locator('.writing-main > [role=alert]')).toHaveCount(0);
  await expect(dialog).toHaveAccessibleDescription('不支持插入此图像格式。');
  await expect(dialog).toHaveClass(/update-confirm-dialog/);
  await expect(close).toHaveClass(/\bbutton\b/);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().width <= innerWidth - 32)).toBe(true);
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  if (width === 772) await page.keyboard.press('Escape');
  else await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(editor).toBeFocused();
  await expect(editor).toContainText('Caption');
  await expect(editor.locator('img')).toHaveCount(0);
  await expect(page.locator('.writing-main > [role=alert]')).toHaveCount(0);
});

test('image picker errors follow RTL layout and dismiss on the backdrop', async ({ browser }, info) => {
  const page = await browser.newPage({ locale: 'ar', viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').click();
    await page.locator('.docx-pages').click();
    await page.getByRole('menuitem', { name: 'إدراج', exact: true }).click();
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'صورة', exact: true }).click();
    await (await choosing).setFiles({ name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) });
    const dialog = page.getByRole('alertdialog', { name: 'لا يمكن إدراج الصورة' });
    await expect(dialog).toHaveCSS('direction', 'rtl');
    await expect(dialog).toHaveAccessibleDescription('الملف المحدد فارغ.');
    await expect(dialog.getByRole('button', { name: 'إغلاق' })).toBeFocused();
    await page.screenshot({ path: info.outputPath('image-error-rtl.png') });
    await page.mouse.click(4, 4);
    await expect(dialog).toHaveCount(0);
  } finally { await page.close(); }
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
  await pickCatalogModel(assistant);
  await expect(composer).toHaveValue('Summarise the attachment');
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

test('the assistant picker reads documents, worksheets, slides and source files without a format filter', async ({ page, browserName }) => {
  const { Document, Packer, Paragraph } = await import('docx');
  const { zipSync, strToU8 } = await import('fflate');
  // In the multipage fixture only the last page contains the expected phrase.
  const pdf = browserName === 'chromium' ? await longWritingFixturePdf(page, ' Reading.'.repeat(100)) : writingFixturePdf('PDF attachment text');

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
  await pickCatalogModel(assistant);
  const input = assistant.locator('.writing-attach input');
  await expect(input).toBeEnabled();
  expect(await input.getAttribute('accept')).toBeNull();
  const packageFile = (path: string, xml: string) => Buffer.from(zipSync({ [path]: strToU8(xml) }));
  const p = 'http://schemas.openxmlformats.org/presentationml/2006/main';
  const r = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const slides = Buffer.from(zipSync({
    'ppt/presentation.xml': strToU8(`<p:presentation xmlns:p="${p}" xmlns:r="${r}"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>`),
    'ppt/_rels/presentation.xml.rels': strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${r}/slide" Target="slides/slide1.xml"/></Relationships>`),
    'ppt/slides/slide1.xml': strToU8(`<p:sld xmlns:p="${p}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Slide attachment text</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`),
  }));
  await input.setInputFiles([
    { name: 'notes.ts', mimeType: '', buffer: Buffer.from('const sample = "Source attachment";') },
    { name: 'reading.PDF', mimeType: 'application/octet-stream', buffer: pdf },
    { name: 'draft.docx', mimeType: '', buffer: await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Word attachment text')] }] })) },
    { name: 'rows.xlsx', mimeType: '', buffer: packageFile('xl/worksheets/sheet1.xml', '<worksheet><row><c r="A1" t="inlineStr"><is><t>Sheet attachment text</t></is></c></row></worksheet>') },
    { name: 'slides.pptx', mimeType: '', buffer: slides },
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
  if (browserName === 'chromium') {
    const reference = payload.attachments.find((file: { mime: string }) => file.mime === 'application/pdf');
    expect(reference.text.length).toBeGreaterThan(200_000);
    expect(reference.text.endsWith('PDF attachment text on page 251.')).toBe(true);
  }
  expect(payload.attachments).toEqual(expect.arrayContaining(
    ['PDF', 'Word', 'Sheet', 'Slide'].map(format => expect.objectContaining({ text: expect.stringContaining(format + ' attachment text') })),
  ));
});
