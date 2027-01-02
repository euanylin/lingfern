import { expect, test } from '@playwright/test';
import { holdEnter } from './keyboard';
import { readFileSync } from 'node:fs';
import { languagePacks } from '../../src/locales';
import { failNextSessionWrite, openSnapshot, focusQuestion } from './workspace';
import { showLearningPane } from './learning-pane';

test('returning to a passage restores only the hints opened on each question', async ({ page }) => {
  const { id, lesson } = await openSnapshot(page, 'a1-reading');
  const first = await focusQuestion(page, lesson, 2);
  const second = await focusQuestion(page, lesson, 3);
  const hint = second.locator('.hint');
  await hint.focus();
  await holdEnter(page, () => expect(second.locator('.hint-text')).toHaveCount(1));
  const { id: material, question } = lesson.materials.flatMap(({ id, questions }) =>
    questions.map(question => ({ id, question })))[3];
  const level = await page.evaluate(async ([id, material, question]) => {
    const { sessions, shownHintLevel } = await import('/src/data/db.ts' as string);
    return shownHintLevel(await sessions.get(id), material, question);
  }, [id, material, question.id]);
  expect(level).toBe(1);
  await page.reload();
  await expect(second.locator('.hint-text')).toHaveCount(1);
  await expect(first.locator('.hint-text')).toHaveCount(0);
  await hint.click();
  await expect(second.locator('.hint-text')).toHaveCount(2);
  await focusQuestion(page, lesson, 0);
  await focusQuestion(page, lesson, 2);
  await expect(first.locator('.hint-text')).toHaveCount(0);
  await expect(second.locator('.hint-text')).toHaveCount(2);
});

for (const width of [1440, 375]) test(`switching profiles retires the open learning view without losing its saved draft: ${width}`, async ({ page, context }) => {
  await page.setViewportSize({ width, height: 900 });
  if (width === 1440) await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalRenew = renewSession; renewSession = async (...args) => { if (window.holdLearningHeartbeat) { window.holdLearningHeartbeat = false; await new Promise(resolve => window.releaseLearningHeartbeat = resolve); } return originalRenew(...args); };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await focusQuestion(page, lesson, 0);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  const questionId = lesson.materials[0].questions[0].id;
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.drafts[questionId], { id, questionId })).toBe(1);
  if (width === 1440) {
    await page.evaluate(() => Reflect.set(window, 'holdLearningHeartbeat', true));
    await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releaseLearningHeartbeat')), { timeout: 10_000 }).toBe('function');
  }
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('.settings-page')).toBeVisible();
  await other.evaluate(async () => {
    const { db, profiles, settings } = await import('/src/data/db.ts' as string);
    await db.transaction('rw', profiles, settings, async () => {
      await profiles.add({ id: 'isolated-learning-scope', name: 'Scope regression', createdAt: new Date().toISOString(), preferences: { interests: [], step: 3, completed: true } });
      await settings.put({ key: 'profile:isolated-learning-scope:locale', value: 'en' });
      await settings.put({ key: 'activeProfile', value: 'isolated-learning-scope' });
    });
  });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.material-workspace')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText(languagePacks.en.app.missing);
  if (width === 1440) await page.evaluate(() => Reflect.get(window, 'releaseLearningHeartbeat')());
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).owner, id)).toBeUndefined();
  const saved = await page.evaluate(async ({ id, questionId }) => {
    const { sessions, attempts } = await import('/src/data/db.ts' as string);
    const session = await sessions.get(id);
    return { profileId: session.profileId, answer: session.workspace.drafts[questionId], newProfileAttempts: await attempts.where('profileId').equals('isolated-learning-scope').count() };
  }, { id, questionId });
  expect(saved).toEqual({ profileId: 'local-guest', answer: 1, newProfileAttempts: 0 });
  await other.evaluate(async () => { const { settings } = await import('/src/data/db.ts' as string); await settings.put({ key: 'activeProfile', value: 'local-guest' }); });
  await expect(page.locator('.material-workspace')).toBeVisible();
  await focusQuestion(page, lesson, 0);
  await expect(page.getByRole('radio', { name: 'At the library.' })).toBeChecked();
  await other.close();
});

