import { expect, test } from '@playwright/test';

test('an open lesson releases its update-blocking lock when another tab archives its records', async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const id = await page.evaluate(async () => {
    const dbPath = '/src/data/db.ts', fixturePath = '/tests/fixtures/content/a1-reading.json';
    const { createSession } = await import(dbPath);
    return (await createSession((await import(fixturePath)).default)).id as string;
  });
  const editor = await context.newPage();
  await editor.goto(`/learn/${id}`);
  await expect(editor.locator('.material-workspace')).toBeVisible();
  const state = () => page.evaluate(async id => {
    const source = '/src/data/db.ts';
    const { sessions, sessionLockName, whenLearningIdle } = await import(source);
    const row = await sessions.get(id);
    return {
      locked: (await navigator.locks.query()).held?.some(lock => lock.name === sessionLockName(id)),
      idle: await whenLearningIdle(() => true),
      status: row?.status, archived: row?.recordsDeleted === true,
    };
  }, id);
  expect(await state()).toEqual({ locked: true, idle: false, status: 'active', archived: false });
  await page.evaluate(async id => {
    // Use the real Dexie connection so the other tab sees the cross-tab change.
    const source = '/src/data/db.ts';
    const { sessions } = await import(source);
    await sessions.update(id, { recordsDeleted: true, owner: undefined, leaseUntil: 0, workspace: undefined });
  }, id);
  await expect(editor.getByText('此任务的部分记录已删除。保留的答案可在记录页面查看。', { exact: true })).toBeVisible();
  await expect(editor.locator('.material-workspace')).toHaveCount(0);
  await expect.poll(state).toEqual({ locked: false, idle: true, status: 'active', archived: true });
});
