import { dropOn, failNextDocumentWrite, openWritingPanels, replaceWritingText } from './writing-workspace';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

const origin = 'http://127.0.0.1:8787';
const leaveWarning = '离开后，系统可能继续保存，但未保存的修改可能丢失。确定离开吗？';

async function openDocument(page: Page, viewport = { width: 1440, height: 900 }) {
  await page.setViewportSize(viewport);
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toBeEditable();
  if (viewport.width >= 768) await openWritingPanels(page, 'documents', 'assistant');
  return editor;
}

async function savedBody(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open('lingfern');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const read = db.transaction('writingDocuments').objectStore('writingDocuments').getAll();
    db.close();
    return new Promise<{ revision: string; markdown: string; packaged: boolean }>((resolve, reject) => {
      read.onsuccess = () => {
        const [row] = read.result;
        resolve({ revision: row.revision, markdown: row.markdown, packaged: Boolean(row.docx) });
      };
      read.onerror = () => reject(read.error);
    });
  });
}

for (const width of [390, 698, 1440]) {
  test('blank documents open directly in the paginated editor at ' + width + 'px', async ({ page }) => {
    await page.emulateMedia({ colorScheme: width === 698 ? 'dark' : 'light' });
    await page.addInitScript(() => {
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          const legacy = '.writing-format-bar, .writing-draft-color, .tiptap';
          if (node instanceof Element && (node.matches(legacy) || node.querySelector(legacy))) {
            document.documentElement.dataset.legacyEditor = 'true';
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.setViewportSize({ width, height: 772 });
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').click();
    const editor = page.locator('#root .docx-pages');
    const check = async () => {
      await expect(editor).toBeEditable();
      await expect(page.locator('#root .writing-word-menu')).toBeVisible();
      await expect(page.locator('#root .writing-word-command-row')).toBeVisible();
      await expect(page.locator('html')).not.toHaveAttribute('data-legacy-editor', 'true');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await check();
    const blank = await savedBody(page);
    expect(blank).toMatchObject({ markdown: '', packaged: false });
    const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname));
    expect(scripts.some(path => /\/NativeWord-[^/]+\.js$/.test(path))).toBe(true);
    expect(scripts.filter(path => /\/(?:markdown|formats|Assistant)-[^/]+\.js$/.test(path))).toEqual([]);
    await page.reload();
    await check();
    expect(await savedBody(page)).toEqual(blank);
    await page.goto(origin + '/today');
    await page.goto(origin + '/writing');
    await check();
    await editor.locator('.docx-page').first().click({ position: { x: 86, y: 90 } });
    await page.keyboard.insertText('First edit 首次输入');
    await expect(editor).toContainText('First edit 首次输入');
    await expect.poll(() => savedBody(page)).toMatchObject({ packaged: true, markdown: expect.stringContaining('First edit 首次输入') });
    await page.reload();
    await check();
    await expect(editor).toContainText('First edit 首次输入');
    expect(await page.pageErrors()).toEqual([]);
  });
}

test('unrepresentable Markdown stays intact on open, retry and download', async ({ page }) => {
  await page.goto(origin + '/writing');
  const markdown = 'Visible text\n\n<!-- preserve this note -->';
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input[type=file]').setInputFiles({
    name: 'Original.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown),
  });
  const preview = page.locator('.writing-source-preview');
  await expect(preview.locator('pre')).toHaveText(markdown);
  const original = await savedBody(page);
  await preview.getByRole('button', { name: '重试' }).click();
  await expect(preview.getByRole('alert')).toContainText('只读');
  await expect(page.locator('.writing-main [contenteditable=true]')).toHaveCount(0);
  const downloading = page.waitForEvent('download');
  await preview.getByRole('button', { name: /Markdown/ }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await downloading).createReadStream()) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toEqual(markdown);
  expect(await savedBody(page)).toEqual(original);
});

