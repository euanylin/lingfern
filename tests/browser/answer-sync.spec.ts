import { expect, test } from '@playwright/test';
import { autoSyncFixture, connectSync, synced, syncNow } from './autoSyncFixture';
import { showLearningPane } from './learning-pane';
import { selectPicker } from './picker';

test('learning sync includes original answers and saved conversations across devices with one control', async ({ page, context, browser }) => {
  test.setTimeout(90000);
  const server = autoSyncFixture();
  await server.attach(context);
  await connectSync(page);
  await synced(page);
  await page.goto('/settings');
  const controls = page.locator('.sync-controls');
  await expect(controls.locator('.setting-trigger')).toHaveCount(1);
  await expect(controls.getByRole('checkbox')).toHaveCount(0);
  await selectPicker(page, '自动同步', 'off');
  await expect(controls.locator('[data-sync-status]')).toHaveAttribute('data-sync-status', 'disabled');
  await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const lesson = (await import('/tests/fixtures/content/b1-summary-reading.json' as string)).default;
    const session = await data.createSession(lesson);
    await data.claimSession(session.id, 'device-a');
    await data.submit(session.id, 'device-a', 'First line.\nSecond line.');
    await data.advance(session.id, 'device-a');
    await data.submit(session.id, 'device-a', 'Second answer.');
    await data.releaseSession(session.id, 'device-a');
    const { saveChat } = await import('/src/data/assistantChats.ts' as string);
    await saveChat({ profileId: 'local-guest', area: 'writing' }, { id: crypto.randomUUID(), updated: 1,
      messages: [{ role: 'user', content: 'Saved question' }, { role: 'assistant', content: 'Saved reply' }] });
  });
  await page.reload();
  await expect(controls.locator('[data-sync-status]')).toHaveAttribute('data-sync-status', 'disabled');
  expect(server.uploads).toHaveLength(0);
  await selectPicker(page, '自动同步', 'on');
  await expect(controls.locator('[data-sync-status]')).toHaveAttribute('data-sync-status', 'synced', { timeout: 25000 });
  await synced(page);
  await syncNow(page);
  await synced(page);
  expect(server.uploads.filter(row => row.formatVersion === 7)).toHaveLength(1);
  expect(server.uploads.filter(row => row.formatVersion === 8)).toHaveLength(1);
  const peer = await browser.newContext({ locale: 'zh-CN', baseURL: 'http://127.0.0.1:5173', viewport: { width: 320, height: 840 } });
  try {
    await server.attach(peer);
    const other = await peer.newPage();
    await connectSync(other);
    await synced(other);
    await other.goto('/progress');
    const rows = other.locator('.history-grid .history');
    await expect(rows).toHaveCount(1);
    await expect(other.locator('.synced-summary-list')).toHaveCount(0);
    const replies = await other.evaluate(async () => {
      const { readChats } = await import('/src/data/assistantChats.ts' as string);
      return readChats({ profileId: 'local-guest', area: 'writing' });
    });
    expect(replies).toMatchObject([{ messages: [{ content: 'Saved question' }, { content: 'Saved reply' }] }]);
    await rows.locator('.history-records-toggle').click();
    await expect(other.locator('.history-answer')).toHaveCount(2);
    expect(await other.locator('.history-answer').allTextContents()).toContain('First line.\nSecond line.');
    await expect(other.locator('.history-entry-records h3')).toHaveCount(2);
    expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await other.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(2);
    await rows.locator('.history-entry-link').click();
    await expect(other).toHaveURL(/\/learn\//);
    const review = other.url();
    await expect(other.locator('#workspace-result')).toHaveCount(1);
    await other.goto('/progress');
    await rows.locator('.history-records-toggle').click();
    await rows.locator('.history-practice').click();
    await expect(other).toHaveURL(/\/learn\//);
    expect(other.url()).not.toBe(review);
    await expect(other.locator('#workspace-result')).toHaveCount(0);
    await showLearningPane(other, 'question');
    await expect(other.locator('.workspace-question').getByRole('textbox').first()).toBeEditable();
    expect(await other.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(2);
  } finally { await peer.close(); }
});
