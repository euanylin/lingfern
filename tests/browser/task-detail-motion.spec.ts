import { expect, test, webkit, type Page } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const sample = (page: Page) => page.evaluate(() => new Promise<{ present: boolean; open: boolean; blur: number; backdropOpacity: number; opacity: number }[]>(resolve => {
  const frames: { present: boolean; open: boolean; blur: number; backdropOpacity: number; opacity: number }[] = [], began = performance.now();
  let start: number | undefined;
  const capture = () => {
    const dialog = document.querySelector<HTMLDialogElement>('.task-detail');
    if (dialog && start === undefined) start = performance.now();
    const backdrop = dialog && getComputedStyle(dialog, '::backdrop');
    frames.push({ present: !!dialog, open: !!dialog?.open, backdropOpacity: Number(backdrop?.opacity ?? 0), blur: Number(/blur\(([\d.]+)px\)/.exec(backdrop?.backdropFilter || backdrop?.getPropertyValue('-webkit-backdrop-filter') || '')?.[1] ?? 0), opacity: dialog ? Number(getComputedStyle(dialog).opacity) : 0 });
  };
  const sampled = new WeakSet<Animation>();
  // Sample native interpolation directly when a busy runner misses animation frames.
  const observer = new MutationObserver(() => {
    const dialog = document.querySelector<HTMLDialogElement>('.task-detail');
    for (const animation of dialog?.getAnimations({ subtree: true }) ?? []) {
      const effect = animation.effect;
      if (sampled.has(animation) || !(animation instanceof CSSTransition) || !(effect instanceof KeyframeEffect) || effect.target !== dialog || animation.transitionProperty !== 'opacity') continue;
      sampled.add(animation);
      const time = animation.currentTime, duration = Number(effect.getTiming().duration);
      animation.pause();
      for (const fraction of [.2, .4, .6, .8]) { animation.currentTime = duration * fraction; capture(); }
      animation.currentTime = time; animation.play();
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-open', 'data-blur'] });
  const frame = () => {
    capture();
    if ((start === undefined || performance.now() - start < 650) && performance.now() - began < 10_000) requestAnimationFrame(frame);
    else { observer.disconnect(); resolve(frames); }
  };
  requestAnimationFrame(frame);
}));

test('WebKit runs the entrance transition on practice options and previews', async ({ baseURL }) => {
  const browser = await webkit.launch({ channel: '' });
  try {
    const page = await browser.newPage({ baseURL, locale: 'zh-CN', reducedMotion: 'no-preference' });
    // Give combined practice the same local lessons as the standalone fixture cards.
    await page.route(/\/src\/app\/prepareCorpusPractice\.ts(?:\?.*)?$/, route => route.fulfill({
      contentType: 'application/javascript',
      body: `import reading from '/tests/fixtures/content/a1-reading.json';
        import listening from '/tests/fixtures/content/a1-listening.json';
        export async function prepareCorpusPractice({ skill }) {
          return { lesson: skill === 'reading' ? reading : listening, downloadFailed: false };
        }`,
    }));
    await page.goto('/today');
    // Observe native events without reading styles and accidentally starting a transition.
    await page.evaluate(() => document.addEventListener('transitionend', event => {
      const target = event.target;
      if (!(target instanceof HTMLDialogElement) || !target.matches('.task-detail[data-open=true]') || event.pseudoElement) return;
      if (event.propertyName === 'opacity' || event.propertyName === 'transform') {
        target.dataset[event.propertyName + 'Ms'] = String(Math.round(event.elapsedTime * 1000));
      }
    }));
    const dialog = page.locator('dialog.task-detail[open]');
    const triggers = [
      ...['reading', 'listening'].map(skill => page.locator(`[data-practice-skill=${skill}]`).first()),
      ...['reading', 'listening', 'combined'].map(skill => page.locator(`.practice-card[data-skill=${skill}] .practice-card-action`).first()),
      page.locator('.task-row').first().getByRole('button'),
    ];
    for (const button of triggers) {
      await button.click();
      await expect(dialog).toHaveAttribute('data-opacity-ms', '260');
      await expect(dialog).toHaveAttribute('data-transform-ms', '260');
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    }
  } finally { await browser.close(); }
});

test('practice entrance keeps fade and slide in step and settles when motion is reduced', async ({ page }) => {
  await page.goto('/today');
  const dialog = page.locator('dialog.task-detail[open]');
  await page.evaluate(() => {
    document.addEventListener('transitionrun', event => {
      const panel = event.target;
      if (!(panel instanceof HTMLDialogElement) || !panel.matches('.task-detail[data-open=true]') || event.pseudoElement) return;
      for (const motion of panel.getAnimations()) {
        if (!(motion instanceof CSSTransition) || !(motion.effect instanceof KeyframeEffect) || motion.effect.pseudoElement) continue;
        motion.pause();
        motion.currentTime = Number(motion.effect.getTiming().duration) / 4;
      }
      panel.dataset.sampled = 'true';
    });
  });
  await page.locator('[data-practice-skill=reading]').first().press('Enter');
  await expect(dialog).toHaveAttribute('data-sampled', 'true');
  const [opacity, offset] = await dialog.evaluate(panel => {
    const style = getComputedStyle(panel);
    return [Number(style.opacity), new DOMMatrix(style.transform).m41];
  });
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  expect(offset / 20 + opacity).toBeCloseTo(1, 2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveCSS('transform', 'none');
  await expect(dialog.locator('header button')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

for (const width of [1440, 900, 375]) test(`task backdrop follows the mouse across the entire card at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/today');
  const trigger = page.locator('.task-row').first().getByRole('button'), dialog = page.locator('.task-detail');
  await page.mouse.move(-10, -10);
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
  const box = (await dialog.boundingBox())!;
  for (const point of [{ x: box.x + 2, y: 200 }, { x: box.x + box.width / 2, y: box.y + box.height - 2 }, { x: box.x + 60, y: 200 }]) {
    await page.mouse.move(point.x, point.y);
    await expect(dialog).toHaveAttribute('data-blur', 'true');
  }
  await dialog.getByRole('button').first().focus();
  await page.mouse.move(-10, -10);
  await expect(dialog.getByRole('button').first()).toBeFocused();
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
  // Keep hover when panels slide beneath a stationary pointer.
  await page.mouse.move(box.x + 60, 200);
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  if (width === 1440) {
    await page.setViewportSize({ width: 1190, height: 900 });
    await expect(dialog).toHaveAttribute('data-blur', 'true');
    await page.setViewportSize({ width, height: 900 });
    await expect(dialog).toHaveAttribute('data-blur', 'true');
  }
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
});

for (const [width, theme, locale, action] of [[1440, 'light', 'zh-Hans', 'escape'], [375, 'dark', 'zh-Hant', 'button'], [1440, 'dark', 'en', 'backdrop'], [1024, 'dark', 'ar', 'escape']] as const) test(`task detail blur enters and exits continuously at ${width}/${theme}/${locale}`, async ({ page, browserName }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, languagePacks[locale].app.theme, theme);
  await page.goto('/today');
  const trigger = page.locator('.task-row').first().getByRole('button'), dialog = page.locator('.task-detail');
  await page.mouse.move(-10, -10);
  await trigger.focus();
  const opening = sample(page); await trigger.press('Enter'); const opened = await opening;
  expect(new Set(opened.filter(frame => frame.opacity > 0 && frame.opacity < 1).map(frame => frame.opacity)).size).toBeGreaterThanOrEqual(3);
  expect(opened.every(frame => frame.blur === 0)).toBe(true);
  await expect(dialog).toHaveAttribute('data-open', 'true'); await expect(dialog).toHaveCSS('opacity', '1');
  for (const button of await dialog.getByRole('button').all()) {
    const bounds = (await button.boundingBox())!;
    expect(bounds.width).toBeGreaterThanOrEqual(44); expect(bounds.height).toBeGreaterThanOrEqual(44);
  }
  if (locale === 'ar') await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const box = (await dialog.boundingBox())!;
  const hovering = sample(page); await page.mouse.move(box.x + 60, 200); const entered = await hovering;
  expect(new Set(entered.filter(frame => frame.blur === 3 && frame.backdropOpacity > 0 && frame.backdropOpacity < 1).map(frame => frame.backdropOpacity)).size).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: `output/playwright/task-detail-motion-${browserName}-${width}-${theme}-${locale}.png` });
  const closing = sample(page);
  if (action === 'escape') await page.keyboard.press('Escape');
  else if (action === 'button') await dialog.getByRole('button', { name: languagePacks[locale].taskDetail.close, exact: true }).click();
  else await page.mouse.click(20, 300);
  await expect(dialog).toHaveAttribute('data-open', 'false'); await expect(dialog).toHaveJSProperty('open', true);
  await page.mouse.up();
  const exited = await closing;
  expect(new Set(exited.filter(frame => frame.blur === 3 && frame.backdropOpacity > 0 && frame.backdropOpacity < 1).map(frame => frame.backdropOpacity)).size).toBeGreaterThanOrEqual(3);
  expect(exited.some(frame => frame.present && frame.open && frame.blur === 3 && frame.backdropOpacity > 0 && frame.backdropOpacity < 1)).toBe(true);
  await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await test.info().attach('task-detail-native-frames', { body: JSON.stringify({ opened, entered, exited }), contentType: 'application/json' });
});

for (const selector of ['.reading-task .practice-card-action', '.reading-task [data-practice-skill=reading]']) test(`repeated cancel queues one history navigation: ${selector}`, async ({ page }) => {
  await page.goto('/today');
  const trigger = page.locator(selector);
  await trigger.focus(); await trigger.press('Enter');
  const dialog = page.locator('dialog');
  await expect(dialog).toHaveCSS('opacity', '1');
  const requests = await dialog.evaluate(element => {
    const back = history.back;
    let calls = 0;
    history.back = () => { calls++; };
    try {
      element.dispatchEvent(new Event('cancel', { cancelable: true }));
      element.dispatchEvent(new Event('cancel', { cancelable: true }));
    } finally { history.back = back; }
    return calls;
  });
  expect(requests).toBe(1);
  await page.goBack();
  await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused(); await expect(page).toHaveURL(/\/today$/);
});

test('browser back, interrupted entry, missing transition events and reduced motion all close safely', async ({ page }) => {
  await page.goto('/today');
  const trigger = page.locator('.task-row').first().getByRole('button'), dialog = page.locator('.task-detail');
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveAttribute('data-open', 'true');
  await page.goBack(); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused(); await expect(page).toHaveURL(/\/today$/);
  await trigger.press('Enter'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  await dialog.evaluate(el => el.addEventListener('transitionend', event => event.stopPropagation()));
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trigger.press('Enter'); await expect(dialog).toHaveAttribute('data-open', 'true');
  expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').transitionDuration)).toBe('0s');
  await expect(dialog).toHaveCSS('transition-duration', '0s'); await expect(dialog).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
});

test('backgrounding a settings panel clears hover and held touch without a pointer release', async ({ page }) => {
  await page.goto('/today');
  const trigger = page.locator('.reading-task [data-practice-skill=reading]'), dialog = page.locator('.practice-options-dialog');
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  const hide = () => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const show = () => page.evaluate(() => { Reflect.deleteProperty(document, 'hidden'); document.dispatchEvent(new Event('visibilitychange')); });
  await dialog.locator('h2').hover(); await expect(dialog).toHaveAttribute('data-blur', 'true');
  await hide(); await expect(dialog).toHaveAttribute('data-blur', 'false');
  await show(); await expect(dialog).toHaveAttribute('data-blur', 'false');
  const close = dialog.locator('header button');
  await close.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, isPrimary: true, bubbles: true });
  await expect(close).toHaveAttribute('data-touch-active'); await expect(dialog).toHaveAttribute('data-blur', 'true');
  await hide(); await expect(close).not.toHaveAttribute('data-touch-active'); await expect(dialog).toHaveAttribute('data-blur', 'false');
  await show(); await dialog.locator('h2').dispatchEvent('pointermove', { pointerType: 'mouse', bubbles: true });
  await expect(dialog).toHaveAttribute('data-blur', 'true');
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
});

for (const [width, theme, locale] of [[1440, 'light', 'zh-Hans'], [900, 'dark', 'en'], [1024, 'light', 'zh-Hant']] as const) test(`task detail keeps its frame fixed while scrolling and eases pointer blur at ${width}/${theme}/${locale}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 400 });
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, languagePacks[locale].app.theme, theme);
  await page.goto('/today');
  const trigger = page.locator('.task-row').first().getByRole('button'), dialog = page.locator('.task-detail'), body = dialog.locator('.task-detail-body');
  await trigger.focus(); await trigger.press('Enter'); await expect(dialog).toHaveCSS('opacity', '1');
  const box = (await dialog.boundingBox())!;
  await page.mouse.move(box.x + 60, 200);
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(3px)');
  const original = await dialog.evaluate(el => ({ rect: el.getBoundingClientRect().toJSON(), radii: [getComputedStyle(el).borderTopLeftRadius, getComputedStyle(el).borderBottomLeftRadius] }));
  expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  await page.mouse.wheel(0, 900);
  await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  const scrolled = await dialog.evaluate(el => ({ rect: el.getBoundingClientRect().toJSON(), radii: [getComputedStyle(el).borderTopLeftRadius, getComputedStyle(el).borderBottomLeftRadius] }));
  expect(scrolled).toEqual(original);
  expect(await dialog.evaluate(el => el.scrollTop)).toBe(0);
  await expect(dialog).toHaveCSS('overflow', 'hidden');
  const leaving = sample(page); await page.mouse.up(); await page.mouse.move(20, 200); const cleared = await leaving;
  expect(new Set(cleared.filter(f => f.blur === 3 && f.backdropOpacity > 0 && f.backdropOpacity < 1).map(f => f.backdropOpacity)).size).toBeGreaterThanOrEqual(3);
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
  await expect(dialog).toHaveCSS('opacity', '1'); await expect(dialog).toHaveJSProperty('open', true);
  expect(await dialog.evaluate(el => getComputedStyle(el).boxShadow)).not.toBe('none');
  expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backgroundColor)).toMatch(/(?:, |\/ )0\)$/);
  const returning = sample(page); await page.mouse.move(box.x + 60, 200); if (width < 1200) await page.mouse.down(); const restored = await returning;
  expect(new Set(restored.filter(f => f.blur === 3 && f.backdropOpacity > 0 && f.backdropOpacity < 1).map(f => f.backdropOpacity)).size).toBeGreaterThanOrEqual(3);
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(3px)');
  // Move outside the viewport without dismissing the native dialog.
  await page.mouse.up(); await page.mouse.move(-10, -10);
  await expect(dialog).toHaveAttribute('data-blur', 'false');
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
  await page.mouse.move(box.x + 60, 200); if (width < 1200) await page.mouse.down();
  await expect.poll(() => dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(3px)');
  await page.mouse.up(); await page.mouse.move(20, 200); await page.waitForTimeout(80);
  // Complete the full exit when closing during hover transitions.
  const closeDuration = dialog.evaluate(el => new Promise<number>(resolve => {
    let started = 0;
    const observer = new MutationObserver(() => { if (el.getAttribute('data-open') === 'false') started = performance.now(); });
    observer.observe(el, { attributes: true, attributeFilter: ['data-open'] });
    el.addEventListener('close', () => { observer.disconnect(); resolve(performance.now() - started); }, { once: true });
  }));
  const closing = sample(page); await page.keyboard.press('Escape'); const exited = await closing;
  expect(await closeDuration).toBeGreaterThanOrEqual(230);
  expect(exited.some(f => f.present && f.open && f.opacity > 0 && f.opacity < 1)).toBe(true);
  await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await test.info().attach('task-detail-hover-frames', { body: JSON.stringify({ cleared, restored, exited, original, scrolled }), contentType: 'application/json' });
});

test.describe('touch input', () => {
  test.use({ hasTouch: true });
  test('mobile task blur follows touch contact and mouse hover independently', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 350 }); await page.goto('/today');
    const trigger = page.locator('.task-row').first().getByRole('button'), dialog = page.locator('.task-detail');
    await trigger.tap(); await expect(dialog).toHaveCSS('opacity', '1');
    await expect(dialog).toHaveCSS('box-shadow', 'none');
    const body = dialog.locator('.task-detail-body');
    // A newly opened panel can re-hit-test a stationary mouse after a touch tap.
    await body.dispatchEvent('pointerover', { pointerId: 1, pointerType: 'mouse', bubbles: true });
    await expect(dialog).toHaveAttribute('data-blur', 'false');
    await page.screenshot({ path: test.info().outputPath('touch-dialog-open.png') });
    await body.dispatchEvent('pointerdown', { pointerId: 4, pointerType: 'touch', bubbles: true });
    await expect(dialog).toHaveAttribute('data-blur', 'true');
    await body.evaluate(el => el.scrollTo(0, el.scrollHeight));
    await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    expect(await dialog.evaluate(el => el.scrollTop)).toBe(0);
    // Scrolling can re-hit-test stationary pointers.
    await body.dispatchEvent('pointerover', { pointerId: 1, pointerType: 'mouse', bubbles: true });
    await body.dispatchEvent('pointercancel', { pointerId: 4, pointerType: 'touch', bubbles: true });
    await expect(dialog).toHaveAttribute('data-blur', 'false');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.move(100, 200); await expect(dialog).toHaveAttribute('data-blur', 'true');
    await page.mouse.down(); await expect(dialog).toHaveAttribute('data-blur', 'true');
    expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(3px)');
    await page.mouse.up(); await expect(dialog).toHaveAttribute('data-blur', 'true');
    await page.mouse.move(-10, -10); await expect(dialog).toHaveAttribute('data-blur', 'false');
    expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').backdropFilter)).toBe('blur(0px)');
    expect(await dialog.evaluate(el => getComputedStyle(el, '::backdrop').transitionDuration)).toBe('0s');
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
  });
});

