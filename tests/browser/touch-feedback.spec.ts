import { expect, test, type Locator } from '@playwright/test';
import { selectPicker } from './picker';
import { readFileSync } from 'node:fs';

async function readyForTouch(control: Locator) {
  await control.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await control.click({ trial: true });
}

test('About contact links match mouse hover while touched', async ({ page, browser }) => {
  await page.goto('/settings/about');
  const mouseLink = page.locator('.about-links a').first();
  await mouseLink.hover();
  await expect(mouseLink).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 3, 0)');
  const hover = await mouseLink.evaluate(el => getComputedStyle(el).color);

  const touch = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    const mobile = await touch.newPage();
    await mobile.goto(page.url());
    const links = mobile.locator('.about-links a');
    await expect(links).toHaveCount(3);
    await mobile.locator('.about-links').evaluate(el => el.addEventListener('click', event => event.preventDefault()));
    const cdp = await touch.newCDPSession(mobile);
    for (const link of await links.all()) {
      await readyForTouch(link);
      // Trial clicks move the mouse even in a context that also supports touch.
      await mobile.mouse.move(0, 0);
      const idle = await link.evaluate(el => getComputedStyle(el.parentElement!).color);
      await expect(link).toHaveCSS('color', idle);
      expect(idle).not.toBe(hover);
      const { x, y, width, height } = (await link.boundingBox())!;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
      await expect(link).toHaveAttribute('data-touch-active', '');
      await expect(link).toHaveCSS('color', hover);
      await expect(link).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 3, 0)');
      await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(link).not.toHaveAttribute('data-touch-active');
      await expect(link).toHaveCSS('color', idle);
      await expect(link).toHaveCSS('transform', 'none');
    }
    await links.first().press('Tab');
    await mobile.keyboard.press('Shift+Tab');
    await expect(links.first()).toBeFocused();
    await expect(links.first()).toHaveCSS('outline-width', '2px');
  } finally {
    await touch.close();
  }
});

test('reference links, bookmark stars and back arrows match mouse feedback on touch', async ({ page, browser }) => {
  const touch = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    const mobile = await touch.newPage();
    const cdp = await touch.newCDPSession(mobile);
    for (const [route, selectors] of [
      ['/library/dictionary', ['.dictionary-bookmarks', '.dictionary-results .sense-star']],
      ['/library/grammar', ['.online-lookup-links a']],
      ['/library/ipa', ['.ipa-official-link']],
      ['/settings/about', ['.about-credits a', '.about-back']],
      ['/library/history', ['.records-back']],
      ['/progress', ['.records-back']],
    ] as const) {
      await page.goto(route);
      await mobile.goto(page.url());
      if (route === '/library/dictionary') {
        for (const view of [page, mobile]) {
          await view.locator('#dictionary-query').fill('apple');
          await view.locator('#dictionary-query').press('Enter');
        }
      }
      for (const selector of selectors) {
        const mouse = page.locator(selector).first();
        const finger = mobile.locator(selector).first();
        const appearance = (link: Locator) => link.evaluate(el => {
          const style = getComputedStyle(el);
          return [style.color, style.backgroundColor, style.transform, style.textDecorationLine, style.textDecorationThickness];
        });
        await finger.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await expect(finger).toBeInViewport();
        const idle = await appearance(finger);
        const { x, y, width, height } = (await finger.boundingBox())!;
        await mouse.hover();
        await mouse.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
        const hover = await appearance(mouse);
        expect(hover).not.toEqual(idle);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
        await expect(finger).toHaveAttribute('data-touch-active', '');
        await expect.poll(() => appearance(finger)).toEqual(hover);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect(finger).not.toHaveAttribute('data-touch-active');
        await expect.poll(() => appearance(finger)).toEqual(idle);
      }
    }
  } finally {
    await touch.close();
  }
});

