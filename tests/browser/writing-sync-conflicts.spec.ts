import { expect, test, type Page } from '@playwright/test';
import { languagePacks } from '../../src/locales';

test.use({ locale: 'en-GB', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });

async function boundWorkspace(page: Page) {
  await page.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
  await page.goto('/writing');
  await expect(page.locator('.writing-editor-toolbar')).toBeVisible();
  await page.evaluate(async () => {
    const { settings, syncClocks } = await import('/src/data/db.ts' as string);
    const profile = (await settings.get('activeProfile'))!.value;
    const scope = { accountId: 1, profileId: profile, bindingVersion: 's'.repeat(43) };
    const clock = await syncClocks.get(profile);
    await syncClocks.put({ ...clock, profileId: profile, logicalProfileId: profile, deviceId: clock?.deviceId ?? 'browser', counter: clock?.counter ?? 0 });
    await settings.bulkPut([
      { key: 'profile:' + profile + ':syncAccount', value: JSON.stringify({ accountId: 1, profileId: profile }) },
      { key: 'profile:' + profile + ':syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope }) },
    ]);
  });
}

async function createConflict(page: Page) {
  await boundWorkspace(page);
  return page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const { saveWriting } = await import('/src/data/writing.ts' as string);
    const { queueWriting } = await import('/src/data/writingSync.ts' as string);
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    const profile = (await settings.get('activeProfile'))!.value;
    const local = await saveWriting(profile, crypto.randomUUID(), undefined, { title: 'Local title', folder: '', markdown: 'Keep device text', deleted: false });
    await queueWriting(profile, local);
    await appendSyncEvent(profile, { type: 'writing_version', payload: { ...local, revision: crypto.randomUUID(), title: 'Other title',
      markdown: 'Remote begins. ' + 'detail '.repeat(700) + 'Remote ending.', parents: [] } });
    return local.id;
  });
}

test('opening a preview midway through the conflict list keeps both heights moving together', async ({ page }) => {
  await createConflict(page);
  const heights = await page.locator('.writing-sync-conflicts').evaluate(async region => {
    const outer = region.querySelector('details')!, inner = outer.querySelectorAll('details')[1];
    const measure = () => [outer, inner].map(item => item.getBoundingClientRect().height);
    const seek = (item: HTMLDetailsElement, fraction: number) => {
      const motion = item.getAnimations().find(a => (a.effect as KeyframeEffect).getKeyframes()[0]?.height)!;
      motion.pause();
      motion.currentTime = Number(motion.effect!.getComputedTiming().duration) * fraction;
      return motion;
    };
    outer.querySelector('summary')!.click();
    await new Promise(requestAnimationFrame);
    seek(outer, .5);
    const before = measure();
    inner.querySelector('summary')!.click();
    await new Promise(requestAnimationFrame);
    const start = measure();
    const motions = [outer, inner].map(item => seek(item, .5));
    const middle = measure();
    motions.forEach(motion => motion.finish());
    const end = measure();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return { before, start, middle, end, settled: measure() };
  });
  expect(heights.start[0]).toBeCloseTo(heights.before[0], 0);
  const previewGrowth = heights.middle[1] - heights.start[1];
  expect(previewGrowth).toBeGreaterThan(100);
  expect(heights.middle[0] - heights.start[0]).toBeGreaterThanOrEqual(previewGrowth - 1);
  expect(heights.end[0]).toBeCloseTo(heights.settled[0], 0);
});

