import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { selectPicker } from './picker';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
const transparent = 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)';

test('reloading a long Library restores its scroll position and respects new input', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/library');
  const downloads = page.locator('.offline-install');
  await expect(downloads).toHaveAttribute('aria-busy', 'false');
  await page.evaluate(() => scrollTo(0, 1200));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(1200);
  await page.reload();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(1200);
  const chunk = '**/src/app/OfflineInstall.tsx*';
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(chunk, async route => { await pending; await route.continue(); });
  try {
    await Promise.all([page.waitForRequest(chunk), page.reload({ waitUntil: 'commit' })]);
    await expect(page.locator('.library-references')).toBeVisible();
    await page.keyboard.press('Home');
    release();
    await expect(downloads).toHaveAttribute('aria-busy', 'false');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); }
});

test.describe('touch scrollbar activity', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });

  for (const mode of ['touch', 'automatic']) test(`a resizing page checks its final extent once ${mode} scrolling settles`, async ({ page }) => {
    await page.goto('/library/saved');
    await expect(page.locator('.saved-words')).toBeVisible();
    const root = page.locator('html');
    await page.evaluate(() => {
      const spacer = document.body.appendChild(document.createElement('div'));
      spacer.id = 'scroll-spacer';
      spacer.style.height = '4000px';
    });
    await expect(root).toHaveAttribute('data-scrollbar-y', 'true');
    await page.evaluate(async touch => {
      if (touch) document.dispatchEvent(new Event('touchmove'));
      const moved = new Promise<void>(resolve => document.addEventListener('scroll', () => resolve(), { once: true }));
      scrollTo(0, 200);
      await moved;
    }, mode === 'touch');
    if (mode === 'touch') await expect(root).toHaveAttribute('data-scrollbar-active', '');
    else await expect(root).not.toHaveAttribute('data-scrollbar-active');
    const reads = await page.evaluate(async () => {
      const html = document.documentElement, spacer = document.getElementById('scroll-spacer')!;
      const height = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!.get!;
      let count = 0;
      Object.defineProperty(html, 'scrollHeight', { configurable: true, get() { count++; return height.call(html); } });
      try {
        for (let i = 0; i < 8; i++) {
          spacer.style.height = (4000 - i * 100) + 'px';
          scrollBy(0, 30);
          await new Promise(requestAnimationFrame);
        }
        spacer.style.height = '0px';
        return count;
      } finally { Reflect.deleteProperty(html, 'scrollHeight'); }
    });
    expect(reads).toBe(0);
    await expect(root).not.toHaveAttribute('data-scrollbar-active');
    await expect(root).toHaveAttribute('data-scrollbar-y', 'false');
  });

  test('new pages and automatic menu positioning stay quiet while user scrolling fades without resizing', async ({ page }) => {
    await page.goto('/settings');
    const root = page.locator('html'), color = () => root.evaluate(el => getComputedStyle(el).scrollbarColor);
    await expect(root).toHaveAttribute('data-scrollbar-y', 'true');
    await expect.poll(color).toBe(transparent);
    await page.evaluate(() => scrollTo(0, 80));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expect.poll(color).toBe(transparent);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('.settings-language .setting-trigger').click();
    const popup = page.getByRole('listbox'), menu = popup.locator('.setting-menu-scroll');
    await expect(menu).toHaveAttribute('data-scrollbar-y', 'true');
    await expect(menu).toHaveCSS('scrollbar-color', transparent);
    const before = await menu.evaluate(el => ({ width: el.clientWidth, height: el.clientHeight }));
    await page.keyboard.press('End');
    await expect.poll(() => menu.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await expect(menu).toHaveAttribute('data-scrollbar-active', '');
    await expect.poll(() => menu.evaluate(el => getComputedStyle(el).scrollbarColor)).not.toBe(transparent);
    await expect(menu).not.toHaveAttribute('data-scrollbar-active');
    await expect(menu).toHaveCSS('scrollbar-color', transparent);
    expect(await menu.evaluate(el => ({ width: el.clientWidth, height: el.clientHeight }))).toEqual(before);
    expect(await popup.evaluate(el => {
      const inner = el.querySelector('.setting-menu-scroll')!, a = el.getBoundingClientRect(), b = inner.getBoundingClientRect();
      return getComputedStyle(el).overflow === 'hidden' && b.top >= a.top + 5 && b.bottom <= a.bottom - 5 && b.left >= a.left + 5 && b.right <= a.right - 5;
    })).toBe(true);
    await page.keyboard.press('Escape');
    await page.locator('main').focus(); await page.keyboard.press('PageDown');
    await expect(root).toHaveAttribute('data-scrollbar-active', '');
    await page.locator('nav a[href="/library"]:visible').first().click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(root).not.toHaveAttribute('data-scrollbar-active');
    await expect.poll(color).toBe(transparent);
  });

  test('introduction hides every thumb while preview scrolling and the canonical SVG remain available', async ({ page }) => {
    await page.goto('/introduction');
    const current = page.locator('.welcome-card[data-current=true]'), content = current.locator('.welcome-content');
    await expect(content).toBeVisible();
    expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.welcome-main *')].every(el => getComputedStyle(el).scrollbarWidth === 'none'))).toBe(true);
    const icon = readFileSync(new URL('../../public/icon.svg', import.meta.url), 'utf8');
    expect(await current.locator('.mobile-brand .brand-symbol').evaluate((el, source) => {
      const original = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement, svg = el.querySelector('svg')!;
      return getComputedStyle(el).maskImage === 'none' && svg.getAttribute('viewBox') === original.getAttribute('viewBox') && svg.querySelector('path')!.getAttribute('d') === original.querySelector('path')!.getAttribute('d');
    }, icon)).toBe(true);
    await content.locator('.daily-quote-attribution a').focus();
    const before = await content.evaluate(el => el.scrollTop);
    await page.keyboard.press('PageDown');
    await expect.poll(() => content.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
    await expect(content).toHaveCSS('scrollbar-width', 'none');
    await expect(page.locator('.welcome-start')).toBeVisible();
  });
});

