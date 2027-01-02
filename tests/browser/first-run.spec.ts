import { expect, test, type Page } from '@playwright/test';
import { selectPicker } from './picker';
import { languagePacks } from '../../src/locales';

test('navigation changes in another tab survive a later language change', async ({ page, context }) => {
  await page.goto('/settings');
  const other = await context.newPage();
  await other.goto('/settings');
  const root = other.locator('html');
  await expect(other.locator('.settings-language .setting-trigger')).toBeEnabled();
  await selectPicker(page, '桌面端导航', 'icon');
  await expect(root).toHaveAttribute('data-desktop-nav', 'icon');
  await selectPicker(page, '移动端导航', 'text');
  await expect(root).toHaveAttribute('data-mobile-nav', 'text');
  await selectPicker(page, '语言', 'fr');
  await expect(root).toHaveAttribute('lang', 'fr');
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('lingfern-interface-v1')!)))
    .toMatchObject({ locale: 'fr', desktop: 'icon', mobile: 'text', followBrowser: false });
});

test('a setup language stays private until saved, including after a failed write', async ({ page, context }) => {
  await page.goto('/settings');
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('.settings-language .setting-trigger')).toBeEnabled();
  const cached = () => other.evaluate(() => JSON.parse(localStorage.getItem('lingfern-interface-v1')!));
  const saved = await cached();
  await page.locator('.settings-start-link').click();
  await selectPicker(page, '界面语言', 'fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  expect(await cached()).toEqual(saved);
  await page.goBack();
  await expect(page.locator('.settings-language .setting-trigger')).toHaveAttribute('data-value', 'browser');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.locator('.settings-start-link').click();
  await selectPicker(page, '界面语言', 'en');
  await page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const original = profiles.update.bind(profiles);
    profiles.update = async () => {
      profiles.update = original;
      throw new Error('Synthetic preference failure');
    };
  });
  const next = page.locator('.first-run > .primary');
  await next.click();
  await expect(page.locator('.first-run [role=alert]')).toBeVisible();
  expect(await cached()).toEqual(saved);
  await expect(other.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await next.click();
  await expect(page.locator('.first-run h1')).toHaveText(languagePacks.en.firstRun_firstRunCopy.headings[1]);
  await expect(other.locator('html')).toHaveAttribute('lang', 'en');
  expect(await cached()).toMatchObject({ locale: 'en', followBrowser: false });
});

test('a blocked storage upgrade explains the wait and resumes when the older tab closes', async ({ page, context }) => {
  const older = await context.newPage();
  await older.route('**/qa-storage-holder', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await older.goto('/qa-storage-holder');
  await older.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('lingfern', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      Reflect.set(window, 'heldConnection', request.result);
      localStorage.setItem('lingfern-interface-v1', JSON.stringify({ locale: 'ar', followBrowser: false }));
      resolve();
    };
  }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/settings/growth');
  const notice = page.locator('.storage-wait');
  await expect(notice).toBeVisible();
  await expect(notice).toHaveRole('status');
  await expect(notice).toHaveText(languagePacks.ar.app.storageBlocked);
  await expect(notice).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('[data-tab=create]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await older.close();
  await expect(page.locator('[data-tab=create]')).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test.describe('starting choices with long labels', () => {
  test.use({ locale: 'de-DE', viewport: { width: 320, height: 640 } });
  test('enlarged German choices fit the page and show each question once', async ({ page }) => {
    await page.goto('/start');
    const t = languagePacks.de.firstRun_firstRunCopy;
    await expect(page.getByRole('heading', { name: t.headings[0], exact: true })).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    for (const heading of t.headings.slice(0, 3)) {
      const group = page.getByRole('group', { name: heading, exact: true });
      await expect(group).toBeVisible();
      expect((await page.locator('.first-run').innerText()).split('\n').filter(line => line === heading)).toHaveLength(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await page.getByRole('button', { name: t.next, exact: true }).click();
    }
  });
});

test('reloading a long setup step preserves its reading position and heading focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/start');
  const next = page.locator('.first-run > .primary');
  for (let step = 0; step < 3; step++) {
    await expect(page.locator('.first-run h1')).toHaveText(languagePacks['zh-Hans'].firstRun_firstRunCopy.headings[step]);
    await next.press('Enter');
  }
  const heading = page.locator('.first-run h1');
  await expect(heading).toBeFocused();
  await page.evaluate(() => scrollTo(0, 480));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(480);
  await page.reload();
  await expect(heading).toHaveText(languagePacks['zh-Hans'].firstRun_firstRunCopy.headings[3]);
  await expect(heading).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(480);
});

test('finishing setup by keyboard starts Today at the top, with focus in the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 620 });
  await page.goto('/start');
  const next = page.locator('.first-run > .primary');
  for (let step = 0; step < 4; step++) {
    await expect(page.locator('.first-run h1')).toHaveText(languagePacks['zh-Hans'].firstRun_firstRunCopy.headings[step]);
    await next.press('Enter');
  }
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('main')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Tab');
  const subject = page.locator('.today-growth .growth-touch');
  await expect(subject).toBeFocused();
  await subject.press('Enter');
  await expect(subject.locator('svg')).toHaveAttribute('data-action', 'tap');
  // The quotation is asynchronous and can include an expansion button,
  // a source link, a related event and a licence link.
  await expect(page.locator('.daily-quote-attribution a')).toBeVisible();
  for (const control of await page.locator('.daily-quote :is(button,a):visible').all()) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('.practice-section-heading .records-link')).toBeFocused();
});

