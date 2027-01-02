import { expectImeKey } from './ime';
import { expect, test, webkit } from '@playwright/test';
import { selectPicker } from './picker';

for (const width of [390, 1440]) test(`refresh paints saved navigation and complete fern together: ${width}`, async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:8787', viewport: { width, height: 900 }, colorScheme: 'light', locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  try {
    await page.goto('/settings');
    for (const [selector, value] of [['.settings-language .setting-trigger', 'en'], ['.settings-appearance .setting-trigger', 'dark']]) {
      const control = page.locator(selector).first(); await selectPicker(page, (await control.getAttribute('aria-label'))!, value);
    }
    await selectPicker(page, 'Desktop navigation', 'both'); await selectPicker(page, 'Mobile navigation', 'icon');
    await page.locator(`.${width < 768 ? 'mobile-nav' : 'desktop-nav'} a[href="/today"]`).click();
    await expect(page.locator('.today-hero .fern')).toHaveAttribute('aria-busy', 'false');
    await page.addInitScript(() => {
      const state = { frames: [] as { visible: boolean; display: string | undefined; labels: string[]; theme: string | undefined }[], fern: undefined as { visibility: string; busy: string | null } | undefined, running: true };
      Object.assign(window, { refreshPaint: state });
      const sample = () => {
        if (!state.running) return;
        const logo = [...document.querySelectorAll('.home-mark,.mobile-brand')].find(el => el.getClientRects().length);
        const nav = document.querySelector<HTMLElement>(innerWidth < 768 ? '.mobile-nav' : '.desktop-nav');
        if (logo) state.frames.push({ visible: !!nav?.getClientRects().length && getComputedStyle(nav).visibility === 'visible', display: nav?.dataset.display, labels: [...nav?.querySelectorAll('a') ?? []].map(el => el.getAttribute('aria-label')!), theme: document.documentElement.dataset.theme });
        const fern = document.querySelector('.today-hero .fern');
        // The initial quote loads behind a hidden main region. Capture the first visible fern.
        if (fern?.getClientRects().length && getComputedStyle(fern).visibility === 'visible') {
          state.fern ??= { visibility: 'visible', busy: fern.getAttribute('aria-busy') };
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.reload(); await expect(page.locator('.today-hero .fern')).toHaveAttribute('aria-busy', 'false');
    await expect.poll(() => page.evaluate(() => (window as unknown as { refreshPaint: { frames: unknown[] } }).refreshPaint.frames.length)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => (window as unknown as { refreshPaint: { fern?: unknown } }).refreshPaint.fern)).toBeDefined();
    const state = await page.evaluate(() => {
      const state = (window as unknown as { refreshPaint: { frames: { visible: boolean; display: string; labels: string[]; theme: string }[]; fern: { visibility: string; busy: string }; running: boolean } }).refreshPaint;
      state.running = false; return state;
    });
    await info.attach('refresh-paint', { body: JSON.stringify(state), contentType: 'application/json' });
    for (const frame of state.frames) {
      expect(frame).toEqual({ visible: true, display: width < 768 ? 'icon' : 'both', theme: 'dark', labels: ['Today', 'Library', 'Writing', 'Settings'] });
    }
    expect(state.fern).toEqual({ visibility: 'visible', busy: 'false' });
    await page.screenshot({ path: info.outputPath('refreshed-today.png') });
  } finally { await context.close(); }
});

for (const width of [390, 1366]) test(`documentation restores the article before showing it at ${width}px`, async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:8787', viewport: { width, height: 830 },
    locale: 'zh-CN', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await page.goto('/docs/guide#readme-start');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await page.locator('.language summary').click();
    await page.locator('.language [data-choice="en"]').click();
    await expect(page).toHaveURL(/\/docs\/en\/guide#readme-start$/);
    const isMobile = width < 768;
    const menu = page.locator(isMobile ? '.inline-toc' : '.sidebar details').first();
    if (!await menu.evaluate(node => node.hasAttribute('open'))) await menu.locator('summary').click();
    const before = await page.evaluate(() => {
      localStorage.setItem('lingfern-appearance-v1', JSON.stringify({ mode: 'dark', palette: 'pine' }));
      window.scrollTo(0, 1570);
      return scrollY;
    });
    expect(before).toBe(1570);
    // Sample the first visible frame, including the time before the module is ready.
    await page.addInitScript(() => {
      const sample = () => {
        const main = document.querySelector('main');
        if (!main || getComputedStyle(main).visibility !== 'visible') return void requestAnimationFrame(sample);
        const { lang, dataset } = document.documentElement;
        const menu = document.querySelector(innerWidth < 768 ? '.inline-toc' : '.sidebar details');
        Object.assign(window, { firstDocumentFrame: { lang, theme: dataset.theme, palette: dataset.palette, y: scrollY, open: menu?.hasAttribute('open') } });
      };
      requestAnimationFrame(sample);
    });
    await page.route(/\/assets\/[^/]*reader[^/]*\.js$/, async route => {
      await new Promise(resolve => setTimeout(resolve, 130));
      await route.continue();
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'firstDocumentFrame'))).toEqual({
      lang: 'en', theme: 'dark', palette: 'pine', y: before, open: true,
    });
    await expect(page.locator(isMobile ? '.reader-tools' : 'header.mast')).toBeVisible();
    await expect(page.locator('.mobile-nav')).toHaveCount(0);
    await expect(menu).toHaveAttribute('open', '');
    expect(await page.evaluate(() => scrollY)).toBe(before);
  } finally { await context.close(); }
});

