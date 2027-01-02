import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import type { Lesson } from '../../src/shared/content';
import { confirmTask } from './task-start';
import { communityZip } from '../fixtures/community-zip';
import { signedNumberReading } from '../fixtures/workspace-lessons';

test.use({ hasTouch: true });

for (const entry of ['catalogue', 'materials']) test('an installed course with partial question counts opens from ' + entry, async ({ page }) => {
  await page.goto('/library');
  const today = page.locator('.desktop-nav a[href="/today"]');
  await expect(today).toBeVisible();
  const hash = 'b'.repeat(64);
  await page.evaluate(async hash => {
    const { default: raw } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const { organizePractice } = await import('/src/core/practiceOrganization.ts' as string);
    const { communityCacheName, communityMarker } = await import('/src/data/communityInstall.ts' as string);
    const { communityPacks, saveSetting } = await import('/src/data/db.ts' as string);
    const lesson: Lesson = organizePractice(raw);
    const source = { id: lesson.sourceId, title: 'Sample', author: 'Author', license: 'Original', attribution: 'Author' };
    const scoped = (id: string) => `community:${hash}:${id}`;
    lesson.id = scoped(lesson.id);
    lesson.sourceId = scoped(source.id);
    lesson.reviewStatus = 'draft';
    lesson.communityPackageId = hash;
    for (const item of lesson.materials) item.rootId = scoped(item.rootId);
    delete lesson.materials[1].quantity;
    lesson.materials[1].blocks[0].title = 'Vocabulary';
    const profileId = 'local-guest';
    const cache = await caches.open(communityCacheName(hash));
    await cache.put(communityMarker(hash), new Response('ready'));
    await communityPacks.put({ profileId, hash, id: 'sample', lessons: [lesson], sources: [source],
      state: 'ready', installedAt: new Date().toISOString() });
    const materials = lesson.materials.map(item => item.rootId);
    await saveSetting(profileId, 'readingPractice', JSON.stringify({ topics: [], kinds: [], materials }));
  }, hash);
  await today.click();
  await expect(page.locator('.community-task')).toHaveCount(1);
  await expect(page.locator('.reading-task [data-practice-skill=reading]')).toHaveAttribute('data-configured', 'true');
  if (entry === 'catalogue') await page.locator('.community-task button.primary').click();
  else await page.locator('.reading-task .practice-card-action').click();
  await expect(page.locator('.task-detail button[data-mode=practice]')).toBeEnabled();
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  expect(await page.evaluate(async hash => {
    const { communityPacks, sessions } = await import('/src/data/db.ts' as string);
    const installed = await communityPacks.get(['local-guest', hash]);
    const saved = await sessions.get(location.pathname.split('/').at(-1));
    const counts = (lesson: Lesson) => lesson.materials.map(item => !!item.quantity);
    return [saved.lesson.communityPackageId, counts(saved.lesson), counts(installed.lessons[0])];
  }, hash)).toEqual([hash, [false, false], [true, false]]);
});

