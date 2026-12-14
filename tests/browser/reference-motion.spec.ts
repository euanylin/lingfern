import { expect, test, type Locator } from '@playwright/test';

// Inspect running transitions at their source, independently of test runner latency.
async function transitions(target: Locator, action: Locator) {
  const finished = await target.evaluateHandle(element => {
    const events = new Set<string>();
    const controller = new AbortController();
    element.addEventListener('transitionrun', event => {
      if (event.target === element && event instanceof TransitionEvent) events.add(event.propertyName);
    }, { signal: controller.signal });
    return { events, controller };
  });
  await action.click();
  await target.evaluate(element => Promise.allSettled(element.getAnimations({ subtree: true })
    .filter(animation => animation instanceof CSSTransition).map(animation => animation.finished)));
  const properties = await finished.evaluate(({ events, controller }) => {
    controller.abort();
    return [...events];
  });
  await finished.dispose();
  return properties;
}

test('tree zoom retargets one drawing and leaves the fitted canvas scrollable immediately', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const zoom = page.locator('.tree-zoom-actions button').nth(2);
  const board = page.locator('.tree-board');
  const fit = page.locator('.tree-zoom-level');
  const original = await fit.textContent();
  await zoom.click();
  const state = await board.evaluate(element => {
    const animation = element.getAnimations()[0];
    if (!animation) return null;
    animation.pause();
    animation.currentTime = 80;
    const width = element.getBoundingClientRect().width;
    const target = element.parentElement!.getBoundingClientRect().width;
    return { width, target };
  });
  expect(state!.width).toBeLessThan(state!.target);
  await zoom.click();
  await fit.click();
  await expect(fit).toHaveText(original!);
  const card = page.locator('.tree-scroll');
  expect(await card.evaluate(element => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
  await card.press('+');
  expect(await board.evaluate(element => element.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fit.click();
  expect(await board.evaluate(element => element.getAnimations().length)).toBe(0);
});

test('tree assistant reveals from the side and releases focus on dismissal', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const trigger = page.locator('.writing-agent-trigger');
  const panel = page.locator('.structure-agent');
  expect(await transitions(panel, trigger)).toEqual(expect.arrayContaining(['clip-path', 'opacity']));
  expect(await transitions(panel, panel.locator('.writing-dismiss'))).toContain('opacity');
  await expect(trigger).toBeFocused();
  await expect(panel).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trigger.click();
  await expect(panel).toHaveCSS('transition-duration', '0s');
});

test('IPA view indicator follows direction and the detail dock can reopen during dismissal', async ({ page }) => {
  await page.goto('/library/ipa');
  const modes = page.locator('.ipa-view-switch');
  await expect(page.locator('.ipa-symbol').first()).toBeEnabled();
  const key = page.locator('.ipa-notation');
  const note = page.locator('.ipa-scope > .muted');
  await expect(note).toBeHidden();
  await key.click();
  await expect(note).toBeVisible();
  await key.click();
  await expect(note).toBeHidden();
  expect(await transitions(modes, modes.locator('button').last())).toContain('translate');
  const direction = () => modes.evaluate(element => getComputedStyle(element, '::before').translate);
  expect(await direction()).toBe('100%');
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => { audio.muted = true; audio.loop = true; });
  const sound = page.locator('.ipa-entry[data-ipa="i"] .ipa-symbol');
  await sound.click();
  const panel = page.locator('.ipa-detail');
  await expect(panel).toHaveCSS('opacity', '1');
  await expect(sound).toHaveAttribute('aria-expanded', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect(sound).toHaveAttribute('aria-expanded', 'true');
  await panel.evaluate(element => {
    (element.querySelector('.ipa-close') as HTMLButtonElement).click();
  });
  await expect(panel).toHaveAttribute('inert', '');
  const other = page.locator('.ipa-entry[data-ipa="y"] .ipa-symbol');
  await other.click();
  await expect(panel).toHaveAttribute('data-symbol', 'y');
  await expect(panel).toHaveCSS('opacity', '1');
  await expect(panel).not.toHaveAttribute('inert');
  await other.press('Tab');
  await expect(panel.locator('.ipa-close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(other).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await modes.evaluate(element => { element.setAttribute('dir', 'rtl'); });
  expect(await direction()).toBe('-100%');
  expect(await modes.evaluate(element => getComputedStyle(element, '::before').transitionDuration)).toBe('0s');
  await sound.click();
  await expect(panel).toHaveCSS('transition-duration', '0s');
});
