import assert from 'node:assert/strict';
import { expect } from '@playwright/test';

const draftEditor = page => page.locator('.writing-editor .tiptap');
const confirm = page => page.locator('.update-confirm-dialog');
const updateNow = page => confirm(page).getByRole('button', { name: '立即更新', exact: true });
const saved = page => page.locator('.writing-footer [data-saved]');
const writingError = page => page.locator('.writing-main [role=alert]');

async function readRows(page, stores) {
  return page.evaluate(stores => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(stores), rows = {};
      tx.oncomplete = () => { db.close(); resolve(rows); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      for (const name of stores) {
        const request = tx.objectStore(name).getAll();
        request.onsuccess = () => { rows[name] = request.result; };
      }
    };
  }), stores);
}

async function newDraft(page, origin, text) {
  await page.goto(origin + '/writing');
  const toolbar = page.locator('#root .writing-layout:not([data-view-pending]) .writing-editor-toolbar');
  await toolbar.waitFor();
  const list = page.locator('#writing-documents');
  if (!await list.isVisible()) await toolbar.locator('[aria-controls=writing-documents]').click();
  await list.getByRole('button', { name: '新建文档', exact: true }).click();
  const editor = draftEditor(page);
  await editor.fill(text);
  await expect(saved(page)).toBeVisible();
  return (await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.markdown.trim() === text).id;
}

export async function captureUpdateWritingFixture(context, origin) {
  const tab = await context.newPage();
  try {
    const id = await newDraft(tab, origin, 'Persisted before interrupted installation.');
    const fixture = (await readRows(tab, ['writingDocuments'])).writingDocuments.find(row => row.id === id);
    return { async assertUnchanged(page) {
      const row = (await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === id);
      assert.deepEqual(row, fixture);
    } };
  } finally { await tab.close(); }
}

async function observeWrites(page) {
  await page.evaluate(() => {
    const originalPut = IDBObjectStore.prototype.put;
    const originalTxn = IDBDatabase.prototype.transaction;
    const originalPost = ServiceWorker.prototype.postMessage;
    const observed = { quota: false, attempts: 0, writesStarted: 0, post: 0 };
    window.recoveryObservation = observed;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'writingDocuments' && observed.quota) {
        observed.attempts++;
        throw new DOMException('Synthetic storage quota', 'QuotaExceededError');
      }
      return originalPut.apply(this, args);
    };
    IDBDatabase.prototype.transaction = function (...args) {
      if (args[1] === 'readwrite' && (Array.isArray(args[0]) ? args[0] : [args[0]]).includes('writingDocuments')) observed.writesStarted++;
      return originalTxn.apply(this, args);
    };
    ServiceWorker.prototype.postMessage = function (...args) {
      if (args[0]?.type === 'SKIP_WAITING') observed.post++;
      return originalPost.apply(this, args);
    };
  });
}

async function holdWritingTransaction(tab) {
  await tab.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('writingDocuments', 'readwrite');
      const store = tx.objectStore('writingDocuments');
      let released = false, entered = false;
      window.releaseRecoveryWrite = () => { released = true; };
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.oncomplete = () => db.close();
      const keepAlive = () => {
        const next = store.get('synthetic-write-fence');
        next.onsuccess = () => {
          if (!entered) { entered = true; resolve(); }
          if (!released) keepAlive();
        };
      };
      keepAlive();
    };
  }));
}

