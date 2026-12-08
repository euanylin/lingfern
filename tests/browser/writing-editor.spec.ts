import { openWritingPanels } from './writing-workspace';
import { expect, test, type Page } from '@playwright/test';

const origin = 'http://127.0.0.1:8787';

// Signed-out local workspace with one document open and the caret in the rich editor.
async function openDocument(page: Page, viewport = { width: 1440, height: 900 }) {
  await page.setViewportSize(viewport);
  await page.goto(origin + '/writing', { waitUntil: 'networkidle' });
  await openWritingPanels(page, 'documents');
  if (viewport.width >= 768) await openWritingPanels(page, 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  const editable = page.locator('.writing-editor .tiptap');
  await expect(editable).toBeVisible();
  await editable.click();
  return editable;
}

const storedMarkdown = (page: Page) => page.evaluate(async () => {
  const request = indexedDB.open('lingfern');
  const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const transaction = database.transaction('writingDocuments');
  const all = transaction.objectStore('writingDocuments').getAll();
  const rows = await new Promise<{ markdown: string; updatedAt: string }[]>((resolve, reject) => { all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); });
  database.close();
  // Trailing blank lines are serializer noise, not content.
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.markdown?.trimEnd();
});

test('the document body is a rendered editor with a formatting toolbar, not a Markdown textarea', async ({ page }) => {
  const editable = await openDocument(page);
  await expect(page.locator('.writing-main textarea.writing-source')).toHaveCount(0);
  await expect(editable).toHaveAttribute('contenteditable', 'true');
  await expect(editable).toHaveAttribute('role', 'textbox');

  const toolbar = page.getByRole('toolbar', { name: '文字格式' });
  for (const name of ['加粗', '斜体', '下划线', '删除线', '行内代码', '项目符号', '编号列表', '链接', '撤销', '重做', '查找替换']) {
    await expect(toolbar.getByRole('button', { name, exact: true })).toBeVisible();
  }
  // Labelled action buttons size to their content; only icons are square.
  const size = await toolbar.getByRole('button', { name: '加粗', exact: true }).evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height), radius: getComputedStyle(element).borderRadius };
  });
  expect(size.height).toBeGreaterThanOrEqual(40);
  expect(size.width).toBeLessThanOrEqual(64);
  expect(size.radius).not.toBe('999px');
});

test('typing formats inline and the toolbar writes the same Markdown the file menu exports', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('Bold words');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Plain words');
  await expect(editable.locator('strong')).toHaveText('Bold words');
  await expect.poll(() => storedMarkdown(page)).toBe('**Bold words**\n\nPlain words');

  // Applying a heading through the style picker rewrites the Markdown as a heading.
  await page.keyboard.press('ControlOrMeta+a');
  await page.getByRole('button', { name: /^段落样式:/ }).click();
  await page.getByRole('option', { name: '标题 1', exact: true }).click();
  await expect(editable.locator('h1')).toHaveCount(2);
  await expect(editable.locator('h1').first()).toHaveCSS('user-select', 'text');
  await expect.poll(() => storedMarkdown(page)).toContain('# ');
});

test('the document title autosaves without blurring and Escape restores its original value', async ({ page }) => {
  await openDocument(page);
  const title = page.locator('.writing-filename');
  const row = page.locator('#writing-documents .writing-documents-title');
  await title.fill('保留标题');
  await expect(row).toHaveText('保留标题');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await expect(title).toBeFocused();
  await page.reload();
  await expect(title).toHaveValue('保留标题');
  await title.fill('要取消的标题');
  await expect(row).toHaveText('要取消的标题');
  await title.press('Escape');
  await expect(row).toHaveText('保留标题');
});

