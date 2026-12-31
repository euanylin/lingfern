import { expect, test } from '@playwright/test';
import { selectPicker } from './picker';

const account = { account: { id: 1234, login: 'synthetic-learner' }, csrfToken: 'c'.repeat(43), syncAvailable: false };

test.afterEach(async ({ page }) => { expect(await page.pageErrors()).toEqual([]); });

for (const failure of ['open', 'send']) test('unavailable tab notifications do not block settings or disconnect on ' + failure, async ({ page }) => {
  await page.addInitScript(mode => {
    const Channel = window.BroadcastChannel;
    window.BroadcastChannel = class extends Channel {
      constructor(name: string) {
        if (mode === 'open' && name.startsWith('lingfern-')) throw new DOMException('Blocked', 'SecurityError');
        super(name);
      }
      override postMessage(value: unknown) {
        if (this.name.startsWith('lingfern-')) throw new DOMException('Closed', 'InvalidStateError');
        super.postMessage(value);
      }
    };
  }, failure);
  let requests = 0;
  await page.route('**/api/session', route => route.fulfill({ json: requests ? { account: null, syncAvailable: false } : account }));
  await page.route('**/api/auth/disconnect', route => {
    requests++;
    return route.fulfill({ json: { disconnected: true, providerRevoked: true } });
  });
  await page.goto('/settings');
  const status = page.locator('.github-status-line');
  await expect(status).toHaveAttribute('data-status', 'connected');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(status).toHaveAttribute('data-status', 'signed-out');
  expect(requests).toBe(1);
});

test('a stalled session body releases the request and allows the automatic retry', async ({ page }) => {
  await page.addInitScript(() => {
    const request = window.fetch;
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = ms => timeout(ms === 10_000 ? 150 : ms);
    window.fetch = (input, init) => {
      if (input !== '/api/session') return request(input, init);
      window.fetch = request;
      AbortSignal.timeout = timeout;
      return Promise.resolve(new Response(new ReadableStream({
        cancel() { return new Promise<void>(() => {}); },
      }), { headers: { 'Content-Type': 'application/json' } }));
    };
  });
  await page.route('**/api/session', route => route.fulfill({ json: account }));
  await page.goto('/settings');
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected', { timeout: 6500 });
});

test('unchanged session revalidation preserves the chosen account profile', async ({ page }) => {
  let reads = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill({ json: { ...account, bindings: [
    { owner: 'synthetic-learner', name: 'first', profileId: 'remote-first', disabled: false },
    { owner: 'synthetic-learner', name: 'second', profileId: 'remote-second', disabled: false },
  ] } }); });
  await page.goto('/settings');
  await selectPicker(page, '账号档案', 'remote:remote-second');
  const response = page.waitForResponse('**/api/session');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await response;
  // Allow the IndexedDB/effect work that previously replaced the selected target.
  await page.waitForTimeout(150);
  expect(reads).toBe(2);
  await expect(page.locator('.sync-account-choice .setting-trigger')).toHaveAttribute('data-value', 'remote:remote-second');
});

