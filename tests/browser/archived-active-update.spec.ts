import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Lesson } from '../../src/shared/content';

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

for (const edited of [false, true]) test(`an open legacy exercise downloads only the surviving submission and draft (edited=${edited})`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const { id, erased, kept, draft } = await page.evaluate(async edited => {
    const data = await import('/src/data/db.ts' as string);
    const { questions } = await import('/src/shared/content.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const { id } = await data.createSession(lesson);
    await data.claimSession(id, 'writer');
    const first = await data.submit(id, 'writer', 1);
    await data.advance(id, 'writer');
    const second = await data.submit(id, 'writer', 2);
    const next = await data.advance(id, 'writer');
    await data.saveDraft(id, 'writer', 1);
    const draft = questions(next.lesson)[next.position].question.id;
    if (edited) await data.saveWorkspaceDraft(id, 'writer', draft, 0);
    await data.releaseSession(id, 'writer');
    return { id, erased: first.id, kept: second.questionId, draft };
  }, edited);
  await page.goto(`/learn/${id}`);
  await expect(page.locator('.material-workspace')).toBeVisible();
  await page.evaluate(async targetId => {
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    const { purgeDeletedRecords } = await import('/src/data/deletion.ts' as string);
    await appendSyncEvent('local-guest', { type: 'deletion', payload: { target: 'record', targetId } });
    await purgeDeletedRecords('local-guest');
  }, erased);
  async function checkDownload() {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: '下载当前答案' }).click();
    const file = await pending;
    expect(JSON.parse(readFileSync(await file.path(), 'utf8'))).toEqual({
      sessionId: id, status: 'draft', answers: { [kept]: 2, [draft]: edited ? 0 : 1 }, skipped: [],
    });
  }
  await checkDownload();
  await page.reload();
  await checkDownload();
});

