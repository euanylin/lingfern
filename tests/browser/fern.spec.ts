import { seedLegacyAnswers } from './workspace';
import { expect, test, type Page } from '@playwright/test';
import { selectPicker } from './picker';
import { fernGrowth } from '../../src/core/fern';
import { localeSchema } from '../../src/shared/locale';
import { paletteIds } from '../../src/shared/palettes';

async function seedLookups(page: Page, count: number) {
  await page.evaluate(async count => {
    const { db } = await import('/src/data/db.ts' as string);
    const { appendSyncEvent } = await import('/src/data/sync.ts' as string);
    await db.transaction('rw', ['syncEvents', 'syncClocks'], async () => {
      for (let index = 0; index < count; index++) await appendSyncEvent('local-guest', { type: 'lookup', payload: { kind: 'dictionary', term: `synthetic ${index}`, lookedUpAt: new Date().toISOString() } });
    });
  }, count);
}

async function corruptLookup(page: Page) {
  return page.evaluate(async () => {
    const { syncEvents } = await import('/src/data/db.ts' as string), id = crypto.randomUUID();
    await syncEvents.put({ profileId: 'local-guest', id, deviceId: 'synthetic-corruption', counter: 1, occurredAt: new Date().toISOString(), type: 'lookup', payload: { kind: 'dictionary', term: '', lookedUpAt: new Date().toISOString() } });
    return id;
  });
}

test('the Today fern and both header logos follow every theme palette', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/today');
  const fern = page.locator('.today-hero .fern');
  await expect(fern.locator('.fern-stem')).toBeVisible();
  const mismatches = await fern.evaluate((element, palettes) => {
    const root = document.documentElement;
    const logos = [...root.querySelectorAll('.home-mark .brand-symbol, .mobile-brand .brand-symbol')];
    const stem = element.querySelector('.fern-stem')!;
    const leaves = element.querySelector('g[fill="currentColor"]')!;
    const sample = document.createElement('span');
    sample.style.color = 'var(--accent)';
    document.body.appendChild(sample);
    const mismatches: string[] = [];
    const { palette: savedPalette, theme: savedTheme } = root.dataset;
    for (const palette of palettes) for (const theme of ['light', 'dark']) {
      root.dataset.palette = palette;
      root.dataset.theme = theme;
      const expected = getComputedStyle(sample).color;
      const logoColors = logos.map(logo => getComputedStyle(logo).backgroundColor);
      if (logos.length !== 2 || [getComputedStyle(stem).stroke, getComputedStyle(leaves).fill, ...logoColors]
        .some(color => color !== expected)) mismatches.push(palette + '/' + theme);
    }
    root.dataset.palette = savedPalette!;
    root.dataset.theme = savedTheme!;
    sample.remove();
    return mismatches;
  }, paletteIds);
  expect(mismatches).toEqual([]);
});

