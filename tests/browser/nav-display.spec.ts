import { expect, test, type Locator } from '@playwright/test';
import { selectPicker } from './picker';

async function expectNoNavStrokes(links: Locator) {
  const generated = await links.evaluateAll(items => items.flatMap(link => {
    const parts = [link, ...link.querySelectorAll('.nav-label')];
    return parts.flatMap(part => ['::before', '::after'].filter(pseudo => !['none', 'normal'].includes(getComputedStyle(part, pseudo).content)));
  }));
  expect(generated).toEqual([]);
}

test('enlarged navigation labels stay inside their targets and clear the last row', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/settings');
  await selectPicker(page, '移动端导航', 'text');
  await selectPicker(page, '语言', 'de');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const nav = page.locator('#root>.mobile-nav');
  for (const link of await nav.getByRole('link').all()) {
    const bounds = (await link.boundingBox())!;
    const label = (await link.locator('.nav-label').boundingBox())!;
    expect(label.x).toBeGreaterThanOrEqual(bounds.x - .5);
    expect(label.x + label.width).toBeLessThanOrEqual(bounds.x + bounds.width + .5);
  }
  const height = (await nav.boundingBox())!.height;
  expect(height).toBeGreaterThan(64);
  await expect(page.locator('html')).toHaveCSS('scroll-padding-bottom', `${Math.round(height) + 20}px`);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastRow = (await page.locator('.settings-about-link').boundingBox())!;
  expect(lastRow.y + lastRow.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);
  await nav.locator('[href="/library"]').press('Enter');
  await expect(nav.locator('[aria-current]')).toHaveAttribute('href', '/library');
});

