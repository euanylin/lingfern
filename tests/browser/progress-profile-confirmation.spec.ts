import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { languagePacks } from '../../src/locales';
import type { Lesson } from '../../src/shared/content';

test.use({ locale: 'en-GB', serviceWorkers: 'block' });

test('restoring a profile in another tab closes a summary confirmation from the original profile', async ({ page, context }) => {
  await context.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
  const settingsPage = await context.newPage();
  await settingsPage.goto('/settings');
  const t = languagePacks.en;
  const settings = settingsPage.locator('.profile-backup');
  const picker = settings.locator('.setting-trigger');
  await expect(picker).toHaveAttribute('data-value', 'local-guest');
  const lesson = JSON.parse(await readFile(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')) as Lesson;
  const sourceId = await settingsPage.evaluate(async raw => {
    const { createSession } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string) as typeof import('../../src/data/sync');
    const saved = await createSession(raw, 'local-guest');
    const material = saved.lesson.materials[0];
    await appendSyncEvent('local-guest', { type: 'completion', payload: {
      recordId: 'shared-original-response', sessionId: 'another-device', rootId: material.rootId,
      questionId: material.questions[0].id, goalId: saved.lesson.goalId, skill: saved.lesson.skill,
      level: saved.lesson.targetLevel, mode: 'practice', correct: true, contentHash: saved.contentHash,
      assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 },
    } });
    return saved.id;
  }, lesson);

  await settings.getByRole('button', { name: t.profileBackup.export, exact: true }).click();
  const pendingArchive = settingsPage.waitForEvent('download');
  await settingsPage.getByRole('dialog', { name: t.profileBackup.exportTitle }).getByRole('button', { name: t.profileBackup.save }).click();
  const archive = await pendingArchive;
  const archivePath = await archive.path();
  expect(archivePath).not.toBeNull();
  const archiveBytes = await readFile(archivePath!);

  await page.goto('/progress');
  await expect(page.locator(`a[href="/learn/${sourceId}"]`)).toBeVisible();
  const summaries = page.getByRole('region', { name: t.progressRecords_summaryCopy.summaries });
  const remove = summaries.getByRole('button', { name: t.historyDeletion.remove + ': ' + lesson.title.en });
  await remove.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await settings.getByLabel(t.profileBackup.choose).setInputFiles({ name: archive.suggestedFilename(), mimeType: 'application/zip', buffer: archiveBytes });
  await settings.getByRole('button', { name: t.profileBackup.import, exact: true }).click();
  await expect(settings.getByRole('status')).toHaveText(t.profileBackup.done);
  const destination = (await picker.getAttribute('data-value'))!;
  expect(destination).not.toBe('local-guest');
  const restoredSessionId = await settingsPage.evaluate(async profileId => {
    const { sessions } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    return (await sessions.where('profileId').equals(profileId).first())?.id;
  }, destination);
  // Prove the first tab has actually switched while retaining the same logical summary.
  await expect(page.locator(`a[href="/learn/${restoredSessionId}"]`)).toBeVisible();
  await expect(page.locator(`a[href="/learn/${sourceId}"]`)).toHaveCount(0);
  await expect(summaries.locator('[aria-controls="summary-shared-original-response"]')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  // The new profile has its own confirmation; do not confirm any removal in this test.
  await remove.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: t.profileBackup.cancel, exact: true }).click();
  await expect(dialog).toHaveCount(0);
});
