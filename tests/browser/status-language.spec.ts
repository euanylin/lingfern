import { expect, test } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { changeLanguage } from './picker';

for (const entry of [
  { url: '/library/dictionary', field: '#dictionary-query', value: '??', message: (locale: 'en' | 'zh-Hans') => languagePacks[locale].dictionary.invalid },
  { url: '/library/trees', field: '#tree-source', value: '[S Kim [V left ->8]]', message: (locale: 'en' | 'zh-Hans') => languagePacks[locale].treeDiagram.invalidLeafLink },
]) test(`validation on ${entry.url} follows a language change in another tab without losing input`, async ({ page, context }) => {
  await page.goto(entry.url);
  const settings = await context.newPage();
  await settings.goto('/settings');
  const field = page.locator(entry.field);
  await field.fill(entry.value);
  await field.press('Enter');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(entry.message('zh-Hans'));
  await changeLanguage(settings, page, 'en');
  await expect(field).toHaveValue(entry.value);
  await expect(alert).toContainText(entry.message('en'));
  await changeLanguage(settings, page, 'zh-Hans');
  await expect(alert).toContainText(entry.message('zh-Hans'));
});

test('cancelling a download uses the current language and preserves the selection', async ({ page, context }) => {
  await page.goto('/library');
  const settings = await context.newPage();
  await settings.goto('/settings');
  const selected = page.locator('.package-row').filter({ hasText: '英语用法词典' }).locator('input');
  await selected.check();
  const id = await selected.getAttribute('aria-describedby');
  const row = page.locator(`.package-row input[aria-describedby="${id}"]`);
  await page.evaluate(() => {
    const installing = Object.assign(new EventTarget(), { state: 'installing' });
    const registration = Object.assign(new EventTarget(), { installing, active: null, waiting: null });
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => registration });
  });
  await page.getByRole('button', { name: languagePacks['zh-Hans'].offlineInstall.start, exact: true }).click();
  const cancel = page.locator('.offline-download-progress button');
  await expect(cancel).toBeEnabled();
  await changeLanguage(settings, page, 'en');
  await cancel.click();
  const alert = page.locator('.offline-install [role=alert]');
  await expect(alert).toHaveText(languagePacks.en.offlineInstall.cancelled);
  await expect(row).toBeChecked();
  await changeLanguage(settings, page, 'zh-Hans');
  await expect(alert).toHaveText(languagePacks['zh-Hans'].offlineInstall.cancelled);
  await expect(selected).toBeChecked();
});