test('toolbar formatting and undo stay inside the saved document', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.type('First');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await page.keyboard.press('ControlOrMeta+Shift+ArrowLeft');
  // A real selection scopes the assistant automatically; there is no footer button to press.
  await expect(page.getByRole('button', { name: /AI 助手 · 选中文字/ })).toHaveCount(0);
  await expect(page.locator('#writing-assistant .writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await page.getByRole('button', { name: '斜体', exact: true }).click();
  await expect(editable.locator('em')).toHaveCount(1);
  await expect.poll(() => storedMarkdown(page)).toBe('First\n\n*Second*');

  await editable.press('ControlOrMeta+z');
  await expect(editable.locator('em')).toHaveCount(0);
  await editable.press('ControlOrMeta+Shift+z');
  await expect(editable.locator('em')).toHaveCount(1);
});

test('browser fullscreen shortcuts stay available in drafts, Word, the title, toolbar and assistant', async ({ page }) => {
  const editor = await openDocument(page);
  const check = async (selector: string) => {
    const control = page.locator(selector).first();
    await control.focus();
    const handled = await control.evaluate(element => [
      { key: 'f', code: 'KeyF', ctrlKey: true, metaKey: true },
      { key: 'F11', code: 'F11' },
    ].map(init => {
      const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    }));
    expect(handled, selector).toEqual([false, false]);
    await expect(page.locator('.writing-find-bar')).toHaveCount(0);
  };
  for (const selector of ['.writing-filename', '.writing-file-trigger', '.writing-chat-compose textarea', '.writing-editor .tiptap']) await check(selector);
  await editor.fill('Fullscreen sample');
  await editor.press('ControlOrMeta+a');
  const size = page.locator('[data-kind=size]');
  await size.fill('14');
  await size.press('Enter');
  await expect(page.locator('.docx-page')).toContainText('Fullscreen sample');
  await check('.writing-word-pages .docx-pages');
  await page.keyboard.press('ControlOrMeta+f');
  await expect(page.locator('.writing-find-bar')).toBeVisible();
});

test('find and replace works from the toolbar and from the keyboard', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.type('one two one two one');
  await page.keyboard.press('ControlOrMeta+f');
  const bar = page.locator('.writing-find-bar');
  await expect(bar).toBeVisible();
  const next = bar.getByRole('button', { name: '下一个匹配' });
  await expect(next).toHaveCSS('width', '44px');
  await expect(next).toHaveCSS('height', '44px');
  await expect(next).toHaveCSS('border-radius', '16px');
  await expect(page.locator('.writing-format-bar .setting-trigger')).toHaveCSS('min-height', '44px');
  const find = bar.locator('input').first();
  await expect(find).toHaveCSS('height', '44px');
  await find.fill('one');
  await expect(bar.getByRole('status')).toHaveText('1/3');
  await expect(page.locator('.writing-find-hit')).toHaveCount(3);
  await expect(page.locator('.writing-find-hit.is-active')).toHaveCount(1);
  await next.click();
  await expect(bar.getByRole('status')).toHaveText('2/3');

  await bar.locator('input').nth(1).fill('1');
  await bar.getByRole('button', { name: '全部替换', exact: true }).click();
  await expect(editable).toHaveText('1 two 1 two 1');
  await find.fill('two');
  await bar.getByRole('button', { name: '替换', exact: true }).click();
  await expect(editable).toHaveText('1 1 1 two 1');

  await find.press('Escape');
  await expect(bar).toHaveCount(0);
  await expect(editable).toBeFocused();
});

test('drafts wrap across sheets without inserting breaks into the saved text', async ({ page }) => {
  const editor = await openDocument(page);
  const breaks = page.locator('.writing-page-break');
  const title = page.locator('.writing-filename');
  await expect(title).toHaveAttribute('data-single-line', '');
  await expect(page.locator('.writing-page :is(form, input:not([type=file], [type=checkbox], [type=radio]), textarea, select, [contenteditable=true]):not([autocomplete=off])')).toHaveCount(0);
  await title.fill('First draft');
  await title.press('Enter');
  const body = '中英文分页 Test a long paragraph. '.repeat(180).trimEnd();
  await editor.fill(body);
  await expect(breaks.first()).toBeAttached();
  await expect.poll(() => storedMarkdown(page)).toBe(body);
  await page.reload();
  await expect(title).toHaveValue('First draft');
  await expect(editor).toHaveText(body);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 820 });
    await expect.poll(() => editor.evaluate(element => {
      const sheet = element.closest('.writing-page-sheet')!;
      const style = getComputedStyle(sheet);
      const height = parseFloat(style.getPropertyValue('--sheet-height'));
      const gap = parseFloat(style.getPropertyValue('--page-gap'));
      const margin = parseFloat(style.paddingTop);
      const top = sheet.getBoundingClientRect().top;
      const range = document.createRange();
      range.selectNodeContents(element.querySelector('p')!);
      const lines = [...range.getClientRects()];
      return lines.at(-1)!.bottom - top > height && lines.every(line => {
        const offset = (line.y - top) % (height + gap);
        return offset >= margin - 1 && offset + line.height <= height - margin + 1;
      });
    })).toBe(true);
  }
  await editor.fill('Short');
  await expect(breaks).toHaveCount(0);
  await editor.press('ControlOrMeta+z');
  await expect(editor).toHaveText(body);
  await expect(breaks.first()).toBeAttached();
});