test('a rejected learning claim releases its Web Lock before retry', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('#practice-section-title')).toBeVisible();
  const lesson = JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8'));
  const id = await page.evaluate(async lesson => {
    const { createSession, claimSession } = await import('/src/data/db.ts' as string);
    const session = await createSession(lesson);
    await claimSession(session.id, 'synthetic-held-owner');
    return session.id;
  }, lesson);
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalClaim = claimSession; claimSession = async (...args) => { claimSession = originalClaim; await new Promise(resolve => window.releaseLearningClaim = resolve); return originalClaim(...args); };` });
  });
  await page.goto(`/learn/${id}`);
  const status = page.locator('main section').getByRole('status');
  await expect(status).toHaveText(languagePacks['zh-Hans'].app.loading);
  await expect(status).toHaveCSS('clip', 'rect(0px, 0px, 0px, 0px)');
  await expect(page.locator('main h1, .material-workspace')).toHaveCount(0);
  await expect(page.locator('.session-header .back-button')).toBeVisible();
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseLearningClaim') === 'function');
  await page.evaluate(() => Reflect.get(window, 'releaseLearningClaim')());
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.busy);
  await expect.poll(() => page.evaluate(async id => (await navigator.locks.query()).held?.some(lock => lock.name === `lingfern-session:${id}`), id)).toBe(false);
  await page.evaluate(async id => { const { releaseSession } = await import('/src/data/db.ts' as string); await releaseSession(id, 'synthetic-held-owner'); }, id);
  await page.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true }).click();
  await expect(page.locator('.material-workspace')).toBeVisible();
});

test('a failed initial answer read releases the claimed session and retries before showing the workspace', async ({ page }) => {
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const originalWhere = attempts.where.bind(attempts);
      attempts.where = key => {
        if (key !== 'sessionId') return originalWhere(key);
        attempts.where = originalWhere;
        return { equals: () => ({ toArray: async () => { throw new Error('READ'); } }) };
      };` });
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.readError);
  await expect(page.locator('.material-workspace')).toHaveCount(0);
  await expect.poll(() => page.evaluate(async id => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const row = await sessions.get(id);
    return [row?.owner ?? null, row?.leaseUntil];
  }, id)).toEqual([null, 0]);
  await page.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true }).press('Enter');
  await expect(page.locator('.material-workspace')).toBeVisible();
});

test('a failed answer stays recoverable when a profile switch is declined', async ({ page }) => {
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await focusQuestion(page, lesson, 0);
  await failNextSessionWrite(page);
  const answer = page.getByRole('radio', { name: 'At the library.' });
  await answer.check();
  const retry = page.locator('.material-workspace [role=alert]').getByRole('button', { name: '重试', exact: true });
  await expect(retry).toBeVisible();
  const prompts: string[] = [];
  page.on('dialog', async dialog => { prompts.push(dialog.message()); await dialog.dismiss(); });
  await page.evaluate(async () => {
    const { profiles, settings } = await import('/src/data/db.ts' as string);
    await profiles.add({ id: 'other', name: 'Other', createdAt: new Date().toISOString() });
    await settings.put({ key: 'activeProfile', value: 'other' });
  });
  await expect.poll(() => prompts.length).toBe(1);
  await expect(answer).toBeChecked();
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const session = await sessions.get(id);
    return [session.profileId, session.workspace.drafts[questionId]];
  }, { id, questionId: lesson.materials[0].questions[0].id })).toEqual(['local-guest', 1]);
});

