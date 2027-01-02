import { expect, test, type Page } from '@playwright/test';
import { holdEnter } from './keyboard';
import { readFileSync } from 'node:fs';
import { communityZip } from '../fixtures/community-zip';
import { createHash } from 'node:crypto';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';
import { trackResizeErrors } from './resize';

test('a source download updates the Library in another tab', async ({ page, context }) => {
  const t = languagePacks['zh-Hans'].offlineInstall;
  await page.goto('/library');
  const other = await context.newPage();
  await other.goto('/library');
  for (const tab of [page, other]) await tab.locator('.offline-search textarea').fill(t.categories.reading);
  const input = page.locator('.package-row input[aria-label^="阅读 · "]').first();
  const id = await input.getAttribute('aria-describedby');
  const row = (tab: Page) => tab.locator('.package-row').filter({ has: tab.locator('[id="' + id + '"]') });
  const peer = row(other);
  await expect(peer).toBeVisible();
  await expect(peer.locator('.package-status')).toHaveCount(0);
  await expect(other.locator('.offline-install')).toHaveAttribute('aria-busy', 'false');
  await input.check();
  await readyWorker(page);
  await page.getByRole('button', { name: t.start, exact: true }).click();
  await expect(row(page).locator('.package-status')).toHaveText(t.ready);
  await expect(peer.locator('.package-status')).toHaveText(t.ready);
  await expect(peer.locator('input')).toHaveAccessibleDescription(new RegExp(t.ready));
  await expect(other.locator('.installed-resource-title')).toHaveCount(0);
});

test('an open Today shows a ready community lesson imported in another tab', async ({ page, context }) => {
  await context.route('**/api/session', route => route.fulfill({ json: { account: null, syncAvailable: false } }));
  await page.goto('/today');
  await expect(page.locator('.today-home')).toBeVisible();
  await expect(page.locator('.practice-card[data-skill=reading] .practice-card-action').first()).toBeEnabled();
  const peer = await context.newPage();
  await peer.goto('/library');
  const input = peer.locator('.community-import input[type=file]');
  await expect(input).toBeEnabled();
  await readyWorker(peer);
  const lesson = JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8'));
  const pack = communityZip({
    'lessons.json': Buffer.from(JSON.stringify([lesson])),
    'sources.json': Buffer.from(JSON.stringify([{ id: lesson.sourceId, title: 'Original draft', author: 'Example', license: 'Private use', attribution: 'Example' }])),
  }, 'peer-lessons', lesson.targetLevel, lesson.materials.length);
  await input.setInputFiles({ name: 'peer.zip', mimeType: 'application/zip', buffer: Buffer.from(pack) });
  await expect(peer.locator('.installed-resource-title')).toHaveText('peer-lessons');
  await page.bringToFront();
  const heading = page.locator('.community-task h2');
  await expect(heading).toHaveText(lesson.title['zh-Hans']);
  await peer.evaluate(async () => {
    const { communityPacks } = await import('/src/data/db.ts' as string);
    const pack = await communityPacks.where('id').equals('peer-lessons').first();
    await communityPacks.delete([pack.profileId, pack.hash]);
  });
  await expect(heading).toHaveCount(0);
});