test('disconnect invalidates other open tabs and ignores an older in-flight session response', async ({ page, context }) => {
  let signedIn = true, hold = false, release!: () => void, delivered!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const completed = new Promise<void>(resolve => { delivered = resolve; });
  await context.route('**/api/session', async route => {
    const json = signedIn ? account : { account: null, syncAvailable: false };
    if (hold && route.request().frame().page() !== page) {
      hold = false; await pending;
      try { await route.fulfill({ json }); } finally { delivered(); }
    } else await route.fulfill({ json });
  });
  await context.route('**/api/auth/disconnect', route => { signedIn = false; return route.fulfill({ json: { disconnected: true, providerRevoked: true } }); });
  await page.goto('/settings');
  const other = await context.newPage(); await other.goto('/settings');
  await expect(other.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  hold = true;
  const started = other.waitForRequest('**/api/session');
  await other.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await started;
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  await expect(other.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  release(); await completed;
  await expect(other.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  await expect(other.locator('.sharing-management')).toHaveCount(0);
  expect(await other.pageErrors()).toEqual([]);
});

test('a disconnect result does not remain attached to a newly signed-in account', async ({ page }) => {
  let current = account;
  await page.route('**/api/session', route => route.fulfill({ json: current }));
  await page.route('**/api/auth/disconnect', route => route.fulfill({ json: { disconnected: true, providerRevoked: false } }));
  await page.goto('/settings');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(page.locator('.github-identity')).toContainText('无法确认 GitHub 撤销成功');
  current = { ...account, account: { id: 5678, login: 'new-synthetic-account' } };
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('.github-identity')).toContainText('new-synthetic-account');
  await expect(page.locator('.github-identity')).not.toContainText('无法确认 GitHub 撤销成功');
});

test('failed account-association reads cannot create or copy profiles until a successful retry', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: account }));
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    let fail = true;
    window.addEventListener('resume-association-read', () => { fail = false; }, { once: true });
    const get = settings.get.bind(settings);
    settings.get = (key: string) => fail && key === 'profile:local-guest:syncAccount' ? Promise.reject(new Error('Isolated local read failure')) : get(key);
  });
  await page.locator('nav a[href="/settings"]:visible').first().click();
  const identity = page.locator('.github-identity');
  await expect(identity.getByRole('button', { name: '重试', exact: true })).toBeVisible();
  await expect(identity.getByRole('button', { name: '切换到账号档案', exact: true })).toHaveCount(0);
  await expect(identity.getByRole('button', { name: '复制当前档案用于此账号', exact: true })).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).profiles.count())).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event('resume-association-read')));
  await identity.getByRole('button', { name: '重试', exact: true }).click();
  await expect(identity.getByRole('button', { name: '切换到账号档案', exact: true })).toBeVisible();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).profiles.count())).toBe(1);
});

test('changed repository generations discard an earlier verification intent', async ({ page }) => {
  let version = 'a'.repeat(43);
  await page.route('**/api/session', route => route.fulfill({ json: { ...account, bindings: [{ profileId: 'local-guest', name: 'lingfern-data', owner: 'synthetic-learner', disabled: false, bindingVersion: version }] } }));
  await page.route('**/api/sync/repositories', route => route.fulfill({ json: { repositories: [{ name: 'lingfern-data', repositoryId: 21, installationId: 31 }] } }));
  await page.route('**/api/sync/inspect', route => route.fulfill({ json: { intent: 'i'.repeat(43), name: 'lingfern-data', owner: 'synthetic-learner', profileId: 'local-guest', existing: true, expiresAt: Math.floor(Date.now() / 1000) + 300 } }));
  await page.goto('/settings');
  await page.getByRole('button', { name: '复制当前档案用于此账号', exact: true }).click();
  await page.locator('.repository-reset>summary').click();
  await page.getByRole('button', { name: '查找已授权资料库', exact: true }).click();
  await page.getByRole('button', { name: '核验资料库', exact: true }).click();
  await expect(page.locator('.repository-binding .backup-preview')).toBeVisible();
  await page.locator('.repository-reset>summary').click();
  await page.locator('.repository-reset>summary').click();
  await expect(page.locator('.repository-binding .backup-preview')).toHaveCount(0);
  await page.getByRole('button', { name: '核验资料库', exact: true }).click();
  await expect(page.locator('.repository-binding .backup-preview')).toBeVisible();
  version = 'b'.repeat(43);
  const refreshed = page.waitForResponse('**/api/session');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await refreshed;
  await expect(page.locator('.repository-binding .backup-preview')).toHaveCount(0);
});