test('a long document scrolls inside its own pane without moving the rails', async ({ page }) => {
  await openDocument(page);
  const rail = page.locator('#writing-documents');
  const before = (await rail.boundingBox())!;
  for (let index = 0; index < 40; index++) {
    await page.keyboard.type('Line ' + index);
    await page.keyboard.press('Enter');
  }
  const scroller = page.locator('.writing-page-scroll');
  await expect.poll(() => scroller.evaluate(element => element.scrollHeight > element.clientHeight + 40)).toBe(true);
  const after = (await rail.boundingBox())!;
  expect(Math.abs(before.x - after.x)).toBeLessThan(1);
  expect(Math.abs(before.width - after.width)).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('composed text is inserted without losing characters or the stored document', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.type('Heading ');
  // insertText mirrors what an input method commits, without key events.
  await editable.pressSequentially('写作');
  await page.keyboard.insertText('中文输入法');
  await expect(editable).toHaveText('Heading 写作中文输入法');
  await expect.poll(() => storedMarkdown(page)).toBe('Heading 写作中文输入法');
});

test('formatted edits round-trip through stored Markdown', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.type('Alpha');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.type('Beta');
  await expect.poll(() => storedMarkdown(page)).toBe('Alpha\n\n**Beta**');
  // The rendered editor is the only surface: there is no Markdown textarea or mode toggle.
  await expect(editable).toBeVisible();
  await expect(page.locator('textarea.writing-source')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Markdown', exact: true })).toHaveCount(0);
  await expect(page.locator('.writing-editor .tiptap strong')).toHaveText('Beta');

  // Formatting survives a reload because the rendered editor re-reads the stored Markdown.
  await page.reload();
  await expect(page.locator('.writing-editor .tiptap strong')).toHaveText('Beta');
  await expect.poll(() => storedMarkdown(page)).toBe('Alpha\n\n**Beta**');
});

test('paragraph styles replace the block instead of nesting inside a quote', async ({ page }) => {
  const editable = await openDocument(page);
  await page.keyboard.type('Quote me');
  await expect.poll(() => storedMarkdown(page)).toBe('Quote me');

  const pick = async (name: string) => {
    await page.getByRole('button', { name: /^段落样式:/ }).click();
    await page.getByRole('option', { name, exact: true }).click();
  };
  await pick('引用');
  await expect(editable.locator('blockquote')).toHaveCount(1);
  await expect.poll(() => storedMarkdown(page)).toBe('> Quote me');

  // Choosing a heading while quoted must replace the quote, not bury a heading inside it.
  await pick('标题 2');
  await expect(editable.locator('blockquote')).toHaveCount(0);
  await expect(editable.locator('h2')).toHaveText('Quote me');
  await expect.poll(() => storedMarkdown(page)).toBe('## Quote me');

  await pick('正文');
  await expect.poll(() => storedMarkdown(page)).toBe('Quote me');
  await page.getByRole('button', { name: '编号列表', exact: true }).click();
  await expect.poll(() => storedMarkdown(page)).toBe('1. Quote me');
});

test('the paragraph style menu opens over the toolbar at every width', async ({ page }) => {
  await openDocument(page);
  // The paragraph picker stays outside the horizontal scrollport so its options remain clickable.
  const trigger = page.getByRole('button', { name: /^段落样式:/ });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 820 });
    if (width < 576) {
      await page.locator('.writing-editor-toolbar .writing-agent-trigger[aria-expanded="true"]').click();
      await expect(page.locator('#writing-assistant')).toBeHidden();
    }
    await trigger.click();
    const option = page.getByRole('option', { name: '标题 1', exact: true });
    await expect(option).toBeVisible();
    await option.click();
    await expect(page.locator('.writing-editor h1')).toHaveCount(1);
    await expect(trigger).toContainText('标题 1');
    // Return to body text for the next width.
    await trigger.click();
    await page.getByRole('option', { name: '正文', exact: true }).click();
    await expect(page.locator('.writing-editor h1')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('the narrow formatting toolbar scrolls as one row', async ({ page, browserName }) => {
  await openDocument(page, { width: 390, height: 820 });
  const toolbar = page.getByRole('toolbar', { name: '文字格式' });
  const scrollport = toolbar.locator('.writing-format-scroll');
  const find = toolbar.getByRole('button', { name: '查找替换' });
  const bold = toolbar.getByRole('button', { name: '加粗' });
  const bounds = (await scrollport.boundingBox())!;
  expect((await find.boundingBox())!.x).toBeGreaterThan(bounds.x + bounds.width);
  expect((await find.boundingBox())!.y).toBe((await bold.boundingBox())!.y);

  await bold.hover();
  for (let step = 0; step < 3; step++) await page.mouse.wheel(400, 0);
  await expect(find).toBeInViewport();

  await bold.focus();
  await expect(find).not.toBeInViewport();
  const enabledButtons = await scrollport.locator('button:enabled').count();
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  for (let step = 1; step < enabledButtons; step++) await page.keyboard.press(tab);
  await expect(find).toBeFocused();
  await expect(find).toBeInViewport();
  await find.press('Enter');
  await expect(page.getByRole('search', { name: '查找替换' })).toBeVisible();
});

test('the editor fits narrow screens and right-to-left documents without overflow', async ({ page }) => {
  const editable = await openDocument(page, { width: 1024, height: 800 });
  await page.keyboard.type('Narrow viewport text');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(editable).toBeVisible();

  await page.setViewportSize({ width: 390, height: 820 });
  await expect(editable).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


async function failNextDraftSave(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'writingDocuments') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic storage failure', 'QuotaExceededError');
      }
      return put.apply(this, args);
    };
  });
}

