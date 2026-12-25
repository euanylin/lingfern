import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';

test.use({ hasTouch: true });

test('a slow first material read stays cancellable and the drawer enters with its list', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  await page.route('**/corpus/voa.json', async route => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('/today');
  const trigger = page.locator('.reading-task [data-practice-skill=reading]');
  const drawer = page.locator('.practice-options-dialog');
  const cue = () => trigger.evaluate(button => {
    const style = getComputedStyle(button, '::after');
    return style.content !== 'none' && style.opacity === '1';
  });
  try {
    await trigger.press('Enter');
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
    expect(await cue()).toBe(false);
    expect(await trigger.evaluate(button => button.getAnimations({ subtree: true })
      .some(animation => animation.effect?.getTiming().iterations === Infinity))).toBe(false);
    await expect(trigger.locator('.setting-chevron')).toHaveText('›');
    await expect(drawer).toBeHidden();
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    await expect.poll(cue).toBe(true);
    expect(await trigger.evaluate(button => {
      const dots = getComputedStyle(button, '::after');
      return dots.backgroundColor !== getComputedStyle(button).backgroundColor && dots.boxShadow !== 'none';
    })).toBe(true);
    await trigger.press('Escape');
    await expect(trigger).not.toHaveAttribute('aria-busy');
    expect(await cue()).toBe(false);
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
    expect(await cue()).toBe(false);
  } finally { gate.resolve(); }
  await expect(drawer.locator('.offline-source-group-toggle').first()).toBeVisible();
  await expect(drawer.getByText(languagePacks['zh-Hans'].practiceOptions.loading)).toHaveCount(0);
  await expect(drawer.locator('header button')).toBeFocused();
  expect(await cue()).toBe(false);
});

