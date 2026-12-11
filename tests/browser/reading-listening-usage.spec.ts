import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Lesson } from '../../src/shared/content';
import { completeWorkspace, fillQuestion, focusQuestion, openSnapshot, playMaterial, submitWorkspace, verifyWorkspace } from './workspace';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
});

const databaseModule = /\/src\/data\/db\.ts(?:\?.*)?$/;

async function holdNextExposure(page: Page) {
  await page.route(databaseModule, async route => {
    const response = await route.fetch();
    // Delay the caller after the real database transaction. Native audio runs unchanged.
    await route.fulfill({ response, body: `${await response.text()}
const saveExposure = markExposure;
markExposure = async function(...args) {
  await saveExposure(...args);
  if (window.holdPlaybackExposure) {
    window.holdPlaybackExposure = false;
    await new Promise(resolve => { window.releasePlaybackExposure = resolve; });
  }
};` });
  });
  await page.addInitScript(() => { (window as Window & { holdPlaybackExposure?: boolean }).holdPlaybackExposure = true; });
}

test('a short recording that ends during a save is ready to replay, then scores once', async ({ page }) => {
  await holdNextExposure(page);
  const { id, lesson } = await openSnapshot(page, 'a1-listening', true);
  const first = lesson.materials[0].questions[0];
  await fillQuestion(await focusQuestion(page, lesson, 0), first);
  const audio = page.locator('audio'), playback = page.locator('.audio-play');
  await audio.evaluate((element: HTMLAudioElement) => { element.muted = true; });
  await playback.click();
  await expect.poll(() => page.evaluate(() => typeof (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure)).toBe('function');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.ended && element.duration > 0)).toBe(true);
  await page.evaluate(() => {
    const release = (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure;
    if (!release) throw new Error('Playback save was not held');
    release();
  });
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.audioCompleted, id)).toBe(true);
  await expect(playback).toHaveAccessibleName('播放 / 重听');
  await playMaterial(page);
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.playbackRequests, id)).toBe(2);
  await expect(playback).toHaveAccessibleName('播放 / 重听');

  for (const [index, material] of lesson.materials.entries()) {
    if (!index) continue;
    await fillQuestion(await focusQuestion(page, lesson, index), material.questions[0]);
    await playMaterial(page);
  }
  await submitWorkspace(page);
  await verifyWorkspace(page, lesson);
  await page.reload();
  await expect(page.locator('.workspace-review')).toHaveCount(4);
  const records = await page.evaluate(async id => (await import('/src/data/db.ts' as string)).attempts.where('sessionId').equals(id).toArray(), id);
  expect(records).toHaveLength(4);
  expect(records.find((record: { questionId: string }) => record.questionId === first.id).assistance.playbackRequests).toBe(2);
});

test('mobile Reading Test saves and restores answers without enabling Practice assistance', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const source = JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')) as Lesson;
  await page.goto('/today');
  const { id, lesson } = await page.evaluate(async fixture => {
    const { asTestLesson } = await import('/src/shared/content.ts' as string);
    const { createSession } = await import('/src/data/db.ts' as string);
    const lesson = asTestLesson(fixture);
    return { id: (await createSession(lesson)).id, lesson: lesson as Lesson };
  }, source);
  await page.goto(`/learn/${id}`);
  const question = lesson.materials[0].questions[0];
  await fillQuestion(await focusQuestion(page, lesson, 0), question);
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  await expect(page.locator('.teaching,.hint,.workspace-review')).toHaveCount(0);
  await page.reload();
  const restored = await focusQuestion(page, lesson, 0);
  if (!('options' in question)) throw new Error('Expected a reading choice fixture');
  await expect(restored.getByRole('radio').nth(question.answer)).toBeChecked();
  await completeWorkspace(page, lesson);
  await verifyWorkspace(page, lesson);
  await expect(page.locator('.ai-handoff,.self-assessment,.api-grade-controls')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.workspace-review')).toHaveCount(lesson.materials.flatMap(material => material.questions).length);
});