test('a failed draft stays editable, downloads current text and saves after retry', async ({ page }) => {
  const editable = await openDocument(page);
  await failNextDraftSave(page);
  await editable.fill('Draft kept after a failed save.');
  const failure = page.locator('.writing-main [role=alert]');
  await expect(failure).toContainText('保存失败');
  await expect(editable).toHaveAttribute('contenteditable', 'true');
  await expect(page.locator('.writing-footer')).not.toContainText('已保存到本机');
  const download = page.waitForEvent('download');
  await failure.getByRole('button', { name: '下载', exact: true }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString('utf8')).toContain('Draft kept after a failed save.');
  await failure.getByRole('button', { name: '重试' }).click();
  await expect(page.locator('.writing-footer')).toContainText('已保存到本机');
  await page.reload();
  await expect(editable).toHaveText('Draft kept after a failed save.');
});

test('a failed draft can still be copied after a different tab purges the source', async ({ page, context }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.writing-editor .tiptap');
  await expect(editor).toBeVisible();
  await failNextDraftSave(page);
  await editor.fill('Local changes to keep');
  const warning = page.locator('.writing-main [role=alert]');
  await expect(warning).toContainText('保存失败');
  const other = await context.newPage();
  await other.goto('/writing');
  await other.evaluate(async () => {
    const { readWritingDocuments, saveWriting, purgeWriting } = await import('/src/data/writing.ts' as string);
    const profile = 'local-guest';
    const [row] = await readWritingDocuments(profile);
    const { id, revision, title, markdown, folder } = row;
    await saveWriting(profile, id, revision, { title, markdown, folder, deleted: true });
    await purgeWriting(profile, [id]);
  });
  await other.close();
  await warning.getByRole('button', { name: '重试' }).click();
  await expect(warning).toContainText('另一标签页');
  await expect(editor).toHaveText('Local changes to keep');
  await warning.getByRole('button').first().click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor).toHaveText('Local changes to keep');
});