test('typing, inline formatting and undo survive a save and reload', async ({ page }) => {
  const editor = await openDocument(page);
  await replaceWritingText(page, 'Mixed 中文');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+b');
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('**Mixed 中文**');
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Mixed 中文');
  await page.reload();
  await expect(editor).toHaveText('Mixed 中文');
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

async function editFromPeer(page: Page, patch: { title?: string; markdown?: string }) {
  return page.evaluate(async patch => {
    const { readWritingDocuments, saveWriting } = await import('/src/data/writing.ts' as string) as typeof import('../../src/data/writing');
    const { writingFields } = await import('/src/shared/writing.ts' as string) as typeof import('../../src/shared/writing');
    const [row] = await readWritingDocuments('local-guest');
    const saved = await saveWriting('local-guest', row.id, row.revision, { ...writingFields(row), ...patch }, false, 'sync');
    return saved.revision;
  }, patch);
}

async function openTitleFields(page: Page) {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents');
  const title = page.locator('.writing-filename');
  const row = page.locator('#writing-documents .writing-documents-title');
  await title.fill('Original');
  await title.press('Enter');
  await expect(row).toHaveText('Original');
  const more = page.locator('.writing-documents-more');
  const rename = page.getByRole('textbox', { name: '重命名', exact: true });
  const openRename = async () => {
    await more.press('Enter');
    await page.getByRole('menuitem', { name: '重命名', exact: true }).press('Enter');
    await expect(rename).toBeFocused();
  };
  return { title, row, more, rename, openRename };
}

test('Escape respects a newer document title before and after a local autosave', async ({ page }) => {
  const { title, row } = await openTitleFields(page);
  for (const [index, peer] of ['First peer title', 'Second peer title'].entries()) {
    await title.focus();
    if (index) {
      await title.fill('Local autosave');
      await expect(row).toHaveText('Local autosave');
    }
    const revision = await editFromPeer(page, { title: peer });
    await expect(row).toHaveText(peer);
    await expect(title).toBeFocused();
    await title.press('Escape');
    await expect(title).not.toBeFocused();
    await expect(title).toHaveValue(peer);
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    expect((await savedBody(page)).revision).toBe(revision);
  }
});

test('both document title fields preserve newer body edits when cancelling or submitting', async ({ page }) => {
  const { title, row, more, rename, openRename } = await openTitleFields(page);
  const editor = page.locator('#root .docx-pages');
  await title.fill('Local autosave');
  await expect(row).toHaveText('Local autosave');
  await editFromPeer(page, { markdown: 'First peer body' });
  await expect(editor).toHaveText('First peer body');
  await expect(title).toBeFocused();
  await title.press('Escape');
  await expect(row).toHaveText('Original');
  expect((await savedBody(page)).markdown).toBe('First peer body');

  await openRename();
  await rename.fill('Submitted');
  await editFromPeer(page, { markdown: 'Second peer body' });
  await expect(editor).toHaveText('Second peer body');
  await expect(rename).toBeFocused();
  await rename.press('Enter');
  await expect(more).toBeFocused();
  await expect(row).toHaveText('Submitted');
  expect((await savedBody(page)).markdown).toBe('Second peer body');
});

for (const surface of ['toolbar', 'sidebar']) test(`a stale ${surface} rename keeps the newer document title and offers conflict recovery`, async ({ page }) => {
  const { title, row, more, rename, openRename } = await openTitleFields(page);
  if (surface === 'sidebar') {
    await openRename();
    await rename.fill('Cancelled');
    await rename.press('Escape');
    await expect(more).toBeFocused();
    await expect(row).toHaveText('Original');
    await openRename();
    await rename.fill('Local');
  } else await title.focus();
  const revision = await editFromPeer(page, { title: 'Peer' });
  if (surface === 'sidebar') {
    await expect(title).toHaveValue('Peer');
    await rename.press('Enter');
    await expect(more).toBeFocused();
  } else {
    await expect(row).toHaveText('Peer');
    await title.fill('Local');
    await title.press('Enter');
  }
  await expect(page.locator('.writing-main > [role=alert]')).toContainText('另一标签页已修改文档');
  await expect(title).toHaveValue('Local');
  await expect(row).toHaveText('Peer');
  expect((await savedBody(page)).revision).toBe(revision);
});

test('holding Enter to apply a font size leaves the selected text intact', async ({ page }) => {
  const editor = await openDocument(page);
  await replaceWritingText(page, 'Keep this paragraph');
  await editor.press('ControlOrMeta+a');
  const size = page.locator('[data-kind=size]');
  await size.fill('18.5');
  await page.keyboard.down('Enter');
  try {
    await expect(editor).toBeFocused();
    await expect(size).toHaveValue('18.5');
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
  await expect(editor).toHaveText('Keep this paragraph');
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveCount(1);
});

test('holding Enter in the replacement field or on a button changes only the current match', async ({ page }) => {
  const editor = await openDocument(page);
  await replaceWritingText(page, 'cat cat cat');
  await editor.press('ControlOrMeta+f');
  const find = page.locator('.writing-find-bar');
  const query = find.locator('input').first();
  await query.fill('cat');
  await expect(find.getByRole('status')).toHaveText('1/3');
  await query.press('Enter');
  await expect(query).toBeFocused();
  await expect(find.getByRole('status')).toHaveText('2/3');
  await query.press('Shift+Enter');
  await expect(find.getByRole('status')).toHaveText('1/3');
  const replacement = find.locator('input').last();
  await replacement.fill('dog');
  for (const [index, control] of [replacement, find.getByRole('button', { name: '替换', exact: true })].entries()) {
    await control.focus();
    await page.keyboard.down('Enter');
    try {
      await expect(find.getByRole('status')).toHaveText(index ? '1/1' : '1/2');
      await page.keyboard.down('Enter');
    } finally { await page.keyboard.up('Enter'); }
    await page.keyboard.press('ControlOrMeta+s');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe(index ? 'dog dog cat' : 'dog cat cat');
    await expect(control).toBeFocused();
  }
  await replacement.press('Enter');
  await expect(editor).toHaveText('dog dog dog');
  await find.getByRole('button', { name: '关闭查找' }).focus();
  await page.keyboard.down('Enter');
  try {
    await expect(find).toHaveCount(0);
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
  await expect(editor).toHaveText('dog dog dog');
  await editor.press('ControlOrMeta+a');
  await page.keyboard.type('First');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.keyboard.type('Last');
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveCount(3);
});

test('browser fullscreen shortcuts stay available in Word, the title, toolbar and assistant', async ({ page }) => {
  await openDocument(page);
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
  for (const selector of ['.writing-filename', '.writing-file-trigger', '.writing-chat-compose textarea', '#root .docx-pages']) await check(selector);
});

test('a failed save keeps the text and offers a recoverable package before retry', async ({ page }) => {
  const editor = await openDocument(page);
  await failNextDocumentWrite(page);
  await replaceWritingText(page, 'Draft kept after a failed save.');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  const pending = page.waitForEvent('download');
  await page.locator('.writing-paged').getByRole('button', { name: '另存为', exact: true }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/\.docx$/);
  await page.locator('.writing-paged').getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor).toHaveText('Draft kept after a failed save.');
});

async function holdWordWrite(page: Page, conflict = false) {
  await page.evaluate(async conflict => {
    const open = indexedDB.open('lingfern');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const store = db.transaction('writingDocuments', 'readwrite').objectStore('writingDocuments');
    db.close();
    if (conflict) {
      const read = store.getAll();
      read.onsuccess = () => store.put({ ...read.result[0], revision: crypto.randomUUID(), markdown: 'Peer version' });
    }
    // Hold the first commit after the editor has produced its package.
    let held = true;
    window.addEventListener('release-word-write', () => { held = false; }, { once: true });
    const hold = () => { if (held) store.count().onsuccess = hold; };
    hold();
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'writingDocuments') {
        IDBObjectStore.prototype.get = get;
        document.documentElement.dataset.wordWrite = 'pending';
      }
      return get.call(this, key);
    };
  }, conflict);
}

async function delayImage(page: Page) {
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function () {
      if (this.name === 'slow.svg') {
        File.prototype.arrayBuffer = read;
        document.documentElement.dataset.imageRead = 'pending';
        await new Promise<void>(resolve => window.addEventListener('release-image', () => resolve(), { once: true }));
      }
      return read.call(this);
    };
  });
}

