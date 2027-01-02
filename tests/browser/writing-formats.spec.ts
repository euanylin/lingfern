import { longWritingFixturePdf, openWritingPanels, replaceWritingText, writingFixturePdf } from './writing-workspace';
import { readFile } from 'node:fs/promises';
import { expect, test, webkit, type Page } from '@playwright/test';
import { CommentRangeEnd, CommentRangeStart, CommentReference, Document, Footer, FootnoteReferenceRun, Header, HeadingLevel, ImageRun, Packer, PageNumber, Paragraph, Table, TableCell, TableRow, TextRun } from 'docx';
import { strFromU8, unzipSync } from 'fflate';
import { paletteIds } from '../../src/shared/palettes';

const origin = 'http://127.0.0.1:8787';

async function openFile(page: Page, name: string, buffer: Buffer) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true })
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await expect(page.getByRole('region', { name: '文件', exact: true })).toBeHidden();
}

async function pick(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: new RegExp('^' + label + ':') }).click();
  await page.getByRole('listbox', { name: label, exact: true }).locator(`[role=option][data-value="${value}"]`).click();
}

async function saveAs(page: Page, format: string) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await pick(page, '另存为', format);
}

test('continued quoted lists open for editing and export without rewriting the Markdown source', async ({ page }, info) => {
  await page.goto('/writing');
  const source = '> A. **Smith**\ncontinued on the next line\n\n> i) First\nii) Second';
  await openFile(page, 'Quotation.md', Buffer.from(source));
  const editor = page.locator('.writing-word-surface');
  await expect(editor).toContainText('continued on the next line');
  await expect(editor).toContainText('Second');
  for (const format of ['md', 'txt', 'html', 'odt', 'rtf', 'docx']) {
    await saveAs(page, format);
    const downloading = page.waitForEvent('download');
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const path = info.outputPath('quotation.' + format);
    await (await downloading).saveAs(path);
    const bytes = await readFile(path);
    if (format === 'md') expect(bytes.toString()).toBe(source);
    const entry = format === 'docx' ? 'word/document.xml' : format === 'odt' ? 'content.xml' : undefined;
    const text = entry ? strFromU8(unzipSync(bytes)[entry]) : bytes.toString();
    expect(text, format).toMatch(/Smith.*continued on the next line.*First.*Second/s);
  }
});

test('keeps every picture in an ODT over the import limit and warns after export', async ({ page }, info) => {
  await page.goto('/writing');
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    return canvas.toDataURL();
  });
  const draft = 'Before\n\n' + ('![dot](' + picture + ')\n\n').repeat(348) + 'After';
  await openFile(page, 'Pictures.md', Buffer.from(draft));
  await saveAs(page, 'odt');
  const menu = page.locator('.writing-file-menu');
  const download = page.waitForEvent('download');
  await menu.getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('pictures.odt');
  await (await download).saveAs(path);
  const files = unzipSync(await readFile(path));
  expect(Object.keys(files).filter(key => key.startsWith('Pictures/'))).toHaveLength(348);
  expect(strFromU8(files['content.xml'])).toMatch(/Before.*After/s);
  await expect(menu.getByRole('status')).toContainText('文件超出导入上限');
  await pick(page, '另存为', 'md');
  await expect(menu.getByRole('status')).toHaveCount(0);
});

test('reloading during a delayed view write reopens the last imported document', async ({ page }) => {
  await page.goto('/writing');
  await openFile(page, 'First.txt', Buffer.from('First document'));
  const selectedTitle = () => page.evaluate(async () => {
    const { readWriting } = await import('/src/data/writing.ts' as string) as typeof import('../../src/data/writing');
    const { documents, view } = await readWriting('local-guest');
    return documents.find(row => row.id === view?.selected)?.title;
  });
  await expect.poll(selectedTitle).toBe('First');
  await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    // Delay only the view write until this page unloads. Documents still commit normally.
    db.transaction = new Proxy(db.transaction, {
      apply(target, receiver, args) {
        if (args[0] === 'rw' && args[1]?.name === 'writingState') return new Promise(() => {});
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  await openFile(page, 'Second.txt', Buffer.from('Second document'));
  await expect(page.locator('.writing-filename')).toHaveValue('Second');
  expect(await selectedTitle()).toBe('First');
  await page.reload();
  await expect(page.locator('.writing-filename')).toHaveValue('Second');
  await expect.poll(selectedTitle).toBe('Second');
  await page.reload();
  await expect(page.locator('.writing-filename')).toHaveValue('Second');
});

test('WebKit import keeps the last complete character before an emoji', async () => {
  const browser = await webkit.launch({ channel: '' });
  try {
    const page = await browser.newPage({ locale: 'zh-CN' });
    const title = 'a'.repeat(159) + 'z';
    await page.goto(origin + '/writing');
    await openFile(page, title + '🪴.txt', Buffer.from('Boundary check'));
    await expect(page.locator('.writing-filename')).toHaveValue(title);
  } finally { await browser.close(); }
});

test('scrolling over a long code block scrolls the writing document', async ({ page }) => {
  await page.goto(origin + '/writing');
  const lines = Array.from({ length: 32 }, (_, index) => '  Line ' + index + ' ' + 'x'.repeat(200));
  await openFile(page, 'Scroll fixture.md', Buffer.from(['# First heading', '', '~~~', ...lines, '~~~'].join('\n')));

  const scroller = page.locator('.writing-source-preview');
  const code = scroller.locator('pre');
  const target = await page.waitForFunction(() => {
    const pane = document.querySelector('.writing-source-preview');
    const block = pane?.querySelector('pre');
    if (!pane || !block) return;
    pane.scrollTop = 120;
    const rect = block.getBoundingClientRect();
    const x = rect.x + rect.width / 2;
    const y = Math.max(rect.top, pane.getBoundingClientRect().top) + 40;
    if (pane.scrollTop === 120 && block.contains(document.elementFromPoint(x, y))) return { x, y };
  });
  const { x, y } = (await target.jsonValue())!;
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -240);
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBe(0);
  await expect(scroller).toContainText('First heading');
  expect(await code.evaluate(element => element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth)).toBe(true);
});

test('the fern returns to Today after saving the latest Word edit', async ({ page }) => {
  await page.goto(origin + '/today');
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await openFile(page, 'Return.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Hello 你好')] }] })));
  const text = page.locator('.docx-page').getByText('Hello 你好', { exact: true });
  await text.click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' again');
  await page.locator('.writing-home').click();
  await expect(page.getByRole('heading', { name: '今日' })).toBeVisible();
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await expect(page.locator('.writing-word-surface')).toContainText('Hello 你好 again');
});

test('Writing waits for the saved Word document before revealing the workspace', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Delayed.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Saved first frame')] }] })));
    await expect(page.locator('.docx-pages')).toContainText('Saved first frame');
    await page.goto(origin + '/today');
    test.skip(!await page.evaluate(() => CSS.supports('selector(:active-view-transition-type(writing-entry))')), 'Typed view transitions are unavailable');
    const nativeWord = '**/assets/NativeWord-*.js';
    let allowWord!: () => void;
    const delayed = new Promise<void>(resolve => { allowWord = resolve; });
    await page.route(nativeWord, async route => {
      await delayed;
      await route.continue();
    });
    const nav = page.locator('#root>.mobile-nav');
    const layer = nav.locator('.nav-highlight');
    await layer.evaluate(el => {
      const observer = new MutationObserver(() => {
        el.getAnimations()[0].pause();
        observer.disconnect();
      });
      observer.observe(el.parentElement!, { attributes: true, attributeFilter: ['data-sliding'] });
    });
    try {
      // The editor request must start before the bar disappears, even on a cold load.
      await Promise.all([page.waitForRequest(nativeWord), nav.locator('a[href="/writing"]').tap()]);
      await expect(page).toHaveURL(origin + '/today');
      await expect(nav).toBeVisible();
      await layer.evaluate(el => el.getAnimations()[0].play());
      await expect(page.locator('html:active-view-transition-type(writing-entry)')).toHaveCount(1);
      await expect(page.locator('.writing-paper-loading')).toBeAttached();
      await expect(page.locator('.docx-pages')).toHaveCount(0);
    } finally {
      allowWord();
    }
    await expect(page.locator('.docx-pages')).toContainText('Saved first frame', { timeout: 12_000 });
    await expect(page.locator('html:active-view-transition-type(writing-entry)')).toHaveCount(0);
    await expect(page.locator('#root>header,#root>.mobile-nav')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('Writing navigation works with callback-only view transitions', async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (property: string, value?: string) => value === undefined
      ? property !== 'selector(:active-view-transition-type(writing-entry))' && supports(property)
      : supports(property, value);
    document.startViewTransition = update => {
      if (typeof update !== 'function') throw new TypeError('Expected a view transition callback');
      throw new Error('Writing should use direct navigation');
    };
  });
  await page.goto(origin + '/today');
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await expect(page.getByRole('heading', { name: '写作', exact: true })).toBeAttached();
  await expect(page.locator('.writing-empty-create')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
});

test('Word navigation keeps the page stable and header options scroll without moving the document', async ({ page }) => {
  await page.setViewportSize({ width: 1470, height: 630 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await openFile(page, 'Navigation.docx', await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph('Running head')] }) },
    children: [new Paragraph({ text: 'Section one', heading: HeadingLevel.HEADING_1 }),
      new Paragraph({ children: [new TextRun({ text: '正文 Text', font: 'MissingFontForWritingTest' })] }),
      ...Array.from({ length: 65 }, (_, i) => new Paragraph('Long text ' + i))],
  }] })));
  await expect(page.locator('.writing-word-font')).toBeEnabled();
  await page.locator('#writing-assistant').getByRole('button', { name: '关闭', exact: true }).click();
  const agent = page.locator('.writing-editor-toolbar .writing-agent-trigger');
  await expect(agent).toBeFocused();
  await expect(page.locator('.writing-word-commands .writing-agent-trigger')).toHaveCount(0);
  const header = page.locator('.writing-editor-toolbar');
  const [headerBox, agentBox] = await Promise.all([header.boundingBox(), agent.boundingBox()]);
  expect(headerBox!.x + headerBox!.width - agentBox!.x - agentBox!.width).toBeLessThan(16);
  // The closing sidebar animates the toolbar's screen coordinates.
  for (const icon of [header.locator('.writing-file-trigger svg'), agent.locator('svg')]) {
    await expect(icon).toHaveCSS('width', '18px');
    await expect(icon).toHaveCSS('height', '18px');
  }
  await agent.click();
  await expect(page.locator('#writing-assistant')).toBeVisible();
  const notice = page.locator('.docx-font-notice');
  await expect(notice).toContainText('MissingFontForWritingTest');
  expect((await notice.boundingBox())!.height).toBeLessThanOrEqual(36);
  const surface = page.locator('.writing-word-surface');
  const sheet = surface.locator('.docx-page').first();
  const nav = page.locator('.writing-navigation-trigger');
  const pane = page.locator('.docx-nav__panel-shell');
  await expect(page.locator('.docx-nav__toggle')).toHaveCount(0);
  const before = await sheet.boundingBox();
  for (let i = 0; i < 2; i++) {
    await nav.click();
    await expect(pane.getByText('Section one', { exact: true })).toBeVisible();
    expect((await pane.boundingBox())!.width).toBeLessThanOrEqual(290);
    await expect(pane.getByRole('tab', { selected: true })).toHaveCSS('border-radius', '0px');
    const filter = pane.locator('.docx-nav__search-input:visible');
    await expect(filter).toHaveAttribute('autocomplete', 'off');
    expect((await filter.boundingBox())!.height).toBeLessThanOrEqual(32);
    const searchBox = pane.locator('.docx-nav__searchbox:visible');
    expect((await searchBox.boundingBox())!.height).toBeLessThanOrEqual(36);
    const border = await searchBox.evaluate(el => getComputedStyle(el).borderColor);
    const surface = await searchBox.evaluate(el => getComputedStyle(el).backgroundColor);
    await filter.click();
    await expect(filter).toHaveCSS('box-shadow', 'none');
    await expect(filter).toHaveCSS('outline-style', 'none');
    await expect(filter).toHaveCSS('border-width', '0px');
    await expect(filter).toHaveCSS('border-radius', '0px');
    await expect(searchBox).toHaveCSS('border-color', border);
    await expect(searchBox).toHaveCSS('box-shadow', 'none');
    await expect(searchBox).toHaveCSS('border-width', '1px');
    await expect(searchBox).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(filter).toBeFocused();
    await expect(searchBox).toHaveCSS('outline-style', 'none');
    await expect(searchBox).toHaveCSS('border-color', border);
    await expect(searchBox).not.toHaveCSS('background-color', surface);
    await expect(searchBox).toHaveCSS('box-shadow', 'none');
    await pane.getByRole('tab', { name: '书签' }).click();
    await pane.getByRole('tab', { name: '标题' }).click();
    expect(await sheet.boundingBox()).toEqual(before);
    await expect(pane.locator('.docx-nav__close svg')).toBeVisible();
    if (i === 0) await pane.locator('.docx-nav__close').click();
    else await page.keyboard.press('Escape');
    await expect(pane).toBeHidden();
    expect(await sheet.boundingBox()).toEqual(before);
  }
  await sheet.dblclick({ position: { x: 135, y: 35 } });
  await page.locator('.docx-hf-chrome__options button').first().click();
  const options = page.locator('.docx-hf-chrome__options-menu');
  await expect(options).toBeInViewport({ ratio: 1 });
  const top = await surface.evaluate(node => node.scrollTop);
  await options.hover({ position: { x: 50, y: 35 } });
  await page.mouse.wheel(0, 700);
  await expect.poll(() => options.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await page.mouse.wheel(0, 700);
  await expect(options.locator('button').last()).toBeInViewport();
  expect(await surface.evaluate(node => node.scrollTop)).toBe(top);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('touching a Word outline heading reveals it without focusing the document', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 820 } });
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Word outline.docx', await Packer.toBuffer(new Document({ sections: [{ children: [
      new Paragraph({ text: 'Opening heading', heading: HeadingLevel.HEADING_1 }),
      ...Array.from({ length: 75 }, () => new Paragraph('Outline fixture paragraph')),
      new Paragraph({ text: 'Deep Word heading', heading: HeadingLevel.HEADING_2 }),
    ] }] })));
    const trigger = page.locator('.writing-navigation-trigger');
    await trigger.tap();
    const panel = page.locator('.docx-nav__panel-shell');
    await panel.getByRole('button', { name: 'Deep Word heading' }).tap();
    await expect(panel).toBeHidden();
    await expect(page.locator('.docx-page').getByText('Deep Word heading', { exact: true })).toBeInViewport();
    await expect(page.locator('.docx-pages')).not.toBeFocused();
    await expect(trigger).toBeFocused();
  } finally { await page.close(); }
});

test('tree SVG stays native through Word and PDF export', async ({ page, browserName }, info) => {
  test.setTimeout(60000);
  await page.goto(origin + '/library/trees');
  await page.locator('.tree-style-trigger').click();
  for (const name of ['移位箭头', '节点着色', '多词短语三角形']) await page.getByRole('checkbox', { name }).check();
  await page.locator('#tree-source').fill('[S [NP_i Kim] [VP [V^0 saw] [NP 这本 书 ->1]]]');
  await page.locator('#tree-source').press('Enter');
  await expect(page.locator('.tree-board .tree-triangle')).toHaveCount(1);
  await expect(page.locator('.tree-board .tree-movement-line')).toHaveCount(1);
  await page.getByRole('button', { name:'导出', exact:true }).click();
  const dialog = page.locator('.backup-export-dialog');
  await dialog.locator('.tree-format-suffix').click();
  await dialog.getByRole('option', { name:'SVG', exact:true }).click();
  const [svg] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name:'保存', exact:true }).click()]);
  await svg.saveAs(info.outputPath('tree.svg'));
  const buffer = await readFile(info.outputPath('tree.svg'));
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await page.keyboard.type('Native SVG');
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name:'插入', exact:true }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name:'图片', exact:true }).click();
  const picker = await choosing;
  expect(await picker.element().getAttribute('accept')).toContain('image/svg+xml');
  await picker.setFiles({ name:'tree.svg', mimeType:'image/svg+xml', buffer });
  await expect(page.locator('.docx-menubar__menu')).toBeHidden();
  const image = editor.locator('img');
  await expect(image).toHaveCount(1);
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.screenshot({path:info.outputPath('word.png')});
  await saveAs(page,'docx');
  const downloading = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name:'保存', exact:true }).click();
  const path = info.outputPath('native.docx');
  await (await downloading).saveAs(path);
  const word = unzipSync(await readFile(path));
  const media = Object.keys(word).filter(key => key.startsWith('word/media/'));
  expect(media).toHaveLength(1);
  expect(media[0]).toMatch(/\.svg$/);
  expect(Buffer.from(word[media[0]]).equals(buffer)).toBe(true);
  expect(strFromU8(word['[Content_Types].xml'])).toContain('image/svg+xml');
  expect(strFromU8(word['word/document.xml'])).toContain('asvg:svgBlip');
  await page.reload();
  await expect(image).toHaveCount(1);
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
  await page.evaluate(() => { window.print = () => {}; });
  await saveAs(page,'pdf');
  await page.getByRole('button', { name:'打印 / 保存 PDF', exact:true }).click();
  const printed = page.locator('.writing-print-sheet img');
  await expect(printed).toHaveAttribute('src','data:image/svg+xml;base64,' + buffer.toString('base64'));
  await expect.poll(() => printed.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
  if (browserName === 'chromium') await page.pdf({ path:info.outputPath('native.pdf') });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});