test('first site visit opens starting choices once, then Settings owns the edit entry', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/introduction$/);
  await expect(page.locator('.welcome')).toBeVisible();
  await page.locator('.welcome-start').click();
  await expect(page.getByRole('heading', { name: '界面语言', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '跳过这一步' }).click();
  await expect(page.getByRole('heading', { name: '你想用英语做什么？' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '你想用英语做什么？' })).toBeVisible();
  for (let index = 0; index < 3; index++) await page.getByRole('button', { name: '跳过这一步' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('link', { name: /调整起点与兴趣/ })).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByRole('link', { name: '设置', exact: true }).first().click();
  const edit = page.getByRole('link', { name: /调整起点与兴趣/ });
  const dictionary = page.getByRole('button', { name: '默认在线词典' });
  expect((await edit.boundingBox())!.y).toBeGreaterThan((await dictionary.boundingBox())!.y);
  expect((await edit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await edit.click();
  await expect(page).toHaveURL(/\/start$/);
});

test('an older setup tab preserves saved choices until the user changes or skips them', async ({ page, context }) => {
  const t = languagePacks['zh-Hans'].firstRun_firstRunCopy;
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto('/start');
    await expect(tab.locator('.first-run .setting-trigger')).toBeVisible();
  }
  const next = (tab: Page) => tab.locator('.first-run > .primary').click();
  await next(page);
  await page.getByRole('radio', { name: t.purposes[3], exact: true }).check();
  await next(page);
  await page.getByRole('checkbox', { name: '科学', exact: true }).check();
  await next(page);
  await page.getByRole('group', { name: t.reading, exact: true }).getByRole('radio', { name: /^B1/ }).check();
  await next(page);
  await expect(page).toHaveURL(/\/today$/);

  await next(other);
  await expect(other.getByRole('radio', { name: t.purposes[3], exact: true })).toBeChecked();
  await other.getByRole('radio', { name: t.purposes[1], exact: true }).check();
  await next(other);
  await expect(other.getByRole('checkbox', { name: '科学', exact: true })).toBeChecked();
  await other.getByRole('button', { name: t.skip, exact: true }).click();
  await expect(other.getByRole('group', { name: t.reading, exact: true }).getByRole('radio', { name: /^B1/ })).toBeChecked();
  const saved = await other.evaluate(async () => (await (await import('/src/data/db.ts' as string)).projectPreferences('local-guest')).preferences);
  expect(saved).toEqual({ purpose: 'study', interests: [], reading: 'B1', step: 3, completed: true });
});

test('editing completed starting choices resumes on reload and keeps Today as the home page', async ({ page }) => {
  const t = languagePacks['zh-Hans'].firstRun_firstRunCopy;
  await page.goto('/start');
  for (let step = 0; step < 4; step++) await page.getByRole('button', { name: t.skip, exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('.reading-task .practice-card-action')).toBeEnabled();
  await page.goto('/settings');
  const edit = page.getByRole('link', { name: t.edit, exact: true });
  const next = page.getByRole('button', { name: t.next, exact: true });
  await edit.click();
  await next.click();
  await page.getByRole('radio', { name: t.purposes[3], exact: true }).check();
  await next.click();
  await expect(page.getByRole('heading', { name: t.headings[2], exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: t.headings[2], exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('.profile-backup')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('.reading-task .practice-card-action')).toBeEnabled();
  await page.goto('/settings');
  await edit.click();
  await expect(page.getByRole('heading', { name: t.headings[0], exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByRole('radio', { name: t.purposes[3], exact: true })).toBeChecked();
  await page.evaluate(async () => {
    const { profiles, settings } = await import('/src/data/db.ts' as string);
    await profiles.add({ id: 'other', name: 'Other', createdAt: new Date().toISOString(), preferences: { interests: [], step: 3, completed: true } });
    await settings.put({ key: 'activeProfile', value: 'other' });
  });
  await expect(page.getByRole('heading', { name: t.headings[0], exact: true })).toBeVisible();
});

async function delayLanguage(page: Page, setup: boolean) {
  const teaching = /\/src\/locales\/ja\/teaching\.json/;
  const held = Promise.withResolvers<void>();
  await page.route(teaching, async route => { await held.promise; await route.continue(); });
  await page.goto('/settings');
  if (setup) await page.locator('.settings-start-link').click();
  const picker = page.locator(setup ? '.first-run .setting-trigger' : '.settings-language .setting-trigger');
  const request = page.waitForRequest(teaching);
  await picker.click();
  await page.getByRole('listbox').locator('[data-value=ja]').click();
  await request;
  return { teaching, held, picker };
}

for (const view of ['setup', 'settings']) test(`a navigation change in another tab keeps the pending ${view} language`, async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('.settings-language .setting-trigger')).toBeEnabled();
  const { held, picker } = await delayLanguage(page, view === 'setup');
  try {
    await selectPicker(other, '桌面端导航', 'icon');
    await expect(page.locator('html')).toHaveAttribute('data-desktop-nav', 'icon');
  } finally { held.resolve(); }
  await expect(picker).toHaveAttribute('data-value', 'ja');
  if (view === 'setup') {
    await expect(other.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await page.locator('.first-run .primary').click();
  }
  await expect(other.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(other.locator('html')).toHaveAttribute('data-desktop-nav', 'icon');
});

for (const destination of ['another profile', 'Settings'] as const) test(`a delayed First Run language cannot overwrite ${destination}`, async ({ page, context }) => {
  const { teaching, held, picker } = await delayLanguage(page, true);
  await expect(picker).toBeDisabled();

  const profile = destination === 'another profile' ? 'second' : 'local-guest';
  const locale = destination === 'another profile' ? 'en' : 'fr';
  if (destination === 'another profile') {
    await page.evaluate(async () => {
      const { profiles, saveSetting } = await import('/src/data/db.ts' as string);
      await profiles.add({ id: 'second', name: 'Second', createdAt: new Date().toISOString() });
      await saveSetting('second', 'locale', 'en');
    });
    const other = await context.newPage();
    await other.goto('/settings');
    await selectPicker(other, '当前档案', profile);
    await expect(picker).toHaveAttribute('data-value', locale);
    await other.close();
  } else {
    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
    await selectPicker(page, '语言', locale);
  }
  const response = page.waitForResponse(teaching);
  held.resolve();
  await (await response).finished();
  await page.evaluate(async () => {
    await (await import('/src/locales/teaching.ts' as string)).loadInstructionLocale('ja');
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  if (destination === 'another profile') {
    await page.locator('.first-run .primary').click();
    await expect(page.locator('.first-run h1')).toHaveText(languagePacks.en.firstRun_firstRunCopy.headings[1]);
  }
  expect(await page.evaluate(async profileId => (await (await import('/src/data/db.ts' as string)).settings.get(`profile:${profileId}:locale`))?.value, profile)).toBe(locale);
});

test('first run saves optional choices, resumes and changes separate task recommendations without growth', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/start');
  await expect(page.getByRole('heading', { name: '界面语言', exact: true })).toBeFocused();
  await expect(page.locator('.mobile-nav')).toHaveCount(0);
  const back = page.getByRole('button', { name: '上一步', exact: true });
  await expect(back).toHaveText('←'); await expect(back).toBeDisabled();
  expect((await back.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await page.getByRole('button', { name: '保存并继续', exact: true }).click();
  await page.getByRole('radio', { name: '旅行', exact: true }).check();
  await page.getByRole('button', { name: '保存并继续', exact: true }).click();
  await page.getByRole('checkbox', { name: '科学', exact: true }).check();
  await page.getByRole('button', { name: '保存并继续', exact: true }).click();
  await expect(page.getByRole('heading', { name: '你选择的阅读与听力起点' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '你选择的阅读与听力起点' })).toBeVisible();
  await page.getByRole('group', { name: '阅读', exact: true }).getByRole('radio', { name: /^C2/ }).check();
  await page.getByRole('group', { name: '听力', exact: true }).getByRole('radio', { name: /^A1/ }).check();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args) {
      if (this.name === 'profiles') { IDBObjectStore.prototype.put = put; throw new DOMException('Synthetic quota failure', 'QuotaExceededError'); }
      return put.apply(this, args);
    };
  });
  await page.getByRole('button', { name: '保存并前往今日', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('未能保存');
  await expect(page.getByRole('heading', { name: '你选择的阅读与听力起点' })).toBeVisible();
  await expect(page).toHaveURL(/\/start$/);
  await back.focus(); await back.press('Enter');
  await expect(page.getByRole('checkbox', { name: '科学', exact: true })).toBeChecked();
  await page.getByRole('button', { name: '保存并继续', exact: true }).click();
  await expect(page.getByRole('group', { name: '阅读', exact: true }).getByRole('radio', { name: /^C2/ })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'output/playwright/first-run-320-light-zh-Hans-step4.png' });
  await page.getByRole('button', { name: '保存并前往今日' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '保留分歧与责任', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '关闭' }).click();
  const preferences = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).profiles.get('local-guest')).preferences);
  expect(preferences).toMatchObject({ reading: 'C2', listening: 'A1', interests: ['science'], purpose: 'travel', completed: true });
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
});

test('skipped choices stay unspecified and the fourth English step finishes on Today', async ({ page }) => {
  await page.goto('/start');
  await selectPicker(page, '界面语言', 'en');
  for (let index = 0; index < 4; index++) await page.getByRole('button', { name: 'Skip this step' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  const preferences = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).profiles.get('local-guest')).preferences);
  expect(preferences.reading).toBeUndefined(); expect(preferences.listening).toBeUndefined(); expect(preferences.purpose).toBeUndefined();
  expect(preferences).toMatchObject({ interests: [], step: 3, completed: true });
});

test('a completed starting-choice save does not navigate back after the learner leaves', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('link', { name: /调整起点与兴趣/ }).click();
  for (let index = 0; index < 3; index++) await page.locator('.first-run > .primary').click();
  await expect(page.locator('.first-run-top > span')).toHaveText('第 4 步，共 4 步');
  await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string), transaction = data.db.transaction.bind(data.db);
    data.db.transaction = (...args: unknown[]) => {
      if (!args.includes(data.syncClocks) || !args.includes(data.profiles)) return transaction(...args);
      data.db.transaction = transaction;
      // Delay notification only; the authorized isolated-profile write still commits.
      return transaction(...args).then((result: unknown) => new Promise(resolve => {
        Reflect.set(window, 'releasePreferenceSave', () => resolve(result));
      }));
    };
  });
  await page.locator('.first-run > .primary').click();
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releasePreferenceSave'))).toBe('function');
  await page.goBack(); await expect(page).toHaveURL(/\/settings$/); await expect(page.locator('.first-run')).toHaveCount(0);
  await page.evaluate(() => Reflect.get(window, 'releasePreferenceSave')());
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL(/\/settings$/);
  expect(await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).profiles.get('local-guest')).preferences.completed)).toBe(true);
});