// Respect explicit themes; follow the OS for system mode without changing the frame.
test('task depth follows explicit and system themes without a hard edge or mobile elevation', async ({ page }) => {
  for (const width of [1024, 375]) for (const [theme, system, dark] of [['system', 'dark', true], ['system', 'light', false], ['dark', 'light', true], ['light', 'dark', false]] as const) {
    await page.setViewportSize({ width, height: 400 });
    await page.emulateMedia({ colorScheme: system, reducedMotion: 'reduce' });
    await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-appearance .setting-trigger').first().getAttribute('aria-label'))!, theme);
    await page.goto('/today');
    await page.locator('.task-row').first().getByRole('button').click();
    const dialog = page.locator('.task-detail');
    await expect(dialog).toHaveCSS('opacity', '1');
    await page.mouse.move(-10, -10);
    await expect(dialog).toHaveAttribute('data-blur', 'false');
    const depth = await dialog.evaluate(el => ({ surface: getComputedStyle(el).backgroundColor, page: getComputedStyle(document.body).backgroundColor, shadow: getComputedStyle(el).boxShadow }));
    expect(depth.surface !== depth.page).toBe(dark && width >= 768);
    if (width >= 768) {
      expect(depth.shadow).not.toBe('none');
      // Require blurred shadows without solid one-pixel outlines.
      expect(depth.shadow.split(/, (?=rgba?\()/).every(layer => Number(layer.match(/\)\s+-?[\d.]+px\s+-?[\d.]+px\s+([\d.]+)px/)?.[1]) > 0)).toBe(true);
    } else expect(depth.shadow).toBe('none');
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
  }
});
