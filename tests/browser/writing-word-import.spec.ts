import { once } from 'node:events';
import { createServer, get } from 'node:http';
import { expect, test, webkit, type Locator, type Page } from '@playwright/test';
import { Document, Header, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { legacyWord } from '../../src/app/writing/legacyWord';
import { dropOn, openWritingPanels } from './writing-workspace';

const origin = 'http://127.0.0.1:8787';
const main = 'word/document.xml';
const settings = 'word/settings.xml';
const bodyText = '校园里的树叶变黄了。';
const header = '秋季随笔';
const title = '《秋日散步》读后感';

async function essay() {
  const bytes = await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph(header)] }) },
    children: [
      new Paragraph({ alignment: 'center', children: [new TextRun({ text: title, bold: true, size: 32 })] }),
      new Paragraph({ indent: { firstLine: 480 }, children: [new TextRun({ text: bodyText, size: 24 })] }),
    ],
  }] }));
  const files = unzipSync(bytes);
  // The same compatibility namespaces in LibreOffice order, plus a producer
  // that writes the run size before bold. Neither changes what is on the page.
  files[main] = strToU8(strFromU8(files[main]).replace('w14 w15 wp14', 'w14 wp14 w15')
    .replace('<w:b/><w:bCs/><w:sz w:val="32"/>', '<w:sz w:val="32"/><w:b/><w:bCs/>'));
  return files;
}

async function open(page: Page, name: string, buffer: Uint8Array, base = origin) {
  await page.goto(base + '/writing');
  await page.locator('#root .writing-file-trigger').click();
  const input = page.locator('#root .writing-file-menu input[type=file]');
  await expect(input).toHaveAttribute('accept', /\.doc(?:,|$)/);
  await input.setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(buffer) });
  await expect(page.locator('.writing-file-menu')).toBeHidden();
}

async function download(page: Page, button: Locator) {
  const pending = page.waitForEvent('download');
  await button.click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await pending).createReadStream()) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function saveWord(page: Page) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await expect(page.locator('.writing-save-heading small')).toContainText('.docx');
  return download(page, page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }));
}

test('search and plain text export agree on adjacent Word emphasis and strikethrough', async ({ page }) => {
  const document = new Document({ sections: [{ children: [
    new Paragraph({ children: [new TextRun({ text: '原价：', bold: true }), new TextRun({ text: '100.00', strike: true })] }),
    new Paragraph({ children: [new TextRun({ text: 'Price:', italics: true }), new TextRun({ text: '$10', strike: true })] }),
  ] }] });
  await open(page, 'Prices.docx', await Packer.toBuffer(document), '');
  const editor = page.locator('#root .writing-word-editor:not([inert]) .docx-pages');
  await expect(editor).toContainText('原价：100.00');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  for (const term of ['原价：100.00', 'Price:$10']) {
    await rail.getByRole('searchbox').fill(term);
    await expect(rail.locator('.writing-documents-row')).toContainText('Prices');
  }
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="txt"]').click();
  const text = await download(page, page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }));
  expect(text.toString('utf8').trim().split(/\r?\n/).filter(Boolean)).toEqual(['原价：100.00', 'Price:$10']);
});

async function editAndReload(page: Page) {
  const editor = page.locator('#root .writing-word-editor:not([inert]) .docx-pages');
  await expect(page.locator('#root .writing-word-font')).toBeEnabled();
  await expect(editor).toBeEditable();
  await editor.getByText(bodyText, { exact: true }).first().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' 再读一遍');
  await expect(editor).toContainText('再读一遍');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#root .writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor).toBeEditable();
  await expect(editor).toContainText('再读一遍');
  await expect(page.locator('.writing-source-preview')).toHaveCount(0);
}

// Stop only this test's loopback origin. Browser offline emulation can also
// intercept requests which the service worker should handle from its cache.
async function untilOffline(page: Page, load: (base: string) => Promise<void>) {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || !req.url?.startsWith('/')) {
      res.writeHead(405).end();
      return;
    }
    get({ host: '127.0.0.1', port: 8787, path: req.url, headers: {
      'accept-language': 'zh-CN', accept: req.headers.accept ?? '*/*',
    } }, remote => {
      res.writeHead(remote.statusCode ?? 502, remote.headers);
      remote.pipe(res);
    }).on('error', () => res.writeHead(502).end());
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing loopback port');
    await load('http://127.0.0.1:' + address.port);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
  expect((await page.reload())?.fromServiceWorker()).toBe(true);
}

