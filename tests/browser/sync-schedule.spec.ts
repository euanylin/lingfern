import { devices, expect, test, type Page } from '@playwright/test';
import { autoSyncFixture, connectSync, history, lookup, syncNow, syncState, synced } from './autoSyncFixture';
import { languagePacks } from '../../src/locales';

async function seedLookups(server: ReturnType<typeof autoSyncFixture>, count: number) {
  for (let index = 0; index < count; index++) await server.add({ product: 'Lingfern', formatVersion: 1, profileId: 'local-guest', deviceId: 'remote', batchId: `backlog-${index}`, events: [{ id: `lookup-${index}`, deviceId: 'remote', counter: index + 1, occurredAt: '2026-10-01T00:00:00.000Z', type: 'lookup', payload: { kind: 'dictionary', term: `word-${index}`, lookedUpAt: '2026-10-01T00:00:00.000Z' } }] });
}

test.afterEach(async ({ page }) => { expect(await page.pageErrors()).toEqual([]); });

for (const device of ['Desktop Chrome', 'Pixel 7']) test.describe(`${device} sync pagination`, () => {
  const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } = devices[device];
  test.use({ viewport, userAgent, isMobile, hasTouch, deviceScaleFactor });

  test('220 remote batches finish automatically within one sync request allowance', async ({ page, context }) => {
    test.setTimeout(60000);
    const server = autoSyncFixture(true);
    await seedLookups(server, 220);
    await server.attach(context);
    await connectSync(page);
    await expect.poll(async () => (await syncState(page))?.phase, { timeout: 40000 }).toBe('synced');
    const reads = server.calls.filter(call => call === '/api/sync/changes').length;
    expect(await page.evaluate(async () => {
      const { db } = await import('/src/data/db.ts' as string);
      const [progress] = await db.table('syncDownloads').toArray();
      return [await db.table('syncReceipts').count(), await db.table('syncEvents').count(), progress.processed, progress.nextCursor];
    })).toEqual([220, 220, 220, undefined]);
    expect(server.uploads).toHaveLength(0);
    expect(reads).toBeLessThanOrEqual(12);
  });

  test('a failed compact page resumes from the last receipt with smaller pages', async ({ page, context }) => {
    const server = autoSyncFixture(true);
    await seedLookups(server, 41);
    await server.attach(context);
    let failed = false;
    const bodies: [string, string | undefined][] = [];
    await page.route('**/api/sync/changes**', route => {
      const request = route.request(), query = new URL(request.url()).searchParams;
      if (!query.has('metadata') || request.headers()['x-lingfern-sync-inline'] === '1') {
        const offset = query.get('cursor')?.split(':')[1] ?? '0';
        bodies.push([offset, request.headers()['x-lingfern-sync-size']]);
        if (!failed && offset === '20') {
          failed = true;
          return route.fulfill({ status: 503, json: { error: 'REPOSITORY_FAILED' } });
        }
      }
      return route.fallback();
    });
    await connectSync(page);
    await expect.poll(async () => (await syncState(page))?.phase).toBe('error');
    await syncNow(page); await synced(page);
    expect(bodies).toEqual([['0', '20'], ['20', '20'], ['20', undefined], ['30', undefined], ['40', undefined]]);
    expect(await history(page)).toHaveLength(41);
    expect(server.uploads).toHaveLength(0);
  });
});

