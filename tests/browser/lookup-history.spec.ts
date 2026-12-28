import { expect, test } from '@playwright/test';
import { selectPicker } from './picker';

test('a grammar search link truncates a long query at a Unicode character boundary', async ({ page }) => {
  const prefix = 'a'.repeat(79);
  await page.goto('/library/grammar?q=' + encodeURIComponent(prefix + '🌿'));
  await expect(page.locator('.reference-search textarea')).toHaveValue(prefix);
  await expect(page.locator('.online-lookup-links a')).toHaveAttribute('href', new RegExp('q=' + prefix + '$'));
});

test('lookup history recovers from a transient read error without leaving the page', async ({ page }) => {
  await page.goto('/library');
  const link = page.locator('.library-history-entry a');
  await expect(link).toBeVisible();
  await page.evaluate(async () => {
    const { recordLookup } = await import('/src/data/lookupHistory.ts' as string);
    const { db } = await import('/src/data/db.ts' as string);
    await recordLookup('local-guest', 'dictionary', 'example');
    const table = db.table('syncEvents'), where = table.where.bind(table);
    table.where = (index: string) => {
      const clause = where(index), equals = clause.equals.bind(clause);
      clause.equals = (key: string[]) => {
        if (index === '[profileId+type]' && key[1] === 'lookup') throw new Error('TRANSIENT_READ_FAILURE');
        return equals(key);
      };
      return clause;
    };
    (window as unknown as { restoreHistoryRead: () => void }).restoreHistoryRead = () => { table.where = where; };
  });
  await link.click();
  const history = page.locator('.lookup-history');
  await expect(history.getByRole('alert')).toBeVisible();
  await page.evaluate(() => (window as unknown as { restoreHistoryRead: () => void }).restoreHistoryRead());
  await history.getByRole('button', { name: '重试', exact: true }).press('Enter');
  await expect(history.locator('.history strong')).toHaveText('example');
  await expect(history.getByRole('alert')).toHaveCount(0);
  await expect(history.getByRole('heading', { level: 1 })).toBeFocused();
});

