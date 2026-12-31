import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import type { DocsManifest } from '../../src/shared/docs';
import { selectPicker } from '../browser/picker';

test('an online navigation repairs a damaged shell for the next offline visit', async ({ page, context }) => {
  await page.goto('/today');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find(key => key.startsWith('workbox-precache-'))!);
    const key = (await cache.keys()).find(request => new URL(request.url).pathname === '/index.html')!;
    await cache.put(key, new Response('<!--seo:start--><!--seo:end-->', { headers: { 'Content-Type': 'text/html' } }));
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
});

test('offline navigation keeps the favicon but preloads only the external header mask', async ({ page, context }) => {
  await page.goto('/today');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  for (const path of ['/introduction', '/writing?document=local-test', '/today']) {
    const response = await page.goto(path);
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(page.locator('link[rel="icon"][href="/icon.svg"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][as="image"][href="/icon.svg"][crossorigin="anonymous"]')).toHaveCount(path === '/today' ? 1 : 0);
  }
});

test('an installed guide supplies a missing current reader chunk offline', async ({ page, context }) => {
  await page.goto('/today');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const asset = await page.evaluate(async () => {
    const path = '/docs/en/offline.json';
    const manifest: DocsManifest = await (await fetch(path)).json();
    const file = manifest.files.find(file => file.url.endsWith('.css'))!;
    const name = 'lingfern-docs-en-test';
    const files = manifest.files.filter(entry => ['/docs/en', '/docs/en/search.json', file.url].includes(entry.url));
    const saved = await caches.open(name);
    for (const entry of files) await saved.put(entry.url, await fetch(entry.url));
    await (await caches.open('lingfern-docs-installed')).put(path, Response.json({ name, locale: 'en', files }));
    const primary = await caches.open((await caches.keys()).find(key => key.startsWith('workbox-precache-'))!);
    if (!await primary.delete(file.url)) throw Error('Reader asset missing from precache');
    return file;
  });
  await context.setOffline(true);
  expect(await page.evaluate(async url => {
    const bytes = await (await fetch(url, { cache: 'no-store' })).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  }, asset.url)).toBe(asset.sha256);
});

test('previously unvisited quote chunks, teaching locales and generation work after shell installation offline', async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await context.setOffline(true);
  for (let i = 0; i < 6; i++) {
    const previous = await page.locator('.daily-quote').getAttribute('data-quote-id');
    await page.reload();
    await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
    await expect(page.locator('.daily-quote')).not.toHaveAttribute('data-quote-id', previous!);
  }
  for (const locale of ['ar', 'ja', 'fr', 'zh-Hant', 'en'] as const) {
    await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: languagePacks[locale].app.today, exact: true })).toBeVisible();
    await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
    await expect(page.locator('.daily-quote blockquote')).toHaveCSS('direction', 'ltr');
  }
  // Test actual installed reading/listening saves in the full offline suite.
  const requests: string[] = [];
  page.on('requestfailed', request => requests.push(request.url()));
  await page.goto('/library');
  await expect(page.getByRole('heading', { name: languagePacks.en.app.library, exact: true })).toBeVisible();
  expect(requests.filter(url => /\/assets\//.test(url))).toEqual([]);
});