for (const [width, locale, theme] of [[375, 'en', 'light'], [320, 'zh-Hans', 'dark'], [1440, 'ar', 'dark']] as const) test(`practice choices reuse controls and persist at ${width}/${locale}/${theme}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 812 });
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async ({ locale, theme }) => {
    const path = '/src/data/db.ts', data = await import(path);
    const id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.savePreferences(id, { reading: 'B2', listening: 'A1', interests: [], step: 4, completed: true }, locale);
    await data.saveSetting(id, 'theme', theme);
    await data.saveSetting(id, 'palette', 'original');
  }, { locale, theme });
  await page.goto('/today');
  if (width === 1440) await page.emulateMedia({ reducedMotion: 'reduce' });
  const t = languagePacks[locale].practiceOptions;
  const card = page.locator('.primary-task:not(.reading-task):not(.combined-training)').first();
  const button = card.getByRole('button', { name: t.listeningSettings, exact: true });
  if (width < 768) await button.tap(); else { await button.focus(); await page.keyboard.press('Enter'); }
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: new RegExp(t.listeningSettings) }) });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  const topic = dialog.locator('.practice-option-fields .setting-trigger').first();
  await expect(dialog.getByRole('button', { name: languagePacks[locale].taskDetail.close, exact: true })).toBeFocused();
  await topic.click();
  await dialog.locator('[role=option][data-value=science]').click();
  await dialog.locator('[role=option][data-value=daily-life]').click();
  await expect(dialog.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
  await expect(dialog.locator('[role=option][aria-selected=true]')).toHaveCount(2);
  for (const value of ['culture', 'technology', 'environment']) await dialog.locator(`[role=option][data-value=${value}]`).click();
  const fields = await dialog.locator('.practice-option-fields .setting-trigger').evaluateAll(elements => elements.map(element => {
    const { y, height } = element.getBoundingClientRect();
    return { y, height };
  }));
  expect(fields[0]).toEqual(fields[1]);
  for (const value of ['culture', 'technology', 'environment']) await dialog.locator(`[role=option][data-value=${value}]`).click();
  await topic.click();
  const kind = dialog.getByRole('button', { name: t.kind }).and(dialog.locator('.setting-trigger'));
  await kind.click();
  const menu = dialog.getByRole('listbox');
  expect(await menu.evaluate(element => { const menu = element.getBoundingClientRect(), panel = element.closest('.task-detail-body')!.getBoundingClientRect(); return menu.left >= panel.left && menu.right <= panel.right && menu.top >= panel.top && menu.bottom <= panel.bottom; })).toBe(true);
  await dialog.locator('[role=option][data-value=completion]').click();
  await expect(menu).toHaveAttribute('aria-multiselectable', 'true');
  await dialog.locator('[role=option][data-value=choice]').click();
  await expect(dialog.locator('[role=option][aria-selected=true]')).toHaveCount(2);
  await kind.click();
  expect(await kind.locator('bdi').evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(60);
  for (const word of ['cat', 'bed']) {
    await dialog.getByRole('textbox', { name: t.search }).fill(word);
    await expect(dialog.getByRole('textbox', { name: t.search })).toHaveValue(word);
    const checkbox = dialog.getByRole('checkbox', { name: word, exact: true });
    const panelId = await checkbox.evaluate(el => el.closest('.disclosure-panel')!.id);
    const group = dialog.locator(`button[aria-controls="${panelId}"]`);
    await group.press('Enter');
    await expect(group).toHaveAttribute('aria-expanded', 'false');
    await group.press('Enter');
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await checkbox.check();
  }
  await dialog.getByRole('textbox', { name: t.search }).fill('');
  expect(await dialog.evaluate(element => { const rect = element.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight && element.scrollWidth <= element.clientWidth; })).toBe(true);
  await expect(dialog.getByRole('button', { name: /^(Save|保存|儲存)$/ })).toHaveCount(0);
  expect(await dialog.locator('.practice-option-fields').evaluate(element => { const [first, second] = [...element.children].map(child => child.getBoundingClientRect()); return Math.abs(first.top - second.top) < 1 && Math.abs(first.left - second.left) > 100; })).toBe(true);
  const automatic = (await dialog.locator('.practice-material-search > button').boundingBox())!;
  const search = (await dialog.getByRole('textbox', { name: t.search }).boundingBox())!;
  expect(automatic.height).toBeGreaterThanOrEqual(44);
  expect(search.height).toBe(automatic.height);
  expect(search.y).toBe(automatic.y);
  if (width < 768) { const size = await dialog.boundingBox(); expect(size!.width).toBe(width); expect(size!.height).toBe(812); }
  await page.screenshot({ path: `output/playwright/practice-options-${width}-${locale}-${theme}.png` });
  await dialog.getByRole('button', { name: languagePacks[locale].taskDetail.close, exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(button).toHaveAccessibleName(t.listeningSettings);
  await expect(button.locator('span').first()).toHaveText(t.listeningSettings);
  await expect(button.locator('span').first()).toHaveCSS('color', theme === 'light' ? 'rgb(83, 111, 91)' : 'rgb(168, 187, 163)');
  await button.click();
  await expect(topic).toHaveAttribute('data-value', 'science,daily-life');
  await expect(dialog.getByRole('button', { name: languagePacks[locale].taskDetail.close, exact: true })).toBeFocused();
  await expect(dialog.getByRole('button', { name: t.kind }).and(dialog.locator('.setting-trigger'))).toHaveAttribute('data-value', 'completion,choice');
  await expect(dialog.getByRole('checkbox', { name: 'cat', exact: true })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'bed', exact: true })).toBeChecked();
  const chips = dialog.locator('.practice-selected-materials button');
  await chips.first().press('Enter');
  await expect(chips).toHaveCount(1);
  await expect(chips.first()).toBeFocused();
  await chips.first().press('Space');
  await expect(dialog.locator('.practice-material-search > button')).toBeFocused();
  await dialog.getByRole('button', { name: languagePacks[locale].taskDetail.close, exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [1440, 900, 375]) test(`settings keep full-card mouse hover blur after selections and typing at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/today');
  await page.mouse.move(-10, -10);
  const trigger = page.locator('[data-practice-skill=reading]').first();
  await trigger.focus(); await trigger.press('Enter');
  const dialog = page.locator('.practice-options-dialog');
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  const box = (await dialog.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + 80);
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  await dialog.locator('.setting-trigger').first().click();
  await dialog.getByRole('option').first().click();
  await dialog.locator('.setting-trigger').first().click();
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  await dialog.getByRole('textbox').fill('the');
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  await page.waitForTimeout(250);
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  await page.mouse.move(-10, -10);
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  await dialog.getByRole('textbox').fill('');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('pending settings close cannot hide a newer failed selection', async ({ page }) => {
  await page.goto('/today');
  const trigger = page.locator('.reading-task [data-practice-skill=reading]');
  await trigger.click();
  const dialog = page.locator('.practice-options-dialog'), topic = dialog.locator('.practice-option-fields .setting-trigger').first();
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string), transaction = data.db.transaction.bind(data.db);
    let writes = 0;
    data.db.transaction = (...args: unknown[]) => {
      if (!args.includes(data.syncClocks) || !args.includes(data.profiles)) return transaction(...args);
      if (++writes === 1) return transaction(...args).then((result: unknown) => new Promise(resolve => {
        Reflect.set(window, 'releasePracticeSave', () => resolve(result));
      }));
      data.db.transaction = transaction;
      return Promise.reject(new DOMException('Synthetic second selection failure', 'QuotaExceededError'));
    };
  });
  await topic.click(); await dialog.locator('[role=option][data-value=science]').click(); await topic.click();
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releasePracticeSave'))).toBe('function');
  await page.keyboard.press('Escape');
  // Continue editing while Escape waits for the first pending write.
  await topic.click(); await dialog.locator('[role=option][data-value=daily-life]').click(); await topic.click();
  await page.evaluate(() => Reflect.get(window, 'releasePracticeSave')());
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(dialog).toHaveAttribute('data-open', 'true');
  await expect(topic).toHaveAttribute('data-value', 'science,daily-life');
  await dialog.getByRole('alert').getByRole('button').click();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.locator('header button').click(); await expect(dialog).toHaveCount(0);
  const saved = await page.evaluate(async () => JSON.parse((await (await import('/src/data/db.ts' as string)).settings.get('profile:local-guest:readingPractice')).value));
  expect(saved.topics).toEqual(['science', 'daily-life']);
});