test.describe('Android Chrome sync', () => {
  const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } = devices['Pixel 7'];
  test.use({ viewport, userAgent, isMobile, hasTouch, deviceScaleFactor });

  test('the sync card resubscribes after a transient storage read failure', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await page.clock.install(); await connectSync(page); await synced(page);
    await page.goto('/settings');
    const controls = page.locator('.sync-controls');
    const status = controls.locator('[data-sync-status]');
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    await page.evaluate(async () => {
      const { db, settings } = await import('/src/data/db.ts' as string);
      const table = db.table('syncDownloads');
      const fail = () => {
        table.hook('reading').unsubscribe(fail);
        throw new Error('TEMPORARY_STORAGE_FAILURE');
      };
      table.hook('reading', fail);
      await settings.delete('profile:local-guest:chatQueue');
    });
    await expect(controls.getByRole('status')).toHaveText(languagePacks['zh-Hans'].syncControls.failed);
    await expect(controls.locator('.setting-trigger, .backup-actions')).toHaveCount(0);
    await page.clock.fastForward(2100);
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    await expect(controls.locator('.setting-trigger')).toBeEnabled();
    await lookup(page, 'after-recovery');
    await expect(status).toHaveAttribute('data-sync-status', 'pending');
    await controls.locator('.backup-actions button').tap();
    await synced(page);
    expect(server.uploads).toHaveLength(1);
  });

  test('session expiry clears the connected card without uploading or losing local edits', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await connectSync(page); await synced(page);
    await page.goto('/settings');
    const status = page.locator('.github-status-line');
    await expect(status).toHaveAttribute('data-status', 'connected');
    await expect(page.locator('[data-sync-status]')).toHaveAttribute('data-sync-status', 'synced');
    await page.route('**/api/session', route => route.fulfill({ json: { account: null, syncAvailable: false } }));
    await lookup(page, 'still-local'); await syncNow(page);
    await expect(status).toHaveAttribute('data-status', 'signed-out');
    expect(server.uploads).toHaveLength(0);
    expect((await history(page)).map(row => row.term)).toEqual(['still-local']);
  });

  test('a brief lock held by another tab does not strand a manual sync until the next poll', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await page.clock.install(); await connectSync(page); await synced(page);
    await page.evaluate(() => new Promise<void>(ready => {
      const name = 'lingfern-sync:local-guest';
      void navigator.locks.request(name, () => new Promise<void>(release => {
        const request = navigator.locks.request;
        navigator.locks.request = new Proxy(request, {
          async apply(target, self, args) {
            try { return await Reflect.apply(target, self, args); }
            finally {
              if (args[0] === name) { navigator.locks.request = request; release(); }
            }
          },
        });
        ready();
      }));
    }));
    await lookup(page, 'contended'); await syncNow(page);
    await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).held?.some(lock => lock.name === 'lingfern-sync:local-guest'))).toBe(false);
    expect(server.uploads).toHaveLength(0);
    await page.clock.fastForward(1700);
    await synced(page); expect(server.uploads).toHaveLength(1);
  });

  test('returning before response headers arrive releases an interrupted sync and uploads once', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await connectSync(page); await synced(page);
    await page.goto('/settings');
    const controls = page.locator('.sync-controls');
    const status = controls.locator('[data-sync-status]');
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    await page.evaluate(() => {
      const request = window.fetch;
      window.fetch = (input, init) => {
        if (!String(input).startsWith('/api/sync/changes?')) return request(input, init);
        window.fetch = request;
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
        return new Promise<Response>(() => {});
      };
    });
    await lookup(page, 'return');
    await controls.locator('.backup-actions button').tap();
    await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('hidden');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await synced(page);
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    expect(server.uploads).toHaveLength(1);
  });

  test('a frozen tab reconciles an upload committed before the lost response', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await connectSync(page); await synced(page);
    await page.evaluate(() => {
      const request = window.fetch;
      window.fetch = async (input, init) => {
        const response = await request(input, init);
        if (input !== '/api/sync/batches') return response;
        window.fetch = request;
        document.dispatchEvent(new Event('freeze'));
        return new Promise<Response>(() => {});
      };
    });
    await lookup(page, 'committed'); await syncNow(page);
    await expect.poll(() => server.uploads.length).toBe(1);
    await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).held?.some(lock => lock.name?.startsWith('lingfern-sync:')))).toBe(false);
    expect((await syncState(page)).phase).not.toBe('synced');
    await page.evaluate(() => document.dispatchEvent(new Event('resume')));
    await synced(page);
    expect(server.uploads).toHaveLength(1);
    expect(await history(page)).toHaveLength(1);
  });

  test('an upgraded profile resumes at the server retry deadline and keeps verified pages', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await page.clock.install(); await connectSync(page); await synced(page);
    await page.goto('/settings');
    const controls = page.locator('.sync-controls');
    const status = controls.locator('[data-sync-status]');
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    await page.evaluate(async () => {
      const { db } = await import('/src/data/db.ts' as string);
      await db.table('syncDownloads').toCollection().modify({ format: undefined, total: undefined, processed: undefined });
    });
    for (let i = 0; i < 11; i++) await server.add({ product: 'Lingfern', formatVersion: 1, profileId: 'local-guest', deviceId: 'peer', batchId: `data-${i}`, events: [{ id: `record-${i}`, deviceId: 'peer', counter: i + 1, occurredAt: '2026-12-07T00:00:00.000Z', type: 'lookup', payload: { kind: 'dictionary', term: `peer-${i}`, lookedUpAt: '2026-12-07T00:00:00.000Z' } }] });
    let reads = 0;
    await page.route('**/api/sync/changes**', route => ++reads === 3
      ? route.fulfill({ status: 429, headers: { 'Retry-After': '5' }, json: { error: 'RATE_LIMITED' } })
      : route.fallback());
    await lookup(page, 'local');
    await controls.locator('.backup-actions button').tap();
    await expect(status).toHaveAttribute('data-sync-status', 'error');
    await expect(status).toContainText('10/11');
    await expect(controls.locator('.backup-actions button')).toBeDisabled();
    await page.clock.fastForward(3000);
    expect(reads).toBe(3); expect(server.uploads).toHaveLength(0);
    await page.clock.fastForward(2100); await synced(page);
    expect(server.uploads).toHaveLength(1);
    expect(await history(page)).toHaveLength(12);
    await expect(status).toHaveText('已同步');
  });
});