for (const reduced of [false, true]) test(`navigation keeps selection, hover and keyboard feedback without strokes (reduced preferences: ${reduced})`, async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  if (reduced) await cdp.send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-transparency', value: 'reduce' },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ] });
  await page.goto('/progress');
  const expectHighlight = async (link: Locator) => {
    const alpha = await link.evaluate(async el => {
      await Promise.allSettled(el.getAnimations().map(animation => animation.finished));
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.fillStyle = getComputedStyle(el).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[3];
    });
    expect(alpha).toBeGreaterThan(0);
    if (reduced) expect(alpha).toBe(255);
    else expect(alpha).toBeLessThan(255);
  };
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const nav = page.locator(width < 768 ? '#root>.mobile-nav' : '#root .desktop-nav');
    const current = nav.locator('[aria-current]');
    const other = nav.locator('a[href="/library"]');
    await expect(current).toHaveAttribute('href', '/today');
    await expect(nav.getByRole('link')).toHaveCount(4);
    await page.mouse.move(0, 0);
    const idle = await other.evaluate(el => getComputedStyle(el).backgroundColor);
    await expect.poll(() => current.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(idle);
    await expectHighlight(current);
    await expectNoNavStrokes(nav.getByRole('link'));
    await current.hover();
    await expectNoNavStrokes(current);
    await other.hover();
    await expect.poll(() => other.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(idle);
    await expectHighlight(other);
    await expectNoNavStrokes(other);
    await page.mouse.move(0, 0);
    await current.focus();
    await page.keyboard.press('Tab');
    await expect(other).toBeFocused();
    await expect(other).toHaveCSS('outline-style', 'solid');
    await expectHighlight(other);
    await expect(other).toHaveCSS('text-decoration-line', 'none');
    expect(await other.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThan(0);
    await expectNoNavStrokes(other);
    if (reduced) {
      const bar = width < 768 ? nav : page.locator('#root>header');
      expect(await bar.evaluate(el => getComputedStyle(el, '::before').backdropFilter)).toBe('none');
    }
  }
  await cdp.detach();
});

for (const width of [1280, 390]) test(`navigation retargets the highlight without moving hit areas at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 812 });
  await page.goto('/settings');
  const nav = page.locator(width < 768 ? '#root>.mobile-nav' : '#root .desktop-nav');
  const library = nav.locator('[href="/library"]'), today = nav.locator('[href="/today"]');
  const label = library.locator('.nav-label');
  const area = await library.boundingBox();
  await library.hover();
  await expect(label).toHaveCSS('scale', '1.04');
  await page.mouse.down();
  await expect(label).toHaveCSS('scale', '0.96');
  expect(await library.boundingBox()).toEqual(area);

  // Freeze each slide in flight so a slow test runner can still interrupt it.
  const layer = nav.locator('.nav-highlight');
  const probe = await layer.evaluateHandle(el => {
    const observer = new MutationObserver(() => {
      const [slide] = el.getAnimations();
      if (!slide) return;
      slide.pause();
      slide.currentTime = 50;
    });
    observer.observe(el.parentElement!, { attributes: true, attributeFilter: ['data-sliding'] });
    return observer;
  });
  await page.mouse.up();
  await expect(library).toHaveAttribute('aria-current', 'page');
  const midway = (await layer.boundingBox())!;
  expect(midway.x).toBeGreaterThan(area!.x);
  expect(midway.x).toBeLessThan((await nav.locator('[href="/settings"]').boundingBox())!.x);
  await today.click();
  await expect(today).toHaveAttribute('aria-current', 'page');
  const [start, end] = await layer.evaluate(el => {
    const [slide] = el.getAnimations();
    const effect = slide.effect as KeyframeEffect;
    const at = (time: number) => {
      slide.currentTime = time;
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    };
    const boxes = [at(0), at(Number(effect.getTiming().duration))];
    slide.play();
    return boxes;
  });
  const target = (await today.boundingBox())!;
  for (const key of ['x','y','width','height'] as const) {
    expect(Math.abs(start[key]-midway[key])).toBeLessThan(.5);
    expect(Math.abs(end[key]-target[key])).toBeLessThan(.5);
  }
  await expect(nav).not.toHaveAttribute('data-sliding');
  await expect(today).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  const selectedColor = await today.evaluate(el => getComputedStyle(el).color);
  const writing = nav.locator('[href="/writing"]');
  await writing.click();
  await expect(nav).toHaveAttribute('data-sliding', '/writing');
  await expect(writing).toHaveCSS('color', selectedColor);
  await expect(today).toHaveAttribute('aria-current', 'page');
  await today.click();
  await expect(nav).not.toHaveAttribute('data-sliding');
  await expect(page).toHaveURL(/\/today$/);

  await library.click();
  await expect(nav).toHaveAttribute('data-sliding', '/library');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(nav).not.toHaveAttribute('data-sliding');
  expect(await layer.evaluate(el => el.getAnimations().length)).toBe(0);
  await probe.evaluate(observer => observer.disconnect());
  await library.hover();
  await expect(label).toHaveCSS('scale', 'none');
  await today.click();
  await expect(today).toHaveAttribute('aria-current', 'page');
  await expect(nav).not.toHaveAttribute('data-sliding');
});

test('mobile tab taps keep a single highlight and readable content in both directions', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en', colorScheme: 'dark', isMobile: true, hasTouch: true });
  try {
    await page.goto('/settings');
    const nav = page.locator('#root>.mobile-nav:not([data-pending])');
    await selectPicker(page, 'Mobile navigation', 'text');
    await expect(nav).toHaveAttribute('data-display', 'text');
    const boxes = () => nav.locator('a').evaluateAll(links => links.map(link => link.getBoundingClientRect().toJSON()));
    const before = await boxes();
    const cdp = await page.context().newCDPSession(page);
    const link = nav.locator('a[href="/library"]');
    const box = (await link.boundingBox())!;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width/2, y: box.y + box.height/2 }] });
    await expect(link).toHaveAttribute('data-touch-active', '');
    await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.library-page')).toHaveCSS('animation-name', 'tab-back');
    expect(await boxes()).toEqual(before);
    await nav.locator('a[href="/settings"]').tap();
    await expect(page.locator('.settings-page')).toHaveCSS('animation-name', 'tab-forward');
    await expect(nav).not.toHaveAttribute('data-sliding');
    expect(await boxes()).toEqual(before);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await link.tap();
    await expect(page.locator('.library-page')).toHaveCSS('animation-name', 'none');
    await expect(nav).not.toHaveAttribute('data-sliding');
  } finally { await page.close(); }
});

test('introduction previews and real 404 navigation share the stroke-free links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 812 });
    const selector = width < 768 ? '.mobile-nav' : '.desktop-nav';
    await page.goto('/introduction');
    const preview = page.locator(`.welcome-card[data-current=true] ${selector}`);
    await expect(preview.locator('[aria-current]')).toBeVisible();
    await expect(preview.getByRole('link')).toHaveCount(4);
    await expectNoNavStrokes(preview.getByRole('link'));
    const response = await page.goto('http://127.0.0.1:8787/missing-page');
    expect(response?.status()).toBe(404);
    const missing = page.locator(selector);
    await expect(missing.getByRole('link')).toHaveCount(4);
    await missing.locator('a[href="/library"]').hover();
    await expectNoNavStrokes(missing.getByRole('link'));
  }
});

for (const [locale, theme, width] of [['zh-Hans', 'dark', 375], ['en', 'light', 1440], ['zh-Hant', 'light', 320]] as const) test(`header logo stays static during touch: ${locale}/${theme}/${width}`, async ({ page, context }) => {
  await page.setViewportSize({ width, height: 812 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  const logo = page.locator(`#root>header>.${width < 768 ? 'mobile-brand' : 'home-mark'}`);
  await expect(logo).toHaveAccessibleName('Lingfern');
  await expect(logo.locator('.brand-symbol')).toHaveAttribute('aria-hidden', 'true');
  const idle = await logo.evaluate(el => getComputedStyle(el).backgroundColor), box = (await logo.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(page.locator('html')).toHaveAttribute('data-touch-input', '');
  await expect(logo).toHaveAttribute('data-touch-active', '');
  await expect(logo).toHaveCSS('background-color', idle);
  await expect(logo).toHaveCSS('transform', 'none');
  expect(await logo.boundingBox()).toEqual(box);
  await page.screenshot({ path: `output/playwright/header-logo-touch-${width}-${locale}.png` });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await cdp.detach();
  await expect(page).toHaveURL(/\/settings$/);
  await logo.focus(); await logo.press('Tab'); await page.keyboard.press('Shift+Tab');
  await expect(logo).toBeFocused(); await expect(logo).toHaveCSS('text-decoration-line', 'underline');
  await expect(page.locator('html')).not.toHaveAttribute('data-touch-input');
  await logo.hover(); await expect(logo).toHaveCSS('transform', 'matrix(1.025, 0, 0, 1.025, 0, 0)');
  await logo.press('Enter'); await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: locale === 'en' ? 'Today' : '今日', exact: true })).toBeVisible();
});