test('unavailable choices remain visible and can be cleared without changing another skill', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path);
    const id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.savePreferences(id, { listening: 'A1', interests: [], step: 4, completed: true }, 'en');
    await data.saveSetting(id, 'listeningPractice', JSON.stringify({ kind: 'completion', materials: ['removed-work', 'ipa-word-cat'] }));
  });
  await page.goto('/today');
  const card = page.locator('.primary-task:not(.reading-task):not(.combined-training)').first();
  await card.getByRole('button', { name: 'Listening settings', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('checkbox', { name: 'Unavailable material · removed-work', exact: true })).toBeChecked();
  await dialog.getByRole('checkbox', { name: 'Unavailable material · removed-work', exact: true }).uncheck();
  await expect(dialog.getByText(languagePacks.en.practiceOptions.materialHint, { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Automatic', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const values = await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path);
    const id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    return Object.fromEntries((await data.projectPreferences(id)).values);
  });
  expect(JSON.parse(values.listeningPractice)).toEqual({ topics: [], kinds: ['completion'], materials: [] });
  expect(values.readingPractice).toBeUndefined();
});

for (const skill of ['reading', 'listening'] as const) test(`${skill} topics migrate a legacy choice, toggle independently and reset to Automatic`, async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async skill => {
    const path = '/src/data/db.ts', data = await import(path), id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.savePreferences(id, { reading: 'B2', listening: 'A1', interests: [], step: 4, completed: true }, 'en');
    await data.saveSetting(id, `${skill}Practice`, JSON.stringify({ topic: 'science', kinds: [], materials: [] }));
  }, skill);
  await page.goto('/today');
  const button = page.locator(`[data-practice-skill=${skill}]`).first(), dialog = page.locator('.practice-options-dialog'), topic = dialog.locator('.practice-option-fields .setting-trigger').first();
  await button.click();
  await expect(topic).toHaveAttribute('data-value', 'science');
  await topic.click();
  await expect(dialog.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
  await dialog.locator('[role=option][data-value=travel]').click();
  await dialog.locator('[role=option][data-value=science]').click();
  await expect(topic).toHaveAttribute('data-value', 'travel');
  await dialog.locator('[role=option][data-value=science]').click();
  await topic.click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload(); await button.click();
  await expect(topic).toHaveAttribute('data-value', 'travel,science');
  await topic.click();
  await expect(dialog.locator('[role=option][aria-selected=true]')).toHaveCount(2);
  await dialog.locator('[role=option][data-value=""]').click();
  await expect(topic).toHaveAttribute('data-value', '');
  await expect(dialog.locator('[role=option][aria-selected=true]')).toHaveCount(1);
  await topic.click(); await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0); await page.reload();
  await expect(button).toHaveAttribute('data-configured', 'false');
});