const imageFile = { name: 'slow.svg', type: 'image/svg+xml',
  text: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24"/></svg>' };

for (const valid of [false, true]) test('moving the caret while reading ' + (valid ? 'a valid' : 'an invalid') + ' image stops the batch', async ({ page }) => {
  const editor = await openDocument(page);
  await replaceWritingText(page, 'Caption');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await delayImage(page);
  await dropOn(page, '.docx-page', [
    valid ? imageFile : { ...imageFile, text: imageFile.text.replace('<rect', '<script/><rect') },
    { name: 'next.png', type: 'image/png', png: true },
  ]);
  await expect(page.locator('html')).toHaveAttribute('data-image-read', 'pending');
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate(() => window.dispatchEvent(new Event('release-image')));
  const dialog = page.getByRole('alertdialog', { name: '无法插入图片' });
  await expect(dialog).toHaveAccessibleDescription(valid ? '插入图片前文档已更改。请重新插入图片。' : '不支持插入此图像格式。');
  await expect(editor.locator('img')).toHaveCount(0);
  await expect(editor).toHaveText('Caption');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
});

test('a save waits for an image added during the first commit', async ({ page }) => {
  const editor = await openDocument(page);
  await delayImage(page);
  await holdWordWrite(page);
  const trigger = page.locator('.writing-file-trigger');
  try {
    await replaceWritingText(page, 'Caption', false);
    await trigger.click();
    await expect(page.locator('html')).toHaveAttribute('data-word-write', 'pending');
    await dropOn(page, '.docx-page', [imageFile]);
    await expect(page.locator('html')).toHaveAttribute('data-image-read', 'pending');
    await page.evaluate(() => window.dispatchEvent(new Event('release-word-write')));
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Caption');
    expect(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true);
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('.writing-footer [data-saved]')).toHaveCount(0);
  } finally {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('release-word-write'));
      window.dispatchEvent(new Event('release-image'));
    });
  }
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(editor.locator('img')).toHaveCount(1);
  await page.reload();
  await expect(editor.locator('img')).toHaveCount(1);
  await expect(editor).toContainText('Caption');
});