test('desktop and mobile navigation display modes are independent and persist', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/settings');
  const desktop = page.locator('.desktop-nav');
  const mobile = page.locator('.mobile-nav');
  await expect(desktop).toHaveAttribute('data-display', 'text');
  await expect(mobile).toHaveAttribute('data-display', 'both');
  for (const [mode, text, icons] of [['icon', 0, 4], ['both', 4, 4], ['text', 4, 0]] as const) {
    await selectPicker(page, '桌面端导航', mode);
    await expect(desktop).toHaveAttribute('data-display', mode);
    await expect(desktop.locator('.nav-label:visible')).toHaveCount(text);
    await expect(desktop.locator('svg:visible')).toHaveCount(icons);
  }
  await selectPicker(page, '桌面端导航', 'both');
  await expect(page.getByRole('button', { name: '桌面端导航' })).toHaveAttribute('data-value', 'both');
  await page.addInitScript(() => {
    const firstVisibleModes: Record<string, string> = {};
    Object.assign(window, { firstVisibleModes });
    const sample = () => {
      for (const selector of ['.desktop-nav', '.mobile-nav']) {
        const nav = document.querySelector<HTMLElement>(selector);
        if (nav?.getClientRects().length && getComputedStyle(nav).visibility === 'visible') firstVisibleModes[selector] ??= nav.dataset.display!;
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const firstVisibleMode = (selector: string) => page.evaluate(key => (window as unknown as { firstVisibleModes: Record<string, string> }).firstVisibleModes[key], selector);
  await page.reload();
  await expect(desktop).toHaveAttribute('data-display', 'both');
  await expect.poll(() => firstVisibleMode('.desktop-nav')).toBe('both');

  await page.setViewportSize({ width: 320, height: 640 });
  for (const [mode, text, icons] of [['text', 4, 0], ['icon', 0, 4], ['both', 4, 4]] as const) {
    await selectPicker(page, '移动端导航', mode);
    await expect(mobile).toHaveAttribute('data-display', mode);
    await expect(mobile).toHaveCSS('contain', 'paint');
    expect(await mobile.evaluate(el => getComputedStyle(el, '::before').zIndex)).toBe('0');
    await expect(mobile.locator('.nav-label:visible')).toHaveCount(text);
    await expect(mobile.locator('svg:visible')).toHaveCount(icons);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await selectPicker(page, '移动端导航', 'icon');
  await expect(page.getByRole('button', { name: '移动端导航' })).toHaveAttribute('data-value', 'icon');
  await page.reload();
  await expect(mobile).toHaveAttribute('data-display', 'icon');
  await expect.poll(() => firstVisibleMode('.mobile-nav')).toBe('icon');
  await expect(desktop).toHaveAttribute('data-display', 'both');
  for (const label of ['今日', '资料库', '写作', '设置']) await expect(mobile.getByRole('link', { name: label })).toBeAttached();
  await mobile.getByRole('link', { name: '今日' }).click();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.goto('/settings');
  await selectPicker(page, '语言', 'en');
  await expect(page.getByRole('button', { name: 'Language' })).toHaveAttribute('data-value', 'en');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(desktop).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({ width: 320, height: 640 });
  await selectPicker(page, 'Language', 'zh-Hant');
  await expect(page.getByRole('button', { name: '語言' })).toHaveAttribute('data-value', 'zh-Hant');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('mobile controls suppress native tap flashes and retain keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ['/today', '/library', '/settings', '/library/dictionary', '/library/ipa', '/library/grammar']) {
    await page.goto(path);
    await expect(page.locator('.mobile-nav')).toBeVisible();
    const controls = page.locator('a:visible,button:visible,label:visible,input:visible,summary:visible');
    expect(await controls.count()).toBeGreaterThan(0);
    expect(await controls.evaluateAll(items => items.every(item => getComputedStyle(item).getPropertyValue('-webkit-tap-highlight-color') === 'rgba(0, 0, 0, 0)'))).toBe(true);
  }
  const link = page.locator('.mobile-nav a').first();
  await link.focus();
  await expect(link).toBeFocused();
  expect(await link.evaluate(item => getComputedStyle(item).outlineStyle)).toBe('solid');
});

test('mobile navigation stays at the bottom through transient browser-bar heights and rapid scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ['/library', '/today', '/settings']) {
    await page.goto(path);
    await expect(page.locator('.mobile-nav')).toBeVisible();
    const errors = await page.evaluate(async () => {
      const viewport = window.visualViewport!;
      const errors: number[] = [];
      try {
        for (const inset of [56, 0, 32, 0, 56, 0]) {
          Object.defineProperty(viewport, 'height', { configurable: true, value: innerHeight - inset });
          viewport.dispatchEvent(new Event('scroll'));
          scrollTo(0, inset ? document.documentElement.scrollHeight : 0);
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          errors.push(Math.abs(document.querySelector('.mobile-nav')!.getBoundingClientRect().bottom - innerHeight), Math.abs(document.querySelector('#root>header')!.getBoundingClientRect().top));
        }
      } finally {
        Reflect.deleteProperty(viewport, 'height');
        viewport.dispatchEvent(new Event('resize'));
      }
      return errors;
    });
    expect(Math.max(...errors)).toBeLessThanOrEqual(1);
  }
  await page.goto('/library');
  const search = page.locator('.offline-search textarea');
  await search.focus();
  await expect(page.locator('.mobile-nav')).toHaveCSS('position', 'fixed');
  await search.blur();
  await expect(page.locator('.mobile-nav')).toHaveCSS('position', 'fixed');
  await page.locator('.package-row:visible input[type=checkbox]').first().focus();
  await expect(page.locator('.mobile-nav')).toHaveCSS('position', 'fixed');
  await page.setViewportSize({ width: 375, height: 480 });
  await expect(page.locator('.mobile-nav')).toHaveCSS('position', 'fixed');
  expect(await page.locator('.mobile-nav a').evaluateAll(items => items.every(item => item.getBoundingClientRect().height >= 44))).toBe(true);
});

test.describe('fixed navigation inertia', () => {
  test.use({ hasTouch: true });
  test('top and bottom bars stay on viewport edges through native swipes, wheel bursts and zoom', async ({ page }) => {
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 812 }); await page.goto('/settings');
      const header = page.locator('#root>header'); await expect(header).toHaveCSS('position', 'fixed');
      await expect(page.locator('.profile-backup')).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(80);
      await page.evaluate(() => {
        const rows: { scroll: number; top: number; bottom: number }[] = [];
        let running = true;
        const sample = () => { const nav = document.querySelector<HTMLElement>('.mobile-nav')!; rows.push({ scroll: scrollY, top: Math.abs(document.querySelector('#root>header')!.getBoundingClientRect().top), bottom: getComputedStyle(nav).display === 'none' ? 0 : Math.abs(nav.getBoundingClientRect().bottom - innerHeight) }); if (running) requestAnimationFrame(sample); };
        sample(); (window as unknown as { stopBarSample: () => unknown }).stopBarSample = () => { running = false; return rows; };
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 20, y: 680 }] });
      for (const y of [600, 500, 400, 300, 180]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 20, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.mouse.wheel(0, 500); await page.mouse.wheel(0, -300);
      await page.evaluate(() => new Promise<void>(resolve => { let left = 30; const frame = () => --left ? requestAnimationFrame(frame) : resolve(); requestAnimationFrame(frame); }));
      const rows = await page.evaluate(() => (window as unknown as { stopBarSample: () => { scroll: number; top: number; bottom: number }[] }).stopBarSample());
      expect(Math.max(...rows.map(row => row.scroll))).toBeGreaterThan(80);
      expect(Math.max(...rows.map(row => Math.max(row.top, row.bottom)))).toBeLessThanOrEqual(1);
      await page.evaluate(() => document.documentElement.style.fontSize = '200%');
      await expect.poll(() => page.locator('#root').evaluate(el => parseFloat(getComputedStyle(el).paddingTop) - document.querySelector('#root>header')!.getBoundingClientRect().height)).toBeGreaterThanOrEqual(-1);
      expect(await header.locator('a:visible').evaluateAll(items => items.every(el => el.getBoundingClientRect().height >= 44))).toBe(true);
      await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded();
      await expect(header).toHaveCSS('position', 'fixed');
      await test.info().attach(`fixed-bars-${width}`, { body: JSON.stringify(rows), contentType: 'application/json' }); await cdp.detach();
    }
  });
});