function orangeBitmap() {
  const bmp = Buffer.alloc(54 + 96 * 80 * 3);
  bmp.write('BM');
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeUInt32LE(96, 18);
  bmp.writeUInt32LE(80, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.fill(Buffer.from([30, 80, 210]),54);
  return bmp;
}

test('Word SVG and BMP pictures survive HTML, RTF and ODT export', async ({ page }, info) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  await page.keyboard.type('Caption');
  await editor.evaluate((node, base64) => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"><rect width="60" height="30" fill="blue"/></svg>';
    const data = new DataTransfer();
    data.items.add(new File([svg], 'figure.svg', { type: 'image/svg+xml' }));
    data.items.add(new File([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], 'orange.bmp', { type: 'image/bmp' }));
    node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
  }, orangeBitmap().toString('base64'));
  await expect(editor.locator('img')).toHaveCount(2);
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  for (const format of ['html', 'rtf', 'odt']) {
    await saveAs(page, format);
    const download = page.waitForEvent('download');
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const path = info.outputPath('pictures.' + format);
    await (await download).saveAs(path);
    await expect(page.getByRole('region', { name: '另存为' })).toBeHidden();
    const bytes = await readFile(path);
    const images = format === 'odt' ? Object.entries(unzipSync(bytes)).filter(([name]) => name.startsWith('Pictures/')).map(([, data]) => Buffer.from(data))
      : format === 'rtf' ? [...bytes.toString().matchAll(/\\pngblip[^\n]*\n([0-9a-f]+)/g)].map(match => Buffer.from(match[1], 'hex'))
        : [...bytes.toString().matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)].map(match => Buffer.from(match[1], 'base64'));
    const pixels = await page.evaluate(async data => Promise.all(data.map(async encoded => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + encoded;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d')!;
      context.drawImage(image, 0, 0);
      return [image.naturalWidth, ...context.getImageData(2, 2, 1, 1).data];
    })), images.map(image => image.toString('base64')));
    expect.soft(pixels, format).toEqual([[60, 0, 0, 255, 255], [96, 210, 80, 30, 255]]);
  }
});

test('Word export rejects linked SVG and oversized BMP without widening HTML import or text projection', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/linked-picture.png', route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/writing');
  const bitmap = orangeBitmap();
  bitmap.writeUInt32LE(100_000, 18);
  const file = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children: [
    new TextRun('Caption'), new ImageRun({ type: 'bmp', data: bitmap, transformation: { width: 96, height: 80 } }),
  ] })] }] }));
  const result = await page.evaluate(async encoded => {
    const { officePackage, wordHtml } = await import('/src/app/writing/officeImport.ts' as string) as typeof import('../../src/app/writing/officeImport');
    const { cleanWritingHtml } = await import('/src/app/writing/markdown.ts' as string) as typeof import('../../src/app/writing/markdown');
    const files = officePackage(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    const rejected = () => wordHtml(files, { exporting: true }).then(() => false, error => error.message === 'WRITING_FORMAT');
    const bmp = await rejected();
    const types = '[Content_Types].xml';
    files[types] = new TextEncoder().encode(new TextDecoder().decode(files[types]).replace('image/bmp', 'image/svg+xml'));
    files[Object.keys(files).find(key => key.endsWith('.bmp'))!] = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"><image href="' + location.origin + '/linked-picture.png"/></svg>');
    const svg = await rejected();
    const projection = await wordHtml(files, { projection: true });
    const html = cleanWritingHtml('<img src="data:image/svg+xml;base64,AAAA"><img src="data:image/bmp;base64,AAAA">');
    return { bmp, svg, projection, html };
  }, file.toString('base64'));
  expect(result.bmp && result.svg).toBe(true);
  expect(result.projection).toContain('Caption');
  expect(result.projection).not.toContain('data:image');
  expect(result.html).not.toContain('src=');
  expect(requests).toEqual([]);
});

test('WebP and BMP remain original files through insert, paste, reopen and print', async ({ page, browserName }, info) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.docx-pages');
  await editor.click();
  // A 120 × 80 WebP. Canvas encoders can silently fall back to PNG.
  const webp = Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAvd8ATAAdQvAY1rP9hABLC//1SRP9TVwA=', 'base64');
  const bmp = orangeBitmap();
  await page.getByRole('menuitem', { name:'插入', exact:true }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name:'图片', exact:true }).click();
  await (await choosing).setFiles({ name:'green.webp', mimeType:'image/webp', buffer:webp });
  await expect(editor.locator('img')).toHaveCount(1);
  await editor.evaluate((node, base64) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], 'orange.bmp', {type:'image/bmp'}));
    node.dispatchEvent(new ClipboardEvent('paste', { bubbles:true, cancelable:true, clipboardData:transfer }));
  }, bmp.toString('base64'));
  await expect(editor.locator('img')).toHaveCount(2);
  await saveAs(page,'docx');
  const downloading = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name:'保存', exact:true }).click();
  const path = info.outputPath('pictures.docx');
  await (await downloading).saveAs(path);
  const files = unzipSync(await readFile(path));
  for (const [suffix, bytes] of [['.webp', webp], ['.bmp', bmp]] as const) {
    const name = Object.keys(files).find(key => key.endsWith(suffix))!;
    expect(Buffer.from(files[name]).equals(bytes)).toBe(true);
  }
  await page.reload();
  await expect(editor.locator('img')).toHaveCount(2);
  await page.evaluate(() => { window.print = () => {}; });
  await saveAs(page,'pdf');
  await page.getByRole('button', { name:'打印 / 保存 PDF', exact:true }).click();
  await expect.poll(() => page.locator('.writing-print-sheet img').evaluateAll(items =>
    items.map(item => (item as HTMLImageElement).naturalWidth).sort())).toEqual([120,96]);
  if (browserName === 'chromium') await page.pdf({path:info.outputPath('pictures.pdf')});
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});

test('embeds an inserted image in Office downloads and loads it again on import', async ({ page, browserName }, info) => {
  test.setTimeout(75_000);
  await page.goto(origin + '/writing');
  await openFile(page, 'Format fixture.md', Buffer.from('# Picture fixture\n\nWord-compatible body'));
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toContainText('Picture fixture');
  await page.locator('.docx-page').first().click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.getByRole('menuitem', { name: '插入', exact: true }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: '图片', exact: true }).click();
  await (await choosing).setFiles('public/icon-192.png');
  await expect.poll(() => editor.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText('已保存到本机', { exact: true })).toBeVisible();

  const files = new Map<string, Buffer>();
  for (const format of ['docx', 'odt', 'rtf', 'html']) {
    await saveAs(page, format);
    const downloading = page.waitForEvent('download');
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const download = await downloading;
    const path = info.outputPath('picture.' + format);
    await download.saveAs(path);
    await expect(page.getByRole('region', { name: '另存为' })).toBeHidden();
    files.set(format, await readFile(path));
  }

  const word = unzipSync(files.get('docx')!);
  expect(Object.keys(word).some(name => name.startsWith('word/media/'))).toBe(true);
  expect(strFromU8(word['word/document.xml'])).toMatch(/<w:drawing[ >]/);
  const odt = unzipSync(files.get('odt')!);
  expect(strFromU8(odt.mimetype)).toBe('application/vnd.oasis.opendocument.text');
  expect(strFromU8(odt['META-INF/manifest.xml'])).toContain('Pictures/image-1.png');
  expect(strFromU8(odt['content.xml'])).toContain('xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"');
  expect(odt['Pictures/image-1.png'].length).toBeGreaterThan(8);
  expect(files.get('rtf')!.toString()).toContain('\\pict\\pngblip');
  expect(files.get('html')!.toString()).toContain('data:image/png;base64,');

  for (const [format, file] of files) {
    await openFile(page, 'Again.' + format, file);
    if (format === 'docx') {
      await expect(page.locator('.writing-word-surface')).toContainText('Word-compatible body');
      await expect(page.locator('.writing-file-status')).toContainText('图片仍随 DOCX 保存');
      continue;
    }
    await expect(editor).toContainText('Word-compatible body');
    await expect.poll(() => editor.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.evaluate(() => {
    window.print = () => {
      const image = document.querySelector<HTMLImageElement>('.writing-print-sheet img');
      document.body.dataset.printImageWidth = String(image?.naturalWidth);
    };
  });
  await saveAs(page, 'pdf');
  await page.getByRole('button', { name: '打印 / 保存 PDF', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-print-image-width', /^[1-9]\d*$/);
  if (browserName === 'chromium') await page.pdf({ path: info.outputPath('picture.pdf') });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.writing-print-sheet')).toHaveCount(0);
});

test('imports the text layer of an actual PDF without splitting mixed-font words', async ({ page, browserName }) => {
  const text = 'Mixed-font PDF text cooperates.';
  let bytes: Buffer = writingFixturePdf(text);
  if (browserName === 'chromium') {
    await page.setContent('<p>Mixed-font PDF text co<strong>operates</strong>.</p>');
    bytes = await page.pdf();
  }
  await page.goto(origin + '/writing');
  await openFile(page, 'PDF fixture.pdf', bytes);
  await expect(page.locator('#root .docx-pages')).toHaveText(text);
});

test('PDF import above 24 MB preserves over two million characters past page 250', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Printing a multipage fixture requires Chromium');
  const filler = ' Reading.'.repeat(900);
  const bytes = await longWritingFixturePdf(page, filler);
  expect(bytes.length).toBeGreaterThan(24_000_000);
  await page.goto(origin + '/writing');
  await openFile(page, 'Long.pdf', bytes);
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toContainText('Page 1.', { timeout: 15_000 });
  // The paginated editor only mounts the pages near the viewport.
  await page.locator('#root .writing-word-surface').evaluate(el => el.scrollTop = el.scrollHeight);
  await expect(editor).toContainText('PDF attachment text on page 251.');
  await saveAs(page, 'txt');
  const downloading = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const download = await downloading;
  const text = await readFile(await download.path(), 'utf8');
  const expected = [...Array.from({ length: 250 }, (_, i) => 'Page ' + (i + 1) + '.' + filler), 'PDF attachment text on page 251.'];
  expect(text.length).toBeGreaterThan(2_000_000);
  expect(text.trim().replace(/\s+/g, ' ') === expected.join(' ')).toBe(true);
});

test('PDF import can load the built worker module when dedicated workers are blocked', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (String(url).includes('/assets/pdf.worker-')) {
          document.documentElement.dataset.pdfWorkerBlocked = 'true';
          throw new DOMException('Worker blocked by test', 'SecurityError');
        }
        super(url, options);
      }
    };
  });
  await page.goto(origin + '/writing');
  const text = 'Readable without a dedicated worker';
  await openFile(page, 'Fallback.pdf', writingFixturePdf(text));
  await expect(page.locator('html')).toHaveAttribute('data-pdf-worker-blocked', 'true');
  await expect(page.locator('#root .docx-pages')).toHaveText(text);
});

test('exports genuine Word 97–2003 DOC with text and images without a converter service', async ({ page }, info) => {
  await page.route('**/api/writing/local-doc', route => route.abort());
  await page.goto(origin + '/writing');
  await openFile(page, 'Legacy fixture.md', Buffer.from('# Word fixture\n\nLegacy export keeps its picture.'));
  await page.locator('.docx-page').first().click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.getByRole('menuitem', { name: '插入', exact: true }).click();
  const selecting = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: '图片', exact: true }).click();
  await (await selecting).setFiles('public/icon-192.png');
  await expect(page.locator('.docx-page img')).toBeVisible();
  await saveAs(page, 'doc');
  const downloading = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('Legacy fixture.doc');
  const path = info.outputPath('test.doc');
  await download.saveAs(path);
  const bytes = await readFile(path);
  expect(bytes.subarray(0, 8).toString('hex')).toBe('d0cf11e0a1b11ae1');
  const { readDocContent } = await import('doc-codec/read');
  const result = readDocContent(new Uint8Array(bytes));
  if (result.kind !== 'wordprocessing') throw new Error('DOC has no Word content');
  const blocks = result.sections[0].blocks;
  expect(JSON.stringify(blocks)).toContain('Legacy export keeps its picture.');
  expect(blocks.some(block => block.kind === 'image')).toBe(true);
  const { readCompoundFile } = await import('archive-codec');
  const data = readCompoundFile(new Uint8Array(bytes)).find(entry => entry.path === 'Data')!.bytes;
  const header = new DataView(data.buffer, data.byteOffset);
  expect(header.getUint32(0, true)).toBe(data.length);
  expect(header.getUint16(4, true)).toBe(68);
  expect(header.getUint16(108, true)).toBe(0xf007); // OfficeArtFBSE is required by external readers.
});


test('legacy Word export preserves formatted text and table cells from an imported package', async ({ page }, info) => {
  const images = await Promise.all(['public/icon-192.png', 'public/icon-512.png'].map(file => readFile(file)));
  const original = await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph('Legacy header')] }) },
    children: [
      new Paragraph({ children: [new TextRun({ text: '中文 Legacy', bold: true, font: 'Georgia', size: 27 })] }),
      new Table({ rows: [new TableRow({ children: ['一', '二'].map(text =>
        new TableCell({ children: [new Paragraph(text)] })) })] }),
      ...images.map(data => new Paragraph({ children: [
        new ImageRun({ data, type: 'png', transformation: { width: 64, height: 64 } }),
      ] })),
    ],
  }] }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Typography.docx', original);
  await expect(page.locator('.writing-word-font')).toBeEnabled();
  await saveAs(page, 'doc');
  await expect(page.locator('.writing-file-menu')).toContainText('适用于旧版 Word。图表和修订记录可能丢失，排版可能变化。');
  const downloading = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('typography.doc');
  await (await downloading).saveAs(path);
  const { readDocContent } = await import('doc-codec/read');
  const result = readDocContent(new Uint8Array(await readFile(path)));
  if (result.kind !== 'wordprocessing') throw new Error('DOC has no Word content');
  const blocks = result.sections[0].blocks;
  expect(blocks[0]).toMatchObject({ kind: 'paragraph', runs: [
    { text: '中文 Legacy', fontFamily: 'Georgia', bold: true, sizePt: 13.5 },
  ] });
  const table = blocks.find(block => block.kind === 'table');
  expect(JSON.stringify(table)).toContain('一');
  expect(JSON.stringify(table)).toContain('二');
  expect(JSON.stringify(result.headerFooterStories)).toContain('Legacy header');
  const embedded = blocks.filter(block => block.kind === 'image');
  expect(embedded).toHaveLength(2);
  for (const [index, image] of embedded.entries()) expect(image.base64 === images[index].toString('base64')).toBe(true);
});

// The offline cache can otherwise satisfy the engine request after reload, bypassing page.route.
const withoutWorker = test.extend({ serviceWorkers: 'block' });
withoutWorker('keeps Word package parts when the layout engine is unavailable', async ({ page }, info) => {
  await page.route('**/NativeWord-*.js', route => route.abort());
  const original = await Packer.toBuffer(new Document({
    comments: { children: [{ id: 0, author: 'Fixture editor', children: [new Paragraph('Review comment retained')] }] },
    footnotes: { 1: { children: [new Paragraph('Footnote text retained')] } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { left: 1800 } } },
      headers: { default: new Header({ children: [new Paragraph('Running head')] }) },
      footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun({ children: [PageNumber.CURRENT] })] })] }) },
      children: [
        new Paragraph({ spacing: { after: 160, line: 360 }, children: [new TextRun({ text: 'Editable source', font: 'Cambria', color: '2A5678', size: 32, characterSpacing: 15 })] }),
        new Paragraph({ children: [new CommentRangeStart(0), new TextRun('Reviewed text'), new CommentRangeEnd(0), new CommentReference(0), new FootnoteReferenceRun(1)] }),
        new Table({ rows: [new TableRow({ children: [new TableCell({ columnSpan: 2, children: [new Paragraph('Merged cell')] })] })] }),
      ],
    }],
  }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Styled fixture.docx', original);
  await expect(page.locator('.writing-source-preview [role=alert]')).toBeVisible();
  await saveAs(page, 'docx');
  async function download(filename: string) {
    const pending = page.waitForEvent('download', { timeout: 7000 });
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const path = info.outputPath(filename);
    await (await pending).saveAs(path);
    await expect(page.getByRole('region', { name: '另存为' })).toBeHidden();
    return readFile(path);
  }
  expect(await download('unchanged.docx')).toEqual(original);

  const preview = page.locator('.writing-source-preview');
  await expect(preview).toContainText('Editable source');
  await expect(preview).toContainText('Merged cell');
  await expect(preview.locator('[contenteditable=true]')).toHaveCount(0);
  await page.unroute('**/NativeWord-*.js');
  await page.reload();
  await expect(page.locator('.docx-pages')).toContainText('Editable source');
  await expect(page.locator('.docx-pages')).toContainText('Merged cell');
});