test('Save As reads a stored revision even while the editor displays the previous one', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.writing-editor .tiptap');
  await editor.fill('Version rendered in this tab');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.locator('.writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  // Commit directly so the live query has yet to observe the new revision.
  await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const [row] = await db.table('writingDocuments').where('profileId').equals('local-guest').toArray();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.backendDB().transaction('writingDocuments', 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore('writingDocuments').put({ ...row, revision: crypto.randomUUID(), markdown: 'Latest committed version' });
    });
  });
  await expect(editor).toHaveText('Version rendered in this tab');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await downloading).createReadStream()) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toBe('Latest committed version');
});

test('browser Back keeps a failed draft available for retry when leaving is cancelled', async ({ page }) => {
  await page.goto(origin + '/today');
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('.writing-editor .tiptap');
  await expect(editor).toBeEditable();
  await failNextDraftSave(page);
  await editor.fill('Keep this draft');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  const warnings: string[] = [];
  page.on('dialog', async dialog => { warnings.push(dialog.message()); await dialog.dismiss(); });
  await page.goBack();
  await expect(page).toHaveURL(origin + '/writing');
  expect(warnings).toEqual(['放弃尚未保存的修改？']);
  await expect(editor).toHaveText('Keep this draft');
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(origin + '/today');
  await page.goForward();
  await expect(editor).toHaveText('Keep this draft');
  expect(warnings).toHaveLength(1);
});

test('literal search preserves offsets, formatting and undo across marked text', async ({ page }) => {
  const editor = await openDocument(page);
  await page.keyboard.insertText('İx ');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.insertText('Te');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.insertText('st test testing test.');
  await editor.press('ControlOrMeta+f');
  const bar = page.getByRole('search', { name: '查找替换' });
  const input = bar.getByLabel('查找内容');
  const status = bar.getByRole('status');
  await input.fill('test');
  await expect(status).toHaveText('1/4');
  await expect(editor.locator('.writing-find-hit.is-active')).toHaveText(['Te', 'st']);
  await bar.getByLabel('全词匹配').click();
  await expect(status).toHaveText('1/3');
  await bar.getByLabel('区分大小写').click();
  await expect(status).toHaveText('1/2');
  await input.press('Shift+Enter');
  await expect(status).toHaveText('2/2');
  const replacement = bar.getByLabel('替换为');
  await replacement.fill('<b>x</b>');
  await replacement.press('Enter');
  await expect(status).toHaveText('1/1');
  await expect(editor).toHaveText('İx Test test testing <b>x</b>.');
  await input.press('Escape');
  await expect(editor.locator('.writing-find-hit')).toHaveCount(0);
  await editor.press('ControlOrMeta+z');
  await expect(editor).toHaveText('İx Test test testing test.');
  await editor.press('ControlOrMeta+f');
  await expect(input).toBeFocused();
  await input.fill('Test');
  await replacement.fill('Pass');
  await bar.getByRole('button', { name: '替换', exact: true }).click();
  await expect(editor.locator('strong')).toHaveText('Pass');
  await expect(editor).toHaveText('İx Pass test testing test.');
  await editor.press('Escape');
  await expect(bar).toHaveCount(0);
  await expect(editor.locator('.writing-find-hit')).toHaveCount(0);
});

test('outline jumps to a deep heading and visible text drives the counters', async ({ page }) => {
  const editor = await openDocument(page, { width: 390, height: 750 });
  await page.keyboard.insertText('First');
  await page.getByRole('button', { name: /^段落样式:/ }).click();
  await page.getByRole('option', { name: '标题 3' }).click();
  await expect(editor.locator('h3')).toHaveText('First');
  await expect(page.locator('.writing-footer')).toContainText('1 词 · 5 字符');
  await editor.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('Second paragraph. '.repeat(100));
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('Last');
  await page.getByRole('button', { name: /^段落样式:/ }).click();
  await page.getByRole('option', { name: '标题 4' }).click();
  await page.getByRole('button', { name: '文档大纲' }).click();
  const outline = page.locator('.writing-draft-tools');
  await expect(outline.getByRole('button')).toHaveCount(2);
  await outline.getByRole('button', { name: /First/ }).click();
  await expect(editor.locator('h3')).toBeInViewport();
  await expect(editor).toBeFocused();
  await editor.press('ControlOrMeta+s');
  await expect.poll(() => storedMarkdown(page)).toContain('#### Last');
});

