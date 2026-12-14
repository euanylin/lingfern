import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { selectPicker } from '../browser/picker';

test('offline navigation keeps the favicon but preloads only the external header mask', async ({ page, context }) => {
  await page.goto('/today');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  for (const path of ['/introduction', '/writing?document=local-test', '/today']) {
    const response = await page.goto(path);
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(page.locator('link[rel="icon"][href="/icon.svg"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][as="image"][href="/icon.svg"][crossorigin="anonymous"]')).toHaveCount(path === '/today' ? 1 : 0);
  }
});

test('previously unvisited quote chunks, teaching locales and generation work after shell installation offline', async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
  await context.setOffline(true);
  for (let i = 0; i < 6; i++) {
    const previous = await page.locator('.daily-quote').getAttribute('data-quote-id');
    await page.reload();
    await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
    await expect(page.locator('.daily-quote')).not.toHaveAttribute('data-quote-id', previous!);
  }
  for (const locale of ['ar', 'ja', 'fr', 'zh-Hant', 'en'] as const) {
    await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: languagePacks[locale].app.today, exact: true })).toBeVisible();
    await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
    await expect(page.locator('.daily-quote blockquote')).toHaveCSS('direction', 'ltr');
  }
  // Test actual installed reading/listening saves in the full offline suite.
  const requests: string[] = [];
  page.on('requestfailed', request => requests.push(request.url()));
  await page.goto('/library');
  await expect(page.getByRole('heading', { name: languagePacks.en.app.library, exact: true })).toBeVisible();
  expect(requests.filter(url => /\/assets\//.test(url))).toEqual([]);
});