for (const width of [390, 1440]) test(`a partial deletion leaves an open draft readable after reentry at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const { id, first, second } = await page.evaluate(async () => {
    const { createSession, sessions } = await import('/src/data/db.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/b1-summary-reading.json' as string);
    const { id } = await createSession(lesson);
    await sessions.update(id, { syncSessionId: 'old:practice' });
    return { id, first: lesson.materials[0].questions[0].id, second: lesson.materials[1].questions[0].id };
  });
  await page.goto(`/learn/${id}`);
  if (width < 1200) await page.locator('.question-sheet-toggle').click();
  const answer = page.locator('.workspace-question textarea').first();
  await answer.fill('Still here.');
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  if (width < 1200) {
    await page.keyboard.press('Escape');
    await expect(page.locator('.workspace-questions')).toHaveAttribute('data-open', 'false');
  }
  await page.evaluate(async second => {
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    const { purgeDeletedRecords } = await import('/src/data/deletion.ts' as string);
    await appendSyncEvent('local-guest', { type: 'deletion', payload: { target: 'record', targetId: 'old:practice:' + second } });
    await purgeDeletedRecords('local-guest');
  }, second);
  const warning = '部分记录已删除，无法提交这次练习。你仍可查看草稿。';
  await expect(page.getByText(warning, { exact: true })).toBeVisible();
  await expect(answer).toBeDisabled();
  async function checkDownload() {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: '下载当前答案' }).click();
    const file = await pending;
    expect(JSON.parse(readFileSync(await file.path(), 'utf8'))).toEqual({
      sessionId: id, status: 'draft', answers: { [first]: 'Still here.' }, skipped: [],
    });
  }
  await checkDownload();
  await page.goto('/progress');
  const row = page.locator('.history').filter({ has: page.locator('a[href="/learn/' + id + '"]') });
  await expect(row.getByText(warning, { exact: true })).toBeVisible();
  await row.locator('.history-records-toggle').click();
  await expect(row.getByRole('link', { name: '继续作答' })).toHaveCount(0);
  await row.locator('a[href="/learn/' + id + '"]').first().click();
  await expect(answer).toHaveValue('Still here.');
  await expect(answer).toBeDisabled();
  await expect(page.getByText(warning, { exact: true })).toBeVisible();
  await checkDownload();
});

for (const mode of ['practice', 'test', 'check', 'untouched'] as const) test(`remote session removal releases the editor and limits draft recovery in ${mode}`, async ({ page }) => {
  const lesson = JSON.parse(readFileSync(`tests/fixtures/content/${mode === 'check' ? 'a1-check-reading' : 'b1-summary-reading'}.json`, 'utf8')) as Lesson;
  const [first, second] = lesson.materials.flatMap(item => item.questions);
  await page.goto('/today');
  const id = await page.evaluate(async ({ lesson, mode, second }) => {
    const { createSession, sessions } = await import('/src/data/db.ts' as string);
    const { asTestLesson } = await import('/src/shared/content.ts' as string);
    const { id } = await createSession(mode === 'test' ? asTestLesson(lesson) : lesson);
    if (mode !== 'check') await sessions.update(id, {
      workspace: { drafts: { [second]: 'An earlier answer from another tab.' }, assistance: {} },
    });
    return id;
  }, { lesson, mode, second: second.id });
  await page.goto(`/learn/${id}`);
  if (mode === 'check') {
    await page.locator('.check-intro button.primary').click();
    await page.locator('.workspace-question label').first().click();
  } else {
    await expect(page.locator('.material-workspace')).toBeVisible();
    if (mode !== 'untouched') await page.locator('.workspace-question textarea').first().fill('Edited on this device.');
  }
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  await page.evaluate(async ({ id, questions }) => {
    const { validateSyncBatch } = await import('/src/shared/sync.ts' as string);
    const { receiveSyncBatch } = await import('/src/data/sync.ts' as string);
    const { purgeDeletedRecords } = await import('/src/data/deletion.ts' as string);
    const { batch, hash } = await validateSyncBatch({
      product: 'Lingfern', formatVersion: 1, profileId: 'local-guest', deviceId: 'remote', batchId: 'removed-session',
      events: questions.map((question, index) => ({
        type: 'deletion', id: `remote-delete-${index}`, deviceId: 'remote', counter: index + 1,
        occurredAt: '2026-11-01T00:00:00.000Z', payload: { target: 'record', targetId: `${id}:${question}` },
      })),
    });
    await receiveSyncBatch('local-guest', batch, hash);
    await purgeDeletedRecords('local-guest');
  }, { id, questions: lesson.materials.flatMap(item => item.questions.map(question => question.id)) });
  await expect(page.locator('.material-workspace')).toHaveCount(0);
  await expect(page.getByText('本次作答记录已删除。', { exact: true })).toBeVisible();
  const download = page.getByRole('button', { name: '下载当前答案' });
  if (mode === 'practice' || mode === 'test') {
    await expect(download).toBeVisible();
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('a[href="/progress"]').last().click();
    await expect(download).toBeVisible();
    const pending = page.waitForEvent('download');
    await download.click();
    const file = await pending;
    expect(JSON.parse(readFileSync(await file.path(), 'utf8'))).toEqual({
      sessionId: id, status: 'draft', answers: { [first.id]: 'Edited on this device.' }, skipped: [],
    });
  } else await expect(download).toHaveCount(0);
  await expect.poll(() => page.evaluate(async id => {
    const { sessions, sessionLockName, whenLearningIdle } = await import('/src/data/db.ts' as string);
    return {
      locked: (await navigator.locks.query()).held?.some(lock => lock.name === sessionLockName(id)),
      idle: await whenLearningIdle(() => true), present: !!await sessions.get(id),
    };
  }, id)).toEqual({ locked: false, idle: true, present: false });
  await page.reload();
  await expect(page.locator('[role=alert]').first()).toBeVisible();
  await expect(download).toHaveCount(0);
});