test.describe('mobile foreground recovery', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test('a manual sync interrupted mid-response resumes once on return', async ({ page, context }) => {
    const server = autoSyncFixture();
    await server.attach(context); await connectSync(page); await synced(page);
    await page.goto('/settings');
    const controls = page.locator('.sync-controls');
    const status = controls.locator('[data-sync-status]');
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    await page.evaluate(() => {
      const request = window.fetch;
      window.fetch = (input, init) => {
        if (!String(input).startsWith('/api/sync/changes?')) return request(input, init);
        window.fetch = request;
        return Promise.resolve(new Response(new ReadableStream({
          pull() {
            Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
            document.dispatchEvent(new Event('visibilitychange'));
          },
          cancel() { return new Promise<void>(() => {}); },
        }), { headers: { 'Content-Type': 'application/json' } }));
      };
    });
    await lookup(page, 'resume');
    await controls.locator('.backup-actions button').tap();
    await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('hidden');
    expect(server.uploads).toHaveLength(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await synced(page);
    await expect(status).toHaveAttribute('data-sync-status', 'synced');
    expect(server.uploads).toHaveLength(1);
    expect(server.uploads[0].events).toMatchObject([{ type: 'lookup', payload: { term: 'resume' } }]);
  });
});

test('a healthy multi-page backlog continues after a short yield without another manual request', async ({ page, context }) => {
  const server = autoSyncFixture();
  await seedLookups(server, 31);
  await server.attach(context); await page.clock.install(); await connectSync(page);
  await expect.poll(async () => (await syncState(page))?.phase).toBe('pending');
  const pending = await syncState(page);
  expect(pending.lastSuccessAt).toBeUndefined();
  expect(pending.nextCheckAt - await page.evaluate(() => Date.now())).toBeLessThanOrEqual(1000);
  await page.clock.fastForward(1100); await synced(page);
  expect(await history(page)).toHaveLength(31);
  expect(server.uploads).toHaveLength(0);
});

test('the first edit bypasses a recent read, but consecutive writes still share a cooldown', async ({ page, context }) => {
  const server = autoSyncFixture(true); await server.attach(context);
  await page.clock.install();
  await connectSync(page); await synced(page);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 200));
  await lookup(page, 'first');
  await page.clock.runFor(1000);
  await expect.poll(() => server.uploads.length).toBe(1); await synced(page);
  await lookup(page, 'second'); await lookup(page, 'third');
  await page.clock.fastForward(5000);
  expect(server.uploads).toHaveLength(1);
  await page.clock.fastForward(11000);
  await expect.poll(() => server.uploads.length).toBe(2); await synced(page);
  expect(server.uploads[1].events).toHaveLength(2);
});

test('a new device picks up a late peer upload promptly, then returns to idle polling', async ({ page, context }) => {
  const server = autoSyncFixture(true); await server.attach(context);
  await page.clock.install();
  await connectSync(page); await synced(page);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 200));
  await seedLookups(server, 1);
  await page.clock.fastForward(14000);
  await page.clock.runFor(2000);
  await expect.poll(() => history(page)).toHaveLength(1);
  await synced(page);
  const before = server.calls.length;
  await page.clock.fastForward(60000);
  expect(server.calls.length).toBe(before);
});