test('enlarged German grammar headings and lookup links wrap inside the narrow page', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'de-DE', viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto('/library/grammar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.locator('.grammar-results summary').first().waitFor();
    const items = page.locator('.online-lookup-links a, .grammar-results summary');
    expect(await items.evaluateAll(elements => elements.every(element => {
      const box = element.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && element.scrollWidth <= element.clientWidth + 1;
    }))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally { await context.close(); }
});

test('reference history persists per profile and reopens dictionary, usage and IPA destinations', async ({ page }) => {
  await page.goto('/library');
  await page.locator('.library-history-entry a').click();
  await expect(page.getByText('暂无查询记录。')).toBeVisible();
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox');
  await query.fill('apple'); await query.press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await page.goto('/library/grammar');
  await page.getByRole('textbox').fill('since / for');
  await expect(page.locator('.grammar-results summary')).toHaveCount(1);
  await page.locator('.grammar-results summary').click();
  await expect(page.getByText('I have lived here since 2020.', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest')).some((row: {kind: string}) => row.kind === 'grammar'))).toBe(true);
  await page.goto('/library/ipa');
  await expect(page.getByRole('button', { name: '简易版', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.ipa-entry[data-ipa=i] button').first().click();
  await expect.poll(() => page.evaluate(async () => (await (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest')).some((row: {kind: string}) => row.kind === 'ipa'))).toBe(true);
  await page.goto('/library/history'); await page.reload();
  await expect(page.locator('.history')).toHaveCount(3);
  await page.locator('.history a').filter({ hasText: 'apple' }).click();
  await expect(page.getByRole('textbox')).toHaveValue('apple');
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await page.goBack();
  await page.locator('.history a').filter({ hasText: 'since / for' }).click();
  await expect(page.getByRole('textbox')).toHaveValue('since / for');
  await expect(page.locator('.grammar-results details')).toHaveAttribute('open', '');
  await page.goBack();
  const ipa = page.locator('.history a[href="/library/ipa?q=i"]');
  await expect(ipa.locator('strong')).toHaveText('i');
  await ipa.click();
  await expect(page.locator('.ipa-entry[tabindex]')).toBeFocused();
  const simple = page.getByRole('button', { name: '简易版', exact: true });
  await simple.focus(); await simple.press('Enter');
  await expect(simple).toBeFocused();
  await expect(page.locator('.ipa-grid .ipa-entry[tabindex]')).toHaveAttribute('data-ipa', 'i');
  await expect(page.locator('.ipa-grid .ipa-entry')).toHaveCount(43);
  expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.paused)).toBe(true);
  await page.goBack(); await expect(page.locator('.history')).toHaveCount(3);
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    await settings.put({ key: 'profile:other:lookupHistory', value: JSON.stringify([{ kind: 'dictionary', term: 'pear', lookedUpAt: new Date().toISOString() }]) });
  });
  await page.reload(); await expect(page.locator('.history')).toHaveCount(3);
  await expect(page.locator('.history')).not.toContainText(['pear']);
});

for (const locale of ['zh-Hans', 'zh-Hant', 'en']) test(`history entry matches Today style and aligns with the Library title above references (${locale})`, async ({ page }) => {
    await page.goto('/settings'); await selectPicker(page, (await page.locator('.setting-trigger').first().getAttribute('aria-label'))!, locale);
    for (const theme of ['light', 'dark']) {
      await page.goto('/settings'); await selectPicker(page, (await page.locator('.setting-trigger').nth(1).getAttribute('aria-label'))!, theme);
      for (const width of [1440, 375, 320]) {
        await page.setViewportSize({ width, height: 812 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/today'); await page.mouse.move(0, 0);
        const style = await page.locator('.records-link').evaluate(el => { const css = getComputedStyle(el); return [css.color, css.fontSize, css.minHeight, css.borderRadius, css.textDecorationLine]; });
        await page.goto('/library'); await page.mouse.move(0, 0);
        const link = page.locator('.library-history-entry a');
        expect(await link.evaluate(el => { const css = getComputedStyle(el); return [css.color, css.fontSize, css.minHeight, css.borderRadius, css.textDecorationLine]; })).toEqual(style);
        await expect(link).toHaveText(locale === 'zh-Hans' ? '历史记录' : locale === 'zh-Hant' ? '歷史紀錄' : 'History');
        const title = await page.locator('main h1').boundingBox(), button = await link.boundingBox(), references = await page.locator('.library-references').boundingBox();
        expect(Math.abs(button!.y + button!.height / 2 - title!.y - title!.height / 2)).toBeLessThanOrEqual(1);
        expect(button!.x).toBeGreaterThanOrEqual(title!.x + title!.width);
        expect(button!.y + button!.height).toBeLessThanOrEqual(references!.y);
        expect(references!.y - title!.y - title!.height).toBeLessThanOrEqual(56);
        expect(button!.height).toBeGreaterThanOrEqual(44); expect(button!.width).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await link.focus(); await expect(link).toBeFocused(); await link.press('Enter');
        await expect(page.locator('.lookup-history h1')).toBeVisible();
        if (locale === 'zh-Hans' && ((width === 1440 && theme === 'light') || (width === 320 && theme === 'dark'))) await page.screenshot({ path: `output/playwright/lookup-history-${width}-${theme}-zh-Hans-empty.png`, fullPage: true });
      }
    }
});

test('a failed history write preserves lookup results and reports the save failure', async ({ page }) => {
  await page.goto('/library/dictionary');
  await page.evaluate(async () => {
    const { syncEvents } = await import('/src/data/db.ts' as string);
    syncEvents.hook('creating', () => { throw new Error('WRITE_FAILED'); });
  });
  await page.getByRole('textbox').fill('apple'); await page.getByRole('textbox').press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await expect(page.locator('.dictionary [role=alert]')).toContainText('查询记录未保存');
});

test('usage entries retry after a temporary failure while preserving the search', async ({ page }) => {
  let reads = 0;
  await page.route('**/grammar/entries.json', route => ++reads === 1 ? route.abort() : route.continue());
  await page.goto('/library/grammar');
  const search = page.getByRole('textbox');
  await search.fill('each / every');
  const error = page.getByRole('alert');
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: '重试' }).press('Enter');
  await expect(page.locator('#grammar-each-every summary')).toBeVisible();
  await expect(search).toHaveValue('each / every');
  await expect(search).toBeFocused();
  await expect(error).toHaveCount(0);
  expect(reads).toBe(2);
});

test('native usage expansion records the displayed entry', async ({ page }) => {
  await page.goto('/library/grammar?q=each%20%2F%20every');
  await expect(page.locator('#grammar-each-every')).toHaveAttribute('open', '');
  await expect.poll(() => page.evaluate(async () => (await (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest')).some((row: { kind: string; term: string }) => row.kind === 'grammar' && row.term === 'each / every'))).toBe(true);
});

test('usage history reopens its entry after a delayed translation loads', async ({ page }) => {
  await page.goto('/settings');
  const language = page.locator('.settings-language .setting-trigger');
  await selectPicker(page, (await language.getAttribute('aria-label'))!, 'fr');
  await page.evaluate(async () => {
    const { recordLookup } = await import('/src/data/lookupHistory.ts' as string);
    await recordLookup('local-guest', 'grammar', 'each / every');
  });
  await page.goto('/library/history');
  const overlayReady = Promise.withResolvers<void>();
  await page.route('**/grammar/i18n/fr.json', async route => {
    await overlayReady.promise;
    await route.continue();
  });
  const grammarResponse = page.waitForResponse('**/grammar/entries.json');
  await page.getByRole('link', { name: /each \/ every/ }).click();
  await (await grammarResponse).finished();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  overlayReady.resolve();
  const entry = page.locator('#grammar-each-every');
  await expect(entry.locator('summary small')).toHaveAttribute('lang', 'fr');
  await expect(entry).toHaveAttribute('open', '');
  await expect(entry.locator('.grammar-detail')).toBeVisible();
});

test('related usage navigation records its destination', async ({ page }) => {
  await page.goto('/library/grammar');
  const entry = page.locator('#grammar-each-every');
  await entry.locator('summary').click();
  const related = entry.locator('.grammar-related').first(), target = (await related.innerText()).trim();
  await related.focus();
  await related.press('Enter');
  await expect(page.getByRole('textbox')).toHaveValue(target);
  const destination = page.locator('.grammar-results details').filter({ has: page.getByText(target, { exact: true }).and(page.locator('summary strong')) });
  await expect(destination).toHaveAttribute('open', '');
  await expect(destination.locator('summary')).toBeFocused();
  await expect(destination.locator('.grammar-detail')).toBeVisible();
  await expect.poll(() => page.evaluate(async term => (await (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest')).some((row: { kind: string; term: string }) => row.kind === 'grammar' && row.term === term), target)).toBe(true);
});

test('IPA selections enter history even when playback fails', async ({ page }) => {
  await page.goto('/library/ipa');
  await page.evaluate(() => { HTMLMediaElement.prototype.play = async () => { throw new DOMException('Playback unavailable', 'NotAllowedError'); }; });
  await page.locator('.ipa-entry[data-ipa=i] button').first().click();
  await expect(page.locator('.ipa-page [role=alert]')).toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest')).some((row: { kind: string; term: string }) => row.kind === 'ipa' && row.term === 'i'))).toBe(true);
});

for (const [locale, width, theme] of [['zh-Hans', 1440, 'light'], ['zh-Hans', 1440, 'dark'], ['zh-Hans', 375, 'light'], ['zh-Hans', 375, 'dark'], ['zh-Hant', 375, 'dark'], ['en', 320, 'light']] as const) {
  test(`history rows share one card with concise dates: ${locale}/${width}/${theme}`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5173', viewport: { width, height: 812 }, colorScheme: theme, locale: 'zh-CN', timezoneId: 'Asia/Shanghai', hasTouch: width === 375, isMobile: width === 375, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date('2026-10-24T13:23:23.000Z'));
      await page.goto('/today');
      await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
      await page.evaluate(async locale => {
        const path = '/src/data/db.ts', { settings } = await import(path);
        await settings.bulkPut([
          { key: 'profile:local-guest:locale', value: locale },
          { key: 'profile:local-guest:lookupHistory', value: JSON.stringify([
            { kind: 'dictionary', term: 'dad', lookedUpAt: '2026-10-24T13:23:23.000Z' },
            { kind: 'dictionary', term: 'ephemeral', lookedUpAt: '2026-10-23T10:02:23.000Z' },
            { kind: 'ipa', term: 'æ', lookedUpAt: '2026-10-22T01:15:23.000Z' },
            { kind: 'grammar', term: 'affect', lookedUpAt: '2026-10-20T06:40:23.000Z' },
          ]) },
        ]);
      }, locale);
      await page.goto('/library/history');
      const list = page.locator('.lookup-history-list'), rows = list.locator('.history');
      await expect(rows).toHaveCount(4);
      await expect(page.locator('.lookup-history .history-grid')).toHaveCount(0);
      await expect(rows.first().locator('time')).toHaveText(`${locale === 'en' ? 'Today' : '今天'} 21:23`);
      await expect(rows.nth(1).locator('time')).toContainText('18:02');
      if (locale !== 'en') await expect(rows.nth(1).locator('time')).toHaveText('2026/10/23 18:02');
      for (const row of await rows.all()) {
        const link = row.locator('a');
        await expect(link).toHaveCSS('text-decoration-line', 'none');
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await row.locator('time').innerText()).not.toMatch(/\d{2}:\d{2}:\d{2}/);
      }
      await expect(rows.nth(1)).toHaveCSS('border-top-width', '1px');
      const buttons = await rows.locator('.history-delete').evaluateAll(elements => elements.map(element => { const rect = element.getBoundingClientRect(); return { x: rect.x, width: rect.width }; }));
      expect(Math.max(...buttons.map(button => button.x)) - Math.min(...buttons.map(button => button.x))).toBeLessThanOrEqual(1);
      expect(Math.max(...buttons.map(button => button.width)) - Math.min(...buttons.map(button => button.width))).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `output/playwright/lookup-history-list-${width}-${theme}-${locale}.png`, fullPage: true });
      await list.screenshot({ path: `output/playwright/lookup-history-card-${width}-${theme}-${locale}.png` });
      const link = rows.first().locator('a');
      await link.focus(); await expect(link).toHaveCSS('outline-style', 'solid');
      await link.press('Enter');
      await expect(page.getByRole('textbox')).toHaveValue('dad');
    } finally { await context.close(); }
  });
}