test('a full custom reading collection can make room for a ZIP without affecting other packs', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/library');
  const file = page.locator('.community-import input');
  await expect(file).toBeEnabled();
  await readyWorker(page);
  const text = 'This is a fictional sample of English text for the local test. '.repeat(10).trim();
  const digest = createHash('sha256').update(text).digest('hex');
  const book = {
    id: 'gutenberg-9000001', rootId: 'gutenberg-book-9000001', title: 'Sample', authors: ['Tester'], language: 'en',
    originalUrl: 'https://www.gutenberg.org/ebooks/9000001', downloadUrl: 'https://www.gutenberg.org/cache/epub/9000001/pg9000001.txt',
    acquiredAt: '2026-12-30T07:42:00.000Z', licence: 'Synthetic', licenceUrl: 'https://www.gutenberg.org/policy/license.html',
    attribution: 'Sample', sourceHash: digest, reviewStatus: 'draft', permissionReview: 'pending', editorialReview: 'pending',
    processing: 'test', passages: [{ text, id: digest, wordCount: text.split(' ').length }],
  };
  const json = (value: unknown) => Buffer.from(JSON.stringify(value));
  const archive = communityZip({
    'lessons.json': json([]),
    'sources.json': json([{ id: book.id, title: book.title, author: 'Tester', license: book.licence, attribution: book.attribution, sourceUrl: book.originalUrl }]),
    'corpus.json': json({ version: 1, records: [book], failures: [] }),
  }, 'custom-replacement', 'B2', 0);
  const zip = { name: 'replacement.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) };
  await page.evaluate(async () => {
    const { communityPacks } = await import('/src/data/db.ts' as string);
    const stored = { profileId: 'local-guest', lessons: [], sources: [], state: 'ready', installedAt: new Date().toISOString() };
    await communityPacks.bulkAdd([
      ...Array.from({ length: 101 }, (_, i) => ({
        ...stored, hash: i.toString(16).padStart(4, '0').padEnd(64, 'a'), id: 'imported-' + i,
        corpus: { version: 1, records: [], failures: [] },
      })),
      { ...stored, hash: 'b'.repeat(64), id: 'other-listening', spoken: { version: 1, records: [] } },
    ]);
  });
  const section = page.locator('.installed-resources');
  const summary = section.locator(':scope > summary');
  const removal = section.locator('button.offline-remove');
  await summary.click();
  await expect(removal).toHaveCount(101);
  await expect(section.locator('li').filter({ hasText: 'other-listening' }).locator('button')).toHaveCount(0);
  await file.setInputFiles(zip);
  const status = page.locator('.community-import [role=status]');
  await expect(status).toContainText('replacement.zip');
  await expect(status).toContainText('100');
  const dialog = page.getByRole('alertdialog');
  await removal.first().click();
  await expect(dialog).toHaveAccessibleName(languagePacks['zh-Hans'].communityImport.removeTitle);
  await expect(dialog).toContainText('imported-0 · 0000aaaa');
  await expect(dialog.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(removal.first()).toBeFocused();
  await expect(removal).toHaveCount(101);
  for (const left of [100, 99]) {
    await removal.first().click();
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await dialog.locator('.offline-remove-confirm').click();
    await expect(dialog).toHaveCount(0);
    await expect(summary).toBeFocused();
    await expect(summary.locator('.muted')).toHaveText(String(left + 1));
  }
  await expect(removal).toHaveCount(0);
  await file.setInputFiles(zip);
  await expect(status).toHaveText(languagePacks['zh-Hans'].communityImport.done);
  await expect(removal).toHaveCount(100);
  await expect(section.locator('.installed-resource-title').filter({ hasText: 'custom-replacement' })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a late catalogue keeps official source packs out of the imported list', async ({ page }) => {
  const catalogue = await (await page.request.get('/resources/catalogue.json')).json();
  const pack = catalogue.sources.packs[0];
  await page.goto('/settings');
  await expect(page.locator('.settings-language .setting-trigger')).toBeEnabled();
  await page.evaluate(async pack => {
    const { communityPacks } = await import('/src/data/db.ts' as string);
    const row = { profileId: 'local-guest', lessons: [], sources: [], state: 'ready', installedAt: new Date().toISOString() };
    await communityPacks.bulkAdd([{ ...row, id: pack.id, hash: pack.sha256 }, { ...row, id: 'my-pack', hash: 'b'.repeat(64) }]);
  }, pack);
  const held = Promise.withResolvers<void>();
  await page.route('**/resources/catalogue.json', async route => { await held.promise; await route.fulfill({ json: catalogue }); });
  const names = page.locator('.installed-resource-title');
  try {
    await page.goto('/library', { waitUntil: 'domcontentloaded' });
    await expect(names.filter({ hasText: 'my-pack' })).toHaveCount(1);
  } finally { held.resolve(); }
  await expect(page.locator('.offline-select-all')).toBeVisible();
  await expect(page.locator('.offline-install')).toHaveAttribute('aria-busy', 'false');
  await expect(names).toHaveText(['my-pack']);
});

test('a profile switch hides the previous package names while the new inventory loads', async ({ page }) => {
  const duplicateKeys: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && message.text().includes('same key')) duplicateKeys.push(message.text()); });
  await page.goto('/library');
  await expect(page.locator('.offline-select-all')).toBeVisible();
  await page.evaluate(async () => {
    const { db, communityPacks, profiles, settings } = await import('/src/data/db.ts' as string);
    const now = new Date().toISOString();
    await db.transaction('rw', communityPacks, profiles, settings, async () => {
      await profiles.add({ id: 'second', name: 'Second synthetic profile', createdAt: now });
      await settings.put({ key: 'profile:second:locale', value: 'en' });
      for (const [profileId, char] of [['local-guest', 'a'], ['second', 'b']]) {
        await communityPacks.add({ profileId, id: 'fixture-' + profileId, hash: char.repeat(64), lessons: [], sources: [], state: 'ready', installedAt: now });
      }
    });
  });
  const names = page.locator('.installed-resource-title');
  await expect(names).toHaveText('fixture-local-guest');
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    const has = CacheStorage.prototype.has;
    let release!: () => void;
    const inventory = new Promise<void>(resolve => { release = resolve; });
    CacheStorage.prototype.has = async function(name) {
      if (name === 'lingfern-community-' + 'b'.repeat(64) && document.documentElement.lang === 'en') {
        (window as unknown as { releaseInventory: () => void }).releaseInventory = release;
        await inventory;
      }
      return has.call(this, name);
    };
    await settings.put({ key: 'activeProfile', value: 'second' });
  });
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseInventory?: unknown }).releaseInventory)).toBe('function');
  await expect(names).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { releaseInventory: () => void }).releaseInventory());
  await expect(names).toHaveText('fixture-second');
  expect(duplicateKeys).toEqual([]);
});

