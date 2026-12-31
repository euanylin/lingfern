import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { Document, Packer, Paragraph } from 'docx';
import { strFromU8, unzipSync } from 'fflate';
import { replaceWritingText, wordEditor } from './browser/writing-input.ts';

const confirm = page => page.locator('.update-confirm-dialog');
const updateNow = page => confirm(page).getByRole('button', { name: '立即更新', exact: true });
const saved = page => page.locator('.writing-footer [data-saved]');
const writingError = page => page.locator('.writing-main [role=alert]');
const retryWriting = page => page.locator('.writing-paged').getByRole('button', { name: '重试', exact: true });

export async function expectUpdateReload(page, proceed = () => updateNow(page).click()) {
  await updateNow(page).waitFor();
  await page.evaluate(() => { document.__beforeUpdate = true; });
  await proceed();
  // A reload can finish during the click, even with a frozen test clock.
  await page.waitForFunction(() => {
    if (!document.__beforeUpdate) return document.readyState === 'complete';
    const problem = document.querySelector('.update-confirm-dialog[open] [role=alert]');
    if (problem) throw new Error(problem.textContent);
    return false;
  });
  assert.equal(await page.evaluate(() => window.navigation.activation.navigationType), 'reload');
}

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
  const current = () => page.locator('#root .writing-filename').evaluateAll(fields => fields[0]?.dataset.titleId);
  const previous = await current();
  await list.getByRole('button', { name: '新建文档', exact: true }).click();
  await expect.poll(async () => {
    const id = await current();
    return !!id && id !== previous;
  }).toBe(true);
  await replaceWritingText(page, text);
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
    const originalPost = ServiceWorker.prototype.postMessage;
    const observed = { quota: false, attempts: 0, post: 0 };
    window.recoveryObservation = observed;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'writingDocuments' && observed.quota) {
        observed.attempts++;
        throw new DOMException('Synthetic storage quota', 'QuotaExceededError');
      }
      return originalPut.apply(this, args);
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
    await replaceWritingText(retained, 'Unsaved in the retained tab.');
    await expect(writingError(retained)).toContainText('保存失败');

    const currentDocument = await page.evaluate(() => performance.timeOrigin);
    await page.evaluate(() => { window.recoveryObservation.quota = true; });
    await replaceWritingText(page, pending);
    await expect(writingError(page)).toContainText('保存失败');
    await page.locator('.update-action').click();
    await updateNow(page).click();
    await expect(confirm(page).getByRole('alert')).toBeVisible();
    assert.deepEqual(await page.evaluate(async () => ({
      document: performance.timeOrigin, messages: window.recoveryObservation.post,
      waiting: (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state,
    })), { document: currentDocument, messages: 0, waiting: 'installed' });
    await expect(wordEditor(page)).toHaveText(pending);
    assert.equal((await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === firstId).markdown.trim(), original);

    await confirm(page).locator('button.button').click();
    await expect(confirm(page)).toHaveCount(0);
    await page.evaluate(() => { window.recoveryObservation.quota = false; });
    await holdWritingTransaction(retained);
    try {
      await retryWriting(page).click();
      // The retry may wait in an IndexedDB read before its read-write transaction starts.
      await expect(page.locator('.writing-footer [role=status]')).toHaveText('正在保存…');
      await replaceWritingText(page, trailing, false);
      await page.locator('.update-action').click();
      await updateNow(page).click();
      await expect(updateNow(page)).toHaveAttribute('aria-busy', 'true');
      assert.deepEqual(await page.evaluate(() => ({ document: performance.timeOrigin, messages: window.recoveryObservation.post })),
        { document: currentDocument, messages: 0 });
      await expectUpdateReload(page, () => retained.evaluate(() => window.releaseRecoveryWrite()));
      await expect(page.locator('.writing-layout:not([data-view-pending])')).toBeVisible();
      const latest = (await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === firstId);
      assert.equal(latest.markdown.trim(), trailing);
      assert.equal(wordText(Buffer.from(latest.docx, 'base64')), trailing);
      assert.equal(await retained.evaluate(() => performance.timeOrigin), retainedDocument);
      await expect(wordEditor(retained)).toHaveText('Unsaved in the retained tab.');
      await retained.evaluate(() => { window.recoveryObservation.quota = false; });
      await retryWriting(retained).click();
      await expect(saved(retained)).toBeVisible();
      const recovered = (await readRows(retained, ['writingDocuments'])).writingDocuments.find(row => row.id === retainedId);
      assert.equal(recovered.markdown.trim(), 'Unsaved in the retained tab.');
      assert.equal(wordText(Buffer.from(recovered.docx, 'base64')), 'Unsaved in the retained tab.');
    } finally {
      if (!retained.isClosed()) await retained.evaluate(() => window.releaseRecoveryWrite?.());
    }
  } finally { await retained.close(); }
  console.log('PASS: Writing protects a rejected save, waits for the latest document edit and leaves the other tab intact.');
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
    await expectUpdateReload(page);
    await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
    assert.equal(await archive.evaluate(() => performance.timeOrigin), archivedDoc);
    // The archived page has no active task, but it must still opt in to reload.
    await archive.locator('.update-notice .update-action').click();
    await expectUpdateReload(archive);
    await expect(archive.getByText(archiveText, { exact: true })).toBeVisible();
    await expect(archive.locator('.material-workspace')).toHaveCount(0);
    assert.deepEqual(await readRows(page, ['sessions', 'attempts', 'exposures']), before);
  } finally { await archive.close(); }
  console.log('PASS: a readonly archived-active link neither writes nor blocks actual update activation.');
}