test('daily quote credits retain desktop text feedback without a background', async ({ page }) => {
  await page.goto('/today');
  const link = page.locator('.daily-quote-credit a').first();
  await expect(link).toBeVisible();
  const idle = await link.evaluate(el => getComputedStyle(el).color);
  await link.hover();
  await expect(link).not.toHaveCSS('color', idle);
  await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.mouse.move(0, 0);
  await expect(link).toHaveCSS('color', idle);
  await link.press('Tab'); await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
});

for (const [locale, theme] of [['zh-Hans', 'light'], ['en', 'dark'], ['ar', 'dark']] as const) test(`Test keeps its desktop feedback during touch and keyboard focus: ${locale}/${theme}`, async ({ browser }, info) => {
  let desktopColor = '', desktopIdle = '';
  for (const hasTouch of [false, true]) {
    const context = await browser.newContext({ baseURL: info.project.use.baseURL, locale, colorScheme: theme, hasTouch, viewport: { width: hasTouch ? 390 : 1440, height: 900 } });
    const page = await context.newPage(); await page.goto('/today');
    await page.evaluate(async ({ fixture, locale }) => {
      const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
      mountTaskDetail({ lesson: fixture, locale, profileId: 'local-guest', action: 'Practice', available: true, busy: false, startError: '', onStart: async () => {}, onCheck: async () => {}, onClose: () => {} });
    }, { fixture: JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')), locale });
    const control = page.locator('.task-detail [data-mode=test]');
    await expect(control).toBeEnabled(); await control.scrollIntoViewIfNeeded();
    const idle = await control.evaluate(el => getComputedStyle(el).backgroundColor), box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    if (!hasTouch) {
      desktopIdle = idle;
      desktopColor = await control.evaluate(el => { const probe = document.createElement('span'); probe.style.background = getComputedStyle(el).getPropertyValue('--button-hover'); document.body.appendChild(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; });
      await control.hover(); await expect(control).toHaveCSS('background-color', desktopColor);
      await page.mouse.down(); await expect(control).toHaveCSS('background-color', desktopColor); await page.mouse.up();
      await page.screenshot({ path: info.outputPath(`test-desktop-${locale}-${theme}.png`) });
      await page.mouse.move(0, 0);
    } else {
      expect(idle).toBe(desktopIdle);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await expect(control).toHaveAttribute('data-touch-active', '');
      await expect(control).toHaveCSS('background-color', desktopColor);
      await page.screenshot({ path: info.outputPath(`test-touch-${locale}-${theme}.png`) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await expect(control).not.toHaveAttribute('data-touch-active'); await expect(control).toHaveCSS('background-color', idle);
      await cdp.detach();
    }
    await control.press('Tab'); await page.keyboard.press('Shift+Tab');
    await expect(control).toBeFocused(); await expect(control).toHaveCSS('text-decoration-line', 'none');
    await expect(control).toHaveCSS('background-color', desktopColor);
    await context.close();
  }
});

test.describe('touch feedback', () => {
  test.use({ hasTouch: true });
  test('short calendar links keep a full touch target in Today and the introduction', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime('2026-01-01T12:00:00');
    for (const path of ['/today', '/introduction']) {
      await page.goto(path);
      const event = page.locator('.daily-quote-event a');
      await expect(event).toHaveText('新年');
      const box = (await event.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('daily quote text feedback clears on release, cancellation and scrolling without a background', async ({ page, context }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/today');
    const links = page.locator('.daily-quote-credit a');
    await expect(links.first()).toBeVisible();
    await page.locator('.daily-quote').evaluate(el => el.addEventListener('click', event => {
      if ((event.target as Element).closest('a')) event.preventDefault();
    }));
    const cdp = await context.newCDPSession(page);
    for (const link of await links.all()) {
      for (const end of ['touchEnd', 'touchCancel', 'scroll'] as const) {
        await readyForTouch(link);
        const idle = await link.evaluate(el => getComputedStyle(el.parentElement!).color), box = (await link.boundingBox())!;
        const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        await expect(link).toHaveAttribute('data-touch-active', '');
        await expect(link).not.toHaveCSS('color', idle);
        await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        if (end === 'scroll') {
          await page.screenshot({ path: info.outputPath('daily-quote-credit-touch.png') });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y - 30 }] });
          await expect(link).not.toHaveAttribute('data-touch-active');
        }
        await cdp.send('Input.dispatchTouchEvent', { type: end === 'touchEnd' ? 'touchEnd' : 'touchCancel', touchPoints: [] });
        await expect(link).not.toHaveAttribute('data-touch-active');
        await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(link).toHaveCSS('color', idle);
      }
    }
    await cdp.detach();
    const link = links.first();
    await link.press('Tab'); await page.keyboard.press('Shift+Tab');
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('text-decoration-line', 'underline');
  });
  test('primary links and both History buttons use their desktop colours during touch contact', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.route('**/api/session', route => route.fulfill({ json: { account: null, syncAvailable: false } }));
    const cdp = await context.newCDPSession(page);
    for (const [path, selector, token] of [['/settings', '.github-connect:not(:disabled)', '--primary-hover'], ['/today', '.practice-section-heading .records-link', '--button-hover'], ['/library', '.library-history-entry .records-link', '--button-hover']]) {
      await page.goto(path);
      const control = page.locator(selector).first();
      await expect(control).toBeVisible(); await control.scrollIntoViewIfNeeded();
      const expected = await control.evaluate((element, token) => { const sample = document.createElement('span'); sample.style.backgroundColor = getComputedStyle(element).getPropertyValue(token); document.body.appendChild(sample); const color = getComputedStyle(sample).backgroundColor; sample.remove(); return color; }, token);
      const idle = await control.evaluate(element => getComputedStyle(element).backgroundColor), box = (await control.boundingBox())!;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await expect(control).toHaveAttribute('data-touch-active', '');
      await expect.poll(() => control.evaluate(element => getComputedStyle(element).backgroundColor)).toBe(expected);
      expect(expected).not.toBe(idle);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await expect(control).not.toHaveAttribute('data-touch-active');
      await expect.poll(() => control.evaluate(element => getComputedStyle(element).backgroundColor)).toBe(idle);
    }
    await cdp.detach();
  });
  for (const [width, locale, theme] of [[375, 'zh-Hans', 'light'], [1440, 'en', 'dark'], [390, 'ar', 'dark']] as const) test(`practice settings and their topic pickers retain touch feedback while open: ${width}/${locale}/${theme}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
    await page.goto('/today');
    const chips = page.locator('.practice-card-topics .setting-trigger'), cdp = await context.newCDPSession(page);
    await expect(chips).toHaveCount(5);
    for (const chip of await chips.all()) {
      await readyForTouch(chip);
      // Trial clicks can leave a mouse hover in a touch-enabled context.
      await page.mouse.move(0, 0);
      const [idle, feedback] = await chip.evaluate(el => {
        const css = getComputedStyle(el), sample = document.createElement('span');
        sample.style.cssText = 'position: absolute; visibility: hidden';
        document.body.appendChild(sample);
        try {
          return ['--button-surface', '--button-hover'].map(token => {
            sample.style.backgroundColor = css.getPropertyValue(token);
            return getComputedStyle(sample).backgroundColor;
          });
        } finally {
          sample.remove();
        }
      });
      expect(idle).not.toBe(feedback);
      await expect(chip).toHaveCSS('background-color', idle);
      const box = (await chip.boundingBox())!;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await expect(chip).toHaveAttribute('data-touch-active', '');
      await expect(chip).toHaveCSS('background-color', feedback);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(chip).toHaveAttribute('aria-expanded', 'true'); await expect(chip).not.toHaveAttribute('data-touch-active');
      await expect(chip).toHaveCSS('background-color', feedback);
      await expect(chip).toHaveCSS('outline-style', 'none');
      await expect.poll(() => chip.locator('.setting-chevron').evaluate(el => getComputedStyle(el).translate)).toBe(locale === 'ar' ? '-2px' : '2px');
      const settings = page.locator('.practice-options-dialog'); await expect(settings).toBeVisible();
      await settings.locator('.setting-trigger').first().tap(); await expect(settings.getByRole('listbox')).toBeVisible();
      await settings.getByRole('listbox').getByRole('option').first().tap();
      await page.keyboard.press('Escape'); await expect(settings.getByRole('listbox')).toHaveCount(0);
      await page.keyboard.press('Escape'); await expect(settings).toHaveCount(0); await expect(chip).toHaveAttribute('aria-expanded', 'false');
      await expect(chip).toBeFocused();
    }
    await page.emulateMedia({ reducedMotion: 'reduce' }); await chips.first().tap();
    await expect(chips.first()).toHaveCSS('scale', 'none'); await expect(chips.first()).toHaveCSS('translate', 'none');
    await expect(page.locator('.practice-options-dialog')).toBeVisible(); await page.keyboard.press('Escape'); await cdp.detach();
  });
  for (const [width, locale, theme] of [[375, 'zh-Hans', 'light'], [900, 'en', 'dark'], [1440, 'ar', 'dark']] as const) test(`native touch shows and clears control feedback at ${width}/${locale}/${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
    const trigger = page.locator('.settings-language .setting-trigger');
    await readyForTouch(trigger);
    await page.mouse.move(0, 0);
    await trigger.evaluate(async element => {
      (element as HTMLElement).blur();
      await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {})));
    });
    const idle = await trigger.evaluate(el => ({ color: getComputedStyle(el).backgroundColor, width: el.getBoundingClientRect().width }));
    const cdp = await page.context().newCDPSession(page), box = (await trigger.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await expect.poll(() => trigger.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(idle.color);
    await expect(trigger).toHaveCSS('box-shadow', 'none');
    expect((await trigger.boundingBox())!.width).toBeCloseTo(idle.width, 1);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(trigger).not.toHaveAttribute('data-touch-active');
    await page.getByRole('listbox').locator(`[role=option][data-value="${locale}"]`).tap();
    await expect.poll(() => trigger.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(idle.color);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS('box-shadow', 'none');
    await trigger.press('Tab'); await page.keyboard.press('Shift+Tab');
    await expect(trigger).toHaveCSS('box-shadow', 'none');
    await expect.poll(() => trigger.evaluate(el => getComputedStyle(el.firstElementChild!).textDecorationLine)).toBe('underline');
    await test.info().attach('touch-control-state', { body: JSON.stringify({ width, locale, theme, idle }), contentType: 'application/json' });
    await cdp.detach();
  });

  test('wide touch task preview responds to actual touch and clears after release', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/today');
    await page.locator('.task-row').first().getByRole('button').tap();
    const dialog = page.locator('.task-detail'); await expect(dialog).toHaveCSS('opacity', '1');
    await expect(dialog).toHaveAttribute('data-blur', 'false');
    const body = dialog.locator('.task-detail-body'), box = (await body.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 50, y: box.y + 130 }] });
    await expect(dialog).toHaveAttribute('data-blur', 'true');
    await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(3px)');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(dialog).toHaveAttribute('data-blur', 'false');
    await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
    await page.mouse.move(box.x + 50, box.y + 130); await expect(dialog).toHaveAttribute('data-blur', 'true');
    await page.mouse.move(20, 300); await expect(dialog).toHaveAttribute('data-blur', 'false');
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await cdp.detach();
  });

  test('native scrolling and cancellation clear feedback without opening a picker', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/settings');
    const trigger = page.locator('.settings-language .setting-trigger');
    await readyForTouch(trigger);
    const box = (await trigger.boundingBox())!, point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await page.context().newCDPSession(page);
    for (const cancel of [false, true]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await expect(trigger).toHaveAttribute('data-touch-active', '');
      if (cancel) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      else {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y + 60 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      await expect(trigger).not.toHaveAttribute('data-touch-active'); await expect(page.getByRole('listbox')).toHaveCount(0);
    }
    await expect(page.locator('[data-touch-active]')).toHaveCount(0); await cdp.detach();
  });

  test('mobile navigation keeps a visible keyboard focus ring and suppresses it on touch', async ({ page, context }, info) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/settings');
    const library = page.locator('.mobile-nav a[href="/library"]');
    await expect(library).toBeVisible();
    await library.press('Tab'); await page.keyboard.press('Shift+Tab');
    await expect(library).toBeFocused();
    await expect(library).toHaveCSS('outline-width', '2px');
    const icon = library.locator('svg');
    const restingScale = await icon.evaluate(el => getComputedStyle(el).scale);
    const box = (await library.boundingBox())!, cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await expect(icon).toHaveCSS('scale', '0.91');
    await expect(icon).toHaveCSS('transform', 'none');
    await expect(library).toHaveCSS('outline-style', 'none');
    await page.screenshot({ path: info.outputPath('touch-navigation-no-ring.png') });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/\/library$/); await expect(library).toHaveCSS('outline-style', 'none');
    await expect(icon).toHaveCSS('transform', 'none');
    await expect(icon).toHaveCSS('scale', restingScale);
    await page.keyboard.press('Tab');
    const writing = page.locator('.mobile-nav a[href="/writing"]');
    await expect(writing).toBeFocused();
    await expect(writing).toHaveCSS('outline-width', '2px');
    await page.keyboard.press('Tab');
    await expect(page.locator('.mobile-nav a[href="/settings"]')).toBeFocused();
    await expect(page.locator('.mobile-nav a[href="/settings"]')).toHaveCSS('outline-width', '2px');
    await cdp.detach();
  });

  test('typing after touch focus keeps native text entry without restoring a bright ring', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/library/dictionary');
    const query = page.locator('#dictionary-query'); await query.tap(); await page.keyboard.type('dad');
    await expect(page.locator('html')).toHaveAttribute('data-touch-input', '');
    await expect(query).toBeFocused(); await expect(query).toHaveValue('dad');
    await expect(query).toHaveCSS('outline-style', 'none');
    await expect(query).toHaveCSS('box-shadow', 'none');
    await page.keyboard.press('Tab'); await expect(page.locator('html')).not.toHaveAttribute('data-touch-input');
  });

  test('touch feedback follows the contained control even when a label is renamed or reused', async ({ page }) => {
    await page.goto('/today');
    await expect(page.locator('.today-hero .fern')).toBeVisible();
    const errors = await page.evaluate(() => {
      const failed: string[] = [];
      for (const name of ['', 'writing-model-option', 'writing-context-option', 'option', 'future-upload']) {
        for (const type of ['radio', 'checkbox', 'file', 'text', 'number', 'range']) {
          const label = document.createElement('label'), input = document.createElement('input'), caption = document.createElement('span');
          label.className = name;
          input.type = type;
          label.appendChild(input);
          label.appendChild(caption);
          document.body.appendChild(label);
          const press = () => {
            caption.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: 'touch' }));
            const active = label.hasAttribute('data-touch-active');
            caption.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
            return active;
          };
          if (press() !== ['radio', 'checkbox', 'file'].includes(type)) failed.push(name + '/' + type);
          input.disabled = true;
          if (press()) failed.push(name + '/disabled ' + type);
          input.disabled = false;
          caption.appendChild(input);
          if (press()) failed.push(name + '/nested ' + type);
          input.remove();
          if (press()) failed.push(name + '/no input');
          label.remove();
        }
      }
      return failed;
    });
    expect(errors).toEqual([]);
  });

  test('touching resource labels keeps native selection and ignores disabled actions', async ({ page, context }) => {
    await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/library');
    const row = page.locator('.package-row').filter({ hasText: '英英词典' });
    await readyForTouch(row);
    const box = (await row.boundingBox())!, point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await context.newCDPSession(page);
    const idle = await row.evaluate(el => getComputedStyle(el).backgroundColor);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await expect(row).toHaveAttribute('data-touch-active', '');
    await expect(row).not.toHaveCSS('background-color', idle);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(row.locator('input')).toBeChecked(); await expect(row).not.toHaveAttribute('data-touch-active');
    await expect(row).toHaveCSS('background-color', idle);
    await context.setOffline(true);
    const download = page.locator('.offline-actions .primary'); await expect(download).toBeDisabled();
    const disabled = (await download.boundingBox())!;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: disabled.x + disabled.width / 2, y: disabled.y + disabled.height / 2 }] });
    await expect(download).not.toHaveAttribute('data-touch-active');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(row.locator('input')).toBeChecked(); await context.setOffline(false); await cdp.detach();
  });

  test('audio scrubbing retains contact feedback and reduced motion retains a static cue', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/today');
    const raw = JSON.parse(readFileSync(new URL('../fixtures/content/a2-listening.json', import.meta.url), 'utf8'));
    const id = await page.evaluate(async raw => {
      const { organizePractice } = await import('/src/core/practiceOrganization.ts' as string);
      return (await (await import('/src/data/db.ts' as string)).createSession(organizePractice(raw))).id;
    }, raw);
    await page.goto(`/learn/${id}`);
    const slider = page.locator('.audio-timeline input[type=range]'); await expect(slider).toBeEnabled();
    await readyForTouch(slider);
    const box = (await slider.boundingBox())!, cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 8, y: box.y + box.height / 2 }] });
    await expect(slider).toHaveAttribute('data-touch-active', '');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width - 12, y: box.y + box.height / 2 }] });
    await expect(slider).toHaveAttribute('data-touch-active', ''); expect(Number(await slider.inputValue())).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const thumb = await slider.evaluate(el => ({ transform: getComputedStyle(el, '::-webkit-slider-thumb').transform, shadow: getComputedStyle(el, '::-webkit-slider-thumb').boxShadow }));
    expect(thumb.transform).toBe('none');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await expect(slider).not.toHaveAttribute('data-touch-active'); await cdp.detach();
  });
});