test('shared menus close on page or drawer scroll but keep their own options scrollable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await page.goto('/settings');
  await page.locator('.settings-language .setting-trigger').click();
  const menu = page.getByRole('listbox');
  const scroller = menu.locator('.setting-menu-scroll');
  // locator.hover() first scrolls the document to satisfy its scroll-padding.
  const point = await scroller.evaluate(element => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    return { x, y, hit: element.contains(document.elementFromPoint(x, y)), pageTop: scrollY };
  });
  expect(point.hit).toBe(true);
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, 160);
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(point.pageTop);
  await expect(menu).toBeVisible();
  await page.mouse.move(372, 400);
  await page.mouse.wheel(0, 150);
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.settings-language .setting-trigger')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path);
    const id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.savePreferences(id, { listening: 'A1', interests: [], step: 4, completed: true }, 'zh-Hans');
  });
  await page.goto('/today');
  await page.locator('[data-practice-skill=listening]').first().click();
  const dialog = page.locator('.practice-options-dialog');
  await expect(dialog).toHaveCSS('opacity', '1');
  await dialog.locator('.setting-trigger').last().click();
  await expect(menu).toBeVisible();
  await page.mouse.move(372, 400);
  await page.mouse.wheel(0, 180);
  await expect(menu).toHaveCount(0);
  await expect(dialog.locator('.setting-trigger').last()).toBeFocused();
  await expect.poll(() => dialog.locator('.task-detail-body').evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await dialog.locator('.setting-trigger').last().click();
  await expect(menu).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 372, y: 400 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 372, y: 300 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(menu).toHaveCount(0);
  await cdp.detach();
});

