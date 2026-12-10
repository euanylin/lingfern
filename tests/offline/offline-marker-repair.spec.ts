import { expect, test } from '@playwright/test';
import type { ResourceCatalogue } from '../../src/shared/resourceCatalogue';

test('a damaged completion marker does not make an offline listening package look installed', async ({ page, context }) => {
  const catalogue = await (await page.request.get('/resources/catalogue.json')).json() as ResourceCatalogue;
  const group = catalogue.offline.groups.find(item => item.id === 'audio-beginner')!;
  const recording = group.files.find(file => file.path.endsWith('.mp3'))!;
  const cacheName = `lingfern-public-${group.id}-${group.version}`;
  const marker = `/offline-complete-${group.id}-${group.version}`;

  await page.goto('/library');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  const search = page.locator('textarea[name="resource-search"]');
  const row = page.locator('.package-row').filter({ has: page.getByRole('checkbox', { name: '初级短句听力', exact: true }) });
  const choosePack = async () => { await search.fill('初级短句听力'); await expect(row).toBeVisible(); };
  const install = async () => {
    await row.getByRole('checkbox').check();
    await page.getByRole('button', { name: '下载所选资源', exact: true }).click();
    await expect(row).toContainText('已安装', { timeout: 30_000 });
  };
  await choosePack();
  await install();

  // Keep the downloaded bytes, but simulate the completion record no longer being readable as this version.
  await page.evaluate(async ({ cacheName, marker }) => {
    const cache = await caches.open(cacheName);
    await cache.put(marker, new Response('incomplete metadata'));
  }, { cacheName, marker });
  await context.setOffline(true);
  await page.reload();
  await choosePack();
  expect(await page.evaluate(async path => fetch(path).then(response => response.ok, () => false), recording.path)).toBe(false);
  await expect(row).not.toContainText('已安装');

  await context.setOffline(false);
  await install();
  expect(await page.evaluate(async ({ cacheName, marker }) => {
    const cache = await caches.open(cacheName);
    return (await cache.match(marker))?.text();
  }, { cacheName, marker })).toBe(group.version);

  await context.setOffline(true);
  await page.reload();
  await choosePack();
  await expect(row).toContainText('已安装');
  const played = await page.evaluate(async path => {
    const media = new Audio(path);
    media.muted = true;
    try {
      await media.play();
      return await new Promise<boolean>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('No offline playback progress')), 10_000);
        const check = () => {
          if (media.currentTime > 0) { clearTimeout(timer); media.removeEventListener('timeupdate', check); resolve(true); }
        };
        media.addEventListener('timeupdate', check);
        check();
      });
    } finally { media.pause(); }
  }, recording.path);
  expect(played).toBe(true);
});

test('older retained audio can be removed after an update without downloading the replacement', async ({ page, context }) => {
  const catalogue: ResourceCatalogue = await (await page.request.get('/resources/catalogue.json')).json();
  const group = catalogue.offline.groups.find(item => item.id === 'audio-beginner')!;
  const recording = group.files.find(file => file.path.endsWith('.mp3'))!;
  const oldCacheName = `lingfern-public-${group.id}-${group.version}`;
  const newer = 'next-audio-beginner';
  await page.goto('/library');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const search = page.locator('textarea[name="resource-search"]');
  const row = page.locator('.package-row').filter({ hasText: '初级短句听力' });
  await search.fill('初级短句听力');
  await row.getByRole('checkbox').check();
  await page.getByRole('button', { name: '下载所选资源', exact: true }).click();
  await expect(row).toContainText('已安装', { timeout: 30_000 });

  group.version = newer;
  catalogue.downloads.packs.find(pack => pack.id === group.id)!.version = newer;
  await page.route('**/resources/catalogue.json', route => route.fulfill({ json: catalogue }));
  await page.reload();
  await expect.poll(() => page.evaluate(async id => {
    const cached = await caches.match('/resources/catalogue.json', { cacheName: 'lingfern-resource-catalogue' });
    return (await cached?.json() as ResourceCatalogue)?.offline.groups.find(item => item.id === id)?.version;
  }, group.id)).toBe(newer);
  await page.unroute('**/resources/catalogue.json');

  await context.setOffline(true);
  await page.reload();
  await search.fill('初级短句听力');
  await expect(row).not.toContainText('已安装');
  const playable = () => page.evaluate(async path => fetch(path).then(response => response.ok, () => false), recording.path);
  await expect.poll(playable).toBe(true);
  await row.getByRole('checkbox').check();
  await page.getByRole('button', { name: '删除所选资源', exact: true }).click({ timeout: 5000 });
  const confirmation = page.getByRole('alertdialog');
  await expect(row).toContainText('保留了旧版');
  await expect(confirmation).toContainText('包括保留的旧版');
  await confirmation.getByRole('button', { name: '删除所选资源', exact: true }).click();
  await expect.poll(() => page.evaluate(name => caches.has(name), oldCacheName)).toBe(false);
  await expect.poll(playable).toBe(false);
  await row.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: '删除所选资源', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '下载所选资源', exact: true })).toBeDisabled();
});
