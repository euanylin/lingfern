import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://127.0.0.1:8787', serviceWorkers: 'block' });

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