const wordFixture = async text => Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph(text)] }] }));
const wordText = bytes => [...strFromU8(unzipSync(bytes)['word/document.xml']).matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(match => match[1]).join('');

async function openNativeWord(page, origin, title, text) {
  await page.goto(origin + '/writing');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true })
    .setInputFiles({ name: title + '.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: await wordFixture(text) });
  await expect(wordEditor(page)).toContainText(text, { timeout: 20000 });
  return (await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.title === title);
}

async function appendWord(page, original, text) {
  await page.locator('.docx-page').getByText(original, { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(text);
  await expect(wordEditor(page)).toContainText(text);
}

export async function nativeWritingRecovery({ page, context, origin, startUpdate }) {
  const prefix = 'Word update source.';
  const suffix = ' Native edit before activation.';
  const original = await openNativeWord(page, origin, 'Native update', prefix);
  assert(original?.docx, 'the imported DOCX was stored in its native format');
  await observeWrites(page);
  const lock = await context.newPage();
  try {
    await lock.goto(origin + '/settings');
    await startUpdate();
    await expect(page.locator('.update-action')).toBeVisible();
    await holdWritingTransaction(lock);
    try {
      await appendWord(page, prefix, suffix);
      await page.locator('.update-action').click();
      await updateNow(page).click();
      await expect(updateNow(page)).toHaveAttribute('aria-busy', 'true');
      assert.deepEqual(await page.evaluate(async () => ({ posts: window.recoveryObservation.post, waiting: (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state })), { posts: 0, waiting: 'installed' });
      await expectUpdateReload(page, () => lock.evaluate(() => window.releaseRecoveryWrite()));
      await expect(wordEditor(page)).toContainText(prefix + suffix, { timeout: 20000 });
      const row = (await readRows(page, ['writingDocuments'])).writingDocuments.find(row => row.id === original.id);
      assert.notEqual(row.revision, original.revision);
      assert(wordText(Buffer.from(row.docx, 'base64')).includes(prefix + suffix), 'latest edit exists in the real DOCX bytes');
      assert.equal((await page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/'))?.waiting)) ?? null, null);
    } finally { if (!lock.isClosed()) await lock.evaluate(() => window.releaseRecoveryWrite?.()); }
  } finally { await lock.close(); }
  console.log('PASS: the native editor retained its real DOCX while the update waited for the local write.');
}

export async function writingRevisionRecovery({ page, context, origin, startUpdate }) {
  const before = 'Native version before conflict.';
  const concurrent = 'A newer saved revision.';
  const draft = ' Unsaved native conflict edit.';
  const original = await openNativeWord(page, origin, 'Native conflict', before);
  assert(original?.docx);
  await observeWrites(page);
  const other = await context.newPage();
  try {
    await other.goto(origin + '/settings');
    await startUpdate();
    await expect(page.locator('.update-action')).toBeVisible();
    const replacement = { ...original, revision: crypto.randomUUID(), markdown: concurrent, docx: (await wordFixture(concurrent)).toString('base64') };
    await other.evaluate(row => new Promise((resolve, reject) => {
      const open = indexedDB.open('lingfern');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction('writingDocuments', 'readwrite');
        tx.objectStore('writingDocuments').put(row);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }), replacement);
    await appendWord(page, before, draft);
    const documentId = await page.evaluate(() => performance.timeOrigin);
    await page.locator('.update-action').click();
    await updateNow(page).click();
    await expect(confirm(page).getByRole('alert')).toBeVisible();
    assert.deepEqual(await page.evaluate(async () => ({ id: performance.timeOrigin, posts: window.recoveryObservation.post, waiting: (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state })), { id: documentId, posts: 0, waiting: 'installed' });
    await expect(wordEditor(page)).toContainText(before + draft);
    assert.deepEqual((await readRows(other, ['writingDocuments'])).writingDocuments.find(row => row.id === original.id), replacement);
    await confirm(page).locator('button.button').click();
    await expect(confirm(page)).toHaveCount(0);
    const recover = page.getByRole('button', { name: '另存为', exact: true });
    await expect(recover).toBeVisible();
    const downloaded = page.waitForEvent('download');
    await recover.click();
    const file = await downloaded;
    assert(file.suggestedFilename().endsWith('.docx'));
    assert(wordText(await readFile(await file.path())).includes(before + draft), 'the unsaved edit survives in the recovery download');
    assert.deepEqual((await readRows(other, ['writingDocuments'])).writingDocuments.find(row => row.id === original.id), replacement);
  } finally { await other.close(); }
  console.log('PASS: a native DOCX revision conflict blocked activation and preserved both the newer disk revision and the downloadable local draft.');
}

async function answerItem(page, question, slot) {
  const button = page.locator('.workspace-card button').nth(slot);
  await button.click();
  const selected = page.locator('.workspace-question[data-selected=true]');
  let answer;
  if ('criteria' in question) {
    await selected.getByRole('button', { name: '跳过此题', exact: true }).click();
    await expect(button).toHaveAttribute('data-skipped', 'true');
    return;
  }
  if ('options' in question || 'spans' in question) {
    answer = 'options' in question ? question.answer : question.accepted[0];
    await selected.getByRole('radio').nth(answer).check();
  } else if ('gaps' in question || 'rows' in question) {
    answer = (question.gaps ?? question.rows).map(item => item.answer);
    const cells = selected.locator('gaps' in question ? '.inline-gap textarea' : '.answer-table textarea');
    for (const [index, value] of answer.entries()) await cells.nth(index).fill(value);
  } else if ('pairs' in question) {
    answer = question.pairs.map(pair => pair.answer);
    for (const [index, pair] of question.pairs.entries()) {
      const name = (slot + index + 1) + '. ' + pair.label;
      await selected.locator('.matching-answers .setting-trigger').nth(index).click();
      await selected.getByRole('listbox', { name, exact: true }).getByRole('option', { name: pair.answer, exact: true }).click();
    }
  } else if ('steps' in question) {
    answer = question.acceptedOrders[0];
    const chosen = selected.locator('.sequence-order li');
    while (await chosen.count()) await chosen.first().getByRole('button', { name: /移除/ }).click();
    for (const step of answer) await selected.getByRole('button', { name: step + ' ＋', exact: true }).click();
  } else {
    assert.equal(question.kind, 'completion');
    answer = question.answer;
    await selected.locator('.completion-answer textarea').fill(answer);
  }
  await expect(button).toHaveAttribute('data-answered', 'true');
  return answer;
}
const sessionData = async (page, id) => (await readRows(page, ['sessions'])).sessions.find(row => row.id === id);

export async function assistantUpgradeRecovery({ page, context, origin, startUpdate, clearHttpAndStopWorkers, currentScripts }) {
  const key = 'synthetic-upgrade-4711', endpoint = 'https://tools.example/mcp';
  const stores = ['aiVaultRecords', 'aiVaultSecrets', 'apiSettings', 'writingExtensions'];
  const scripts = () => page.locator('script[type=module]').evaluateAll(nodes => nodes.map(node => node.getAttribute('src')));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/writing/models', route => {
    assert.deepEqual(route.request().postDataJSON(), { provider: 'openai', key });
    return route.fulfill({ json: { models: [{id:'reading-only'}, {id:'primary-model'}] } });
  });
  await page.locator('#mcp a.settings-entry-link').click();
  await page.getByRole('button', { name: '添加密钥', exact: true }).click();
  const form = page.locator('.writing-model-form');
  await form.getByLabel('API 密钥').fill(key);
  await form.getByRole('button', { name: '添加密钥' }).click();
  for (const name of ['reading-only','primary-model']) await page.getByRole('checkbox', { name }).check();
  await page.getByRole('button', { name: '添加所选模型' }).click();
  const defaults = page.locator('.api-defaults');
  const primary = defaults.getByRole('button', { name: /^全局默认模型: primary-model/ });
  const reading = defaults.getByRole('button', { name: /^阅读: reading-only/ });
  await expect(primary).toBeVisible();
  await page.reload();
  await expect(primary).toBeVisible();
  await defaults.getByRole('button', { name: /^阅读:/ }).click();
  await page.getByRole('option', { name: /reading-only/ }).click();
  await expect(reading).toBeVisible();
  const servers = page.locator('.mcp-servers');
  const tools = page.locator('.api-tools > summary');
  if (await tools.count()) await tools.click();
  await servers.getByLabel('HTTPS URL').fill(endpoint);
  await servers.getByRole('button', { name: '保存', exact: true }).click();
  await expect(servers.locator('.mcp-server small')).toHaveText(endpoint);
  const before = await readRows(page, stores);
  for (const store of stores) assert.equal(before[store].length, 1);
  assert.equal(JSON.stringify(before).includes(key), false);
  await page.unroute('**/api/writing/models');
  await page.goto(origin + '/settings');
  await startUpdate();
  await page.locator('.settings-update-row[data-update-ready=true]').click();
  await expectUpdateReload(page);
  assert.deepEqual(await scripts(), currentScripts);
  await context.setOffline(true);
  await clearHttpAndStopWorkers(page);
  await page.goto(origin + '/settings/assistant');
  assert.deepEqual(await scripts(), currentScripts);
  await expect(primary).toBeVisible();
  await expect(reading).toBeVisible();
  await expect(tools).toContainText('已启用 1 / 1');
  await tools.click();
  await expect(servers.locator('.mcp-server small')).toHaveText(endpoint);
  assert.deepEqual(await readRows(page, stores), before);
  await context.setOffline(false);
  let calls = 0;
  await page.route('**/api/writing/generate', route => {
    const data = route.request().postDataJSON();
    assert.equal(data.key, key);
    assert.equal(data.model, 'primary-model');
    assert.equal(data.apiMode ?? 'chat', 'chat');
    assert.equal(data.messages.length, 1);
    const task = JSON.parse(data.messages[0].content);
    assert.deepEqual(task.documents, []);
    const text = task.instruction.split(': ').at(-1);
    assert.match(text, /^Lingfern-/);
    calls++;
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  const probe = page.locator('.model-probe');
  await probe.locator('summary').click();
  await probe.getByRole('button', { name: '测试生成', exact: true }).click();
  await expect(probe).toContainText('生成测试通过');
  assert.equal(calls, 1);
  assert.deepEqual(errors, []);
  console.log('PASS: existing encrypted key, default/reading assignments and MCP endpoint survived activation and a cold offline load. One synthetic probe succeeded after reconnection.');
}

export async function learningUpgradeRecovery({ page, context, origin, startUpdate, clearHttpAndStopWorkers, currentScripts, previousScripts, learningMode }) {
  await page.goto(origin + '/today');
  const combined = learningMode === 'combined';
  const selector = combined ? '.combined-training .practice-card-action' : '.corpus-practice[data-skill=listening] .practice-card-action';
  await page.locator(selector).first().click();
  await page.getByRole('dialog').locator('button[data-mode=practice]').click();
  await expect(page.locator('.material-workspace')).toBeVisible();
  assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), previousScripts);
  const url = new URL(page.url());
  const id = url.pathname.split('/').at(-1);
  const before = await sessionData(page, id);
  assert.equal(before.lesson.skill, combined ? 'reading' : 'listening');
  const firstMaterial = before.lesson.materials[0];
  const first = firstMaterial.questions[0];
  if (!combined) {
    await page.locator('.workspace-player-bar .audio-play').click();
    await page.waitForFunction(() => {
      const player = document.querySelector('.material-workspace audio');
      if (!player || player.paused) return false;
      player.playbackRate = 8;
      return true;
    });
    await expect.poll(async () => (await sessionData(page, id)).assistance.audioCompleted, { timeout: 50000 }).toBe(true);
  }
  const expected = await answerItem(page, first, 0);
  assert.notEqual(expected, undefined, 'the first predecessor question must have a recorded answer');
  await expect.poll(async () => (await sessionData(page, id)).workspace?.drafts[first.id]).toEqual(expected);
  const peer = combined ? (await readRows(page, ['sessions'])).sessions.find(row => row.practiceGroupId === before.practiceGroupId && row.id !== id) : null;
  if (combined) { assert(before.practiceGroupId); assert.equal(peer?.lesson.skill, 'listening'); }
  const keep = await sessionData(page, id);
  await startUpdate();
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/'))?.waiting?.state), { timeout: 30000 }).toBe('installed');
  const update = page.getByRole('button', { name: '立即更新', exact: true });
  assert.equal(await update.count(), 0);
  await page.getByRole('link', { name: '离开任务' }).click();
  await page.waitForURL(/\/today$/);
  await expect(page.getByRole('heading', { name: '今日' })).toBeVisible();
  await expect(update).toBeVisible();
  await update.click();
  await expectUpdateReload(page);
  await expect(page.getByRole('heading', { name: '今日' })).toBeVisible();
  assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), currentScripts);
  await context.setOffline(true);
  await clearHttpAndStopWorkers(page);
  await page.goto(url.href);
  await expect(page.locator('.material-workspace')).toBeVisible();
  await expect(page.locator('.workspace-card button').first()).toHaveAttribute('data-answered', 'true');
  const resumed = await sessionData(page, id);
  assert.equal(resumed.contentHash, keep.contentHash);
  assert.deepEqual(resumed.lesson, keep.lesson);
  assert.deepEqual(resumed.workspace.drafts[first.id], expected);
  if (combined) {
    assert.equal(resumed.practiceGroupId, before.practiceGroupId);
    assert.deepEqual((await sessionData(page, peer.id)).lesson, peer.lesson);
    let slot = 0;
    for (const material of before.lesson.materials) for (const question of material.questions) {
      if (slot > 0) await answerItem(page, question, slot);
      slot += question.gaps?.length ?? question.rows?.length ?? question.pairs?.length ?? question.parts?.length ?? 1;
    }
    await page.getByRole('button', { name: '提交练习', exact: true }).click();
    await expect(page.locator('#workspace-result')).toBeVisible();
    await page.locator(`.feedback a[href="/learn/${peer.id}"]`).click();
    await expect(page.locator('.material-workspace[data-listening=true]')).toBeVisible();
    assert.equal((await sessionData(page, peer.id)).practiceGroupId, before.practiceGroupId);
  } else {
    await expect(page.locator('.workspace-player-bar')).toBeVisible();
    assert.deepEqual(resumed.assistance, keep.assistance);
    assert.equal(resumed.assistance.audioCompleted, true);
  }
  await context.setOffline(false);
  console.log('PASS: the predecessor ' + learningMode + ' draft resumed offline after real activation' + (combined ? ', submitted, and opened its original listening peer.' : ' with its audio player, playback evidence, and original question snapshot.'));
}

export async function schemaConnectionRecovery({ page, browser, origin }) {
  const schema = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, stores = Array.from(db.objectStoreNames).filter(name => name !== 'apiSettings');
      const tx = db.transaction(stores);
      const index = item => ({ name: item.name, keyPath: item.keyPath, unique: item.unique, multiEntry: item.multiEntry });
      const definitions = stores.map(name => {
        const store = tx.objectStore(name);
        return { name, keyPath: store.keyPath, autoIncrement: store.autoIncrement,
          indexes: Array.from(store.indexNames).filter(name => name !== '[profileId+lesson.id]').map(name => index(store.index(name))) };
      });
      tx.oncomplete = () => { db.close(); resolve(definitions); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
  const upgraded = await browser.newContext({ locale: 'zh-CN' });
  try {
    const old = await upgraded.newPage();
    await old.goto(origin + '/qa-synthetic-idb-v12');
    const doc = { id: crypto.randomUUID(), revision: crypto.randomUUID(), profileId: 'local-guest', title: 'Retained revision', folder: '', markdown: 'Before migration.', updatedAt: new Date().toISOString(), deleted: false };
    const model = { provider: 'openai', model: 'synthetic-migration-model' };
    await old.evaluate(({ schema, doc, model }) => new Promise((resolve, reject) => {
      const opening = indexedDB.open('lingfern', 120);
      opening.onupgradeneeded = () => {
        for (const { name, keyPath, autoIncrement, indexes } of schema) {
          const store = opening.result.createObjectStore(name, { keyPath, autoIncrement });
          for (const { name, keyPath, unique, multiEntry } of indexes) store.createIndex(name, keyPath, { unique, multiEntry });
        }
      };
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const old = opening.result, tx = old.transaction(['writingDocuments', 'writingState'], 'readwrite');
        const docs = tx.objectStore('writingDocuments'), views = tx.objectStore('writingState');
        docs.put(doc);
        views.put({ profileId: doc.profileId, selected: doc.id, models: [model] });
        window.migrationEvidence = { changed: null, release: false, committed: false };
        const evidence = window.migrationEvidence;
        old.onversionchange = event => { evidence.changed = [event.oldVersion, event.newVersion]; old.close(); };
        tx.oncomplete = () => { evidence.committed = true; old.close(); };
        tx.onabort = () => { old.close(); reject(tx.error); };
        function keep() {
          docs.get([doc.profileId, doc.id]).onsuccess = () => {
            if (evidence.release) docs.put({ ...doc, markdown: 'Final write from version 12.' });
            else keep();
            resolve();
          };
        }
        keep();
      };
    }), { schema, doc, model });
    const current = await upgraded.newPage();
    await current.goto(origin + '/writing', { waitUntil: 'domcontentloaded' });
    await old.waitForFunction(() => window.migrationEvidence.changed !== null);
    assert.deepEqual(await old.evaluate(() => window.migrationEvidence.changed), [120, 140]);
    assert.equal(await old.evaluate(() => window.migrationEvidence.committed), false);
    const editor = wordEditor(current);
    await expect(editor).toHaveCount(0);
    await old.evaluate(() => { window.migrationEvidence.release = true; });
    await old.waitForFunction(() => window.migrationEvidence.committed);
    await expect(editor).toHaveText('Final write from version 12.');
    const data = await readRows(current, ['writingDocuments', 'writingState', 'apiSettings']);
    assert.equal(data.writingDocuments.find(row => row.id === doc.id).revision, doc.revision);
    assert.equal(data.writingState.find(row => row.profileId === doc.profileId).models, undefined);
    assert.deepEqual(data.apiSettings.find(row => row.profileId === doc.profileId).models, [model]);
    await replaceWritingText(current, 'Later edit after migration.');
    await expect.poll(async () => (await readRows(current, ['writingDocuments'])).writingDocuments.find(row => row.id === doc.id).markdown.trim()).toEqual('Later edit after migration.');
  } finally { await upgraded.close(); }
  console.log('PASS: Chromium IndexedDB delayed v12→v14 until the old write committed, migrated the model, and accepted a subsequent Writing edit.');
}