for (const mode of ['practice', 'test'] as const) test(`a filtered imported table stays intact when starting ${mode}`, async ({ page }) => {
  const lesson = signedNumberReading();
  lesson.targetLevel = 'B1';
  // A three-row table needs the authored fallback. An unfiltered draw can fit a single gap.
  lesson.materials = ['We', 'They'].map(id => ({
    id, rootId: id, title: id, blocks: [{ id: 'text', text: id + ' visited the beautiful country during summer and enjoyed a wonderful holiday.' }],
    questions: [{ kind: 'table', id: 'table-' + id, blockId: 'text', prompt: 'Complete the details.',
      rows: [id, 'visited', 'summer'].map((answer, i) => ({ label: ['Who', 'Action', 'When'][i], answer, accepted: [answer] })),
      evidence: { start: 0, end: 55 }, hints: [lesson.goal, lesson.goal, lesson.goal], explanation: lesson.goal }],
  }));
  const bytes = communityZip({
    'lessons.json': Buffer.from(JSON.stringify([lesson])),
    'sources.json': Buffer.from(JSON.stringify([{ id: lesson.sourceId, title: 'Sample', author: 'Author', license: 'Original', attribution: 'Author' }])),
  }, 'short-tables', lesson.targetLevel, lesson.materials.length);
  await page.goto('/today');
  const start = page.locator('.reading-task .practice-card-action');
  await expect(start).toBeEnabled();
  await page.evaluate(async bytes => {
    const { inspectCommunityPack } = await import('/src/data/communityPack.ts' as string);
    const { communityCacheName, communityMarker } = await import('/src/data/communityInstall.ts' as string);
    const { communityPacks, saveSetting } = await import('/src/data/db.ts' as string);
    const profileId = 'local-guest', pack = await inspectCommunityPack(new Uint8Array(bytes));
    const cache = await caches.open(communityCacheName(pack.hash));
    await cache.put(communityMarker(pack.hash), new Response('ready'));
    await communityPacks.put({ ...pack, profileId, state: 'ready', installedAt: new Date().toISOString() });
    const materials = pack.lessons[0].materials.map(({ rootId }: { rootId: string }) => rootId);
    await saveSetting(profileId, 'readingPractice', JSON.stringify({ topics: [], kinds: ['table'], materials }));
  }, Array.from(bytes));
  await expect(page.locator('.reading-task [data-practice-skill=reading]')).toHaveAttribute('data-configured', 'true');
  await start.click();
  const dialog = page.locator('.task-detail');
  await expect(dialog.locator('dd').first()).toHaveText(languagePacks['zh-Hans'].taskDetail.kinds.table);
  await dialog.locator(`button[data-mode=${mode}]`).click();
  await expect(page).toHaveURL(/\/learn\//);
  const saved = await page.evaluate(async () => {
    const { sessions } = await import('/src/data/db.ts' as string);
    return (await sessions.get(location.pathname.split('/').at(-1))).lesson;
  });
  expect(saved.mode).toBe(mode === 'test' ? 'test' : undefined);
  expect(saved.materials).toMatchObject(lesson.materials.map(({ questions }) => ({
    questions: questions.map(({ id }) => ({ id, kind: 'table' })),
  })));
});

test('Today updates materials and discards outdated previews when another tab saves starting levels', async ({ page, context }) => {
  await page.goto('/today');
  const options = page.locator('[data-practice-skill=listening]').first();
  await expect(options).toBeEnabled();
  const peer = await context.newPage();
  await peer.goto('/settings');
  await expect(peer.locator('.settings-page')).toBeVisible();
  const setLevel = (level: string) => peer.evaluate(async value => {
    const { savePreferences } = await import('/src/data/db.ts' as string);
    await savePreferences('local-guest', { reading: value, listening: value, interests: [], step: 4, completed: true }, 'zh-Hans');
  }, level);

  await options.click();
  const panel = page.locator('.practice-options-dialog');
  const word = panel.getByRole('checkbox', { name: 'cat', exact: true });
  await setLevel('A1');
  await expect(word).toBeVisible();
  await setLevel('B2');
  await expect(word).toHaveCount(0);
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.reading-task .practice-card-action').click();
  const preview = page.locator('.task-detail');
  await expect(preview).toBeVisible();
  await setLevel('A1');
  await expect(preview).toBeHidden();
  await expect(page).toHaveURL(/\/today$/);
});

test('a slow Today refresh keeps practice choices made in another tab', async ({ page, context }) => {
  await page.route(/\/src\/data\/progress\.ts(?:\?t=\d+)?$/, route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export * from '/src/data/progress.ts?original';
      import { mergeLearningRecords as merge } from '/src/data/progress.ts?original';
      export async function mergeLearningRecords(...args) {
        if (args[1].length) await new Promise(resolve => window.releaseHistory = resolve);
        return merge(...args);
      }
    `,
  }));
  await page.goto('/today');
  const options = page.locator('[data-practice-skill=listening]').first();
  await expect(options).toHaveAttribute('data-configured', 'false');
  const peer = await context.newPage();
  await peer.goto('/settings');
  await expect(peer.locator('.settings-page')).toBeVisible();
  await peer.evaluate(async raw => {
    const { createSession, saveSetting } = await import('/src/data/db.ts' as string);
    await saveSetting('local-guest', 'theme', 'dark');
    await createSession(raw);
  }, signedNumberReading());
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseHistory') === 'function');
  await peer.evaluate(async () => {
    const { saveSetting } = await import('/src/data/db.ts' as string);
    await saveSetting('local-guest', 'listeningPractice', JSON.stringify({ topics: [], kinds: ['completion'], materials: [] }));
  });
  await expect(options).toHaveAttribute('data-configured', 'true');
  await page.evaluate(() => Reflect.get(window, 'releaseHistory')());
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(options).toHaveAttribute('data-configured', 'true');
});

test('an open settings panel keeps other choices saved after its last edit', async ({ page }) => {
  await page.goto('/today');
  const options = page.locator('[data-practice-skill=listening]').first();
  await options.click();
  const panel = page.locator('.practice-options-dialog');
  const fields = panel.locator('.practice-option-fields .setting-trigger');
  await fields.first().click();
  await panel.locator('[role=option][data-value=science]').click();
  await fields.first().click();
  await expect(options).toHaveAttribute('data-configured', 'true');
  await page.evaluate(async () => {
    const { saveSetting } = await import('/src/data/db.ts' as string);
    await saveSetting('local-guest', 'listeningPractice', JSON.stringify({ topics: ['science'], kinds: ['completion'], materials: [] }));
  });
  await fields.last().click();
  await expect(panel.locator('[role=option][data-value=completion]')).toHaveAttribute('aria-selected', 'true');
  await panel.locator('[role=option][data-value=choice]').click();
  await expect.poll(() => page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    return JSON.parse((await settings.get('profile:local-guest:listeningPractice')).value);
  })).toEqual({ topics: ['science'], kinds: ['completion', 'choice'], materials: [] });
});

test('pressing then leaving Start only warms code, without choosing a lesson or installing a pack', async ({ page }) => {
  await page.goto('/today');
  // The fixture catalogue supplies a standalone lesson. Combined practice always uses the generator.
  const start = page.locator('.practice-card[data-skill=combined] .practice-card-action:enabled');
  await expect(start).toBeVisible();
  const requested: string[] = [];
  page.on('request', request => requested.push(new URL(request.url()).pathname));
  await start.hover();
  await page.mouse.down();
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect.poll(() => requested.some(path => path.includes('prepareCorpusPractice'))).toBe(true);
  await page.evaluate(async () => { await import('/src/app/prepareCorpusPractice.ts' as string); });
  expect(requested.filter(path => /^\/(corpus|resources)\/|\.zip$|\.mp3$/.test(path))).toEqual([]);
  await expect(page.locator('dialog[open], .practice-status')).toHaveCount(0);
  await expect(start).toBeEnabled();
});

test('listening settings keep checked rows usable while the rest of a large page is verified', async ({ page }) => {
  await page.route(/\/src\/app\/practiceMaterials\.ts(?:\?.*)?$/, route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export const materialPageSize = 80;
      export async function warmListeningPicker() {}
      export async function materialChoices(_profile, _skill, _prefs, _history, _records, selected) {
        const first = { value: 'ready-work', label: 'Ready work', group: 'general' };
        if (!selected) return [first];
        const gate = new Promise(resolve => window.finishCheck = resolve);
        return [first, { value: 'later-work', label: 'Later work', group: 'general', verify: () => gate }];
      }
    `,
  }));
  await page.goto('/today');
  const trigger = page.locator('[data-practice-skill=listening]').first();
  await trigger.click();
  const dialog = page.locator('.practice-options-dialog'), group = dialog.locator('.offline-source-group-toggle');
  const first = dialog.getByRole('checkbox', { name: 'Ready work' }), later = dialog.getByRole('checkbox', { name: 'Later work' });
  await expect(group).toHaveAttribute('aria-busy', 'true');
  await expect(first).toBeEnabled();
  await expect(later).toHaveCount(0);
  await first.focus();
  await page.evaluate(() => Reflect.get(window, 'finishCheck')(true));
  await expect(later).toBeEnabled();
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await expect(group).toHaveAttribute('aria-busy', 'true');
  const search = dialog.getByRole('textbox');
  await search.fill('Later');
  await expect(first).toHaveCount(0);
  await expect(later).toHaveCount(0);
  await page.evaluate(() => Reflect.get(window, 'finishCheck')(false));
  await expect(group).toHaveCount(0);
  await search.fill('');
  await expect(first).toBeEnabled();
  await expect(later).toHaveCount(0);
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('a slow first material read stays cancellable and the drawer enters with its list', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  const passages: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/corpus/') && path.endsWith('.json')) passages.push(path);
  });
  await page.route(/\/[^/]*reading-materials(?:-[\w-]+\.js)?(?:\?.*)?$/, async route => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('/today');
  const picker = page.locator('.reading-task .topic-picker');
  const trigger = picker.locator('[data-practice-skill=reading]');
  const status = picker.getByRole('status');
  const drawer = page.locator('.practice-options-dialog');
  const afterContent = () => trigger.evaluate(button => getComputedStyle(button, '::after').content);
  try {
    await trigger.focus();
    await page.keyboard.down('Enter');
    try {
      await expect(trigger).toHaveAttribute('aria-busy', 'true');
      await page.keyboard.down('Enter');
      await expect(trigger).toHaveAttribute('aria-busy', 'true');
    } finally { await page.keyboard.up('Enter'); }
    expect(await afterContent()).toBe('none');
    await expect(status).toHaveText(languagePacks['zh-Hans'].practiceOptions.loading);
    expect(await trigger.evaluate(button => button.getAnimations({ subtree: true })
      .some(animation => animation.effect?.getTiming().iterations === Infinity))).toBe(false);
    await expect(trigger.locator('.setting-chevron')).toHaveText('›');
    await expect(drawer).toBeHidden();
    await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
    expect(await afterContent()).toBe('none');
    await trigger.press('Escape');
    await expect(trigger).not.toHaveAttribute('aria-busy');
    await expect(status).toHaveCount(0);
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
    expect(await afterContent()).toBe('none');
  } finally { gate.resolve(); }
  await expect(drawer.locator('.offline-source-group-toggle').first()).toBeVisible();
  expect(passages).toEqual([]);
  await expect(drawer.getByText(languagePacks['zh-Hans'].practiceOptions.loading)).toHaveCount(0);
  await expect(drawer.locator('header button')).toBeFocused();
  await expect(trigger).not.toHaveAttribute('aria-busy');
  await expect(status).toHaveCount(0);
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
  // Measure the picker action once the route's own modules have finished loading.
  await expect(button).toBeEnabled();
  const requested: string[] = [];
  page.on('request', request => requested.push(new URL(request.url()).pathname));
  if (width < 768) await button.tap(); else { await button.focus(); await page.keyboard.press('Enter'); }
  const dialog = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: new RegExp(t.listeningSettings) }) });
  // The first open loads the picker module and builds the listening index.
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toHaveCSS('opacity', '1');
  expect(requested.filter(path => /prepareCorpusPractice|spokenShort|\/corpus\/|\/audio\/|\/ipa\//.test(path))).toEqual([]);
  expect(await button.evaluate(element => getComputedStyle(element, '::after').content)).toBe('none');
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
  await chips.first().focus();
  await page.keyboard.down('Enter');
  try {
    await expect(chips).toHaveCount(1);
    await expect(chips.first()).toBeFocused();
    await page.keyboard.down('Enter');
  } finally { await page.keyboard.up('Enter'); }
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
  // The narrow first frame waits briefly for the daily quote.
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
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

for (const method of ['Escape', 'Back']) test(`pending settings close cannot hide a newer failed selection via ${method}`, async ({ page }) => {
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
  if (method === 'Escape') await page.keyboard.press('Escape');
  else await page.evaluate(() => new Promise<void>(resolve => {
    window.addEventListener('popstate', () => resolve(), { once: true });
    history.back();
  }));
  // Continue editing while dismissal waits for the first pending write.
  await topic.click(); await dialog.locator('[role=option][data-value=daily-life]').click(); await topic.click();
  await page.evaluate(() => Reflect.get(window, 'releasePracticeSave')());
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(dialog).toHaveAttribute('data-open', 'true');
  await expect(topic).toHaveAttribute('data-value', 'science,daily-life');
  expect(await page.evaluate(() => !!history.state?.practiceSettings)).toBe(true);
  await dialog.getByRole('alert').getByRole('button').click();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.locator('header button').click(); await expect(dialog).toHaveCount(0);
  const saved = await page.evaluate(async () => JSON.parse((await (await import('/src/data/db.ts' as string)).settings.get('profile:local-guest:readingPractice')).value));
  expect(saved.topics).toEqual(['science', 'daily-life']);
});

test('an oversized imported selection keeps the last saved materials and can be corrected', async ({ page }) => {
  const items = Array.from({ length: 11 }, (_, i) => ({
    value: 'community:' + 'a'.repeat(64) + ':' + '\u0001'.repeat(84) + i.toString(36),
    label: 'Imported source ' + (i + 1), group: 'community',
  }));
  await page.route(/\/src\/app\/practiceMaterials\.ts(?:\?.*)?$/, route => route.fulfill({
    contentType: 'application/javascript',
    body: `export async function materialChoices() { return ${JSON.stringify(items)} }`,
  }));
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async selected => {
    const data = await import('/src/data/db.ts' as string);
    await data.saveSetting('local-guest', 'readingPractice', JSON.stringify({ topics: [], kinds: [], materials: selected }));
  }, items.slice(0, 10).map(item => item.value));
  const open = async () => {
    await page.goto('/today');
    await page.locator('[data-practice-skill=reading]').first().click();
  };
  await open();
  const dialog = page.locator('.practice-options-dialog');
  const choice = (index: number) => dialog.getByRole('checkbox', { name: items[index].label, exact: true });
  await expect(choice(0)).toBeChecked();
  await choice(10).click();
  await expect(choice(10)).not.toBeChecked();
  await expect(dialog.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].practiceOptions.selectionLimit);
  await choice(0).uncheck();
  await choice(10).check();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await open();
  await expect(choice(0)).not.toBeChecked();
  await expect(choice(10)).toBeChecked();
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
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    try { document.dispatchEvent(new Event('visibilitychange')); }
    finally { Reflect.deleteProperty(document, 'hidden'); }
  });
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