for (const [width, theme] of [[375, 'light'], [1440, 'dark']] as const) test(`resource checkbox feedback stays visible without changing selection: ${width}/${theme}`, async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, hasTouch: true, viewport: { width, height: 900 }, colorScheme: theme });
  const page = await context.newPage(); await page.goto('/library');
  const group = page.locator('.offline-source-group').first(), toggle = group.locator('.offline-source-group-toggle');
  await toggle.click();
  const cdp = await context.newCDPSession(page);
  for (const control of [group.locator('.offline-group-check'), group.locator('.package-row').first()]) {
    const input = control.locator('input');
    await control.scrollIntoViewIfNeeded(); await page.mouse.move(0, 0);
    const idle = await control.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.keyboard.press('Tab'); await input.focus();
    await expect(input).toBeFocused(); await expect(input).not.toBeChecked();
    await expect(control).not.toHaveCSS('background-color', idle);
    await expect(input).toHaveCSS('outline-width', '0px');
    await expect(control).toHaveCSS('box-shadow', 'none');
    const box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath(`resource-focus-${width}-${await control.getAttribute('class')}.png`) });
    await toggle.focus(); await expect(control).toHaveCSS('background-color', idle);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await expect(control).toHaveAttribute('data-touch-active', '');
    await expect(control).not.toHaveCSS('background-color', idle);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(control).not.toHaveAttribute('data-touch-active'); await expect(input).not.toBeChecked();
    await expect(control).toHaveCSS('background-color', idle);
  }
  const groupCheck = group.locator('.offline-group-check'), groupInput = groupCheck.locator('input');
  await expect(page.locator('html')).toHaveAttribute('data-touch-input', '');
  await groupInput.press('Space');
  await expect(groupInput).toBeChecked();
  await expect(page.locator('html')).not.toHaveAttribute('data-touch-input');
  await groupInput.press('Space');
  await expect(groupInput).not.toBeChecked();
  await groupCheck.scrollIntoViewIfNeeded(); await groupInput.evaluate(el => { (el as HTMLInputElement).disabled = true; });
  const disabledBox = (await groupCheck.boundingBox())!;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: disabledBox.x + disabledBox.width / 2, y: disabledBox.y + disabledBox.height / 2 }] });
  await expect(groupCheck).not.toHaveAttribute('data-touch-active');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(groupInput).not.toBeChecked();
  await cdp.detach(); await context.close();
});