for (const conflict of [false, true]) test('Word recovery includes typing during a pending ' + (conflict ? 'conflict' : 'write failure'), async ({ page }) => {
  const editor = await openDocument(page);
  const initial = await savedBody(page);
  if (!conflict) await failNextDocumentWrite(page);
  await holdWordWrite(page, conflict);
  const latest = 'New draft 后续输入';
  try {
    await replaceWritingText(page, 'Earlier draft');
    await expect(page.locator('html')).toHaveAttribute('data-word-write', 'pending');
    await replaceWritingText(page, latest, false);
  } finally { await page.evaluate(() => window.dispatchEvent(new Event('release-word-write'))); }
  await expect(page.locator('.writing-paged [role=alert]')).toContainText(conflict ? '另一标签页' : '保存失败');
  const download = page.waitForEvent('download');
  await page.locator('.writing-paged').getByRole('button', { name: '另存为', exact: true }).click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await download).createReadStream()) chunks.push(Buffer.from(chunk));
  const xml = strFromU8(unzipSync(Buffer.concat(chunks))['word/document.xml']);
  expect(xml.replace(/<[^>]+>/g, '')).toContain(latest);
  expect((await savedBody(page)).markdown).toBe(conflict ? 'Peer version' : initial.markdown);
  await expect(editor).toHaveText(latest);
});