test('automatic debounce batches edits; idle polling is conditional and opt-out persists', async ({ page, context }) => {
  const server = autoSyncFixture(); await server.attach(context); await page.clock.install();
  await connectSync(page); await synced(page);
  const initial = server.calls.length;
  await lookup(page, 'apple'); await lookup(page, 'pear'); await lookup(page, 'i', 'ipa');
  await page.clock.fastForward(16000); await expect.poll(() => server.uploads.length).toBe(1); await synced(page);
  expect(server.uploads[0].events.filter(event => event.type === 'lookup')).toHaveLength(3);
  const before = server.calls.length;
  await page.clock.fastForward(60000); expect(server.calls.length).toBe(before);
  // The 15s coordinator tick can follow the saved two-minute deadline by a full interval.
  const untilPoll = (await syncState(page)).nextCheckAt - await page.evaluate(() => Date.now());
  await page.clock.fastForward(untilPoll + 15000); await expect.poll(() => server.calls.length).toBe(before + 2);
  // Session, conditional check, upload and final listing. The verified
  // upload receipt means no second request for the same file's contents.
  expect(server.uploads).toHaveLength(1); expect(before - initial).toBe(4);
  await page.evaluate(async () => { const { stopSyncUpload } = await import('/src/data/syncClient.ts' as string); await stopSyncUpload('local-guest'); });
  await lookup(page, 'offline-choice'); await page.reload();
  const stopped = server.calls.filter(call => call.startsWith('/api/sync')).length;
  await page.clock.fastForward(300000); expect(server.calls.filter(call => call.startsWith('/api/sync'))).toHaveLength(stopped);
  expect(server.uploads).toHaveLength(1);
});

test('two browser devices restore, merge and update all history kinds live without refresh', async ({ browser }) => {
  const server = autoSyncFixture(), one = await browser.newContext(), two = await browser.newContext();
  try {
    await server.attach(one); await server.attach(two);
    const a = await one.newPage(), b = await two.newPage(); await a.clock.install(); await b.clock.install();
    const poll = async (page: Page) => {
      const { nextCheckAt } = await syncState(page);
      await page.clock.fastForward(125000);
      await expect.poll(async () => (await syncState(page))?.checkedAt).toBeGreaterThanOrEqual(nextCheckAt);
      await synced(page);
    };
    await connectSync(a); await synced(a);
    // Complete a round in the document whose automatic poll we exercise.
    await a.goto('/library/history');
    await lookup(a, 'apple'); await lookup(a, 'each / every', 'grammar'); await syncNow(a); await synced(a);
    await expect(a.locator('.history')).toHaveCount(2);
    await b.goto('/today'); await lookup(b, 'i', 'ipa'); await connectSync(b); await synced(b);
    expect((await history(b)).map(row => row.term).sort()).toEqual(['apple', 'each / every', 'i']);
    expect([...server.records.values()].flatMap(({ batch }) => batch.events)).toContainEqual(
      expect.objectContaining({ type: 'lookup', payload: expect.objectContaining({ kind: 'ipa', term: 'i' }) }));
    await poll(a);
    expect(await history(a)).toEqual(await history(b));
    await expect(a.locator('.history')).toHaveCount(3);
    await lookup(a, 'pear'); await lookup(b, 'since / for', 'grammar');
    await syncNow(a); await synced(a); await syncNow(b); await synced(b); await syncNow(a);
    await expect(a.locator('.history')).toHaveCount(5);
    expect((await history(a)).map(row => [row.kind, row.term, row.lookedUpAt, row.id]).sort()).toEqual((await history(b)).map(row => [row.kind, row.term, row.lookedUpAt, row.id]).sort());
    await synced(a);
    const sent = server.uploads.length; await poll(a); await poll(b);
    expect(server.uploads).toHaveLength(sent);
    expect(await a.pageErrors()).toEqual([]); expect(await b.pageErrors()).toEqual([]);
  } finally { await one.close(); await two.close(); }
});