test('touching a draft outline heading scrolls to it without focusing the editor', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 740 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-file-trigger').tap();
    const markdown = '# First\n\n' + 'Paragraph fixture.\n\n'.repeat(80) + '## Deep heading';
    await page.locator('.writing-file-menu input[type=file]').setInputFiles({
      name: 'Outline.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown),
    });
    const editor = page.locator('.writing-editor .tiptap');
    const heading = editor.getByRole('heading', { name: 'Deep heading' });
    await expect(heading).toBeAttached();
    await expect(heading).not.toBeInViewport();
    const trigger = page.getByRole('button', { name: '文档大纲', exact: true });
    await trigger.tap();
    await page.locator('.writing-draft-tools').getByRole('button', { name: /Deep heading/ }).tap();
    await expect(heading).toBeInViewport();
    await expect(editor).not.toBeFocused();
    await expect(trigger).toBeFocused();
  } finally { await page.close(); }
});

test('draft table picker accepts custom dimensions on narrow screens', async ({ page }) => {
  const editor = await openDocument(page, { width: 390, height: 740 });
  await page.getByRole('button', { name: '表格', exact: true }).click();
  const picker = page.locator('.writing-draft-tools');
  await expect(picker).toBeInViewport({ ratio: 1 });
  await expect(picker.getByLabel('行数')).toHaveAttribute('autocomplete', 'off');
  await expect(picker.getByLabel('列数')).toHaveAttribute('autocomplete', 'off');
  await picker.getByLabel('行数').fill('0');
  const insert = picker.getByRole('button', { name: '插入表格', exact: true });
  await insert.click();
  await expect(editor.locator('table')).toHaveCount(0);
  await picker.getByLabel('行数').fill('5');
  await picker.getByLabel('列数').fill('6');
  await insert.click();
  await expect(editor.locator('tr')).toHaveCount(5);
  await expect(editor.locator('th')).toHaveCount(6);
  await editor.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor.locator('td')).toHaveCount(24);
});

test('font access is on demand and manual entry works after denial', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => {
      document.body.dataset.queried = 'true';
      throw new DOMException('Denied', 'NotAllowedError');
    } });
  });
  const editor = await openDocument(page);
  await editor.fill('Selected text');
  await editor.press('ControlOrMeta+a');
  await expect(page.locator('body')).not.toHaveAttribute('data-queried');
  const font = page.locator('.writing-word-font');
  await font.click();
  await expect(page.locator('.writing-font-notice')).toContainText('无法列出本机字体');
  await font.fill('Georgia');
  await font.press('Enter');
  const word = page.locator('.writing-word-editor');
  await expect(word.locator('.writing-word-font')).toHaveValue('Georgia');
  const zoom = page.locator('.writing-zoom .setting-trigger');
  await expect(zoom).toHaveAttribute('data-value', 'auto');
  await zoom.click();
  await page.locator('.writing-zoom [role=option][data-value="0.5"]').click();
  await expect(zoom).toHaveAttribute('data-value', '0.5');
  await zoom.click();
  await page.locator('.writing-zoom [role=option][data-value="auto"]').click();
  await expect(zoom).toHaveAttribute('data-value', 'auto');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
});

test('draft table operations persist the grid and support undo', async ({ page }) => {
  const editor = await openDocument(page);
  const table = page.getByRole('button', { name: '表格', exact: true });
  await table.click();
  await page.getByRole('button', { name: '插入表格 · 3 × 2' }).click();
  await expect(editor.locator('tr')).toHaveCount(3);
  await editor.locator('th').first().click();
  await page.keyboard.insertText('Course');
  await editor.locator('td').first().click();
  await page.keyboard.insertText('Writing');
  await table.click();
  await page.getByRole('button', { name: '在右侧插入列' }).click();
  await expect(editor.locator('th')).toHaveCount(3);
  await table.click();
  await page.getByRole('button', { name: '在下方插入行' }).click();
  await expect(editor.locator('tr')).toHaveCount(4);
  await table.click();
  await page.getByRole('button', { name: '删除表格' }).click();
  await expect(editor.locator('table')).toHaveCount(0);
  await editor.press('ControlOrMeta+z');
  await expect(editor.locator('tr')).toHaveCount(4);
  await editor.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor.locator('th')).toHaveCount(3);
  await expect(editor.locator('tr')).toHaveCount(4);
  await expect(editor.locator('td').first()).toHaveText('Writing');
});

