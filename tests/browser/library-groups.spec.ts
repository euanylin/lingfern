import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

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
    const has = caches.has.bind(caches);
    let release!: () => void;
    const inventory = new Promise<void>(resolve => { release = resolve; });
    caches.has = async name => {
      if (name === 'lingfern-community-' + 'b'.repeat(64) && document.documentElement.lang === 'en') {
        (window as unknown as { releaseInventory: () => void }).releaseInventory = release;
        await inventory;
      }
      return has(name);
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