test('toolbar focus stays inside the control and Word menu rows use the site radius', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1512, height: 780 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Focus.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Focus')] }] })));
  await expect(page.locator('.writing-word-font')).toBeEnabled();
  const home = page.locator('.writing-home');
  await home.hover();
  await expect(home).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Tab');
  await home.focus();
  await expect(home).toHaveCSS('outline-style', 'solid');
  await expect(home).toHaveCSS('text-decoration-line', 'none');
  const docs = page.locator('.writing-documents-trigger');
  // WebKit can skip buttons in the system Tab order.
  await docs.focus();
  await expect(docs).toHaveCSS('outline-style', 'solid');
  await expect(docs).toHaveCSS('outline-offset', '-2px');
  const bounds = await docs.boundingBox();
  await docs.hover();
  await expect(docs).toHaveCSS('transform', 'none');
  expect(await docs.boundingBox()).toEqual(bounds);

  await page.locator('.docx-toolbar__mode button').first().click();
  const menu = page.locator('.docx-toolbar__mode-menu');
  await expect(menu).toBeVisible();
  const radius = await menu.evaluate(el => getComputedStyle(el).getPropertyValue('--corner-radius').trim());
  for (const selector of ['.docx-toolbar__style-trigger', '.docx-toolbar__picker', '.docx-toolbar__mode-menu',
    '.docx-toolbar__mode-item', '.writing-word-strip > .writing-icon-button']) {
    await expect(page.locator(selector).first()).toHaveCSS('border-radius', radius);
  }
  await menu.locator('button:disabled').hover();
  await expect(menu.locator('button:disabled')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('Word formatting uses one hover and keyboard focus surface per parameter', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1512, height: 780 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Formatting focus.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Formatting focus')] }] })));
  const toolbar = page.locator('.writing-word-tools');
  const accent = await toolbar.evaluate(node => {
    node.style.color = 'var(--writing-accent)';
    const color = getComputedStyle(node).color;
    node.style.removeProperty('color');
    return color;
  });
  for (const label of ['对齐', '行距规则', '纸张', '页边距']) {
    const trigger = toolbar.getByRole('button', { name: new RegExp('^' + label + ':') });
    const prefix = trigger.locator('.setting-field-label');
    await prefix.hover();
    await expect(prefix).toHaveCSS('color', accent);
    await expect(trigger.locator('bdi')).toHaveCSS('color', accent);
    await prefix.click();
    await expect(toolbar.getByRole('listbox', { name: label, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS('outline-style', 'solid');
  }
  const fields = toolbar.getByRole('combobox');
  await expect(fields).toHaveCount(6);
  for (const field of await fields.all()) {
    const surface = field.locator('..');
    const icon = surface.locator(':scope > svg');
    const arrow = surface.getByRole('button');
    await field.scrollIntoViewIfNeeded();
    if (await icon.count()) {
      const box = (await icon.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect(icon).toHaveCSS('color', accent);
    } else await field.hover();
    await expect(field).toHaveCSS('color', accent);
    await expect(arrow).toHaveCSS('color', accent);
    await arrow.hover();
    await expect(field).toHaveCSS('color', accent);
    await field.focus();
    await expect(surface).toHaveCSS('outline-style', 'solid');
    await expect(field).toHaveCSS('outline-style', 'none');
    await expect(field).toHaveCSS('box-shadow', 'none');
  }
  await page.emulateMedia({ forcedColors: 'active' });
  const focused = toolbar.locator('input:focus');
  await expect(focused.locator('..')).toHaveCSS('outline-style', 'solid');
  await expect(focused).toHaveCSS('outline-style', 'none');
});

test('the Word style trigger and anchored menu stay compact at desktop and phone widths', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Styles.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Style sample')] }] })));
  const trigger = page.locator('.docx-toolbar__style-trigger');
  const menu = page.locator('.docx-toolbar__style-content');
  for (const width of [1512, 390]) {
    await page.setViewportSize({ width, height: 820 });
    await expect(trigger).toBeEnabled();
    expect((await trigger.boundingBox())!.width).toBeLessThanOrEqual(112);
    await trigger.click();
    await expect(menu).toHaveAttribute('data-writing-toolbar-menu', '');
    const popup = (await menu.boundingBox())!;
    const anchor = (await trigger.boundingBox())!;
    expect(popup.width).toBeLessThanOrEqual(192);
    expect(popup.x).toBeCloseTo(Math.max(8, anchor.x), 0);
    expect(popup.x + popup.width).toBeLessThanOrEqual(width - 8);
    const style = width === 1512 ? '标题 2' : '正文';
    await menu.getByRole('option', { name: style, exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveText(style);
  }
});

test('Word formatting commands have one toolbar entry and advanced paragraph options stay available', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Formatting.docx', await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph('Paragraph spacing sample')] }],
  })));
  const advanced = page.locator('.writing-word-tools');
  const commands = page.locator('.writing-word-commands');
  await expect(advanced.getByRole('button', { name: /^对齐:/ })).toHaveCount(1);
  await expect(advanced.getByRole('button', { name: /^行距规则:/ })).toHaveCount(1);
  await expect(advanced.getByRole('combobox', { name: '行距（倍）' })).toBeEnabled();
  await expect(commands.locator('[data-slot="alignment"], [data-slot="list.lineSpacing"]')).toHaveCount(0);
  await expect(commands.locator('[data-slot="list.outdent"], [data-slot="list.indent"]')).toHaveCount(2);
  const slots = ['text.bold', 'text.italic', 'text.underline', 'text.strike', 'format.painter', 'format.clear'];
  for (const slot of slots) await expect(commands.locator(`[data-slot="${slot}"]`)).toHaveCount(1);

  await page.getByRole('menuitem', { name: '格式', exact: true }).click();
  const menu = page.locator('.docx-menubar__menu');
  await expect(menu.locator(slots.map(slot => `[data-slot="${slot}"]`).join(', '))).toHaveCount(0);
  await expect(menu.getByRole('menuitem', { name: '页面设置', exact: true })).toBeVisible();
  await menu.getByRole('menuitem', { name: '行距选项…', exact: true }).click();
  const paragraph = page.getByRole('dialog', { name: '段落', exact: true });
  await expect(paragraph).toBeVisible();
  await expect(paragraph.locator('[data-docx-field="spaceBefore"] input')).toBeEnabled();
  await expect(paragraph.locator('[data-docx-field="spaceAfter"] input')).toBeEnabled();
});

test('Word chrome follows every palette and open layout pickers stay unframed', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Colours.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Colours')] }] })));
  await expect(page.locator('.docx-page')).toBeVisible();
  const upper = page.locator('.writing-word-strip > button').first();
  const lower = page.locator('.docx-toolbar__button').first();
  const ink = await page.locator('.writing-main').evaluate(el => getComputedStyle(el).color);
  await expect(upper).toHaveCSS('color', ink);
  await expect(lower).toHaveCSS('color', ink);
  const mismatches = await page.evaluate(palettes => {
    const root = document.documentElement;
    const errors: string[] = [];
    const bar = document.querySelector('.writing-word-commands')!;
    for (const palette of palettes) for (const mode of ['light', 'dark']) {
      root.dataset.palette = palette;
      root.dataset.theme = mode;
      const site = getComputedStyle(root), word = getComputedStyle(bar);
      for (const [token, source] of [['--doc-primary', '--accent'], ['--doc-focus-ring', '--focus'],
        ['--doc-text', '--ink'], ['--doc-text-muted', '--muted'], ['--doc-bg', '--raised'], ['--doc-border', '--line']]) {
        if (word.getPropertyValue(token).trim() !== site.getPropertyValue(source).trim()) errors.push([palette, mode, token].join('/'));
      }
    }
    return errors;
  }, paletteIds);
  expect(mismatches).toEqual([]);
  for (const picker of [page.locator('.writing-word-strip .setting-trigger').last(), page.locator('.writing-zoom .setting-trigger')]) {
    await picker.click();
    await expect(picker).toHaveAttribute('aria-expanded', 'true');
    await expect(picker).toHaveCSS('box-shadow', 'none');
    await expect(picker).toHaveCSS('outline-style', 'none');
    await expect(picker).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('Escape');
  }
});

test('the format toolbar scrolls without side buttons when space is limited', async ({ page }) => {
  await page.setViewportSize({ width: 1790, height: 800 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await openFile(page, 'Toolbar.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Toolbar')] }] })));
  await expect(page.locator('.writing-word-font')).toBeEnabled();
  const arrows = page.locator('.writing-word-tools > button');
  const strip = page.locator('.writing-word-strip');
  await expect(arrows).toHaveCount(0);
  await expect(page.locator('.writing-word-tools')).toHaveCSS('padding-inline-start', '10px');
  await strip.hover();
  await page.mouse.wheel(280, 0);
  await expect.poll(() => strip.evaluate(row => row.scrollLeft)).toBeGreaterThan(0);
  await page.locator('#writing-assistant').getByRole('button', { name: '关闭', exact: true }).click();
  await expect(arrows).toHaveCount(0);
  expect(await strip.evaluate(row => row.clientWidth === row.scrollWidth && row.scrollLeft === 0)).toBe(true);
  await page.locator('.writing-editor-toolbar .writing-agent-trigger').click();
  await expect(arrows).toHaveCount(0);
  await page.setViewportSize({ width: 2300, height: 800 });
  await expect(arrows).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(arrows).toHaveCount(0);
});

test('Word commands scroll in one row and their menus open above the scrollport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Scrollable toolbar.docx', await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph('Scrollable toolbar sample')] }],
  })));
  await expect(page.locator('.writing-word-font')).toBeEnabled();
  const row = page.locator('.writing-word-command-row');
  const strip = row.locator('.writing-word-command-strip');
  const arrows = row.locator(':scope > button');
  const mode = row.locator('.docx-toolbar__mode button').first();
  await expect(arrows).toHaveCount(0);
  await expect(row.locator('.docx-toolbar__more, .docx-toolbar__more-panel, .writing-agent-trigger')).toHaveCount(0);
  await expect(mode).not.toBeInViewport();
  await strip.hover();
  await page.mouse.wheel(280, 0);
  await expect.poll(() => strip.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  await strip.evaluate(node => node.scrollLeft = node.scrollWidth);
  await expect(mode).toBeInViewport();
  await mode.click();
  const menu = row.locator('.docx-toolbar__mode-menu');
  await expect(menu).toBeVisible();
  const item = menu.getByRole('menuitemradio').first();
  expect(await item.evaluate(node => {
    const rect = node.getBoundingClientRect();
    return node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
  const anchor = (await mode.boundingBox())!;
  const height = anchor.y + anchor.height + 64;
  await page.evaluate(height => {
    Object.defineProperty(visualViewport, 'height', { value: height, configurable: true });
    visualViewport?.dispatchEvent(new Event('resize'));
  }, height);
  await expect.poll(async () => {
    const box = (await menu.boundingBox())!;
    return box.y + box.height <= height - 8;
  }).toBe(true);
  await page.evaluate(() => Reflect.deleteProperty(visualViewport!, 'height'));
  await strip.evaluate(node => node.scrollLeft = 0);
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.setViewportSize({ width: 2300, height: 800 });
  await expect(arrows).toHaveCount(0);
});

for (const word of [false, true]) {
  test(`Writing resumes the selected ${word ? 'Word document' : 'draft'} at the saved position and scale`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 820 });
    await page.goto(origin + '/writing');
    const paragraphs = Array.from({ length: 88 }, (_, index) => 'Resume paragraph ' + index);
    const extension = word ? 'docx' : 'md';
    const content = word ? await Packer.toBuffer(new Document({
      sections: [{ children: paragraphs.map(text => new Paragraph(text)) }],
    })) : Buffer.from(paragraphs.join('\n\n'));
    await openFile(page, 'Resume.' + extension, content);
    await openFile(page, 'Other.md', Buffer.from('Other document'));
    await openWritingPanels(page, 'documents', 'assistant');
    await page.locator('.writing-documents-open').filter({ hasText: 'Resume' }).click();
    await expect(page.locator('.writing-filename')).toHaveValue('Resume');
    const left = page.getByRole('separator', { name: '文档栏宽度' });
    await left.press('ArrowRight');
    const width = await left.getAttribute('aria-valuenow');
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.click();
    await page.locator('.writing-zoom [role=option][data-value="1.25"]').click();
    await expect(zoom).toHaveAttribute('data-value', '1.25');
    await page.locator('.writing-toolbar-toggle').click();
    const pane = page.locator('#root .writing-word-surface');
    await expect.poll(() => pane.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(900);
    await pane.evaluate(node => node.scrollTo({ top: 850, left: 24 }));
    const position = await pane.evaluate(node => [node.scrollTop, node.scrollLeft]);
    expect(position[0]).toBe(850);
    await page.locator('.writing-home').click();
    await expect(page).toHaveURL(/\/today$/);
    await page.goto(origin + '/writing');
    await expect(page.locator('.writing-filename')).toHaveValue('Resume');
    await expect(zoom).toHaveAttribute('data-value', '1.25');
    await expect(page.locator('.writing-toolbar-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(left).toHaveAttribute('aria-valuenow', width!);
    await expect(page.locator('#writing-assistant')).toBeVisible();
    await expect.poll(() => pane.evaluate(node => [node.scrollTop, node.scrollLeft])).toEqual(position);
    await page.reload();
    await expect.poll(() => pane.evaluate(node => [node.scrollTop, node.scrollLeft])).toEqual(position);
    if (!word) return;

    // Leave room for the sidebars only after the initial page layout.
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const pane = document.querySelector<HTMLElement>('#root .writing-word-surface');
        if (!pane) return;
        pane.style.setProperty('min-width', '1550px', 'important');
        observer.disconnect();
      });
      observer.observe(document, { subtree: true, childList: true });
    });
    for (const interact of [false, true]) {
      await page.reload();
      await expect.poll(() => pane.evaluate(node => [node.scrollTop, node.scrollLeft])).toEqual([position[0], 0]);
      await pane.evaluate(async (node, interact) => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (interact) {
          node.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
          node.scrollTop = 950;
        }
        (node as HTMLElement).style.removeProperty('min-width');
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, interact);
      await expect.poll(() => pane.evaluate(node => [node.scrollTop, node.scrollLeft])).toEqual(interact ? [950, 0] : position);
    }
  });
}

test('custom paper and independent margins increase usable page space and survive DOCX export', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page, 'Keep the body text');
  await pick(page, '页边距', 'custom');
  let dialog = page.getByRole('dialog', { name: /^页边距/ });
  await expect(dialog).toHaveAttribute('popover', 'auto');
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  const marginsTrigger = page.getByRole('button', { name: /^页边距:/ });
  const [fieldBox, panelBox] = await Promise.all([marginsTrigger.boundingBox(), dialog.boundingBox()]);
  const gap = panelBox!.y - fieldBox!.y - fieldBox!.height;
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(8);
  const top = dialog.getByRole('textbox', { name: /^上边距/ });
  await expect(top).toHaveValue('1.905');
  await top.fill('30');
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await top.fill('1.5');
  await dialog.getByRole('textbox', { name: /^右边距/ }).fill('1,2');
  await dialog.getByRole('textbox', { name: /^下边距/ }).fill('1.8');
  await dialog.getByRole('textbox', { name: /^左边距/ }).fill('١٫٤');
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.locator('.docx-page')).toContainText('Keep the body text');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await pick(page, '纸张', 'custom');
  dialog = page.getByRole('dialog', { name: /^纸张/ });
  await dialog.getByRole('textbox', { name: /^纸张宽度/ }).fill('22');
  await dialog.getByRole('textbox', { name: /^纸张高度/ }).fill('28');
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(page.locator('.docx-page')).toContainText('Keep the body text');
  await pick(page, '页边距', 'custom');
  dialog = page.getByRole('dialog', { name: /^页边距/ });
  await expect(dialog.getByRole('textbox', { name: /^左边距/ })).toHaveValue(/^1\.40[01]?$/);
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(dialog).toBeHidden();

  let bytes: Uint8Array;
  if (browserName === 'webkit') {
    // Check the persisted package, independently of the local WebKit download runner.
    const stored = await page.evaluate(() => new Promise<string>((resolve, reject) => {
      const open = indexedDB.open('lingfern');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const request = open.result.transaction('writingDocuments').objectStore('writingDocuments').getAll();
        request.onsuccess = () => { open.result.close(); resolve(request.result[0]?.docx ?? ''); };
        request.onerror = () => { open.result.close(); reject(request.error); };
      };
    }));
    bytes = Buffer.from(stored, 'base64');
  } else {
    await saveAs(page, 'docx');
    const download = page.waitForEvent('download', { timeout: 8000 });
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    bytes = await readFile((await (await download).path())!);
  }
  const xml = strFromU8(unzipSync(bytes)['word/document.xml']);
  const size = xml.match(/<w:pgSz[^>]*>/)?.[0];
  expect(size).toContain('w:w="12472"');
  expect(size).toContain('w:h="15874"');
  const margins = xml.match(/<w:pgMar[^>]*>/)?.[0];
  for (const attribute of ['top="850"', 'right="680"', 'bottom="1020"', 'left="794"']) expect(margins).toContain('w:' + attribute);
});

