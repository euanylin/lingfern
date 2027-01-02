import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { aboutCopy } from '../../src/app/aboutCopy';
import credits from '../../content/about-credits.json' with { type: 'json' };
import packages from '../../content/about-packages.json' with { type: 'json' };

// Static response headers require the Worker preview, rather than Vite.
test.use({ baseURL: 'http://127.0.0.1:8787', serviceWorkers: 'block' });

test('About licence links display their original text without downloading', async ({ page, baseURL }) => {
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  await page.goto('/settings/about');
  await expect(page.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
  async function revealSources() {
    for (const label of [aboutCopy.corpora, aboutCopy.quotes]) {
      const summary = page.locator('summary').filter({ hasText: label });
      if (await summary.locator('..').getAttribute('open') === null) await summary.click();
    }
  }
  await revealSources();
  const paths = await page.locator('.about-credits a[href^="/"]:visible').evaluateAll(links => links.map(link => link.getAttribute('href')!));
  expect(paths).toEqual([
    '/licenses/lingfern/LICENSE', '/licenses/lingfern/CC-BY-4.0.txt', '/licenses/lingfern/NOTICE', '/licenses/lingfern/BRAND.md',
    ...credits.software.flatMap(project => project.notice ? [project.notice.replaceAll('@', '%40')] : []),
    '/THIRD_PARTY_NOTICES.md', '/dictionary/oewn-2025/README.md', '/dictionary/oewn-2025/LICENSE.md',
    '/dictionary/oewn-2025/WNDB_License.txt', '/grammar/README.md', '/ipa/README.md',
    '/ipa/CC-BY-SA-3.0.txt', '/ipa/CC-BY-SA-4.0.txt', '/licenses/fern-phonetic/OFL.txt', '/licenses/fern-tree/LICENSE',
    '/licenses/applied-linguistics-research-skill-pack/README.md', '/corpus/gutenberg-license.txt', '/corpus/VOA-LICENSE.txt',
    '/corpus/open-reading-NOTICE.md', '/corpus/open-reading-CC-BY-4.0.txt', '/corpus/reading-expansion-NOTICE.md',
    '/corpus/librispeech-NOTICE.md', '/daily-quotes/README.md', '/daily-quotes/CC-BY-SA-4.0.txt',
  ]);
  for (const pathname of paths) {
    const original = readFileSync(`public${decodeURIComponent(pathname)}`, 'utf8');
    const response = await page.request.get(pathname);
    expect(response.status(), pathname).toBe(200);
    expect(response.headers()['content-type'], pathname).toBe('text/plain; charset=utf-8');
    expect(response.headers()['content-disposition'] ?? '', pathname).not.toMatch(/attachment/i);
    expect(response.headers()['x-content-type-options'], pathname).toBe('nosniff');
    expect(await response.text(), pathname).toBe(original);
    await Promise.all([
      page.waitForURL(`${baseURL}${pathname}`),
      page.locator(`.about-credits a[href="${pathname}"]`).click(),
    ]);
    await expect(page.locator('body')).toContainText(original.split('\n').find(line => line.trim())!);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
    if (pathname !== paths.at(-1)) await revealSources();
  }
  expect(downloads).toEqual([]);
  const dictionary = await page.request.head('/dictionary/oewn-2025/b.json');
  expect(dictionary.headers()['content-type']).toMatch(/application\/json/);
  expect((await page.request.get('/licenses/missing-LICENSE')).status()).toBe(404);
});

for (const [title, projects] of [[aboutCopy.syntaxProjects, credits.syntax], [aboutCopy.embedded, credits.embedded]] as const)
test(`About displays the original notices for ${title}`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/settings/about');
  const summary = page.locator('summary').filter({ hasText: title });
  await summary.click();
  const rows = summary.locator('..').locator('li');
  await expect(rows).toHaveCount(projects.length);
  for (const [index, project] of projects.entries()) {
    const row = rows.nth(index);
    await expect(row).toContainText(project.license);
    await expect(row).toContainText(project.role);
    await expect(row.getByRole('link', { name: `${project.name} ↗`, exact: true })).toHaveAttribute('href', project.url);
    const href = await row.getByRole('link', { name: `${project.name}: ${aboutCopy.sourceNotice}` }).getAttribute('href');
    expect(decodeURIComponent(href!)).toBe(project.notice);
    const document = await page.request.get(href!, { maxRedirects: 0 });
    expect(document.status(), project.name).toBe(200);
    expect(document.headers()['content-type'], project.name).toMatch(/^text\/plain/);
    expect(await document.text(), project.name).toBe(readFileSync(`public${project.notice}`, 'utf8'));
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('About links each indirect package to its source and every included licence on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/settings/about');
  await page.locator('summary').filter({ hasText: aboutCopy.indirect }).click();
  const list = page.locator('.about-packages');
  await expect(list).toBeVisible();
  const links = await list.locator('a').evaluateAll(items => items.map(link => [link.textContent, decodeURIComponent(link.getAttribute('href')!)]));
  expect(links).toEqual(packages.flatMap(({ name, url, notices }) => [[name + ' ↗', url], ...notices.map(({ license, notice }) => [license, notice])]));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('audio credits link to the complete lesson and IPA manifests', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/settings/about');
  for (const label of [aboutCopy.originalRecordings, aboutCopy.ipaSounds, aboutCopy.englishExamples, aboutCopy.ipaLanguageRecordings]) {
    const summary = page.locator('summary').filter({ hasText: label });
    await summary.click();
    const section = summary.locator('..');
    await expect(section).toHaveJSProperty('open', true);
    await expect(section).not.toHaveAttribute('data-expanded', /.+/);
  }
  const paths = await page.locator('.about-credits a[href$=".json"]:visible').evaluateAll(links => links.map(link => link.getAttribute('href')!));
  const lessons = readdirSync('public/audio', { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.json'));
  expect(paths.sort()).toEqual([...lessons.map(file => '/audio/' + file), '/ipa/SOURCES.json', '/ipa/PHONEME_SOURCES.json', '/ipa/LANGUAGE_SOURCES.json'].sort());
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.headers()['content-type'], path).toContain('application/json');
    expect(await response.text(), path).toBe(readFileSync('public' + path, 'utf8'));
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
