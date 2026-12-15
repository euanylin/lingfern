import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { languageOptions, languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const chart = JSON.parse(readFileSync('public/ipa/entries.json', 'utf8'));
test('a background IPA resource finishing after a history link keeps the user’s new focus', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/ipa/full-sounds.json', async route => { await pending; await route.continue(); });
  await page.goto('/library/ipa?q=i');
  const entry = page.locator('.ipa-entry[data-ipa="i"]');
  await expect(entry).toBeFocused();
  const word = entry.locator('.ipa-word');
  await word.focus();
  await expect(word).toBeFocused();
  const received = page.waitForResponse('**/ipa/full-sounds.json');
  release();
  await (await received).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(word).toBeFocused();
});

test('detailed IPA can reload just the failed chart while keeping the selected view', async ({ page }) => {
  let fullReads = 0, baseReads = 0;
  await page.route('**/ipa/entries.json', route => { baseReads++; return route.continue(); });
  await page.route('**/ipa/full-sounds.json', route => ++fullReads === 1 ? route.abort() : route.continue());
  await page.goto('/library/ipa');
  await expect(page.locator('.ipa-entry').first()).toBeVisible();
  const detailed = page.getByRole('button', { name: '详细版', exact: true });
  await detailed.click();
  const error = page.getByRole('alert');
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: '重试' }).press('Enter');
  await expect(page.locator('.ipa-full-chart')).toBeVisible();
  await expect(detailed).toHaveAttribute('aria-pressed', 'true');
  await expect(detailed).toBeFocused();
  await expect(error).toHaveCount(0);
  expect(fullReads).toBe(2);
  expect(baseReads).toBe(1);
});