test('stalled disconnect and repository lookup time out and remain retryable after late responses', async ({ page, context }) => {
  test.setTimeout(45_000);
  let signedIn = true, disconnects = 0, finds = 0, release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await context.route('**/api/session', route => route.fulfill({ json: signedIn ? account : { account: null, syncAvailable: false } }));
  await context.route('**/api/auth/disconnect', async route => { disconnects++; await pending; await route.fulfill({ json: { disconnected: true, providerRevoked: true } }); });
  await context.route('**/api/sync/repositories', async route => { finds++; await pending; await route.fulfill({ json: { repositories: [{ name: 'late-choice', repositoryId: 21, installationId: 31 }] } }); });
  await page.goto('/settings');
  await page.getByRole('button', { name: '复制当前档案用于此账号', exact: true }).click();
  const other = await context.newPage(); await other.goto('/settings');
  const find = other.getByRole('button', { name: '查找已授权资料库', exact: true });
  await find.click();
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).evaluate(element => { (element as HTMLButtonElement).click(); (element as HTMLButtonElement).click(); });
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'loading');
  await expect(find).not.toBeVisible();
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'failed', { timeout: 35_000 });
  expect(disconnects).toBe(1); expect(finds).toBe(1);
  await expect(find).toBeEnabled();
  release();
  // Flush a browser task after the late network replies; no old result may reopen access.
  await page.waitForTimeout(150);
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'failed');
  await expect(other.locator('.repository-binding .setting-trigger')).toHaveCount(0);
  signedIn = false;
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
});

test('visibility revalidation remains available without BroadcastChannel and skips offline wakeups', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }));
  let signedIn = true, reads = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill({ json: signedIn ? account : { account: null, syncAvailable: false } }); });
  await page.goto('/settings');
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  expect(reads).toBe(1);
  await context.setOffline(true);
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); });
  await page.waitForTimeout(150);
  expect(reads).toBe(1);
  signedIn = false;
  await context.setOffline(false);
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  expect(reads).toBe(2);
});

test('a failed disconnect resumes identity revalidation when connectivity returns', async ({ page, context }) => {
  let signedIn = true, reads = 0, disconnects = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill({ json: signedIn ? account : { account: null, syncAvailable: false } }); });
  await page.route('**/api/auth/disconnect', async route => {
    disconnects++; signedIn = false;
    await context.setOffline(true);
    await route.abort('failed');
  });
  await page.goto('/settings');
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '断开 GitHub 身份', exact: true }).click();
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'failed');
  const before = reads;
  await context.setOffline(false);
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  expect(reads).toBe(before + 1);
  expect(disconnects).toBe(1);
});

test('startup identity retries two temporary failures and then recovers without a foreground gesture', async ({ page }) => {
  await page.clock.install(); let reads = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill(reads <= 2 ? { status: 503, json: { error: 'AUTH_UNAVAILABLE' } } : { json: account }); });
  await page.goto('/settings'); await expect.poll(() => reads).toBe(1);
  await page.clock.fastForward(2100); await expect.poll(() => reads).toBe(2);
  await page.clock.fastForward(4100); await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  expect(reads).toBe(3); await page.clock.fastForward(60000); expect(reads).toBe(3);
});

test('an orphaned disconnect notice pauses foreground refresh and revalidates after its bounded timeout', async ({ page }) => {
  await page.clock.install(); let reads = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill({ json: account }); });
  await page.goto('/settings'); await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  await page.evaluate(() => { const channel = new BroadcastChannel('lingfern-identity'); channel.postMessage('ending'); channel.close(); });
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'loading');
  const before = reads; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.fastForward(20000); expect(reads).toBe(before);
  await page.clock.fastForward(16000); await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected'); expect(reads).toBe(before + 1);
});

for (const notice of ['ended', 'changed']) test(`offline ${notice} notice allows identity recovery when connectivity returns`, async ({ page, context }) => {
  let signedIn = true, reads = 0;
  await page.route('**/api/session', route => { reads++; return route.fulfill({ json: signedIn ? account : { account: null, syncAvailable: false } }); });
  await page.goto('/settings');
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'connected');
  await context.setOffline(true);
  await page.evaluate(() => { const channel = new BroadcastChannel('lingfern-identity'); channel.postMessage('ending'); channel.close(); });
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'loading');
  await page.evaluate(notice => { const channel = new BroadcastChannel('lingfern-identity'); channel.postMessage(notice); channel.close(); }, notice);
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'failed');
  const before = reads;
  signedIn = false;
  await context.setOffline(false);
  await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', 'signed-out');
  expect(reads).toBe(before + 1);
});