test('a late article fragment does not undo scrolling while the reader loads', async ({ browser }) => {
  const page = await browser.newPage({
    baseURL: 'http://127.0.0.1:8787', viewport: { width: 1366, height: 830 },
    locale: 'en', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const reader = Promise.withResolvers<void>();
  try {
    await page.route(/\/assets\/reader-[^/]+\.js$/, async route => {
      await reader.promise;
      await route.continue();
    });
    await page.goto('/docs/en/guide#readme-start', { waitUntil: 'commit' });
    await expect(page.locator('main')).toBeVisible();
    await page.mouse.move(710, 505);
    await page.mouse.wheel(0, 1570);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1100);
    const before = await page.evaluate(() => scrollY);
    reader.resolve();
    await page.waitForLoadState();
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    expect(await page.evaluate(() => scrollY)).toBe(before);
  } finally {
    reader.resolve();
    await page.close();
  }
});

test('WebKit keeps the top of an article on reload after leaving a deep link', async () => {
  const browser = await webkit.launch({ channel: '' });
  try {
    const page = await browser.newPage({
      baseURL: 'http://127.0.0.1:8787', viewport: { width: 390, height: 830 },
      locale: 'en', reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await page.goto('/docs/en/writing#github-sync');
    await page.getByRole('button', { name: 'Back to top' }).click();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page).toHaveURL(/#github-sync$/);
    await page.reload();
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  } finally { await browser.close(); }
});

test('document search keeps keyboard focus through first load and clears the query on refresh', async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:8787', viewport: { width: 320, height: 600 },
    locale: 'en', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const release = Promise.withResolvers<void>();
  try {
    const page = await context.newPage();
    await page.route('**/docs/en/search.json', async route => {
      await release.promise;
      await route.continue();
    });
    await page.goto('/docs/en');
    const query = page.getByRole('searchbox');
    await expect(page.locator('.home > .page-heading + .inline-search')).toBeVisible();
    await page.keyboard.press('Control+k');
    await expect(query).toBeFocused();
    await expect(page.locator('.inline-search .find')).toHaveCSS('outline-style', 'none');
    await expect(query).toHaveCSS('outline-style', 'none');
    await query.fill('Markdown');
    await expectImeKey(query, 'Escape');
    await expectImeKey(query, 'Enter');
    await expect(query).toHaveValue('Markdown');
    await query.press('ArrowDown');
    release.resolve();
    const first = page.locator('#hits a').first();
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(query).toBeFocused();
    await expect(query).toHaveValue('');
    await query.fill('Lingfern');
    await query.press('ArrowDown');
    await expect(first).toBeFocused();
    await page.reload();
    await expect(query).toHaveValue('');
    await expect(page.locator('#index-content')).toBeVisible();
    await expect(first).toHaveCount(0);
  } finally { release.resolve(); await context.close(); }
});

for (const engine of ['chromium', 'webkit']) test(`document tools handle rapid dismissal, motion changes and RTL zoom in ${engine}`, async ({ browser }) => {
  const instance = engine === 'webkit' ? await webkit.launch({ channel: '' }) : browser;
  const context = await instance.newContext({
    baseURL: 'http://127.0.0.1:8787', viewport: { width: 390, height: 790 },
    locale: 'ar', hasTouch: true, reducedMotion: 'no-preference', serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await page.goto('/docs/ar/companion#steps');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('ol#steps')).toBeInViewport();
    await expect(page.locator('#check')).toHaveCount(1);
    await expect(page.locator('.article-head .docs-intro')).toHaveText((await page.locator('meta[name=description]').getAttribute('content'))!);
    await expect(page.locator('.article-head p:not(.docs-intro),.inline-toc,.toc')).toHaveCount(0);
    await expect(page.locator('#steps a').first()).toHaveCSS('text-decoration-line', 'none');
    const trigger = page.locator('[data-drawer]');
    const drawer = page.locator('#drawer');
    await trigger.tap();
    await expect(drawer).toHaveCSS('animation-name', 'modal-in');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.tap();
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveCSS('animation-name', 'none');
    await drawer.locator('form button').tap();
    await expect(drawer).toBeHidden();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const query = page.getByRole('searchbox');
    await page.locator('[data-search]').tap();
    await query.fill('Markdown');
    await query.press('ArrowDown');
    await expect(page.locator('#hits a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await expect(query).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.locator('.screenshot').tap();
    const image = page.locator('.zoom figure img');
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth > img.width)).toBe(true);
    await page.locator('.zoom figure button').tap();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => {
      const frame = img.closest('figure')!;
      return img.width === img.naturalWidth && img.height === img.naturalHeight &&
        Math.abs(Math.abs(frame.scrollLeft) - (frame.scrollWidth - frame.clientWidth) / 2) < 8;
    })).toBe(true);
    await page.locator('.zoom form button').tap();
    await expect(page.locator('.screenshot')).toBeFocused();
    await page.goto('/docs/ar/credits');
    const y = await page.evaluate(() => { window.scrollTo(0, 480); return scrollY; });
    // Locator.tap() may pre-scroll a sticky button into the scroll padding.
    const button = (await trigger.boundingBox())!;
    await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
    const current = page.locator('#catalogue a[aria-current="page"]');
    await expect(current).toBeInViewport({ ratio: .95 });
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await page.setViewportSize({ width: 1232, height: 720 });
    await expect(drawer).toBeHidden();
    await expect(current).toBeInViewport({ ratio: .95 });
  } finally {
    await context.close();
    if (instance !== browser) await instance.close();
  }
});

