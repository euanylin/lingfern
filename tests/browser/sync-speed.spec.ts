import { expect, test } from '@playwright/test';
import { autoSyncFixture, connectSync, lookup, syncNow, syncState } from './autoSyncFixture';

test('a small edit after a long history sync needs no download of its own upload', async ({ page, context }) => {
  test.setTimeout(90000);
  const server = autoSyncFixture(true);
  const add = (index: number) => server.add({ product: 'Lingfern', formatVersion: 1, profileId: 'local-guest',
    deviceId: 'remote', batchId: 'old-' + index, events: [{ id: 'item-' + index, deviceId: 'remote', counter: index + 1,
      occurredAt: '2026-10-01T00:00:00.000Z', type: 'saved_item', payload: { memoryId: 'm-' + index, saved: true } }] });
  await Promise.all(Array.from({ length: 220 }, (_, index) => add(index)));
  await server.attach(context);
  let bodies = 0;
  await page.route('**/api/sync/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/changes') && (!url.searchParams.has('metadata') || route.request().headers()['x-lingfern-sync-inline'] === '1')) bodies++;
    await new Promise(resolve => setTimeout(resolve, 40));
    await route.fallback();
  });
  const measure = async (phase: string, start: () => Promise<void>) => {
    const before = server.calls.length, downloads = bodies, time = Date.now();
    await start();
    await expect.poll(async () => {
      const state = await syncState(page);
      return state?.phase === 'synced' && state.requested === state.requestId && state.currentRevision === state.localRevision;
    }, { timeout: 40000, intervals: [50] }).toBe(true);
    const sample = { phase, elapsed: Date.now() - time, calls: server.calls.slice(before).filter(path => path.startsWith('/api/sync/')).length, bodies: bodies - downloads };
    console.log(JSON.stringify(sample));
    return sample;
  };
  await measure('initial', () => connectSync(page));
  const edit = await measure('auto', () => lookup(page, 'synthetic'));
  await add(220);
  const incoming = await measure('peer', () => syncNow(page));
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).syncEvents.count())).toBe(222);
  expect(server.uploads).toHaveLength(1);
  expect(incoming.bodies).toBe(1);
  expect(incoming.calls).toBeLessThanOrEqual(3);
  expect(edit.bodies).toBe(0);
  expect(edit.calls).toBe(3); // Check head, write, and conditionally recheck the new head.
});