for (const skip of [false, true]) test(`legacy trial-step drafts retain their choices before ${skip ? 'skipping' : 'saving'} the final step`, async ({ page }) => {
  await page.goto('/start');
  await expect(page.getByRole('heading', { name: '界面语言', exact: true })).toBeVisible();
  const original = await page.evaluate(async () => {
    const { savePreferences, syncEvents } = await import('/src/data/db.ts' as string);
    await savePreferences('local-guest', { purpose: 'work', interests: ['science'], reading: 'B2', listening: 'A2', step: 4, completed: false }, 'zh-Hans');
    return syncEvents.where('profileId').equals('local-guest').toArray();
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: '你选择的阅读与听力起点', exact: true })).toBeVisible();
  await expect(page.locator('.first-run-top > span')).toHaveText('第 4 步，共 4 步');
  await expect(page.getByRole('group', { name: '阅读', exact: true }).getByRole('radio', { name: /^B2/ })).toBeChecked();
  await expect(page.getByRole('group', { name: '听力', exact: true }).getByRole('radio', { name: /^A2/ })).toBeChecked();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).syncEvents.where('profileId').equals('local-guest').toArray())).toEqual(original);
  await page.getByRole('button', { name: skip ? '跳过这一步' : '保存并前往今日', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  const saved = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).profiles.get('local-guest')).preferences);
  expect(saved).toEqual({ purpose: 'work', interests: ['science'], ...(!skip && { reading: 'B2', listening: 'A2' }), step: 3, completed: true });
});

