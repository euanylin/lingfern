import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { lessonSchema, questions } from '../../src/shared/content';
import { validateSyncBatch } from '../../src/shared/sync';

const lesson = lessonSchema.parse(JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')));

test.describe('daylight-saving clock changes', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('preserves a repeated hour and rejects a nonexistent hour', async ({ page }) => {
    const saved = '2025-11-02T06:30:00.000Z';
    await page.goto('/today');
    await page.evaluate(async ({ lesson, saved }) => {
      const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
      const { eventHash } = await import('/src/shared/sync.ts' as string);
      const material = lesson.materials[0];
      const source = await appendSyncEvent('local-guest', { type: 'completion', payload: {
        recordId: 'dst-record', sessionId: 'dst-session', questionId: material.questions[0].id, rootId: material.rootId,
        goalId: lesson.goalId, skill: lesson.skill, level: lesson.targetLevel, mode: 'practice', contentHash: 'a'.repeat(64),
        correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 },
      } });
      await appendSyncEvent('local-guest', { type: 'completion_timing', payload: { sourceId: source.id, sourceHash: await eventHash(source), time: saved } });
    }, { lesson, saved });
    await page.goto('/progress');
    const panel = page.locator('.completion-timing'), input = panel.locator('input'), confirm = panel.getByRole('button');
    await panel.locator('summary').click();
    await expect(input).toHaveValue('2025-11-02T01:30');
    const times = () => page.evaluate(async () => {
      const { readSyncEvents } = await import('/src/data/sync.ts' as string);
      return (await readSyncEvents('local-guest')).filter((event: { type: string }) => event.type === 'completion_timing').map((event: { payload: { time: string } }) => event.payload.time);
    });
    await confirm.press('Enter');
    await expect.poll(times).toEqual([saved, saved]);
    await input.fill('2025-03-09T02:30');
    await confirm.press('Enter');
    await expect(panel.locator('.error')).toBeVisible();
    expect(await times()).toEqual([saved, saved]);
  });
});

for (const [locale, title, confirm] of [['zh-Hans', '核对学习记录时间', '使用此时间'], ['zh-Hant', '核對學習紀錄時間', '使用此時間'], ['en', 'Check learning record times', 'Use this time']]) test(`completion timing preserves original summaries and survives reopening (${locale})`, async ({ page }) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(lesson)));
  const contentHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const validated = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'local-guest', deviceId: 'synthetic-device', batchId: 'future-batch', events: questions(lesson).map((item, index) => ({ id: `future-${index}`, deviceId: 'synthetic-device', counter: index + 1, occurredAt: '2099-01-01T00:00:00.000Z', type: 'completion', payload: { recordId: `record-${index}`, sessionId: 'remote-session', questionId: item.question.id, rootId: item.material.rootId, goalId: lesson.goalId, skill: lesson.skill, level: lesson.targetLevel, mode: 'practice', contentHash, correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 } } })) });
  await page.goto('/today');
  await page.evaluate(async ({ batch, hash, locale }) => {
    const sync = '/src/data/sync.ts', data = '/src/data/db.ts';
    await (await import(sync)).receiveSyncBatch('local-guest', batch, hash);
    await (await import(data)).settings.put({ key: 'profile:local-guest:locale', value: locale });
  }, { ...validated, locale });
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto('/progress');
  const panel = page.locator('.completion-timing');
  await panel.locator('summary').click();
  await expect(page.locator('.progress-empty')).toHaveCount(0);
  await expect(panel.locator('summary')).toHaveText(title);
  await expect(panel.locator('time')).toHaveCount(4);
  for (let index = 0; index < 4; index++) {
    const input = panel.locator('input').nth(index);
    await expect(input).toHaveAttribute('autocomplete', 'off');
    await input.fill('2026-09-27T10:00');
    await input.blur();
    await panel.getByRole('button', { name: confirm, exact: true }).nth(index).click();
    await expect(panel.getByRole('button').nth(index)).toBeEnabled();
  }
  await expect(panel.locator('time').first()).toHaveText('2099-01-01T00:00:00.000Z');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `output/playwright/completion-timing-320-${locale}-light.png`, fullPage: true });
  const stored = await page.evaluate(async () => { const path = '/src/data/sync.ts'; return (await import(path)).readSyncEvents('local-guest'); });
  expect(stored.filter((event: { type: string }) => event.type === 'completion').every((event: { occurredAt: string }) => event.occurredAt === '2099-01-01T00:00:00.000Z')).toBe(true);
  expect(stored.filter((event: { type: string }) => event.type === 'completion_timing')).toHaveLength(4);
  await page.reload();
  await expect(page.locator('.history-grid>.history-summary')).toHaveCount(4);
  await expect(page.locator('.history-summary time').first()).not.toContainText('2099');
  expect(await page.evaluate(async () => { const path = '/src/data/db.ts'; return (await import(path)).attempts.count(); })).toBe(0);
});