for (const width of [390, 1440]) test(`restoring controls keep their first visible appearance at ${width}px`, async ({ browser }) => {
  const page = await browser.newPage({
    baseURL: 'http://127.0.0.1:8787', viewport: { width, height: 880 },
    locale: 'zh-CN', colorScheme: 'dark', serviceWorkers: 'block',
  });
  try {
    const controls: Record<string, string[]> = {
      '/settings': ['.backup-profile-row .setting-trigger', '.profile-backup .offline-remove'],
      '/settings/growth': ['.growth-create > .growth-actions:last-child button:first-child', '.growth-create > .growth-actions:last-child button:last-child'],
      '/library/trees': ['.tree-style-trigger', '.tree-resources-trigger', '.tree-node-actions button:first-child'],
      '/library/ipa': ['.ipa-view-switch button:first-child', '.ipa-entry .ipa-symbol'],
      '/writing': ['.writing-documents-trigger', '.writing-file-trigger', '.writing-editor-toolbar .writing-agent-trigger'],
    };
    await page.addInitScript(byPath => {
      const selectors = byPath[location.pathname];
      if (!selectors) return;
      const frames = selectors.map(() => new Set<string>());
      let running = true;
      const sample = () => {
        if (!running) return;
        selectors.forEach((selector, index) => {
          const button = document.querySelector<HTMLButtonElement>(selector);
          if (!button?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
          const style = getComputedStyle(button);
          frames[index].add([style.opacity, style.color, style.backgroundColor].join('/'));
        });
        requestAnimationFrame(sample);
      };
      Reflect.set(window, 'finishControls', () => {
        running = false;
        return frames.map(states => [...states]);
      });
      requestAnimationFrame(sample);
    }, controls);
    for (const [path, selectors] of Object.entries(controls)) {
      await page.goto(path);
      if (path === '/settings/growth') {
        await page.locator('[data-tab=create]').click();
        await page.mouse.move(0, 0);
      }
      for (const selector of selectors) await expect(page.locator(selector).first()).toBeEnabled();
      // Include the end of the normal colour transition in the sample.
      await page.waitForTimeout(250);
      const frames = await page.evaluate(() => Reflect.get(window, 'finishControls')() as string[][]);
      frames.forEach((states, index) => expect(states, selectors[index]).toHaveLength(1));
    }
  } finally { await page.close(); }
});