test('opens a saved Chinese DOCX with reordered markup, preserves untouched parts and edits offline', async ({ page }) => {
  const files = await essay();
  files[settings] = strToU8(strFromU8(files[settings]).replace('</w:settings>',
    '<w:documentProtection w:edit="readOnly" w:enforcement="0"/><w:trackRevisions w:val="false"/></w:settings>'));
  const original = Buffer.from(zipSync(files));
  await page.emulateMedia({ colorScheme: 'dark' });
  await untilOffline(page, async base => {
    await open(page, '作文.DOCX', original, base);
    await expect(page.locator('#root .writing-word-font')).toBeEnabled();
    await expect(page.locator('#root .docx-pages')).toContainText(title);
    expect(await saveWord(page)).toEqual(original);
  });
  await editAndReload(page);
  const updated = unzipSync(await saveWord(page));
  const xml = strFromU8(updated[main]);
  expect(xml).toContain(title);
  expect(xml).toContain('再读一遍');
  expect(xml).toContain('w:firstLine="480"');
  expect(xml).toMatch(/<w:b[ />]/);
  expect(xml).toContain('w:val="32"');
  for (const part of ['word/header1.xml', 'word/styles.xml', settings]) expect(updated[part]).toEqual(files[part]);
});

test('keeps a DOCX editable if a dangling footnote breaks HTML conversion', async ({ page }) => {
  const files = await essay();
  files[main] = strToU8(strFromU8(files[main]).replace('</w:p>', '<w:r><w:footnoteReference w:id="999"/></w:r></w:p>'));
  const original = Buffer.from(zipSync(files));
  await open(page, '脚注.docx', original);
  await editAndReload(page);
  const xml = strFromU8(unzipSync(await saveWord(page))[main]);
  expect(xml).toContain('w:footnoteReference w:id="999"');
  expect(xml).toContain('再读一遍');
  const [stored] = await savedDocuments(page);
  expect(stored.markdown).toContain(title);
  expect(stored.markdown).toContain('再读一遍');
  expect(stored.markdown).not.toContain(header);

  // Recover even the latest unsaved text, without copying broken references.
  const pageText = page.locator('#root .docx-pages');
  await pageText.getByText('再读一遍').first().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' 补充内容');
  await page.getByRole('button', { name: '编辑正文副本' }).click();
  await expect(page.locator('#root .writing-filename')).toHaveValue('脚注 (2)');
  await expect(page.locator('#root .writing-word-font')).toBeEnabled();
  await expect(pageText).toContainText('补充内容');
  await expect(page.getByRole('button', { name: '编辑正文副本' })).toHaveCount(0);
  const copy = strFromU8(unzipSync(await saveWord(page))[main]);
  expect(copy).toContain('补充内容');
  expect(copy).not.toContain('w:footnoteReference');
  const documents = await savedDocuments(page);
  expect(documents).toHaveLength(2);
  expect(documents.find(doc => doc.originalDocx)?.originalDocx).toBe(original.toString('base64'));
});

test('opens an older saved document without reimporting Word or replacing its original', async ({ page }) => {
  const files = await essay();
  files[main] = strToU8(strFromU8(files[main]).replace('<w:sz w:val="24"/>', '<w:sz w:val="24"/><w:u w:val="single"/>'));
  const docx = Buffer.from(zipSync(files)).toString('base64');
  // Older Writing revisions kept bold but omitted underlines from Markdown.
  const previous = { title, markdown: '**' + title + '**\n\n' + bodyText, docx };
  await open(page, '历史文档.json', Buffer.from(JSON.stringify(previous)));
  await expect(page.locator('#root .writing-word-font')).toBeEnabled();
  expect((await savedDocuments(page))[0]).toMatchObject(previous);
  await page.reload();
  await editAndReload(page);
  const [saved] = await savedDocuments(page);
  expect(saved.originalDocx).toBe(docx);
  expect(strFromU8(unzipSync(await saveWord(page))[main])).toContain('<w:u w:val="single"');
});