test('switching profiles preserves drafts queued behind an unfinished save', async ({ page, context }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalDraftSave = saveWorkspaceDraft; let draftCalls = 0; saveWorkspaceDraft = async (...args) => { const call = ++draftCalls; try { const saved = await originalDraftSave(...args); if (call === 1) await new Promise(resolve => window.releaseFirstDraftSave = resolve); return saved; } finally { window.finishedDraftSaves = (window.finishedDraftSaves || 0) + 1; } };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await focusQuestion(page, lesson, 0);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releaseFirstDraftSave'))).toBe('function');
  await page.getByRole('radio', { name: 'At the café.' }).check();
  await expect(page.getByRole('radio', { name: 'At the café.' })).toBeChecked();
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('.settings-page')).toBeVisible();
  await other.evaluate(async () => {
    const { db, profiles, settings } = await import('/src/data/db.ts' as string);
    await db.transaction('rw', profiles, settings, async () => {
      await profiles.add({ id: 'queued-draft-scope', name: 'Queued draft regression', createdAt: new Date().toISOString(), preferences: { interests: [], step: 3, completed: true } });
      await settings.put({ key: 'profile:queued-draft-scope:locale', value: 'en' });
      await settings.put({ key: 'activeProfile', value: 'queued-draft-scope' });
    });
  });
  await expect(page.locator('.material-workspace')).toBeVisible();
  const questionId = lesson.materials[0].questions[0].id;
  const beforeFlush = await page.evaluate(async ({ id, questionId }) => {
    const session = await (await import('/src/data/db.ts' as string)).sessions.get(id);
    return { owner: session.owner, draft: session.workspace.drafts[questionId] };
  }, { id, questionId });
  await test.info().attach('pending-draft-state', { body: JSON.stringify(beforeFlush), contentType: 'application/json' });
  await page.evaluate(() => Reflect.get(window, 'releaseFirstDraftSave')());
  await expect(page.locator('.material-workspace')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText(languagePacks.en.app.missing);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'finishedDraftSaves'))).toBe(2);
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.drafts[questionId], { id, questionId })).toBe(0);
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).owner, id)).toBeUndefined();
  await other.close();
});

test('a delayed draft failure cannot discard an answer on a profile change', async ({ page }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const saveAnswer = saveWorkspaceDraft;
      saveWorkspaceDraft = async (...args) => {
        saveWorkspaceDraft = saveAnswer;
        await new Promise(resolve => window.rejectDraft = resolve);
        throw new Error('SYNTHETIC_DRAFT_FAILURE');
      };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await focusQuestion(page, lesson, 0);
  const answer = page.getByRole('radio', { name: 'At the library.' });
  await answer.check();
  await page.waitForFunction(() => typeof Reflect.get(window, 'rejectDraft') === 'function');
  const prompts: string[] = [];
  page.on('dialog', async dialog => { prompts.push(dialog.message()); await dialog.dismiss(); });
  await page.evaluate(async () => {
    const { profiles, settings } = await import('/src/data/db.ts' as string);
    await profiles.add({ id: 'other', name: 'Other', createdAt: new Date().toISOString() });
    await settings.put({ key: 'activeProfile', value: 'other' });
  });
  await expect.poll(() => prompts.length).toBe(1);
  await page.evaluate(() => Reflect.get(window, 'rejectDraft')());
  await expect(answer).toBeChecked();
  const retry = page.locator('.material-workspace [role=alert]').getByRole('button', { name: '重试', exact: true });
  await retry.click();
  const questionId = lesson.materials[0].questions[0].id;
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => {
    const session = await (await import('/src/data/db.ts' as string)).sessions.get(id);
    return [session.profileId, session.workspace?.drafts[questionId]];
  }, { id, questionId })).toEqual(['local-guest', 1]);
});

for (const width of [1440, 375]) test(`leaving through the task back button preserves queued drafts: ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalDraftSave = saveWorkspaceDraft; let draftCalls = 0; saveWorkspaceDraft = async (...args) => { const call = ++draftCalls; try { const saved = await originalDraftSave(...args); if (call === 1) await new Promise(resolve => window.releaseFirstDraftSave = resolve); return saved; } finally { window.finishedDraftSaves = (window.finishedDraftSaves || 0) + 1; } };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await focusQuestion(page, lesson, 0);
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releaseFirstDraftSave'))).toBe('function');
  await page.getByRole('radio', { name: 'At the café.' }).check();
  page.on('dialog', dialog => dialog.accept());
  await page.locator('.session-header .back-button').click();
  await expect(page.locator('.material-workspace')).toHaveCount(0);
  await page.locator('.session-header .back-button').click();
  await expect(page).toHaveURL(`/learn/${id}`);
  await page.evaluate(() => Reflect.get(window, 'releaseFirstDraftSave')());
  await expect(page).toHaveURL('/today');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'finishedDraftSaves'))).toBe(2);
  const questionId = lesson.materials[0].questions[0].id;
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.drafts[questionId], { id, questionId })).toBe(0);
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).owner, id)).toBeUndefined();
  await expect.poll(() => page.evaluate(async id => (await navigator.locks.query()).held?.some(lock => lock.name === `lingfern-session:${id}`), id)).toBe(false);
  await page.goto(`/learn/${id}`);
  await focusQuestion(page, lesson, 0);
  await expect(page.getByRole('radio', { name: 'At the café.' })).toBeChecked();
  expect(await page.pageErrors()).toEqual([]);
});

test('a transient heartbeat failure preserves the open reading note through retry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalRenew = renewSession; renewSession = async (...args) => { if (window.failLearningHeartbeat || window.failLearningRetry) { window.failLearningHeartbeat = false; throw new Error('SYNTHETIC_STORAGE_FAILURE'); } return originalRenew(...args); };` });
  });
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await page.locator('.reading-notes summary').click();
  const note = page.locator('.reading-notes textarea');
  await note.fill('Preserve this unsaved note through heartbeat retry.');
  await page.evaluate(() => Reflect.set(window, 'failLearningHeartbeat', true));
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 10_000 });
  await expect(note).toHaveValue('Preserve this unsaved note through heartbeat retry.');
  await page.evaluate(() => Reflect.set(window, 'failLearningRetry', true));
  await page.getByRole('alert').getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.saveError);
  await expect(note).toHaveValue('Preserve this unsaved note through heartbeat retry.');
  expect(await page.evaluate(async id => (await navigator.locks.query()).held?.some(lock => lock.name === `lingfern-session:${id}`), id)).toBe(true);
  await page.evaluate(() => Reflect.set(window, 'failLearningRetry', false));
  await page.getByRole('alert').getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(note).toHaveValue('Preserve this unsaved note through heartbeat retry.');
  await page.locator('.reading-notes button', { hasText: '保存笔记' }).click();
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).readingAnnotations?.[0]?.note, id)).toBe('Preserve this unsaved note through heartbeat retry.');
});

