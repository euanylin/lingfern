import assert from 'node:assert/strict';
import { pageRoute } from '../src/shared/pageRoutes.ts';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { assistantUpgradeRecovery, archivedActiveRecovery, captureUpdateWritingFixture, nativeWritingRecovery, writingRevisionRecovery, learningUpgradeRecovery, schemaConnectionRecovery, writingRecovery } from './sw-update-recovery.mjs';

const root = resolve(process.env.LINGFERN_SW_TEST_DIST ?? 'dist');
const previousBuild = process.argv.find(argument => argument.startsWith('--previous-dist='))?.slice('--previous-dist='.length);
const previousRoot = previousBuild ? resolve(previousBuild) : root;
const writingMode = process.argv.includes('--writing-recovery');
const nativeMode = process.argv.includes('--native-writing-recovery');
const schemaMode = process.argv.includes('--schema-connections');
const assistantMode = process.argv.includes('--assistant-recovery');
if (assistantMode) assert(previousBuild, 'Assistant recovery requires a distinct preceding build');
const conflictMode = process.argv.includes('--writing-revision-conflict');
const learningMode = process.argv.find(argument => argument.startsWith('--learning-recovery='))?.split('=')[1];
if (learningMode) assert(previousBuild && ['listening', 'combined'].includes(learningMode), 'Learning upgrade requires a distinct preceding build');
const archivedMode = process.argv.includes('--archived-active');
assert([writingMode, archivedMode, nativeMode, conflictMode, !!learningMode, schemaMode, assistantMode].filter(Boolean).length <= 1, 'Choose one update-recovery scenario');
if (writingMode || archivedMode) assert(!previousBuild, 'Exercise the candidate client using two real workers from the same application build');
const entry = await readFile(join(root, 'sw.js'), 'utf8');
const imports = [...entry.matchAll(/["'](\/assets\/sw-(?:precache|runtime)-[0-9a-f]{64}\.js)["']/g)].map(match => match[1]);
const manifestPath = imports.find(path => path.startsWith('/assets/sw-precache-'));
const runtimePath = imports.find(path => path.startsWith('/assets/sw-runtime-'));
assert(manifestPath && runtimePath, 'The root worker imports the versioned manifest and runtime');
const sha = body => createHash('sha256').update(body).digest('hex');
for (const path of imports) assert(path.endsWith(sha(await readFile(join(root, path))) + '.js'));
const manifestScript = await readFile(join(root, manifestPath), 'utf8');
const runtimeUpdate = Buffer.concat([await readFile(join(root, runtimePath)), Buffer.from('\n// Isolated runtime revision.\n')]);
const runtimeUpdatePath = '/assets/sw-runtime-' + sha(runtimeUpdate) + '.js';
const runtimeUpdateEntry = entry.replace(runtimePath, runtimeUpdatePath);
const entries = JSON.parse(manifestScript.slice('self.lingfernPrecache='.length).trimEnd().slice(0, -1));
assert(entries.some(item => item.url === 'index.html'));
assert(entries.every(item => !item.url.startsWith('assets/sw-')));
assert(entries.some(item => item.url === 'icon-192.png'));
const brokenEntries = entries.map(item => item.url === 'icon-192.png' ? { ...item, revision: 'unavailable-icon' } : item);
const brokenManifest = `self.lingfernPrecache=${JSON.stringify(brokenEntries)};\n`;
const brokenManifestPath = '/assets/sw-precache-' + sha(brokenManifest) + '.js';
const nextHtml = (await readFile(join(root, 'index.html'), 'utf8')).replace('</head>', '<!-- next entry --></head>');
const nextShell = brokenEntries.map(item => item.url === 'index.html' ? { ...item, revision: sha(nextHtml) } : item);
const staleManifest = `self.lingfernPrecache=${JSON.stringify(nextShell)};\n`;
const staleManifestPath = '/assets/sw-precache-' + sha(staleManifest) + '.js';
const lateChunk = '/assets/late-chunk-a1b2c3d4.js';
const lateBody = 'export const ready = true;';
nextShell.push({ url: lateChunk.slice(1), revision: null, integrity: 'sha256-' + createHash('sha256').update(lateBody).digest('base64') });
const nextManifest = `self.lingfernPrecache=${JSON.stringify(nextShell)};\n`;
const nextManifestPath = '/assets/sw-precache-' + sha(nextManifest) + '.js';
const repair = entries.find(item => item.url.startsWith('licenses/'));
assert(repair);
const requests = [];
let updated = false;
let invalidUpdate = false;
let rejectedScripts = 0, rejectedAssets = 0;
let installDelay = 0;
let staleStyle;
let checkDelay = 0;
let installFence;
const installOffline = process.argv.includes('--install-offline');
if (installOffline) assert(previousBuild, 'Install interruption requires an independently built predecessor');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
  requests.push(pathname);
  if (pathname === lateChunk) {
    const ready = invalidUpdate === 'fixed-shell';
    response.writeHead(ready ? 200 : 404, { 'Content-Type': 'text/javascript', 'Cache-Control': 'public, max-age=31536000, immutable' });
    response.end(ready ? lateBody : 'Not found');
    return;
  }
  // The old connection needs the same origin without booting the current database schema.
  if (schemaMode && pathname === '/qa-synthetic-idb-v12') {
    response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }).end('<!doctype html><title>IndexedDB fixture</title>');
    return;
  }
  if (installFence?.pathname === pathname) {
    // Chromium can retry a dropped request on a new connection while offline.
    if (installFence.offline) response.destroy();
    else installFence.responses.add(response);
    return;
  }
  if ((pathname === '/sw.js' && invalidUpdate === 'unavailable') || pathname === '/assets/missing-worker-runtime.js') {
    rejectedScripts++;
    response.writeHead(503).end();
    return;
  }
  if (invalidUpdate === 'asset' && pathname === '/icon-192.png') {
    rejectedAssets++; response.writeHead(503).end(); return;
  }
  if (pathname === staleStyle) {
    response.writeHead(200, { 'Content-Type': 'text/css' }).end('/* stale */'); return;
  }
  if (pathname === '/sw.js' && checkDelay) await new Promise(resolve => setTimeout(resolve, checkDelay));
  const servingRoot = updated ? root : previousRoot;
  const file = resolve(join(servingRoot, pathname === '/' || pageRoute(pathname) ? 'index.html' : pathname.slice(1)));
  if (!file.startsWith(servingRoot + '/') && file !== join(servingRoot, 'index.html')) { response.writeHead(404).end(); return; }
  try {
    let body;
    if (pathname === brokenManifestPath) body = Buffer.from(brokenManifest);
    else if (pathname === staleManifestPath) body = Buffer.from(staleManifest);
    else if (pathname === nextManifestPath) body = Buffer.from(nextManifest);
    else if (pathname === '/sw.js' && ['stale-shell', 'fixed-shell'].includes(invalidUpdate)) {
      body = Buffer.from(runtimeUpdateEntry.replace(manifestPath, invalidUpdate === 'stale-shell' ? staleManifestPath : nextManifestPath));
    } else if (pathname === '/index.html' && invalidUpdate === 'fixed-shell') body = Buffer.from(nextHtml);
    else if (pathname === runtimeUpdatePath) body = runtimeUpdate;
    else if (pathname === '/sw.js' && invalidUpdate === 'asset') {
      body = Buffer.from(runtimeUpdateEntry.replace(manifestPath, brokenManifestPath));
    } else if (pathname === '/sw.js' && invalidUpdate === 'import') {
      body = Buffer.from(entry.replace(runtimePath, '/assets/missing-worker-runtime.js'));
    } else if (pathname === '/sw.js' && invalidUpdate === true) {
      body = Buffer.from('This is deliberately invalid JavaScript for an isolated update failure.');
    } else if (pathname === '/sw.js' && updated && !previousBuild) {
      const delay = installDelay ? `self.addEventListener('install', event => event.waitUntil(new Promise(resolve => setTimeout(resolve, ${installDelay}))));` : '';
      body = Buffer.from(runtimeUpdateEntry + delay);
    } else body = await readFile(file);
    const extension = file.slice(file.lastIndexOf('.'));
    response.writeHead(200, { 'Content-Type': mime[extension] ?? 'application/octet-stream', 'Cache-Control': pathname === '/sw.js' ? 'no-store' : pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'Content-Length': body.byteLength });
    response.end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('No local server');
const origin = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  if (!previousBuild && !writingMode && !archivedMode && !nativeMode && !conflictMode && !learningMode && !schemaMode) {
    const fresh = await browser.newContext({ locale: 'zh-CN', viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true });
    try {
      invalidUpdate = 'unavailable';
      const firstVisit = await fresh.newPage();
      await firstVisit.goto(`${origin}/settings`);
      await expect.poll(() => rejectedScripts).toBeGreaterThan(0);
      assert.equal(await firstVisit.evaluate(async () => !!await navigator.serviceWorker.getRegistration('/')), false);
      invalidUpdate = false;
      await firstVisit.getByRole('button', { name: '检查更新' }).click();
      await expect(firstVisit.getByText('已是最新版本。')).toBeVisible();
      await firstVisit.waitForFunction(() => !!navigator.serviceWorker.controller);
      assert.equal(await firstVisit.locator('.update-notice').count(), 0);
      console.log('Update check: initial registration recovered from HTTP 503.');
      checkDelay = 18_000;
      const checkButton = firstVisit.locator('.settings-update-row');
      await checkButton.tap();
      await expect(firstVisit.getByText('响应较慢，可点按重试。')).toBeVisible({ timeout: 18_000 });
      await expect(checkButton).toBeEnabled();
      await expect(firstVisit.getByText('已是最新版本。')).toBeVisible({ timeout: 15_000 });
      console.log('Mobile update check: slow script response completed without a second tap.');
    } finally { invalidUpdate = false; checkDelay = 0; await fresh.close(); }
  }
  const context = await browser.newContext({ locale: 'zh-CN' });
  context.setDefaultTimeout(30_000);
  const page = await context.newPage();
  await page.goto(`${origin}/today`);
  await page.getByRole('heading', { name: '今日' }).waitFor();
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true);
  console.log('Update check: initial worker active.');
  const previousHtml = await readFile(join(previousRoot, 'index.html'), 'utf8');
  const currentHtml = await readFile(join(root, 'index.html'), 'utf8');
  const previousStyle = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(previousHtml)[1];
  const currentStyle = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/.exec(currentHtml)[1];
  const previousScripts = [...previousHtml.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)].map(match => match[1]);
  const currentScripts = [...currentHtml.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)].map(match => match[1]);
  // The entry HTML uses a root-relative path. Lazy settings styles use absolute URLs.
  const entryStyle = page.locator('link[rel=stylesheet][href^="/assets/"]');
  assert.equal(await entryStyle.getAttribute('href'), previousStyle);
  assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), previousScripts);
  if (previousBuild) assert.notDeepEqual([previousStyle, previousScripts], [currentStyle, currentScripts], 'The archived predecessor must exercise a real application asset revision');
  await page.goto(`${origin}/settings`);
  const beforeCheck = requests.length;
  await page.getByRole('button', { name: '检查更新' }).click();
  await page.getByText('已是最新版本。').waitFor();
  if (!previousBuild) {
    const check = requests.slice(beforeCheck);
    assert(check.includes('/sw.js'));
    assert(!check.includes(runtimePath) && !check.includes(manifestPath), 'An unchanged version reuses both fresh immutable imports');
  }
  await context.setOffline(true);
  await page.getByRole('button', { name: '检查更新' }).click();
  await page.getByText('检查更新需要联网。').waitFor();
  await context.setOffline(false);
  console.log('Update check: current and offline checks passed.');
  async function clearHttpAndStopWorkers(target) {
    const cdp = await context.newCDPSession(target);
    try {
      await cdp.send('Network.clearBrowserCache');
      await cdp.send('ServiceWorker.enable');
      await cdp.send('ServiceWorker.stopAllWorkers');
    } finally { await cdp.detach(); }
  }
  const missingPrecache = target => target.evaluate(async entries => {
    const name = (await caches.keys()).find(name => name.startsWith('workbox-precache-'));
    if (!name) throw new Error('Expected the active precache');
    const cached = new Set((await (await caches.open(name)).keys()).map(request => request.url));
    return entries.filter(({ url, revision }) => {
      const key = new URL(url, location.origin);
      if (revision) key.searchParams.set('__WB_REVISION__', revision);
      return !cached.has(key.href);
    }).map(item => new URL(item.url, location.origin).pathname);
  }, entries);

  async function startUpdate() {
    updated = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/')).update(); });
  }

  if (assistantMode) {
    await assistantUpgradeRecovery({ page, context, origin, startUpdate, clearHttpAndStopWorkers, currentScripts });
  } else if (schemaMode) {
    await schemaConnectionRecovery({ page, browser, origin });
  } else if (learningMode) {
    await learningUpgradeRecovery({ page, context, origin, startUpdate, clearHttpAndStopWorkers, currentScripts, previousScripts, learningMode });
  } else if (nativeMode) {
    await nativeWritingRecovery({ page, context, origin, startUpdate });
  } else if (conflictMode) {
    await writingRevisionRecovery({ page, context, origin, startUpdate });
  } else if (writingMode) {
    await writingRecovery({ page, context, origin, startUpdate });
  } else if (archivedMode) {
    await archivedActiveRecovery({ page, context, origin, startUpdate });
  } else if (process.argv.includes('--retained-tab')) {
    assert(previousBuild, 'Provide an archived application with a different lazy module and independent tab confirmation');
    const [oldFiles, newFiles] = await Promise.all([previousRoot, root].map(dir => readdir(join(dir, 'assets'))));
    const references = [
      { name: 'Dictionary', route: '/library/dictionary', heading: '.dictionary-heading h1' },
      { name: 'TreeDiagram', route: '/library/trees', heading: '.tree-page h1' },
      { name: 'IpaChart', route: '/library/ipa', heading: 'main h1' },
      { name: 'GrammarLookup', route: '/library/grammar', heading: 'main h1' },
    ];
    const reference = references.find(ref => oldFiles.some(name => name.startsWith(ref.name + '-') && name.endsWith('.js') && !newFiles.includes(name)));
    assert(reference, 'At least one real reference module must have a different content hash');
    const chunk = '/assets/' + oldFiles.find(name => name.startsWith(reference.name + '-') && name.endsWith('.js') && !newFiles.includes(name));
    const library = await context.newPage();
    await library.goto(origin + '/library');
    await library.locator('.offline-search textarea').fill('retained tab');
    const document = await library.evaluate(() => performance.timeOrigin);
    updated = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration('/')).update(); });
    await library.locator('.update-later').click();
    await page.locator('.settings-update-row[data-update-ready=true]').waitFor();
    assert.deepEqual(await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration('/');
      return { waiting: reg?.waiting?.state, oldControls: reg?.active === navigator.serviceWorker.controller };
    }), { waiting: 'installed', oldControls: true });
    await page.evaluate(() => {
      sessionStorage.removeItem('matrix:controllerchange');
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        sessionStorage.setItem('matrix:controllerchange', 'observed');
      }, { once: true });
    });
    await context.setOffline(true);
    await clearHttpAndStopWorkers(page);
    await page.locator('.settings-update-row[data-update-ready=true]').click();
    const refreshed = page.waitForEvent('load');
    await page.getByRole('dialog').getByRole('button', { name: '立即更新', exact: true }).click();
    await refreshed;
    await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
    await expect(library.locator('.offline-search textarea')).toHaveValue('retained tab');
    assert.equal(await library.evaluate(() => performance.timeOrigin), document);
    assert.equal(await library.evaluate(path => performance.getEntriesByName(location.origin + path).length, chunk), 0);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('matrix:controllerchange')), 'observed');
    assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), currentScripts);
    assert.equal(await entryStyle.getAttribute('href'), currentStyle);
    await clearHttpAndStopWorkers(library);
    await library.locator(`a[href="${reference.route}"]`).first().click();
    await expect(library.locator(reference.heading)).toBeVisible();
    assert.equal(await library.evaluate(() => performance.timeOrigin), document);
    assert(await library.evaluate(path => performance.getEntriesByName(location.origin + path).length, chunk));
    console.log('PASS: the dismissed tab first opened ' + reference.route + ' offline using its retired ' + chunk + ' after the Worker restarted.');
  } else if (process.argv.includes('--settings-only')) {
    const library = previousBuild ? null : await context.newPage();
    if (library) {
      await library.goto(`${origin}/library`);
      await library.locator('.offline-search textarea').fill('audit-draft');
      await library.evaluate(() => { window.originalController = navigator.serviceWorker.controller; });
    }
    const libraryDocument = await library?.evaluate(() => performance.timeOrigin);
    if (!previousBuild) {
      // Evict one unchanged revision to verify that an upgrade repairs only what is missing.
      const removed = await page.evaluate(async item => {
        const store = (await caches.keys()).find(name => name.startsWith('workbox-precache-'));
        const key = new URL(item.url, location.origin); key.searchParams.set('__WB_REVISION__', item.revision);
        return (await caches.open(store)).delete(key);
      }, repair);
      assert(removed);
    }
    const installStart = requests.length;
    installDelay = previousBuild ? 0 : 8000;
    updated = true;
    const section = page.locator('.settings-update');
    await section.getByRole('button', { name: /^检查更新/ }).click();
    if (!previousBuild) {
      await section.getByText('正在准备更新…', { exact: true }).waitFor();
      assert.equal(await section.locator('button[aria-busy=true][data-update-ready=false]').count(), 1);
      assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), false);
      assert.equal(await section.getByText('已是最新版本。', { exact: true }).count(), 0);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await section.locator('.settings-update-spinner').evaluate(element => getComputedStyle(element).animationName), 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      for (const locale of ['en', 'ar', 'zh-Hans']) {
        await page.locator('.settings-language .setting-trigger').click();
        await page.locator(`[role=option][data-value="${locale}"]`).click();
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        // Measure the update row after the language picker has finished closing.
        await page.locator('.settings-language .setting-menu').waitFor({ state: 'detached' });
        const label = JSON.parse(await readFile(`src/locales/${locale}/messages.json`, 'utf8')).app.updatePreparing;
        await section.getByText(label, { exact: true }).waitFor();
        for (const [width, theme] of [[320, 'dark'], [1440, 'light']]) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
          const geometry = await section.evaluate(element => { const row = element.querySelector('button').getBoundingClientRect(), value = element.querySelector('[role=status]').getBoundingClientRect(); return { inside: value.top >= row.top && value.bottom <= row.bottom && value.left >= row.left && value.right <= row.right, overflow: document.documentElement.scrollWidth > innerWidth }; });
          assert.deepEqual(geometry, { inside: true, overflow: false });
          await section.screenshot({ path: `output/playwright/update-preparing-${locale}-${theme}-${width}.png` });
        }
      }

    }
    await section.getByText('立即更新', { exact: true }).waitFor();
    if (!previousBuild) {
      const installed = requests.slice(installStart);
      assert(installed.includes(runtimeUpdatePath) && !installed.includes(manifestPath), 'A runtime change reuses its unchanged manifest');
      assert.deepEqual(installed.filter(path => path.startsWith('/licenses/')), ['/' + repair.url]);
      const missing = await page.evaluate(async entries => {
        const store = (await caches.keys()).find(name => name.startsWith('workbox-precache-'));
        const cached = new Set((await (await caches.open(store)).keys()).map(request => request.url));
        return entries.filter(({url,revision}) => {
          const key = new URL(url, location.origin);
          if (revision) key.searchParams.set('__WB_REVISION__', revision);
          return !cached.has(key.href);
        });
      }, entries);
      assert.deepEqual(missing, []);
      console.log('PASS: unchanged checks fetched only the entry, and upgrading repaired the one evicted revision with all precache keys present.');
    }
    assert.equal(await section.getByRole('button').count(), 1);
    assert.equal(await section.locator('button[data-update-ready=true]').count(), 1);
    assert.equal(await section.getByRole('link', { name: '关于', exact: true }).getAttribute('href'), '/settings/about');
    if (!previousBuild) assert.equal(await section.getByRole('link', { name: '说明文档', exact: true }).getAttribute('href'), '/docs/zh-hans');
    await page.goto(`${origin}/today`);
    await page.locator('.update-notice').waitFor();
    await page.locator('.update-notice').getByRole('button', { name: '稍后', exact: true }).click();
    assert.equal(await page.locator('.update-notice').count(), 0);
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), true);
    await page.getByRole('navigation').first().getByRole('link', { name: '设置', exact: true }).click();
    await section.locator('button[data-update-ready=true]').waitFor();
    for (const theme of ['light', 'dark']) for (const width of [1440, 1200, 1024, 768, 375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      const { check, update, status } = await section.evaluate(element => {
        const rect = selector => element.querySelector(selector).getBoundingClientRect().toJSON();
        return { check: rect('button'), update: rect('button[data-update-ready=true]'), status: rect('[role=status]') };
      });
      assert.deepEqual(update, check, 'The same row checks and activates the waiting update');
      assert(status.y >= update.y && status.y + status.height <= update.y + update.height, 'Status remains inside the update row');
      assert(update.width >= 44 && update.height >= 44);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      if (width === 375) {
        await section.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const visibleUpdate = await section.locator('button[data-update-ready=true]').boundingBox();
        assert(visibleUpdate.y >= 0 && visibleUpdate.y + visibleUpdate.height < 740);
        await section.screenshot({ path: `output/playwright/settings-update-375-${theme}-zh-Hans-ready.png` });
      }
    }
    await page.setViewportSize({ width: 320, height: 812 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await section.locator('button[data-update-ready=true]').click();
    const confirmation = page.getByRole('dialog', { name: '现在更新？' });
    await confirmation.waitFor();
    for (const theme of ['light', 'dark']) for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 812 });
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      assert.equal(await confirmation.evaluate(dialog => getComputedStyle(dialog, '::backdrop').backdropFilter), 'blur(3px)');
      assert.equal(await confirmation.evaluate(dialog => getComputedStyle(dialog).filter), 'none');
      await page.screenshot({ path: `output/playwright/update-confirm-${width}-${theme}.png` });
    }
    const media = await context.newCDPSession(page);
    await media.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    assert.equal(await confirmation.evaluate(dialog => getComputedStyle(dialog, '::backdrop').backdropFilter), 'none');
    await media.send('Emulation.setEmulatedMedia', { features: [] });
    await media.detach();
    assert.equal(await confirmation.getByRole('button', { name: '取消', exact: true }).evaluate(button => button === document.activeElement), true);
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), true);
    await page.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await section.locator('button[data-update-ready=true]').evaluate(button => button === document.activeElement), true);
    await section.locator('button[data-update-ready=true]').click();
    if (library) {
      await library.locator('.update-later').click();
      await expect(library.locator('.update-notice')).toHaveCount(0);
    }
    const refreshed = page.waitForEvent('load');
    const top = (await section.locator('button').boundingBox()).y;
    await page.evaluate(() => {
      const confirm = document.querySelector('.update-confirm-dialog .primary');
      let busy = false;
      new MutationObserver(() => {
        if (busy && !confirm.disabled) sessionStorage.setItem('test:unlocked', 'true');
        if (confirm.disabled) busy = true;
      }).observe(confirm, { attributes: true, attributeFilter: ['disabled'] });
    });
    await confirmation.getByRole('button', { name: '立即更新', exact: true }).click();
    if (!previousBuild) {
      await expect(page.locator('#update-confirm-title')).toHaveText('正在更新…');
      await expect(page.locator('.update-confirm-actions .primary')).toBeDisabled();
    }
    await refreshed;
    await page.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration())?.waiting);
    await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
    assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), currentScripts);
    assert.equal(await entryStyle.getAttribute('href'), currentStyle);
    await section.getByRole('button', { name: /^检查更新/ }).waitFor();
    await expect(section.getByRole('status')).toContainText('更新完成');
    await expect(page.locator('html')).not.toHaveAttribute('data-update-reload');
    await expect(section.locator('button')).toBeInViewport({ ratio: 1 });
    if (!previousBuild) {
      assert.equal(await page.evaluate(() => sessionStorage.getItem('test:unlocked')), null);
      await expect.poll(async () => Math.abs((await section.locator('button').boundingBox()).y - top)).toBeLessThan(2);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await section.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: 'output/playwright/update-refreshed.png' });
    if (library) {
      await library.waitForFunction(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller !== window.originalController);
      assert.equal(await library.evaluate(() => performance.timeOrigin), libraryDocument);
      await expect(library.locator('.offline-search textarea')).toHaveValue('audit-draft');
      await expect(library.locator('.update-notice')).toHaveCount(0);
      await context.setOffline(true);
      await library.locator('nav a[href="/settings"]:visible').first().click();
      await library.locator('.settings-update-row[data-update-ready=true]').click();
      const optedIn = library.waitForEvent('load');
      await library.getByRole('dialog').getByRole('button', { name: '立即更新', exact: true }).click();
      await optedIn;
      await expect(library.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
      await expect(library.locator('#settings-update-value')).toContainText('更新完成');
      assert.notEqual(await library.evaluate(() => performance.timeOrigin), libraryDocument);
      await context.setOffline(false); await library.close();
      console.log('PASS: the dismissed tab kept its document and search, then refreshed offline on its own confirmation.');
    }
    invalidUpdate = true;
    await section.getByRole('button', { name: /^检查更新/ }).click();
    await section.getByText('检查更新失败，请重试。', { exact: true }).waitFor();
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state), 'activated');
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), false);
    if (!previousBuild) {
      invalidUpdate = 'import';
      const beforeImport = requests.length;
      await section.getByRole('button', { name: /^检查更新/ }).click();
      await expect.poll(() => requests.slice(beforeImport).includes('/assets/missing-worker-runtime.js')).toBe(true);
      await section.getByText('检查更新失败，请重试。', { exact: true }).waitFor();
      assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), false);
      invalidUpdate = 'asset';
      const beforeManifest = requests.length;
      await section.getByRole('button', { name: /^检查更新/ }).click();
      await expect.poll(() => rejectedAssets).toBeGreaterThan(0);
      await section.getByText('检查更新失败，请重试。', { exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        return [reg.active === navigator.serviceWorker.controller, reg.active.state, !!reg.waiting];
      }), [true, 'activated', false]);
      assert(requests.slice(beforeManifest).includes(brokenManifestPath) && !requests.slice(beforeManifest).includes(runtimeUpdatePath),
        'A revised manifest reuses its unchanged runtime');
      invalidUpdate = 'stale-shell';
      await section.locator('button').click();
      await section.getByText('检查更新失败，请重试。', { exact: true }).waitFor();
      assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), false);
      assert.deepEqual(await missingPrecache(page), []);
    }
    await context.setOffline(true);
    if (!previousBuild) {
      const browserWorker = await context.newCDPSession(page);
      await browserWorker.send('Network.clearBrowserCache');
      await browserWorker.send('ServiceWorker.enable');
      await browserWorker.send('ServiceWorker.stopAllWorkers');
      await browserWorker.detach();
    }
    await page.reload();
    await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
    await expect(section.getByRole('status')).not.toContainText('更新完成');
    if (!previousBuild) {
      await context.setOffline(false);
      // During propagation the preceding deployment can still answer a new
      // chunk URL. Its immutable HTTP 404 must not poison subsequent installs.
      const fetchLate = () => page.evaluate(async path => (await fetch(path)).status, lateChunk);
      assert.equal(await fetchLate(), 404);
      invalidUpdate = 'fixed-shell';
      const beforeRetry = requests.length;
      assert.equal(await fetchLate(), 404);
      assert(!requests.slice(beforeRetry).includes(lateChunk));
      await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
      await section.locator('button[data-update-ready=true]').waitFor();
      assert(requests.slice(beforeRetry).includes(lateChunk));
      assert.equal(await page.evaluate(async path => (await caches.match(path))?.text(), lateChunk), lateBody);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state), 'installed');
      // The replacement can be evicted after preparation. Refuse activation
      // offline, preserve the old app and retry the same worker online.
      assert(await page.evaluate(async revision => {
        const name = (await caches.keys()).find(key => key.startsWith('workbox-precache-'));
        return (await caches.open(name)).delete('/index.html?__WB_REVISION__=' + revision);
      }, sha(nextHtml)));
      invalidUpdate = 'stale-shell';
      await context.setOffline(true);
      await section.locator('button').click();
      await page.locator('.update-confirm-actions .primary').click();
      await expect(page.locator('.update-confirm-dialog [role=alert]')).toBeVisible();
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state), 'installed');
      invalidUpdate = 'fixed-shell';
      await context.setOffline(false);
      assert(await page.evaluate(async path => {
        const name = (await caches.keys()).find(key => key.startsWith('workbox-precache-'));
        return (await caches.open(name)).delete(path);
      }, currentStyle));
      staleStyle = currentStyle;
      await page.locator('.update-confirm-actions .primary').click();
      await expect(page.locator('.update-confirm-dialog [role=alert]')).toBeVisible();
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state), 'installed');
      // An earlier worker may already have stored an incorrect 200 under
      // the expected URL. Key presence alone cannot prove a usable entry.
      await page.evaluate(async path => {
        const name = (await caches.keys()).find(key => key.startsWith('workbox-precache-'));
        await (await caches.open(name)).put(path, new Response('/* stale */', { headers: { 'Content-Type': 'text/css' } }));
      }, currentStyle);
      staleStyle = undefined;
      const repaired = page.waitForEvent('load');
      await page.locator('.update-confirm-actions .primary').click();
      await repaired;
      await expect(section.getByRole('status')).toContainText('更新完成');
      assert((await page.content()).includes('<!-- next entry -->'));
      assert(!(await missingPrecache(page)).includes(currentStyle));
      assert.equal(sha(Buffer.from(await page.evaluate(async path => (await caches.match(path)).text(), currentStyle))),
        sha(await readFile(join(root, currentStyle))));
      console.log('PASS: runtime-only and manifest-only upgrades reused their unchanged script. The installed worker restarted offline after clearing the HTTP cache, and retry installed the repaired candidate.');
    }
    console.log('PASS: preparation is distinct from checking; the real waiting worker activates after confirmation; failed next update preserves the active offline application; six widths/themes and200% text pass.');
  } else {
  const savedWriting = installOffline ? await captureUpdateWritingFixture(context, origin) : undefined;
  await page.goto(`${origin}/today`);
  if (previousBuild) await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern'); open.onerror = () => reject(open.error);
    open.onsuccess = () => { const db = open.result, tx = db.transaction('settings', 'readwrite'); tx.objectStore('settings').put({ key: 'profile:local-guest:lookupHistory', value: JSON.stringify([{ kind: 'grammar', term: 'each / every', lookedUpAt: '2026-10-01T00:00:00.000Z' }]) }); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
  }));
  await page.locator('.corpus-practice[data-skill=reading]').getByRole('button', { name: '开始', exact: true }).click();
  await page.getByRole('dialog').locator('button[data-mode=practice]').click();
  await page.locator('.learning-grid,.material-workspace').first().waitFor();
  console.log('Update check: practice workspace ready.');
  const firstQuestion = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('lingfern');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, request = db.transaction('sessions').objectStore('sessions').getAll();
      request.onerror = () => { db.close(); reject(request.error); };
      request.onsuccess = () => {
        db.close();
        const question = request.result[0]?.lesson.materials[0]?.questions[0];
        if (question) resolve(question);
        else reject(new Error('The practice session has no first question.'));
      };
    };
  }));
  const organized = await page.locator('.material-workspace').count() > 0;
  const inputs = organized ? page.locator('.workspace-question').first() : page;
  let expectedAnswer;
  if ('options' in firstQuestion) { expectedAnswer = firstQuestion.answer; await inputs.getByRole('radio').nth(expectedAnswer).check(); }
  else if (firstQuestion.kind === 'completion') { expectedAnswer = firstQuestion.answer; await inputs.locator('.completion-answer textarea').fill(expectedAnswer); }
  else if (firstQuestion.kind === 'table') { expectedAnswer = firstQuestion.rows.map(row => row.answer); for (const [index, answer] of expectedAnswer.entries()) await inputs.locator('.answer-table textarea').nth(index).fill(answer); }
  else if (firstQuestion.kind === 'matching') { expectedAnswer = firstQuestion.pairs.map(pair => pair.answer); for (const [index, pair] of firstQuestion.pairs.entries()) { const label = organized ? `${index + 1}. ${pair.label}` : pair.label; await (organized ? inputs.locator('.matching-answers .setting-trigger').nth(index) : inputs.getByRole('button', { name: label, exact: true })).click(); await inputs.getByRole('listbox', { name: label, exact: true }).getByRole('option', { name: pair.answer, exact: true }).click(); } }
  else if (firstQuestion.kind === 'sequence') { expectedAnswer = firstQuestion.acceptedOrders[0]; for (const step of expectedAnswer) await inputs.getByRole('button', { name: organized ? `${step} ＋` : `添加步骤: ${step}`, exact: true }).click(); }
  else if (firstQuestion.kind === 'evidence') { expectedAnswer = firstQuestion.accepted[0]; await inputs.getByRole('radio').nth(expectedAnswer).check(); }
  else throw new Error('Expected a scored first task');
  async function answerVisible(target) {
    if (organized) await expect(target.locator('.workspace-save-status,.workspace-questions > p[role=status]')).toHaveText('已保存在本设备');
    else if (await target.locator('.material-workspace').count()) {
      const current = target.locator('.workspace-question').first();
      if (typeof expectedAnswer === 'number') await expect(current.getByRole('radio').nth(expectedAnswer)).toBeChecked();
      else if (typeof expectedAnswer === 'string') await expect(current.locator('input:not([type=radio]),textarea[data-single-line]')).toHaveValue(expectedAnswer);
      else if (firstQuestion.kind === 'matching') for (const [index, answer] of expectedAnswer.entries()) await expect(current.locator('.setting-trigger').nth(index)).toHaveAttribute('data-value', answer);
      else if (firstQuestion.kind === 'sequence') await expect(current.locator('.sequence-order li>span')).toHaveText(expectedAnswer);
      else for (const [index, answer] of expectedAnswer.entries()) await expect(current.locator('input:not([type=radio]),textarea[data-single-line]').nth(index)).toHaveValue(answer);
      await expect(current.locator('fieldset').first()).toBeDisabled();
    } else await target.getByRole('heading', { name: '✓ 回答正确' }).waitFor();
  }
  if (!organized) await page.getByRole('button', { name: '保存答案', exact: true }).click();
  await answerVisible(page);
  const sessionPath = new URL(page.url()).pathname;
  async function savedState(target) { return target.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open('lingfern'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try {
      const tx = db.transaction(['attempts', 'sessions']);
      const read = name => new Promise((resolve, reject) => { const request = tx.objectStore(name).getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const [attempts, sessions] = await Promise.all([read('attempts'), read('sessions')]);
      return { attempts, sessions: sessions.map(session => ({ id: session.id, profileId: session.profileId, contentHash: session.contentHash, lesson: session.lesson, drafts: session.workspace?.drafts })) };
    } finally { db.close(); }
  }); }
  const saved = await savedState(page);
  assert.equal(saved.sessions.length, 1); assert.equal(saved.attempts.length, organized ? 0 : 1);
  assert.deepEqual(organized ? saved.sessions[0].drafts[firstQuestion.id] : saved.attempts[0].answer, expectedAnswer);
  console.log('Update check: answer saved.');
  invalidUpdate = true;
  const failedChecker = await context.newPage();
  await failedChecker.goto(`${origin}/settings`);
  await failedChecker.getByRole('button', { name: '检查更新' }).click();
  await failedChecker.getByText('检查更新失败，请重试。', { exact: true }).waitFor();
  assert.deepEqual(await failedChecker.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return { active: registration.active.state, waiting: !!registration.waiting };
  }), { active: 'activated', waiting: false });
  await failedChecker.close();
  console.log('Update check: invalid update rejected.');
  await context.setOffline(true);
  await page.reload();
  await answerVisible(page); assert.deepEqual(await savedState(page), saved);
  await context.setOffline(false);
  invalidUpdate = false;
  if (installOffline) {
    const installation = await context.newPage();
    await installation.goto(`${origin}/settings`);
    const check = installation.getByRole('button', { name: '检查更新' });
    await check.waitFor();
    const missing = await missingPrecache(installation);
    // Renamed chunks can be rebuilt entirely from the previous cache. Interrupt
    // a real transfer, after at least one earlier entry has been saved.
    const reusable = new Set(entries.filter(item => item.refs && item.integrity && !item.revision)
      .map(item => new URL(item.url, origin).pathname));
    const completedPath = missing[0];
    const heldPath = missing.find(path => path !== completedPath && !reusable.has(path))
      ?? missing.find(path => path !== completedPath);
    assert(completedPath && heldPath, 'A real update needs two distinct missing revision paths for the interruption');
    const fence = { pathname: heldPath, responses: new Set(), offline: false };
    const disconnect = () => {
      fence.offline = true;
      for (const response of fence.responses) response.destroy();
    };
    installFence = fence;
    try {
      updated = true;
      await check.click();
      await expect.poll(() => fence.responses.size, { timeout: 30_000 }).toBeGreaterThan(0);
      assert.equal(await installation.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration('/');
        window.matrixInstalling = reg?.installing;
        return window.matrixInstalling?.state;
      }), 'installing');
      await expect.poll(async () => (await missingPrecache(installation)).includes(completedPath), { timeout: 30_000 }).toBe(false);
      assert([...fence.responses].some(response => !response.destroyed && !response.writableEnded));
      await context.setOffline(true);
      disconnect();
      await installation.waitForFunction(() => window.matrixInstalling?.state === 'redundant');
      assert.deepEqual(await installation.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration('/');
        return { oldControls: !!reg?.active && reg.active === navigator.serviceWorker.controller, waiting: !!reg?.waiting };
      }), { oldControls: true, waiting: false });
      await clearHttpAndStopWorkers(page);
      await page.reload();
      await answerVisible(page);
      assert.deepEqual(await savedState(page), saved);
      await savedWriting?.assertUnchanged(page);
      assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), previousScripts);
    } finally {
      installFence = undefined;
      disconnect();
      await installation.close();
      await context.setOffline(false);
    }
    console.log('PASS: an interrupted install kept the previous application runnable offline with its original saved practice.');
  }
  updated = true;
  const checker = await context.newPage();
  await checker.goto(`${origin}/settings`);
  // Automatic discovery may replace the check button before this tab settles.
  await checker.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await checker.getByText('立即更新', { exact: true }).waitFor();
  if (installOffline) {
    assert.deepEqual(await missingPrecache(checker), []);
    console.log('PASS: retry installed the same candidate with its full precache.');
  }
  await checker.close();
  console.log('Update check: valid update waiting.');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, { timeout: 15000 });
  assert.equal(await page.getByRole('button', { name: '立即更新' }).count(), 0);
  await page.getByRole('link', { name: '离开任务' }).click();
  await page.waitForURL(/\/today$/);
  const second = await context.newPage();
  await second.goto(`${origin}/today`);
  await second.locator('.corpus-practice[data-skill=reading]').getByRole('button', { name: /^(开始|继续)$/, exact: true }).click();
  await second.getByRole('dialog').locator('button[data-mode=practice]').click();
  await second.waitForURL(url => url.pathname === sessionPath);
  await answerVisible(second); assert.deepEqual(await savedState(second), saved);
  if (!previousBuild) {
    // Simulate an expired heartbeat in the confirming tab without changing the lesson or its owner.
    await page.clock.setFixedTime(new Date(Date.now() + 120_000));
    const locked = await page.evaluate(async id => {
      const locks = await navigator.locks.query();
      const lease = await new Promise((resolve, reject) => {
        const open = indexedDB.open('lingfern');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result, read = db.transaction('sessions').objectStore('sessions').get(id);
          read.onsuccess = () => { db.close(); resolve(!!read.result.owner && read.result.leaseUntil < Date.now()); };
          read.onerror = () => reject(read.error);
        };
      });
      return { expired: lease, held: locks.held.some(lock => lock.name === `lingfern-session:${id}`) };
    }, saved.sessions[0].id);
    assert.deepEqual(locked, { expired: true, held: true });
  }
  await page.getByRole('button', { name: '立即更新' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '立即更新', exact: true }).click();
  await page.getByText('另一标签页仍在进行任务。请先完成或离开该任务。').waitFor();
  assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), true);
  await second.getByRole('link', { name: '离开任务' }).click();
  await second.waitForURL(/\/today$/);
  await second.close();
  console.log('Update check: other learning tab released.');
  const refreshed = page.waitForEvent('load');
  await page.getByRole('dialog').getByRole('button', { name: '立即更新', exact: true }).click();
  await refreshed;
  await page.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration())?.waiting, { timeout: 15000 });
  await page.getByRole('heading', { name: '今日' }).waitFor();
  assert.equal(await entryStyle.getAttribute('href'), currentStyle);
  assert.deepEqual(await page.locator('script[type=module]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src'))), currentScripts);
  assert.deepEqual(await savedState(page), saved);
  if (previousBuild) {
    // Reopen the actual predecessor session under the updated worker, not a seeded current session.
    await context.setOffline(true);
    await clearHttpAndStopWorkers(page);
    await page.goto(origin + sessionPath);
    await expect(page.locator('.material-workspace')).toBeVisible();
    assert.deepEqual(await savedState(page), saved);
    const lesson = saved.sessions[0].lesson;
    const questions = lesson.materials.flatMap(material => material.questions);
    const slots = question => question.gaps?.length ?? question.rows?.length ?? question.pairs?.length ?? question.parts?.length ?? 1;
    const retained = new Map(saved.attempts.map(attempt => [attempt.questionId, attempt]));
    const answers = new Map([[firstQuestion.id, expectedAnswer], ...saved.attempts.map(attempt => [attempt.questionId, attempt.answer])]);
    const card = page.locator('.workspace-card button');
    await expect(card.first()).toHaveAttribute('data-answered', 'true');
    let slot = 0;
    for (const question of questions) {
      await card.nth(slot).click();
      if (!answers.has(question.id)) {
        const selected = page.locator('.workspace-question[data-selected=true]');
        if ('criteria' in question) {
          if (await card.nth(slot).getAttribute('data-skipped') !== 'true') {
            await selected.getByRole('button', { name: '跳过此题', exact: true }).click();
          }
        } else {
          let answer;
          if ('options' in question || 'spans' in question) {
            answer = 'options' in question ? question.answer : question.accepted[0];
            await selected.getByRole('radio').nth(answer).check();
          } else if ('gaps' in question || 'rows' in question) {
            answer = (question.gaps ?? question.rows).map(item => item.answer);
            const cells = selected.locator('gaps' in question ? '.inline-gap textarea' : '.answer-table textarea');
            for (const [index, value] of answer.entries()) await cells.nth(index).fill(value);
          } else if ('pairs' in question) {
            answer = question.pairs.map(pair => pair.answer);
            for (const [index, pair] of question.pairs.entries()) {
              const label = (slot + index + 1) + '. ' + pair.label;
              await selected.locator('.matching-answers .setting-trigger').nth(index).click();
              await selected.getByRole('listbox', { name: label, exact: true }).getByRole('option', { name: pair.answer, exact: true }).click();
            }
          } else if ('steps' in question) {
            answer = question.acceptedOrders[0];
            const chosen = selected.locator('.sequence-order li');
            while (await chosen.count()) await chosen.first().getByRole('button', { name: /移除/ }).click();
            for (const step of answer) await selected.getByRole('button', { name: step + ' ＋', exact: true }).click();
          } else {
            assert.equal(question.kind, 'completion');
            answer = question.answer;
            await selected.locator('.completion-answer textarea').fill(answer);
          }
          answers.set(question.id, answer);
        }
      }
      slot += slots(question);
    }
    await expect(page.getByRole('button', { name: '提交练习', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: '提交练习', exact: true }).click();
    await expect(page.locator('#workspace-result')).toBeVisible();
    const completed = await savedState(page);
    assert.deepEqual(completed.sessions.map(session => [session.id, session.contentHash, session.lesson]),
      saved.sessions.map(session => [session.id, session.contentHash, session.lesson]));
    assert.equal(completed.attempts.length, answers.size);
    for (const attempt of completed.attempts) {
      assert(answers.has(attempt.questionId));
      assert.deepEqual(attempt.answer, answers.get(attempt.questionId));
      if (retained.has(attempt.questionId)) assert.deepEqual(attempt, retained.get(attempt.questionId));
      answers.delete(attempt.questionId);
    }
    assert.equal(answers.size, 0);
    await page.reload();
    await expect(page.locator('#workspace-result')).toBeVisible();
    await expect(page.getByRole('button', { name: '提交练习', exact: true })).toHaveCount(0);
    assert.deepEqual(await savedState(page), completed);
    await context.setOffline(false);
    console.log('PASS: the predecessor reading session resumed and submitted under the updated worker while offline, without duplicating attempts.');
    await page.goto(`${origin}/library/history`);
    await expect(page.locator('.history')).toContainText(['each / every']);
    const migrated = await page.evaluate(() => new Promise((resolve, reject) => { const open = indexedDB.open('lingfern'); open.onerror = () => reject(open.error); open.onsuccess = () => { const db = open.result, read = db.transaction('syncEvents').objectStore('syncEvents').getAll(); read.onsuccess = () => { db.close(); resolve(read.result.filter(event => event.type === 'lookup').map(event => event.payload)); }; read.onerror = () => reject(read.error); }; }));
    assert.deepEqual(migrated, [{ kind: 'grammar', term: 'each / every', lookedUpAt: '2026-10-01T00:00:00.000Z' }]);
  }
  console.log('PASS: invalid update preserved the active worker and offline answer; valid update waited during learning, another active tab blocked activation, exact saved draft/formal answer and lesson snapshot retained.');
  }
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

if (process.argv.length === 2) await import('./sw-asset-history.mjs');
