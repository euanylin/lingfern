import { expect, test } from '@playwright/test';

test.use({ locale: 'fr-FR', viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });

test('restores localized grammar after reconnecting without resetting the current search', async ({ context, page }) => {
  let translationAvailable = false;
  await page.route('**/grammar/i18n/fr.json', route => translationAvailable ? route.continue() : route.abort());
  await page.goto('/library/grammar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

  const query = page.locator('.reference-search textarea');
  const question = page.locator('#grammar-passive summary small');
  await expect(question).toHaveAttribute('lang', 'en');
  await query.fill('passive');
  await expect(question).toBeVisible();

  await context.setOffline(true);
  await expect(page.locator('.online-lookup-links a')).toHaveCount(0);
  await expect(question).toBeVisible();
  translationAvailable = true;
  await context.setOffline(false);

  await expect(question).toHaveAttribute('lang', 'fr');
  await expect(question).toHaveText('Quand la chose touchée doit-elle devenir le sujet ?');
  await expect(query).toHaveValue('passive');
  await expect(query).toBeFocused();
});

test('editing a restored query before translation arrives cancels its automatic expansion', async ({ page }) => {
  const translation = Promise.withResolvers<void>();
  await page.route('**/grammar/i18n/fr.json', async route => {
    await translation.promise;
    await route.continue();
  });
  await page.goto('/library/grammar?q=each%20%2F%20every');
  const query = page.locator('.reference-search textarea');
  try {
    await expect(query).toHaveValue('each / every');
    await query.fill('each');
  } finally { translation.resolve(); }
  const previous = page.locator('#grammar-each-every');
  await expect(previous.locator('summary small')).toHaveAttribute('lang', 'fr');
  await expect(query).toHaveValue('each');
  await expect(query).toBeFocused();
  await expect(previous).not.toHaveAttribute('open', '');
  const terms = await page.evaluate(async () => {
    const { readLookupHistory } = await import('/src/data/lookupHistory.ts' as string);
    return (await readLookupHistory('local-guest')).map((record: { term: string }) => record.term);
  });
  expect(terms).not.toContain('each / every');
});