test('saved practice and unique lookups grow the same SVG through intermediate shapes', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/today');
  const fern = page.locator('.fern'), stem = fern.locator('.fern-stem');
  await expect(fern).toHaveAttribute('aria-label', /阅读 0 次，听力 0 次，查询 0 项/);
  await fern.hover();
  await expect(fern.locator('title')).toHaveCount(0);
  const initial = await stem.getAttribute('d');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seedLegacyAnswers(page, 2); await page.goto('/today');
  await expect(fern).toHaveAttribute('aria-label', /阅读 1 次/);
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(.5, 0, 0).stem));
  expect(await stem.getAttribute('d')).not.toEqual(initial);
  await fern.evaluate(el => { (window as unknown as { originalFern: Element }).originalFern = el; });
  const other = await context.newPage(); await other.goto('/library/dictionary');
  const before = await stem.getAttribute('d');
  await other.getByRole('textbox').fill('apple'); await other.getByRole('textbox').press('Enter');
  await page.bringToFront();
  await expect(fern).toHaveAttribute('aria-label', /查询 1 项/);
  const samples = await fern.evaluate(async el => {
    const values = new Set<string>();
    for (let index = 0; index < 12; index++) { await new Promise(requestAnimationFrame); values.add(el.querySelector('.fern-stem')!.getAttribute('d')!); }
    return [...values];
  });
  expect(samples.length).toBeGreaterThan(3); expect(samples.some(value => value !== before)).toBe(true);
  expect(await fern.evaluate(el => el === (window as unknown as { originalFern: Element }).originalFern)).toBe(true);
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(.5, 0, 1).stem));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(fern).toHaveAttribute('data-motion', 'reduced');
  const grown = await stem.getAttribute('d');
  await other.getByRole('textbox').fill('APPLE'); await other.getByRole('textbox').press('Enter');
  await expect(fern).toHaveAttribute('aria-label', /查询 1 项/); expect(await stem.getAttribute('d')).toEqual(grown);
  await page.reload(); await expect(fern).toHaveAttribute('aria-label', /阅读 1 次，听力 0 次，查询 1 项/); await expect(stem).toHaveAttribute('d', grown!);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(async () => { await (await import('/src/data/lookupHistory.ts' as string)).recordLookup('local-guest', 'grammar', 'since / for'); });
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(.5, 0, 2).stem));
  await page.evaluate(async () => {
    const { profiles, settings } = await import('/src/data/db.ts' as string);
    await profiles.put({ id: 'other', name: 'Other', createdAt: new Date().toISOString() });
    await settings.put({ key: 'activeProfile', value: 'other' });
  });
  await page.reload(); await expect(fern).toHaveAttribute('aria-label', /阅读 0 次，听力 0 次，查询 0 项/); await expect(stem).toHaveAttribute('d', initial!);
  await other.close();
});