test('opens Strict Word documents on a narrow screen and keeps namespace-like text literal', async ({ page }) => {
  const files = await essay();
  const literal = 'http://purl.oclc.org/ooxml/wordprocessingml/main';
  for (const [key, bytes] of Object.entries(files)) {
    if (!/\.(xml|rels)$/.test(key)) continue;
    files[key] = strToU8(strFromU8(bytes).replace(/http:\/\/schemas.openxmlformats.org\/(wordprocessingml|officeDocument|drawingml)\/2006\//g,
      'http://purl.oclc.org/ooxml/$1/').replace(title, literal));
  }
  const original = Buffer.from(zipSync(files));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'Strict.docx', original);
  await expect(page.locator('#root .writing-word-font')).toBeEnabled();
  expect(await saveWord(page)).toEqual(original);
  await editAndReload(page);
  expect(strFromU8(unzipSync(await saveWord(page))[main])).toContain('>' + literal + '</w:t>');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('imports Word 97–2003 locally, then edits and exports a DOCX with its header', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (request.method() === 'POST') requests.push(request.url()); });
  const binary = legacyWord(new Uint8Array(zipSync(await essay())));
  await open(page, '旧版.DOC', binary);
  await editAndReload(page);
  const output = unzipSync(await saveWord(page));
  expect(strFromU8(output[main])).toContain('再读一遍');
  expect(strFromU8(output['word/header1.xml'])).toContain(header);
  expect(requests).toEqual([]);
});

test('a large image stays in DOCX without using up the Markdown budget', async ({ page }) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 540;
    const ctx = canvas.getContext('2d')!;
    const pixels = ctx.createImageData(540, 540);
    for (let at = 0; at < pixels.data.length; at += 65536) crypto.getRandomValues(pixels.data.subarray(at, at + 65536));
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL().split(',')[1];
  });
  const data = Buffer.from(png, 'base64');
  expect(data.length).toBeGreaterThan(768_000);
  const original = await Packer.toBuffer(new Document({ sections: [{ children: [
    new Paragraph(bodyText), new Paragraph({ children: [new ImageRun({ type: 'png', data, transformation: { width: 80, height: 80 } })] }),
  ] }] }));
  await open(page, '图片.docx', original);
  await editAndReload(page);
  const saved = unzipSync(await saveWord(page));
  const image = Object.keys(saved).find(name => name.startsWith('word/media/') && name.endsWith('.png'))!;
  expect(Buffer.from(saved[image]).equals(data)).toBe(true);
  await page.evaluate(() => { window.print = () => {}; });
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name:'另存为', exact:true }).click();
  await page.getByRole('button', { name:/^另存为:/ }).click();
  await page.getByRole('listbox', { name:'另存为' }).locator('[data-value=pdf]').click();
  await page.getByRole('button', { name:'打印 / 保存 PDF', exact:true }).click();
  const printed = page.locator('.writing-print-sheet img');
  await expect.poll(() => printed.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBe(540);
  await expect(printed).toHaveAttribute('width','80');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});

test('a linked picture does not block editing or trigger a remote request', async ({ page }) => {
  const target = 'https://example.invalid/illustration.png';
  const requests: string[] = [];
  await page.route(target, route => { requests.push(route.request().url()); return route.abort(); });
  const files = await essay();
  const rels = 'word/_rels/document.xml.rels';
  files[rels] = strToU8(strFromU8(files[rels]).replace('</Relationships>',
    `<Relationship Id="remote" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" TargetMode="External" Target="${target}"/></Relationships>`));
  files[main] = strToU8(strFromU8(files[main]).replace('<w:sectPr>', `<w:p><w:r><w:drawing>
    <wp:inline><wp:extent cx="952500" cy="952500"/><wp:docPr id="7" name="Illustration"/>
    <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
    <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
    <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
    <pic:blipFill><a:blip r:link="remote"/></pic:blipFill></pic:pic></a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r></w:p><w:sectPr>`));
  await open(page, '引用.docx', zipSync(files));
  await editAndReload(page);
  const output = unzipSync(await saveWord(page));
  expect(strFromU8(output[rels])).toContain(target);
  expect(strFromU8(output[main])).toContain('r:link="remote"');
  expect(requests).toEqual([]);
});