test('Listening Practice retries failed media, preserves completed tracks on advance, and resumes', async ({ page }) => {
  test.setTimeout(60_000);
  await holdNextExposure(page);
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/content/a1-listening.json', import.meta.url), 'utf8')) as Lesson;
  const firstSource = fixture.materials[0].audio!.src;
  const firstPath = new URL(firstSource, 'http://localhost').pathname;
  const recording = (url: URL) => url.pathname === firstPath;
  await page.route(recording, route => route.fulfill({ status: 503, body: 'Audio unavailable' }));
  const { id, lesson } = await openSnapshot(page, 'a1-listening', true);
  const audio = page.locator('audio'), playback = page.locator('.audio-play');
  const retry = page.locator('.workspace-player [role=alert]').getByRole('button').first();
  await expect(retry).toBeVisible();
  await page.unroute(recording);
  await audio.evaluate((element: HTMLAudioElement) => { element.muted = true; });
  await retry.click();
  await expect.poll(() => page.evaluate(() => typeof (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure)).toBe('function');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.ended)).toBe(true);
  await fillQuestion(await focusQuestion(page, lesson, 0), lesson.materials[0].questions[0]);
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');

  // Ask for the next track before the first track's exposure caller resumes.
  const nextSource = lesson.materials[1].audio!.src;
  await page.locator('.workspace-card').getByRole('button', { name: /^2\./ }).click();
  // Before the fix, navigation commits immediately and invalidates the pending completion.
  await audio.and(page.locator(`audio[src="${nextSource}"]`)).waitFor({ state: 'attached', timeout: 1000 }).catch(() => {});
  await page.evaluate(() => (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure!());

  await expect(audio).toHaveAttribute('src', nextSource);
  await expect.poll(() => page.evaluate(async ({ id, firstId }) => {
    const session = await (await import('/src/data/db.ts' as string)).sessions.get(id);
    return session.workspace?.assistance[firstId]?.audioCompleted;
  }, { id, firstId: lesson.materials[0].id })).toBe(true);
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goto(`/learn/${id}`);
  await expect(audio).toHaveAttribute('src', nextSource);
  await page.evaluate(() => { (window as Window & { holdPlaybackExposure?: boolean }).holdPlaybackExposure = false; });

  for (const [index, material] of lesson.materials.entries()) {
    if (!index) continue;
    await fillQuestion(await focusQuestion(page, lesson, index), material.questions[0]);
    await playMaterial(page);
    await expect(playback).toHaveAccessibleName('播放 / 重听');
  }
  await submitWorkspace(page);
  const result = await verifyWorkspace(page, lesson);
  expect(result.attempts.every((attempt: { assistance: { audioCompleted?: boolean } }) => attempt.assistance.audioCompleted)).toBe(true);
});

test('Listening Practice distinguishes pause from completion and waits to submit a just-finished clip', async ({ page }) => {
  test.setTimeout(45_000);
  await holdNextExposure(page);
  const lesson = JSON.parse(readFileSync(new URL('../fixtures/content/a1-listening.json', import.meta.url), 'utf8')) as Lesson;
  lesson.materials = lesson.materials.slice(0, 2).map(material => ({ ...material, questions: [material.questions[0]] }));
  await page.goto('/today');
  const id = await page.evaluate(async fixture => (await (await import('/src/data/db.ts' as string)).createSession(fixture)).id, lesson);
  await page.goto(`/learn/${id}`);
  await fillQuestion(await focusQuestion(page, lesson, 0), lesson.materials[0].questions[0]);
  const audio = page.locator('audio'), playback = page.locator('.audio-play'), submit = page.locator('button[type=submit]');
  await page.evaluate(() => { (window as Window & { holdPlaybackExposure?: boolean }).holdPlaybackExposure = false; });
  await playMaterial(page);
  await fillQuestion(await focusQuestion(page, lesson, 1), lesson.materials[1].questions[0]);
  await audio.evaluate((element: HTMLAudioElement) => { element.muted = true; element.playbackRate = 0.125; });
  await playback.click();
  await expect(playback).toHaveAccessibleName('暂停');
  await playback.click();
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused && !element.ended)).toBe(true);
  await submit.click();
  await expect(page.locator('.workspace-questions [role=alert]')).toBeVisible();
  await expect(page.locator('#workspace-result')).toHaveCount(0);

  await page.evaluate(() => { (window as Window & { holdPlaybackExposure?: boolean }).holdPlaybackExposure = true; });
  await audio.evaluate((element: HTMLAudioElement) => { element.playbackRate = 1; });
  await playback.click();
  await expect.poll(() => page.evaluate(() => typeof (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure)).toBe('function');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.ended)).toBe(true);
  await submit.click();
  await expect(submit).toBeDisabled();
  await page.locator('.workspace-questions [role=alert]').waitFor({ state: 'visible', timeout: 1000 }).catch(() => {});
  await page.evaluate(() => (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure!());

  const result = await verifyWorkspace(page, lesson);
  expect(result.attempts.find((attempt: { questionId: string }) => attempt.questionId === lesson.materials[1].questions[0].id).assistance).toMatchObject({ playbackRequests: 2, audioCompleted: true });
});

test('leaving after a full clip drains playback evidence before releasing the session', async ({ page }) => {
  await holdNextExposure(page);
  const { id } = await openSnapshot(page, 'a1-listening', true);
  const audio = page.locator('audio');
  await audio.evaluate((element: HTMLAudioElement) => { element.muted = true; });
  await page.locator('.audio-play').click();
  await expect.poll(() => page.evaluate(() => typeof (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure)).toBe('function');
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.ended && element.duration > 0)).toBe(true);
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(audio).toHaveCount(0);
  await page.evaluate(() => (window as Window & { releasePlaybackExposure?: () => void }).releasePlaybackExposure!());
  await expect(page).toHaveURL(/\/today$/);
  await page.goto(`/learn/${id}`);
  await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.audioCompleted, id)).toBe(true);
});
