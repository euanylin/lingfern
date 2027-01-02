import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, zipSync } from 'fflate';
import { canonicalJson } from '../../src/shared/sync';
import { sha256Hex } from '../../src/shared/digest';
import { autoSyncFixture, connectSync, synced, syncNow } from './autoSyncFixture';
import { showLearningPane } from './learning-pane';
import lesson from '../fixtures/content/a2-reading.json' with { type: 'json' };

for (const restore of [false, true]) test(`recover just the disputed cell without losing another answer or submitting (${restore ? 'repacked ZIP' : 'sync'})`, async ({ page, context }) => {
  test.setTimeout(60000);
  const server = autoSyncFixture();
  await server.attach(context);
  await connectSync(page);
  await synced(page);
  let id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await syncNow(page);
  await synced(page);
  const events = server.uploads.flatMap(batch => batch.events);
  const original = events.find(row => row.type === 'practice_part' && row.payload.kind === 'progress' && row.payload.sessionId === id);
  if (original?.type !== 'practice_part') throw new Error('Missing shared draft');
  const key = lesson.materials[0].questions[0].id;
  const other = '11:00', current = '10:00';
  const parent = original.payload.revision.replaceAll('-', '');
  let counter = Math.max(...events.map(row => Number(row.counter)));
  for (const [deviceId, value] of [['tablet', [other, '']], ['phone', [current, '09:00']]] as const) {
    const revision = crypto.randomUUID();
    const now = new Date().toISOString();
    const text = canonicalJson({ ...JSON.parse(original.payload.text), draftSavedAt: now, workspace: { drafts: { [key]: value }, assistance: {} } });
    await server.add({ product: 'Lingfern', formatVersion: 9, profileId: 'local-guest', deviceId, batchId: 'lf9-' + crypto.randomUUID(),
      events: [{ ...original, id: 'p1-' + parent + '-' + revision.replaceAll('-', '').slice(-28), deviceId, counter: ++counter, occurredAt: now,
        payload: { ...original.payload, revision, text, digest: await sha256Hex(text) } }] });
  }
  await syncNow(page);
  await synced(page);
  await page.setViewportSize({ width: 360, height: 760 });
  if (restore) {
    await page.goto('/settings');
    await page.locator('.backup-download').click();
    const dialog = page.locator('.backup-export-dialog');
    const toggle = dialog.getByRole('checkbox');
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    const pending = page.waitForEvent('download');
    await dialog.locator('[type=submit]').click();
    const download = await pending;
    const files = unzipSync(await readFile((await download.path())!));
    expect(files['recovery.json']).toBeDefined();
    await page.locator('.backup-file-label input').setInputFiles({
      name: 'repacked.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync(files)),
    });
    await page.locator('.backup-preview button.primary').click();
    await expect(page.locator('.backup-preview')).toHaveCount(0);
    const restored = await page.evaluate(async () => {
      const { settings, sessions } = await import('/src/data/db.ts' as string);
      const { value } = await settings.get('activeProfile');
      return (await sessions.where('profileId').equals(value).first()).id;
    });
    expect(restored).not.toBe(id);
    id = restored;
  }
  await page.goto('/learn/' + id);
  await showLearningPane(page, 'question');
  const fields = page.locator('.workspace-question').first().getByRole('textbox');
  await expect(fields.first()).toHaveValue(current);
  await expect(fields.nth(1)).toHaveValue('09:00');
  const panel = page.locator('.workspace-draft-options');
  await panel.getByText('其他同步答案', { exact: true }).click();
  await expect(panel.locator('p')).toHaveText('1. ' + other);
  await expect(page.locator('.workspace-card [data-alternative]')).toHaveCount(1);
  await expect(page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).resolves.toBe(true);
  await panel.getByRole('button', { name: '使用此答案' }).click();
  await expect(fields.first()).toHaveValue(other);
  await expect(fields.nth(1)).toHaveValue('09:00');
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.workspace-card [data-alternative]')).toHaveCount(0);
  await page.getByRole('link', { name: '离开任务' }).click();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  if (!restore) {
    await syncNow(page);
    await synced(page);
  }
  await page.goto('/learn/' + id);
  await showLearningPane(page, 'question');
  await expect(fields.first()).toHaveValue(other);
  await expect(fields.nth(1)).toHaveValue('09:00');
  await expect(panel).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
  expect(await page.pageErrors()).toEqual([]);
});