test('desktop Word defaults to a readable fit and remembers an exact custom zoom', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Zoom room.docx', await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph('Use the full page')] }],
  })));
  const zoom = page.locator('.writing-zoom .setting-trigger');
  await expect(zoom).toHaveAttribute('data-value', 'auto');
  await expect(zoom).toContainText('125%');
  const zoomGroup = page.locator('.writing-zoom');
  await zoom.click();
  await zoomGroup.getByRole('option', { name: '自定义…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^缩放/ });
  const input = dialog.getByRole('textbox', { name: /^缩放/ });
  await input.fill('0');
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await input.fill('137%');
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(zoom).toHaveAttribute('data-value', '1.37');
  await page.reload();
  await expect(zoom).toHaveAttribute('data-value', '1.37');
  await zoom.click();
  await zoomGroup.getByRole('option', { name: '适应宽度', exact: true }).click();
  await expect(zoom).toHaveAttribute('data-value', 'auto');
  await expect(zoom).toContainText('125%');
  await expect(page.locator('.writing-word-strip .setting-trigger[data-value="1440"]')).toBeAttached();

  await page.setViewportSize({ width: 390, height: 740 });
  await zoom.click();
  await zoomGroup.getByRole('option', { name: '自定义…', exact: true }).click();
  await expect(dialog).toBeVisible();
  const bounds = (await dialog.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual((await zoom.boundingBox())!.y);
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  await input.press('Escape');
  await expect(dialog).toBeHidden();
});

test('edits Word page orientation and retains the original and unrelated package parts', async ({ page, context }, info) => {
  test.setTimeout(60_000);
  const original = await Packer.toBuffer(new Document({
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { left: 1800 } } },
      headers: { default: new Header({ children: [new Paragraph('Native running head')] }) },
      children: [new Paragraph('Native Word page')],
    }, {
      properties: { page: { size: { width: 12240, height: 15840 } } },
      children: [new Paragraph('Second section stays portrait')],
    }],
  }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Paged fixture.docx', original);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  const layout = page.locator('#root .writing-paged');
  await expect(layout).toBeVisible();
  await expect(layout.locator('.writing-word-surface')).toContainText('Native Word page');
  await expect(layout.locator('.docx-page')).toHaveCount(2);
  await layout.getByText('Native Word page', { exact: true }).click({ position: { x: 1, y: 8 } });
  await page.keyboard.press('Home');
  await page.keyboard.insertText('Edited ');
  await expect(layout.locator('.writing-word-surface')).toContainText('Edited Native Word page');
  await expect(layout.getByRole('button', { name: '纵向', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await layout.getByRole('button', { name: '横向', exact: true }).click();
  await expect(layout.getByRole('button', { name: '横向', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await pick(page, '纸张', '12240×15840');
  await pick(page, '页边距', '720');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(layout).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();

  await page.reload();
  await expect(layout.locator('.writing-word-surface')).toContainText('Edited Native Word page');
  async function downloadWord(format: string, path: string) {
    await saveAs(page, format);
    const pending = page.waitForEvent('download', { timeout: 7000 });
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const output = info.outputPath(path);
    await (await pending).saveAs(output);
    return readFile(output);
  }
  const updated = unzipSync(await downloadWord('docx', 'landscape.docx'));
  const before = unzipSync(original);
  const xml = strFromU8(updated['word/document.xml']);
  expect(xml).toMatch(/<w:pgSz[^>]*w:orient="landscape"/);
  expect(xml).toMatch(/<w:pgSz[^>]*w:w="15840"/);
  expect(xml).toMatch(/<w:pgMar[^>]*w:left="720"/);
  expect(xml).toMatch(/<w:pgSz(?=[^>]*w:w="12240")(?=[^>]*w:orient="portrait")/);
  for (const name of Object.keys(updated)) {
    if (name !== 'word/document.xml') expect(Buffer.from(updated[name]), name).toEqual(Buffer.from(before[name]));
  }
  const backup = JSON.parse((await downloadWord('json', 'landscape.json')).toString());
  expect(Buffer.from(backup.originalDocx, 'base64')).toEqual(original);
});

test('edits a multi-page Word document without removing raster media', async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.goto(origin + '/writing');
  const rasters = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(256, 256);
    let seed = 67;
    return Array.from({ length: 4 }, () => {
      for (let offset = 0; offset < image.data.length; offset += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        image.data.set([seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, 255], offset);
      }
      ctx.putImageData(image, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1];
    });
  });
  const original = await Packer.toBuffer(new Document({
    sections: [{
      children: [
        new Paragraph('Multi-page document start'),
        ...rasters.map(raster => new Paragraph({ children: [new ImageRun({
          type: 'png', data: Buffer.from(raster, 'base64'), transformation: { width: 96, height: 96 },
        })] })),
        ...Array.from({ length: 180 }, (_, index) => new Paragraph(
          (index + 1) + '. The fixture keeps paragraph layout, image relationships, and pagination within the original Word package. '.repeat(3),
        )),
      ],
    }],
  }));
  expect(original.length).toBeGreaterThan(500_000);
  const started = Date.now();
  await openFile(page, 'Media and pages.docx', original);

  const layout = page.locator('.writing-paged');
  await expect(layout.getByRole('button', { name: '横向', exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(layout.locator('.docx-page').nth(1)).toBeAttached();
  await expect(layout.locator('.writing-file-status')).toContainText('图片仍随 DOCX 保存');
  await test.info().attach('word-media', {
    body: JSON.stringify({ bytes: original.length, readyMs: Date.now() - started }), contentType: 'application/json',
  });
  await layout.getByRole('button', { name: '横向', exact: true }).click();
  await page.keyboard.press('ControlOrMeta+s');
  await expect(layout).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible({ timeout: 20_000 });
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download', { timeout: 10_000 });
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('media.docx');
  await (await pending).saveAs(path);
  const before = unzipSync(original);
  const after = unzipSync(await readFile(path));
  const media = Object.keys(before).filter(name => name.startsWith('word/media/') && !name.endsWith('/'));
  expect(media).toHaveLength(4);
  for (const name of media) expect(Buffer.from(after[name]), name).toEqual(Buffer.from(before[name]));
});

test('Save exports the current text and typography after an empty Word autosave', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.evaluate(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => [] });
    window.print = () => {};
  });
  await page.locator('.writing-empty-create').click();
  const font = page.getByRole('combobox', { name: '字体', exact: true });
  await font.fill('Georgia');
  await font.press('Enter');
  const first = page.locator('.docx-page').first();
  await expect(first).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await first.click({ position: { x: 140, y: 110 } });
  await page.keyboard.insertText('Hello 中文 Test');
  await first.getByText(/Hello/).last().click();
  await page.keyboard.press('ControlOrMeta+a');
  const size = page.getByRole('combobox', { name: '字号（磅）' });
  await size.fill('18.5');
  await size.press('Enter');

  async function download(format: string) {
    await saveAs(page, format);
    const menu = page.locator('.writing-file-body');
    await expect(menu.locator(':scope > button')).toHaveText(['保存']);
    await expect(menu.locator('.writing-file-status')).toHaveCount(0);
    const pending = page.waitForEvent('download');
    await menu.locator('.primary').click();
    return readFile((await (await pending).path())!);
  }
  const docx = strFromU8(unzipSync(await download('docx'))['word/document.xml']);
  expect(docx).toContain('Hello 中文 Test');
  expect(docx).toContain('w:eastAsia="Georgia"');
  expect(docx).toContain('<w:sz w:val="37"');
  const html = (await download('html')).toString();
  expect(html).toContain('Hello 中文 Test');
  expect(await page.evaluate(markup => {
    const span = new DOMParser().parseFromString(markup, 'text/html').querySelector('article span[style]');
    const { style } = document.createElement('span');
    style.cssText = span?.getAttribute('style') ?? '';
    return [style.fontFamily.replace(/^["']|["']$/g, ''), style.fontSize];
  }, html)).toEqual(['Georgia', '18.5pt']);
  const odt = strFromU8(unzipSync(await download('odt'))['content.xml']);
  expect(odt).toContain('svg:font-family="Georgia"');
  expect(odt).toContain('style:font-size-asian="18.5pt"');
  expect(odt).toMatch(/<text:span text:style-name="T0">Hello 中文 Test<\/text:span>/);
  const rtf = (await download('rtf')).toString();
  expect(rtf).toContain('Georgia;');
  expect(rtf).toContain('\\dbch\\af1\\loch\\f1\\fs37 Hello ');
  await saveAs(page, 'pdf');
  await page.locator('.writing-file-menu .primary').click();
  const printed = page.locator('.writing-print-sheet span').filter({ hasText: 'Hello 中文 Test' });
  await expect(printed).toHaveCSS('font-family', /Georgia/);
  expect(await printed.evaluate(element => (element as HTMLElement).style.fontSize)).toBe('18.5pt');
  expect(await printed.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeCloseTo(18.5 * 96 / 72, 1);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
});

test('mobile Word chrome follows the keyboard when the visual viewport pans', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => {
      const keyboard = Object.assign(new EventTarget(), { overlaysContent: false, boundingRect: new DOMRect() });
      Object.defineProperty(navigator, 'virtualKeyboard', { value: keyboard });
    });
    await page.goto(origin + '/writing');
    await openFile(page, 'Mobile keyboard.docx', await Packer.toBuffer(new Document({
      sections: [{ children: [new Paragraph('Keyboard fixture')] }],
    })));
    const workspace = page.locator('main.writing-workspace');
    const editor = page.locator('.docx-pages');
    await expect(workspace).toHaveCSS('position', 'fixed');
    await editor.getByText('Keyboard fixture', { exact: true }).tap();
    await expect(editor).toBeFocused();
    const keyboard = (height: number | null, top: number | null, event: 'resize' | 'scroll', layoutHeight?: number) => page.evaluate(({ height, top, event, layoutHeight }) => {
      const viewport = window.visualViewport!;
      for (const [key, value] of Object.entries({ height, offsetTop: top })) {
        if (value === null) Reflect.deleteProperty(viewport, key);
        else Object.defineProperty(viewport, key, { value, configurable: true });
      }
      const original = Object.getOwnPropertyDescriptor(window, 'innerHeight')!;
      if (layoutHeight !== undefined) Object.defineProperty(window, 'innerHeight', { value: layoutHeight, configurable: true });
      viewport.dispatchEvent(new Event(event));
      if (layoutHeight !== undefined) Object.defineProperty(window, 'innerHeight', original);
    }, { height, top, event, layoutHeight });
    await keyboard(888, 0, 'resize', 1200);
    await expect(workspace).toHaveCSS('height', '844px');
    await keyboard(500, 0, 'resize');
    await expect(workspace).toHaveAttribute('data-writing-keyboard', 'visible');
    await keyboard(888, 0, 'resize', 1200);
    await expect(workspace).toHaveCSS('height', '500px');
    await keyboard(844, 0, 'resize');
    await editor.dispatchEvent('focusin');
    await page.waitForTimeout(150);
    await expect(workspace).toHaveAttribute('data-writing-keyboard', 'visible');
    await keyboard(500, 0, 'resize');
    for (const top of [94, 146, 32]) {
      await keyboard(500, top, 'scroll');
      await expect.poll(() => workspace.evaluate(shell => {
        const viewport = window.visualViewport!;
        const toolbar = shell.querySelector('.writing-editor-toolbar')!.getBoundingClientRect();
        const footer = shell.querySelector('.writing-footer')!.getBoundingClientRect();
        return [Math.round(toolbar.top - viewport.offsetTop), Math.round(footer.bottom - viewport.offsetTop - viewport.height)];
      })).toEqual([0, 0]);
      await expect(editor).toBeFocused();
    }
    await editor.press('End');
    await page.keyboard.insertText(' remains editable');
    await expect(editor).toContainText('Keyboard fixture remains editable');
    await keyboard(null, null, 'resize');
    await expect(workspace).not.toHaveAttribute('data-writing-keyboard');
    await expect.poll(async () => Math.round((await workspace.boundingBox())!.y)).toBe(0);
    const overlay = (height: number) => page.evaluate(height => {
      const keyboard = Reflect.get(navigator, 'virtualKeyboard');
      if (!keyboard.overlaysContent) throw new Error('Writing must opt into an overlay keyboard');
      keyboard.boundingRect = new DOMRect(0, 53, innerWidth, height);
      keyboard.dispatchEvent(new Event('geometrychange'));
    }, height);
    const fullHeight = await workspace.evaluate(node => node.clientHeight);
    await overlay(312);
    await expect(workspace).toHaveCSS('height', (fullHeight - 312) + 'px');
    await keyboard(1200, 0, 'resize', 1200);
    await expect(workspace).toHaveCSS('height', (fullHeight - 312) + 'px');
    await expect(workspace).toHaveCSS('top', '0px');
    await keyboard(null, null, 'resize');
    await overlay(0);
    await expect(workspace).not.toHaveAttribute('data-writing-keyboard');
  } finally { await page.close(); }
});

for (const { locale, width, label } of [
  { locale: 'de', width: 390, label: '0 Wörter · 0 Zeichen' },
  { locale: 'en', width: 414, label: '0 words · 0 characters' },
]) {
  test(`the mobile Writing counter stays readable in ${locale} at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ locale, isMobile: true, hasTouch: true, viewport: { width, height: 844 } });
    try {
      await page.goto(origin + '/writing');
      await page.locator('.writing-file-trigger').tap();
      await page.locator('#writing-file-menu input[type=file]').first().setInputFiles({
        name: 'Empty.docx', mimeType: 'application/octet-stream',
        buffer: await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('')] }] })),
      });
      const footer = page.locator('.writing-footer');
      const count = footer.locator(':scope > span').first();
      await expect(count).toHaveText(label);
      await expect(footer.locator('.writing-zoom')).toBeVisible();
      expect(await count.evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        const box = node.getBoundingClientRect();
        return text.left >= box.left - 1 && text.right <= box.right + 1 &&
          text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
      })).toBe(true);
    } finally { await page.close(); }
  });
}

test('mobile typography browses without text focus and stays anchored when the keyboard shrinks the viewport', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, colorScheme: 'dark', viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => Object.defineProperty(window, 'queryLocalFonts', { value: undefined }));
    await page.goto(origin + '/writing');
    await openFile(page, 'Mobile fonts.docx', await Packer.toBuffer(new Document({
      sections: [{ children: [new Paragraph({ children: [new TextRun({ text: 'Mobile fonts', font: 'Document Font' })] })] }],
    })));
    const word = page.locator('.writing-word-editor');
    const fontField = word.locator('input[data-kind=font]');
    const footer = page.locator('.writing-footer');
    await expect(fontField).toBeEnabled({ timeout: 12_000 });
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await expect.poll(() => fontField.evaluate(input => {
        const tools = input.closest('.writing-word-tools')!;
        return Math.round(input.getBoundingClientRect().left - tools.getBoundingClientRect().left);
      })).toBe(12);
      await expect(footer.locator('span').first()).toContainText('字符');
      expect(await footer.evaluate(node => {
        const bar = node.getBoundingClientRect();
        const [count, zoom, status] = Array.from(node.children, child => child.getBoundingClientRect());
        return [Math.round(count.left - bar.left), Math.round(bar.right - status.right),
          Math.round((zoom.left + zoom.right - bar.left - bar.right) / 2)];
      })).toEqual([12, 12, 0]);
    }
    const touch = await page.context().newCDPSession(page);
    for (const [label, option] of [['字体', 'Arial'], ['字号（磅）', '五号 10.5 pt']]) {
      const button = word.getByRole('button', { name: label, exact: true });
      const field = word.getByRole('combobox', { name: label, exact: true });
      await expect(field).toBeEnabled({ timeout: 12_000 });
      await expect(field).toHaveCSS('font-size', '16px');
      // The opening transition can still move the toolbar after the field becomes enabled.
      await expect.poll(() => field.evaluate(node => {
        for (let element: Element | null = node; element; element = element.parentElement) {
          if (element.getAnimations().some(animation => animation.playState === 'running')) return false;
        }
        return true;
      })).toBe(true);
      const box = (await field.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + 12, y: box.y + box.height / 2 }],
      });
      await expect(button).toHaveAttribute('data-touch-active', '');
      await expect.poll(() => button.evaluate(node => node.getAnimations().length)).toBe(0);
      await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const list = word.getByRole('listbox', { name: label, exact: true });
      await expect(list.getByRole('option', { name: option, exact: true })).toBeVisible();
      if (label === '字体') {
        await expect(list).not.toHaveAttribute('aria-busy', 'true');
        await expect(list.getByRole('option', { name: 'Document Font', exact: true })).toHaveCount(1);
        const names = await list.locator('[role=option] bdi').allTextContents();
        expect(names.indexOf('Document Font')).toBeLessThan(names.indexOf('Arial'));
        expect(names.length).toBeLessThan(265);
      }
      await expect(button).not.toBeFocused();
      await expect(field).not.toBeFocused();
      await expect(field).toHaveAttribute('autocomplete', 'off');
      expect(await field.boundingBox()).toEqual(box);
      const viewportHeight = box.y + box.height + 112;
      await page.evaluate(height => {
        Object.defineProperty(visualViewport, 'height', { value: height, configurable: true });
        visualViewport?.dispatchEvent(new Event('resize'));
      }, viewportHeight);
      const menu = word.locator('.writing-choices');
      await expect(menu).toHaveCSS('backdrop-filter', /blur/);
      await expect.poll(async () => (await menu.boundingBox())!.y).toBeCloseTo(box.y + box.height + 4, 0);
      const bounds = (await menu.boundingBox())!;
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewportHeight - 8);
      await page.evaluate(() => Reflect.deleteProperty(visualViewport!, 'height'));
      await button.tap();
      await expect(list).toBeHidden();
      const editor = word.locator('.docx-pages');
      await editor.getByText('Mobile fonts', { exact: true }).tap();
      await expect(editor).toBeFocused();
      await button.tap();
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(list).toBeVisible();
      await button.tap();
      await expect(list).toBeHidden();
    }
    await touch.detach();
    const font = word.getByRole('combobox', { name: '字体', exact: true });
    const openFont = () => word.getByRole('button', { name: '字体', exact: true }).tap();
    const custom = word.getByRole('button', { name: '自定义…', exact: true });
    const fieldStyle = () => font.evaluate(field => {
      const style = getComputedStyle(field);
      return [style.backgroundColor, style.borderColor, style.boxShadow, style.outlineStyle];
    });
    const [, ...restingEdges] = await fieldStyle();
    const focusBackground = await font.evaluate(field => {
      const sample = document.createElement('span');
      sample.style.backgroundColor = 'var(--button-hover)';
      field.parentElement!.appendChild(sample);
      const color = getComputedStyle(sample).backgroundColor;
      sample.remove();
      return color;
    });
    await openFont();
    await custom.tap();
    await expect(font).toBeFocused();
    // Touch uses the same focus tint as desktop. Wait for its transition to finish.
    await expect.poll(fieldStyle).toEqual([focusBackground, ...restingEdges]);
    await page.evaluate(async () => {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      Object.defineProperty(document.scrollingElement!, 'scrollTop', { value: 2, configurable: true });
      document.dispatchEvent(new Event('scroll'));
      Object.defineProperty(visualViewport, 'offsetTop', { value: 30, configurable: true });
      visualViewport?.dispatchEvent(new Event('scroll'));
    });
    await expect(font).toBeFocused();
    await expect(custom).toBeVisible();
    await page.evaluate(() => {
      Reflect.deleteProperty(document.scrollingElement!, 'scrollTop');
      Reflect.deleteProperty(visualViewport!, 'offsetTop');
    });
    await font.fill('Custom mobile font');
    await font.press('Enter');
    await expect(font).toHaveValue('Custom mobile font');
    await openFont();
    await custom.tap();
    await expect(font).toBeFocused();
    expect(await font.evaluate((field: HTMLInputElement) => field.selectionStart === field.selectionEnd)).toBe(true);
    expect(await font.evaluate((field: HTMLInputElement) => {
      field.select();
      const menuAllowed = field.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      return { menuAllowed, collapsed: field.selectionStart === field.selectionEnd };
    })).toEqual({ menuAllowed: false, collapsed: true });
  } finally { await page.close(); }
});

test('mobile paragraph and zoom controls stay transparent while pressed', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, colorScheme: 'dark', viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Paragraph controls.docx', await Packer.toBuffer(new Document({
      sections: [{ children: [new Paragraph('Paragraph controls')] }],
    })));
    const touch = await page.context().newCDPSession(page);
    const controls = page.locator('.writing-word-paragraph-fields .writing-combo-trigger, .writing-zoom > button');
    await expect(controls).toHaveCount(6);
    for (const button of await controls.all()) {
      await button.scrollIntoViewIfNeeded();
      const box = (await button.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
      await expect(button).toHaveAttribute('data-touch-active', '');
      await expect.poll(() => button.evaluate(node => node.getAnimations().length)).toBe(0);
      await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    }
    const spacing = page.getByRole('button', { name: '行距（倍）', exact: true });
    await spacing.tap();
    const choices = page.getByRole('listbox', { name: '行距（倍）', exact: true });
    await choices.getByRole('option', { name: '1.5', exact: true }).tap();
    await expect(choices).toBeHidden();
    await expect(page.getByRole('combobox', { name: '行距（倍）', exact: true })).toHaveValue('1.5');
    await touch.detach();
  } finally { await page.close(); }
});

test('closing Find by touch returns focus to its toolbar button in drafts and Word', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    for (const [name, buffer] of [
      ['Mobile find.md', Buffer.from('Find this fixture.')],
      ['Mobile find.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Find this fixture.')] }] }))],
    ] as const) {
      await openFile(page, name, buffer);
      const trigger = page.getByRole('button', { name: '查找替换', exact: true });
      await trigger.tap();
      const search = page.getByRole('search', { name: '查找替换' });
      const field = search.getByRole('textbox', { name: '查找内容' });
      await expect(field).toBeFocused();
      await field.fill('fixture');
      await expect(search.getByRole('status')).toHaveText('1/1');
      await search.getByRole('button', { name: '关闭查找' }).tap();
      await expect(search).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  } finally { await page.close(); }
});

test('mobile color inputs stay open while the visual viewport pans', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').tap();
    const keepTyping = async (field: ReturnType<Page['locator']>, value: string) => {
      await field.tap();
      await field.fill(value);
      await page.evaluate(() => {
        Object.defineProperty(visualViewport, 'offsetTop', { value: 36, configurable: true });
        visualViewport?.dispatchEvent(new Event('scroll'));
      });
      await expect(field).toBeFocused();
      await expect(field).toHaveValue(value);
      await page.evaluate(() => Reflect.deleteProperty(visualViewport!, 'offsetTop'));
      await field.press('Escape');
    };
    const color = page.locator('.docx-toolbar__colorsplit[data-slot="text.color"] .docx-toolbar__colorsplit-caret');
    await color.tap();
    await keepTyping(page.locator('.docx-toolbar__swatch-hex'), 'C00000');
  } finally { await page.close(); }
});

test('mobile formatting presets avoid text focus and fit the visible viewport', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').tap();
    for (const [label, value] of [['起始缩进（磅）', '18'], ['行距（倍）', '1.5']]) {
      const field = page.getByRole('combobox', { name: label, exact: true });
      await field.locator('+ button').tap();
      await expect(field).not.toBeFocused();
      const combo = field.locator('..');
      await combo.getByRole('option', { name: value, exact: true }).tap();
      await expect(field).toHaveValue(value);
      await expect(field).not.toBeFocused();
      await expect(field.locator('+ button')).toBeFocused();
    }
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.tap();
    await page.getByRole('option', { name: '自定义…', exact: true }).tap();
    const dialog = page.getByRole('dialog', { name: /^缩放/ });
    const zoomValue = dialog.getByRole('textbox');
    await expect(zoomValue).not.toBeFocused();
    await zoomValue.tap();
    await expect(zoomValue).toBeFocused();
    await zoomValue.fill('110');
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { value: 480, configurable: true });
      Object.defineProperty(visualViewport, 'offsetTop', { value: 48, configurable: true });
      visualViewport?.dispatchEvent(new Event('resize'));
      visualViewport?.dispatchEvent(new Event('scroll'));
    });
    await expect(zoomValue).toBeFocused();
    await expect(zoomValue).toHaveValue('110');
    await dialog.locator('.writing-numeric-confirm').tap();
    await expect(zoom).toHaveAttribute('data-value', '1.1');
  } finally { await page.close(); }
});

test('a burst of mobile pinch moves scales Word from the initial distance and follows the midpoint', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch panning uses the Chromium protocol');
  const page = await browser.newPage({ locale: 'zh-CN', hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Pinch.docx', await Packer.toBuffer(new Document({
      sections: [{ children: Array.from({ length: 72 }, (_, index) => new Paragraph('Pinch line ' + index)) }],
    })));
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.tap();
    await page.locator('.writing-zoom [data-value="0.75"][role=option]').tap();
    await expect(zoom).toHaveAttribute('data-value', '0.75');
    const area = page.locator('.writing-word-surface');
    const sheet = area.locator('.docx-page').first();
    await area.evaluate(node => node.scrollTop = 230);
    const start = (await area.boundingBox())!;
    const before = (await sheet.boundingBox())!;
    const x = start.x + 195, y = start.y + 120;
    await area.evaluate((element, { x, y }) => {
      function send(type: string, radius: number, centerY: number) {
        const points = [-1, 1].map((sign, identifier) => new Touch({
          identifier, target: element, clientX: x + radius * sign, clientY: centerY,
        }));
        element.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true,
          touches: type === 'touchend' ? [] : points, changedTouches: points }));
      }
      send('touchstart', 40, y);
      send('touchmove', 48, y + 10);
      send('touchmove', 53, y + 20);
      send('touchmove', 60, y + 30);
      send('touchend', 64, y + 30);
    }, { x, y });
    await expect(zoom).toHaveAttribute('data-value', '1.2');
    // The live percentage updates before Word replaces the preview pages.
    await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
    await expect.poll(async () => Math.abs((await sheet.boundingBox())!.y + (y - before.y) * 1.2 / .75 - (y + 30))).toBeLessThan(4);
    const currentScroll = await area.evaluate(node => node.scrollTop);
    const cdp = await page.context().newCDPSession(page);
    for (const offset of [0, 30, 80, 120]) {
      await cdp.send('Input.dispatchTouchEvent', { type: offset ? 'touchMove' : 'touchStart', touchPoints: [{ x, y: y + 60 - offset }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => area.evaluate(node => node.scrollTop)).toBeGreaterThan(currentScroll + 40);
    await expect(zoom).toHaveAttribute('data-value', '1.2');
    expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
    for (const radius of [64, 54, 48]) {
      await cdp.send('Input.dispatchTouchEvent', { type: radius === 64 ? 'touchStart' : 'touchMove',
        touchPoints: [-1, 1].map((sign, id) => ({ x: x + sign * radius, y, id })) });
      if (radius !== 64) await expect(zoom).toHaveAttribute('data-value', radius === 54 ? '1.01' : '0.9');
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(zoom).toHaveAttribute('data-value', '0.9');
  } finally { await page.close(); }
});

test('a searchable Chinese size writes both half-point properties and reopens by name', async ({ page }, info) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const draft = page.locator('#root .docx-pages');
  await page.evaluate(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => Array.from({ length: 45 }, (_, index) =>
      ({ family: 'Fixture ' + index, fullName: 'Fixture ' + index, postscriptName: 'Fixture-' + index })) });
  });
  await replaceWritingText(page, '中文 Mixed');
  await draft.press('ControlOrMeta+a');
  await page.locator('.writing-combo button').first().click();
  const list = page.getByRole('listbox', { name: '字体' });
  await list.hover();
  await page.mouse.wheel(0, 420);
  await expect.poll(() => list.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Escape');
  await page.locator('.docx-toolbar__colorsplit[data-slot="text.color"] .docx-toolbar__colorsplit-caret').click();
  await page.locator('.docx-toolbar__swatch-hex').fill('123456');
  await page.keyboard.press('Enter');
  const mixed = page.locator('.docx-page').getByText('中文', { exact: true }).first();
  await expect(mixed).toHaveCSS('color', 'rgb(18, 52, 86)');
  await mixed.click();
  await page.keyboard.press('ControlOrMeta+a');
  const size = page.getByRole('combobox', { name: '字号（磅）' });
  await size.fill('10.5');
  await page.getByRole('option', { name: /五号/ }).click();
  await expect(size).toHaveValue('五号');
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('named-size.docx');
  await (await pending).saveAs(path);
  const bytes = await readFile(path);
  const xml = strFromU8(unzipSync(bytes)['word/document.xml']);
  const sizes = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    return [...doc.getElementsByTagNameNS(ns, 'r')].filter(run => run.textContent?.trim()).map(run =>
      ['sz', 'szCs'].map(tag => run.getElementsByTagNameNS(ns, tag)[0]?.getAttributeNS(ns, 'val')));
  }, xml);
  expect(sizes.length).toBeGreaterThan(0);
  for (const pair of sizes) expect(pair).toEqual(['21', '21']);
  await openFile(page, 'Named size.docx', bytes);
  await mixed.click();
  await expect(size).toHaveValue('五号');
});

for (const locale of ['en', 'ja', 'zh-CN', 'zh-TW']) {
  test(`Word accepts Chinese size names with Enter and Tab in ${locale}`, async ({ browser }) => {
    const page = await browser.newPage({ locale });
    try {
      await page.goto(origin + '/writing');
      await page.locator('.writing-file-trigger').click();
      await page.locator('#writing-file-menu input[type=file]').first().setInputFiles({
        name: 'Sizes.docx', mimeType: 'application/octet-stream',
        buffer: await Packer.toBuffer(new Document({ sections: [{ children: [
          new Paragraph({ children: [new TextRun({ text: 'Size sample', size: 22 })] }),
        ] }] })),
      });
      await page.locator('.docx-page').getByText('Size sample', { exact: true }).last().click();
      await page.keyboard.press('ControlOrMeta+a');
      const size = page.locator('[data-kind=size]');
      await expect(size).toHaveValue('11');
      await size.fill('小四');
      await size.press('Enter');
      await expect(size).toHaveValue(locale.startsWith('zh') ? '小四' : '12');
      await size.fill('五號');
      await size.press('Tab');
      await expect(size).toHaveValue(locale === 'zh-CN' ? '五号' : locale === 'zh-TW' ? '五號' : '10.5');
    } finally { await page.close(); }
  });
}

test('Word font notices follow the scripts in use and preserve localized font names', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => {
      document.body.dataset.queried = 'true';
      return [];
    } });
    // The device recognizes only the English name, and only for Han glyphs.
    const measure = CanvasRenderingContext2D.prototype.measureText;
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      if (!this.font.startsWith('48px ')) return measure.call(this, text);
      const found = this.font.includes('Microsoft YaHei') && text.includes('汉');
      return { width: text.length * 12, actualBoundingBoxAscent: found ? 45 : 42 } as TextMetrics;
    };
  });
  await page.goto(origin + '/writing');
  const font = { ascii: 'UnusedLatin', hAnsi: 'UnusedLatin', eastAsia: '微软雅黑' };
  await openFile(page, 'Names.docx', await Packer.toBuffer(new Document({ sections: [{ children: [
    new Paragraph('未指定字体 Hello'),
    new Paragraph({ children: [new TextRun({ text: '中文字体', font })] }),
    new Paragraph({ children: [new TextRun({ text: '西文', font: { ascii: 'UsedLatin', eastAsia: '微软雅黑' } })] }),
    new Paragraph({ children: [new TextRun({ text: '混排 ABC', font: { ascii: 'UsedLatin', eastAsia: '微软雅黑' } })] }),
  ] }] })));
  const text = page.locator('.docx-page').getByText('中文字体', { exact: true }).last();
  await expect(text).toHaveCSS('font-family', /^.*微软雅黑.*Microsoft YaHei/);
  await text.click({ position: { x: 3, y: 7 } });
  await expect(page.locator('.writing-word-font')).toHaveValue('微软雅黑');
  const notice = page.locator('.docx-font-notice');
  await expect(notice).toContainText('UsedLatin');
  await expect(notice).not.toContainText(/UnusedLatin|微软雅黑|SimSun|Times New Roman/);
  await expect(page.locator('body')).not.toHaveAttribute('data-queried');
});

test('Word font notices distinguish implicit defaults from authored style and table fonts', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openFile(page, 'Defaults.docx', await Packer.toBuffer(new Document({ sections: [{
    children: [new Paragraph('未指定字体 Hello')],
  }] })));
  await expect(page.locator('.docx-page')).toContainText('未指定字体');
  await expect(page.locator('.docx-font-notice')).toHaveCount(0);
  await openFile(page, 'Styles.docx', await Packer.toBuffer(new Document({
    styles: {
      default: { document: { run: { font: { eastAsia: 'MissingDocumentFont' } } } },
      paragraphStyles: [
        { id: 'Used', name: 'Used', run: { font: { eastAsia: 'MissingStyleFont' } } },
        { id: 'Unused', name: 'Unused', run: { font: 'MissingUnusedStyle' } },
      ],
    },
    sections: [{ children: [
      new Paragraph('文档默认字体'),
      new Paragraph({ text: '样式字体', style: 'Used' }),
      new Table({ rows: [new TableRow({ children: [new TableCell({ children: [
        new Paragraph({ children: [new TextRun({ text: '表格', font: { eastAsia: 'MissingTableFont' } })] }),
      ] })] })] }),
    ] }],
  })));
  const notice = page.locator('.docx-font-notice');
  await expect(notice).toContainText('MissingDocumentFont');
  await expect(notice).toContainText('MissingStyleFont');
  await expect(notice).toContainText('MissingTableFont');
  await expect(notice).not.toContainText('MissingUnusedStyle');
});

test('round-trips mixed-script Word fonts and sizes with selection and undo', async ({ page }, info) => {
  const original = await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph({ children: [
      new TextRun({
        text: 'Alpha 中文 Beta',
        font: { ascii: 'Cambria', hAnsi: 'Cambria', eastAsia: 'Songti SC', cs: 'Geeza Pro' },
        size: 22, sizeComplexScript: 26,
      }),
    ] })] }],
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/writing');
  await page.evaluate(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => [
      { family: 'Local Serif', fullName: 'Local Serif Regular', postscriptName: 'LocalSerif-Regular' },
      { family: 'Local Serif', fullName: 'Local Serif Bold', postscriptName: 'LocalSerif-Bold' },
      { family: 'Arial Unicode MS', fullName: 'Arial Unicode MS', postscriptName: 'ArialUnicodeMS' },
    ] });
  });
  await openFile(page, 'Typography.docx', original);

  const layout = page.locator('.writing-paged');
  await expect(layout.getByRole('combobox', { name: '字体', exact: true })).toBeEnabled();
  await layout.locator('.docx-page').getByText(/Alpha/).last().click({ position: { x: 1, y: 8 } });
  await page.keyboard.press('Home');
  for (let index = 0; index < 8; index++) await page.keyboard.press('Shift+ArrowRight');

  const font = layout.getByRole('combobox', { name: '字体', exact: true });
  const size = layout.getByRole('combobox', { name: '字号（磅）', exact: true });
  await expect(font).toHaveValue('');
  await expect(size).toHaveValue('11');
  await size.click();
  const list = layout.getByRole('listbox');
  await expect(list.getByRole('option', { name: /初号/ })).toContainText('42 pt');
  await expect(list.getByRole('option', { name: /八号/ })).toContainText('5 pt');
  await expect(list.getByRole('option', { name: /五号/ })).toContainText('10.5 pt');
  await expect(list.getByRole('option', { name: '72', exact: true })).toHaveCount(1);
  await expect(list).toBeInViewport({ ratio: 1 });
  await size.fill('小四');
  await expect(list.getByRole('option')).toHaveCount(1);
  await list.getByRole('option', { name: /小四/ }).click();
  await expect(size).toHaveValue('小四');
  await size.click();
  await expect(list.getByRole('option', { name: '11', exact: true })).toHaveCount(1);
  await size.fill('12.3');
  await size.press('Enter');
  await expect(size).toHaveAttribute('aria-invalid', 'true');
  await size.press('Escape');
  await expect(size).toHaveValue('小四');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(size).toHaveValue('11');
  await expect(layout.locator('.writing-word-menu').getByRole('button', { name: '保存', exact: true })).toHaveCount(0);
  await font.click();
  await expect(list.getByRole('option')).toHaveText(['Arial Unicode MS', 'Local Serif', 'Cambria', 'Geeza Pro', 'Songti SC']);
  await font.fill('localserif-regular');
  await font.press('Tab');
  await expect(font).toHaveValue('Local Serif');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(font).toHaveValue('');
  await font.fill('localserif-bold');
  await expect(list.getByRole('option')).toHaveText(['Local Serif']);
  await font.press('ArrowDown');
  await font.press('Enter');
  await expect(font).toHaveValue('Local Serif');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(font).toHaveValue('');
  await font.fill('Custom Test Font');
  await expect(list.locator('[role=option] bdi')).toHaveCount(0);
  await font.press('Enter');
  await expect(font).toHaveValue('Custom Test Font');
  await expect(font).not.toHaveAttribute('aria-controls');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(font).toHaveValue('');
  await font.fill('Arial Unicode MS');
  await font.press('Enter');
  await size.fill('18.5');
  await size.press('Enter');
  await expect(font).toHaveValue('Arial Unicode MS');
  await expect(size).toHaveValue('18.5');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(size).toHaveValue('11');
  await layout.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(font).toHaveValue('');
  await layout.getByRole('button', { name: '重做', exact: true }).click();
  await expect(font).toHaveValue('Arial Unicode MS');
  await layout.getByRole('button', { name: '重做', exact: true }).click();
  await expect(size).toHaveValue('18.5');
  await layout.getByRole('button', { name: /^下划线/ }).click();
  await expect(layout.getByRole('button', { name: /^下划线/ })).toHaveAttribute('aria-pressed', 'true');
  await layout.getByRole('button', { name: '上标', exact: true }).click();
  await expect(layout.getByRole('button', { name: '上标', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await layout.locator('.writing-word-tools').evaluate(toolbar => toolbar.scrollWidth)).toBeLessThanOrEqual(
    await layout.locator('.writing-word-tools').evaluate(toolbar => toolbar.clientWidth),
  );
  await page.keyboard.press('ControlOrMeta+s');
  await expect(layout).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();

  await page.reload();
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('typography.docx');
  await (await pending).saveAs(path);
  const before = unzipSync(original);
  const after = unzipSync(await readFile(path));
  const xml = strFromU8(after['word/document.xml']);
  const formatting = await page.evaluate(xml => {
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    return [...document.getElementsByTagNameNS(ns, 'r')].map(run => ({
      text: run.getElementsByTagNameNS(ns, 't')[0]?.textContent,
      font: run.getElementsByTagNameNS(ns, 'rFonts')[0]?.getAttributeNS(ns, 'ascii'),
      highAnsi: run.getElementsByTagNameNS(ns, 'rFonts')[0]?.getAttributeNS(ns, 'hAnsi'),
      eastAsia: run.getElementsByTagNameNS(ns, 'rFonts')[0]?.getAttributeNS(ns, 'eastAsia'),
      complexFont: run.getElementsByTagNameNS(ns, 'rFonts')[0]?.getAttributeNS(ns, 'cs'),
      complexSize: run.getElementsByTagNameNS(ns, 'szCs')[0]?.getAttributeNS(ns, 'val'),
      size: run.getElementsByTagNameNS(ns, 'sz')[0]?.getAttributeNS(ns, 'val'),
      underline: run.getElementsByTagNameNS(ns, 'u')[0]?.getAttributeNS(ns, 'val'),
      script: run.getElementsByTagNameNS(ns, 'vertAlign')[0]?.getAttributeNS(ns, 'val'),
    }));
  }, xml);
  expect(formatting).toEqual([
    { text: 'Alpha 中文', font: 'Arial Unicode MS', highAnsi: 'Arial Unicode MS', eastAsia: 'Arial Unicode MS', complexFont: 'Arial Unicode MS', complexSize: '37', size: '37', underline: 'single', script: 'superscript' },
    { text: ' Beta', font: 'Cambria', highAnsi: 'Cambria', eastAsia: 'Songti SC', complexFont: 'Geeza Pro', complexSize: '26', size: '22', underline: undefined, script: undefined },
  ]);
  expect(Buffer.from(after['word/styles.xml'])).toEqual(Buffer.from(before['word/styles.xml']));

  await openFile(page, 'Typography exported.docx', await readFile(path));

  await expect(font).toBeEnabled();
  await layout.locator('.docx-page').getByText('中文', { exact: true }).click();
  await expect(font).toHaveValue('Arial Unicode MS');
  await expect(size).toHaveValue('18.5');
});

test('round-trips Word character and paragraph formatting over mixed-script selections', async ({ page }, info) => {
  const paragraphs = ['Alpha 中文 Beta', 'Second 第二段', 'Third 保持原样'];
  const original = await Packer.toBuffer(new Document({
    sections: [{ children: paragraphs.map(text => new Paragraph({
      alignment: 'left', indent: { left: 120, right: 60, firstLine: 40 },
      spacing: { before: 80, after: 160, line: 240, lineRule: 'auto' },
      children: [new TextRun({ text, color: '202020', highlight: 'lightGray' })],
    })) }],
  }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Mixed formatting.docx', original);
  async function openLayout() {
    const layout = page.locator('.writing-paged');
    await expect(layout.locator('.writing-word-font')).toBeEnabled();
    await expect(layout.locator('.writing-word-strip [title="字体颜色"], .writing-word-strip [title="高亮"]')).toHaveCount(0);
    return layout;
  }
  const layout = await openLayout();
  const icons = layout.locator('.writing-word-strip > .writing-icon-button');
  await expect(icons).toHaveCount(8);
  expect(await icons.evaluateAll(buttons => buttons.every(button => {
    const style = getComputedStyle(button);
    const box = button.getBoundingClientRect();
    const icon = button.querySelector('svg')!.getBoundingClientRect();
    return style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.borderWidth === '0px'
      && Math.abs(icon.left + icon.right - box.left - box.right) < 1
      && Math.abs(icon.top + icon.bottom - box.top - box.bottom) < 1;
  }))).toBe(true);
  async function setInput(name: string, value: string) {
    const input = layout.getByRole('combobox', { name, exact: true });
    await input.fill(value);
    await input.press('Enter');
    return input;
  }
  const undo = layout.getByRole('button', { name: '撤销', exact: true });
  const redo = layout.getByRole('button', { name: '重做', exact: true });
  const color = layout.locator('.docx-toolbar__colorsplit[data-slot="text.color"]');
  const highlight = layout.locator('.docx-toolbar__colorsplit[data-slot="text.highlight"]');
  const ink = layout.locator('.docx-page .layout-run-text').filter({ hasText: '中文' }).first();
  const firstLine = layout.locator('.docx-page').getByText(/Alpha/).last();
  await firstLine.click({ position: { x: 1, y: 8 } });
  await page.keyboard.press('Home');
  for (let index = 0; index < 8; index++) await page.keyboard.press('Shift+ArrowRight');
  await expect(color).toHaveCount(1);
  await expect(highlight).toHaveCount(1);
  await color.locator('.docx-toolbar__colorsplit-caret').click();
  const hex = layout.locator('.docx-toolbar__swatch-hex');
  await expect(hex).toHaveAttribute('autocomplete', 'off');
  await hex.fill('#C00000');
  await expect(hex).toHaveValue('C00000');
  await hex.press('Enter');
  await expect(ink).toHaveCSS('color', 'rgb(192, 0, 0)');
  await highlight.locator('.docx-toolbar__colorsplit-caret').click();
  await layout.locator('.docx-toolbar__swatch[data-value="yellow"]').click();
  await expect(ink).toHaveAttribute('data-highlight', 'yellow');
  await undo.click();
  await expect(ink).toHaveAttribute('data-highlight', 'lightGray');
  await undo.click();
  await expect(ink).toHaveCSS('color', 'rgb(32, 32, 32)');
  await redo.click();
  await expect(ink).toHaveCSS('color', 'rgb(192, 0, 0)');
  await redo.click();
  await expect(ink).toHaveAttribute('data-highlight', 'yellow');

  await firstLine.click({ position: { x: 1, y: 8 } });
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  const alignment = layout.getByRole('button', { name: /^对齐:/ });
  await pick(page, '对齐', 'justify');
  const left = await setInput('起始缩进（磅）', '36');
  const right = await setInput('结束缩进（磅）', '12');
  const hanging = await setInput('首行缩进／悬挂（磅）', '-18');
  const spacing = await setInput('行距（倍）', '1.5');
  for (const [input, value] of [[spacing, '1'], [hanging, '2'], [right, '3'], [left, '6'], [alignment, 'left']] as const) {
    await undo.click();
    if (input === alignment) await expect(input).toHaveAttribute('data-value', value);
    else await expect(input).toHaveValue(value);
  }
  for (const [input, value] of [[alignment, 'justify'], [left, '36'], [right, '12'], [hanging, '-18'], [spacing, '1.5']] as const) {
    await redo.click();
    if (input === alignment) await expect(input).toHaveAttribute('data-value', value);
    else await expect(input).toHaveValue(value);
  }

  const lineRule = layout.getByRole('button', { name: /^行距规则:/ });
  await pick(page, '行距规则', 'exact');
  const points = await setInput('行距（磅）', '20');
  await expect(points).toHaveValue('20');
  await undo.click();
  await expect(points).toHaveValue('12');
  await undo.click();
  await expect(spacing).toHaveValue('1.5');
  await pick(page, '行距规则', 'atLeast');
  await expect(points).toHaveValue('12');
  await undo.click();
  await expect(lineRule).toHaveAttribute('data-value', 'multiple');
  await expect(spacing).toHaveValue('1.5');

  await page.keyboard.press('ControlOrMeta+s');
  await expect(layout).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('mixed-formatting.docx');
  await (await pending).saveAs(path);
  const saved = await readFile(path);
  const before = unzipSync(original);
  const after = unzipSync(saved);
  const xml = strFromU8(after['word/document.xml']);
  const output = await page.evaluate(xml => {
    const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const xmlDocument = new DOMParser().parseFromString(xml, 'application/xml');
    const read = (node: Element, property: string, keys: string[]) => {
      const element = node.getElementsByTagNameNS(ns, property)[0];
      return keys.map(key => element?.getAttributeNS(ns, key) ?? null);
    };
    return [...xmlDocument.getElementsByTagNameNS(ns, 'p')].map(paragraph => ({
      alignment: read(paragraph, 'jc', ['val'])[0],
      indent: read(paragraph, 'ind', ['left', 'right', 'firstLine', 'hanging']),
      spacing: read(paragraph, 'spacing', ['before', 'after', 'line', 'lineRule']),
      runs: [...paragraph.getElementsByTagNameNS(ns, 'r')].map(run => [
        run.getElementsByTagNameNS(ns, 't')[0]?.textContent,
        ...read(run, 'color', ['val']), ...read(run, 'highlight', ['val']),
      ]),
    }));
  }, xml);
  // The exporter zeroes the old first-line value when setting the effective hanging indent.
  const changed = { alignment: 'both', indent: ['720', '240', '0', '360'], spacing: ['80', '160', '360', 'auto'] };
  expect(output).toEqual([
    { ...changed, runs: [['Alpha 中文', 'C00000', 'yellow'], [' Beta', '202020', 'lightGray']] },
    { ...changed, runs: [[paragraphs[1], '202020', 'lightGray']] },
    { alignment: 'left', indent: ['120', '60', '40', null], spacing: ['80', '160', '240', 'auto'], runs: [[paragraphs[2], '202020', 'lightGray']] },
  ]);
  expect(Object.keys(after).sort()).toEqual(Object.keys(before).filter(name => !name.endsWith('/')).sort());
  for (const name of Object.keys(after)) {
    if (name !== 'word/document.xml') expect(Buffer.from(after[name]), name).toEqual(Buffer.from(before[name]));
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await openFile(page, 'Mixed formatting exported.docx', saved);
  await openLayout();
  await layout.locator('.docx-page').getByText('中文', { exact: true }).click();
  await expect(ink).toHaveCSS('color', 'rgb(192, 0, 0)');
  await expect(ink).toHaveAttribute('data-highlight', 'yellow');
  await expect(alignment).toHaveAttribute('data-value', 'justify');
  await expect(left).toHaveValue('36');
  await expect(right).toHaveValue('12');
  await expect(hanging).toHaveValue('-18');
  await expect(spacing).toHaveValue('1.5');
});

test('Word workspace autosaves a numbered paragraph and table, then undoes across saves', async ({ page }, info) => {
  const original = await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph('Original header')] }) },
    children: [new Paragraph('Alpha 中文'), new Paragraph('Second 第二段')],
  }] }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Structures.docx', original);
  const word = page.locator('.writing-paged');
  const saved = page.locator('.writing-footer [role=status]');
  await word.locator('.docx-page').getByText('Alpha 中文', { exact: true }).click();
  if (!await word.getByRole('button', { name: '编号', exact: true }).isVisible()) {
    await word.getByRole('button', { name: '更多', exact: true }).click();
  }
  await page.getByRole('button', { name: '编号', exact: true }).click();
  await expect(saved).toHaveText('正在保存…');
  await expect(saved).toHaveText('已保存到本机');
  await word.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(saved).toHaveText('正在保存…');
  await expect(saved).toHaveText('已保存到本机');
  await word.getByRole('button', { name: '重做', exact: true }).click();
  await word.locator('.docx-page').getByText('Second 第二段', { exact: true }).click();
  await page.keyboard.press('End');
  await word.getByRole('menuitem', { name: '插入', exact: true }).click();
  await word.getByRole('menuitem', { name: '表格', exact: true }).hover();
  await word.getByRole('gridcell', { name: '2 × 2' }).click();
  await page.keyboard.insertText('Cell 单元格');
  await expect(word.locator('.writing-word-surface')).toContainText('Cell 单元格');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await expect(word).toBeVisible();
  await page.reload();
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const file = info.outputPath('structures.docx');
  await (await pending).saveAs(file);
  const bytes = await readFile(file);
  const parts = unzipSync(bytes);
  const xml = strFromU8(parts['word/document.xml']);
  expect(xml).toContain('<w:numPr>');
  expect(xml.match(/<w:tc[ >]/g)).toHaveLength(4);
  expect(xml).toContain('Cell 单元格');
  expect(parts['word/header1.xml']).toEqual(unzipSync(original)['word/header1.xml']);
  await openFile(page, 'Reopened.docx', bytes);
  await expect(word.locator('.writing-word-surface')).toContainText('Cell 单元格');
  await expect(word.getByRole('combobox', { name: '字体', exact: true })).toBeEnabled();
  await expect(word.getByRole('menuitem', { name: '文件', exact: true })).toHaveCount(0);
  await saveAs(page, 'docx');
  const direct = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const copy = info.outputPath('direct.docx');
  await (await direct).saveAs(copy);
  expect(await readFile(copy)).toEqual(bytes);
  await expect(word).toBeVisible();
});

test('uses the same document, assistant and history when changing page layout', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await openFile(page, 'Source.md', Buffer.from('Body 原稿'));
  await expect(page.getByRole('button', { name: /分页排版|详细格式|Word 版式编辑/ })).toHaveCount(0);
  await page.locator('#root .docx-pages').press('ControlOrMeta+a');
  const font = page.getByRole('combobox', { name: '字体', exact: true });
  await font.fill('Arial');
  await font.press('Enter');
  const word = page.locator('.writing-paged');
  await expect(page.locator('.writing-main .writing-paged')).toBeVisible();
  await expect(word.getByRole('combobox', { name: '字体', exact: true })).toHaveValue('Arial');
  await expect(page.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await expect(page.locator('#writing-assistant')).toBeVisible();
  await expect(page.locator('#writing-documents')).toBeVisible();
  await expect(page.locator('.writing-filename')).toHaveValue('Source');
  await word.locator('.docx-page').getByText('Body 原稿', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' revised');
  await expect(word.locator('.writing-word-surface')).toContainText('Body 原稿 revised');
  await expect(page.locator('.writing-documents-title')).toHaveCount(1);
  await page.locator('.writing-history-trigger').click();
  await page.locator('.writing-history-list time').first().click();
  await expect(page.locator('.writing-history')).toBeHidden();
  await expect(page.locator('#root .docx-pages')).toHaveText('Body 原稿');
  await page.locator('.writing-history-trigger').click();
  await page.locator('.writing-history-list time').first().click();
  await expect(page.locator('.writing-history')).toBeHidden();
  await page.reload();
  await expect(word.locator('.writing-word-surface')).toContainText('Body 原稿 revised');
});

test('compact document header and ribbon keep edits when switching rows immediately', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await openFile(page, 'Notes.md', Buffer.from('Existing notes'));
  const original = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Test 文字')] }] }));
  await openFile(page, 'Work.docx', original);
  const word = page.locator('.writing-paged');
  await expect(word.locator('.writing-word-surface')).toContainText('Test 文字');
  await expect(page.getByRole('button', { name: /分页排版|详细格式|Word 版式编辑/ })).toHaveCount(0);
  await expect(page.locator('.writing-editor-toolbar .writing-filename')).toHaveValue('Work');
  const top = (await page.locator('.writing-main').boundingBox())!.y;
  const ruler = word.locator('.docx-ruler-frame');
  await expect(ruler).toHaveCount(0);
  const format = word.getByRole('menuitem', { name: '格式', exact: true });
  const toggle = page.getByRole('menuitemcheckbox', { name: '水平标尺' });
  await format.click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(ruler).toBeVisible();
  expect((await ruler.boundingBox())!.y - top).toBeLessThan(180);
  await expect(toggle).toBeChecked();
  await toggle.press('Enter');
  await expect(ruler).toHaveCount(0);
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(ruler).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  expect((await word.locator('.writing-word-number').first().boundingBox())!.width).toBeLessThan(90);
  await word.locator('.docx-page').getByText('Test 文字').click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' saved');
  const titles = page.locator('.writing-documents-title');
  await titles.filter({ hasText: /^Notes$/ }).click();
  await expect(page.locator('#root .docx-pages')).toHaveText('Existing notes');
  await titles.filter({ hasText: /^Work$/ }).click();
  await expect(word.locator('.writing-word-surface')).toContainText('Test 文字 saved');
  await expect(ruler).toHaveCount(0);
  await expect(titles).toHaveCount(2);
});

test('creates a blank Word document, replaces mixed text and preserves an inserted image', async ({ page }, info) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await pick(page, '页边距', '720');
  const word = page.locator('.writing-paged');
  await expect(word.getByRole('combobox', { name: '字体', exact: true })).toBeEnabled();
  await word.locator('.docx-page').first().click({ position: { x: 140, y: 110 } });
  await page.keyboard.insertText('One 测试 One 测试');
  await expect(word.locator('.writing-word-surface')).toContainText('One 测试');
  await word.getByRole('button', { name: '查找替换' }).click();
  const find = word.getByRole('search');
  await find.getByLabel('查找内容').fill('One 测试');
  await find.getByLabel('替换为').fill('Two 结果');
  await find.getByRole('button', { name: '全部替换' }).click();
  await expect(word.locator('.writing-word-surface')).toContainText('Two 结果 Two 结果');
  await find.getByRole('button', { name: '关闭查找' }).click();
  await word.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(word.locator('.writing-word-surface')).toContainText('One 测试 One 测试');
  await word.getByRole('button', { name: '重做', exact: true }).click();
  await word.locator('.docx-page').getByText(/Two 结果/).last().click();
  await page.keyboard.press('End');
  await word.getByRole('menuitem', { name: '插入', exact: true }).click();
  const choosing = page.waitForEvent('filechooser');
  await word.getByRole('menuitem', { name: '图片', exact: true }).click();
  await (await choosing).setFiles('public/icon-192.png');
  await expect(page.locator('.writing-footer [role=status]')).toHaveText('已保存到本机', { timeout: 8000 });
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await expect(word).toBeVisible();
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('new-word.docx');
  await (await pending).saveAs(path);
  const parts = unzipSync(await readFile(path));
  const name = Object.keys(parts).find(name => name.startsWith('word/media/'))!;
  expect(Buffer.from(parts[name])).toEqual(await readFile('public/icon-192.png'));
  expect(strFromU8(parts['word/_rels/document.xml.rels'])).toContain(name.slice(5));
  expect(strFromU8(parts['word/document.xml'])).toContain('Two 结果');
  await page.reload();
  await expect(word.locator('.writing-word-surface')).toContainText('Two 结果');
  await expect(word.getByRole('combobox', { name: '字体', exact: true })).toBeEnabled();
});

test('Word save conflict keeps the local package downloadable without replacing the other tab', async ({ page, context }, info) => {
  const original = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Original 原文')] }] }));
  await page.goto(origin + '/writing');
  await openFile(page, 'Conflict.docx', original);
  const word = page.locator('.writing-paged');
  await expect(word.getByRole('combobox', { name: '字体', exact: true })).toBeEnabled();
  const other = await context.newPage();
  await other.goto(origin + '/writing');
  const body = other.locator('.writing-word-surface');
  await body.getByText('Original 原文', { exact: true }).click();
  await word.locator('.docx-page').getByText('Original 原文', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' local');
  await expect(page.locator('.writing-footer [data-saved]')).toHaveCount(0);
  await other.keyboard.press('End');
  await other.keyboard.insertText(' external');
  await expect(other.locator('.writing-footer [data-saved]')).toHaveCount(0);
  await other.keyboard.press('ControlOrMeta+s');
  await expect(other.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+s');
  await expect(word.getByRole('alert')).toBeVisible();
  const download = page.waitForEvent('download');
  await word.getByRole('button', { name: '另存为', exact: true }).click();
  const path = info.outputPath('recovery.docx');
  await (await download).saveAs(path);
  expect(strFromU8(unzipSync(await readFile(path))['word/document.xml'])).toContain('local');
  page.once('dialog', dialog => dialog.accept());
  await word.getByRole('button', { name: '取消', exact: true }).click();
  await expect(word.locator('.writing-word-surface')).toContainText('Original 原文 external');
  await other.reload();
  await expect(body).toContainText('Original 原文 external');
  await other.close();
});

test('a pending Word edit stays downloadable when another tab trashes its document', async ({ page, context }, info) => {
  await page.goto(origin + '/writing');
  await openFile(page, 'Recovery.docx', await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Original')] }] })));
  const other = await context.newPage();
  await other.goto(origin + '/writing');
  await openWritingPanels(other, 'documents');
  const rail = other.locator('#writing-documents');
  await rail.locator('.writing-documents-more').click();
  const word = page.locator('.writing-paged');
  // Keep the local edit genuinely unsaved regardless of how quickly either tab runs.
  // The other tab still uses its real, unmodified IndexedDB connection.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (this.name === 'writingDocuments') throw new DOMException('Synthetic Word autosave failure', 'QuotaExceededError');
      return put.call(this, value, ...args);
    };
  });
  await word.locator('.docx-page').getByText('Original', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' pending');
  await expect(word.getByRole('alert')).toBeVisible();
  await rail.getByRole('menuitem', { name: '移到回收站' }).click();
  await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', '回收站: 1');
  await expect(word.getByRole('alert')).toBeVisible();
  const download = page.waitForEvent('download');
  await word.getByRole('button', { name: '另存为', exact: true }).click();
  const path = info.outputPath('trashed-recovery.docx');
  await (await download).saveAs(path);
  expect(strFromU8(unzipSync(await readFile(path))['word/document.xml'])).toContain('pending');
  page.once('dialog', dialog => dialog.accept());
  await word.getByRole('button', { name: '取消', exact: true }).click();
  await expect(page.locator('.writing-empty-create')).toBeVisible();
});

test('Word find filters matches before replacing and saving', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openFile(page, 'Search.docx', await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph('Test test testing test.')] }],
  })));
  const word = page.locator('.writing-word-editor');
  await word.getByRole('button', { name: '查找替换' }).click();
  const find = word.getByRole('search');
  const count = find.getByRole('status');
  await find.getByLabel('查找内容').fill('test');
  await expect(count).toHaveText('1/4');
  await find.getByLabel('区分大小写').click();
  await expect(count).toHaveText('1/3');
  await find.getByLabel('全词匹配').click();
  await expect(count).toHaveText('1/2');
  await find.getByLabel('查找内容').press('Enter');
  await expect(count).toHaveText('2/2');
  await find.getByLabel('替换为').fill('pass');
  await find.getByRole('button', { name: '全部替换' }).click();
  await expect(word.locator('.docx-page').first()).toContainText('Test pass testing pass.');
  await find.getByLabel('替换为').press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(word.locator('.docx-page').first()).toContainText('Test pass testing pass.');
});

test('ODT preserves draft heading levels, table headers and inline styles on reimport', async ({ page }, info) => {
  await page.goto(origin + '/writing');
  await openFile(page, 'Grid.md', Buffer.from('### Results\n\n<u>Keep</u> and ~~remove~~\n\n| Name | Score |\n| --- | --- |\n| Example | 42 |'));
  const draft = page.locator('#root .docx-pages');
  await expect(draft).toContainText('Results');
  await saveAs(page, 'odt');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('Grid.odt');
  await (await pending).saveAs(path);
  const file = await readFile(path);
  const xml = strFromU8(unzipSync(file)['content.xml']);
  expect(xml).toContain('<table:table-header-rows>');
  await openFile(page, 'Reopened.odt', file);
  await expect(page.locator('.writing-filename')).toHaveValue('Reopened');
  for (const label of ['Results', 'Name', 'Score', 'Example', '42', 'Keep', 'remove']) await expect(draft).toContainText(label);
  expect(xml).toContain('text:outline-level="3"');
  expect(xml).toContain('text:style-name="Underline"');
  expect(xml).toContain('text:style-name="Strike"');
});

test('Word chart handles, data, undo and embedded workbook survive save and reopen', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1512, height: 766 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await pick(page, '页边距', '720');
  const word = page.locator('.writing-word-editor');
  const chart = word.locator('.writing-chart');
  const panel = word.locator('.writing-chart-panel');
  const saved = page.locator('.writing-footer [data-saved]');
  const item = (name: string) => word.getByRole('menuitem', { name, exact: true });
  await word.locator('.docx-page').first().click({ position: { x: 110, y: 90 } });
  await item('插入').click();
  await item('图表').hover();
  await item('柱形图').click();
  await expect(chart).toBeVisible();
  await expect(chart.locator('rect[width]:not([y="-9"])')).toHaveCount(12);
  const handles = word.locator('.docx-image-selection-overlay__handle');
  await expect(handles).toHaveCount(8);
  expect(await handles.evaluateAll(nodes => nodes.every(node => node.clientWidth === node.clientHeight))).toBe(true);
  const chartBefore = (await chart.boundingBox())!;
  await word.locator('.writing-word-surface').evaluate((area, box) => {
    area.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true,
      clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, deltaY: -100 * Math.log(.85) }));
  }, chartBefore);
  await expect.poll(async () => (await chart.boundingBox())!.width / chartBefore.width).toBeCloseTo(.85, 2);
  await expect(word.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
  const chartAfter = (await chart.boundingBox())!;
  const outline = (await word.locator('.docx-image-selection-overlay__frame').boundingBox())!;
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(chartAfter[key] - outline[key])).toBeLessThan(1);
  const handle = (await word.getByRole('button', { name: '调整右下角大小' }).boundingBox())!;
  const width = (await chart.boundingBox())!.width;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x - 52, handle.y - 30, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await chart.boundingBox())?.width).toBeLessThan(width - 15);
  const cell = panel.getByLabel('系列 1，类别 1', { exact: true });
  await cell.fill('87');
  await cell.press('Enter');
  await expect(chart.getByText('87', { exact: true })).toBeVisible();
  await expect(saved).toBeVisible();
  await word.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(chart.getByText('87', { exact: true })).toHaveCount(0);
  await word.getByRole('button', { name: '重做', exact: true }).click();
  await expect(chart.getByText('87', { exact: true })).toBeVisible();
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(chart.getByText('87', { exact: true })).toBeVisible();
  await word.locator('.docx-drawing').click();
  await word.getByRole('button', { name: '编辑图表…' }).click();
  await expect(cell).toHaveValue('87');
  await cell.fill('93.5');
  await cell.press('Enter');
  await panel.getByRole('button', { name: '格式', exact: true }).click();
  // Word defines --accent as raw HSL channels, so verify the rendered fill.
  const checked = panel.locator('input[type=checkbox]:checked').first();
  await expect(checked).toHaveCSS('appearance', 'none');
  await expect(checked).toHaveCSS('background-color', await page.locator('html').evaluate(el => getComputedStyle(el).accentColor));
  await panel.getByRole('combobox', { name: '图表类型' }).selectOption('lineMarkers');
  await expect(chart.locator('circle')).toHaveCount(12);
  await page.setViewportSize({ width: 390, height: 790 });
  const frame = word.locator('.docx-image-selection-overlay__frame');
  await expect.poll(async () => {
    const box = await chart.boundingBox(), border = await frame.boundingBox();
    return box && border && Math.abs(box.width - border.width) < 1 && Math.abs(box.x - border.x) < 1;
  }).toBe(true);
  await panel.getByRole('button', { name: '关闭图表窗格' }).click();
  await expect(panel).toBeHidden();
  await page.setViewportSize({ width: 1512, height: 766 });
  await expect(saved).toBeVisible();
  await expect(page.locator('.writing-paged .error')).toHaveCount(0);
  await saveAs(page, 'docx');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const file = info.outputPath('chart.docx');
  await (await pending).saveAs(file);
  const bytes = await readFile(file);
  const parts = unzipSync(bytes);
  expect(strFromU8(parts['word/charts/chart1.xml'])).toContain('<c:v>93.5</c:v>');
  expect(strFromU8(parts['word/charts/_rels/chart1.xml.rels'])).toContain('../embeddings/Workbook1.xlsx');
  const workbook = unzipSync(parts['word/embeddings/Workbook1.xlsx']);
  expect(strFromU8(workbook['xl/worksheets/sheet1.xml'])).toContain('<v>93.5</v>');
  await openFile(page, 'Reopened chart.docx', bytes);
  await expect(chart.locator('circle')).toHaveCount(12);
});

test('keeps Word list continuations after nested items and scene breaks', async ({ page }) => {
  await page.goto('/writing');
  const bytes = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { markdownToHtml } = await import('/src/app/writing/markdown.ts' as string);
    const article = document.createElement('article');
    article.innerHTML = markdownToHtml('1. Alpha\n   - Beta\n\n   Gamma\n\n2. Delta\n\n   ---\n\n   End');
    return Array.from(new Uint8Array(await (await exportOffice(article, 'docx', 'Lists')).arrayBuffer()));
  });
  const xml = strFromU8(unzipSync(Uint8Array.from(bytes))['word/document.xml']);
  const rows = [...xml.matchAll(/<w:p>(.*?)<\/w:p>/gs)].map(([, row]) => ({
    text: [...row.matchAll(/<w:t(?: [^>]*)?>(.*?)<\/w:t>/gs)].map(match => match[1]).join('').trim(),
    list: row.match(/<w:numId w:val="(\d+)"/)?.[1],
  }));
  expect(rows.map(row => row.text)).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta', '* * *', 'End']);
  expect(rows.map(row => !!row.list)).toEqual([true, true, false, true, false, false]);
  expect(rows[0].list).toBe(rows[3].list);
  expect(rows[0].list).not.toBe(rows[1].list);
});

test('exports a Word list starting at zero or a negative number', async ({ page }) => {
  // This regression invokes the source exporter in Chromium, so use the Vite fixture server.
  await page.goto('/writing');
  for (const start of [0, -2]) {
    const bytes = await page.evaluate(async start => {
      const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
      const article = document.createElement('article');
      article.innerHTML = `<ol start="${start}"><li><p>First</p></li><li><p>Second</p></li></ol>`;
      return Array.from(new Uint8Array(await (await exportOffice(article, 'docx', 'Numbered')).arrayBuffer()));
    }, start);
    const word = unzipSync(Uint8Array.from(bytes));
    expect(strFromU8(word['word/numbering.xml'])).toContain(`<w:start w:val="${start}"/>`);
    expect(strFromU8(word['word/document.xml'])).toContain('<w:numPr>');
  }
});

test('reads Word list restarts and signed starts for export and print without changing saved indexes', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { officePackage, importOffice } = await import('/src/app/writing/officeImport.ts' as string);
    const { formattedWordBody, encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const article = document.createElement('article');
    const read = (root: HTMLElement) => [...root.querySelectorAll('ol')].map(list =>
      [list.start, ...[...list.children].map(item => item.firstChild?.textContent)]);
    const cases = [];
    // Previous Markdown indexes simplified signed starts and merged adjacent lists.
    for (const [html, saved] of [
      ['<ol start="0"><li>First</li><li>Second</li></ol>', '1. First\n2. Second'],
      ['<ol start="-2"><li>First</li><li>Second</li></ol>', '1. First\n2. Second'],
      ['<ol><li>First</li><li>Second</li></ol><ol><li>Third</li></ol>', '1. First\n2. Second\n3. Third'],
      ['<ol start="3"><li>First</li><li>Second</li></ol><ol start="7"><li>Third</li><li>Fourth</li></ol>',
        '3. First\n4. Second\n5. Third\n6. Fourth'],
      ['<ol start="3"><li>First<ol start="5"><li>Inner</li></ol><ol start="8"><li>Next</li></ol></li><li>Second</li></ol>'],
    ]) {
      article.innerHTML = html;
      const expected = read(article);
      const bytes = new Uint8Array(await (await exportOffice(article, 'docx', 'Lists')).arrayBuffer());
      const files = officePackage(bytes);
      article.innerHTML = await importOffice(bytes, 'docx');
      const imported = read(article);
      const exported = await formattedWordBody(files);
      const printed = await formattedWordBody(files, true);
      const index = saved ?? await wordMarkdown(files);
      const original = encodeWordSource(bytes);
      const reopened = await currentWord(original, index);
      const edited = await currentWord(original, index.replace('First', 'Edited'), index);
      article.innerHTML = html.replace('First', 'Edited');
      cases.push({ expected, imported, exported: read(exported), printed: read(printed),
        expectedEdit: read(article), edited: read(await formattedWordBody(edited.files)),
        unchanged: encodeWordSource(reopened.bytes) === original });
    }
    return cases;
  });
  for (const item of result) {
    expect(item.imported).toEqual(item.expected);
    expect(item.exported).toEqual(item.expected);
    expect(item.printed).toEqual(item.expected);
    expect(item.edited).toEqual(item.expectedEdit);
    expect(item.unchanged).toBe(true);
  }
});

for (const input of ['wheel', 'pinch', 'gesture']) test(`continuous Word zoom keeps text and its anchor stable during ${input}`, async ({ browser, browserName }) => {
  test.skip(input === 'pinch' && browserName !== 'chromium', 'Synthetic Touch constructor uses Chromium');
  const page = await browser.newPage({ locale: 'zh-CN', hasTouch: input === 'pinch', viewport: { width: input === 'pinch' ? 390 : 1280, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Continuous zoom.docx', await Packer.toBuffer(new Document({
      sections: [{ children: Array.from({ length: 95 }, (_, index) => new Paragraph('Stable line ' + index)) }],
    })));
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.click();
    await page.locator('.writing-zoom [role=option][data-value="1"]').click();
    await expect(zoom).toHaveAttribute('data-value', '1');
    const area = page.locator('.writing-word-surface');
    const second = area.locator('.docx-page').nth(1);
    await second.waitFor();
    const result = await area.evaluate(async (element, input) => {
      const page = element.querySelectorAll('.docx-page')[1];
      element.scrollTop = page.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop + 60;
      const box = element.getBoundingClientRect(), initial = page.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + 185;
      function touch(type: string, ratio: number, cy = y) {
        const points = [-1, 1].map((sign, identifier) => new Touch({ identifier, target: element, clientX: x + sign * 64 * ratio, clientY: cy }));
        const send = (touches: Touch[], changedTouches: Touch[]) =>
          element.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, changedTouches }));
        if (type === 'touchend') {
          send([points[0]], [points[1]]);
          send([], [points[0]]);
        } else send(points, points);
      }
      const gesture = (type: string, scale: number) => element.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { scale }));
      if (input === 'pinch') touch('touchstart', 1);
      if (input === 'gesture') gesture('gesturestart', 1);
      let previous = 1, drift = 0;
      for (const scale of [1.08, 1.16, 1.21, 1.15, 1.10, input === 'pinch' ? 1.1443 : 1.14]) {
        if (input === 'pinch') touch('touchmove', scale);
        else if (input === 'gesture') gesture('gesturechange', scale);
        else element.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, clientX: x, clientY: y, deltaY: -100 * Math.log(scale / previous), bubbles: true, cancelable: true }));
        previous = scale;
        await new Promise(requestAnimationFrame);
        const current = page.getBoundingClientRect();
        drift = Math.max(drift, Math.abs(current.width - initial.width * scale), Math.abs(current.y + (y - initial.y) * scale - y));
      }
      if (input === 'pinch') {
        touch('touchend', previous);
        await new Promise(requestAnimationFrame);
        const before = page.getBoundingClientRect(), cy = y + 52;
        touch('touchstart', 1, cy);
        for (const ratio of [1.12, 1]) {
          touch('touchmove', ratio, cy);
          await new Promise(requestAnimationFrame);
          const current = page.getBoundingClientRect();
          drift = Math.max(drift, Math.abs(current.width - before.width * ratio), Math.abs(current.y + (cy - before.y) * ratio - cy));
        }
      }
      const stable = page === element.querySelectorAll('.docx-page')[1];
      const { x: left, y: top, width } = page.getBoundingClientRect();
      if (input === 'pinch') {
        touch('touchend', 1, y + 52);
        // A transient recenter can disappear before the final bounding-box check.
        const stack = element.querySelector<HTMLElement>('.docx-content-mount')!;
        for (let settled = 0; settled < 4;) {
          await new Promise(requestAnimationFrame);
          const rect = element.querySelectorAll('.docx-page')[1].getBoundingClientRect();
          drift = Math.max(drift, Math.abs(rect.x - left), Math.abs(rect.y - top), Math.abs(rect.width - width));
          if (!stack.style.transform) settled++;
        }
      }
      if (input === 'gesture') gesture('gestureend', previous);
      return { stable, drift, left, top, width };
    }, input);
    expect(result.stable).toBe(true);
    expect(result.drift).toBeLessThan(1);
    await expect(zoom).toHaveAttribute('data-value', '1.14');
    await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
    const final = (await second.boundingBox())!;
    expect(Math.abs(final.width - result.width)).toBeLessThan(1);
    expect(Math.abs(final.y - result.top)).toBeLessThan(1);
    expect(Math.abs(final.x - result.left)).toBeLessThan(1);
    await page.reload();
    await expect(zoom).toHaveAttribute('data-value', '1.14');
    await expect(second).toBeVisible();
    await expect.poll(async () => Math.abs(((await second.boundingBox())?.y ?? Infinity) - final.y)).toBeLessThan(2);
  } finally { await page.close(); }
});

test('Word text stays sharp while a zoom gesture is held', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto(origin + '/writing');
  await openFile(page, 'Zoom clarity.docx', await Packer.toBuffer(new Document({
    sections: [{ children: Array.from({ length: 12 }, () => new Paragraph('A line of text should stay clear as the page grows. '.repeat(3))) }],
  })));
  const zoom = page.locator('.writing-zoom .setting-trigger');
  await zoom.click();
  await page.locator('.writing-zoom [role=option][data-value="0.5"]').click();
  await expect(zoom).toHaveAttribute('data-value', '0.5');
  const area = page.locator('.writing-word-surface');
  const box = (await area.boundingBox())!;
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + 155);
  const gesture = (type: string, scale: number) => area.evaluate(async (node, args) => {
    node.dispatchEvent(Object.assign(new MouseEvent(args.type, { clientX: args.x, clientY: args.y, bubbles: true, cancelable: true }), { scale: args.scale }));
    await new Promise(requestAnimationFrame);
  }, { type, scale, x, y });
  // A clipped screenshot can trigger a new rasterization and hide the blur.
  // Measure edges in the same text area of two full viewport captures.
  const contrast = async () => page.evaluate(async ({ png, x, y }) => {
    const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 180;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 180 - x, 90 - y);
    image.close();
    const pixels = ctx.getImageData(0, 0, 360, 180).data;
    let edges = 0;
    for (let i = 4; i < pixels.length; i += 4) edges += Math.abs(pixels[i] - pixels[i - 4]);
    return edges;
  }, { png: (await page.screenshot({ scale: 'css' })).toString('base64'), x, y });
  await gesture('gesturestart', 1);
  for (const scale of [1.05, 1.2, 1.5, 2, 2.5]) await gesture('gesturechange', scale);
  await expect(zoom).toHaveAttribute('data-value', '1.25');
  const held = await contrast();
  await gesture('gestureend', 2.5);
  await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
  const settled = await contrast();
  expect(settled).toBeGreaterThan(0);
  expect(held / settled).toBeGreaterThan(0.8);
});

test('mobile Word reuses text pages after pinch and maps touches, edits and preset zoom to the same text', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Uses native Chromium touch input');
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openFile(page, 'Touch positions.docx', await Packer.toBuffer(new Document({
      sections: [{ children: Array.from({ length: 240 }, (_, i) => new Paragraph('Writing a sample line to check cursor placement ' + i)) }],
    })));
    const area = page.locator('.writing-word-surface');
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.tap();
    await page.locator('.writing-zoom [role=option][data-value="0.75"]').tap();
    await expect(zoom).toHaveAttribute('data-value', '0.75');
    const sheet = area.locator('.docx-page').nth(2);
    await sheet.scrollIntoViewIfNeeded();
    await expect(sheet.locator('.layout-run-text').first()).toBeAttached();
    const initial = (await sheet.boundingBox())!;
    const original = await sheet.elementHandle();
    const box = (await area.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const pinch = async (from: number, to: number, value: string) => {
      for (const radius of [from, (from + to) / 2, to]) {
        await cdp.send('Input.dispatchTouchEvent', { type: radius === from ? 'touchStart' : 'touchMove',
          touchPoints: [-1, 1].map((sign, id) => ({ id, x: box.x + box.width / 2 + sign * radius, y: box.y + box.height / 2 })) });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(zoom).toHaveAttribute('data-value', value);
      await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
      await expect.poll(async () => (await sheet.boundingBox())!.width / initial.width).toBeCloseTo(Number(value) / .75, 2);
    };
    await pinch(50, 90, '1.35');
    await pinch(90, 40, '0.6');
    await pinch(40, 80, '1.2');
    expect(await original!.evaluate(node => node.isConnected)).toBe(true);
    const point = await sheet.evaluate(node => {
      for (const run of node.querySelectorAll('.layout-run-text')) {
        const text = run.firstChild;
        if (!text || text.nodeType !== Node.TEXT_NODE || !text.textContent?.includes('cursor')) continue;
        const range = new Range();
        range.setStart(text, text.textContent.indexOf('cursor') + 2);
        range.collapse(true);
        const rect = range.getBoundingClientRect();
        if (rect.top > 320 && rect.bottom < 670 && rect.left > 25 && rect.left < innerWidth - 25) {
          return { x: rect.left, y: rect.top + rect.height / 2 };
        }
      }
      throw new Error('No visible text target');
    });
    await page.touchscreen.tap(point.x, point.y);
    const caret = area.locator('[data-docx-caret]');
    await expect(caret).toBeAttached();
    const cursor = (await caret.boundingBox())!;
    expect(Math.abs(cursor.x - point.x)).toBeLessThan(2);
    expect(Math.abs(cursor.y + cursor.height / 2 - point.y)).toBeLessThan(3);
    await page.keyboard.insertText('Z');
    await expect(sheet).toContainText('cuZrsor');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    await zoom.tap();
    await page.locator('.writing-zoom [role=option][data-value="0.75"]').tap();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeCloseTo(initial.width, 0);
    await expect(sheet).toHaveCSS('transform', 'none');
    await page.reload();
    await expect(sheet).toContainText('cuZrsor');
    await expect(zoom).toHaveAttribute('data-value', '0.75');
  } finally { await page.close(); }
});

test('pinching a selected image keeps the file intact and scales its frame, table and page together', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native multi-touch uses the Chromium protocol');
  const page = await browser.newPage({ locale: 'zh-CN', hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  try {
    const data = await readFile('public/icon-192.png');
    await page.goto(origin + '/writing');
    await openFile(page, 'Illustrated.docx', await Packer.toBuffer(new Document({
      footnotes: { 1: { children: [new Paragraph('Footnote')] } },
      sections: [{
        headers: { default: new Header({ children: [new Paragraph('Running head')] }) },
        footers: { default: new Footer({ children: [new Paragraph('Footer')] }) },
        children: Array.from({ length: 5 }, (_, index) => [
          new Paragraph({ pageBreakBefore: index > 0, children: [new TextRun('Mixed page ' + index), ...(index ? [] : [new FootnoteReferenceRun(1)])] }),
          new Table({ width: { size: 100, type: 'pct' }, rows: Array.from({ length: 6 }, (_, row) => new TableRow({
            children: [0, 1, 2].map(col => new TableCell({ children: [new Paragraph(`Cell ${index} ${row} ${col} Mixed 中文 text`)] })),
          })) }),
          new Paragraph({ alignment: 'center', children: [new ImageRun({ data, type: 'png', transformation: { width: 104, height: 84 } })] }),
        ]).flat(),
      }],
    })));
    const area = page.locator('.writing-word-surface');
    const sheet = area.locator('.docx-page').nth(2);
    const image = sheet.locator('.docx-drawing-image');
    const frame = area.locator('.docx-image-selection-overlay__frame');
    const table = sheet.locator('.docx-table,table,.docx-table-fragment').first();
    const zoom = page.locator('.writing-zoom .setting-trigger');
    await zoom.tap();
    await page.locator('.writing-zoom [role=option][data-value="0.75"]').tap();
    await expect(zoom).toHaveAttribute('data-value', '0.75');
    await sheet.scrollIntoViewIfNeeded();
    await sheet.locator('.docx-drawing').click();
    await expect(frame).toBeVisible();
    const original = await image.elementHandle();
    const initial = (await image.boundingBox())!;
    const tableWidth = (await table.boundingBox())!.width;
    const x = initial.x + initial.width / 2, y = initial.y + initial.height / 2;
    const cdp = await page.context().newCDPSession(page);
    // Start directly on the two opposite resize handles.
    for (const ratio of [1, 1.1, 1.3, 1.6]) {
      await cdp.send('Input.dispatchTouchEvent', { type: ratio === 1 ? 'touchStart' : 'touchMove',
        touchPoints: [-1, 1].map((sign, id) => ({ id, x: x + sign * initial.width / 2 * ratio, y })) });
    }
    await expect(zoom).toHaveAttribute('data-value', '1.2');
    const check = async () => {
      const [photo, border, grid] = await Promise.all([image.boundingBox(), frame.boundingBox(), table.boundingBox()]);
      expect(Math.abs(photo!.width - initial.width * 1.6)).toBeLessThan(1);
      expect(Math.abs(grid!.width - tableWidth * 1.6)).toBeLessThan(1);
      for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(photo![key] - border![key])).toBeLessThan(1);
      return photo!;
    };
    const held = await check();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
    const settled = await check();
    expect(Math.abs(settled.y - held.y)).toBeLessThan(1);
    expect(Math.abs(settled.x - held.x)).toBeLessThan(1);
    expect(await original!.evaluate(node => node.isConnected)).toBe(true);
    const cell = table.locator('.layout-run-text').filter({ hasText: 'Mixed' }).nth(4);
    await cell.tap();
    await expect(frame).toBeHidden();
    // Word moves its existing image caret into the cell on the next paint.
    await expect.poll(async () => {
      const [cursor, run] = await Promise.all([sheet.locator('[data-docx-caret]').boundingBox(), cell.boundingBox()]);
      return cursor && run && Math.abs(cursor.y - run.y) < 2 && cursor.x > run.x && cursor.x < run.x + run.width;
    }).toBe(true);
    await page.keyboard.insertText('Z');
    await expect(table).toContainText(/Cell 2 1 1 M\w*Z\w* 中文/);
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    await page.reload();
    await expect(table).toContainText(/Cell 2 1 1 M\w*Z\w* 中文/);
    await expect(image).toBeVisible();
    expect(Math.abs((await image.boundingBox())!.width - settled.width)).toBeLessThan(1);
    // Zoom out past the width of the viewport. Browser scroll clamping must
    // not move the middle sheet or discard the objects under the fingers.
    const view = (await area.boundingBox())!;
    const middle = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
    for (const radius of [120, 100, 85, 60, 48, 32, 25]) {
      await cdp.send('Input.dispatchTouchEvent', { type: radius === 120 ? 'touchStart' : 'touchMove',
        touchPoints: [-1, 1].map((sign, id) => ({ id, x: middle.x + sign * radius, y: middle.y })) });
    }
    await expect(zoom).toHaveAttribute('data-value', '0.25');
    const small = (await sheet.boundingBox())!;
    expect(Math.abs(small.x + small.width / 2 - middle.x)).toBeLessThan(1);
    await expect(image).toBeVisible();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(area.locator('.docx-content-mount')).toHaveCSS('transform', 'none');
    const after = (await sheet.boundingBox())!;
    expect(Math.abs(after.x - small.x)).toBeLessThan(1);
    expect(Math.abs(after.y - small.y)).toBeLessThan(1);
    await expect(table).toContainText(/Cell 2 1 1 M\w*Z\w* 中文/);
    await area.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await expect(area.locator('.docx-page').last()).toContainText('Mixed page 4');
  } finally { await page.close(); }
});
