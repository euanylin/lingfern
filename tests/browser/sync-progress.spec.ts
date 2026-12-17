import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { lessonSchema, questions } from '../../src/shared/content';
import { validateSyncBatch } from '../../src/shared/sync';

const lesson = lessonSchema.parse(JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')));
test('synced summaries render without invented answers or replay links, across languages and widths', async ({ page }) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(lesson)));
  const contentHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const events = questions(lesson).map((item, index) => ({ id: `summary-${index}`, deviceId: 'remote-device', counter: index + 1, occurredAt: '2026-09-27T10:00:00.000Z', type: 'completion', payload: { recordId: `record-${index}`, sessionId: 'remote-session', questionId: item.question.id, rootId: item.material.rootId, goalId: lesson.goalId, skill: lesson.skill, level: lesson.targetLevel, mode: 'practice', contentHash, correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 } } }));
  const unknown = { ...events[0], id: 'unknown-summary', counter: 5, payload: { ...events[0].payload, recordId: 'unknown-record', rootId: 'unknown-root', contentHash: 'a'.repeat(64) } };
  const validated = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'local-guest', deviceId: 'remote-device', batchId: 'summary-batch', events: [...events, unknown] });
  await page.goto('/today');
  await page.evaluate(async ({ batch, hash }) => {
    const path = '/src/data/sync.ts';
    await (await import(path)).receiveSyncBatch('local-guest', batch, hash);
  }, { batch: validated.batch, hash: validated.hash });
  for (const locale of ['zh-Hans', 'zh-Hant', 'en']) {
    await page.evaluate(async value => { const path = '/src/data/db.ts'; await (await import(path)).settings.put({ key: 'profile:local-guest:locale', value }); }, locale);
    for (const width of [1440, 1200, 1024, 768, 375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto('/progress');
      await expect(page.locator('.totals,.progress-skill-summary,.progress-source-list')).toHaveCount(0);
      await expect(page.locator('.history-grid>.history-summary')).toHaveCount(5);
      const unknownRow = page.locator('.history-grid>.history-summary').filter({ hasText: 'unknown-root' });
      await unknownRow.locator('.history-records-toggle').click();
      await expect(unknownRow.locator('code')).toHaveText('a'.repeat(64));
      await page.locator('.history-grid>.history-summary').filter({ hasNotText: 'unknown-root' }).first().locator('.history-records-toggle').click();
      await expect(page.locator('.history-summary a')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if ((width === 320 && locale === 'zh-Hans') || (width === 1440 && locale === 'en')) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `output/playwright/sync-summary-${width}-${locale}.png` }); }
    }
  }
  await page.locator('.history-summary .history-delete').first().click();
  await page.getByRole('dialog').locator('.practice-restart-actions button').last().click();
  await expect(page.locator('.history-grid>.history-summary')).toHaveCount(4);
  await page.reload(); await expect(page.locator('.history-grid>.history-summary')).toHaveCount(4);
  expect(await page.evaluate(async () => { const path = '/src/data/db.ts'; return (await import(path)).attempts.count(); })).toBe(0);
});

test('sessions and synced summaries share one chronological list and the local title feedback', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/today');
  const times = await page.evaluate(async raw => {
    const { createSession, sessions } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string) as typeof import('../../src/data/sync');
    const local = await createSession(raw), source = local.lesson.materials[0];
    const times = [1, 2, 3].map(minutes => new Date(Date.now() - minutes * 60_000).toISOString());
    await sessions.update(local.id, { startedAt: times[1] });
    for (const i of [0, 2]) {
      await appendSyncEvent('local-guest', { type: 'completion', payload: {
        recordId: 'remote-' + i, sessionId: 'other-' + i, rootId: source.rootId, questionId: source.questions[0].id,
        goalId: local.lesson.goalId, skill: local.lesson.skill, level: local.lesson.targetLevel,
        mode: 'practice', correct: true, contentHash: i === 0 ? local.contentHash : 'a'.repeat(64),
        assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 },
      } }, undefined, { occurredAt: times[i] });
    }
    return times;
  }, lesson);
  await page.goto('/progress');
  const grid = page.locator('#today-records>.history-grid'), titles = grid.locator('.history-entry-link');
  await expect(grid).toHaveCount(1);
  await expect(titles).toHaveCount(3);
  expect(await titles.locator('time').evaluateAll(nodes => nodes.map(node => node.getAttribute('datetime')))).toEqual(times);
  expect(await titles.evaluateAll(nodes => nodes.map(node => node.tagName))).toEqual(['BUTTON', 'A', 'BUTTON']);
  const feedback = (i: number) => titles.nth(i).evaluate(async el => {
    const style = getComputedStyle(el);
    await Promise.all(el.getAnimations().map(animation => animation.finished));
    return { fill: style.backgroundColor, transform: style.transform, radius: style.borderRadius, padding: style.padding,
      width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height, transition: style.transition };
  });
  for (const state of ['hover', 'touch', 'focus']) {
    await page.mouse.move(0, 0);
    if (state === 'focus') await page.keyboard.press('Tab');
    const samples = [];
    for (const i of [1, 0, 2]) {
      if (state === 'hover') await titles.nth(i).hover();
      else if (state === 'focus') await titles.nth(i).focus();
      else await titles.nth(i).dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
      samples.push(await feedback(i));
      if (state === 'touch') await titles.nth(i).dispatchEvent('pointercancel', { pointerType: 'touch', isPrimary: true });
    }
    expect(samples[0].transform).toBe('none');
    expect(samples[0].fill).not.toBe('rgba(0, 0, 0, 0)');
    expect(samples[1]).toEqual(samples[0]);
    expect(samples[2]).toEqual(samples[0]);
  }
});