for (const [locale, theme, width] of [['zh-Hans', 'light', 375], ['en', 'dark', 767], ['ar', 'dark', 320]] as const) test(`mobile icons lift and highlight for mouse hover: ${locale}/${theme}`, async ({ page, context }, info) => {
  await page.setViewportSize({ width, height: 812 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  const link = page.locator('.mobile-nav a[href="/library"]'), icon = link.locator('svg');
  const height = () => icon.evaluate(el => { const value = getComputedStyle(el).transform; return value === 'none' ? 0 : new DOMMatrixReadOnly(value).m42; });
  await page.mouse.move(0, 0); await expect(icon).toHaveCSS('transform', 'none');
  const before = (await link.boundingBox())!;
  const idle = await link.evaluate(el => getComputedStyle(el).backgroundColor);
  const selected = page.locator('.mobile-nav a[aria-current]');
  await selected.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const selectedBackground = await selected.evaluate(el => getComputedStyle(el).backgroundColor);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: before.x + before.width / 2, y: before.y + before.height / 2 }] });
  await expect(link).toHaveAttribute('data-touch-active', '');
  await link.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const touchBackground = await link.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(touchBackground).not.toBe(idle);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await cdp.detach();
  await expect(link).not.toHaveAttribute('data-touch-active'); await expect(link).toHaveCSS('background-color', idle);
  await link.hover(); await expect.poll(height).toBeCloseTo(-2, 1);
  await expect(link).toHaveCSS('background-color', touchBackground);
  const hovered = (await link.boundingBox())!;
  expect(hovered).toEqual(before); expect(hovered.width).toBeGreaterThanOrEqual(44); expect(hovered.height).toBeGreaterThanOrEqual(44);
  await page.locator('.mobile-nav').screenshot({ path: info.outputPath('mouse-nav-lift.png') });
  await page.mouse.move(0, 0); await expect(icon).toHaveCSS('transform', 'none');
  await expect(link).toHaveCSS('background-color', idle);
  await selected.hover(); await expect(selected).toHaveCSS('background-color', selectedBackground);
  await page.mouse.move(0, 0);
  await link.focus(); await link.press('Tab'); await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused(); await expect.poll(height).toBeCloseTo(-2, 1);
  await link.blur(); await expect(icon).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await link.hover(); await expect(icon).toHaveCSS('transform', 'none');
  await expect(link).toHaveCSS('background-color', touchBackground);
  await page.mouse.move(0, 0); await link.focus(); await link.press('Tab'); await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused(); await expect(icon).toHaveCSS('transform', 'none');
  await link.press('Enter'); await expect(page).toHaveURL(/\/library$/);
  await expect(page.locator('.mobile-nav a[aria-current]')).toHaveAttribute('href', '/library');
});
