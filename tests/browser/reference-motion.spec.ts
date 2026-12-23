import { expect, test, type Locator } from '@playwright/test';

// Inspect running transitions at their source, independently of test runner latency.
async function transitions(target: Locator, action: Locator, entered?: Locator) {
  const finished = await target.evaluateHandle(element => {
    const events = new Set<string>();
    const controller = new AbortController();
    element.addEventListener('transitionrun', event => {
      if (event.target === element && event instanceof TransitionEvent) events.add(event.propertyName);
    }, { signal: controller.signal });
    return { events, controller };
  });
  await action.click();
  // An asynchronously prepared panel starts its transition when it enters
  // the layout. The click may finish while its trigger is still busy.
  if (entered) await entered.waitFor({ state: 'visible' });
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
  const opening = await transitions(panel, trigger, panel.locator('.writing-dismiss'));
  expect(opening).toEqual(expect.arrayContaining(['transform', 'opacity']));
  expect(opening).not.toContain('clip-path');
  expect(await transitions(panel, panel.locator('.writing-dismiss'))).toContain('opacity');
  await expect(trigger).toBeFocused();
  await expect(panel).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trigger.click();
  await expect(panel).toHaveCSS('transition-duration', '0s');
});

test('IPA details enter, update in place and exit when a chart example plays', async ({ page }) => {
  await page.goto('/library/ipa');
  const panel = page.locator('.ipa-detail');
  const first = page.locator('[data-ipa="i"] .ipa-symbol');
  const next = page.locator('[data-ipa="ɪ"] .ipa-symbol');
  await expect(first).toBeEnabled();
  await page.locator('audio').evaluate((el: HTMLAudioElement) => { el.muted = true; });
  const events = await page.evaluateHandle(() => {
    const runs: string[] = [];
    document.addEventListener('transitionrun', event => {
      const el = event.target as Element;
      if (el.matches('.ipa-detail')) runs.push('panel:' + event.propertyName);
      if (el.matches('.ipa-detail-head strong, .ipa-detail-body > div')) runs.push('content:' + event.propertyName);
    });
    return runs;
  });
  await first.click();
  await panel.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(animation => animation.finished)));
  await expect(panel).toHaveCSS('opacity', '1');
  expect(await events.evaluate(runs => runs.splice(0))).toEqual(expect.arrayContaining(['panel:transform', 'panel:opacity']));
  const original = await panel.evaluateHandle(el => el);
  await next.click();
  await expect(panel).toHaveAttribute('data-symbol', 'ɪ');
  expect(await original.evaluate(element => element.isConnected)).toBe(true);
  await original.dispose();
  await expect.poll(() => events.evaluate(runs => runs.includes('content:transform'))).toBe(true);
  expect(await events.evaluate(runs => runs.splice(0))).not.toContain('panel:opacity');
  await page.locator('[data-ipa="ɪ"] .ipa-word').click();
  await expect(panel).toHaveCount(0);
  expect(await events.evaluate(runs => runs.splice(0))).toEqual(expect.arrayContaining(['panel:transform', 'panel:opacity']));
  await first.press('Enter');
  await expect(panel).toHaveCSS('transition-duration', '0s');
  await panel.locator('.ipa-close').click();
  await page.keyboard.press('Tab');
  // Switching to keyboard input during the pointer exit must not flash the dock back on.
  expect(await panel.evaluateAll(nodes => nodes.every(el => {
    el.getAnimations().forEach(animation => animation.finish());
    return getComputedStyle(el).opacity === '0';
  }))).toBe(true);
  await expect(panel).toHaveCount(0);
  await events.dispose();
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