test('the update notice leaves the selected resource actions reachable', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto('/settings');
  await page.evaluate(() => {
    navigator.serviceWorker.getRegistration = async () => ({ active: {}, waiting: {} }) as ServiceWorkerRegistration;
  });
  const update = page.locator('.settings-update .update-action');
  await update.click();
  await expect(update).toHaveAttribute('data-update-ready', 'true');
  await page.locator('.mobile-nav a[href="/library"]').click();
  await page.locator('.offline-group-check input').first().check();
  const bar = page.locator('.offline-selection-actions');
  const notice = page.locator('.update-notice');
  const checkClearance = async () => {
    const actions = (await bar.boundingBox())!, banner = (await notice.boundingBox())!;
    expect(banner.y + banner.height).toBeLessThanOrEqual(actions.y);
  };
  await checkClearance();
  const download = bar.locator('.primary');
  await download.click({ trial: true });
  await context.setOffline(true);
  await expect(page.locator('.network-status[data-state="offline"]')).toBeVisible();
  await checkClearance();
  await context.setOffline(false);
  await page.setViewportSize({ width: 1280, height: 812 });
  await checkClearance();
  await page.setViewportSize({ width: 320, height: 420 });
  await expect(notice).toHaveCSS('position', 'static');
  await expect(bar).toHaveCSS('position', 'static');
  await page.setViewportSize({ width: 320, height: 812 });
  await page.locator('.offline-search textarea').focus();
  await expect(notice).toHaveCSS('position', 'static');
  await expect(bar).toHaveCSS('position', 'static');
});

for (const kind of ['reference', 'reading', 'listening'] as const) test(`first installation reports worker progress separately and can be cancelled and retried: ${kind}`, async ({ page }) => {
  const resizeErrors = await trackResizeErrors(page);
  const t = languagePacks['zh-Hans'].offlineInstall;
  await page.goto('/library');
  if (kind !== 'reference') await page.locator('.offline-search textarea').fill(t.categories[kind]);
  const selected = kind === 'reference' ? page.locator('.package-row').filter({ hasText: '英语用法词典' }).locator('input')
    : page.locator(`.package-row input[aria-label^="${t.categories[kind]} · "]`).first();
  await selected.check();
  await page.evaluate(() => {
    const installing = Object.assign(new EventTarget(), { state: 'installing' });
    const registration = Object.assign(new EventTarget(), { installing, waiting: null, active: null });
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => registration });
  });
  const progress = page.getByRole('progressbar', { name: t.preparing });
  const start = page.getByRole('button', { name: t.start, exact: true });
  const cancel = page.locator('.offline-download-progress button');
  for (const done of [6, 2]) {
    if (done === 6) {
      await start.focus();
      await holdEnter(page, () => expect(cancel).toBeFocused());
    } else await start.click();
    await expect(cancel).toBeEnabled();
    if (kind === 'reference') await expect(page.getByRole('progressbar', { name: t.installing })).toHaveJSProperty('value', 0);
    await expect(progress).toHaveCount(0);
    await expect.poll(() => page.evaluate(async done => {
      const worker = await navigator.serviceWorker.getRegistration();
      navigator.serviceWorker.dispatchEvent(Object.assign(new Event('message'), {
        source: worker?.installing, data: { type: 'PRECACHE_PROGRESS', done, total: 10 },
      }));
      return document.querySelector('.offline-download-progress [role="status"]')?.textContent;
    }, done)).toContain(`${done * 10}%`);
    await expect(progress).toHaveJSProperty('value', done / 10);
    if (done === 6) {
      await expect(cancel).toBeFocused();
      await page.keyboard.press('Enter');
    } else await cancel.click();
    await expect(progress).toHaveCount(0);
    await expect(start).toBeEnabled();
    await expect(selected).toBeChecked();
  }
  expect(resizeErrors).toEqual([]);
});