export async function writingRecovery({ page, context, origin, startUpdate }) {
  const original = 'Saved before the update.';
  const pending = 'Draft retained after a rejected save.';
  const trailing = 'Newest edit during the write.';
  const firstId = await newDraft(page, origin, original);
  await observeWrites(page);
  const retained = await context.newPage();
  try {
    const retainedId = await newDraft(retained, origin, 'Saved on a different tab.');
    await observeWrites(retained);
    await startUpdate();
    await expect(page.locator('.update-action')).toBeVisible();
    await retained.locator('.update-later').click();
    const retainedDocument = await retained.evaluate(() => performance.timeOrigin);
    await retained.evaluate(() => { window.recoveryObservation.quota = true; });
    await draftEditor(retained).fill('Unsaved in the retained tab.');
    await expect(writingError(retained)).toContainText('保存失败');

    const currentDocument = await page.evaluate(() => performance.timeOrigin);
    await page.evaluate(() => { window.recoveryObservation.quota = true; });
    await draftEditor(page).fill(pending);
    await expect(writingError(page)).toContainText('保存失败');
    await page.locator('.update-action').click();
    await updateNow(page).click();
    await expect(confirm(page).getByRole('alert')).toBeVisible();
    assert.deepEqual(await page.evaluate(async () => ({
      document: performance.timeOrigin, messages: window.recoveryObservation.post,
      waiting: (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state,
    })), { document: currentDocument, messages: 0, waiting: 'installed' });
    await expect(draftEditor(page)).toHaveText(pending);
    assert.equal((await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === firstId).markdown.trim(), original);

    await confirm(page).locator('button.button').click();
    await expect(confirm(page)).toHaveCount(0);
    await page.evaluate(() => { window.recoveryObservation.quota = false; window.recoveryObservation.writesStarted = 0; });
    await holdWritingTransaction(retained);
    try {
      await writingError(page).getByRole('button', { name: '重试' }).click();
      await page.waitForFunction(() => window.recoveryObservation.writesStarted > 0);
      await draftEditor(page).fill(trailing);
      await page.locator('.update-action').click();
      await updateNow(page).click();
      await expect(updateNow(page)).toHaveAttribute('aria-busy', 'true');
      assert.deepEqual(await page.evaluate(() => ({ document: performance.timeOrigin, messages: window.recoveryObservation.post })),
        { document: currentDocument, messages: 0 });
      const loaded = page.waitForEvent('load');
      await retained.evaluate(() => window.releaseRecoveryWrite());
      await loaded;
      await expect(page.locator('.writing-layout:not([data-view-pending])')).toBeVisible();
      assert.equal((await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === firstId).markdown.trim(), trailing);
      assert.equal(await retained.evaluate(() => performance.timeOrigin), retainedDocument);
      await expect(draftEditor(retained)).toHaveText('Unsaved in the retained tab.');
      await retained.evaluate(() => { window.recoveryObservation.quota = false; });
      await writingError(retained).getByRole('button', { name: '重试' }).click();
      await expect(saved(retained)).toBeVisible();
      assert.equal((await readRows(retained, ['writingDocuments'])).writingDocuments.find(row => row.id === retainedId).markdown.trim(), 'Unsaved in the retained tab.');
    } finally {
      if (!retained.isClosed()) await retained.evaluate(() => window.releaseRecoveryWrite?.());
    }
  } finally { await retained.close(); }
  console.log('PASS: Writing protects a rejected save, waits for the newest Markdown write, and leaves a second Writing tab intact.');
}

export async function archivedActiveRecovery({ page, context, origin, startUpdate }) {
  await page.goto(origin + '/today');
  await page.locator('.corpus-practice[data-skill=reading]').getByRole('button', { name: '开始', exact: true }).click();
  await page.getByRole('dialog').locator('button[data-mode=practice]').click();
  await expect(page.locator('.material-workspace')).toBeVisible();
  const path = new URL(page.url()).pathname;
  const id = path.split('/').at(-1);
  const archiveText = '此任务的部分记录已删除。保留的答案可在记录页面查看。';
  await page.goto(origin + '/settings');
  // Synthetic equivalent of an archived snapshot arriving from another client.
  await page.evaluate(id => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('sessions', 'readwrite'), table = tx.objectStore('sessions');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      const get = table.get(id);
      get.onsuccess = () => table.put({ ...get.result, recordsDeleted: true, owner: undefined, leaseUntil: 0, workspace: undefined });
    };
  }), id);
  const before = await readRows(page, ['sessions', 'attempts', 'exposures']);
  assert.equal(before.sessions.find(row => row.id === id)?.status, 'active');
  const archive = await context.newPage();
  try {
    await archive.goto(origin + path);
    await expect(archive.getByText(archiveText, { exact: true })).toBeVisible();
    const archivedDoc = await archive.evaluate(() => performance.timeOrigin);
    assert.equal(await archive.evaluate(async id => (await navigator.locks.query()).held.some(lock => lock.name === 'lingfern-session:' + id), id), false);
    assert.deepEqual(await readRows(page, ['sessions', 'attempts', 'exposures']), before);
    await startUpdate();
    await page.locator('.settings-update-row[data-update-ready=true]').click();
    const loaded = page.waitForEvent('load');
    await updateNow(page).click();
    await loaded;
    await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
    assert.equal(await archive.evaluate(() => performance.timeOrigin), archivedDoc);
    // The archived page has no active task, but it must still opt in to reload.
    await archive.locator('.update-notice .update-action').click();
    const archiveLoaded = archive.waitForEvent('load');
    await updateNow(archive).click();
    await archiveLoaded;
    await expect(archive.getByText(archiveText, { exact: true })).toBeVisible();
    await expect(archive.locator('.material-workspace')).toHaveCount(0);
    assert.deepEqual(await readRows(page, ['sessions', 'attempts', 'exposures']), before);
  } finally { await archive.close(); }
  console.log('PASS: a readonly archived-active link neither writes nor blocks actual update activation.');
}