test('a failed profile refresh preserves the open reading note through retry', async ({ page }) => {
  await openSnapshot(page, 'a1-reading', true);
  await page.locator('.reading-notes summary').click();
  const note = page.locator('.reading-notes textarea');
  await note.fill('Keep my note during a profile read failure.');
  await page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const get = profiles.get.bind(profiles), profile = await get('local-guest');
    Reflect.set(window, 'failProfileRead', true);
    profiles.get = (key: string) => Reflect.get(window, 'failProfileRead') ? Promise.reject(new Error('Synthetic profile read failure')) : get(key);
    await profiles.put({ ...profile, name: 'Synthetic profile refresh' });
  });
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(languagePacks['zh-Hans'].app.readError);
  const retry = alert.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true });
  await retry.click();
  await expect(alert).toContainText(languagePacks['zh-Hans'].app.readError);
  await expect(note).toHaveValue('Keep my note during a profile read failure.');
  await page.evaluate(() => Reflect.set(window, 'failProfileRead', false));
  await retry.click();
  await expect(alert).toHaveCount(0);
  await expect(note).toHaveValue('Keep my note during a profile read failure.');
});

test('another tab taking the lease does not discard the open reading note', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await page.locator('.reading-notes summary').click();
  const note = page.locator('.reading-notes textarea');
  const text = 'Keep my note until this tab can reclaim the session.';
  await note.fill(text);
  await page.evaluate(async id => {
    const { db, settings, sessions, claimSession } = await import('/src/data/db.ts' as string);
    await db.transaction('rw', sessions, settings, async () => {
      await sessions.update(id, { leaseUntil: 0 });
      await claimSession(id, 'synthetic-other-tab');
    });
  }, id);
  await page.clock.fastForward(5000);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(languagePacks['zh-Hans'].app.busy);
  await expect(note).toHaveValue(text);
  const retry = alert.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true });
  await retry.click();
  await expect(alert).toContainText(languagePacks['zh-Hans'].app.busy);
  await expect(note).toHaveValue(text);
  await page.evaluate(async id => (await import('/src/data/db.ts' as string)).releaseSession(id, 'synthetic-other-tab'), id);
  await retry.click();
  await expect(alert).toHaveCount(0);
  await expect(note).toHaveValue(text);
  await page.locator('.reading-notes button', { hasText: '保存笔记' }).click();
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).readingAnnotations?.[0]?.note, id)).toBe(text);
});

