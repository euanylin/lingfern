import { expect, test } from '@playwright/test';
import { docsPath } from '../../src/shared/docs';
import { languages } from '../../src/shared/languages';

test.use({ baseURL: 'http://127.0.0.1:8787', serviceWorkers: 'block', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test.describe('static documentation', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });

  test('all languages keep the index concise and article summaries readable before scripts run', async ({ page }) => {
    for (const locale of languages) {
      await page.goto(docsPath(locale));
      await expect(page.locator('.home > .docs-intro')).toHaveCount(0);
      await expect(page).toHaveTitle(locale === 'zh-Hans' ? '说明文档' : await page.locator('h1').innerText());
      await page.locator(`.featured a[href="${docsPath(locale, 'syntax')}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page).toHaveTitle(await page.locator('h1').innerText());
      const intro = page.locator('.article-head .docs-intro');
      await expect(intro).toBeVisible();
      await expect(intro).toHaveText((await page.locator('meta[name=description]').getAttribute('content'))!);
      await expect(page.locator('#steps')).toContainText('The birds sing.');
      await expect(page.locator('.try-link')).toHaveAttribute('href', '/library/trees');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await page.locator(`.prose a[href="${docsPath(locale, 'edit-trees')}"]`).click();
      await expect(page.locator('.prose')).toContainText('LaTeX');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
    }
  });
});

test('the syntax example produces the illustrated phrases and dependencies', async ({ page }) => {
  await page.goto('/docs/zh-hans/syntax');
  const example = await page.locator('#steps code').first().innerText();
  expect(example).toBe('The birds sing.');
  await page.locator('.try-link').click();
  const input = page.locator('#tree-source');
  await input.fill(example);
  await input.press('Enter');
  for (const name of ['birds', 'sing', 'The', 'NP', 'VP']) {
    await expect(page.getByRole('treeitem', { name, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await expect(page.getByText('nsubj', { exact: true })).toBeVisible();
  await expect(page.getByText('det', { exact: true })).toBeVisible();
});

test('narrow articles keep translated controls and labelled table rows in view', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/docs/id/first-reading', '/docs/ja/brand', '/docs/ar/structure-tree', '/docs/en/structure-tree']) {
    await page.goto(path);
    await expect(page.locator('.reader-tools .language summary')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    if (!path.endsWith('/structure-tree')) continue;
    const table = page.locator('.prose table').first();
    const headers = await table.locator('th').allTextContents();
    const cells = table.locator('tbody tr').first().locator('td');
    expect(await cells.evaluateAll(nodes => nodes.map(el => el.dataset.label))).toEqual(headers);
    await expect(cells.first()).toHaveCSS('display', 'block');
    expect(await table.evaluate(el => el.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 780 });
    await expect(cells.first()).toHaveCSS('display', 'table-cell');
    await page.setViewportSize({ width: 320, height: 700 });
  }
});

test.describe('documentation picker scrollbars', () => {
  test.use({ colorScheme: 'dark' });

  for (const path of ['/docs/zh-hans', '/docs/ar/guide']) test(`native scroll stays inside the language menu at ${path}`, async ({ page }) => {
    await page.goto(path);
    const summary = page.locator('.language summary');
    const list = page.locator('.language-list');
    await summary.click();
    await expect(list).toHaveAttribute('data-scrollbar-y', 'true');
    await expect(list).toHaveCSS('scrollbar-width', 'thin');
    await expect(list).toHaveCSS('scrollbar-color', 'auto');
    const insets = await list.evaluate(async el => {
      await Promise.allSettled(el.parentElement!.getAnimations().map(animation => animation.finished));
      const box = el.getBoundingClientRect(), frame = el.parentElement!.getBoundingClientRect();
      return [box.left - frame.left, frame.right - box.right, box.top - frame.top, frame.bottom - box.bottom];
    });
    for (const inset of insets) expect(inset).toBeCloseTo(6, 1);
    const before = await page.evaluate(() => scrollY);
    // locator.hover() can scroll the page to centre the menu, dismissing it.
    const box = (await list.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 180);
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect(list.locator('a').last()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Home');
    await expect(list.locator('a').first()).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(list).toHaveCSS('scrollbar-width', 'auto');
    await page.keyboard.press('Escape');
    await expect(summary).toBeFocused();
  });
});

test('article progress ends with the prose and the entire track returns to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 750 });
  await page.goto('/docs/zh-hans/guide');
  const bar = page.getByRole('button', { name: '回到顶部' });
  const hint = bar.locator('.reading-hint');
  const fraction = () => bar.locator('.reading-fill').evaluate(el => el.getBoundingClientRect().width / innerWidth);
  await expect(bar).toBeDisabled();
  await expect(page.locator('.to-top')).toHaveCount(0);
  const { middle, end } = await page.locator('.prose').evaluate(async el => {
    await document.fonts.ready;
    const rect = el.getBoundingClientRect();
    const start = rect.top - document.querySelector('header')!.offsetHeight;
    const end = Math.ceil(rect.bottom - innerHeight);
    return { middle: (start + end) / 2, end };
  });
  await page.evaluate(y => scrollTo(0, y), middle);
  await expect.poll(fraction).toBeCloseTo(.5, 2);
  const edge = await bar.evaluate(el => el.getBoundingClientRect().top);
  for (const panel of ['.sidebar', '.toc']) {
    expect(await page.locator(panel).evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(edge);
  }
  await expect(hint).toHaveCSS('opacity', '1');
  await expect(hint).toHaveCSS('opacity', '0');
  await page.mouse.move(1250, 738);
  await expect(hint).toHaveCSS('opacity', '1');
  await expect.poll(() => bar.locator('.reading-track').evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(3);
  await page.mouse.click(1250, 738);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(bar).toBeDisabled();
  await expect(page.locator('main')).toBeFocused();

  await page.mouse.move(5, 5);
  await page.evaluate(y => scrollTo(0, y), middle);
  await expect(bar).toHaveAttribute('data-hint', '');
  await expect(bar).not.toHaveAttribute('data-hint');
  await page.evaluate(y => scrollTo(0, y), end);
  await expect.poll(fraction).toBe(1);
  await expect(hint).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(bar).toBeEnabled();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await bar.press('Enter');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe('touch reader', () => {
  test.use({ viewport: { width: 375, height: 700 }, hasTouch: true, reducedMotion: 'reduce' });

  test('touch pickers show a thumb only during user scrolling without moving their edges', async ({ page }) => {
    await page.goto('/docs/es');
    const transparent = 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)';
    for (const selector of ['.language', '.topics']) {
      const picker = page.locator(selector);
      await picker.locator('summary').tap();
      const list = picker.locator('.setting-menu-scroll');
      await expect(list).toBeVisible();
      await expect(list).toHaveCSS('scrollbar-color', transparent);
      const before = await list.boundingBox();
      await page.keyboard.press('Home');
      await page.keyboard.press('End');
      await expect(list).toHaveAttribute('data-scrollbar-active', '');
      await expect(list).not.toHaveCSS('scrollbar-color', transparent);
      await expect(list).not.toHaveAttribute('data-scrollbar-active');
      await expect(list).toHaveCSS('scrollbar-color', transparent);
      expect(await list.boundingBox()).toEqual(before);
      await page.keyboard.press('Escape');
    }
  });

  test('short articles keep the bottom edge tappable and leave footer links accessible', async ({ page }) => {
    await page.goto('/docs/zh-hans/first-reading');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const bar = page.locator('.reading-bar');
    await expect(bar).toBeEnabled();
    await expect(bar.locator('.reading-hint')).toContainText('点击返回顶部');
    expect(await bar.locator('.reading-fill').evaluate(el => el.getBoundingClientRect().width)).toBe(375);
    await page.locator('footer a[href$="feed.xml"]').tap({ trial: true });
    await page.touchscreen.tap(10, 680);
    await expect(bar).toBeDisabled();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test('the index keeps its original control and articles work without JavaScript', async ({ page, browser }) => {
  await page.goto('/docs/en');
  await expect(page.locator('.reading-bar')).toHaveCount(0);
  await expect(page.locator('.to-top')).toHaveCount(1);
  const plain = await browser.newPage({ javaScriptEnabled: false });
  try {
    await plain.goto(new URL('/docs/en/guide', page.url()).href);
    await expect(plain.locator('.reading-bar')).toBeHidden();
    await plain.locator('footer a[href="#top"]').click();
    await expect(plain.locator('h1')).toBeInViewport();
  } finally { await plain.close(); }
});