for (const locale of localeSchema.options) test(`grown foliage fits Today across themes and screen sizes: ${locale}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
  await page.evaluate(async () => {
    const { db, sessions, attempts, settings } = await import('/src/data/db.ts' as string);
    const { catalogue } = await import('/tests/fixtures/catalogue.ts' as string);
    const { questions } = await import('/src/shared/content.ts' as string);
    await db.transaction('rw', sessions, attempts, settings, async () => {
      for (let index = 0; index < 160; index++) {
        const lesson = catalogue.find((item: { skill: string; targetLevel: string }) => item.skill === (index % 2 ? 'listening' : 'reading') && item.targetLevel === 'A1');
        const id = `synthetic-${index}`;
        await sessions.put({ id, profileId: 'local-guest', lesson, contentHash: 'synthetic', position: 1, status: 'completed', startedAt: new Date().toISOString(), assistance: { hintLevel: 0 }, leaseUntil: 0 });
        for (const [questionIndex, item] of questions(lesson).entries()) await attempts.put({ id: `${id}-${questionIndex}`, sessionId: id, profileId: 'local-guest', questionId: item.question.id, rootId: item.material.rootId, answer: 0, correct: false, rule: 'synthetic', assistance: { hintLevel: 0 }, submittedAt: new Date().toISOString() });
      }
      await settings.put({ key: 'profile:local-guest:lookupHistory', value: JSON.stringify(Array.from({ length: 100 }, (_, index) => ({ kind: 'dictionary', term: `synthetic ${index}`, lookedUpAt: new Date().toISOString() }))) });
    });
  });
  for (const theme of ['light', 'dark']) {
    await page.goto('/settings'); await selectPicker(page, (await page.locator('.setting-trigger').first().getAttribute('aria-label'))!, locale);
    await selectPicker(page, (await page.locator('.setting-trigger').nth(1).getAttribute('aria-label'))!, theme);
    for (const width of [1440, 375, 320]) {
      await page.setViewportSize({ width, height: 812 }); await page.goto('/today');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const fern = page.locator('.fern'); await expect(fern).toHaveAttribute('aria-label', /80/);
      await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(80, 80, 100).stem));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await fern.evaluate((el: SVGSVGElement) => {
        const box = el.getBBox(); return box.x >= 0 && box.y >= 0 && box.x + box.width <= 240 && box.y + box.height <= 180;
      })).toBe(true);
      expect(await page.locator('.reading-task button').first().evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect(fern).toHaveAttribute('data-motion', 'active');
      await fern.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(fern).toHaveAttribute('data-motion', 'reduced');
      if (locale === 'zh-Hans' && ((width === 1440 && theme === 'light') || (width === 320 && theme === 'dark'))) await page.locator('.today-home').screenshot({ path: `output/playwright/fern-grown-${width}-${theme}-zh-Hans-synthetic.png` });
    }
  }
});

test('idle foliage moves gently around a fixed root and pauses on visibility events or reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
  await page.evaluate(async () => {
    await (await import('/src/data/db.ts' as string)).settings.put({ key: 'profile:local-guest:lookupHistory', value: JSON.stringify(Array.from({ length: 100 }, (_, index) => ({ kind: 'dictionary', term: `synthetic ${index}`, lookedUpAt: new Date().toISOString() }))) });
  });
  const fern = page.locator('.fern'), stem = fern.locator('.fern-stem');
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(0, 0, 100).stem));
  const geometry = await fern.boundingBox();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(fern).toHaveAttribute('data-motion', 'active');
  const samples = await fern.evaluate(async el => {
    const roots: number[][] = [], tips: number[] = [], leaves = new Set<string>();
    let growthMutations = 0;
    const observer = new MutationObserver(records => { growthMutations += records.length; });
    observer.observe(el, { attributes: true, attributeFilter: ['data-growth'] });
    const path = el.querySelector<SVGPathElement>('.fern-stem')!;
    for (let frame = 0; frame < 90; frame++) {
      await new Promise(requestAnimationFrame);
      const root = path.getPointAtLength(0), tip = path.getPointAtLength(path.getTotalLength());
      roots.push([root.x,root.y]); tips.push(tip.x); leaves.add(el.querySelector('.fern-pinna')!.getAttribute('d')!);
    }
    growthMutations += observer.takeRecords().length; observer.disconnect();
    return { roots, tips, leaves: leaves.size, growthMutations };
  });
  expect(samples.growthMutations).toBe(0);
  expect(samples.roots.every(root => root[0] === 120 && root[1] === 171)).toBe(true);
  expect(Math.max(...samples.tips) - Math.min(...samples.tips)).toBeGreaterThan(.1);
  expect(Math.max(...samples.tips) - Math.min(...samples.tips)).toBeLessThan(8);
  expect(samples.leaves).toBeGreaterThan(80);
  expect(await fern.boundingBox()).toEqual(geometry);
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(0, 0, 100).stem));
  // On a short quotation the desktop page fits without scrolling. Exercise
  // the off-screen condition in a narrow practice layout with real overflow.
  await page.setViewportSize({width:390,height:520});
  await page.evaluate(() => scrollTo(0,document.body.scrollHeight));
  await expect(fern).not.toBeInViewport();
  await expect(fern).toHaveAttribute('data-motion', 'paused');
  const paused = await stem.getAttribute('d'); await page.waitForTimeout(150);
  expect(await stem.getAttribute('d')).toBe(paused);
  await fern.scrollIntoViewIfNeeded(); await expect(fern).toHaveAttribute('data-motion', 'active');
  await expect.poll(() => stem.getAttribute('d')).not.toBe(paused);
  // Dispatch visibility explicitly because headless Chrome keeps both tabs visible.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(fern).toHaveAttribute('data-motion', 'paused');
  const background = await stem.getAttribute('d'); await page.waitForTimeout(150);
  expect(await stem.getAttribute('d')).toBe(background);
  await page.evaluate(() => { Reflect.deleteProperty(document, 'hidden'); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(fern).toHaveAttribute('data-motion', 'active');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(fern).toHaveAttribute('data-motion', 'reduced');
  const still = await stem.getAttribute('d'); await page.waitForTimeout(150);
  expect(await stem.getAttribute('d')).toBe(still);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(fern).toHaveAttribute('data-motion', 'active');
  await expect.poll(() => stem.getAttribute('d')).not.toBe(still);
});

test('invalid lookup history stays intact and does not block Today', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.fern')).toHaveAttribute('aria-busy', 'false');
  const invalid = await corruptLookup(page);
  await expect(page.getByRole('alert')).toContainText('查询记录无法读取');
  await expect(page.locator('.reading-task button').first()).toBeEnabled();
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).syncEvents.get(['local-guest', id])).payload.term, invalid)).toBe('');
});

test('returning to Today resumes the last drawn shape and growth velocity', async ({ page }) => {
  await page.goto('/library');
  await expect(page.getByRole('heading', { name: '资料库', exact: true })).toBeVisible();
  await page.locator('.desktop-nav a[href="/today"]').click();
  const fern = page.locator('.fern');
  await expect(fern).toHaveAttribute('data-growth', '0');
  await seedLookups(page, 100);
  await expect(fern).toHaveAttribute('aria-label', /查询 100 项/);
  const velocity = await fern.evaluate(async el => {
    const samples: { growth: number; time: number }[] = [];
    for (let frame = 0; frame < 12; frame++) {
      const time = await new Promise<number>(requestAnimationFrame);
      samples.push({ growth: Number(el.getAttribute('data-growth')), time });
    }
    const [first,last] = samples.slice(-2);
    return (last.growth - first.growth) / ((last.time - first.time) / 1000);
  });
  expect(velocity).toBeGreaterThan(fernGrowth(0, 0, 100).stem / 10);
  await page.evaluate(() => {
    const element = document.querySelector('.fern')!;
    // A suspended navigation keeps drawing until the destination commits.
    const observer = new MutationObserver(() => {
      if (element.isConnected) return;
      observer.disconnect();
      document.documentElement.dataset.fernBeforeLeave = JSON.stringify({ paths: [...element.querySelectorAll('path')].map(node => node.getAttribute('d')), growth: Number(element.getAttribute('data-growth')) });
    });
    observer.observe(document.getElementById('root')!, { childList: true, subtree: true });
  });
  await page.locator('.desktop-nav a[href="/library"]').click();
  await expect(page.getByRole('heading', { name: '资料库', exact: true })).toBeVisible();
  const before = await page.evaluate(() => JSON.parse(document.documentElement.dataset.fernBeforeLeave!) as { paths: (string | null)[]; growth: number });
  const returned = page.evaluate(() => new Promise<{ paths: (string | null)[]; growth: number }>(resolve => {
    const observer = new MutationObserver(() => {
      const element = document.querySelector('.fern');
      if (!element) return;
      observer.disconnect();
      resolve({ paths: [...element.querySelectorAll('path')].map(node => node.getAttribute('d')), growth: Number(element.getAttribute('data-growth')) });
    });
    observer.observe(document.getElementById('root')!, { childList: true, subtree: true });
  }));
  await page.locator('.desktop-nav a[href="/today"]').click();
  const result = await returned;
  expect(result.paths).toEqual(before.paths);
  // The round trip can outlast the spring, so check that growth resumes above rest instead of restarting from it.
  expect(result.growth).toBeGreaterThanOrEqual(before.growth);
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(0, 0, 100).stem));
});

test('unreadable reference history preserves the last known growth across navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
  await seedLookups(page, 40);
  const fern = page.locator('.fern');
  await expect.poll(async () => Number(await fern.getAttribute('data-growth'))).toBeCloseTo(fernGrowth(0, 0, 40).stem, 12);
  const before = await fern.locator('.fern-stem').getAttribute('d');
  const invalid = await corruptLookup(page);
  await expect(page.getByRole('alert')).toContainText('查询记录无法读取');
  await expect(fern).toHaveAttribute('aria-label', /查询 40 项/);
  await expect(fern.locator('.fern-stem')).toHaveAttribute('d', before!);
  await page.locator('.desktop-nav a[href="/library"]').click(); await page.locator('.desktop-nav a[href="/today"]').click();
  await expect(page.getByRole('alert')).toContainText('查询记录无法读取');
  await expect(fern.locator('.fern-stem')).toHaveAttribute('d', before!);
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).syncEvents.get(['local-guest', id])).payload.term, invalid)).toBe('');
});

test('Today shares its initial reads with live updates and releases them on navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [file, method] of [['lookupHistory', 'readLookupCount'], ['garden', 'activeGarden']]) {
    await page.route(`**/src/data/${file}.ts*`, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}
        window.${method}Calls = 0;
        const trackRead = ${method};
        ${method} = (...args) => { window.${method}Calls++; return trackRead(...args); };
      ` });
    });
  }
  const counts = () => page.evaluate(() => [Reflect.get(window, 'readLookupCountCalls'), Reflect.get(window, 'activeGardenCalls')]);
  await page.goto('/today');
  await expect(page.locator('.fern')).toHaveAttribute('aria-label', /查询 0 项/);
  await expect(page.locator('.daily-quote blockquote')).toBeVisible();
  expect(await counts()).toEqual([1, 1]);
  await seedLookups(page, 1);
  await expect(page.locator('.fern')).toHaveAttribute('aria-label', /查询 1 项/);
  expect(await counts()).toEqual([2, 1]);
  await page.locator('.mobile-nav a[href="/settings"]').click();
  await expect(page.locator('.settings-page')).toBeVisible();
  await seedLookups(page, 2);
  await page.locator('.mobile-nav a[href="/today"]').click();
  await expect(page.locator('.fern')).toHaveAttribute('aria-label', /查询 2 项/);
  expect(await counts()).toEqual([3, 2]);
});