for (const setting of ['<w:trackRevisions/>', '<w:documentProtection w:edit="readOnly" w:enforcement="1"/>']) {
  test('keeps protected pages visible and unmodified with ' + setting, async ({ page }) => {
    const files = await essay();
    files[settings] = strToU8(strFromU8(files[settings]).replace('</w:settings>', setting + '</w:settings>'));
    const original = Buffer.from(zipSync(files));
    await open(page, '受限.docx', original);
    const pages = page.locator('#root .docx-pages');
    await expect(pages).toContainText(bodyText);
    await expect(page.locator('#root .writing-file-status')).toContainText('仅供阅读');
    await expect(page.locator('.writing-word-font, .writing-source-preview')).toHaveCount(0);
    await pages.getByText(bodyText).first().click();
    await page.keyboard.insertText('不能写入');
    await expect(pages).not.toContainText('不能写入');
    expect(await saveWord(page)).toEqual(original);

    await openWritingPanels(page, 'documents');
    const image = { name: 'tree.svg', type: 'image/svg+xml', text: '<svg xmlns="http://www.w3.org/2000/svg"/>' };
    await dropOn(page, '.docx-page', [image]);
    await expect(page.locator('.writing-main [role=alert]')).toContainText('部分文件无法导入');
    await expect(pages.locator('img')).toHaveCount(0);
    await dropOn(page, '.docx-page', [image, { name: 'Sibling.md', type: 'text/markdown', text: 'Separate document' }]);
    await expect(pages).toContainText('Separate document');
    await expect(page.locator('.writing-main [role=alert]')).toContainText('部分文件无法导入');
    await expect(page.locator('.writing-documents-title').filter({ hasText: 'Sibling' })).toHaveCount(1);
  });
}

for (const engine of ['chromium', 'webkit']) {
  test(`a mobile DOCX import survives interrupted readers without duplicate saves in ${engine}`, async ({ browser }) => {
    const alternate = engine === 'webkit' ? await webkit.launch({ channel: '' }) : undefined;
    const page = await (alternate ?? browser).newPage({
      locale: 'en', isMobile: true, hasTouch: true, viewport: { width: 414, height: 844 }, serviceWorkers: 'block',
    });
    try {
      const interrupted: string[] = [];
      for (const part of ['formats', 'officeImport']) {
        await page.route(`**/assets/${part}-*.js`, route => {
          interrupted.push(part);
          return route.abort('failed');
        }, { times: 1 });
      }
      const original = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('')] }] }));
      await open(page, 'Empty.docx', original);
      await expect(page.locator('.writing-footer > span').first()).toHaveText('0 words · 0 characters');
      expect(interrupted).toEqual(['formats', 'officeImport']);
      expect(await savedDocuments(page)).toMatchObject([{ docx: original.toString('base64') }]);
      expect(await page.pageErrors()).toEqual([]);
    } finally {
      await page.close();
      await alternate?.close();
    }
  });
}

