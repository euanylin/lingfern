import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { languagePacks } from '../../src/locales';

test.use({ locale: 'en-GB', serviceWorkers: 'block', viewport: { width: 390, height: 860 } });

test('restored progress distinguishes a legacy taught response from an independent response', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
  await page.goto('/settings');
  const t = languagePacks.en;
  const card = page.locator('.profile-backup');
  const picker = card.locator('.setting-trigger');
  await expect(picker).toHaveAttribute('data-value', 'local-guest');
  const lesson = JSON.parse(await readFile(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8'));
  await page.evaluate(async raw => {
    const { createSession } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string) as typeof import('../../src/data/sync');
    const snapshot = await createSession(raw, 'local-guest');
    // On older devices, these summaries did not include the teachingProvided flag.
    for (const [index, id] of ['legacy-taught', 'legacy-independent', 'legacy-unavailable'].entries()) {
      const source = snapshot.lesson.materials[index === 1 ? 1 : 0];
      await appendSyncEvent('local-guest', { type: 'completion', payload: {
        recordId: id, sessionId: 'another-device', rootId: source.rootId, questionId: source.questions[0].id,
        goalId: snapshot.lesson.goalId, skill: snapshot.lesson.skill, level: snapshot.lesson.targetLevel,
        mode: 'practice', correct: true, contentHash: index === 2 ? 'f'.repeat(64) : snapshot.contentHash,
        assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 },
      } });
    }
  }, lesson);

  await card.getByRole('button', { name: t.profileBackup.export, exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog', { name: t.profileBackup.exportTitle }).getByRole('button', { name: t.profileBackup.save, exact: true }).click();
  const archive = await download;
  const path = await archive.path();
  expect(path).not.toBeNull();
  await card.getByLabel(t.profileBackup.choose).setInputFiles({ name: archive.suggestedFilename(), mimeType: 'application/zip', buffer: await readFile(path!) });
  const preview = card.locator('.backup-preview');
  await preview.getByRole('button', { name: t.profileBackup.import, exact: true }).click();
  await expect(card.getByRole('status')).toHaveText(t.profileBackup.done);
  await expect(picker).not.toHaveAttribute('data-value', 'local-guest');

  await page.goto('/progress');
  const summaries = page.getByRole('region', { name: t.progressRecords_summaryCopy.summaries });
  for (const [id, label] of [
    ['legacy-taught', t.i18n_progressCopy.assisted],
    ['legacy-independent', t.progressRecords_summaryCopy.correct],
    ['legacy-unavailable', t.progressRecords_summaryCopy.correct],
  ]) {
    const panel = summaries.locator('#summary-' + id);
    await summaries.locator(`[aria-controls="summary-${id}"]`).click();
    await expect(panel.locator('.history-entry-records > p').first()).toHaveText(t.i18n_progressCopy.reading + ' · ' + label);
    if (id === 'legacy-unavailable') await expect(panel).toContainText(t.progressRecords_summaryCopy.missing);
  }
});