for (const source of ['system', 'another tab']) test('Word paper follows theme changes from ' + source + ' without losing edits', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const settings = source === 'another tab' ? await context.newPage() : undefined;
  try {
    await settings?.goto('/settings');
    await page.goto('/writing');
    await page.locator('.writing-empty-create').click();
    const editor = page.locator('#root .docx-pages');
    const paper = editor.locator('.docx-page').first();
    await expect(editor).toBeEditable();
    await expect(paper).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    const original = await editor.elementHandle();
    await replaceWritingText(page, 'Keep this draft');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Keep this draft');
    await failNextDocumentWrite(page);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+b');
    await page.keyboard.press('ControlOrMeta+s');
    const failure = page.locator('.writing-paged [role=alert]');
    await expect(failure).toContainText('保存失败');
    await expect(editor).toBeFocused();
    for (const mode of ['dark', 'light'] as const) {
      if (settings) {
        await settings.locator('.settings-appearance .setting-trigger').first().click();
        await settings.locator('.settings-appearance [role=option][data-value=' + mode + ']').click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
      } else await page.emulateMedia({ colorScheme: mode });
      await expect(paper).toHaveCSS('background-color', mode === 'dark' ? 'rgb(51, 51, 51)' : 'rgb(255, 255, 255)');
      await expect(editor).toBeFocused();
      await expect(editor).toHaveText('Keep this draft');
      await expect(failure).toContainText('保存失败');
      expect(await original.evaluate(node => node.isConnected)).toBe(true);
    }
    await page.keyboard.press('ControlOrMeta+s');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('**Keep this draft**');
    await page.keyboard.press('ControlOrMeta+z');
    await page.keyboard.press('ControlOrMeta+s');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Keep this draft');
  } finally { await settings?.close(); }
});

test('changing language in another tab keeps the Word draft and undo history', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  const navigation = page.locator('.writing-navigation-trigger');
  await expect(navigation).toHaveAccessibleName('文档导航');
  const original = await editor.elementHandle();
  const settings = await page.context().newPage();
  try {
    await settings.goto('/settings');
    await settings.locator('.settings-language .setting-trigger').click();
    await replaceWritingText(page, 'Keep this draft');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Keep this draft');
    await failNextDocumentWrite(page);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+b');
    await page.keyboard.press('ControlOrMeta+s');
    const failure = page.locator('.writing-main [role=alert]');
    await expect(failure).toContainText('保存失败');
    await settings.locator('.settings-language [role=option][data-value=en]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(navigation).toHaveAccessibleName('Document navigation');
    await expect(failure).toContainText('Save failed');
    expect(await original.evaluate(node => node.isConnected)).toBe(true);
    await expect(editor).toHaveText('Keep this draft');
    await page.locator('.writing-paged').getByRole('button', { name: 'Retry', exact: true }).click();
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('**Keep this draft**');
    await editor.focus();
    await page.keyboard.press('ControlOrMeta+z');
    await page.keyboard.press('ControlOrMeta+s');
    await expect.poll(async () => (await savedBody(page)).markdown.trim()).toBe('Keep this draft');
  } finally { await settings.close(); }
});

test('switching profiles in another tab cannot discard a failed Word save without confirmation', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toBeEditable();
  await failNextDocumentWrite(page);
  await replaceWritingText(page, 'Draft stays with its original profile.');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  const prompts: string[] = [];
  page.on('dialog', async dialog => {
    prompts.push(dialog.message());
    await dialog.dismiss();
  });
  const other = await page.context().newPage();
  try {
    await other.goto('/settings');
    await other.evaluate(async () => {
      const { profiles, settings } = await import('/src/data/db.ts' as string);
      await profiles.put({ id: 'other', name: 'Other', createdAt: new Date().toISOString() });
      await settings.put({ key: 'activeProfile', value: 'other' });
    });
  } finally { await other.close(); }
  await expect.poll(() => prompts).toContain(leaveWarning);
  await expect(editor).toHaveText('Draft stays with its original profile.');
  await page.locator('.writing-paged').getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  expect(await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts' as string);
    return (await db.table('writingDocuments').toCollection().first()).profileId;
  })).toBe('local-guest');
  await page.reload();
  await expect(page.locator('.writing-empty-create')).toBeVisible();
});