for (const [locale, width] of [['zh-Hans', 390], ['en', 1440], ['ar', 390]] as const) test(`settings action feedback and arrow fit the card in ${locale}/${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  const link = page.locator('.settings-start-link');
  await link.focus(); await expect(link).toBeFocused();
  const bounds = await link.evaluate(el => {
    const box = el.getBoundingClientRect(), card = el.closest('.settings-preferences')!.getBoundingClientRect(), label = el.firstElementChild!.getBoundingClientRect(), arrow = el.lastElementChild!.getBoundingClientRect();
    return { inside: box.left >= card.left && box.right <= card.right && arrow.left >= box.left && arrow.right <= box.right, padded: Math.min(label.left, arrow.left) >= box.left + 11 && Math.max(label.right, arrow.right) <= box.right - 11, height: box.height };
  });
  expect(bounds.inside && bounds.padded).toBe(true); expect(bounds.height).toBeGreaterThanOrEqual(44);
  await link.hover();
  expect(await link.evaluate(el => { const a = el.getBoundingClientRect(), b = el.closest('.settings-preferences')!.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && getComputedStyle(el).transform === 'none'; })).toBe(true);
});

for (const width of [375, 1440]) test(`document thumbs follow actual scrolling without changing width at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 812 }); await page.goto('/settings');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-scrollbar-y', 'true');
  const geometry = () => page.evaluate(() => ({ viewport: document.documentElement.clientWidth, body: document.body.getBoundingClientRect().width, content: document.querySelector('main')!.getBoundingClientRect().width }));
  const before = await geometry();
  const color = () => root.evaluate(element => getComputedStyle(element).scrollbarColor);
  const eligibleColor = await color(); expect(eligibleColor).not.toBe(transparent);
  await expect(root).toHaveCSS('scrollbar-width', 'auto');
  await page.screenshot({ path: info.outputPath('root-idle.png') });
  await page.mouse.move(width / 2, 400); await page.mouse.wheel(0, 260);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(await color()).toBe(eligibleColor); expect(await geometry()).toEqual(before);
  await page.screenshot({ path: info.outputPath('root-scrolling.png') });
  await page.mouse.move(width - 2, 200); await page.mouse.down();
  try {
    // Holding a native control must not let a page timer change its eligible colour.
    await page.waitForTimeout(1000);
    expect(await color()).toBe(eligibleColor); expect(await geometry()).toEqual(before);
    await page.screenshot({ path: info.outputPath('root-pointer-held.png') });
  } finally { await page.mouse.up(); }
  expect(await page.pageErrors()).toEqual([]);
});

test('forced colours retain system-native document scrollbar styling', async ({ page }) => {
  await page.goto('/settings');
  const root = page.locator('html'); await expect(root).toHaveAttribute('data-scrollbar-y', 'true');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(root).toHaveCSS('scrollbar-color', 'auto');
  await expect(root).toHaveCSS('scrollbar-width', 'auto');
});

