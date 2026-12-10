import { expect, test } from '@playwright/test';

test.use({ locale: 'en-GB', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });

test('Writing previews both branches and retains the alternative after resolving a conflict', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
  await page.goto('/writing');
  await expect(page.locator('.writing-editor-toolbar')).toBeVisible();
  const docId = await page.evaluate(async () => {
    const { settings, syncClocks } = await import('/src/data/db.ts' as string);
    const { saveWriting } = await import('/src/data/writing.ts' as string);
    const { queueWriting } = await import('/src/data/writingSync.ts' as string);
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    const profile = (await settings.get('activeProfile'))!.value;
    const scope = { accountId: 1, profileId: profile, bindingVersion: 's'.repeat(43) };
    const clock = await syncClocks.get(profile);
    await syncClocks.put({ ...clock, profileId: profile, logicalProfileId: profile, deviceId: clock?.deviceId ?? 'browser', counter: clock?.counter ?? 0 });
    await settings.bulkPut([
      { key: 'profile:' + profile + ':syncAccount', value: JSON.stringify({ accountId: 1, profileId: profile }) },
      { key: 'profile:' + profile + ':syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope }) },
    ]);
    const local = await saveWriting(profile, crypto.randomUUID(), undefined, { title: 'Local title', folder: '', markdown: 'Keep device text', deleted: false });
    await queueWriting(profile, local);
    await appendSyncEvent(profile, { type: 'writing_version', payload: { ...local, revision: crypto.randomUUID(), title: 'Other title',
      markdown: 'Remote begins. ' + 'detail '.repeat(700) + 'Remote ending.', parents: [] } });
    return local.id;
  });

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