test('first run supports Traditional Chinese, dark mode, six widths and enlarged text', async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, '语言', 'zh-Hant');
  await selectPicker(page, '外觀', 'dark');
  await page.goto('/start');
  for (let index = 0; index < 3; index++) {
    await page.getByRole('button', { name: '跳過這一步' }).click();
    await expect(page.locator('.first-run-top > span')).toHaveText(`第 ${index + 2} 步，共 4 步`);
  }
  for (const width of [1440, 1200, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('.first-run-choices label').evaluateAll(labels => labels.every(label => label.getBoundingClientRect().height >= 44))).toBe(true);
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: '儲存並前往今日', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: '儲存並前往今日', exact: true })).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.getByRole('heading', { name: '你選擇的閱讀與聽力起點' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'output/playwright/first-run-320-dark-zh-Hant-step4.png' });
});

test('storage failure offers an explicitly unsaved example without creating a profile or response', async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ['add', 'put'] as const) {
      const write = IDBObjectStore.prototype[method];
      IDBObjectStore.prototype[method] = function(...args) {
        if (this.name === 'profiles') throw new DOMException('Synthetic storage failure', 'QuotaExceededError');
        return write.apply(this, args);
      };
    }
  });
  await page.goto('/start');
  await page.getByRole('button', { name: '试用不保存的阅读示例', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('回答不会保存');
  await page.getByRole('radio', { name: 'At the library.', exact: true }).check();
  await page.getByRole('button', { name: '查看反馈' }).click();
  await expect(page.getByRole('heading', { name: '回答正确', exact: true })).toBeVisible();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).profiles.count())).toBe(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: '回答正确', exact: true })).toHaveCount(0);
});