test('Writing previews both branches and retains the alternative after resolving a conflict', async ({ page }) => {
  const docId = await createConflict(page);
  const region = page.getByRole('region', { name: 'Document sync conflicts' });
  await region.getByText('Document sync conflicts (1)', { exact: true }).click();
  await region.getByText('This device', { exact: false }).click();
  await expect(region.getByText('Keep device text', { exact: true })).toBeVisible();
  await region.getByText(/^Synced version /).click();
  await expect(region.getByText('Other title', { exact: true })).toBeVisible();
  await expect(region.getByLabel('Preview').last()).toContainText('Remote ending.');
  await region.getByRole('button', { name: 'Keep this version' }).first().click();
  await expect(region.getByRole('status')).toContainText('Other versions are in document history');
  await expect(region.getByText('Document sync conflicts (1)', { exact: true })).toHaveCount(0);
  const saved = await page.evaluate(async id => {
    const { settings } = await import('/src/data/db.ts' as string);
    const { readWritingDocument, writingHistory } = await import('/src/data/writing.ts' as string);
    const profile = (await settings.get('activeProfile'))!.value;
    return { current: await readWritingDocument(profile, id), history: await writingHistory(profile, id) };
  }, docId);
  expect(saved.current).toMatchObject({ title: 'Local title', markdown: 'Keep device text' });
  expect(saved.history).toContainEqual(expect.objectContaining({ title: 'Other title', markdown: expect.stringContaining('Remote ending.') }));
});

for (const locale of ['de', 'ar', 'ja'] as const) test.describe(locale, () => {
  test.use({ locale, viewport: { width: 320, height: 730 } });
  test('localizes the conflict preview and actions without clipping', async ({ page }) => {
    await createConflict(page);
    const t = languagePacks[locale].writingSync;
    const region = page.getByRole('region', { name: t.conflicts });
    await region.getByText(t.conflicts + ' (1)', { exact: true }).click();
    await region.getByText(t.version, { exact: false }).click();
    await expect(region.getByRole('button', { name: t.copy })).toBeVisible();
    await expect(region.getByRole('button', { name: t.retain })).toBeVisible();
    expect(await region.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  });
});

test('an oversized save stays local and explains how to transfer it', async ({ page }) => {
  await boundWorkspace(page);
  await page.locator('#root .writing-file-trigger').click();
  const body = '文章。'.repeat(25_000);
  await page.locator('#writing-file-menu input[type=file]').first().setInputFiles({
    name: 'Large.md', mimeType: 'text/markdown', buffer: Buffer.from(body),
  });
  await expect(page.getByText(languagePacks.en.writingSync.tooLarge)).toBeVisible();
  const saved = await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const { readWritingDocuments } = await import('/src/data/writing.ts' as string);
    const { syncedWriting } = await import('/src/data/writingSync.ts' as string);
    const profile = (await settings.get('activeProfile')).value;
    return { body: (await readWritingDocuments(profile))[0].markdown, queue: await syncedWriting(profile) };
  });
  expect(saved.body.trim()).toBe(body);
  expect(saved.queue).toEqual([]);
});

test('a queue failure after the local commit is retryable without another edit', async ({ page }) => {
  await boundWorkspace(page);
  await page.evaluate(async () => {
    const { syncEvents } = await import('/src/data/db.ts' as string);
    const fail = () => {
      syncEvents.hook('creating').unsubscribe(fail);
      throw new Error('SYNTHETIC_QUEUE_FAILURE');
    };
    syncEvents.hook('creating', fail);
  });
  await page.locator('#root .writing-file-trigger').click();
  await page.locator('#writing-file-menu input[type=file]').first().setInputFiles({
    name: 'Draft.md', mimeType: 'text/markdown', buffer: Buffer.from('Keep this local draft'),
  });
  const alert = page.getByRole('alert').filter({ hasText: languagePacks.en.writingSync.queueFailed });
  await alert.getByRole('button', { name: languagePacks.en.writing.retry }).click();
  await expect(alert).toHaveCount(0);
  const queue = await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const { syncedWriting } = await import('/src/data/writingSync.ts' as string);
    return syncedWriting((await settings.get('activeProfile')).value);
  });
  expect(queue).toHaveLength(1);
  expect(queue[0].version.markdown.trim()).toBe('Keep this local draft');
});
