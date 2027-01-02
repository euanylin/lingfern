import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';

// Serve four releases at one origin without serving retired assets.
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
  const key = hash(module).slice(0, 8);
  const worker = `import expected from "${asset}";
    onmessage = async ({ data }) => {
      try { postMessage((await import(data)).default === expected ? expected : "Mismatched"); }
      catch { postMessage("Unavailable"); }
    };
    postMessage("Ready");`;
  const task = '/assets/treeAnalysis.worker-' + hash(worker).slice(0, 8) + '.js';
  const resources = [
    `/assets/Han-${key}.woff2`, `/assets/harfbuzz-${key}.wasm`, `/assets/reading-meta-${hash(module)}.bin`,
  ];
  const manifest = 'self.lingfernPrecache=' + JSON.stringify([
    { url: asset.slice(1), revision: null },
    { url: entry.slice(1), revision: null, ...(index && { refs: [0], integrity }) },
    { url: task.slice(1), revision: null },
    ...resources.map(path => ({ url: path.slice(1), revision: null })),
  ]) + ';';
  const manifestPath = '/assets/sw-precache-' + hash(manifest) + '.js';
  return { asset, module, manifest, manifestPath, entry, wrapper, task, worker, resources };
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
  else if (pathname === releases[version].task) send('text/javascript', releases[version].worker);
  else if (releases[version].resources.includes(pathname)) send('application/octet-stream', pathname);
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
  const runWorker = async (page, { task, entry }) => {
    await page.evaluate(({ task, entry }) => {
      window.workerResult = null;
      if (task) {
        window.reader?.terminate();
        window.reader = new Worker(task, { type: 'module' });
        window.reader.onmessage = event => { window.workerResult = event.data; };
        window.reader.onerror = () => { window.workerResult = 'Unavailable'; };
      } else window.reader.postMessage(entry);
    }, { task, entry });
    await page.waitForFunction(() => window.workerResult !== null);
    return page.evaluate(() => window.workerResult);
  };
  assert.equal(await runWorker(first, { task: releases[0].task }), 'Ready');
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
  assert.equal(await runWorker(first, { entry: releases[0].entry }), 'Release 0');
  for (const [index, page] of [first, second, current].entries()) {
    const { task, entry } = releases[index];
    assert.equal(await runWorker(page, { task }), 'Ready');
    assert.equal(await runWorker(page, { entry }), 'Release ' + index);
    await page.getByRole('button').click();
    await expect(page.locator('output')).toHaveText('Release ' + index);
  }
  assert.equal(await runWorker(second, { entry: releases[0].entry }), 'Unavailable');
  assert.equal(await runWorker(current, { entry: releases[0].entry }), 'Unavailable');
  assert.equal(await runWorker(current, { task: releases[0].task }), 'Unavailable');
  const fetchable = (page, path, headers) => page.evaluate(async ({ path, headers }) => {
    try { return (await fetch(path, { cache: 'no-store', headers })).ok; } catch { return false; }
  }, { path, headers });
  for (const [index, owner] of [first, second].entries()) for (const path of releases[index].resources) {
    assert(await fetchable(owner, path), 'The original tab needs ' + path);
    assert(!await fetchable(current, path), 'New tabs cannot read ' + path);
  }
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
  for (const [index, release] of releases.entries()) {
    for (const path of [release.asset, release.task, ...release.resources]) assert.equal(cached.includes(path), index > 0, path);
  }
  console.log('PASS: two retired documents first opened their own module offline after a Worker restart. Access boundaries and cleanup after closing a generation passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