test('practice settings retry a failed save before refreshing the material list', async ({ page }) => {
  await page.goto('/today');
  await page.locator('[data-practice-skill=reading]').first().click();
  const dialog = page.locator('.practice-options-dialog');
  await expect(dialog.getByText(languagePacks['zh-Hans'].practiceOptions.loading, { exact: true })).toHaveCount(0);
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path), put = data.settings.put.bind(data.settings);
    const where = data.communityPacks.where.bind(data.communityPacks);
    Reflect.set(window, 'failMaterialReads', true);
    data.communityPacks.where = (index: unknown) => {
      if (Reflect.get(window, 'failMaterialReads')) throw new Error('Test material list failure');
      return where(index);
    };
    let failed = false;
    Reflect.set(window, 'practiceWrites', 0);
    data.settings.put = async (entry: { key: string; value: string }) => {
      if (entry.key.endsWith(':readingPractice')) {
        Reflect.set(window, 'practiceWrites', Reflect.get(window, 'practiceWrites') + 1);
        if (!failed) { failed = true; throw new DOMException('Test quota failure', 'QuotaExceededError'); }
      }
      return put(entry);
    };
    window.dispatchEvent(new Event('lingfern-resources-installed'));
  });
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.locator('.practice-material-search > button').click();
  expect(await page.evaluate(() => Reflect.get(window, 'practiceWrites'))).toBe(0);
  const kind = dialog.locator('.setting-trigger').last();
  await kind.click();
  await dialog.locator('[role=option][data-value=completion]').click();
  const writes = () => page.evaluate(() => Reflect.get(window, 'practiceWrites'));
  await expect.poll(writes).toBe(1);
  await kind.click();
  const retry = dialog.getByRole('button', { name: languagePacks['zh-Hans'].app.retry, exact: true });
  await retry.click();
  await expect.poll(writes).toBe(2);
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.evaluate(() => Reflect.set(window, 'failMaterialReads', false));
  await retry.click();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await kind.click();
  await dialog.locator('[role=option][data-value=choice]').click();
  await dialog.locator('[role=option][data-value=matching]').click();
  await dialog.locator('.setting-trigger').last().click();
  await dialog.getByRole('button', { name: languagePacks['zh-Hans'].taskDetail.close, exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.locator('[data-practice-skill=reading]').first().click();
  await expect(dialog.locator('.setting-trigger').last()).toHaveAttribute('data-value', 'completion,choice,matching');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

for (const skill of ['reading', 'listening'] as const) test(`${skill} material choices pause closed observers and avoid rescans while saving or searching`, async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path);
    const id = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.savePreferences(id, { reading: 'B2', listening: 'A1', interests: [], step: 4, completed: true }, 'zh-Hans');
  });
  await page.goto('/today');
  await page.locator(`[data-practice-skill=${skill}]`).first().click();
  const dialog = page.locator('.practice-options-dialog'), group = dialog.locator('.offline-source-group-toggle').first();
  await expect(group).toBeVisible();
  if (await group.getAttribute('aria-expanded') === 'false') await group.click();
  await expect(dialog.getByRole('checkbox').first()).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path), where = data.communityPacks.where.bind(data.communityPacks);
    Reflect.set(window, 'materialReads', 0);
    data.communityPacks.where = (index: unknown) => { Reflect.set(window, 'materialReads', Reflect.get(window, 'materialReads') + 1); return where(index); };
  });
  await dialog.getByRole('checkbox').first().check();
  await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeEnabled();
  await dialog.getByRole('textbox').fill('a');
  await dialog.getByRole('textbox').fill('');
  await dialog.locator('.practice-material-search>button').click();
  await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeEnabled();
  // Let saves/live queries settle before checking for duplicate subscriptions.
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => Reflect.get(window, 'materialReads'))).toBe(0);
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => Reflect.get(window, 'materialReads'))).toBe(0);
  await page.locator(`[data-practice-skill=${skill}]`).first().click();
  await expect(group).toBeVisible();
  if (await group.getAttribute('aria-expanded') === 'false') await group.click();
  await expect(dialog.getByRole('checkbox').first()).toBeVisible();
  // Refresh on reopening because resources may have changed while unsubscribed.
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'materialReads'))).toBeGreaterThan(0);
  await page.evaluate(() => Reflect.set(window, 'materialReads', 0));
  await page.evaluate(() => window.dispatchEvent(new Event('lingfern-resources-installed')));
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'materialReads'))).toBeGreaterThan(0);
  await expect(dialog.getByRole('checkbox').first()).toBeVisible();
});


test('text edits commit before card feedback resets and outside edits stay isolated', async ({ page }) => {
  await page.goto('/today');
  const order = await page.evaluate(async () => {
    const path = '/src/app/cardInteraction.ts', { cardInteraction } = await import(path);
    const panel = document.createElement('div'), input = document.createElement('input'), outside = document.createElement('input'), events: string[] = [];
    panel.appendChild(input); document.body.appendChild(panel); document.body.appendChild(outside);
    const edit = () => events.push('edit');
    document.body.addEventListener('input', edit);
    const state = cardInteraction(panel, (active: boolean) => { if (!active) events.push('feedback'); });
    try {
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      outside.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return events;
    } finally { state.dispose(); document.body.removeEventListener('input', edit); panel.remove(); outside.remove(); }
  });
  expect(order).toEqual(['edit', 'feedback', 'edit']);
});
