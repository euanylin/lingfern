import { expect, test } from '@playwright/test';
import { seedLegacyAnswers } from './workspace';

test('a suspended editor tab protects its session after the heartbeat expires', async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const { id, lockName } = await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const { default: fixture } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const session = await data.createSession(fixture);
    return { id: session.id, lockName: data.sessionLockName(session.id) };
  });
  const editor = await context.newPage();
  await editor.goto(`/learn/${id}`);
  await expect(editor.locator('.material-workspace')).toBeVisible();
  const cdp = await context.newCDPSession(editor);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await page.goto('/progress');
  const lockHeld = () => page.evaluate(async name => (await navigator.locks.query()).held?.some(lock => lock.name === name), lockName);
  await expect.poll(lockHeld).toBe(true);
  await page.evaluate(async id => {
    const { sessions } = await import('/src/data/db.ts' as string);
    await sessions.update(id, { leaseUntil: Date.now() - 1 });
  }, id);
  await expect(page.evaluate(async id => {
    const { deleteLearningSession } = await import('/src/data/deletion.ts' as string);
    await deleteLearningSession('local-guest', id);
  }, id)).rejects.toThrow('BUSY');
  await page.locator('.history-delete').click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: '确认删除', exact: true });
  await confirm.click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await editor.close();
  await expect.poll(lockHeld).toBe(false);
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.history-delete')).toHaveCount(0);
  expect(await page.evaluate(async id => {
    const { sessions } = await import('/src/data/db.ts' as string);
    return await sessions.get(id);
  }, id)).toBeUndefined();
});

for (const width of [320, 1440]) test(`completed practice only offers deletion in the header at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme: width === 320 ? 'light' : 'dark' });
  const id = await seedLegacyAnswers(page, 4);
  await page.goto('/progress');
  const row = page.locator('.history-grid .history');
  await row.locator('.history-records-toggle').click();
  await expect(row.locator('.history-entry-records > section > time:last-child')).toHaveCount(4);
  const remove = row.locator('.history-entry-heading .history-delete');
  await expect(remove).toBeVisible();
  await expect(row.getByRole('button', { name: /^删除/ })).toHaveCount(1);
  await remove.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(remove).toBeFocused();
  await expect(row.locator('.history-answer')).toHaveCount(4);
  await remove.click();
  await dialog.getByRole('button', { name: '确认删除', exact: true }).click();
  await expect(row).toHaveCount(0);
  expect(await page.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    return { session: await data.sessions.get(id), answers: await data.attempts.where('sessionId').equals(id).count() };
  }, id)).toEqual({ session: undefined, answers: 0 });
});