test('retrying a failed view refresh keeps the unsaved editor mounted', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toBeEditable();
  await failNextDocumentWrite(page);
  await replaceWritingText(page, 'Recover after a view read error.');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts' as string);
    const prefs = db.table('writingState');
    const view = await prefs.get('local-guest');
    const fail = () => {
      prefs.hook('reading').unsubscribe(fail);
      throw new Error('Synthetic settings read failure');
    };
    prefs.hook('reading', fail);
    await prefs.put({ ...view, profileId: 'local-guest' });
  });
  const retry = page.locator('.writing-main > [role=alert]').getByRole('button', { name: '重试', exact: true });
  await expect(retry).toBeVisible();
  await expect(editor).toHaveText('Recover after a view read error.');
  await retry.click();
  await expect(retry).toHaveCount(0);
  await page.locator('.writing-paged').getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(editor).toHaveText('Recover after a view read error.');
});

test('Save As reads a stored revision even while the editor displays the previous one', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Version rendered in this tab');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.locator('.writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.locator('[role=option][data-value="md"]').click();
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

test('browser Back warns before leaving and drains a queued title save', async ({ page }) => {
  await page.goto(origin + '/today');
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await page.locator('.writing-empty-create').click();
  await expect(page.locator('#root .docx-pages')).toBeEditable();
  const title = page.locator('.writing-document-name textarea');
  const prompts: string[] = [];
  page.on('dialog', async dialog => { prompts.push(dialog.message()); await dialog.accept(); });
  await title.fill('Pending title');
  await page.goBack();
  await expect(page).toHaveURL(origin + '/today');
  expect(prompts).toEqual([leaveWarning]);
  await page.goForward();
  await expect(title).toHaveValue('Pending title');
});

test('discarding a failed edit in the editor leaves the saved document unchanged', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toBeEditable();
  const before = await savedBody(page);
  await failNextDocumentWrite(page);
  await replaceWritingText(page, 'Discard only this draft');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  const prompts: string[] = [];
  page.on('dialog', async dialog => { prompts.push(dialog.message()); await dialog.accept(); });
  await page.locator('.writing-paged').getByRole('button', { name: '取消', exact: true }).click();
  await expect(editor).not.toContainText('Discard only this draft');
  await expect(editor).toBeEditable();
  expect(prompts).toEqual(['放弃尚未保存的修改？']);
  await page.reload();
  await expect(editor).toBeEditable();
  expect(await savedBody(page)).toEqual(before);
});

test('browser Back keeps a failed draft available for retry when leaving is cancelled', async ({ page }) => {
  await page.goto(origin + '/today');
  await page.locator('.desktop-nav a[href="/writing"]').click();
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toBeEditable();
  await failNextDocumentWrite(page);
  await replaceWritingText(page, 'Keep this draft');
  await expect(page.locator('.writing-main [role=alert]')).toContainText('保存失败');
  const warnings: string[] = [];
  page.on('dialog', async dialog => { warnings.push(dialog.message()); await dialog.dismiss(); });
  await page.goBack();
  await expect(page).toHaveURL(origin + '/writing');
  expect(warnings).toEqual([leaveWarning]);
  await expect(editor).toHaveText('Keep this draft');
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(origin + '/today');
  await page.goForward();
  await expect(editor).toHaveText('Keep this draft');
  expect(warnings).toHaveLength(1);
});