for (const [width, theme] of [[375, 'light'], [1440, 'dark']] as const) test(`answer option feedback stays visible without changing answers: ${width}/${theme}`, async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, hasTouch: true, viewport: { width, height: 900 }, colorScheme: theme });
  const page = await context.newPage(); await page.goto('/today');
  const raw = JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8'));
  const id = await page.evaluate(async raw => {
    const { organizePractice } = await import('/src/core/practiceOrganization.ts' as string);
    return (await (await import('/src/data/db.ts' as string)).createSession(organizePractice(raw))).id;
  }, raw);
  await page.goto(`/learn/${id}`); await page.locator('.material-workspace').waitFor();
  if (width < 1200) await page.locator('.question-sheet-toggle').click();
  const control = page.locator('.workspace-question .option').first(), input = control.locator('input');
  await control.scrollIntoViewIfNeeded(); await page.mouse.move(0, 0);
  const idle = await control.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.keyboard.press('Tab'); await input.focus();
  await expect(input).toBeFocused(); await expect(input).not.toBeChecked();
  await expect(control).not.toHaveCSS('background-color', idle);
  await expect(control).toHaveCSS('outline-width', '0px'); await expect(control).toHaveCSS('box-shadow', 'none');
  await page.screenshot({ path: info.outputPath(`answer-focus-${width}.png`) });
  await input.evaluate(el => (el as HTMLInputElement).blur()); await expect(control).toHaveCSS('background-color', idle);
  const box = (await control.boundingBox())!, cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(control).toHaveAttribute('data-touch-active', ''); await expect(control).not.toHaveCSS('background-color', idle);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(control).not.toHaveAttribute('data-touch-active'); await expect(input).not.toBeChecked();
  await expect(control).toHaveCSS('background-color', idle);
  // Exercise retained result styles without submitting the fixture's answers.
  for (const result of ['correct', 'incorrect', 'answer']) {
    await input.evaluate(el => (el as HTMLInputElement).blur());
    await control.evaluate((el, result) => { (el as HTMLElement).dataset.result = result; }, result);
    await expect.poll(() => control.evaluate(el => el.getAnimations().length)).toBe(0);
    const resultColor = await control.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(resultColor).not.toBe(idle);
    await page.keyboard.press('Tab'); await input.focus();
    await expect(control).toHaveCSS('background-color', resultColor);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await expect(control).toHaveAttribute('data-touch-active', ''); await expect(control).toHaveCSS('background-color', resultColor);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(input).not.toBeChecked();
  }
  await control.evaluate(el => { delete (el as HTMLElement).dataset.result; });
  await input.check(); await input.evaluate(el => (el as HTMLInputElement).blur());
  await expect.poll(() => control.evaluate(el => el.getAnimations().length)).toBe(0);
  const selected = await control.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(selected).not.toBe(idle);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(control).toHaveAttribute('data-touch-active', ''); await expect(control).toHaveCSS('background-color', selected);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await expect(input).toBeChecked();
  await input.evaluate(el => { (el as HTMLInputElement).disabled = true; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(control).not.toHaveAttribute('data-touch-active'); await expect(control).toHaveCSS('background-color', selected);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await cdp.detach(); await context.close();
});