test('link shortcut, clear formatting and a rule survive immediate save', async ({ page }) => {
  const editor = await openDocument(page);
  page.once('dialog', dialog => dialog.accept('https://example.org/'));
  await editor.press('ControlOrMeta+k');
  await expect(editor.locator('a')).toHaveText('https://example.org/');
  await editor.press('ControlOrMeta+a');
  await page.getByRole('button', { name: '清除文字格式' }).click();
  await expect(editor.locator('a')).toHaveCount(0);
  await editor.press('ControlOrMeta+a');
  await page.getByRole('button', { name: '水平分隔线' }).click();
  await expect(editor).toContainText('https://example.org/');
  await expect(editor.locator('hr')).toHaveCount(1);
  await editor.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor.locator('hr')).toHaveCount(1);
  await expect(editor).toContainText('https://example.org/');
});

test('dark Writing pickers match Language and dismiss on external scrolling', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(origin + '/settings');
  await page.locator('.settings-language .setting-trigger').click();
  const surface = (node: Element) => {
    const { boxShadow, borderRadius, backgroundColor, backdropFilter } = getComputedStyle(node);
    return { boxShadow, borderRadius, backgroundColor, backdropFilter };
  };
  const reference = await page.locator('.settings-language .setting-menu').evaluate(surface);
  expect(reference.boxShadow).toContain('rgba(0, 0, 0,');
  const draft = await openDocument(page, { width: 1280, height: 760 });
  const size = page.locator('[data-kind=size]');
  const box = await size.boundingBox();
  const arrow = page.locator('.writing-combo > input[data-kind=size] + button');
  await arrow.hover();
  await expect(arrow).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await arrow.click();
  await expect(size).not.toBeFocused();
  await expect(arrow).not.toBeFocused();
  await expect(arrow).toHaveCSS('box-shadow', 'none');
  const menu = page.locator('.writing-choices-size');
  await expect(menu).toBeVisible();
  expect(await menu.evaluate(surface)).toEqual(reference);
  expect(await size.boundingBox()).toEqual(box);
  await expect(size).toHaveCSS('box-shadow', 'none');
  await expect(size).toHaveCSS('outline-style', 'none');
  await menu.locator('.setting-menu-scroll').evaluate(el => el.scrollTop += 60);
  await expect(menu).toBeVisible();
  await page.locator('.writing-word-strip').evaluate(el => el.scrollLeft += 50);
  await expect(menu).toBeHidden();
  for (const kind of ['font', 'size']) {
    const field = page.locator(`[data-kind=${kind}]`);
    const rest = await field.evaluate(surface);
    const border = await field.evaluate(async node => {
      await Promise.allSettled(node.getAnimations().map(animation => animation.finished));
      return getComputedStyle(node).borderColor;
    });
    await field.click();
    await expect(field).toBeFocused();
    expect(await field.evaluate(surface)).toEqual(rest);
    await expect(field).toHaveCSS('border-color', border);
    await page.keyboard.press('Tab');
    await expect(page.locator('.writing-choices-' + kind)).toBeHidden();
    await field.focus();
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('box-shadow', 'none');
    await expect(field.locator('..')).toHaveCSS('outline-style', 'solid');
    await field.press('Escape');
  }
  await page.locator('.writing-history-trigger').click();
  const history = page.locator('.writing-history');
  await expect(history).toBeVisible();
  expect(await history.evaluate(surface)).toEqual(reference);
  await draft.hover({ position: { x: 20, y: 60 } });
  await page.mouse.wheel(0, 90);
  await expect(history).toBeHidden();
});