test('a failed resource catalogue can be retried without losing the keyboard search path', async ({ page }) => {
  const t = languagePacks['zh-Hans'];
  let unavailable = true;
  await page.route('**/resources/catalogue.json', route => unavailable
    ? route.fulfill({ status: 503, body: 'Unavailable' }) : route.continue());
  await page.goto('/library');
  const section = page.locator('.offline-install');
  await expect(section.getByRole('alert')).toContainText(t.offlineInstall.catalogueFailed);
  await expect(section.getByText(t.offlineInstall_libraryLabels.empty)).toHaveCount(0);
  await expect(section.getByRole('textbox')).toBeDisabled();
  const retry = section.getByRole('button', { name: t.app.retry, exact: true });
  await retry.press('Enter');
  await expect(retry).toBeFocused();
  unavailable = false;
  await retry.press('Enter');
  const search = section.getByRole('textbox');
  await expect(search).toBeFocused();
  await expect(section.getByRole('alert')).toHaveCount(0);
  await search.fill('unmatched-package-1234');
  await section.getByRole('button', { name: t.offlineInstall_libraryLabels.clearSearch }).press('Enter');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(section.locator('.offline-category')).toHaveCount(3);
});

async function readyWorker(page: Page) {
  await page.evaluate(() => {
    const registration = { active: { state: 'activated' } };
    Object.defineProperties(navigator.serviceWorker, {
      getRegistration: { value: async () => registration }, ready: { value: Promise.resolve(registration) },
    });
  });
}

test('removal excludes a checked package installed after the confirmation opened', async ({ page }) => {
  const group = (id: string) => ({ id, version: 'initial', bytes: 1,
    files: [{ path: '/resources/' + id + '.txt', bytes: 1, sha256: createHash('sha256').update('x').digest('hex') }] });
  const catalogue = { version: 1, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] },
    offline: { version: 'initial', groups: [group('book'), group('guide')] } };
  await page.route('**/resources/catalogue.json', route => route.fulfill({ json: catalogue }));
  await page.goto('/library');
  await readyWorker(page);
  const section = page.locator('.offline-install');
  const install = (id: string) => page.evaluate(async id => {
    const { offlineCacheName, offlineMarker } = await import('/src/data/offline.ts' as string);
    const cache = await caches.open(offlineCacheName(id));
    await cache.put('/resources/' + id + '.txt', new Response('x'));
    await cache.put(offlineMarker(id), new Response('initial'));
    window.dispatchEvent(new Event('lingfern-resources-installed'));
  }, id);
  await section.locator('.offline-select-all').click();
  await install('book');
  await section.locator('.offline-remove').click();
  const dialog = page.locator('.offline-remove-dialog');
  const detail = await dialog.locator('p').innerText();
  await expect(dialog).toHaveAccessibleDescription(detail);
  await install('guide');
  await expect(section.locator('.package-status')).toHaveCount(2);
  await expect(dialog.locator('p')).toHaveText(detail);
  await dialog.locator('.offline-remove-confirm').click();
  await expect(section.locator('.package-status')).toHaveCount(1);
  await expect(section.locator('.package-row').filter({ hasText: 'guide' }).locator('input')).toBeChecked();
  expect(await page.evaluate(() => caches.has('lingfern-public-guide-initial'))).toBe(true);

  // Removing the remaining package also removes the invoking button.
  await expect(dialog).toBeHidden();
  await expect(section.locator('.package-row').filter({ hasText: 'book' }).locator('input')).not.toBeChecked();
  await section.locator('.offline-remove').press('Enter');
  await dialog.locator('.offline-remove-confirm').press('Enter');
  await expect(section.locator('.offline-selection-actions')).toHaveCount(0);
  await expect(section.locator('.package-row').filter({ hasText: 'guide' }).locator('input')).toBeFocused();
});