for (const [locale, theme] of [['zh-Hans','light'],['en','dark'],['ar','dark']] as const) test(`native scrollbar styling preserves menu scrolling and keyboard selection in ${locale}/${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  const trigger = page.locator('.settings-language .setting-trigger'); await trigger.click();
  const menu = page.getByRole('listbox').locator('.setting-menu-scroll'); await expect(menu).toBeVisible();
  expect(await menu.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  await expect(menu).toHaveAttribute('data-scrollbar-y','true');
  const styles = await menu.evaluate(el => ({ width: getComputedStyle(el).scrollbarWidth, color: getComputedStyle(el).scrollbarColor }));
  expect(styles.width).toBe('thin'); expect(styles.color).not.toBe(transparent);
  const menuWidth = await menu.evaluate(el => el.clientWidth);
  await menu.hover(); await menu.evaluate(el => el.scrollTop = el.scrollTop > 0 ? 0 : el.scrollHeight);
  expect(await menu.evaluate(el => getComputedStyle(el).scrollbarColor)).toBe(styles.color);
  expect(await menu.evaluate(el => el.clientWidth)).toBe(menuWidth);
  await menu.evaluate(el => el.scrollTop = el.scrollHeight); expect(await menu.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('End'); await page.keyboard.press('Enter'); await expect(menu).toHaveCount(0);
  await expect(trigger).toHaveAttribute('data-value','es'); await expect(trigger).toBeFocused();
  await test.info().attach('scrollbar-theme', { body: JSON.stringify(styles), contentType: 'application/json' });
});

test('short overflow hides the thumb while native scrolling, resizing and content changes remain available', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/settings');
  await page.locator('.settings-appearance .setting-trigger').first().click();
  const menu = page.getByRole('listbox').locator('.setting-menu-scroll'); await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-scrollbar-y','false');
  await menu.evaluate(el => el.style.maxHeight = `${el.scrollHeight - 40}px`);
  await expect.poll(() => menu.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  expect(await menu.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThan(48);
  await expect(menu).toHaveAttribute('data-scrollbar-y','false');
  const before = await menu.evaluate(el => ({ width: el.clientWidth, text: el.firstElementChild!.getBoundingClientRect().width }));
  await menu.hover(); await page.mouse.wheel(0, 80);
  await expect.poll(() => menu.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await menu.evaluate(el => getComputedStyle(el).scrollbarColor)).toBe(transparent);
  await menu.evaluate(el => { const content = document.createElement('div'); content.dataset.scrollFixture = ''; content.style.height = '200px'; el.appendChild(content); });
  await expect(menu).toHaveAttribute('data-scrollbar-y','true');
  expect(await menu.evaluate(el => ({ width: el.clientWidth, text: el.firstElementChild!.getBoundingClientRect().width }))).toEqual(before);
  await menu.evaluate(el => el.querySelector('[data-scroll-fixture]')!.remove());
  await expect(menu).toHaveAttribute('data-scrollbar-y','false');
  await menu.evaluate(el => el.style.maxHeight = `${el.scrollHeight - 80}px`);
  await expect(menu).toHaveAttribute('data-scrollbar-y','true');
  await menu.evaluate(el => el.style.maxHeight = '340px');
  await expect(menu).toHaveAttribute('data-scrollbar-y','false');
  await page.keyboard.press('Escape');
  await page.goto('/library/ipa');
  await page.locator('.ipa-view-switch button').nth(1).click();
  await expect(page.locator('.ipa-table-scroll').filter({ has: page.locator('.ipa-table-consonants') })).toHaveAttribute('data-scrollbar-x','true');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.scrollbarY)).toBe('true');
});

for (const [locale, width, theme] of [['zh-Hans',375,'light'],['en',1440,'dark'],['ar',375,'dark']] as const) test(`control scrollbars stay inside rounded surfaces in ${locale}/${width}/${theme}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 640 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  const surface = async (selector: string, width: 'thin' | 'none' = 'thin') => {
    const element = page.locator(selector).first();
    await expect(element).toBeVisible();
    await expect.poll(() => element.evaluate(el => { const box = el.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth + 1; })).toBe(true);
    expect(await element.evaluate(el => {
      const style = getComputedStyle(el), box = el.getBoundingClientRect(), frame = el.closest('dialog');
      return { width: style.scrollbarWidth, corners: frame ? style.borderRadius === getComputedStyle(frame).borderRadius : parseFloat(style.borderRadius) > 0, fits: box.left >= 0 && box.right <= innerWidth + 1, native: ['auto','scroll'].includes(style.overflowY) || ['auto','scroll'].includes(style.overflowX) };
    })).toEqual({ width, corners: true, fits: true, native: true });
  };
  await page.locator('.settings-language .setting-trigger').click(); await surface('.setting-menu-scroll');
  await page.keyboard.press('End'); await expect(page.getByRole('option').last()).toBeInViewport();
  await page.keyboard.press('Escape');
  await page.goto('/today'); await page.locator('.primary-task.reading-task [data-practice-skill=reading]').click();
  const group = page.locator('.practice-material-list .offline-source-group-toggle').first();
  await expect(group).toBeVisible();
  if (await group.getAttribute('aria-expanded') !== 'true') await group.click();
  await expect.poll(() => page.locator('.practice-options-body').evaluate(el => el.scrollHeight > el.clientHeight + 16)).toBe(true);
  await surface('.practice-options-body');
  expect(await page.locator('.practice-options-body').evaluate(el => {
    const card = el.closest('dialog')!, box = card.getBoundingClientRect(), scroll = el.getBoundingClientRect();
    return scroll.top >= box.top && scroll.bottom <= box.bottom + 1 && getComputedStyle(el).borderRadius === getComputedStyle(card).borderRadius && ['hidden', 'clip'].includes(getComputedStyle(card).overflow);
  })).toBe(true);
  await page.locator('.practice-options-body').evaluate(el => el.scrollTop = el.scrollHeight);
  await page.screenshot({ path: test.info().outputPath(`scrollbar-${locale}-${width}-${theme}.png`) });
  await page.keyboard.press('Escape'); await page.goto('/library/ipa');
  await page.locator('.ipa-view-switch button').nth(1).click();
  // The wide IPA charts scroll horizontally without a visible bar to keep symbols aligned.
  await surface('.ipa-table-scroll', 'none');
  const horizontal = page.locator('.ipa-table-scroll').filter({ has: page.locator('.ipa-table-consonants') });
  expect(await horizontal.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await horizontal.evaluate(el => el.scrollLeft = el.scrollWidth);
  expect(await horizontal.evaluate(el => el.scrollWidth <= el.clientWidth || el.scrollLeft > 0)).toBe(true);
});