test('a cold reload paints complete records in the first fern frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
  await page.evaluate(async () => {
    await (await import('/src/data/db.ts' as string)).settings.put({ key: 'profile:local-guest:lookupHistory', value: JSON.stringify(Array.from({ length: 100 }, (_, index) => ({ kind: 'dictionary', term: `synthetic ${index}`, lookedUpAt: new Date().toISOString() }))) });
  });
  await expect(page.locator('.fern')).toHaveAttribute('aria-label', /查询 100 项/);
  await page.addInitScript(() => {
    const state = { first: undefined as { visibility: string; busy: string | null; height: number } | undefined, ready: undefined as { height: number; growth: number } | undefined };
    (window as unknown as { fernLoading: typeof state }).fernLoading = state;
    const observer = new MutationObserver(() => {
      const element = document.querySelector('.fern');
      if (!element) return;
      state.first ??= { visibility: getComputedStyle(element).visibility, busy: element.getAttribute('aria-busy'), height: element.getBoundingClientRect().height };
      if (element.getAttribute('aria-busy') === 'false') {
        state.ready = { height: element.getBoundingClientRect().height, growth: Number(element.getAttribute('data-growth')) };
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
  });
  await page.reload(); await expect(page.locator('.fern')).toBeVisible();
  await expect(page.locator('.fern')).toHaveAttribute('aria-busy', 'false');
  const result = await page.evaluate(() => (window as unknown as { fernLoading: { first: { visibility: string; busy: string; height: number }; ready: { height: number; growth: number } } }).fernLoading);
  expect(result.first.visibility).toBe('visible'); expect(result.first.busy).toBe('false');
  expect(result.first.height).toBeGreaterThan(0); expect(result.ready.height).toBe(result.first.height);
  expect(result.ready.growth).toBeCloseTo(fernGrowth(0, 0, 100).stem, 12);
});

test('a slow lookup read leaves Library usable and holds Today until the fern can paint with it', async ({ page }) => {
  await page.route(/\/src\/data\/lookupHistory\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const pauseFirstRead = read => {
        let first = true;
        return async (...args) => {
          if (first) { first = false; await new Promise(resolve => window.releaseLookupRead = resolve); }
          return read(...args);
        };
      };
      readLookupHistory = pauseFirstRead(readLookupHistory);
      readLookupCount = pauseFirstRead(readLookupCount);
    ` });
  });
  await page.goto('/library');
  const historyLink = page.locator('.library-history-entry a');
  await expect(historyLink).toBeVisible();
  expect(await page.evaluate(() => 'releaseLookupRead' in window)).toBe(false);
  await historyLink.click();
  const history = page.locator('.lookup-history');
  await expect(history.getByRole('status')).toHaveCSS('clip', 'rect(0px, 0px, 0px, 0px)');
  await expect(history.getByText('暂无查询记录。')).toHaveCount(0);
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseLookupRead') === 'function');
  await page.evaluate(() => Reflect.get(window, 'releaseLookupRead')());
  await expect(history.getByText('暂无查询记录。')).toBeVisible();

  await page.goto('/today');
  const header = page.locator('#root>header');
  await expect(header).toBeVisible();
  await expect(page.locator('.desktop-nav')).toBeVisible();
  await expect(page.locator('.today-hero .fern')).toHaveCount(0);
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseLookupRead') === 'function');
  await header.evaluate(element => { (window as unknown as { shellHeader: Element }).shellHeader = element; });
  await page.evaluate(() => Reflect.get(window, 'releaseLookupRead')());
  await expect(page.locator('.primary-task.reading-task button').first()).toBeEnabled();
  const fern = page.locator('.today-hero .fern');
  await expect(fern).toHaveAttribute('aria-label', /查询 0 项/);
  await expect(fern).toHaveAttribute('aria-busy', 'false');
  expect(await header.evaluate(element => element === (window as unknown as { shellHeader: Element }).shellHeader)).toBe(true);
});

test('refresh keeps both bars still and paints the fern with Today', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');
  await expect(page.locator('.today-hero .fern')).toBeVisible();
  await page.addInitScript(() => {
    const state = {
      header: undefined as Element | undefined, nav: undefined as Element | undefined,
      headerTop: undefined as number | undefined, navTop: undefined as number | undefined,
      headerReplaced: false, navReplaced: false, headerMoved: false, navMoved: false, fernLate: false, together: false,
    };
    (window as unknown as { refreshShell: typeof state }).refreshShell = state;
    const sample = () => {
      const header = document.querySelector('#root>header');
      const nav = document.querySelector('#root>.mobile-nav');
      const heading = document.querySelector('.today-hero h1');
      const fern = document.querySelector('.today-hero .fern');
      if (header) {
        if (!state.header) { state.header = header; state.headerTop = header.getBoundingClientRect().top; }
        else if (header !== state.header) state.headerReplaced = true;
      }
      if (nav) {
        if (!state.nav) { state.nav = nav; state.navTop = nav.getBoundingClientRect().top; }
        else if (nav !== state.nav) state.navReplaced = true;
      }
      if (heading && !fern) state.fernLate = true;
      if (heading && fern && header && nav) {
        state.together = true;
        if (Math.abs(header.getBoundingClientRect().top - (state.headerTop ?? 0)) > 0.5) state.headerMoved = true;
        if (Math.abs(nav.getBoundingClientRect().top - (state.navTop ?? 0)) > 0.5) state.navMoved = true;
      }
    };
    sample();
    new MutationObserver(sample).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', sample);
  });
  await page.reload();
  await expect(page.locator('.today-hero .fern')).toBeVisible();
  await expect(page.locator('#root>header')).toBeVisible();
  await expect(page.locator('#root>.mobile-nav')).toBeVisible();
  const result = await page.evaluate(() => (window as unknown as { refreshShell: { headerReplaced: boolean; navReplaced: boolean; headerMoved: boolean; navMoved: boolean; fernLate: boolean; together: boolean } }).refreshShell);
  expect(result.together).toBe(true);
  expect(result.fernLate).toBe(false);
  expect(result.headerReplaced).toBe(false);
  expect(result.navReplaced).toBe(false);
  expect(result.headerMoved).toBe(false);
  expect(result.navMoved).toBe(false);
});

test('retargets a running animation without replacing nodes or restarting from rest', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.fern')).toHaveAttribute('data-growth', '0');
  await page.evaluate(async () => {
    const { recordLookup } = await import('/src/data/lookupHistory.ts' as string);
    await Promise.all(Array.from({ length: 40 }, (_, index) => recordLookup('local-guest', 'dictionary', `synthetic ${index}`)));
  });
  await expect(page.locator('.fern')).toHaveAttribute('aria-label', /查询 40 项/);
  const result = await page.locator('.fern').evaluate(async el => {
    const nodes = [...el.querySelectorAll('path')], positions: number[] = [];
    const { recordLookup } = await import('/src/data/lookupHistory.ts' as string);
    // Sample a fixed duration: slower frames must not shorten the observation window.
    const started = performance.now();
    while (performance.now() - started < 1200) {
      await new Promise<number>(requestAnimationFrame);
      positions.push(Number(el.getAttribute('data-growth')));
      if (positions.length === 18) await recordLookup('local-guest', 'dictionary', 'another synthetic query');
    }
    return { positions, sameNodes: nodes.every((node, index) => el.querySelectorAll('path')[index] === node) };
  });
  expect(result.sameNodes).toBe(true);
  expect(result.positions.filter((value, index) => index && value > result.positions[index-1]).length).toBeGreaterThan(result.positions.length * .9);
  expect(result.positions.every((value, index) => !index || value >= result.positions[index-1])).toBe(true);
  await expect(page.locator('.fern')).toHaveAttribute('data-growth', String(fernGrowth(0, 0, 41).stem));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(async () => { await (await import('/src/data/lookupHistory.ts' as string)).recordLookup('local-guest', 'dictionary', 'reduced motion query'); });
  await expect(page.locator('.fern')).toHaveAttribute('data-growth', String(fernGrowth(0, 0, 42).stem));
  const staticPath = await page.locator('.fern-stem').getAttribute('d');
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)));
  expect(await page.locator('.fern-stem').getAttribute('d')).toBe(staticPath);
});

test('saved test coverage earns its bonus only when complete and deletion recalculates it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
  const count = await page.evaluate(async () => {
    const { sessions, attempts } = await import('/src/data/db.ts' as string);
    const { catalogue } = await import('/tests/fixtures/catalogue.ts' as string);
    const { questions, asTestLesson } = await import('/src/shared/content.ts' as string);
    const practice = catalogue.find((item: { skill: string; targetLevel: string }) => item.skill === 'reading' && item.targetLevel === 'A1');
    for (const [id, lesson] of [['practice', practice], ['test', asTestLesson(practice)]] as const) {
      await sessions.put({ id, profileId: 'local-guest', lesson, contentHash: 'synthetic', position: 0, status: 'completed', startedAt: new Date().toISOString(), assistance: { hintLevel: 0 }, leaseUntil: 0 });
      for (const [index, item] of questions(lesson).entries()) {
        if (id === 'test' && index > 0) continue;
        await attempts.put({ id: `${id}-${index}`, sessionId: id, profileId: 'local-guest', questionId: item.question.id, rootId: item.material.rootId, answer: 0, correct: false, rule: 'synthetic', assistance: { hintLevel: 0 }, submittedAt: new Date().toISOString() });
      }
    }
    return questions(practice).length;
  });
  await page.reload();
  const fern = page.locator('.fern');
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(1 + 1 / count, 0, 0).stem));
  await expect(fern).toHaveAttribute('aria-label', /含 0 次完整测试/);
  await page.evaluate(async () => {
    const { sessions, attempts } = await import('/src/data/db.ts' as string);
    const { questions } = await import('/src/shared/content.ts' as string);
    const session = await sessions.get('test');
    for (const [index, item] of questions(session.lesson).entries()) await attempts.put({ id: `test-${index}`, sessionId: 'test', profileId: 'local-guest', questionId: item.question.id, rootId: item.material.rootId, answer: 0, correct: false, rule: 'synthetic', assistance: { hintLevel: 0 }, submittedAt: new Date().toISOString() });
  });
  await page.reload();
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(4, 0, 0).stem));
  await expect(fern).toHaveAttribute('aria-label', /含 1 次完整测试/);
  await page.evaluate(async () => { await (await import('/src/data/db.ts' as string)).attempts.delete('test-0'); });
  await page.reload();
  await expect(fern).toHaveAttribute('data-growth', String(fernGrowth(2 - 1 / count, 0, 0).stem));
  await expect(fern).toHaveAttribute('aria-label', /含 0 次完整测试/);
});