test('a catalogue conflict during download offers a retry and keeps the selection', async ({ page }) => {
  const t = languagePacks['zh-Hans'];
  await page.goto('/library');
  const section = page.locator('.offline-install');
  const selected = section.locator('.package-row').filter({ hasText: '英语用法词典' }).locator('input');
  await selected.check();
  await readyWorker(page);
  const expected = await page.evaluate(async () => {
    const { catalogueCacheName, cataloguePath, runtimeResources } = await import('/src/data/runtimeResources.ts' as string) as typeof import('../../src/data/runtimeResources');
    const { resourceCatalogueSchema } = await import('/src/shared/resourceCatalogue.ts' as string);
    const peer = structuredClone(runtimeResources);
    for (const group of [...peer.offline.groups, ...peer.downloads.packs]) group.version = 'peer';
    const cache = await caches.open(catalogueCacheName);
    await cache.put(cataloguePath, Response.json(resourceCatalogueSchema.parse(peer)));
    return runtimeResources.offline.groups.map(group => group.version);
  });
  const start = section.getByRole('button', { name: t.offlineInstall.start, exact: true });
  await start.press('Enter');
  const retry = section.getByRole('button', { name: t.app.retry, exact: true });
  await expect(retry).toBeFocused();
  await expect(section.getByRole('alert')).toContainText(t.offlineInstall.catalogueFailed);
  await retry.press('Enter');
  await expect(selected).toBeChecked();
  await expect(start).toBeEnabled();
  await expect(section.getByRole('alert')).toHaveCount(0);
  const actual = await page.evaluate(async () => {
    const { readCachedCatalogue } = await import('/src/data/catalogueReader.ts' as string) as typeof import('../../src/data/catalogueReader');
    return (await readCachedCatalogue())?.offline.groups.map(group => group.version);
  });
  expect(actual).toEqual(expected);
});

for (const removed of [false, true]) test(removed
  ? 'a queued package disappears from the selection if another tab removes it during download'
  : 'a queued package needs confirmation if another tab changes it', async ({ page }) => {
  const group = (id: string, version: string, bytes: number) => ({
    id, version, bytes,
    files: [{ path: '/resources/' + id + '.txt', bytes, sha256: createHash('sha256').update('x'.repeat(bytes)).digest('hex') }],
  });
  const catalogue = {
    version: 1, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] },
    offline: { version: 'initial', groups: [group('guide', 'initial', 20), group('book', 'initial', 20)] },
  };
  const requests: string[] = [];
  await page.route('**/resources/catalogue.json', route => route.fulfill({ json: catalogue }));
  await page.route('**/resources/*.txt?offline-install=*', async route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!.split('.')[0];
    requests.push(id);
    if (id === 'guide') {
      if (removed) catalogue.offline.groups.pop();
      else catalogue.offline.groups[1] = group('book', 'replacement', 4096);
      await page.evaluate(async value => {
        const { catalogueCacheName, cataloguePath, followStoredCatalogue } = await import('/src/data/runtimeResources.ts' as string);
        await (await caches.open(catalogueCacheName)).put(cataloguePath, Response.json(value));
        if (!await followStoredCatalogue()) throw new Error('Peer catalogue not loaded');
        window.dispatchEvent(new Event('lingfern-resources-installed'));
      }, catalogue);
    }
    await route.fulfill({ contentType: 'text/plain', body: 'x'.repeat(id === 'guide' ? 20 : 4096) });
  });
  await page.goto('/library');
  await readyWorker(page);
  const section = page.locator('.offline-install');
  await section.locator('.offline-select-all').click();
  await expect(section.locator('.package-row input:checked')).toHaveCount(2);
  const t = languagePacks['zh-Hans'];
  const start = section.getByRole('button', { name: t.offlineInstall.start, exact: true });
  await start.press('Enter');
  const retry = section.getByRole('button', { name: t.app.retry, exact: true });
  await expect(retry).toBeVisible();
  expect(requests).toEqual(['guide']);
  await retry.click();
  if (removed) {
    await expect(retry).toBeHidden();
    await expect(section.locator('.package-row')).toHaveCount(1);
    await expect(section.locator('.package-row input:checked')).toHaveCount(0);
    await expect(section.locator('.offline-selection-actions')).toBeHidden();
    expect(requests).toEqual(['guide']);
    return;
  }
  await expect(section.locator('.package-row input:checked')).toHaveCount(1);
  await expect(start).toBeEnabled();
  expect(requests).toEqual(['guide']);
  await start.click();
  await expect(section.locator('.offline-selection-actions')).toBeHidden();
  expect(requests).toEqual(['guide', 'book']);
});

