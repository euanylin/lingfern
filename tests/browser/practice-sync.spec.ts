import { expect, test } from '@playwright/test';
import { autoSyncFixture, connectSync, synced, syncNow } from './autoSyncFixture';
import { focusQuestion, openSnapshot, submitWorkspace } from './workspace';
import { showLearningPane } from './learning-pane';

test('continue a saved exercise on another device, then submit it and retire the first device’s resume action', async ({ page, context, browser }) => {
  test.setTimeout(90000);
  const server = autoSyncFixture();
  await server.attach(context);
  await connectSync(page);
  await synced(page);
  const { lesson, id } = await openSnapshot(page, 'b1-summary-reading');
  const first = await focusQuestion(page, lesson, 0);
  await first.getByRole('textbox').fill('My unfinished answer.\nKeep this second line.');
  const second = await focusQuestion(page, lesson, 1);
  await second.getByRole('textbox').fill('Half done');
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await syncNow(page); await synced(page);
  expect(server.uploads.some(batch => batch.formatVersion === 9)).toBe(true);
  expect(server.uploads.some(batch => batch.events.some(row => row.type === 'completion'))).toBe(false);

  const peer = await browser.newContext({ locale: 'zh-CN', baseURL: 'http://127.0.0.1:5173', viewport: { width: 390, height: 844 } });
  try {
    await server.attach(peer);
    const other = await peer.newPage();
    await connectSync(other); await synced(other);
    const reading = other.locator('.today-grid .practice-card[data-skill=reading] .practice-card-action');
    await expect(reading).toHaveText('继续');
    await other.goto('/progress');
    const link = other.locator('.history-entry-link');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', /^\/learn\//);
    await other.locator('.history-records-toggle').click();
    await other.getByRole('link', { name: '继续作答' }).click();
    await showLearningPane(other, 'question');
    await expect(other.locator('.workspace-question[data-selected=true]').getByRole('textbox')).toHaveValue('Half done');
    await expect((await focusQuestion(other, lesson, 0)).getByRole('textbox')).toHaveValue('My unfinished answer.\nKeep this second line.');
    const last = await focusQuestion(other, lesson, 1);
    await last.getByRole('textbox').fill('Finished on device B');
    await submitWorkspace(other);
    await syncNow(other); await synced(other);
    await syncNow(page); await synced(page);
    await expect(page.locator('.today-grid .practice-card[data-skill=reading] .practice-card-action')).not.toHaveText('继续');
    const result = await page.evaluate(async id => {
      const { sessions, attempts } = await import('/src/data/db.ts' as string);
      return [(await sessions.get(id)).status, await sessions.count(), (await attempts.where('sessionId').equals(id).toArray()).map((r: { answer: string }) => r.answer)];
    }, id);
    expect(result).toEqual(['completed', 1, expect.arrayContaining(['Finished on device B', 'My unfinished answer.\nKeep this second line.'])]);
    await page.goto('/progress');
    await expect(page.locator('.history')).toHaveCount(1);
    expect(await other.pageErrors()).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  } finally { await peer.close(); }
});

test('a draft saved offline resumes from Today after reconnecting, without a manual sync', async ({ page, browser, context }) => {
  test.setTimeout(90000);
  const server = autoSyncFixture();
  await server.attach(context);
  await connectSync(page); await synced(page);
  const { lesson } = await openSnapshot(page, 'b1-summary-reading');
  const second = await focusQuestion(page, lesson, 1);
  await context.setOffline(true);
  await second.getByRole('textbox').fill('Saved offline');
  await expect.poll(() => page.evaluate(async () => {
    const { sessions } = await import('/src/data/db.ts' as string);
    return Object.values((await sessions.toCollection().first()).workspace?.drafts ?? {});
  })).toContain('Saved offline');
  await context.setOffline(false);
  await expect.poll(() => server.uploads.some(batch => batch.events.some(event =>
    event.type === 'practice_part' && event.payload.text.includes('Saved offline'))), { timeout: 35000 }).toBe(true);
  // Receive in the built Worker, with a fresh installation and no fixture catalogue.
  const peer = await browser.newContext({ locale: 'zh-CN', baseURL: 'http://127.0.0.1:8787' });
  try {
    await server.attach(peer);
    const other = await peer.newPage();
    await other.goto('/today');
    await expect(other.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
    await other.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('lingfern');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction('settings', 'readwrite');
        tx.objectStore('settings').put({ key: 'profile:local-guest:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'local-guest' }) });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    }));
    await other.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await other.reload();
    const resume = other.locator('.today-grid .practice-card[data-skill=reading] .practice-card-action');
    await expect(resume).toHaveText('继续', { timeout: 25000 });
    await peer.setOffline(true);
    await resume.click();
    await expect(other.locator('.workspace-question[data-selected=true]').getByRole('textbox')).toHaveValue('Saved offline');
    await other.reload();
    await expect(other.locator('.workspace-question[data-selected=true]').getByRole('textbox')).toHaveValue('Saved offline');
    expect(await other.pageErrors()).toEqual([]);
  } finally { await peer.close(); }
});
