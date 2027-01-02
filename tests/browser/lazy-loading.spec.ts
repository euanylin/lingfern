import { openSnapshot, completeWorkspace } from './workspace';
import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { confirmTask } from './task-start';
import { selectPicker } from './picker';

for (const [path, moduleName, selector] of [
  ['/introduction', 'Welcome', '.welcome-stage'],
  ['/library/ipa', 'IpaChart', '.ipa-page'],
  ['/library/dictionary', 'Dictionary', '.dictionary'],
  ['/library/grammar', 'GrammarLookup', '.grammar-page'],
  ['/settings/about', 'About', '.about-page'],
]) test(`a delayed entry module keeps its mounted view on ${path}`, async ({ page, context }) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(`**/src/app/${moduleName}.tsx*`, async route => { await promise; await route.continue(); });
  try {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(languagePacks['zh-Hans'].app.loadingPage, { exact: true })).toBeAttached();
  } finally { resolve(); }
  const view = page.locator(selector);
  await expect(view).toBeVisible();
  const mounted = await view.elementHandle();
  await context.setOffline(true);
  await expect(page.locator('.network-status')).toHaveAttribute('data-state', 'offline');
  expect(await view.evaluate((element, first) => element === first, mounted)).toBe(true);
});

for (const entry of [
  { path: '/library', heading: '.library-page-heading', sections: ['.offline-install', '.community-import'], modules: ['OfflineInstall', 'CommunityImport'] },
  { path: '/progress', heading: '#today-records h1', sections: ['.history-entry-link'], modules: ['SessionHistory'] },
]) test(`ready sections share the first content frame on refreshing ${entry.path}`, async ({ page }) => {
  if (entry.path === '/progress') await openSnapshot(page, 'a1-reading', true);
  await page.goto(entry.path);
  await expect(page.locator(entry.sections[0]).first()).toBeVisible();
  const requested = new Set<string>();
  page.on('request', request => requested.add(new URL(request.url()).pathname));
  await page.addInitScript(({ heading, sections }) => {
    function sample() {
      if (document.querySelector(heading)?.getClientRects().length) {
        Object.assign(window, { firstContentSections: sections.map(selector => !!document.querySelector(selector)?.getClientRects().length) });
      } else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, entry);
  await page.route(/\/src\/data\/progress\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst mergeBeforeEntry = mergeLearningRecords; mergeLearningRecords = async (...args) => { await new Promise(resolve => window.finishEntryRead = resolve); return mergeBeforeEntry(...args); };` });
  });
  await page.reload({ waitUntil: 'commit' });
  const paths = entry.modules.map(module => `/src/app/${module}.tsx`);
  await expect.poll(() => paths.every(path => requested.has(path))).toBe(true);
  await page.waitForFunction(() => typeof Reflect.get(window, 'finishEntryRead') === 'function');
  await page.evaluate(async paths => {
    await Promise.all(paths.map(path => import(path)));
    Reflect.get(window, 'finishEntryRead')();
  }, paths);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'firstContentSections'))).toEqual(entry.sections.map(() => true));
});

for (const chunk of ['OfflineInstall', 'CommunityImport']) test(`refreshing Library keeps references and its other section usable while ${chunk} loads`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  const dictionary = page.locator('main a[href="/library/dictionary"]');
  const downloadSearch = page.locator('.offline-search textarea');
  const importFile = page.locator('.community-import input[type=file]');
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto('http://127.0.0.1:8787/library');
    await expect(downloadSearch).toBeEnabled();
    await expect(importFile).toBeEnabled();
    const url = `**/assets/${chunk}-*.js`;
    await page.route(url, async route => { await gate; await route.continue(); });
    await Promise.all([page.waitForRequest(url), page.reload({ waitUntil: 'commit' })]);
    await expect(dictionary).toBeVisible();
    await expect(chunk === 'OfflineInstall' ? importFile : downloadSearch).toBeEnabled();
    await dictionary.focus();
    release();
    await expect(downloadSearch).toBeEnabled();
    await expect(importFile).toBeEnabled();
    await expect(dictionary).toBeFocused();
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('Library keeps reference links and imports available when offline downloads fail to load', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    const downloadChunk = '**/assets/OfflineInstall-*.js';
    await page.route(downloadChunk, route => route.abort('failed'));
    await page.goto('http://127.0.0.1:8787/library');
    const error = page.locator('.library-page').getByRole('alert');
    await expect(error).toBeVisible();
    await expect(page.locator('.library-reference-tile').first()).toBeVisible();
    await expect(page.locator('.community-import label')).toBeVisible();
    await page.unroute(downloadChunk);
    await error.getByRole('button').click();
    await expect(page.locator('.offline-search textarea')).toBeEnabled();
    await expect(error).toHaveCount(0);
    await expect(page).toHaveURL(/\/library$/);
  } finally { await context.close(); }
});

test('Library navigation keeps the current page until its lazy modules are ready', async ({ page }) => {
  await page.setViewportSize({ width: 460, height: 772 });
  await page.goto('/today');
  const practice = page.locator('.practice-card').first();
  await expect(practice).toBeVisible();
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await page.evaluate(() => scrollTo(0, 240));
  const initialScroll = await page.evaluate(() => scrollY);
  expect(initialScroll).toBeGreaterThan(0);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/src/app/OfflineInstall.tsx*', async route => { await pending; await route.continue(); });
  const loading = page.waitForRequest('**/src/app/OfflineInstall.tsx*');
  let catalogues = 0;
  page.on('request', request => { if (new URL(request.url()).pathname === '/resources/catalogue.json') catalogues++; });
  await page.locator('nav a[href="/library"]:visible').first().click();
  await loading;
  await expect.poll(() => catalogues).toBe(1);
  await expect(practice).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(initialScroll);
  await expect(page.locator('main > p[role=status]')).toHaveCount(0);
  const notice = page.getByRole('status').filter({ hasText: languagePacks['zh-Hans'].app.loadingPage });
  await expect(notice).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(initialScroll);
  release();
  await expect(page.locator('.offline-search textarea')).toBeEnabled();
  expect(catalogues).toBe(1);
  await expect(page.locator('.library-page-heading')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(practice).toHaveCount(0);
  await expect(notice).toHaveCount(0);
});

for (const destination of ['back', 'settings']) test(`a pending Library navigation can be replaced by ${destination}`, async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.practice-card').first()).toBeVisible();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/src/app/OfflineInstall.tsx*', async route => { await pending; await route.continue(); });
  const loading = page.waitForRequest('**/src/app/OfflineInstall.tsx*');
  await page.locator('nav a[href="/library"]:visible').first().click();
  await loading;
  const notice = page.locator('.network-status[data-state=loading]');
  await expect(notice).toBeVisible();
  if (destination === 'back') await page.goBack();
  else await page.locator('nav a[href="/settings"]:visible').first().click();
  const expected = destination === 'back' ? '/today' : '/settings';
  await expect(page).toHaveURL(new RegExp(`${expected}$`));
  await expect(notice).toHaveCount(0);
  release();
  await page.evaluate("import('/src/app/OfflineInstall.tsx')");
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.locator(destination === 'back' ? '.practice-card' : '.settings-language').first()).toBeVisible();
  await expect(page.locator('.library-page-heading')).toHaveCount(0);
});

test('Today loads learning, reference, history and account views only when opened', async ({ page }) => {
  const modules = new Set<string>();
  page.on('request', request => modules.add(new URL(request.url()).pathname));
  await page.goto('/today');
  await expect(page.locator('.practice-card').first()).toBeVisible();
  for (const name of ['Learning', 'Dictionary', 'GrammarLookup', 'SavedWords', 'ProfileBackup', 'GithubIdentity', 'ProgressRecords', 'CompletionTiming', 'SessionHistory', 'SyncConflicts', 'OfflineInstall', 'CommunityImport', 'LookupHistory', 'UnsavedDemo']) {
    expect(modules.has(`/src/app/${name}.tsx`), name).toBe(false);
  }
  expect(modules.has('/src/data/backup.ts')).toBe(false);
  await page.getByRole('link', { name: '资料库', exact: true }).first().click();
  await expect(page.locator('.offline-install')).toBeVisible();
  expect(modules.has('/src/app/OfflineInstall.tsx')).toBe(true);
  await page.locator('a[href="/library/dictionary"]').first().click();
  await expect(page.locator('.dictionary textarea').first()).toBeVisible();
  expect(modules.has('/src/app/Dictionary.tsx')).toBe(true);
  expect(modules.has('/src/app/Learning.tsx')).toBe(false);
});

test('a failed learning download offers retry without losing the saved session', async ({ page }) => {
  await page.route('**/src/app/Learning.tsx*', route => route.abort('failed'));
  await page.goto('/today');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click();
  await confirmTask(page);
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.readError);
  const path = new URL(page.url()).pathname;
  expect(path).toMatch(/^\/learn\//);
  await page.unroute('**/src/app/Learning.tsx*');
  await page.getByRole('alert').getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.getByRole('radio').first()).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(path);
  const records = await page.evaluate("import('/src/data/db.ts').then(async module => ({ sessions: await module.sessions.count(), answers: await module.attempts.count() }))");
  expect(records).toEqual({ sessions: 1, answers: 0 });
});

test('a failed optional account module leaves local settings and backup usable', async ({ page }) => {
  let blocked = 0;
  await page.route('**/src/app/GithubIdentity.tsx*', route => { blocked++; return route.abort('failed'); });
  await page.goto('/settings');
  await expect(page.getByRole('alert')).toContainText(languagePacks['zh-Hans'].app.readError);
  expect(blocked).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: '下载备份', exact: true })).toBeVisible();
  await expect(page.locator('.settings-language .setting-trigger')).toBeEnabled();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载备份', exact: true }).click(); await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^lingfern-\d{4}-\d{2}-\d{2}\.zip$/);
});

test('reference pages do not load the daily quotation index until Today is opened', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (/daily-quote-(?:pages|ids|index)/.test(request.url())) requests.push(request.url()); });
  for (const path of ['/settings', '/library', '/library/dictionary', '/library/grammar', '/settings/about']) {
    await page.goto(path); await expect(page.locator('main h1').first()).toBeVisible();
  }
  expect(requests).toHaveLength(0);
  await page.goto('/today'); await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('daily-quote-pages');
  await page.reload(); await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  expect(requests.filter(url => url.includes('daily-quote-ids'))).toHaveLength(1);
});

test('a quote chunk failure leaves Today usable and reload retries without resetting records', async ({ page }) => {
  await page.route(/\/content\/daily-quote-chunks\/\d+\.json/, route => route.abort('failed'));
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await expect(page.locator('.daily-quote')).toContainText(languagePacks['zh-Hans'].dailyQuote.loadError);
  await expect(page.locator('.practice-card').first()).toBeVisible();
  await page.unroute(/\/content\/daily-quote-chunks\/\d+\.json/);
  await page.locator('.daily-quote').getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  const id = await page.locator('.daily-quote').getAttribute('data-quote-id');
  await page.reload();
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await expect(page.locator('.daily-quote')).not.toHaveAttribute('data-quote-id', id!);
});

for (const initial of ['browser', 'zh-Hans']) test(`a failed teaching download preserves ${initial} and allows retry after reload`, async ({ page }) => {
  await page.goto('/settings');
  const trigger = page.locator('.settings-language .setting-trigger');
  if (initial !== 'browser') await selectPicker(page, (await trigger.getAttribute('aria-label'))!, initial);
  await expect(trigger).toHaveAttribute('data-value', initial);
  const label = (await trigger.getAttribute('aria-label'))!;
  await page.route(/\/src\/locales\/ar\/teaching\.json/, route => route.abort('failed'));
  await trigger.click();
  await page.locator(`[id="${await trigger.getAttribute('aria-controls')}"]`).locator('[data-value="ar"]').click();
  await expect(page.locator('.error')).toBeVisible();
  await expect(trigger).toHaveAttribute('data-value', initial);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.unroute(/\/src\/locales\/ar\/teaching\.json/);
  await page.reload();
  await expect(trigger).toHaveAttribute('data-value', initial);
  await selectPicker(page, label, 'ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

test('First Run releases its busy state after a teaching download failure', async ({ page }) => {
  await page.goto('/start');
  await page.route(/\/src\/locales\/ja\/teaching\.json/, route => route.abort('failed'));
  const trigger = page.locator('.first-run .setting-trigger');
  await trigger.click();
  await page.getByRole('listbox').locator('[data-value="ja"]').click();
  await expect(page.locator('.first-run .error')).toBeVisible();
  await expect(trigger).toBeEnabled();
  await expect(trigger).toHaveAttribute('data-value', 'browser');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page.getByRole('button', { name: '保存并继续', exact: true })).toBeEnabled();
});


test('reloading changes the quotation while keeping English LTR and the source keyboard accessible in Arabic', async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, 'ar');
  await page.goto('/today');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.daily-quote blockquote')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  const previous = await page.locator('.daily-quote').getAttribute('data-quote-id');
  await page.reload();
  const quote = page.locator('.daily-quote[data-quote-id]');
  await expect(quote.locator('blockquote')).toHaveCSS('direction', 'ltr');
  await expect(quote).not.toHaveAttribute('data-quote-id', previous!);
  const source = quote.locator('.daily-quote-attribution a');
  await source.focus();
  await expect(source).toBeFocused();
});


for (const laterFails of [true, false]) test(`a completed language save stays in sync when a later choice ${laterFails ? 'fails' : 'succeeds'}`, async ({ page }) => {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const writeLanguage = saveLanguage;
      saveLanguage = async (profile, value) => {
        await writeLanguage(profile, value);
        if (value === 'fr') await new Promise(resolve => window.finishFrench = resolve);
      };` });
  });
  if (laterFails) await page.route(/\/src\/locales\/ja\/teaching\.json/, route => route.abort('failed'));
  await page.goto('/settings');
  const trigger = page.locator('.settings-language .setting-trigger');
  const choose = async (value: string) => {
    await trigger.click();
    await page.getByRole('listbox').locator(`[data-value="${value}"]`).click();
  };
  await choose('fr');
  await page.waitForFunction(() => typeof Reflect.get(window, 'finishFrench') === 'function');
  await choose('ja');
  if (laterFails) await expect(page.locator('.settings-language [role=alert]')).toBeVisible();
  else await expect(trigger).toHaveAttribute('data-value', 'ja');
  await page.evaluate(() => Reflect.get(window, 'finishFrench')());
  const expected = laterFails ? 'fr' : 'ja';
  await expect(trigger).toHaveAttribute('data-value', expected);
  await expect(page.locator('html')).toHaveAttribute('lang', expected);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lingfern-interface-v1')!)))
    .toMatchObject({ locale: expected, followBrowser: false });
  await page.reload();
  await expect(trigger).toHaveAttribute('data-value', expected);
});