test('a package removed from the catalogue leaves no hidden selection', async ({ page }) => {
  await page.goto('/library');
  const section = page.locator('.offline-install');
  const row = section.locator('.package-row').filter({ hasText: '英语用法词典' });
  await row.locator('input').check();
  const actions = section.locator('.offline-selection-actions');
  await expect(actions).toBeVisible();
  await page.evaluate(async () => {
    const { applyRuntimeCatalogue, runtimeResources } = await import('/src/data/runtimeResources.ts' as string);
    const next = structuredClone(runtimeResources);
    next.offline.groups = [];
    next.downloads.packs = [];
    applyRuntimeCatalogue(next);
    window.dispatchEvent(new Event('lingfern-resources-installed'));
  });
  await expect(row).toHaveCount(0);
  await expect(actions).toBeHidden();
});

test('a cached resource selection is suspended when catalogue revalidation fails', async ({ page }) => {
  const t = languagePacks['zh-Hans'];
  await page.goto('/library');
  const section = page.locator('.offline-install');
  await expect(section.getByRole('textbox')).toBeEnabled();
  await page.evaluate(async () => {
    const { offlineGroups, offlineCacheName, offlineMarker } = await import('/src/data/offline.ts' as string) as typeof import('../../src/data/offline');
    const group = offlineGroups.find(item => item.id === 'tree-parser')!;
    const cache = await caches.open(offlineCacheName(group));
    await cache.put(offlineMarker(group), new Response(group.version));
    for (const file of group.files) await cache.put(file.path, new Response('installation fixture'));
    navigator.serviceWorker.getRegistration = async () => ({ active: {} }) as ServiceWorkerRegistration;
    window.dispatchEvent(new Event('lingfern-resources-installed'));
  });
  const trees = section.getByRole('group', { name: '句法树', exact: true });
  await expect(trees.getByRole('button')).toContainText('已装 1');
  await page.locator('nav a[href="/settings"]:visible').first().click();
  await page.evaluate(async () => {
    const { catalogueCacheName } = await import('/src/data/runtimeResources.ts' as string) as typeof import('../../src/data/runtimeResources');
    await caches.delete(catalogueCacheName);
  });
  let fail!: () => void;
  const pending = new Promise<void>(resolve => { fail = resolve; });
  await page.route('**/resources/catalogue.json', async route => {
    await pending;
    await route.fulfill({ status: 503, body: 'Unavailable' });
  });
  await page.locator('nav a[href="/library"]:visible').first().click();
  await trees.locator('.offline-group-check input').check();
  const actions = section.locator('.offline-selection-actions');
  await expect(actions.getByRole('button', { name: t.offlineInstall.start })).toBeEnabled();
  await expect(section.locator('.resource-pack-tools')).toBeVisible();
  await actions.getByRole('button', { name: t.offlineInstall.remove }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();

  fail();
  const retry = section.getByRole('button', { name: t.app.retry, exact: true });
  await expect(retry).toBeFocused();
  await expect(section.getByRole('textbox')).toBeDisabled();
  await expect(section.getByText(t.offlineInstall_libraryLabels.empty)).toHaveCount(0);
  await expect(section.locator('.offline-category, .offline-selection-actions, .resource-pack-tools')).toHaveCount(0);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await page.unroute('**/resources/catalogue.json');
  await retry.press('Enter');
  await expect(section.getByRole('textbox')).toBeFocused();
  await expect(trees.locator('.offline-group-check input')).toBeChecked();
  await expect(actions.getByRole('button', { name: t.offlineInstall.remove })).toBeEnabled();
  await expect(actions.getByRole('button', { name: t.offlineInstall.start })).toBeEnabled();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test.describe('Library search on a Turkish device', () => {
  test.use({ locale: 'tr-TR' });
  test('lowercase queries find and select the IPA package', async ({ page }) => {
    await page.goto('/library');
    await page.locator('.offline-search textarea').fill('ipa');
    const ipa = page.getByRole('checkbox', { name: /^IPA / });
    await expect(ipa).toBeVisible();
    await page.locator('.offline-select-all').click();
    await expect(ipa).toBeChecked();
  });
});

test('filtered resource groups can collapse without changing the browsing view', async ({ page }) => {
  await page.goto('/library');
  const t = languagePacks['zh-Hans'];
  const search = page.getByRole('textbox', { name: t.offlineInstall_libraryLabels.search });
  const category = page.locator('.offline-category').filter({ has: page.getByRole('heading', { name: t.offlineInstall.categories.listening, exact: true }) });
  const group = category.getByRole('group', { name: t.offlineInstall_libraryLabels.general, exact: true });
  const toggle = group.getByRole('button');
  const option = group.getByRole('checkbox', { name: t.offlineInstall.names['audio-a1'], exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await search.fill(t.offlineInstall.names['audio-a1']);
  await expect(option).toBeVisible();
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(option).toBeHidden();
  await toggle.press('Enter');
  await option.check();
  await search.fill('');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(option).toBeChecked();
});

test('a new download bar and open parser menus leave the selected controls reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/library');
  await page.locator('.offline-source-group-toggle[aria-controls$=":trees"]').click();
  const row = page.locator('.tree-package').first();
  await expect(row).toBeVisible();
  await row.evaluate(async el => {
    const parent = el.closest('.disclosure-panel')!;
    await Promise.allSettled(parent.getAnimations().map(a => a.finished));
    window.scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight + 90, behavior: 'instant' });
  });
  await row.click();
  await expect(row.locator('input')).toBeChecked();
  const bar = page.locator('.offline-selection-actions');
  await expect(bar).toBeVisible();
  const top = (await bar.boundingBox())!.y;
  expect(await row.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(top);
  await page.locator('.tree-engine-choice .setting-trigger').click();
  const menu = page.locator('.tree-engine-choice .setting-menu[data-open=true]');
  await expect(menu).toBeVisible();
  expect(await menu.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(top);
});

test('tree filters preserve the working form and cannot clear another model’s prerequisite', async ({ page }) => {
  await page.goto('/library');
  const trees = page.locator('.offline-source-group-toggle[aria-controls$=":trees"]');
  const form = page.locator('.tree-engine-form [aria-haspopup]');
  const search = page.locator('.offline-search textarea');
  await trees.click();
  await form.click();
  await page.locator('.tree-engine-form [role=option][data-value=dependency]').click();
  await trees.click();
  await expect(form).toHaveCount(0);
  await trees.click();
  await expect(form).toHaveAttribute('data-value', 'dependency');
  await page.locator('.tree-engine-controls .setting-trigger').click();
  await page.locator('.tree-engine-controls [role=option][data-value=standard]').click();
  const add = page.locator('.tree-engine-status button');
  await add.press('Enter');
  await expect(page.locator('.tree-engine-controls .setting-trigger')).toBeFocused();
  await search.fill('WordNet');
  await expect(form).toHaveCount(0);
  await search.fill('词性标注');
  await expect(form).toHaveAttribute('data-value', 'dependency');
  await expect(page.locator('.tree-package input')).toBeDisabled();
  await expect(page.locator('.offline-group-check input')).toBeDisabled();
  await expect(page.locator('.offline-select-all')).toBeDisabled();
  await expect(page.locator('.offline-selection-actions')).toContainText('已选 2 项');
  await search.clear();
  await page.getByRole('checkbox', { name: /依存句法解析器（Stanza/ }).uncheck();
  await expect(page.locator('.tree-package input:disabled')).toHaveCount(0);
  await expect(page.locator('.offline-selection-actions')).toHaveCount(0);
});

test('syntax-tree model names and purposes stay fully visible beside installation status', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/library');
  await expect(page.locator('.offline-install')).toHaveAttribute('aria-busy', 'false');
  await page.evaluate(async () => {
    const { offlineGroups, offlineCacheName, offlineMarker } = await import('/src/data/offline.ts' as string) as typeof import('../../src/data/offline');
    for (const id of ['tree-parser', 'tree-dependency', 'tree-stanza']) {
      const group = offlineGroups.find(item => item.id === id)!;
      const cache = await caches.open(offlineCacheName(group));
      await cache.put(offlineMarker(group), new Response(group.version));
      for (const file of group.files) await cache.put(file.path, new Response('layout fixture'));
    }
    navigator.serviceWorker.getRegistration = async () => ({ active: {} }) as ServiceWorkerRegistration;
    window.dispatchEvent(new Event('lingfern-resources-installed'));
  });

  const group = page.getByRole('group', { name: '句法树', exact: true });
  const toggle = group.getByRole('button');
  await expect(toggle).toContainText('已装 3');
  await toggle.click();
  const titles = group.locator('.package-title');
  await expect(titles).toHaveCount(6);
  await expect(group.locator('.package-status')).toHaveText(['已安装', '已安装', '已安装']);
  const layout = () => titles.evaluateAll(nodes => nodes.map(node => {
    const title = node.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()];
    return {
      // The model and its smaller description share a baseline, not a font size.
      wrapped: Math.max(...lines.map(line => line.top)) >= Math.min(...lines.map(line => line.bottom)),
      fits: lines.every(line => line.left >= title.left - 1 && line.right <= title.right + 1),
    };
  }));
  const narrow = await layout();
  expect(narrow.every(title => title.fits)).toBe(true);
  expect(narrow.some(title => title.wrapped)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await group.screenshot({ path: info.outputPath('wrapped-tree-resources.png') });
  const repair = group.locator('.tree-engine-repair');
  await repair.locator('summary').click();
  await expect(repair.locator('button')).toHaveText([/Stanza · 成分树/, /Stanza · 依存树/, /UDPipe · 依存树/]);
  expect(await repair.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  expect((await layout()).every(title => title.fits && !title.wrapped)).toBe(true);
});

for (const locale of ['zh-Hans', 'zh-Hant', 'en', 'ar'] as const) test(`general reading and listening packages share category controls (${locale})`, async ({ page, context }) => {
  const pack = languagePacks[locale], t = pack.offlineInstall, ui = pack.offlineInstall_libraryLabels;
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await page.goto('/library');
  for (const [width, theme] of [[1440, 'light'], [320, 'dark']] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    for (const [skill, names] of [['reading', ['corpus', 'corpus-open-reading']], ['listening', ['audio-beginner', 'audio-a1', 'audio-a2', 'audio-b1', 'audio-b2', 'audio-c1', 'audio-c2']]] as const) {
      const category = page.locator('.offline-category').filter({ has: page.getByRole('heading', { name: t.categories[skill], exact: true }) });
      const group = category.getByRole('group', { name: ui.general, exact: true });
      const toggle = group.getByRole('button');
      await expect(group.locator('.package-title')).toHaveText(names.map(id => t.names[id]));
      await expect(group.locator('.package-row')).toHaveCount(names.length);
      const check = page.getByRole('checkbox', { name: `${t.categories[skill]} · ${ui.general}`, exact: true });
      await check.check();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(group.locator('.package-row input:checked')).toHaveCount(names.length);
      await group.locator('.package-row input').first().uncheck();
      await expect(check).toHaveAttribute('aria-checked', 'mixed');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(group.locator('.package-row input:checked')).toHaveCount(names.length - 1);
      await toggle.focus(); await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await check.check();
      await check.uncheck();
      expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    const rows = await page.locator('.package-row input').evaluateAll(inputs => inputs.map(input => input.getAttribute('aria-label')));
    expect(new Set(rows).size).toBe(rows.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `output/playwright/library-groups-${locale}-${width}-${theme}.png`, fullPage: true });
  }
  const search = page.getByRole('textbox', { name: ui.search });
  await search.fill(t.names['audio-a1']);
  await expect(page.locator('.package-row')).toHaveCount(1);
  await page.getByRole('checkbox', { name: `${t.categories.listening} · ${ui.general}`, exact: true }).check();
  await search.fill('no-library-resource-47201');
  await expect(page.locator('.offline-package-heading')).toContainText(t.selectedCount.replace('{count}', '1'));
  await expect(page.locator('.offline-select-all')).toHaveCount(0);
  await search.fill('');
  await expect(page.locator('.offline-select-all')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: t.names['audio-a1'], exact: true })).toBeChecked();
  await context.setOffline(true);
  await expect(page.getByRole('button', { name: t.start, exact: true })).toBeDisabled();
});