test('enlarged IPA chart controls remain readable and operable across all interface languages', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const order = ['ar', 'zh', 'en', 'fr', 'de', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'es'];
  for (const { value: locale } of languageOptions) await test.step(locale, async () => {
    const context = await browser.newContext({ baseURL, locale, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.goto('/library/ipa');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const terms = languagePacks[locale].ipaChart;
      const key = page.locator('.ipa-notation > span');
      await expect(key).toHaveText([terms.kinds.phoneme + ' / /', terms.kinds.phone + ' [ ]']);
      await expect(page.locator('[data-section=phone] > h2')).toHaveText(terms.groups.phone);
      const modes = page.locator('.ipa-view-switch button');
      const chart = page.locator('.ipa-chart-controls');
      const trigger = chart.locator(':scope > .setting .setting-trigger');
      const menuOrder = () => chart.getByRole('option').evaluateAll(items => items.map(item => item.getAttribute('data-value')));
      await expect(trigger).toBeEnabled();
      await trigger.press('Enter');
      await expect(chart.getByRole('listbox')).toBeVisible();
      expect(await menuOrder()).toEqual(order);
      await page.keyboard.press('Escape');
      await modes.last().press('Enter');
      await expect(modes.last()).toHaveAttribute('aria-pressed', 'true');
      await expect(key).toHaveText([terms.kinds.phoneme + ' / /', terms.kinds.phone + ' [ ]']);
      const english = languagePacks.en.ipaChart;
      const chartBody = page.locator('.ipa-full-chart');
      await expect(chartBody.locator('.ipa-group > h2 + p').nth(0)).toHaveText(english.vowelGuide);
      await expect(chartBody.locator('#ipa-pulmonic + p')).toHaveText(english.consonantGuide);
      await expect(chartBody.locator('.ipa-classified h3')).toHaveText([english.categories['rhotic-vowel'], english.categories.diphthong]);
      await expect(chartBody.locator('p:not(:lang(en)), h3:not(:lang(en))')).toHaveCount(0);
      expect(await key.evaluateAll(nodes => nodes.every(node => node.getBoundingClientRect().left >= 0 && node.getBoundingClientRect().right <= innerWidth + 1))).toBe(true);
      await expect(trigger).toBeEnabled();
      await trigger.press('Enter');
      await expect(chart.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
      expect(await menuOrder()).toEqual(order);
      await page.keyboard.press('End');
      await expect(chart.locator('[role=option][data-value=es]')).toBeFocused();
      await page.keyboard.press('Home');
      await expect(chart.locator('[role=option][data-value=ar]')).toBeFocused();
      await page.keyboard.press('Space');
      expect(await menuOrder()).toEqual(order);
      await page.keyboard.press('Escape');
      await expect(trigger).toHaveAttribute('data-value', 'en,ar');
      await expect(page.locator('.ipa-legend')).toContainText(languagePacks[locale].ipaChart.shared);
      await expect(chart.locator('.setting-menu')).toHaveCount(0);
      const marking = chart.locator('.ipa-mark-controls .setting-trigger');
      await expect(marking).toHaveAccessibleName(terms.marking.label + ': ' + terms.marking.all);
      await marking.press('Enter');
      await expect(chart.getByRole('option')).toHaveText([terms.marking.all, terms.marking.phonemes, terms.marking.none]);
      await expect(chart.getByRole('option', { selected: true })).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(chart.locator('.setting-menu')).toHaveCount(0);
      const controls = page.locator('.ipa-chart-controls button');
      expect(await controls.evaluateAll(buttons => buttons.flatMap(button => {
        const box = button.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth + 1 && box.width >= 44 && box.height >= 44 && button.scrollWidth <= button.clientWidth + 1
          ? [] : [{ control: button.textContent, box: box.toJSON(), scroll: button.scrollWidth, width: button.clientWidth }];
      }))).toEqual([]);
      await modes.first().click();
      await expect(modes.first()).toHaveAttribute('aria-pressed', 'true');
    } finally { await context.close(); }
  });
});

for (const locale of ['zh-Hans', 'zh-Hant', 'en', 'ar'] as const) for (const theme of ['light', 'dark'] as const) test(`original simple IPA and detailed switch at ${locale}/${theme}`, async ({ page }, testInfo) => {
  await page.goto('/settings');
  await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
  await selectPicker(page, languagePacks[locale].app.theme, theme);
  await page.goto('/library/ipa');
  const t = languagePacks[locale].ipaChart;
  const simple = page.getByRole('button', { name: t.simple, exact: true });
  const detailed = page.getByRole('button', { name: t.detailed, exact: true });
  await expect(simple).toHaveAttribute('aria-pressed', 'true');
  await detailed.focus(); await detailed.press('Enter');
  await expect(detailed).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ipa-table')).toHaveCount(1);
  await simple.focus(); await simple.press('Enter');
  await expect(simple).toBeFocused(); await expect(simple).toHaveAttribute('aria-pressed', 'true');
  await expect(detailed).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.ipa-table')).toHaveCount(0);
  await expect(page.locator('.ipa-scope')).toContainText(t.scope);
  await expect(page.getByRole('link', { name: t.officialChart })).toBeVisible();
  await expect(page.locator('.ipa-grid')).toHaveCount(10);
  await expect(page.locator('.ipa-pair')).toHaveCount(8);
  await expect(page.locator('.ipa-group > h2')).toHaveText([t.groups.vowel, t.groups.consonant, t.groups.phone]);
  await expect(page.locator('[data-section=vowel] h3')).toHaveText([t.categories['simple-vowel'], t.categories.diphthong]);
  await expect(page.locator('[data-section=consonant] h3')).toHaveText([t.contrast, t.categories.stop, t.categories.fricative, t.categories.affricate, t.categories.nasal, t.categories.lateral, t.categories.approximant]);
  await expect(page.locator('[data-section=phone] [data-category=allophone] .ipa-source')).toHaveText(['/t/ →', '/t/ →']);
  await expect(page.locator('[data-section=phone] [data-category=allophone] .ipa-symbol')).toHaveText(['[ɾ]', '[ʔ]']);
  await expect(page.locator('[data-section=phone] h3')).toHaveText([t.categories['rhotic-vowel'], t.categories.allophone]);
  await expect(page.locator('[data-section=phone] [data-category=rhotic-vowel] .ipa-symbol')).toHaveText(['[ɝ]', '[ɚ]']);
  expect(await page.locator('.ipa-entry').evaluateAll(entries => entries.map(entry => entry.getAttribute('data-ipa')).sort())).toEqual([...chart.entries.map((entry: { ipa: string }) => entry.ipa), 'ɾ', 'ʔ'].sort());
  expect(await page.locator('.ipa-entry').first().evaluate(entry => [...entry.children].map(child => child.tagName))).toEqual(['BUTTON', 'BUTTON']);
  const word = page.getByRole('button', { name: `${t.playExample} see`, exact: true });
  const wordAudio = page.locator('audio');
  await wordAudio.evaluate((element: HTMLAudioElement) => { element.muted = true; });
  await word.click();
  await expect(word).toHaveAttribute('aria-pressed', 'true');
  await expect(wordAudio).toHaveAttribute('src', chart.entries.find((entry: { ipa: string }) => entry.ipa === 'i').audio);
  expect(await word.evaluate(button => {
    const span = button.querySelector('span')!;
    const mark = span.getBoundingClientRect().width;
    const entry = button.closest('.ipa-entry')!.getBoundingClientRect().width;
    return getComputedStyle(button).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(span).backgroundColor !== 'rgba(0, 0, 0, 0)' && mark < entry / 2 && mark < span.textContent!.length * 24 + 24;
  })).toBe(true);
  const longer = page.locator('.ipa-entry[data-ipa="ɑ"] .ipa-word span');
  expect(await longer.evaluate(span => span.getBoundingClientRect().width)).toBeGreaterThan(await word.locator('span').evaluate(span => span.getBoundingClientRect().width));
  await expect.poll(() => wordAudio.evaluate((element: HTMLAudioElement) => element.currentTime > 0 && !element.paused)).toBe(true);
  await word.click();
  await expect(word).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => wordAudio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true);
  await expect(page.locator('.ipa-entry .playback-icon')).toHaveCount(0);
  await expect(page.locator('.ipa-entry').first().locator('strong')).toHaveText('ee');
  // Measure 44px targets after finite entrance translations have settled.
  await page.locator('.ipa-page').evaluate(element => Promise.allSettled(element.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.animationName === 'content-in' && animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished)));
  for (const width of [1440, 640, 375, 320]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const header = await page.locator('.ipa-heading').evaluate(el => {
      const title = el.querySelector('h1')!, scope = el.querySelector('.ipa-scope')!, link = el.querySelector('a')!;
      return { title: title.getBoundingClientRect().toJSON(), scope: scope.getBoundingClientRect().toJSON(), link: link.getBoundingClientRect().toJSON(), background: getComputedStyle(link).backgroundColor, decorated: getComputedStyle(link).textDecorationLine };
    });
    expect(header.scope.top).toBeGreaterThanOrEqual(header.title.bottom);
    expect(header.link.height).toBeGreaterThanOrEqual(44);
    expect(header.background).toBe('rgba(0, 0, 0, 0)');
    expect(header.decorated).toBe('none');
    expect(Math.abs(header.link.top - header.title.top)).toBeLessThanOrEqual(1);
    const segments = await page.locator('.ipa-view-switch button').evaluateAll(buttons => buttons.map(button => ({ box: button.getBoundingClientRect().toJSON(), color: getComputedStyle(button).color, transform: getComputedStyle(button).transform })));
    expect(segments).toHaveLength(2);
    expect(Math.abs(segments[0].box.right - segments[1].box.left) < 1 || Math.abs(segments[1].box.right - segments[0].box.left) < 1).toBe(true);
    expect(segments[0].color).not.toBe(segments[1].color);
    expect(Math.abs(segments[0].box.width - segments[1].box.width)).toBeLessThan(1);
    expect(await page.locator('.ipa-view-switch').evaluate(element => getComputedStyle(element, '::before').backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    expect(segments.every(segment => segment.transform === 'none')).toBe(true);
    const columns = await page.locator('.ipa-grid').first().evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(width === 1440 ? 3 : width === 640 ? 2 : 1);
    expect(await page.locator('.ipa-entry button, .ipa-view-switch button').evaluateAll(buttons => buttons.length === 88 && buttons.every(button => { const box = button.getBoundingClientRect(); return box.width >= 44 && box.height >= 44; }))).toBe(true);
    if (width === 1440 || width === 375) await page.screenshot({ path: testInfo.outputPath(`simple-${width}.png`), fullPage: true });
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const audio = page.locator('audio');
  await audio.evaluate((audio: HTMLAudioElement) => { audio.muted = true; audio.loop = true; });
  await page.getByRole('button', { name: `${t.sound} /w/`, exact: true }).click();
  await expect.poll(() => audio.evaluate((audio: HTMLAudioElement) => audio.played.length > 0 && !audio.paused)).toBe(true);
  expect(await audio.getAttribute('src')).toBe(chart.entries.find((entry: { ipa: string }) => entry.ipa === 'w').soundAudio);
  await detailed.focus(); await detailed.press('Space');
  await expect(detailed).toBeFocused(); await expect(page.locator('.ipa-table')).toHaveCount(1);
  await expect(page.getByRole('button', { name: `${t.sound} [w]`, exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await audio.evaluate((audio: HTMLAudioElement) => !audio.paused)).toBe(true);
  await simple.click();
  const symbol = page.getByRole('button', { name: `${t.sound} /w/`, exact: true });
  await expect(symbol).toHaveAttribute('aria-pressed', 'true');
  expect(await audio.getAttribute('src')).toBe(chart.entries.find((entry: { ipa: string }) => entry.ipa === 'w').soundAudio);
  await symbol.click();
  await expect(symbol).toHaveAttribute('aria-pressed', 'false');
  expect(await audio.evaluate((audio: HTMLAudioElement) => audio.paused)).toBe(true);
  expect(await page.locator('.ipa-entry').count()).toBe(43);
});

test('enlarged consonant headers and symbol lists fit their columns', async ({ page }) => {
  await page.goto('/library/ipa');
  await page.locator('.ipa-view-switch button').last().click();
  await expect(page.locator('.ipa-table')).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  for (const width of [320, 768, 901, 940, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const overflow = await page.locator('.ipa-table th, .ipa-airstream h3, .ipa-airstream-row, .ipa-airstream-row > span, .ipa-symbol-item')
      .evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
    expect(overflow, String(width)).toEqual([]);
  }
});

test('IPA opens simple on every screen without overriding a manual choice on resize', async ({ page }) => {
  for (const width of [320, 375, 767, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/library/ipa');
    const automatic = '简易版';
    const manual = '详细版';
    await expect(page.getByRole('button', { name: automatic, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ipa-entry')).toHaveCount(43);
    await page.getByRole('button', { name: manual, exact: true }).click();
    await page.setViewportSize({ width: width <= 767 ? 1440 : 375, height: 900 });
    await expect(page.getByRole('button', { name: manual, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: manual, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('button', { name: automatic, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ipa-entry')).toHaveCount(43);
  }
});

for (const theme of ['light', 'dark'] as const) test(`detailed IPA keeps complete columns and page scrolling at every aspect ratio in ${theme}`, async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 812 }, hasTouch: true, locale: 'zh-CN', colorScheme: theme, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    await page.goto('/library/ipa');
    await expect(page.getByRole('button', { name: '简易版', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: '详细版', exact: true }).tap();
    await expect(page.locator('.ipa-group > h2')).toHaveText(['Vowels', 'Consonants (pulmonic)', 'Consonants (non-pulmonic)', 'Other symbols', 'Affricates (examples)', 'Diacritics', 'Suprasegmentals', 'Tones and word accents']);
    for (const [width, height] of [[320, 480], [375, 812], [667, 375], [767, 1024], [768, 375], [1024, 600], [1440, 420], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.locator('.ipa-classified').evaluateAll(rows => rows.length === 2 && rows.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
      const scroll = page.locator('.ipa-table-consonants').locator('..');
      await scroll.scrollIntoViewIfNeeded();
      await scroll.evaluate(el => { el.scrollLeft = 0; el.scrollTop = 0; });
      const rowHeader = page.locator('.ipa-table-consonants tbody th').first();
      const columnHeader = page.locator('.ipa-table-consonants thead th').nth(1);
      const beforeRow = (await rowHeader.boundingBox())!, beforeCol = (await columnHeader.boundingBox())!;
      expect(beforeRow.width).toBe(96);
      expect(await scroll.evaluate(el => el.querySelector('table')!.getBoundingClientRect().width >= el.clientWidth - 1)).toBe(true);
      for (const container of await page.locator('.ipa-table-scroll, .ipa-vowel-scroll').all()) {
        expect(await container.evaluate(el => ({ fullHeight: el.scrollHeight <= el.clientHeight + 1, maxHeight: getComputedStyle(el).maxHeight, verticalChaining: getComputedStyle(el).overscrollBehaviorY }))).toEqual({ fullHeight: true, maxHeight: 'none', verticalChaining: 'auto' });
      }
      expect(await page.locator('.ipa-table-scroll').evaluateAll(elements => elements.every(element => getComputedStyle(element).scrollbarWidth === 'none'))).toBe(true);
      if (width <= 1024) expect(await scroll.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
      expect(await scroll.evaluate(el => {
        const table = el.querySelector('table')!.getBoundingClientRect(), box = el.getBoundingClientRect();
        return table.top >= box.top && table.bottom <= box.top + el.clientTop + el.clientHeight + 1;
      })).toBe(true);
      await scroll.evaluate(el => { el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight; });
      expect(Math.abs((await rowHeader.boundingBox())!.x - beforeRow.x)).toBeLessThanOrEqual(1);
      expect(Math.abs((await columnHeader.boundingBox())!.y - beforeCol.y)).toBeLessThanOrEqual(1);
      expect(await scroll.evaluate(el => el.scrollTop)).toBe(0);
      for (const container of [page.locator('.ipa-vowel-scroll'), scroll]) {
        await container.scrollIntoViewIfNeeded();
        const box = (await container.boundingBox())!;
        await page.mouse.move(Math.max(20, box.x + 30), (Math.max(96, box.y) + Math.min(height - 60, box.y + box.height)) / 2);
        const before = await page.evaluate(() => scrollY);
        await page.mouse.wheel(0, 180);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
        expect(await container.evaluate(el => el.scrollTop)).toBe(0);
      }
      await scroll.evaluate(el => { el.scrollLeft = 0; el.scrollTop = 0; });
      await expect.poll(() => page.locator('.ipa-vowel-scroll').evaluate(el => {
        const bounds = el.getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && [...el.querySelectorAll('.ipa-vowel-columns span')].every(label => {
          const box = label.getBoundingClientRect();
          return box.left >= bounds.left - 1 && box.right <= bounds.right + 1;
        });
      })).toBe(true);
      expect(await page.locator('.ipa-vowel-columns span').evaluateAll(labels => labels.every(label => {
        const chart = label.closest('.ipa-vowel-scroll')!.getBoundingClientRect(), box = label.getBoundingClientRect();
        return box.left >= chart.left - 1 && box.right <= chart.right + 1;
      }))).toBe(true);
      expect(await page.locator('.ipa-symbol-item .ipa-entry button').evaluateAll(buttons => buttons.length > 0 && buttons.every(button => { const box = button.getBoundingClientRect(); return box.width >= 44 && box.height >= 44; }))).toBe(true);
      expect(await page.locator('.ipa-table-scroll .ipa-entry button, .ipa-vowel-scroll .ipa-entry button').evaluateAll(buttons => buttons.length > 0 && buttons.every(button => parseFloat(getComputedStyle(button).fontSize) >= 16))).toBe(true);
      expect(await page.locator('.ipa-entry button').count()).toBe(126);
      await expect(page.locator('.ipa-entry .playback-icon')).toHaveCount(0);
      if (width === 375 || width === 1440 && height === 420) await page.screenshot({ path: testInfo.outputPath(`detailed-${width}x${height}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 320, height: 480 });
    await page.evaluate(() => document.documentElement.style.fontSize = '200%');
    for (const container of await page.locator('.ipa-table-scroll, .ipa-vowel-scroll').all()) expect(await container.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await page.locator('.ipa-vowel-scroll').focus();
    const beforeKeyboard = await page.evaluate(() => scrollY);
    await page.keyboard.press('PageDown');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(beforeKeyboard);
    expect(await page.locator('.ipa-vowel-scroll').evaluate(el => el.scrollTop)).toBe(0);
  } finally { await context.close(); }
});