test('a slower earlier teaching request cannot overwrite the latest saved language', async ({ page }) => {
  let release!: () => void, started!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { started = resolve; });
  await page.route(/\/src\/locales\/ar\/teaching\.json/, async route => { started(); await held; await route.continue(); });
  await page.goto('/settings');
  const trigger = page.locator('.settings-language .setting-trigger');
  await trigger.click();
  await page.getByRole('listbox').locator('[data-value=ar]').click();
  await requested;
  await selectPicker(page, (await trigger.getAttribute('aria-label'))!, 'fr');
  const response = page.waitForResponse(/\/src\/locales\/ar\/teaching\.json/);
  release(); await (await response).finished();
  // Await module evaluation and queued settings writes before reading.
  await page.evaluate("import('/src/locales/teaching.ts').then(module => module.loadInstructionLocale('ar'))");
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('lingfern'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try { return await new Promise<string>((resolve, reject) => { const request = db.transaction('settings').objectStore('settings').get('profile:local-guest:locale'); request.onsuccess = () => resolve(request.result?.value); request.onerror = () => reject(request.error); }); }
    finally { db.close(); }
  });
  expect(stored).toBe('fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.reload();
  await expect(trigger).toHaveAttribute('data-value', 'fr');
});


test('First Run restores picker focus after a delayed teaching package finishes', async ({ page }) => {
  let release!: () => void, started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { started = resolve; });
  await page.route(/\/src\/locales\/ar\/teaching\.json/, async route => { started(); await gate; await route.continue(); });
  await page.goto('/start');
  const trigger = page.locator('.first-run .setting-trigger');
  await trigger.click(); await page.getByRole('listbox').locator('[data-value=ar]').click();
  await requested; await expect(trigger).toBeDisabled(); release();
  await expect(trigger).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(trigger).toBeFocused();
});

test('returning from learning waits for refreshed history before enabling Today', async ({ page }) => {
  const { lesson } = await openSnapshot(page, 'a1-reading'); await completeWorkspace(page, lesson);
  await page.evaluate("import('/src/data/db.ts').then(module => module.saveSetting('local-guest', 'locale', 'ar'))");
  let release!: () => void, started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { started = resolve; });
  await page.route(/\/src\/locales\/ar\/teaching\.json/, async route => { started(); await gate; await route.continue(); });
  await page.getByRole('link', { name: '返回今日' }).click();
  await requested;
  await expect(page.locator('.primary-task')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText(languagePacks['zh-Hans'].app.loading);
  release();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: languagePacks.ar.practiceCard.start, exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Match the plans', exact: true })).toBeVisible();
  const count = await page.evaluate("import('/src/data/db.ts').then(module => module.attempts.count())");
  expect(count).toBe(4);
});
