import { expect, test } from '@playwright/test';

test.use({ locale: 'fr-FR', viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });

test('finds the same grammar entry with straight and typographic apostrophes', async ({ page }) => {
  await page.goto('/library/grammar');
  const query = page.locator('.reference-search textarea');
  const article = page.locator('#grammar-articles');
  await expect(article.locator('summary small')).toHaveAttribute('lang', 'fr');

  await query.fill('d’un nom dénombrable');
  await expect(article).toBeVisible();
  await query.fill("d'un nom dénombrable");
  await expect(article).toBeVisible();
  await expect(query).toBeFocused();
  await expect(query).toHaveValue("d'un nom dénombrable");
  await query.fill("d'un nom\ndénombrable");
  await expect(query).toHaveValue("d'un nom dénombrable");
  await expect(article).toBeVisible();
  await query.fill("d'un nom   dénombrable");
  await expect(page.locator('.grammar-results')).not.toHaveAttribute('aria-busy', 'true');
  await expect(article).toBeVisible();
  await expect(query).toHaveValue("d'un nom   dénombrable");
  await query.press('Tab');
  await expect(page.locator('.online-lookup-links a')).toBeFocused();
});

test.describe('Japanese interface', () => {
  test.use({ locale: 'ja-JP' });

  test('finds the same topic with full-width and half-width punctuation', async ({ page }) => {
    await page.goto('/library/grammar');
    const query = page.locator('.reference-search textarea');
    const modals = page.locator('#grammar-modals');
    await expect(modals.locator('summary small')).toHaveAttribute('lang', 'ja');

    for (const spelling of ['法助動詞：可能性と義務', '法助動詞:可能性と義務']) {
      await query.fill(spelling);
      await expect(modals).toBeVisible();
      await expect(query).toHaveValue(spelling);
    }
    await modals.locator('summary').press('Enter');
    await expect(modals.locator('.grammar-detail')).toBeVisible();
  });
});