for (const [locale, width, theme] of [['zh-Hans', 1440, 'light'], ['zh-Hant', 375, 'dark'], ['en', 320, 'light']] as const) test(`editing and clearing optional starting choices survives reload (${locale})`, async ({ page }) => {
  const t = languagePacks[locale].firstRun_firstRunCopy;
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/settings');
  await selectPicker(page, '语言', locale);
  await selectPicker(page, languagePacks[locale].app.theme, theme);
  await page.getByRole('link', { name: t.edit, exact: true }).click();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  await page.getByRole('radio', { name: t.purposes[3], exact: true }).check();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  await page.locator('.first-run-choices input[type=checkbox]').first().check();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  await page.getByRole('group', { name: t.reading, exact: true }).getByRole('radio', { name: /^B2/ }).check();
  await page.getByRole('group', { name: t.listening, exact: true }).getByRole('radio', { name: /^A2/ }).check();
  await page.getByRole('button', { name: t.today, exact: true }).click();
  await expect(page.getByRole('heading', { name: languagePacks[locale].app.today, exact: true })).toBeVisible();
  await page.getByRole('link', { name: languagePacks[locale].app.settings, exact: true }).first().click();
  await page.getByRole('link', { name: t.edit, exact: true }).click();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  await page.getByRole('radio', { name: t.unsure, exact: true }).check();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  await page.locator('.first-run-choices input[type=checkbox]').first().uncheck();
  await page.getByRole('button', { name: t.next, exact: true }).click();
  for (const skill of ['reading', 'listening'] as const) await page.getByRole('group', { name: t[skill], exact: true }).getByRole('radio', { name: t.unsure, exact: true }).check();
  await page.getByRole('button', { name: t.today, exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: languagePacks[locale].app.today, exact: true })).toBeVisible();
  await expect(page.locator('main > .error')).toHaveCount(0);
  const saved = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).profiles.get('local-guest')).preferences);
  expect(saved).toEqual({ interests: [], step: 3, completed: true });
  // Recover affected IndexedDB rows without rewriting immutable events.
  const original = await page.evaluate(async () => {
    const { profiles, syncEvents } = await import('/src/data/db.ts' as string);
    const preferences = { interests: [], step: 4, completed: true, purpose: undefined, reading: undefined, listening: undefined };
    await profiles.update('local-guest', { preferences });
    const rows: import('../../src/data/sync').StoredEvent[] = await syncEvents.where('profileId').equals('local-guest').toArray();
    const { compareSyncEvents } = await import('/src/shared/sync.ts' as string);
    const event = rows.filter(row => row.type === 'preferences').sort((a, b) => compareSyncEvents(b, a))[0];
    await syncEvents.update(['local-guest', event.id], { payload: preferences });
    return await syncEvents.where('profileId').equals('local-guest').toArray();
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: languagePacks[locale].app.today, exact: true })).toBeVisible();
  await expect(page.locator('main > .error')).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).syncEvents.where('profileId').equals('local-guest').toArray())).toEqual(original);
  await page.screenshot({ path: `output/playwright/preferences-revisit-${width}-${theme}-${locale}.png` });
});