for (const submit of [false, true]) test(`a peer moving to another passage preserves an unsaved local note (submit=${submit})`, async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await page.locator('.reading-notes summary').click();
  const note = page.locator('.reading-notes textarea'), text = 'Local note for the first passage.';
  await note.fill(text);
  const questionIds = lesson.materials.map(material => material.questions[0].id);
  await page.evaluate(async ({ id, questionIds, submit }) => {
    const { sessions, claimSession, selectWorkspaceQuestion, saveWorkspaceDraft, submitWorkspace, releaseSession } = await import('/src/data/db.ts' as string);
    const peer = 'synthetic-other-tab';
    await sessions.update(id, { leaseUntil: 0 });
    await claimSession(id, peer);
    await selectWorkspaceQuestion(id, peer, questionIds[1]);
    if (submit) {
      for (const questionId of questionIds) await saveWorkspaceDraft(id, peer, questionId, 0);
      await submitWorkspace(id, peer);
    }
    await releaseSession(id, peer);
  }, { id, questionIds, submit });
  await page.clock.fastForward(5000);
  const alert = page.getByRole('alert'), t = languagePacks['zh-Hans'].app;
  await expect(alert).toContainText(t.conflict);
  await expect(note).toHaveValue(text);
  const retry = alert.getByRole('button', { name: t.retry, exact: true });
  page.once('dialog', dialog => dialog.dismiss());
  await retry.click();
  await expect(note).toHaveValue(text);
  page.once('dialog', dialog => dialog.accept());
  await retry.click();
  await expect(page.locator('.workspace-material')).toContainText(lesson.materials[1].title);
  await expect(alert).toHaveCount(0);
  if (submit) await expect(page.locator('#workspace-result')).toBeVisible();
});

test('reopening a stale reading note keeps the note saved in another tab', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await page.locator('.reading-notes summary').click();
  const note = page.locator('.reading-notes textarea');
  await expect(note).toHaveValue('');
  const other = await context.newPage();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
  await page.evaluate(async id => (await import('/src/data/db.ts' as string)).sessions.update(id, { leaseUntil: 0 }), id);
  await other.goto(page.url());
  // The clock also controls the second tab's initialization.
  await page.clock.resume();
  await expect(other.locator('.material-workspace')).toBeVisible();
  await other.locator('.reading-notes summary').click();
  const answer = 'Keep the note from the second tab.';
  await other.locator('.reading-notes textarea').fill(answer);
  await other.locator('.reading-notes button', { hasText: '保存笔记' }).click();
  const saved = () => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).readingAnnotations?.[0]?.note, id);
  await expect.poll(saved).toBe(answer);
  await page.clock.fastForward(5000);
  const alert = page.getByRole('alert'), t = languagePacks['zh-Hans'].app;
  await expect(alert).toContainText(t.busy);
  await other.locator('.session-header .back-button').click();
  await expect(other).toHaveURL('/today');
  await other.close();
  const retry = alert.getByRole('button', { name: t.retry, exact: true });
  await retry.click();
  await expect(alert).toContainText(t.conflict);
  await expect(note).toHaveValue('');
  await retry.click();
  await expect(alert).toHaveCount(0);
  await page.locator('.reading-notes summary').click();
  await expect(note).toHaveValue(answer);
  await expect.poll(saved).toBe(answer);
});

test('reclaim compares the last saved answer even if another tab writes after the warning', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  const question = await focusQuestion(page, lesson, 0);
  const selected = question.getByRole('radio', { name: 'At the library.' });
  await selected.check();
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  const take = () => page.evaluate(async id => {
    const { sessions, claimSession } = await import('/src/data/db.ts' as string);
    await sessions.update(id, { leaseUntil: 0 });
    await claimSession(id, 'peer');
  }, id);
  const alert = page.getByRole('alert'), t = languagePacks['zh-Hans'].app;
  const retry = alert.getByRole('button', { name: t.retry, exact: true });
  for (const changed of [false, true]) {
    await take();
    await page.clock.fastForward(5000);
    await expect(alert).toContainText(t.busy);
    await page.evaluate(async ({ id, changed }) => {
      const { saveWorkspaceDraft, releaseSession } = await import('/src/data/db.ts' as string);
      if (changed) await saveWorkspaceDraft(id, 'peer', 'library-place', 0);
      await releaseSession(id, 'peer');
    }, { id, changed });
    await retry.click();
    if (changed) await expect(alert).toContainText(t.conflict);
    else await expect(alert).toHaveCount(0);
    await expect(selected).toBeChecked();
  }
  await retry.click();
  await expect((await focusQuestion(page, lesson, 0)).getByRole('radio', { name: 'At the café.' })).toBeChecked();
});