for (const engine of ['chromium', 'webkit']) for (const part of ['officeImport', 'wordRoundTrip', 'word-libs~NativeWord', 'word-tools-1~*']) {
  test(`a saved DOCX stays downloadable and retries ${part} in place in ${engine}`, async ({ browser }) => {
    const alternate = engine === 'webkit' ? await webkit.launch({ channel: '' }) : undefined;
    const instance = alternate ?? browser;
    const options = { locale: 'zh-CN', serviceWorkers: 'block' } as const;
    const original = Buffer.from(zipSync(await essay()));
    try {
      const page = await instance.newPage(options);
      await open(page, '原件.docx', original);
      await expect(page.locator('.docx-pages')).toContainText(bodyText);
      const storageState = await page.context().storageState({ indexedDB: true });
      await page.close();
      // Reopen the saved document without a warm module cache.
      const fresh = await instance.newPage({ ...options, storageState });
      const module = `**/assets/${part}-*.js`;
      await fresh.route(module, route => part.includes('~')
        ? route.fulfill({ status: 503, contentType: 'text/javascript', body: '' })
        : route.abort('failed'));
      await fresh.goto(origin + '/writing');
      const preview = fresh.locator('.writing-source-preview');
      await expect(preview).toContainText(bodyText);
      await expect(preview.getByRole('alert')).toContainText('未发送');
      expect(await download(fresh, preview.getByRole('button', { name: '下载 DOCX' }))).toEqual(original);
      const beforeRetry = await fresh.evaluateHandle(() => document);
      await fresh.unroute(module);
      await preview.getByRole('button', { name: '重试', exact: true }).click();
      await expect(fresh.locator('.docx-pages')).toBeEditable({ timeout: 12_000 });
      expect(await beforeRetry.evaluate(node => node === document)).toBe(true);
      expect((await savedDocuments(fresh))[0].docx).toBe(original.toString('base64'));
      await editAndReload(fresh);
      expect((await savedDocuments(fresh))[0].originalDocx).toBe(original.toString('base64'));
      expect(await fresh.pageErrors()).toEqual([]);
      await fresh.close();
    } finally { await alternate?.close(); }
  });
}

for (const part of ['formats', 'wordPrivacy', 'word-libs~*importLegacyWord']) {
  test(`WebKit recovers a binary attachment after losing ${part} without reloading or sending`, async () => {
    const browser = await webkit.launch({ channel: '' });
    try {
      const page = await browser.newPage({ locale: 'zh-CN', serviceWorkers: 'block' });
      const posts: string[] = [];
      page.on('request', req => { if (req.method() === 'POST') posts.push(req.url()); });
      await page.goto(origin + '/writing');
      await openWritingPanels(page, 'assistant');
      const panel = page.locator('#writing-assistant');
      const prompt = panel.locator('textarea[aria-autocomplete=list]');
      await prompt.click();
      await prompt.fill('未发送的草稿');
      await expect(prompt).toHaveValue('未发送的草稿');
      const current = await page.evaluateHandle(() => document);
      let hits = 0;
      await page.route(`**/assets/${part}-*.js`, route => {
        if (++hits > 1) return route.continue();
        return part === 'formats' ? route.abort('failed') : route.fulfill({ status: 503, body: '' });
      });
      await panel.locator('.writing-attach input').setInputFiles({
        name: '原件.doc', mimeType: 'application/msword', buffer: Buffer.from(legacyWord(zipSync(await essay()))),
      });
      await expect(panel.locator('.writing-attachment-chip')).toHaveText([/原件\.doc/]);
      expect(hits).toBeGreaterThan(1);
      await expect(prompt).toHaveValue('未发送的草稿');
      expect(await current.evaluate(node => node === document)).toBe(true);
      expect(posts).toEqual([]);
    } finally { await browser.close(); }
  });
}

test('a rejected package offers a separate editable text copy without replacing the original', async ({ page }) => {
  const files = await essay();
  const rels = 'word/_rels/document.xml.rels';
  files[rels] = strToU8(strFromU8(files[rels]).replace('</Relationships>',
    '<Relationship Id="rId1" Target="styles.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"/></Relationships>'));
  const original = Buffer.from(zipSync(files));
  await open(page, '恢复.docx', original);
  const preview = page.locator('.writing-source-preview');
  await expect(preview).toContainText(bodyText);
  await expect(preview.locator('strong')).toHaveText(title);
  await expect(preview).not.toContainText('**');
  expect(await download(page, preview.getByRole('button', { name: '下载 DOCX' }))).toEqual(original);
  await preview.getByRole('button', { name: '编辑正文副本' }).click();
  await editAndReload(page);
  const documents = await savedDocuments(page);
  expect(documents).toHaveLength(2);
  expect(documents.find(doc => !doc.markdown.includes('再读一遍'))?.docx).toBe(original.toString('base64'));
});

function savedDocuments(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
      const open = indexedDB.open('lingfern');
      open.onsuccess = () => resolve(open.result);
    });
    const request = db.transaction('writingDocuments').objectStore('writingDocuments').getAll();
    db.close();
    return new Promise<{ markdown: string; docx: string; originalDocx?: string }[]>(resolve => { request.onsuccess = () => resolve(request.result); });
  });
}
