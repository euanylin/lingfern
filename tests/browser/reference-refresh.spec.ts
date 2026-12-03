import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { selectPicker } from './picker';

const origin = 'http://127.0.0.1:8787';

test('French grammar questions are readable before JavaScript runs', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR', javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await page.goto(origin + '/library/grammar');
    const questions = JSON.parse(readFileSync('public/grammar/i18n/fr.json', 'utf8'));
    await expect(page.locator('#grammar-articles summary small[lang="fr"]')).toHaveText(questions.articles.question);
    await expect(page.locator('.grammar-results details')).toHaveCount(Object.keys(questions).length);
  } finally { await context.close(); }
});

test('a stalled grammar translation leaves localized controls and navigation usable', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    const language = page.locator('.settings-language .setting-trigger');
    await selectPicker(page, (await language.getAttribute('aria-label'))!, 'fr');
    await page.route('**/grammar/i18n/fr.json', async route => { await waiting; await route.continue(); });
    const request = page.waitForRequest('**/grammar/i18n/fr.json');
    await page.goto(origin + '/library/grammar', { waitUntil: 'commit' });
    await request;
    await expect(page.locator('.grammar-page h1')).toBeVisible();
    await expect(page.locator('.grammar-results')).not.toBeVisible();
    await expect(page.locator('.reference-search textarea')).toBeEnabled();
    await page.locator('.desktop-nav a[href="/library"]').click();
    await expect(page).toHaveURL(origin + '/library');
    release();
    await page.goto(origin + '/library/grammar');
    await expect(page.locator('#grammar-articles summary small[lang="fr"]')).toBeVisible();
    await expect(page.locator('.grammar-page h1')).toBeVisible();
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('reference content paints without an entrance animation on reload', async ({ page }) => {
  for (const [address, selector] of [
    ['/library/grammar', '.grammar-results'], ['/library/ipa', '.ipa-group'],
    ['/library/trees', '.tree-frame'], ['/library/dictionary?q=apple', '.dictionary-results'],
  ]) {
    await page.goto(origin + address);
    await page.reload();
    const content = page.locator(selector).first();
    await expect(content).toBeVisible();
    await expect(content).toHaveCSS('animation-name', 'none');
    await expect(content).toHaveCSS('opacity', '1');
  }
  const star = page.locator('.sense-star').first();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const star = document.querySelector('.dictionary-results .sense-star');
      if (!star) return;
      Object.assign(window, { initialBookmark: star.getAttribute('aria-pressed') });
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as Window & { initialBookmark?: string }).initialBookmark)).toBe('true');
  const search = page.locator('#dictionary-query');
  await search.fill('tree');
  await expect(search).toBeFocused();
  await search.press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('tree');
  await expect(page.locator('.dictionary-results')).toHaveAttribute('data-requested', 'true');
});

test('a delayed IPA history link keeps controls usable and restores its sound', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void, releaseFull!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const waitingFull = new Promise<void>(resolve => { releaseFull = resolve; });
  try {
    await page.route('**/ipa/entries.json', async route => { await waiting; await route.continue(); });
    await page.route('**/ipa/full-sounds.json', async route => { await waitingFull; await route.continue(); });
    await page.goto(origin + '/library/ipa?q=p');
    const chart = page.locator('.ipa-page');
    await expect(chart).toBeVisible();
    await expect(chart.locator('.ipa-view-switch button').first()).toBeEnabled();
    release();
    const sound = page.locator('.ipa-entry[data-ipa="p"]');
    await expect(sound).toBeFocused();
    await expect(sound).toBeInViewport();
    await expect(chart).toBeVisible();
    const detailed = chart.locator('.ipa-view-switch button').last();
    await detailed.click();
    expect(await detailed.evaluate(button => button === document.activeElement && button.checkVisibility())).toBe(true);
    releaseFull();
    await expect(chart.locator('.ipa-full-chart')).toBeVisible();
  } finally { release(); releaseFull(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('the first visible tree on reload shows the saved draft', async ({ page }) => {
  await page.goto(origin + '/library/trees');
  const label = page.locator('#tree-label');
  await label.fill('SavedRoot');
  await expect(page.getByRole('treeitem', { name: 'SavedRoot', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => new Promise<boolean>((resolve, reject) => {
    const request = indexedDB.open('lingfern');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, settings = db.transaction('settings').objectStore('settings');
      const active = settings.get('activeProfile');
      active.onsuccess = () => {
        const draft = settings.get('profile:' + active.result?.value + ':treeDraft');
        draft.onsuccess = () => { db.close(); resolve(draft.result?.value.includes('SavedRoot') ?? false); };
      };
    };
  }))).toBe(true);
  await page.addInitScript(() => {
    function inspect() {
      const label = document.querySelector<HTMLTextAreaElement>('#tree-label');
      if (label?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
        Object.assign(window, { firstVisibleTreeLabel: label.value });
      } else requestAnimationFrame(inspect);
    }
    requestAnimationFrame(inspect);
  });
  await page.reload();
  await expect(label).toHaveValue('SavedRoot');
  await expect.poll(() => page.evaluate(() => (window as Window & { firstVisibleTreeLabel?: string }).firstVisibleTreeLabel)).toBe('SavedRoot');
});
