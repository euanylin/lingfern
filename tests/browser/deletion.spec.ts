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

for (const linked of [false, true]) test('an open delete confirmation preserves later changes to ' + (linked ? 'the paired session' : 'the same session'), async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const { id, target } = await page.evaluate(async paired => {
    const data = await import('/src/data/db.ts' as string);
    const { default: reading } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const { default: listening } = await import('/tests/fixtures/content/a1-listening.json' as string);
    const [first, other] = paired ? await data.createCombinedPractice(reading, listening) : [await data.createSession(reading)];
    return { id: first.id, target: other?.id ?? first.id };
  }, linked);
  await page.goto('/progress');
  const editor = await context.newPage();
  await editor.goto('/today');
  await expect(editor.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const remove = page.locator('.history-entry-heading').filter({ has: page.locator('a[href="/learn/' + id + '"]') }).locator('.history-delete');
  await remove.click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: '确认删除', exact: true });
  await expect(confirm).toBeVisible();
  await editor.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    await data.claimSession(id, 'second-tab');
    await data.saveDraft(id, 'second-tab', 1);
    await data.releaseSession(id, 'second-tab');
  }, target);
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  const state = () => editor.evaluate(async id => {
    const data = await import('/src/data/db.ts' as string);
    return { count: await data.sessions.count(), answer: (await data.sessions.get(id))?.draft };
  }, target);
  expect(await state()).toEqual({ count: linked ? 2 : 1, answer: 1 });
  await remove.click();
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(remove).toHaveCount(0);
  expect((await state()).count).toBe(0);
});

for (const webLocks of [true, false]) test('a stale fallback lease recovers after a clock correction and reload (Web Locks ' + webLocks + ')', async ({ page }) => {
  const now = Date.UTC(2026, 8, 14, 10);
  await page.clock.setFixedTime(new Date(now));
  if (!webLocks) await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const id = await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const session = await data.createSession(lesson);
    await data.claimSession(session.id, 'closed-tab');
    await data.saveDraft(session.id, 'closed-tab', 1);
    await data.sessions.update(session.id, { leaseUntil: Date.now() + 7 * 86_400_000 });
    return session.id;
  });
  await page.goto('/learn/' + id);
  await expect(page.locator('main [role="alert"]')).toBeVisible();
  const read = () => page.evaluate(async id => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const { owner, leaseUntil, draft } = await sessions.get(id);
    return { owner, leaseUntil, draft };
  }, id);
  await expect.poll(read).toEqual({ owner: 'closed-tab', draft: 1, leaseUntil: now + 15_000 });
  await page.clock.setFixedTime(new Date(now + 14_999));
  await page.reload();
  await expect(page.locator('main [role="alert"]')).toBeVisible();
  await page.clock.setFixedTime(new Date(now + 15_001));
  await page.reload();
  await expect(page.locator('.material-workspace')).toBeVisible();
  const restored = await read();
  expect(restored.owner).not.toBe('closed-tab');
  expect(restored.draft).toBe(1);
});