for (const width of [375,1440]) test(`answer-card and text-entry scrollbars remain inside their surfaces at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await page.goto('/today');
  const lesson = JSON.parse(readFileSync(new URL('../fixtures/content/b1-summary-reading.json', import.meta.url), 'utf8'));
  const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await page.goto(`/learn/${id}`); await expect(page.locator('.material-workspace')).toBeVisible();
  if (width < 1200) await page.locator('.question-sheet-toggle').click();
  const input = page.locator('.response-answer textarea').first();
  const answer = 'Keep the stated condition and next action.\n'.repeat(60);
  await input.fill(answer);
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  expect(await input.evaluate(el => {
    const control = el.getBoundingClientRect(), card = el.closest('.workspace-questions')!.getBoundingClientRect();
    return control.left >= card.left && control.right <= card.right && getComputedStyle(el).scrollbarWidth === 'thin' && parseFloat(getComputedStyle(el).borderRadius) > 0 && el.scrollHeight > el.clientHeight;
  })).toBe(true);
  await input.evaluate(el => el.scrollTop = el.scrollHeight); expect(await input.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect(input).toHaveAttribute('data-scrollbar-y', 'true');
  const bottom = await input.evaluate(el => el.scrollTop), inputWidth = await input.evaluate(el => el.clientWidth);
  const color = await input.evaluate(el => getComputedStyle(el).scrollbarColor); expect(color).not.toBe(transparent);
  await input.press('PageUp'); await expect.poll(() => input.evaluate(el => el.scrollTop)).toBeLessThan(bottom);
  expect(await input.evaluate(el => getComputedStyle(el).scrollbarColor)).toBe(color);
  expect(await input.evaluate(el => el.clientWidth)).toBe(inputWidth); await expect(input).toHaveValue(answer);
  const content = page.locator('.question-sheet-content');
  expect(await content.evaluate(el => {
    const scroll = el.getBoundingClientRect(), card = el.closest('.workspace-questions')!, box = card.getBoundingClientRect();
    return scroll.left >= box.left && scroll.right <= box.right && (getComputedStyle(el).overflowY === 'visible' || scroll.bottom <= box.bottom + 1 && ['hidden', 'clip'].includes(getComputedStyle(card).overflow));
  })).toBe(true);
  await content.evaluate(el => el.scrollTop = el.scrollHeight);
  await page.screenshot({ path: test.info().outputPath(`answer-scrollbars-${width}.png`) });
});