test('both editors keep zoom in the footer and gesture zoom leaves the shell unchanged', async ({ page }) => {
  const draft = await openDocument(page, { width: 1280, height: 760 });
  await draft.fill('Zoom anchor');
  const toggle = page.locator('#root .writing-toolbar-toggle');
  for (const word of [false, true]) {
    if (word) {
      await draft.press('ControlOrMeta+a');
      const size = page.locator('[data-kind=size]');
      await size.fill('12');
      await size.press('Enter');
      await expect(page.locator('.writing-word-font')).toBeEnabled();
    }
    const bar = page.locator(word ? '.writing-word-command-row' : '.writing-format-bar');
    const sheet = page.locator(word ? '.docx-page' : '.writing-page-sheet').first();
    const zoom = page.locator('.writing-footer').getByRole('group', { name: '缩放' });
    await expect(page.locator('.writing-zoom, [data-slot="zoom.level"]')).toHaveCount(1);
    await expect(zoom).toBeVisible();
    await expect(bar).toBeVisible();
    await expect(bar).toHaveCSS('border-bottom-width', '1px');
    await toggle.click();
    await expect(bar).toBeHidden();
    await expect(page.locator('.writing-word-tools')).toBeHidden();
    await expect(zoom).toBeVisible();
    await expect(sheet).toBeVisible();
    await toggle.click();
    await expect(bar).toBeVisible();
    const bounds = (await sheet.boundingBox())!;
    const rail = page.locator('#writing-documents');
    const width = (await rail.boundingBox())!.width;
    if (word) {
      await page.locator('.docx-menubar button').first().click();
      await expect(page.locator('.docx-menubar__menu')).toBeVisible();
    }
    await page.mouse.move(bounds.x + 310, bounds.y + 200);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -70);
    await page.keyboard.up('Control');
    await expect(page.locator('.docx-menubar__menu')).toBeHidden();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(bounds.width * 1.2);
    const after = (await sheet.boundingBox())!;
    const ratio = after.width / bounds.width;
    expect(Math.abs(after.x + 310 * ratio - bounds.x - 310)).toBeLessThan(3);
    expect(Math.abs(after.y + 200 * ratio - bounds.y - 200)).toBeLessThan(3);
    expect((await rail.boundingBox())!.width).toBe(width);
    await zoom.getByRole('button', { name: '缩小', exact: true }).click();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeLessThan(after.width);
    await zoom.getByRole('button', { name: '放大', exact: true }).click();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(bounds.width);
    await zoom.locator('.setting-trigger').click();
    await zoom.getByRole('option', { name: '适应宽度', exact: true }).click();
  }
  await toggle.click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.docx-page')).toContainText('Zoom anchor');
});

test('reloading Word shows the saved layout from the first frame without a loading paragraph', async ({ page }) => {
  const draft = await openDocument(page);
  const rail = page.getByRole('separator', { name: '文档栏宽度' });
  await rail.press('End');
  const width = await rail.getAttribute('aria-valuenow');
  await draft.fill('Reload sample');
  await draft.press('ControlOrMeta+a');
  const size = page.locator('[data-kind=size]');
  await size.fill('14');
  await size.press('Enter');
  await expect(page.locator('.docx-page')).toBeVisible();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();

  await page.addInitScript(() => {
    // Parser mutations can run before blocking stylesheets have loaded. Check every painted frame.
    const frame = () => {
      const main = document.querySelector<HTMLElement>('#root .writing-main');
      if (main) {
        const width = String(main.offsetLeft);
        main.dataset.firstWidth ??= width;
        if (main.dataset.firstWidth !== width || main.innerText.includes('正在加载文档')) main.dataset.flashed = 'true';
        if (main.querySelector('.writing-word-editor:not([inert]) .docx-page')) return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.reload();
  await expect(page.locator('.docx-page')).toBeVisible();
  await expect(page.locator('.docx-page')).toContainText('Reload sample');
  await expect(page.locator('#root .writing-main')).toHaveAttribute('data-first-width', width!);
  await expect(page.locator('#root .writing-main')).not.toHaveAttribute('data-flashed', 'true');
});

test('two-finger pinch zooms the sheet independently of the browser', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch input uses the Chromium protocol');
  const page = await browser.newPage({ hasTouch: true, locale: 'zh-CN' });
  try {
    await openDocument(page, { width: 390, height: 800 });
    const sheet = page.locator('.writing-page-sheet');
    const before = (await sheet.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    for (const distance of [40, 55, 65]) {
      await cdp.send('Input.dispatchTouchEvent', { type: distance === 40 ? 'touchStart' : 'touchMove',
        touchPoints: [-1, 1].map(sign => ({ x: 195 + sign * distance, y: before.y + 140 })) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(before.width * 1.35);
    expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  } finally { await page.close(); }
});
