import { expect, test, webkit, type Locator } from '@playwright/test';
import { autoSyncFixture, connectSync } from './autoSyncFixture';

async function heights(control: Locator) {
  return control.evaluate(async element => {
    const result: number[] = [], until = performance.now() + 320;
    while (performance.now() < until) { await new Promise(requestAnimationFrame); result.push(element.getBoundingClientRect().height); }
    return result;
  });
}

test('a two-column usage entry keeps its position and size through a reversal', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/library/grammar');
  const entry = page.locator('.grammar-results > details').nth(1);
  await expect(entry).toBeVisible();
  const boxes = await entry.evaluate(async element => {
    const summary = element.querySelector('summary')!;
    const box = () => {
      const rect = element.getBoundingClientRect(), grid = element.parentElement!.getBoundingClientRect();
      const next = element.nextElementSibling!.getBoundingClientRect();
      return [rect.left - grid.left, rect.top - grid.top, rect.width, rect.height, next.top - grid.top, next.left - grid.left];
    };
    const closed = box();
    summary.click();
    const start = box();
    await new Promise(requestAnimationFrame);
    const moving = () => element.parentElement!.getAnimations({ subtree: true }).filter(animation =>
      animation.id === 'grammar-shift' || (animation.effect as KeyframeEffect).target === element);
    for (const animation of moving()) {
      animation.pause(); animation.currentTime = Number(animation.effect!.getComputedTiming().duration) * .45;
    }
    const middle = box();
    summary.click();
    const reversed = box();
    await new Promise(requestAnimationFrame);
    moving().forEach(animation => animation.finish());
    const end = box();
    await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
    return { closed, start, middle, reversed, end, settled: box() };
  });
  expect(boxes.middle[2]).toBeGreaterThan(boxes.closed[2] + 1);
  expect(boxes.middle[4]).toBeGreaterThan(boxes.closed[4] + 1);
  for (const [actual, expected] of [[boxes.start, boxes.closed], [boxes.reversed, boxes.middle], [boxes.end, boxes.closed], [boxes.settled, boxes.closed]]) {
    actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 0));
  }
});