test('failure to clear a session lease still lets the user leave and resume in another tab', async ({ page, context }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const originalLeaseRelease = releaseSession;
      releaseSession = async (...args) => {
        if (window.failLeaseRelease) { window.failLeaseRelease = false; throw new Error('Synthetic lease release failure'); }
        return originalLeaseRelease(...args);
      };` });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  const question = await focusQuestion(page, lesson, 0);
  await question.getByRole('radio', { name: 'At the library.' }).check();
  const questionId = lesson.materials[0].questions[0].id;
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace?.drafts[questionId], { id, questionId })).toBe(1);
  await page.evaluate(() => Reflect.set(window, 'failLeaseRelease', true));
  await page.locator('.session-header .back-button').click();
  await expect(page).toHaveURL('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const other = await context.newPage();
  await other.goto(new URL(`/learn/${id}`, page.url()).href);
  await expect(other.locator('.material-workspace')).toBeVisible();
  await expect((await focusQuestion(other, lesson, 0)).getByRole('radio', { name: 'At the library.' })).toBeChecked();
  await other.close();
});

test('the open workspace follows answers committed in another tab', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  const first = await focusQuestion(page, lesson, 0);
  await first.getByRole('radio', { name: 'At the library.' }).check();
  const questionIds = lesson.materials.map(material => material.questions[0].id);
  await expect.poll(() => page.evaluate(async ({ id, questionId }) => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace?.drafts[questionId], { id, questionId: questionIds[0] })).toBe(1);
  await page.evaluate(async ({ id, questionIds }) => {
    const { sessions, claimSession, saveWorkspaceDraft, submitWorkspace, releaseSession } = await import('/src/data/db.ts' as string);
    const otherOwner = 'synthetic-other-tab';
    await sessions.update(id, { leaseUntil: 0 });
    await claimSession(id, otherOwner);
    for (const questionId of questionIds) await saveWorkspaceDraft(id, otherOwner, questionId, 0);
    await submitWorkspace(id, otherOwner);
    await releaseSession(id, otherOwner);
  }, { id, questionIds });
  await page.clock.fastForward(5000);
  await expect(page.locator('#workspace-result')).toBeVisible();
  await expect(first.getByRole('radio', { name: 'At the café.' })).toBeChecked();
  await expect(first.getByRole('radio', { name: 'At the library.' })).not.toBeChecked();
});

for (const unsaved of [false, true]) test(`a peer submission refreshes skips and preserves local draft export (unsaved=${unsaved})`, async ({ page }) => {
  if (!unsaved) await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id, lesson } = await openSnapshot(page, 'b1-summary-reading');
  const [first, second] = lesson.materials.map(material => material.questions[0].id);
  const w = languagePacks['zh-Hans'].workspace, t = languagePacks['zh-Hans'].app;
  const section = await focusQuestion(page, lesson, 0), field = section.getByRole('textbox');
  const local = 'Original response in this tab.';
  if (unsaved) await failNextSessionWrite(page);
  await field.fill(local);
  if (unsaved) await expect(page.getByRole('alert')).toContainText(t.saveError);
  else {
    await section.getByRole('button', { name: w.skip, exact: true }).click();
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace?.skipped, id)).toEqual([first]);
    await showLearningPane(page, 'material');
  }
  await page.evaluate(async ({ id, first, second }) => {
    const { sessions, claimSession, selectWorkspaceQuestion, skipWorkspaceQuestion, saveWorkspaceDraft, submitWorkspace, releaseSession } = await import('/src/data/db.ts' as string);
    const peer = 'synthetic-other-tab';
    await sessions.update(id, { leaseUntil: 0 });
    await claimSession(id, peer);
    await skipWorkspaceQuestion(id, peer, first, false);
    await saveWorkspaceDraft(id, peer, first, 'Submitted in the other tab.');
    await selectWorkspaceQuestion(id, peer, second, true);
    await saveWorkspaceDraft(id, peer, second, 'Partial response in the other tab.');
    await skipWorkspaceQuestion(id, peer, second, true);
    await submitWorkspace(id, peer);
    await releaseSession(id, peer);
  }, { id, first, second });
  await page.clock.fastForward(5000);
  await expect(page.locator('#workspace-result')).toHaveCount(1);
  if (!unsaved) await expect(page.locator('.question-panel')).toHaveAttribute('data-open', 'false');
  await expect(page.locator('.workspace-material')).toContainText(lesson.materials[0].title);
  await showLearningPane(page, 'question');
  await expect(page.locator('#workspace-result')).toBeVisible();
  await expect(field).toHaveValue('Submitted in the other tab.');
  const card = page.locator('.workspace-card button');
  await expect(card.nth(0)).toHaveAttribute('data-skipped', 'false');
  await expect(card.nth(1)).toHaveAttribute('data-skipped', 'true');
  await expect(page.locator('.workspace-review').getByText(w.skipped, { exact: true })).toHaveCount(1);
  await expect((await focusQuestion(page, lesson, 1)).getByRole('textbox')).toHaveValue('Partial response in the other tab.');
  await expect((await focusQuestion(page, lesson, 0)).getByRole('textbox')).toHaveValue('Submitted in the other tab.');
  if (unsaved) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: t.export, exact: true }).click();
    const draft = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
    expect(draft).toMatchObject({ sessionId: id, answers: { [first]: local }, skipped: [] });
    expect(draft.answers).not.toHaveProperty(second);
    await expect(page.getByRole('alert').getByRole('button', { name: t.retry, exact: true })).toHaveCount(0);
  }
  const backup = await page.evaluate(async id => {
    const { inspectBackup, exportBackup } = await import('/src/data/backup.ts' as string);
    const { records } = await inspectBackup(await exportBackup('local-guest'));
    return records.sessions.find((row: { id: string }) => row.id === id)?.workspace;
  }, id);
  expect(backup).toMatchObject({ skipped: [second], drafts: { [first]: 'Submitted in the other tab.', [second]: 'Partial response in the other tab.' } });
});

test('a peer submission keeps the listening card and current recording together', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.clock.install();
  const { id, lesson } = await openSnapshot(page, 'a1-listening');
  const ids = lesson.materials.map(material => material.questions[0].id);
  await page.evaluate(async ({ id, ids }) => {
    const { sessions, claimSession, selectWorkspaceQuestion, recordPlayback, saveWorkspaceDraft, submitWorkspace, releaseSession } = await import('/src/data/db.ts' as string);
    const peer = 'synthetic-other-tab';
    await sessions.update(id, { leaseUntil: 0 });
    await claimSession(id, peer);
    for (const question of ids) {
      await selectWorkspaceQuestion(id, peer, question);
      await recordPlayback(id, peer, question, false);
      await recordPlayback(id, peer, question, true);
      await saveWorkspaceDraft(id, peer, question, 0);
    }
    await submitWorkspace(id, peer);
    await releaseSession(id, peer);
  }, { id, ids });
  await page.clock.fastForward(5000);
  await expect(page.locator('#workspace-result')).toBeVisible();
  for (const index of [ids.length - 1, 0]) {
    if (index === 0) await focusQuestion(page, lesson, index);
    await expect(page.locator('audio')).toHaveAttribute('src', lesson.materials[index].audio!.src);
    await expect(page.locator('.workspace-card button').nth(index)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('.workspace-question[data-selected=true] h2')).toHaveAttribute('id', 'prompt-' + ids[index]);
  }
});

test('a failed strict-check start shows its retry action without revealing the material', async ({ page }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalBeginCheck = beginCheck; beginCheck = async (...args) => { if (window.failCheckStart) { window.failCheckStart = false; throw new Error('SYNTHETIC_STORAGE_FAILURE'); } return originalBeginCheck(...args); };` });
  });
  const lesson = JSON.parse(readFileSync('tests/fixtures/content/a1-check-reading.json', 'utf8'));
  await page.goto('/today');
  await expect(page.locator('#practice-section-title')).toBeVisible();
  const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await page.goto(`/learn/${id}`);
  await expect(page.locator('.check-intro')).toBeVisible();
  await page.evaluate(() => Reflect.set(window, 'failCheckStart', true));
  await page.getByRole('button', { name: languagePacks['zh-Hans'].app.checkBegin, exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.saveError);
  await expect(page.locator('.material-workspace,.passage')).toHaveCount(0);
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).checkStartedAt, id)).toBeUndefined();
  await page.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true }).click();
  await expect(page.locator('.check-intro')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: languagePacks['zh-Hans'].app.checkBegin, exact: true }).click();
  await expect(page.locator('.material-workspace')).toBeVisible();
  await expect(page.locator('.workspace-hints,.teaching,.workspace-review')).toHaveCount(0);
});