async function openTimeCheck(page: Page) {
  await page.goto('/today');
  const sourceId = await page.evaluate(async lesson => {
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    const { settings } = await import('/src/data/db.ts' as string);
    await settings.put({ key: 'profile:local-guest:locale', value: 'en' });
    const material = lesson.materials[0];
    const source = await appendSyncEvent('local-guest', { type: 'completion', payload: {
      recordId: 'shared-record', sessionId: 'shared-session', questionId: material.questions[0].id, rootId: material.rootId,
      goalId: lesson.goalId, skill: lesson.skill, level: lesson.targetLevel, mode: 'practice', contentHash: 'a'.repeat(64),
      correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 },
    } }, undefined, { occurredAt: '2099-01-01T00:00:00.000Z' });
    return source.id as string;
  }, lesson);
  await page.goto('/progress');
  const panel = page.locator('.completion-timing'), input = panel.locator('input');
  await panel.locator('summary').click();
  return { panel, input, sourceId };
}

test('time corrections follow the system zone without reinterpreting an unfinished entry', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  const changeZone = async (timezoneId: string) => {
    await session.send('Emulation.setTimezoneOverride', { timezoneId });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  };
  await changeZone('Asia/Shanghai');
  const { input, panel } = await openTimeCheck(page);
  await expect(input).toHaveValue('2099-01-01T08:00');
  await changeZone('UTC');
  await expect(input).toHaveValue('2099-01-01T00:00');
  const draft = '2025-10-20T11:00';
  await input.fill(draft);
  await changeZone('Asia/Shanghai');
  await expect(input).toHaveValue(draft);
  const confirm = panel.getByRole('button', { name: 'Use this time' });
  await expect(confirm).toHaveCount(0);
  await expect(panel.getByRole('alert')).toContainText('Asia/Shanghai');
  await panel.getByRole('button', { name: 'Keep my entry' }).click();
  await expect(confirm).toBeVisible();
  await expect(input).toHaveValue(draft);
});

test('keeps an edited time separate when a peer changes the same record', async ({ page }) => {
  const { panel, input, sourceId } = await openTimeCheck(page);
  const draft = '2025-10-20T11:00';
  await input.fill(draft);
  const peer = await page.context().newPage();
  await peer.goto('/today');
  const correct = (local: string) => peer.evaluate(async ({ sourceId, local }) => {
    const { appendSyncEvent, readSyncEvents } = await import('/src/data/sync.ts' as string);
    const { eventHash } = await import('/src/shared/sync.ts' as string);
    const [source] = await readSyncEvents('local-guest', undefined, ['completion']);
    await appendSyncEvent('local-guest', { type: 'completion_timing', payload: {
      sourceId, sourceHash: await eventHash(source), time: new Date(local).toISOString(),
    } });
  }, { sourceId, local });
  await correct('2025-09-10T08:00');
  const confirm = panel.getByRole('button', { name: 'Use this time' });
  await expect(panel.getByRole('alert')).toContainText('The saved time changed.');
  await expect(input).toHaveValue(draft);
  await expect(confirm).toHaveCount(0);
  await panel.getByRole('button', { name: 'Keep my entry' }).click();
  await expect(input).toHaveValue(draft);
  const times = () => page.evaluate(async () => {
    const { readSyncEvents } = await import('/src/data/sync.ts' as string);
    return (await readSyncEvents('local-guest', undefined, ['completion_timing'])).length as number;
  });
  expect(await times()).toBe(1);
  await confirm.click();
  await expect.poll(times).toBe(2);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue(draft);
  await expect(panel.getByRole('alert')).toHaveCount(0);

  await input.fill('2025-12-20T10:00');
  const saved = '2025-11-20T11:30';
  await correct(saved);
  await expect(panel.getByRole('alert')).toContainText('2025-11-20 11:30');
  await expect(input).toHaveValue('2025-12-20T10:00');
  await panel.getByRole('button', { name: 'Use saved time' }).click();
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await expect(input).toHaveValue(saved);
  expect(await times()).toBe(3);
});