for (const theme of ['light', 'dark']) test(`desktop search and keyboard controls use clear focus without bright frames: ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  await page.goto('/library');
  const field = page.locator('.offline-search'), input = field.getByRole('textbox');
  const idle = await field.evaluate(el => getComputedStyle(el).backgroundColor);
  await input.click(); await input.fill('test');
  await expect(input).toHaveCSS('outline-style', 'none'); await expect(input).toHaveCSS('box-shadow', 'none');
  await expect(field).toHaveCSS('outline-width', '0px');
  await expect.poll(() => field.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(idle);
  await input.fill(''); await page.goto('/settings');
  const trigger = page.locator('.settings-language .setting-trigger'); await trigger.focus(); await trigger.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused(); await expect(trigger).toHaveCSS('outline-style', 'none'); await expect(trigger).toHaveCSS('box-shadow', 'none');
  await expect(trigger.locator('span').first()).toHaveCSS('text-decoration-line', 'underline');
  await trigger.press('Enter'); await expect(page.getByRole('listbox')).toBeVisible(); await expect(page.getByRole('option').first()).toHaveCSS('outline-style', 'none');
});

test.describe('portable touch feedback', () => {
  test.use({ hasTouch: true });
  for (const [width, locale, theme] of [[375, 'zh-Hans', 'light'], [900, 'en', 'dark'], [768, 'ar', 'light']] as const) test(`quick taps expose visible feedback and return to rest: ${width}/${locale}/${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
    const trigger = page.locator('.settings-language .setting-trigger');
    await readyForTouch(trigger);
    // A trial click can leave the pointer over the same control.
    await page.mouse.move(0, 0);
    await expect.poll(() => trigger.evaluate(el => el.getAnimations().length)).toBe(0);
    const idle = await trigger.evaluate(el => getComputedStyle(el).backgroundColor);
    const samples = await trigger.evaluateHandle(el => {
      const frames: { active: boolean; shadow: string; background: string }[] = [];
      const done = new Promise<void>(resolve => {
        el.addEventListener('pointerdown', () => {
          const started = performance.now();
          const frame = () => {
            const style = getComputedStyle(el);
            frames.push({ active: el.hasAttribute('data-touch-active'), shadow: style.boxShadow, background: style.backgroundColor });
            if (performance.now() - started < 500) requestAnimationFrame(frame);
            else resolve();
          };
          requestAnimationFrame(frame);
        }, { once: true });
      });
      return { done, frames };
    });
    await trigger.tap();
    const frames = await samples.evaluate(async sample => { await sample.done; return sample.frames; });
    await samples.dispose();
    await info.attach('touch-feedback-frames', { body: JSON.stringify({ idle, frames }), contentType: 'application/json' });
    expect(frames.some(f => f.active && f.background !== idle)).toBe(true);
    expect(frames.filter(f => f.active).every(f => f.shadow === 'none')).toBe(true);
    expect(frames.at(-1)!.active).toBe(false);
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.getByRole('listbox').locator(`[role=option][data-value="${locale}"]`).tap();
    await expect(trigger).toHaveAttribute('data-value', locale);
    await expect(page.locator('[data-touch-active]')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`touch-settings-${width}-${locale}-${theme}.png`) });
  });
});