test('font access is on demand and manual entry works after denial', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => {
      document.body.dataset.queried = 'true';
      throw new DOMException('Denied', 'NotAllowedError');
    } });
    // Simulate two recognizable families and one available by its Chinese name only.
    const measure = CanvasRenderingContext2D.prototype.measureText;
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      if (!this.font.startsWith('48px ')) return measure.call(this, text);
      const name = this.font.split(',')[0].slice(5).replaceAll('"', '');
      const found = ['Microsoft YaHei', 'Microsoft YaHei UI', '宋体'].includes(name);
      return { width: found && text.includes('汉') ? 120 : 100 } as TextMetrics;
    };
  });
  const editor = await openDocument(page);
  await replaceWritingText(page, 'Selected text');
  await editor.press('ControlOrMeta+a');
  await expect(page.locator('body')).not.toHaveAttribute('data-queried');
  const font = page.locator('.writing-word-font');
  await expect(font).not.toHaveAttribute('aria-controls');
  await font.click();
  await expect(font).toHaveAttribute('aria-controls', /.+/);
  expect(await font.evaluate(field => document.getElementById(field.getAttribute('aria-controls')!)?.getAttribute('role'))).toBe('listbox');
  await expect(page.locator('.writing-font-notice')).toHaveText('找不到字体？可直接输入字体名。');
  const options = page.locator('.writing-choices-font [role=option] bdi');
  const families = await options.allTextContents();
  expect(families).toEqual(expect.arrayContaining(['Microsoft YaHei', 'Microsoft YaHei UI', '宋体']));
  expect(families).not.toContain('Aptos Display');
  expect(families.length).toBeLessThan(10);
  expect(new Set(families.map(name => name.toLowerCase())).size).toBe(families.length);
  await font.fill('SimSun');
  await expect(options).toHaveText(['宋体']);
  await font.fill('微软雅黑');
  await expect(options).toHaveText(['Microsoft YaHei', 'Microsoft YaHei UI']);
  await expect(page.locator('.writing-choices-font [role=option] small')).toHaveText(['微软雅黑', '微软雅黑 UI']);
  await font.press('Enter');
  await expect(font).toHaveValue('Microsoft YaHei');
  await expect(font).not.toHaveAttribute('aria-controls');
  await font.click();
  await font.fill('Custom Test Font');
  await expect(options).toHaveCount(0);
  await font.press('Enter');
  const word = page.locator('.writing-word-editor');
  await expect(word.locator('.writing-word-font')).toHaveValue('Custom Test Font');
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
  const arrow = page.locator('.writing-combo > input[data-kind=size] + button');
  await arrow.hover();
  const box = await size.boundingBox();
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
  const focusBackground = await size.evaluate(field => {
    const sample = document.createElement('span');
    sample.style.backgroundColor = 'var(--button-hover)';
    field.parentElement!.appendChild(sample);
    const color = getComputedStyle(sample).backgroundColor;
    sample.remove();
    return color;
  });
  for (const kind of ['font', 'size']) {
    const field = page.locator(`[data-kind=${kind}]`);
    const rest = await field.evaluate(surface);
    const border = await field.evaluate(async node => {
      await Promise.allSettled(node.getAnimations().map(animation => animation.finished));
      return getComputedStyle(node).borderColor;
    });
    await field.click();
    await expect(field).toBeFocused();
    await expect.poll(() => field.evaluate(surface)).toEqual({ ...rest, backgroundColor: focusBackground });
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

test('zoom stays in the footer and gesture zoom leaves the shell unchanged', async ({ page }) => {
  await openDocument(page, { width: 1280, height: 760 });
  await replaceWritingText(page, 'Zoom anchor');
  const toggle = page.locator('#root .writing-toolbar-toggle');
  const bar = page.locator('.writing-word-command-row');
  const sheet = page.locator('.docx-page').first();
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
    await page.locator('.docx-menubar button').first().click();
    await expect(page.locator('.docx-menubar__menu')).toBeVisible();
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
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  // The saved indicator tracks the body, while toolbar preferences commit separately.
  await expect.poll(() => page.evaluate(() => new Promise<boolean>(resolve => {
    const request = indexedDB.open('lingfern');
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction('writingState').objectStore('writingState').get('local-guest');
      read.onsuccess = () => resolve(read.result?.toolbarHidden);
      db.close();
    };
  }))).toBe(true);
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.docx-page')).toContainText('Zoom anchor');
});

test('reloading Word shows the saved layout from the first frame without a loading paragraph', async ({ page }) => {
  const draft = await openDocument(page);
  const rail = page.getByRole('separator', { name: '文档栏宽度' });
  await rail.press('End');
  const width = await rail.getAttribute('aria-valuenow');
  await replaceWritingText(page, 'Reload sample');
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
    const sheet = page.locator('.docx-page');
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
