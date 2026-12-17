import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';

// Run the compiled Worker across four small releases so that every retired chunk
// really disappears from the origin. The test documents keep their original URLs.
const root = resolve(process.env.LINGFERN_SW_TEST_DIST ?? 'dist');
const entry = await readFile(join(root, 'sw.js'), 'utf8');
const runtimePath = entry.match(/"(\/assets\/sw-runtime-[a-f0-9]{64}\.js)"/)[1];
const runtime = await readFile(join(root, runtimePath));
const hash = body => createHash('sha256').update(body).digest('hex');
const releases = Array.from({ length: 4 }, (_, index) => {
  const module = `export default "Release ${index}"`;
  const asset = '/assets/Dictionary-' + hash(module).slice(0, 8) + '.js';
  const wrapper = `export { default } from ".${asset.slice(7)}";` + (index === 3 ? '\n// Changed logic' : '');
  const entry = '/assets/Wrapper-' + hash(wrapper).slice(0, 8) + '.js';
  const integrity = 'sha256-' + createHash('sha256').update(wrapper).digest('base64');
  const manifest = 'self.lingfernPrecache=' + JSON.stringify([
    { url: asset.slice(1), revision: null },
    { url: entry.slice(1), revision: null, ...(index && { refs: [0], integrity }) },
  ]) + ';';
  const manifestPath = '/assets/sw-precache-' + hash(manifest) + '.js';
  return { asset, module, manifest, manifestPath, entry, wrapper };
});
let version = 0;
const wrapperDownloads = [];
const server = createServer((request, response) => {
  const { asset, module, manifest, manifestPath, entry, wrapper } = releases[version];
  const send = (type, body) => {
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    response.end(body);
  };
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/sw.js') send('text/javascript', `importScripts("${manifestPath}","${runtimePath}")`);
  else if (pathname === manifestPath) send('text/javascript', manifest);
  else if (pathname === runtimePath) send('text/javascript', runtime);
  else if (pathname === asset) send('text/javascript', module);
  else if (pathname === entry) {
    wrapperDownloads.push(version);
    send('text/javascript', wrapper);
  }
  else if (pathname === '/tab') send('text/html', `<button>Open dictionary</button><output></output>
    <script type="module">
      document.querySelector('button').onclick = async () => {
        try { document.querySelector('output').textContent = (await import("${entry}")).default; }
        catch { document.querySelector('output').textContent = "Unavailable"; }
      };
    </script>`);
  else response.writeHead(404).end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext();
  const tab = async () => {
    const page = await context.newPage();
    await page.goto(origin + '/tab');
    return page;
  };
  const first = await tab();
  await first.evaluate(() => navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready));
  await first.waitForFunction(() => !!navigator.serviceWorker.controller);
  const missingMedia = await first.evaluate(async () => {
    const hash = 'f'.repeat(64);
    const response = await fetch(`/audio/community-${hash}/missing.mp3`);
    return { status: response.status, cached: await caches.has(`lingfern-community-${hash}`) };
  });
  assert.deepEqual(missingMedia, { status: 404, cached: false });
  // Keep installed chunks while replacing an unreadable document registry.
  await first.evaluate(async () => {
    const cache = await caches.open('lingfern-build-asset-history-v1');
    await cache.put('/build-asset-history', new Response('{"current":null,"documents":[{}]}'));
  });
  const upgrade = async page => {
    version++;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/')).update(); });
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/')).waiting?.state)).toBe('installed');
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const changed = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Worker did not activate')), 10_000);
        navigator.serviceWorker.addEventListener('controllerchange', event => { clearTimeout(timer); resolve(event); }, { once: true });
      });
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      await changed;
    });
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller.state)).toBe('activated');
  };
  await upgrade(first);
  const second = await tab();
  await upgrade(second);
  assert.deepEqual(wrapperDownloads, [0], 'Import-only revisions reuse verified local bytes');
  const current = await tab();
  await context.setOffline(true);
  const cdp = await context.newCDPSession(current);
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  for (const [index, page] of [first, second, current].entries()) {
    await page.getByRole('button').click();
    await expect(page.locator('output')).toHaveText('Release ' + index);
  }
  const fetchable = (page, path, headers) => page.evaluate(async ({ path, headers }) => {
    try { return (await fetch(path, { cache: 'no-store', headers })).ok; } catch { return false; }
  }, { path, headers });
  assert.equal(await fetchable(current, releases[0].asset), false, 'New documents cannot use a retired revision');
  assert.equal(await fetchable(first, releases[0].asset + '?x=1'), false);
  assert.equal(await fetchable(first, releases[0].asset, { Authorization: 'test-fixture' }), false);
  await first.close();
  await context.setOffline(false);
  await upgrade(current);
  assert.deepEqual(wrapperDownloads, [0, 3], 'A different body must be fetched from the origin');
  const cached = await current.evaluate(async () => {
    const name = (await caches.keys()).find(name => name.startsWith('workbox-precache-'));
    return (await (await caches.open(name)).keys()).map(key => new URL(key.url).pathname);
  });
  assert(!cached.includes(releases[0].asset), 'The closed generation is collected at the next activation');
  assert(cached.includes(releases[1].asset) && cached.includes(releases[2].asset), 'Both open generations survive cleanup');
  console.log('PASS: two retired documents first opened their own module offline after a Worker restart. Access boundaries and cleanup after closing a generation passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