test('observed deletion and clear survive an old offline device, reload and reconnect', async ({ browser }) => {
  const server = autoSyncFixture(), one = await browser.newContext(), two = await browser.newContext();
  try {
    await server.attach(one); await server.attach(two);
    const a = await one.newPage(), b = await two.newPage(); await a.clock.install(); await b.clock.install();
    await connectSync(a); await synced(a); await lookup(a, 'apple'); await lookup(a, 'pear'); await syncNow(a); await synced(a);
    await connectSync(b); await synced(b);
    await b.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }); window.dispatchEvent(new Event('offline')); });
    await a.evaluate(async () => { const { readLookupHistory, removeLookup } = await import('/src/data/lookupHistory.ts' as string); const row = (await readLookupHistory('local-guest')).find((row: { term: string }) => row.term === 'apple')!; await removeLookup('local-guest', row.id); });
    await syncNow(a); await synced(a);
    await a.evaluate(async () => (await import('/src/data/lookupHistory.ts' as string)).clearLookupHistory('local-guest'));
    await lookup(a, 'after-clear'); await syncNow(a); await synced(a);
    await lookup(b, 'concurrent-offline'); await b.reload();
    await b.evaluate(() => window.dispatchEvent(new Event('online')));
    await b.clock.fastForward(16000);
    await expect.poll(async () => (await history(b)).map(row => row.term).sort()).toEqual(['after-clear', 'concurrent-offline']); await synced(b);
    await syncNow(a); await expect.poll(async () => (await history(a)).map(row => row.term).sort()).toEqual(['after-clear', 'concurrent-offline']);
    expect(server.uploads.flatMap(batch => batch.events).some(event => event.type === 'lookup_remove')).toBe(true);
    expect(server.uploads.flatMap(batch => batch.events).some(event => event.type === 'lookup_clear')).toBe(true);
  } finally { await one.close(); await two.close(); }
});

test('temporary failures back off, preserve the outbox and only mark success after an acknowledged retry', async ({ page, context }) => {
  const server = autoSyncFixture(); await server.attach(context); await page.clock.install();
  await connectSync(page); await synced(page);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 200));
  const success = (await syncState(page)).lastSuccessAt;
  await lookup(page, 'reliable'); server.loseAck(); await syncNow(page);
  await expect.poll(async () => (await syncState(page))?.phase).toBe('error');
  expect((await syncState(page)).lastSuccessAt).toBe(success);
  server.fail(2); await page.clock.fastForward(3000);
  await expect.poll(async () => (await syncState(page))?.attempts).toBe(1);
  await page.clock.fastForward(8500); await expect.poll(async () => (await syncState(page))?.attempts).toBe(2);
  await page.clock.fastForward(31000); await expect.poll(async () => (await syncState(page))?.attempts).toBe(3);
  const before = server.calls.length; await page.clock.fastForward(180000); expect(server.calls).toHaveLength(before);
  await page.clock.fastForward((await syncState(page)).retryAt - await page.evaluate(() => Date.now()) + 1000); await synced(page);
  expect(await history(page)).toHaveLength(1);
  expect(new Set(server.uploads.map(batch => batch.batchId)).size).toBe(1);
  expect((await syncState(page)).lastSuccessAt).not.toBe(success);
});

test('two tabs coordinate one round and hidden/offline/configuring states stop traffic', async ({ page, context }) => {
  const server = autoSyncFixture(); await server.attach(context); await page.clock.install();
  await connectSync(page); await synced(page);
  const other = await context.newPage(); await other.clock.install();
  // Finish the second tab's initial identity check before measuring traffic
  // after both tabs are hidden.
  const [identity] = await Promise.all([other.waitForResponse('**/api/session'), other.goto('/today')]);
  expect(identity.ok()).toBe(true);
  await expect(other.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await lookup(page, 'one-upload'); await syncNow(page); await synced(page);
  expect(server.uploads).toHaveLength(1);
  await Promise.all([page, other].map(tab => tab.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); })));
  const hidden = server.calls.length; await page.clock.fastForward(150000); await other.clock.fastForward(150000); expect(server.calls).toHaveLength(hidden);
  await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }); Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await lookup(page, 'offline'); await page.clock.fastForward(150000); expect(server.calls).toHaveLength(hidden);
  await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); window.dispatchEvent(new Event('online')); });
  await expect.poll(() => server.uploads.length).toBe(2); await synced(page);
});