for (const width of [390, 1440]) test(`Library moves the next group continuously and keeps the list sized at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 860 });
  await page.goto('/library');
  const toggle = page.locator('[aria-controls="offline-group-items-reading:literature"]');
  await toggle.scrollIntoViewIfNeeded();
  const frames = await toggle.evaluate(async button => {
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
    const next = panel.parentElement!.nextElementSibling!;
    const sample = () => ({
      y: next.getBoundingClientRect().top - button.getBoundingClientRect().top,
      height: panel.clientHeight, list: panel.firstElementChild!.clientHeight,
    });
    const run = async (reverse: boolean) => {
      (button as HTMLButtonElement).click();
      await Promise.resolve();
      const row = panel.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows')!;
      row.pause();
      const frames = (reverse ? [0, .2, .5] : [0, .2, .5, .85, 1]).map(t => {
        row.currentTime = Number(row.effect!.getTiming().duration) * t;
        return sample();
      });
      if (!reverse) row.finish();
      return frames;
    };
    const before = sample(), opening = await run(false), closing = await run(true), reopening = await run(false), exit = await run(false);
    return { before, opening, closing, reopening, exit };
  });
  const { before, opening, closing, reopening, exit } = frames;
  const full = opening.at(-1)!;
  expect(full.height).toBeGreaterThan(100);
  expect(opening[0].y).toBeCloseTo(before.y, 0);
  expect(closing[0].y).toBeCloseTo(full.y, 0);
  expect(reopening[0].y).toBeCloseTo(closing.at(-1)!.y, 0);
  expect(exit.at(-1)!.y).toBeCloseTo(before.y, 0);
  for (const samples of [opening, closing, reopening, exit]) {
    for (const [index, frame] of samples.entries()) {
      expect(frame.list).toBe(full.height);
      expect(Math.abs(frame.y - before.y - frame.height)).toBeLessThan(1);
      if (index) expect(Math.sign(frame.y - samples[index - 1].y)).toBe(samples === closing || samples === exit ? -1 : 1);
    }
  }
});

test('closing a large Library group keeps its visible rows painted while it shrinks', async ({ page }) => {
  await page.goto('/library');
  const toggle = page.locator('[aria-controls="offline-group-items-reading:literature"]');
  await toggle.click();
  const panel = page.locator('[id="offline-group-items-reading:literature"]');
  await panel.evaluate(element => Promise.allSettled(element.getAnimations().map(animation => animation.finished)));
  const blankHeights = await toggle.evaluate(async button => {
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
    (button as HTMLButtonElement).click();
    await Promise.resolve();
    const animations = panel.getAnimations();
    const duration = Math.max(...animations.map(a => Number(a.effect!.getComputedTiming().duration)));
    return [.25, .5, .75, .9].map(fraction => {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = Math.min(duration * fraction, Number(animation.effect!.getComputedTiming().duration));
      }
      return Number(getComputedStyle(panel).opacity) === 0 ? panel.getBoundingClientRect().height : 0;
    });
  });
  expect(Math.max(...blankHeights)).toBeLessThan(1);
});

test('closing a foldout returns focus to its summary with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/settings/about');
  const detail = page.locator('.about-credit-details').first(), summary = detail.locator('summary');
  await summary.click();
  await detail.getByRole('link').first().focus();
  await summary.evaluate(element => (element as HTMLElement).click());
  await expect(detail).toHaveJSProperty('open', false);
  await expect(summary).toBeFocused();
});

for (const engine of ['chromium', 'webkit'] as const) test(`shared disclosures animate settings, About, grammar and Library in ${engine}`, async ({ browser }) => {
  const alternate = engine === 'webkit' ? await webkit.launch({ channel: '' }) : undefined;
  const context = await (alternate ?? browser).newContext({ viewport: { width: engine === 'webkit' ? 320 : 1440, height: 900 }, colorScheme: engine === 'webkit' ? 'dark' : 'light', locale: 'zh-CN', hasTouch: engine === 'webkit' });
  const page = await context.newPage(), errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto('http://127.0.0.1:5173/settings');
    const trigger = page.locator('.settings-language .setting-trigger');
    await trigger.focus(); await trigger.press('Enter');
    const menu = page.locator('.setting-menu');
    await expect(menu).toHaveAttribute('data-open', 'true');
    expect(await menu.evaluate(element => element.getAnimations().some(animation => animation.effect?.getTiming().duration === 160))).toBe(true);
    await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
    await expect(menu).toHaveCount(0);
    await page.goto('http://127.0.0.1:5173/settings/about');
    const detail = page.locator('.about-credit-details').first(), summary = detail.locator(':scope>summary');
    const closed = (await detail.boundingBox())!.height;
    await summary.focus(); await summary.press('Enter');
    const opening = await heights(detail), full = (await detail.boundingBox())!.height;
    expect(opening.some(height => height > closed + 1 && height < full - 1)).toBe(true);
    await summary.press('Space');
    const closing = await heights(detail);
    expect(closing.some(height => height > closed + 1 && height < full - 1)).toBe(true);
    await expect(detail).not.toHaveAttribute('open', '');
    expect(closing.at(-1)).toBeCloseTo(closed, 0);
    await summary.evaluate(async element => {
      for (let index = 0; index < 5; index++) { (element as HTMLElement).click(); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); }
    });
    await expect.poll(() => detail.evaluate(element => element.getAnimations().length)).toBe(0);
    await expect(detail).toHaveAttribute('open', '');
    await expect(detail.locator(':scope>[inert]')).toHaveCount(0);
    await page.goto('http://127.0.0.1:5173/library/grammar');
    await page.getByRole('textbox').fill('since / for');
    const grammar = page.locator('.grammar-results details').first();
    expect(await grammar.evaluate(async element => {
      const summary = element.querySelector('summary')!; summary.click(); summary.click();
      const until = performance.now() + 280; let interactiveWhileClosing = false;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        if (element.getAttribute('data-expanded') === 'false' && element.querySelector<HTMLElement>('.grammar-detail')?.inert === false) interactiveWhileClosing = true;
      }
      return interactiveWhileClosing;
    })).toBe(false);
    await expect(grammar.locator('.grammar-detail')).toHaveCount(0);
    await grammar.locator('summary').click();
    await expect(grammar.locator('.grammar-detail')).toBeVisible();
    await expect.poll(() => grammar.evaluate(element => element.getAnimations().length)).toBe(0);
    await grammar.evaluate(element => { (element as HTMLDetailsElement).open = false; });
    await expect(grammar.locator('.grammar-detail')).toHaveCount(0);
    await grammar.evaluate(element => { (element as HTMLDetailsElement).open = true; });
    await expect(grammar.locator('.grammar-detail')).toBeVisible();
    await page.goto('http://127.0.0.1:5173/library');
    const group = page.locator('.offline-source-group').filter({ has: page.locator('.offline-source-group-toggle:not([aria-controls$=":general"])') }).first();
    const panel = group.locator('.disclosure-panel');
    const toggle = group.locator('.offline-source-group-toggle');
    const expansion = await toggle.evaluate(async (button: HTMLButtonElement) => {
      const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
      const height = () => panel.getBoundingClientRect().height;
      const start = height();
      // Sample the actual transition in the same browser task as activation, not
      // after a round-trip to the test runner that can outlast a short animation.
      button.click();
      await Promise.resolve();
      const transition = panel.getAnimations().find(animation =>
        animation instanceof CSSTransition && animation.transitionProperty === 'grid-template-rows');
      if (!transition) throw new Error('Library disclosure did not animate its rows');
      transition.pause();
      transition.currentTime = Number(transition.effect!.getComputedTiming().duration) * .5;
      const middle = height();
      transition.finish();
      return { start, middle, end: height() };
    });
    expect(expansion.middle).toBeGreaterThan(expansion.start + 1);
    expect(expansion.middle).toBeLessThan(expansion.end - 1);
    await expect(panel).toHaveAttribute('data-open', 'true');
    await toggle.click();
    await expect(group.locator('.package-row')).toHaveCount(0);
    await page.evaluate(async () => {
      const { communityPacks } = await import('/src/data/db.ts' as string);
      await communityPacks.put({ profileId: 'local-guest', hash: 'a'.repeat(64), id: 'synthetic-motion-package', lessons: [], sources: [{ id: 'synthetic', title: 'Synthetic source', attribution: 'Motion regression fixture', license: 'CC0-1.0' }], state: 'ready', installedAt: new Date().toISOString() });
    });
    const installed = page.locator('.installed-resources'), sources = installed.locator('.installed-resource-sources');
    await installed.locator(':scope>summary').click();
    await sources.locator('summary').click(); await expect(sources.locator('li')).toBeVisible();
    await sources.locator('summary').click(); await expect(sources).not.toHaveAttribute('open', '');
    await expect(installed).toHaveAttribute('open', '');
    await installed.locator(':scope>summary').click(); await expect(installed).not.toHaveAttribute('open', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:5173/settings/about');
    const reduced = page.locator('.about-credit-details').first();
    await reduced.locator('summary').click(); await expect(reduced).toHaveAttribute('open', '');
    expect(await reduced.evaluate(element => element.getAnimations().length)).toBe(0);
    await reduced.locator('summary').click(); await expect(reduced).not.toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  } finally { await context.close(); await alternate?.close(); }
});

for (const engine of ['chromium', 'webkit'] as const) test(`foldout feedback stays intact during motion and repeated activation in ${engine}`, async ({ browser }) => {
  const alternate = engine === 'webkit' ? await webkit.launch({ channel: '' }) : undefined;
  const context = await (alternate ?? browser).newContext({ baseURL: 'http://127.0.0.1:5173', viewport: { width: 1440, height: 900 }, colorScheme: engine === 'webkit' ? 'dark' : 'light', locale: 'zh-CN' });
  const page = await context.newPage(), server = autoSyncFixture();
  try {
    await server.attach(context); await connectSync(page); await page.goto('/settings');
    await expect(page.locator('.api-settings-summary')).toBeVisible();
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (const selector of ['.repository-reset', '.sharing-management']) {
        const detail = page.locator(selector), summary = detail.locator(':scope>summary');
        await summary.scrollIntoViewIfNeeded(); await summary.hover();
        const initial = (await summary.boundingBox())!;
        for (const expanded of [true, false]) {
          const frame = await detail.evaluate(async element => {
            const summary = element.querySelector('summary')!;
            summary.click(); await new Promise(requestAnimationFrame);
            const animation = element.getAnimations()[0];
            if (!animation) throw new Error('Missing foldout animation');
            animation.pause(); animation.currentTime = 80;
            const box = summary.getBoundingClientRect();
            const hit = (x: number) => { const target = document.elementFromPoint(x, box.top + box.height / 2); return !!target && summary.contains(target); };
            return { left: box.left, width: box.width, edges: [hit(box.left + 3), hit(box.right - 3)] };
          });
          expect(frame.edges).toEqual([true, true]);
          expect(frame.left).toBeCloseTo(initial.x, 0); expect(frame.width).toBeCloseTo(initial.width, 0);
          await detail.evaluate(element => element.getAnimations().forEach(animation => animation.finish()));
          await expect(detail).toHaveJSProperty('open', expanded);
        }
        await page.evaluate(() => getSelection()?.removeAllRanges());
        await (selector === '.repository-reset' ? summary.locator('bdi') : summary).dblclick();
        expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
        await expect(detail).toHaveJSProperty('open', false);
        await summary.focus(); await summary.press('Enter'); await expect(detail).toHaveJSProperty('open', true);
        await expect(detail).not.toHaveAttribute('data-expanded', /true|false/);
        await expect.poll(() => detail.evaluate(element => element.getAnimations().length)).toBe(0);
        if (selector === '.repository-reset') {
          const body = detail.locator('.repository-steps p').first();
          await body.scrollIntoViewIfNeeded();
          const word = await body.evaluate(element => {
            const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()!;
            const range = document.createRange(); range.setStart(text, 0); range.setEnd(text, 2);
            const box = range.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          });
          await page.mouse.dblclick(word.x, word.y);
          expect((await page.evaluate(() => getSelection()?.toString()))?.length).toBeGreaterThan(0);
          await page.evaluate(() => getSelection()?.removeAllRanges());
        }
        await summary.press('Space'); await expect(detail).toHaveJSProperty('open', false);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(await page.pageErrors()).toEqual([]);
  } finally { await context.close(); await alternate?.close(); }
});
