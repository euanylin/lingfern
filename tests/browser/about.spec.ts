import { expect, test, type Page } from '@playwright/test';
import { selectPicker } from './picker';
import { languagePacks } from '../../src/locales';
import { aboutCopy as t } from '../../src/app/aboutCopy';
import { localeSchema } from '../../src/shared/locale';
import { docsPath } from '../../src/shared/docs';
import quotes from '../../content/daily-quotes.json' with { type: 'json' };
import credits from '../../content/about-credits.json' with { type: 'json' };
import packages from '../../content/about-packages.json' with { type: 'json' };
import { readdirSync } from 'node:fs';
import sounds from '../../public/ipa/PHONEME_SOURCES.json' with { type: 'json' };
import recordings from '../../public/ipa/LANGUAGE_SOURCES.json' with { type: 'json' };
import wordSources from '../../public/ipa/SOURCES.json' with { type: 'json' };

async function prepareAbout(page: Page) {
  const external: string[] = [];
  page.context().on('request', request => { if (/^https:\/\/(rinuan\.org|github\.com)\//.test(request.url())) external.push(request.url()); });
  await page.setViewportSize({ width: 320, height: 640 });
  return external;
}

const otherLocales = localeSchema.options.filter(locale => locale !== 'en');
for (let start = 0; start < otherLocales.length; start += 5) {
  const group = otherLocales.slice(start, start + 5);
  test(`the English About page matches across display languages · ${group.join(', ')}`, async ({ page }) => {
    const external = await prepareAbout(page);
    const lessonCount = readdirSync('public/audio', { recursive: true, encoding: 'utf8' }).filter(path => path.endsWith('.mp3')).length;
    let englishText: string | undefined;
    for (const locale of ['en', ...group] as const) {
      const heading = languagePacks[locale].app.about;
      await page.goto('/settings');
      await selectPicker(page, (await page.locator('.settings-preferences .setting-trigger').first().getAttribute('aria-label'))!, locale);
      await expect(page.locator('a[href^="/docs"]')).toHaveAttribute('href', docsPath(locale));
      await page.getByRole('link', { name: heading, exact: true }).click();
      await expect(page.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
      await expect(page.locator('a[href^="/docs"]')).toHaveCount(0);
      await expect(page.locator('.about-page')).toHaveAttribute('lang', 'en');
      await expect(page.locator('.about-page')).toHaveAttribute('dir', 'ltr');
      expect(await page.locator('.about-page').evaluate(el => getComputedStyle(el).direction)).toBe('ltr');
      await expect(page.locator('.about-back')).toHaveText('←');
      await expect(page.locator('.about-back')).toHaveAccessibleName(languagePacks[locale].app.settings);
      await expect(page.getByRole('link', { name: 'Lingfern on GitHub', exact: true })).toHaveAttribute('href', 'https://github.com/euanylin/lingfern');
      const text = await page.locator('.about-page').innerText();
      englishText ??= text;
      expect(text).toBe(englishText);
      const overview = page.locator('.about-intro');
      await expect(overview.getByRole('heading', { name: 'Lingfern', exact: true })).toBeVisible();
      await expect(overview).toContainText(t.storage);
      await expect(overview).toContainText(t.connections);
      expect(await overview.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
        .toEqual(['/today', '/library', '/writing']);
      await expect(page.locator('.about-credits > :first-child')).toHaveText('© Euan Lin');
      await expect(page.locator('.about-credits > .about-project-terms')).toHaveCount(1);
      expect(text).toContain(t.ipaFont);
      expect(text).toContain(t.treeFont);
      await expect(page.getByRole('link', { name: 'DejaVu Sans Bold ↗' })).toHaveAttribute('href', 'https://dejavu-fonts.github.io/');
      await expect(page.getByRole('img', { name: 'Lingfern' }).last()).toBeVisible();
      const logo = page.locator('.about-logo .brand-symbol');
      await expect(logo).toBeVisible();
      expect(await logo.evaluate(el => {
        const rect = el.getBoundingClientRect(), css = getComputedStyle(el);
        return rect.width >= 200 && rect.width === rect.height && css.maskImage.includes('/icon.svg');
      })).toBe(true);
      await expect(page.locator('.about-signature,.about-signature-block')).toHaveCount(0);
      const repositories = page.locator('.about-projects a[target="_blank"]');
      await expect(repositories).toHaveText(credits.software.map(project => `${project.name} ↗`));
      await expect(page.locator('.about-credit-details summary')).toHaveText([`${t.embedded} (${credits.embedded.length})`, `${t.syntaxProjects} (${credits.syntax.length})`, `${t.indirect} (${packages.length})`, `${t.buildTools} (${credits.development.length})`, `${t.corpora} (${credits.corpora.length})`, `${t.quotes} (${quotes.quotes.length})`, `${t.originalRecordings} (${lessonCount})`, `${t.ipaSounds} (${sounds.length})`, `${t.englishExamples} (${wordSources.length})`, `${t.ipaLanguageRecordings} (${recordings.length})`]);
      const lessonRecordings = page.locator('.about-credit-details').filter({ has: page.getByText(`${t.originalRecordings} (${lessonCount})`, { exact: true }) });
      await lessonRecordings.locator('summary').click();
      await expect(lessonRecordings).toContainText(t.lessonCatalogues);
      await lessonRecordings.locator('summary').click();
      const dailyCredits = page.locator('.about-credit-details').filter({ has: page.getByText(`${t.quotes} (${quotes.quotes.length})`, { exact: true }) });
      await dailyCredits.locator('summary').click();
      await expect(dailyCredits.locator('li')).toHaveCount(1);
      await expect(dailyCredits.locator('li a')).toHaveAttribute('href', 'https://en.wikiquote.org/');
      await expect(dailyCredits.getByRole('link', { name: `${t.reuseNotes} ↗` })).toHaveAttribute('href', '/daily-quotes/README.md');
      await dailyCredits.locator('summary').click();
      await expect(page.locator('.mobile-nav a[href="/settings"]')).toHaveAttribute('aria-current', 'page');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(external).toHaveLength(0);
  });
}

test('About lists labelled contact links, credits and local licences', async ({ page }) => {
  const external = await prepareAbout(page);
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, 'en');
  await page.getByRole('link', { name: 'About', exact: true }).click();
  await expect(page.locator('.about-links a[href="https://rinuan.org/"]')).toBeVisible();
  await expect(page.locator('.about-links a[href="mailto:euan@rinuan.org"]')).toBeVisible();
  await expect(page.locator('.about-links a[href="https://github.com/euanylin"]')).toBeVisible();
  await expect(page.locator('.about-link-label')).toHaveText(['Blog', 'Email', 'GitHub']);
  for (const icon of ['book', 'mail', 'github']) {
    await expect(page.locator(`.about-${icon}-icon`)).toBeVisible();
    expect(await page.locator(`.about-${icon}-icon`).evaluate((el, name) => {
      const style = getComputedStyle(el);
      return style.maskImage.includes(name) && style.backgroundColor === getComputedStyle(document.querySelector('.about-link-arrow')!).color;
    }, icon)).toBe(true);
  }
  await expect(page.locator('.about-blogger-icon')).toHaveCount(0);
  await expect(page.locator('.about-credits a[href="/THIRD_PARTY_NOTICES.md"]')).toBeVisible();
  for (const [name, file] of [[t.projectCode, 'LICENSE'], [t.projectText, 'CC-BY-4.0.txt'], [t.projectNotice, 'NOTICE'], [t.brandTerms, 'BRAND.md']]) await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('href', `/licenses/lingfern/${file}`);
  await expect(page.locator('.about-credits')).toContainText(credits.ipaClassification.copyright);
  const sources = page.locator('.about-credit-details').filter({ has: page.getByText(`${t.corpora} (${credits.corpora.length})`, { exact: true }) });
  await sources.locator('summary').click();
  await expect(sources.locator('li a')).toHaveText(credits.corpora.map(source => `${source.name} ↗`));
  await sources.locator('summary').click();
  await page.getByText(`${t.ipaSounds} (${sounds.length})`).click();
  await expect(page.locator('.about-credit-details[open] li')).toHaveCount(sounds.length);
  const examples = page.locator('.about-credit-details').filter({ hasText: t.englishExamples });
  await examples.locator('summary').click();
  await expect(examples.locator('li').first()).toContainText(wordSources[0].playback.changes);
  await expect(page.locator('.about-credit-details[data-expanded]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => document.querySelector('.about-links')!.getBoundingClientRect().bottom <= document.querySelector('.mobile-nav')!.getBoundingClientRect().top)).toBe(true);
  expect(external).toHaveLength(0);
  await page.goto('/settings');
  await expect(page.getByRole('link', { name: /Audio sources|音频来源|音訊來源/ })).toHaveCount(0);
});

for (const locale of ['zh-Hans', 'en', 'ar'] as const) test(`${locale} keeps About English in desktop, narrow, dark and keyboard layouts`, async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  for (const [width, theme] of [[1440, 'light'], [375, 'dark'], [320, 'light']] as const) {
    await page.setViewportSize({ width, height: 812 });
    await selectPicker(page, languagePacks[locale].app.theme, theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('link', { name: languagePacks[locale].app.about, exact: true }).click();
    await expect(page.locator('.about-page')).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('.about-page')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.about-page')).toHaveCSS('direction', 'ltr');
    const logo = page.locator('.about-logo .brand-symbol');
    await expect(logo).toBeVisible();
    expect(await logo.evaluate(el => {
      const css = getComputedStyle(el);
      return css.maskImage.includes('/icon.svg') && css.backgroundColor !== 'rgba(0, 0, 0, 0)';
    })).toBe(true);
    await expect(page.locator('.about-signature')).toHaveCount(0);
    await expect(page.locator('.about-copyright')).toHaveText('© Euan Lin');
    await expect(page.locator('.about-logo')).toHaveCSS('border-bottom-width', '0px');
    await expect(page.locator('.about-credits')).toHaveCSS('border-top-width', '1px');
    if (width === 1440) {
      const sections = await page.locator('.about-credits > section').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
      expect(sections[0]).toBe(sections[1]);
    }
    await expect(page.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const back = page.locator('.about-back');
    await expect(back).toHaveText('←');
    await expect(back).toHaveAccessibleName(languagePacks[locale].app.settings);
    await expect(back.locator('span')).toHaveCSS('transform', locale === 'ar' ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none');
    await expect(back).toHaveCSS('text-decoration-line', 'none');
    const bounds = await back.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    await back.focus();
    await expect(back).toBeFocused();
    await back.press('Enter');
    await expect(page.getByRole('heading', { name: languagePacks[locale].app.settings, exact: true })).toBeVisible();
  }
});