for (const [locale, theme, width] of [['zh-Hans', 'light', 390], ['en', 'dark', 1440], ['ar', 'dark', 390]] as const) test(`backup restore keeps feedback inside the rounded button: ${locale}/${theme}`, async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, hasTouch: true, viewport: { width, height: 900 } });
  const page = await context.newPage(); await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
  const label = page.locator('.profile-backup .backup-file-label'), button = label.locator('.backup-file-button'), input = label.locator('input');
  await button.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect.poll(() => button.evaluate(el => el.getAnimations().length)).toBe(0);
  const box = (await button.boundingBox())!, idle = await button.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(box.height).toBeGreaterThanOrEqual(44); expect(box.width).toBeGreaterThanOrEqual(44);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(label).toHaveAttribute('data-touch-active', '');
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(button).not.toHaveCSS('background-color', idle);
  await expect.poll(() => button.evaluate(el => el.getAnimations().length)).toBe(0);
  const active = await button.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.screenshot({ path: info.outputPath(`restore-touch-${locale}-${theme}.png`) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(label).not.toHaveAttribute('data-touch-active'); await expect(button).toHaveCSS('background-color', idle);
  await input.focus(); await input.press('Tab'); await page.keyboard.press('Shift+Tab');
  await expect(input).toBeFocused(); await expect(button).toHaveCSS('background-color', active);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const chooser = page.waitForEvent('filechooser'); await input.press('Enter'); await (await chooser).setFiles([]);
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await input.evaluate(el => { (el as HTMLInputElement).disabled = true; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect(label).not.toHaveAttribute('data-touch-active');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await cdp.detach(); await context.close();
});
