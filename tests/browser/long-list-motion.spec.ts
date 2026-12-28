import { expect, test, webkit, type Locator } from '@playwright/test';
import { seedLegacyAnswers } from './workspace';

// Slow the actual height effect. It should finish on leaving the viewport
// without relying on a particular display refresh rate or machine speed.
async function startSlowMotion(row: Locator, position = 90) {
  await row.evaluate(async (article, time) => {
    const toggle = article.querySelector<HTMLElement>('.history-records-toggle, .saved-word-heading h2')!;
    const panel = article.querySelector('.history-records-panel, details')!;
    toggle.click();
    await new Promise(requestAnimationFrame);
    const motion = panel.getAnimations().find(a => a.id === 'details-height' ||
      a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows');
    if (!motion) throw new Error('Missing disclosure motion');
    motion.playbackRate = .001;
    motion.currentTime = time;
  }, position);
}

for (const engine of ['chromium', 'webkit'] as const) {
  test(`fast scrolling settles only offscreen list disclosures in ${engine}`, async ({ browser, baseURL }) => {
    const alternate = engine === 'webkit' ? await webkit.launch({ channel: '' }) : undefined;
    const context = await (alternate ?? browser).newContext({
      baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const move = (top: number) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), top);
    try {
      const id = await seedLegacyAnswers(page, 4);
      await page.evaluate(async id => {
        const { sessions, memories } = await import('/src/data/db.ts' as string);
        const original = await sessions.get(id);
        const times = Array.from({ length: 100 }, (_, i) => new Date(Date.UTC(2020, 0, 1, 0, i)).toISOString());
        await sessions.bulkAdd(times.map((startedAt, i) => ({
          ...original, id: 'scroll-session-' + i, startedAt, completedAt: startedAt, status: 'completed',
        })));
        await memories.bulkAdd(times.map((savedAt, i) => ({
          memoryId: 'scroll-test-' + i, profileId: 'local-guest', term: 'Word ' + i, savedAt,
          definition: 'A variable length definition. '.repeat(1 + i % 4),
        })));
      }, id);
      await page.goto('/progress');
      const measured = page.locator('.history-grid[data-measured]');
      await expect(measured).toHaveCount(6);
      // Prepare the next group before it scrolls into view, leaving far groups skippable.
      await expect(measured.nth(1)).not.toBeInViewport();
      await expect(measured.nth(1)).toHaveCSS('content-visibility', 'visible');
      await expect(measured.last()).toHaveCSS('content-visibility', 'auto');
      const row = page.locator('.history').first(), panel = row.locator('.history-records-panel');
      const closedHeight = await height();
      await startSlowMotion(row);
      await move(380);
      await expect(row.locator('.history-records-toggle')).not.toBeInViewport();
      await expect(panel).toBeInViewport();
      await expect.poll(() => panel.evaluate(node => node.getAnimations().length)).toBeGreaterThan(0);
      // Even a currently clipped row could expand back into view.
      const expanding = await panel.evaluate(async node => {
        const motion = node.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows')!;
        motion.currentTime = 5;
        const answer = node.firstElementChild!;
        scrollBy({ top: answer.getBoundingClientRect().bottom - 80, behavior: 'instant' });
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        return { bottom: node.getBoundingClientRect().bottom, answerBottom: answer.getBoundingClientRect().bottom, state: motion.playState };
      });
      expect(expanding.bottom).toBeLessThan(0);
      expect(expanding.answerBottom).toBeGreaterThan(0);
      expect(expanding.state).toBe('running');
      await move(5500);
      await expect.poll(() => panel.evaluate(node => node.getAnimations().length)).toBe(0);
      await expect(row.locator('.history-entry-records section')).toHaveCount(4);
      await expect(measured).toHaveCount(6);
      await expect(measured.first()).toHaveCSS('content-visibility', 'auto');
      await startSlowMotion(row);
      await expect(row.locator('.history-entry-records')).toHaveCount(0);
      await expect.poll(height).toBe(closedHeight);

      // Reverse the first row while its neighbour is still opening.
      await move(0);
      const second = page.locator('.history').nth(1);
      await startSlowMotion(row, 28);
      await expect(second.locator('.history-records-toggle')).toBeInViewport();
      await startSlowMotion(second);
      await row.locator('.history-records-toggle').tap();
      await expect(row.locator('.history-entry-records')).toHaveCount(0);
      expect(await second.locator('.history-records-panel').evaluate(node => node.getAnimations().length)).toBeGreaterThan(0);
      await expect(measured).toHaveCount(5);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(measured).toHaveCount(6);
      const expandedHeight = await height();
      await move(5500);
      await expect(row).not.toBeInViewport();
      expect(await height()).toBe(expandedHeight);
      await page.locator('.history-records-toggle[aria-expanded=true]').evaluateAll(toggles => {
        for (const toggle of toggles) (toggle as HTMLElement).click();
      });
      await expect(page.locator('.history-entry-records')).toHaveCount(0);
      await expect(measured).toHaveCount(6);
      await expect.poll(height).toBe(closedHeight);
      await page.emulateMedia({ reducedMotion: 'no-preference' });

      await page.goto('/library/saved');
      await expect(page.locator('.saved-words-group[data-measured]')).toHaveCount(5);
      const groups = page.locator('.saved-words-group');
      // Cross the prepaint boundary and reverse. Keep the previous group
      // available, but release it when a second group has gone past.
      const boundary = (i: number) => groups.nth(i).evaluate(node => scrollY + node.getBoundingClientRect().bottom + 1550);
      await move(await boundary(0));
      await expect(groups.nth(2)).toHaveAttribute('data-near');
      await expect(groups.first()).toHaveAttribute('data-near');
      await move(0);
      await expect(groups.nth(2)).not.toHaveAttribute('data-near');
      await move(await boundary(1));
      await expect(groups.first()).not.toHaveAttribute('data-near');
      await expect(groups.nth(1)).toHaveAttribute('data-near');
      await move(0);
      await expect(groups.first()).toHaveAttribute('data-near');
      const word = page.locator('.saved-word').first(), detail = word.locator('details');
      const openHeight = await height();
      // WebKit gives every 3D arrow a separate layer, even at rest.
      const arrow = () => detail.locator('summary').evaluate(node => {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(node, '::after').transform);
        return { flat: matrix.is2D, direction: matrix.m22 };
      });
      await expect.poll(arrow).toEqual({ flat: true, direction: -1 });
      // A native toggle can be the first interaction with a list entry.
      // Its motion must stay independent of the neighbouring row.
      const next = page.locator('.saved-word details').nth(1);
      await next.evaluate(node => new Promise<void>(resolve => {
        node.addEventListener('toggle', () => resolve(), { once: true });
        (node as HTMLDetailsElement).open = false;
      }));
      await expect(next).not.toHaveAttribute('open');
      await expect.poll(height).toBeLessThan(openHeight);
      await next.locator('summary').press('Enter');
      await expect(next).toHaveAttribute('open');
      await expect(next).not.toHaveAttribute('data-expanded');
      await expect(detail).toHaveAttribute('open');
      await expect.poll(height).toBe(openHeight);
      await move(0);
      // A fast reversal should use the full definition, not its clipped height.
      const sizes = await detail.evaluate(node => {
        const toggle = node.querySelector('summary')!;
        const natural = node.getBoundingClientRect().height;
        const heading = toggle.getBoundingClientRect().height;
        function running() {
          const motion = node.getAnimations().find(a => a.id === 'details-height');
          if (!motion) throw new Error('Missing bookmark height effect');
          return motion;
        }
        let writes = 0;
        const observer = new MutationObserver(records => { writes += records.length; });
        observer.observe(node, { attributeFilter: ['open'] });
        toggle.click();
        // A mounted definition can start in the click frame.
        const closing = running();
        closing.currentTime = 80;
        const clipped = node.getBoundingClientRect().height;
        toggle.click();
        const opening = running();
        writes += observer.takeRecords().length;
        observer.disconnect();
        const frames = (opening.effect as KeyframeEffect).getKeyframes();
        return { natural, heading, clipped, writes, from: parseFloat(String(frames[0].height)), to: parseFloat(String(frames.at(-1)!.height)) };
      });
      expect(sizes.writes).toBe(0);
      expect(sizes.clipped).toBeGreaterThan(sizes.heading);
      expect(sizes.clipped).toBeLessThan(sizes.natural);
      expect(sizes.from).toBeCloseTo(sizes.clipped, 1);
      expect(sizes.to).toBeCloseTo(sizes.natural, 1);
      await expect(detail).not.toHaveAttribute('data-expanded');
      await expect.poll(height).toBe(openHeight);
      const justAbove = () => word.evaluate(row => Math.ceil(scrollY + row.getBoundingClientRect().bottom) + 8);
      await startSlowMotion(word);
      await expect(detail).toHaveAttribute('data-expanded', 'false');
      // A shrinking row cannot re-enter the viewport from above.
      await move(await justAbove());
      await expect(detail).not.toHaveAttribute('open');
      await expect.poll(arrow).toEqual({ flat: true, direction: 1 });
      await expect(page.locator('.saved-words-group[data-measured]')).toHaveCount(5);
      await expect.poll(height).toBeLessThan(openHeight);
      // An opening definition can still grow into view across the same edge.
      await move(0);
      await startSlowMotion(word, 1);
      await move(await justAbove());
      await word.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      await expect(detail).toHaveAttribute('data-expanded', 'true');
      await move(5500);
      await expect(detail).not.toHaveAttribute('data-expanded');
      await expect(detail).toHaveAttribute('open');
      await move(0);
      await startSlowMotion(word);
      await move(5500);
      await expect(detail).not.toHaveAttribute('open');
      await page.setViewportSize({ width: 844, height: 390 });
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(word).not.toBeInViewport();
      await startSlowMotion(word);
      await expect(detail).not.toHaveAttribute('data-expanded');
      await expect(detail).toHaveAttribute('open');
      await expect.poll(height).toBe(openHeight);
      await move(0);
      await expect(word).toBeInViewport();
      await expect(word.locator('.sense-definition')).toBeVisible();

      // A live addition creates a new block while the first is still moving.
      await startSlowMotion(word);
      await page.evaluate(async () => {
        const data = await import('/src/data/memory.ts' as string);
        await data.saveSense('local-guest', 'scroll-test-new', 'Extra', 'A new definition.');
      });
      await expect(groups).toHaveCount(6);
      await expect(groups.last()).toHaveAttribute('data-measured');
      await expect(groups.first()).not.toHaveAttribute('data-measured');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(detail).not.toHaveAttribute('open');
      await expect(groups.first()).toHaveAttribute('data-measured');
      await groups.last().locator('.sense-star').focus();
      await expect(groups.last()).toBeInViewport();
      await expect(groups.last()).toHaveCSS('content-visibility', 'visible');
      await expect(groups.first()).toHaveCSS('content-visibility', 'auto');
      expect(await page.pageErrors()).toEqual([]);
    } finally {
      await context.close();
      await alternate?.close();
    }
  });
}
