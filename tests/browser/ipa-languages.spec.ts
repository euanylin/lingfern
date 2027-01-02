import { tabKey } from './keyboard';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import recordings from '../../public/ipa/LANGUAGE_SOURCES.json' with { type: 'json' };
import { ipaChartSchema } from '../../src/app/ipaTables';
import { ipaComparison, ipaInventory, isPhoneme, notation, simpleCategory, simpleSection, simpleSections, sourceNotation, type IpaLanguage } from '../../src/app/ipaInventories';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const recording = (language: string, label: string) => recordings.find(row => row.language === language && row.label === label)!.path;
const english = ipaChartSchema.parse(JSON.parse(readFileSync('public/ipa/entries.json', 'utf8'))).entries;
const copy = languagePacks['zh-Hans'].ipaChart;
const trigger = (page: Page) => page.locator('.ipa-chart-controls > .setting .setting-trigger');
const markPicker = (page: Page) => page.locator('.ipa-mark-controls .setting-trigger');
const modes = (page: Page) => page.locator('.ipa-view-switch button');
const option = (page: Page, code: IpaLanguage) => page.locator(`.ipa-chart-controls [role=option][data-value="${code}"]`);
const sound = (page: Page, symbol: string) => page.locator(`.ipa-entry[data-ipa="${symbol}"] .ipa-symbol`);
const rings = (page: Page, role: string) => page.locator(`.ipa-entry .ipa-${role}`).evaluateAll(nodes => nodes.map(node => node.closest('article')!.dataset.ipa).sort());

async function checkPair(page: Page, primary: IpaLanguage, comparison?: IpaLanguage) {
  const selected = comparison ? [primary, comparison] : [primary];
  await expect(trigger(page)).toHaveAttribute('data-value', selected.join(','));
  if (comparison) await expect(page.locator('.ipa-legend > [data-language]')).toHaveCount(2);
  else await expect(page.locator('.ipa-legend')).toHaveCount(0);
  await expect(markPicker(page)).toHaveAttribute('data-value', 'all');
  expect(await rings(page, 'primary')).toEqual(ipaInventory(primary, english).map(item => item.ipa).sort());
  expect(await rings(page, 'comparison')).toEqual(comparison ? ipaInventory(comparison, english).map(item => item.ipa).sort() : []);
}

test('IPA preferences merge language and marking choices across tabs', async ({ page, context }) => {
  await page.goto('/library/ipa');
  await modes(page).last().click();
  await expect(markPicker(page)).toHaveAttribute('data-value', 'all');
  const other = await context.newPage();
  try {
    await other.goto('/library/ipa');
    await selectPicker(other, copy.primary, 'ja');
    await selectPicker(page, copy.marking.label, 'none');
    await expect(trigger(page)).toHaveAttribute('data-value', 'ja');
    await selectPicker(other, copy.primary, 'de');
    await page.reload();
    await expect(trigger(page)).toHaveAttribute('data-value', 'de');
    await modes(page).last().click();
    await expect(markPicker(page)).toHaveAttribute('data-value', 'none');
  } finally { await other.close(); }
});

test('retrying IPA preferences reads the original selection and saves only a later user change', async ({ page }) => {
  await page.goto('/library/ipa');
  await expect(trigger(page)).toBeEnabled();
  const key = await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const key = 'profile:' + (await settings.get('activeProfile'))!.value + ':ipaChart';
    await settings.put({ key, value: JSON.stringify({ primary: 'zh', comparison: 'fr', marks: false }) });
    return key;
  });
  await page.addInitScript(key => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...args) {
      if (this.name === 'settings' && args[0] === key) {
        IDBObjectStore.prototype.get = get;
        throw new DOMException('Synthetic read failure', 'InvalidStateError');
      }
      return get.apply(this, args);
    };
  }, key);
  await page.reload();
  const alert = page.getByRole('alert');
  const read = () => page.evaluate(async key =>
    JSON.parse((await (await import('/src/data/db.ts' as string)).settings.get(key)).value), key);
  await alert.getByRole('button').click();
  await expect(alert).toHaveCount(0);
  await expect(trigger(page)).toHaveAttribute('data-value', 'zh');
  expect(await read()).toEqual({ primary: 'zh', comparison: 'fr', marks: false });
  await page.evaluate(key => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'settings' && args[0]?.key === key) {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic write failure', 'QuotaExceededError');
      }
      return put.apply(this, args);
    };
  }, key);
  await selectPicker(page, copy.primary, 'de');
  await expect(alert).toBeVisible();
  expect((await read()).primary).toBe('zh');
  // Another tab changes the marking filter and comparison while this edit is waiting for retry.
  await page.evaluate(async key => {
    const { settings } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    await settings.put({ key, value: JSON.stringify({ primary: 'zh', comparison: 'ja', marks: true, phonemesOnly: true }) });
  }, key);
  await alert.getByRole('button').click();
  await expect(alert).toHaveCount(0);
  await expect.poll(read).toEqual({ primary: 'de', comparison: 'ja', marks: true, phonemesOnly: true });
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value', 'de,ja');
  await expect(markPicker(page)).toHaveAttribute('data-value', 'phonemes');
});

test('all simple charts use their own examples and all single selections mark the same intact inventory', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library/ipa');
  for (const language of Object.keys(copy.languages) as IpaLanguage[]) await test.step(language, async () => {
    await selectPicker(page, copy.primary, language);
    await expect(trigger(page)).toContainText(copy.varieties[language]);
    const rows = ipaInventory(language, english);
    const entries = page.locator('.ipa-grid .ipa-entry');
    await expect(entries).toHaveCount(rows.length);
    const expected = simpleSections.flatMap(section => {
      const group = rows.filter(row => simpleSection(row) === section);
      return [...new Set(group.map(simpleCategory))].flatMap(category => group.filter(row => simpleCategory(row) === category));
    });
    expect(await entries.evaluateAll(nodes => nodes.map(node => [
      node.closest('[data-section]')?.getAttribute('data-section'), node.getAttribute('data-ipa'),
      node.querySelector('.ipa-source')?.textContent, node.querySelector('.ipa-symbol[aria-pressed]')?.textContent, node.querySelector('button.ipa-word')?.textContent,
    ]))).toEqual(expected.map(row => [simpleSection(row), row.ipa, sourceNotation(row) && sourceNotation(row) + ' →', notation(row), row.example]));
    if (language !== 'en') await expect(page.locator('.ipa-pairs')).toHaveCount(0);
    await entries.first().locator('.ipa-word').click();
    await expect(page.locator('audio')).toHaveAttribute('src', rows[0].english?.audio ?? recording(language, rows[0].example!));
    await modes(page).last().click();
    await expect(page.locator('.ipa-full-chart')).toBeVisible();
    await checkPair(page, language);
    await expect(page.locator('.ipa-entry .ipa-symbol:not([aria-pressed])')).toHaveCount(0);
    await expect(page.locator('.ipa-full-chart table')).toHaveCount(1);
    await expect(page.locator('.ipa-entry[data-ipa="eɪ"]')).toHaveCount(language === 'en' ? 1 : 0);
    for (const [category, items] of ipaComparison([language], english).categories) {
      const row = page.locator(`.ipa-classified[data-category="${category}"]`);
      await expect(row.locator('h3')).toHaveText(languagePacks.en.ipaChart.categories[category]);
      await expect(row.locator('.ipa-entry')).toHaveCount(items.length);
    }
    await selectPicker(page, copy.marking.label, 'phonemes');
    expect(await rings(page, 'primary')).toEqual(ipaInventory(language, english).filter(isPhoneme).map(item => item.ipa).sort());
    await selectPicker(page, copy.marking.label, 'all');
    await modes(page).first().click();
  });
});

test('one marking picker controls Arabic and Mandarin together', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'ar');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page, 'zh').click();
  await page.keyboard.press('Escape');
  await checkPair(page, 'ar', 'zh');
  await expect(trigger(page)).not.toHaveAttribute('aria-disabled', 'true');
  await trigger(page).focus();
  await page.keyboard.down('Enter');
  try {
    await expect(page.locator('.ipa-chart-controls [role=option]:focus')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.down('Enter');
    await expect(trigger(page)).toHaveAttribute('data-value', 'ar,zh');
  } finally { await page.keyboard.up('Enter'); }
  await page.keyboard.press('Escape');
  await selectPicker(page, copy.marking.label, 'phonemes');
  await expect(markPicker(page)).toHaveAccessibleName('圈选范围: 仅音位');
  await expect(page.locator('.ipa-legend > [data-language]')).toHaveCount(2);
  await expect(page.locator('.ipa-chart-controls [type=checkbox],.ipa-chart-controls [role=radio]')).toHaveCount(0);
  for (const [role, language] of [['primary', 'ar'], ['comparison', 'zh']] as const) {
    expect(await rings(page, role)).toEqual(ipaInventory(language, english).filter(isPhoneme).map(item => item.ipa).sort());
  }
  await page.locator('.ipa-chart-controls').screenshot({ path: testInfo.outputPath('scope.png') });
  await selectPicker(page, copy.marking.label, 'none');
  await expect(trigger(page)).toHaveAttribute('data-value', 'ar,zh');
  await expect(page.locator('.ipa-legend,.ipa-primary,.ipa-comparison')).toHaveCount(0);
  await selectPicker(page, copy.marking.label, 'all');
  await checkPair(page, 'ar', 'zh');
});

test('phoneme marking follows the analysis in each language without hiding other sounds or changing playback', async ({ page }) => {
  await page.goto('/library/ipa');
  const detail = page.locator('.ipa-detail');
  const audio = page.locator('.ipa-page audio');
  await audio.evaluate((player: HTMLAudioElement) => { player.muted = true; player.loop = true; });
  await sound(page, 't').click();
  await expect(detail.locator('.ipa-related').first()).toContainText('[ɾ] butter');
  await expect(detail.locator('.ipa-related').first()).toContainText('[ʔ] button');
  await expect(detail.locator('.ipa-related').last()).toContainText('/k/ key');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page, 'es').click();
  await page.keyboard.press('Escape');
  const tap = sound(page, 'ɾ');
  await expect(tap.locator('.ipa-primary.ipa-comparison')).toHaveCount(1);
  await tap.click();
  await expect(detail.locator('[data-language=en]')).toContainText('音位变体 · 拍音与闪音 · /t/ → [ɾ]');
  await expect(detail.locator('[data-language=es]')).toContainText('音位 · 拍音与闪音 · /ɾ/');
  await expect(detail.locator('[data-language=es] .ipa-related')).toContainText('/r/ perro');
  const filter = markPicker(page);
  await filter.press('ArrowDown');
  await expect(page.getByRole('option', { name: copy.marking.phonemes })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(filter).toHaveAttribute('data-value', 'phonemes');
  await expect(tap.locator('.ipa-primary')).toHaveCount(0);
  await expect(tap.locator('.ipa-comparison')).toHaveCount(1);
  await expect(sound(page, 't').locator('.ipa-primary.ipa-comparison')).toHaveCount(1);
  await expect(sound(page, 'β̞').locator('.ipa-comparison')).toHaveCount(0);
  await expect(tap).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.locator('.ipa-variant')).toHaveText(['[ɾ]', '/ɾ/']);
  await expect(audio).toHaveJSProperty('paused', false);
  await selectPicker(page, copy.marking.label, 'none');
  await expect(filter).toHaveAttribute('data-value', 'none');
  await expect(page.locator('.ipa-primary,.ipa-comparison')).toHaveCount(0);
  await selectPicker(page, copy.marking.label, 'phonemes');
  // A DOM update is optimistic. Wait for IndexedDB to commit before destroying the page.
  await expect.poll(() => page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    return JSON.parse((await settings.get('profile:local-guest:ipaChart'))?.value ?? '{}');
  })).toMatchObject({ primary: 'en', comparison: 'es', marks: true, phonemesOnly: true });
  await page.reload();
  await modes(page).last().click();
  await expect(filter).toHaveAttribute('data-value', 'phonemes');
  await expect(tap.locator('.ipa-comparison:not(.ipa-primary)')).toHaveCount(1);
  await selectPicker(page, copy.marking.label, 'all');
  await expect(tap.locator('.ipa-primary.ipa-comparison')).toHaveCount(1);
  await page.goto('/library/history');
  await expect(page.locator('.history strong[lang=und-fonipa]')).toHaveText(['ɾ', 't']);
});

test('recorded contrasts and allophones have distinct labels and play their own examples', async ({ page }) => {
  await page.goto('/library/ipa');
  const audio = page.locator('.ipa-page audio');
  await audio.evaluate((player: HTMLAudioElement) => { player.muted = true; player.loop = true; });
  const detail = page.locator('.ipa-detail');
  await sound(page, 't').click();
  const variant = detail.getByRole('button', { name: '听示例 butter · [ɾ]' });
  await variant.click();
  await expect(audio).toHaveAttribute('src', recording('en', 'butter'));
  await expect(variant).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-ipa="ɾ"] .ipa-word')).toHaveAttribute('aria-pressed', 'true');
  await variant.click();
  await expect(audio).toHaveJSProperty('paused', true);
  for (const [language, symbol, other, example] of [
    ['zh', 't͡ɕ', 't͡ɕʰ', '七 qī'], ['es', 'ɾ', 'r', 'perro'], ['ko', 'p', 'p͈', '뿔'],
    ['pt', 'ɔ', 'o', 'avô'], ['ru', 'l', 'lʲ', 'люк'], ['hi', 'ɖ', 'ɖʱ', 'ढाल'],
  ] as const) {
    await selectPicker(page, copy.primary, language);
    await sound(page, symbol).click();
    const contrast = detail.locator('.ipa-related').filter({ hasText: copy.phonemeContrast });
    await contrast.getByRole('button', { name: `听示例 ${example} · /${other}/` }).click();
    await expect(audio).toHaveAttribute('src', recording(language, example));
    await expect(detail).toHaveAttribute('data-symbol', symbol);
  }
});

test('phonetic sources, examples and new sections fit narrow screens and enlarged text in all inventories', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library/ipa');
  for (const language of Object.keys(copy.languages) as IpaLanguage[]) {
    await selectPicker(page, copy.primary, language);
    for (const [width, percent] of [[320, 100], [320, 200], [680, 200], [1280, 200]]) {
      await page.setViewportSize({ width, height: 820 });
      await page.evaluate(percent => { document.documentElement.style.fontSize = percent + '%'; }, percent);
      const issues = await page.locator('.ipa-grid .ipa-entry').evaluateAll(rows => rows.flatMap(row => {
        const box = row.getBoundingClientRect();
        const children = [...row.children];
        const overflow = children.some(child => {
          const { left, right } = child.getBoundingClientRect();
          return left < box.left - 1 || right > box.right + 1 || child.scrollWidth > child.clientWidth + 1;
        });
        return overflow || box.left < 0 || box.right > innerWidth + 1 ? [row.textContent] : [];
      }));
      expect(issues, `${language} @ ${width}px, ${percent}%`).toEqual([]);
    }
  }
});

test('revealing a language at large text sizes scrolls only the open menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/ipa');
  const primary = trigger(page);
  await primary.evaluate(button => {
    document.documentElement.style.fontSize = '200%';
    window.scrollBy(0, button.getBoundingClientRect().top - innerHeight / 3);
  });
  await primary.click();
  const spanish = option(page, 'es');
  const change = await spanish.evaluate(async button => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const before = scrollY;
    button.scrollIntoView({ block: 'nearest' });
    await new Promise(requestAnimationFrame);
    return scrollY - before;
  });
  expect(change).toBe(0);
  await spanish.click();
  await expect(primary).toHaveAttribute('data-value', 'es');
});

test('large-text details leave both the selected sound and its example reachable near the page end', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/ipa');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.locator('audio').evaluate((el: HTMLAudioElement) => { el.muted = true; });
  for (const language of Object.keys(copy.languages) as IpaLanguage[]) {
    await selectPicker(page, copy.primary, language);
    const rows = page.locator('.ipa-grid .ipa-entry');
    const row = rows.nth(await rows.count() - 2);
    await row.locator('.ipa-symbol').evaluate(button => button.scrollIntoView({ block: 'center' }));
    await row.locator('.ipa-symbol').click();
    await expect(page.locator('.ipa-detail')).toBeVisible();
    expect(await row.locator('button').evaluateAll(buttons => buttons.every(button => {
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    })), language).toBe(true);
    await page.keyboard.press('Escape');
  }
});

test('complex vowels sustain voicing, Mandarin glides limit rumble and hiss, and repeated consonants have quiet pauses', async ({ page }) => {
  const vowels = (Object.keys(copy.languages) as IpaLanguage[]).flatMap(language =>
    ipaInventory(language, english).filter(entry => ['diphthong', 'triphthong'].includes(entry.category)).map(({ ipa, english }) => ({
      language, ipa, path: english?.soundAudio ?? recordings.find(row => row.language === language &&
        (row.kind === 'sound' ? row.label === ipa : row.demonstrates === ipa))!.path,
    })));
  expect(vowels.filter(row => row.language === 'zh')).toHaveLength(15);
  const consonants = ['dˤ', 'ɡʲ'].map(ipa => ({ language: 'ipa', ipa, path: recording('ipa', ipa) }));
  await page.goto('/library/ipa');
  const measurements = await page.evaluate(async clips => {
    const context = new OfflineAudioContext(1, 44100, 44100);
    return Promise.all(clips.map(async ({ language, ipa, path }) => {
      const buffer = await context.decodeAudioData(await (await fetch(path)).arrayBuffer());
      const samples = buffer.getChannelData(0);
      // Count 10 ms frames within 19 dB of the loudest frame. Silent padding cannot pass this check.
      const rms = [];
      for (let i = 0; i + 441 <= samples.length; i += 441) {
        const frame = samples.subarray(i, i + 441);
        rms.push(Math.sqrt(frame.reduce((sum, v) => sum + v * v, 0) / frame.length));
      }
      const peak = Math.max(...rms);
      const active = rms.flatMap((value, index) => value >= peak * 10 ** (-19 / 20) ? [index] : []);
      let gap = 0, quiet = 0;
      for (const value of rms.slice(active[0], active.at(-1))) {
        gap = value < peak * 10 ** (-45 / 20) ? gap + 10 : 0;
        quiet = Math.max(gap, quiet);
      }
      let noise;
      // These thresholds suit the two voiced Mandarin excerpts. Consonants can be noisy.
      if (language === 'zh' && (ipa === 'uə' || ipa === 'iu')) {
        const power = (data: Float32Array) => data.reduce((sum, v) => sum + v * v, 0);
        const bandDb = async (type: 'lowpass' | 'highpass', frequency: number) => {
          const render = new OfflineAudioContext(1, buffer.length, buffer.sampleRate);
          const source = render.createBufferSource();
          source.buffer = buffer;
          let output: AudioNode = source;
          // Cascade to keep the vowel itself out of both noise measurements.
          for (let i = 0; i < 4; i++) {
            const filter = render.createBiquadFilter();
            filter.type = type;
            filter.frequency.value = frequency;
            filter.Q.value = -3;
            output = output.connect(filter);
          }
          output.connect(render.destination);
          source.start();
          const filtered = await render.startRendering();
          return 10 * Math.log10(power(filtered.getChannelData(0)) / power(samples));
        };
        noise = { rumble: await bandDb('lowpass', 120), hiss: await bandDb('highpass', 6100) };
      }
      return { language, ipa, peak, audible: active.length * 10, quiet, noise };
    }));
  }, [...vowels, ...consonants]);
  expect(measurements.filter(row => row.noise)).toHaveLength(2);
  for (const { language, ipa, peak, audible, quiet, noise } of measurements) {
    expect(peak, ipa).toBeGreaterThan(.01);
    if (noise) {
      expect(noise.rumble, ipa).toBeLessThan(-55);
      expect(noise.hiss, ipa).toBeLessThan(-50);
    }
    if (language === 'ipa') expect(quiet, ipa).toBeGreaterThanOrEqual(150);
    else expect(audible, `${language} ${ipa}`).toBeGreaterThanOrEqual(language === 'zh' ? 380 : 300);
  }
});

test('Korean tension marks and Hindi nasalization stay on their base letters', async ({ page }) => {
  await page.goto('/library/ipa');
  for (const [language, symbols] of [
    ['ko', ['p͈', 't͈', 'k͈', 's͈', 't͡ɕ͈']],
    ['hi', ['ɪ̃', 'ɛ̃ː', 'ə̃', 'ɑ̃ː', 'ɔ̃ː', 'ʊ̃']],
  ] as const) {
    await selectPicker(page, copy.primary, language);
    for (const detailed of [false, true]) {
      if (detailed) await modes(page).last().click();
      for (const symbol of symbols) {
        const target = sound(page, symbol).locator('> span');
        await expect(target).toHaveText(detailed ? symbol : `/${symbol}/`);
        await expect(target).toHaveCSS('font-family', /^(?:")?Fern Phonetic/);
        const aligned = await target.evaluate(async (node, symbol) => {
          const style = getComputedStyle(node);
          const font = `${style.fontWeight} 100px ${style.fontFamily}`;
          if (!(await document.fonts.load(font, symbol)).length) return false;
          const canvas = document.createElement('canvas');
          canvas.width = 200;
          canvas.height = 160;
          const ctx = canvas.getContext('2d')!;
          ctx.font = font;
          // Exclude the length sign. A combining mark must not add a new cell.
          const cluster = symbol.replace('ː', '');
          const base = cluster.slice(0, -1);
          const width = ctx.measureText(base).width;
          if (Math.abs(ctx.measureText(cluster).width - width) > 1) return false;
          ctx.fillText(cluster, 20, 110);
          // Isolate the tilde above the x-height or the bars below the descender.
          const nasal = cluster.endsWith('̃');
          const { data } = ctx.getImageData(0, nasal ? 30 : 135, canvas.width, nasal ? 24 : 13);
          const columns = new Set<number>();
          for (let i = 3; i < data.length; i += 4) if (data[i] > 100) columns.add(Math.floor(i / 4) % canvas.width);
          const center = (Math.min(...columns) + Math.max(...columns)) / 2 - 20;
          const start = ctx.measureText(base.slice(0, -1)).width;
          return Math.abs(center - (start + width) / 2) < 8
            && (nasal || [...columns].filter(x => !columns.has(x - 1)).length === 2);
        }, symbol);
        expect(aligned, symbol).toBe(true);
      }
    }
    await modes(page).first().click();
  }
});

test('Mandarin syllabic approximants keep a separate, visible mark and copy as IPA in both views', async ({ page }) => {
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  const detail = page.locator('.ipa-detail');
  for (const detailed of [false, true]) {
    if (detailed) await modes(page).last().click();
    for (const [symbol, example] of [['ɹ̩', '四 sì'], ['ɻ̩', '诗 shī']]) {
      const button = sound(page, symbol);
      await expect(button.locator('.ipa-syllabic svg rect')).toBeVisible();
      await button.evaluate(el => window.getSelection()!.selectAllChildren(el));
      expect(await page.evaluate(() => window.getSelection()!.toString())).toBe(detailed ? symbol : `[${symbol}]`);
      const glyph = button.locator('.ipa-syllabic');
      await expect(glyph).toHaveAttribute('data-text-selected', '');
      const selection = await button.locator(':scope > span').evaluate(el => {
        const style = getComputedStyle(el, '::selection');
        return { ink: style.color, fill: style.backgroundColor };
      });
      await expect(glyph.locator('svg')).toHaveCSS('fill', selection.ink);
      await expect(glyph).toHaveCSS('background-color', selection.fill);
      await page.evaluate(() => window.getSelection()!.removeAllRanges());
      await expect(glyph).not.toHaveAttribute('data-text-selected');
      await button.click();
      await expect(page.locator('.ipa-page audio')).toHaveAttribute('src', recording('zh', symbol));
      await expect(detail.locator('.ipa-syllabic')).toHaveText([symbol, symbol]);
      await expect(detail.locator('.ipa-variant')).toHaveText(`[${symbol}]`);
      await expect(detail.locator('.ipa-detail-example')).toContainText(example);
      await detail.locator('.ipa-close').click();
    }
  }
});

test('Hindi examples use the current accent and an outside click dismisses details without stealing focus', async ({ page }) => {
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'hi');
  const panel = page.locator('.ipa-detail'), audio = page.locator('.ipa-page audio');
  await audio.evaluate((player: HTMLAudioElement) => { player.muted = true; player.loop = true; });
  for (const detailed of [false, true]) {
    if (detailed) await modes(page).last().click();
    const ghar = sound(page, 'ɡʱ');
    await ghar.click();
    const example = panel.locator('.ipa-detail-example .ipa-word');
    await expect(example).toHaveText('घर');
    for (const palette of ['original', 'ruby']) {
      const accent = await page.evaluate(value => {
        document.documentElement.dataset.palette = value;
        // Read the palette directly while the chart button is transitioning.
        const probe = document.createElement('span');
        probe.style.color = 'var(--accent)';
        document.body.appendChild(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      }, palette);
      await expect(ghar).toHaveCSS('color', accent);
      await expect(example.locator('span')).toHaveCSS('color', accent);
      await expect(panel.locator('.ipa-variant')).toHaveCSS('color', accent);
      await expect(panel.locator('.ipa-example-label')).not.toHaveCSS('color', accent);
      if (!detailed) await expect(page.locator('[data-ipa="ɡʱ"] .ipa-word')).toHaveCSS('color', accent);
    }
    await example.click();
    await expect(audio).toHaveAttribute('src', recording('hi', 'घर'));
    await expect(example).toHaveAttribute('aria-pressed', 'true');
    await panel.locator('.ipa-detail-head strong').click();
    await expect(panel).toHaveAttribute('data-symbol', 'ɡʱ');
    await sound(page, 'k').click();
    await expect(panel).toHaveAttribute('data-symbol', 'k');
    await page.mouse.click(8, 180);
    await expect(panel).toHaveCount(0);
    await expect(sound(page, 'k')).toHaveAttribute('aria-expanded', 'false');
    await ghar.click();
    // The language picker preserves the current text selection on pointer down.
    await panel.locator('.ipa-detail-head strong').evaluate(el => getSelection()?.selectAllChildren(el));
    await trigger(page).click();
    await expect(panel).toHaveCount(0);
    await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(option(page, 'hi')).toBeFocused();
    await page.keyboard.press('Escape');
  }
});

test('Tab visits the details and then continues at the next chart entry', async ({ page, browserName }) => {
  await page.goto('/library/ipa');
  const panel = page.locator('.ipa-detail');
  const tab = tabKey(browserName);
  await page.locator('audio').evaluate((el: HTMLAudioElement) => { el.muted = true; });
  for (const detailed of [false, true]) {
    if (detailed) await modes(page).last().click();
    const first = sound(page, 'i');
    await expect(first).toBeEnabled();
    await first.press('Enter');
    if (!detailed) await page.keyboard.press(tab);
    await page.keyboard.press(tab);
    await expect(panel.locator('.ipa-close')).toBeFocused();
    await page.keyboard.press('Shift+' + tab);
    await expect(detailed ? first : page.locator('[data-ipa="i"] .ipa-word')).toBeFocused();
    await page.keyboard.press(tab);
    for (const action of await panel.locator('button:enabled').all()) {
      await expect(action).toBeFocused();
      await page.keyboard.press(tab);
    }
    await expect(page.locator('.ipa-entry .ipa-symbol').nth(1)).toBeFocused();
    await expect(panel).toHaveCount(0);
  }
});

test('IPA links restore canonical spellings for a comparison or a temporary chart', async ({ page }) => {
  await page.goto('/library/ipa');
  await expect(trigger(page)).toBeEnabled();
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const key = 'profile:' + (await settings.get('activeProfile'))!.value + ':ipaChart';
    await settings.put({ key, value: JSON.stringify({ primary: 'en', comparison: 'hi', marks: true }) });
  });
  for (const [query, symbol, language, shown] of [['ĩː', 'ĩː', 'hi', 'en,hi'], ['õj̃', 'õj̃', 'pt', 'pt']]) {
    await page.goto('/library/ipa?q=' + encodeURIComponent(query));
    await expect(page.locator(`.ipa-entry[data-ipa="${symbol}"]`)).toBeFocused();
    await expect(trigger(page)).toHaveAttribute('data-value', shown);
    await sound(page, symbol).click();
    await expect(page.locator('.ipa-page audio')).toHaveAttribute('src', recording(language, symbol));
  }
  await page.goto('/library/ipa');
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value', 'en,hi');
});

test('IPA history restores an out-of-chart sound without replacing the saved languages', async ({ page }) => {
  const tone = '˧˩˧';
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  await sound(page, tone).click();
  await selectPicker(page, copy.primary, 'en');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page, 'es').click();
  await page.keyboard.press('Escape');
  await expect(trigger(page)).toHaveAttribute('data-value', 'en,es');
  await expect(sound(page, tone)).toHaveCount(0);
  await page.goto('/library/history');
  await page.locator('.history a').filter({ hasText: tone }).click();
  await expect(page.locator(`.ipa-entry[data-ipa="${tone}"]`)).toBeFocused();
  await sound(page, tone).click();
  await expect(page.locator('.ipa-page audio')).toHaveAttribute('src', recording('zh', tone));
  await page.goto('/library/ipa');
  await expect(trigger(page)).toHaveAttribute('data-value', 'en');
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value', 'en,es');
  await expect(sound(page, tone)).toHaveCount(0);
});

test('each Mandarin tone and its ma example play the same clip in both views', async ({ page }) => {
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  const audio = page.locator('.ipa-page audio');
  await audio.evaluate((el: HTMLAudioElement) => { el.muted = true; });
  const tones = { '˥': '妈 mā', '˧˥': '麻 má', '˧˩˧': '马 mǎ', '˥˩': '骂 mà' };
  expect(new Set(Object.keys(tones).map(symbol => recording('zh', symbol))).size).toBe(4);
  for (const detailed of [false, true]) {
    if (detailed) await modes(page).last().click();
    for (const [symbol, example] of Object.entries(tones)) {
      const src = recording('zh', symbol);
      await sound(page, symbol).click();
      const label = page.locator('.ipa-example-label');
      await expect(label).toHaveText('示例：');
      expect(await label.evaluate(el => {
        const value = el.nextElementSibling!;
        const text = value.querySelector('span') ?? value;
        return getComputedStyle(el).color !== getComputedStyle(text).color
          && Math.abs(text.getBoundingClientRect().left + parseFloat(getComputedStyle(text).paddingLeft) - el.getBoundingClientRect().right) < 1;
      })).toBe(true);
      await expect(audio).toHaveAttribute('src', src);
      const word = page.locator(detailed ? '.ipa-detail [data-language=zh] .ipa-word' : `[data-ipa="${symbol}"] .ipa-word`);
      await expect(word).toHaveText(example);
      await expect(word).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(word).toHaveCSS('font-weight', '400');
      await expect(word.locator('span')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await word.click();
      await expect(word).toHaveAttribute('aria-pressed', 'true');
      await expect(word).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(word.locator('span')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(audio).toHaveAttribute('src', src);
      await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime > 0 && !el.error)).toBe(true);
    }
  }
});

for (const [width, theme] of [[1440, 'light'], [375, 'dark'], [320, 'light']] as const) test(`two distinct rings, limits, promotion and language-specific details at ${width}/${theme}`, async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ baseURL, locale: 'zh-CN', viewport: { width, height: 812 }, colorScheme: theme, reducedMotion: 'reduce', hasTouch: width < 500, isMobile: width < 500 });
  try {
    const page = await context.newPage();
    await page.goto('/library/ipa');
    const click = async (selector: ReturnType<typeof trigger>) => width < 500 ? selector.tap() : selector.click();
    const audio = page.locator('.ipa-page audio');
    await audio.evaluate((el: HTMLAudioElement) => { el.muted = true; el.loop = true; });
    const pickerWidth = () => page.locator('.ipa-chart-controls > .setting').evaluate(el => el.getBoundingClientRect().width);
    const shortName = await pickerWidth();
    await selectPicker(page, copy.primary, 'id');
    expect(await pickerWidth()).toBeGreaterThan(shortName);
    await selectPicker(page, copy.primary, 'en');
    expect(await pickerWidth()).toBe(shortName);
    await click(modes(page).last());
    const single = await pickerWidth();
    const pickerOrigin = () => page.locator('.ipa-chart-controls > .setting').evaluate(el => {
      const { x, y } = el.getBoundingClientRect();
      return [x, y];
    });
    const origin = await pickerOrigin();
    await click(trigger(page));
    expect(await pickerOrigin()).toEqual(origin);
    expect(await pickerWidth()).toBe(single);
    const dimensions = () => page.locator('.ipa-chart-controls > .setting .setting-menu').evaluate(el => {
      const { x, width } = el.getBoundingClientRect();
      return [x, width];
    });
    const initial = await dimensions();
    await click(option(page, 'en'));
    await expect(option(page, 'en')).toHaveAttribute('aria-selected', 'false');
    await expect(trigger(page)).toContainText(copy.reference);
    await expect(page.locator('.ipa-limit')).not.toBeVisible();
    expect(await dimensions()).toEqual(initial);
    await expect(page.locator('.ipa-legend,.ipa-mark-controls,.ipa-classified')).toHaveCount(0);
    await click(option(page, 'en'));
    await expect(option(page, 'en')).toHaveAttribute('aria-selected', 'true');
    expect(await pickerWidth()).toBe(single);
    await click(option(page, 'es'));
    await expect(option(page, 'es')).toHaveAttribute('aria-selected', 'true');
    const pairWidth = await pickerWidth();
    expect(pairWidth).toBeGreaterThan(single);
    await expect(page.locator('.ipa-limit')).not.toBeVisible();
    expect(await dimensions()).toEqual(initial);
    await click(option(page, 'zh'));
    await expect(page.locator('.ipa-limit')).toHaveText(copy.limit);
    expect(await dimensions()).toEqual(initial);
    await expect(option(page, 'zh')).toHaveAttribute('aria-selected', 'false');
    await checkPair(page, 'en', 'es');
    await page.screenshot({ path: testInfo.outputPath('menu.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('.ipa-chart-controls > .setting .setting-menu')).toHaveCount(0);
    expect(await pickerWidth()).toBe(pairWidth);
    const shared = sound(page, 'i');
    const geometry = () => shared.evaluate(el => {
      const box = el.getBoundingClientRect(), chart = el.closest('.ipa-vowel-map')!.getBoundingClientRect();
      return [box.width, box.height, box.x - chart.x, box.y - chart.y];
    });
    const before = await geometry();
    const styles = await shared.locator('span').evaluate(el => ['::before','::after'].map(part => {
      const style = getComputedStyle(el, part);
      return [style.borderTopStyle, style.top, style.pointerEvents];
    }));
    expect(styles).toEqual([['solid','0px','none'],['dashed','-3px','none']]);
    await selectPicker(page, copy.marking.label, 'none');
    await expect(page.locator('.ipa-legend,.ipa-primary,.ipa-comparison')).toHaveCount(0);
    expect(await geometry()).toEqual(before);
    await selectPicker(page, copy.marking.label, 'all');
    await checkPair(page, 'en', 'es');
    await page.screenshot({ path: testInfo.outputPath('legend.png') });
    await click(shared);
    const detail = page.locator('.ipa-detail');
    await expect(detail.locator('[data-language=en]')).toContainText('see');
    await expect(detail.locator('[data-language=es]')).toContainText('isla');
    await expect(detail.locator('[data-language=es]')).toHaveCSS('border-top-width', width < 500 ? '1px' : '0px');
    await expect(detail.locator('.ipa-example-label')).toHaveText([copy.exampleLabel, copy.exampleLabel]);
    await expect(detail.locator('.ipa-detail-example .ipa-word')).toHaveText(['see', 'isla']);
    await expect(detail.locator('[data-language=es] .ipa-related .ipa-word')).toHaveText('pie');
    await page.screenshot({ path: testInfo.outputPath('shared.png') });
    await click(detail.locator('[data-language=es] .ipa-detail-example .ipa-word'));
    await expect(audio).toHaveAttribute('src', recording('es', 'isla'));
    await click(detail.locator('[data-language=es] .ipa-variant'));
    await expect(audio).toHaveAttribute('src', english[0].soundAudio);
    await expect(detail.locator('.ipa-variant[aria-pressed=true]')).toHaveCount(2);
    const title = detail.locator('.ipa-detail-head strong');
    await expect(detail.locator('.ipa-detail-head button')).toHaveCount(1);
    await expect(title).toHaveCSS('color', theme === 'dark' ? 'rgb(255, 255, 255)' : await detail.evaluate(el => getComputedStyle(el).color));
    await click(title);
    await expect(shared).toHaveAttribute('aria-pressed', 'true');
    const primarySound = detail.locator('[data-language=en] .ipa-variant');
    await click(primarySound);
    await expect(shared).toHaveAttribute('aria-pressed', 'false');
    const close = detail.locator('.ipa-close');
    const accent = await primarySound.evaluate(el => getComputedStyle(el).color);
    await expect(close).not.toHaveCSS('color', accent);
    await primarySound.press('Shift+Tab');
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS('color', accent);
    await expect(close).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await click(detail.locator('[data-language=en] .ipa-word'));
    await expect(audio).toHaveAttribute('src', english[0].audio);
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => !el.paused)).toBe(true);
    await click(trigger(page));
    await expect(detail).toHaveCount(0);
    await expect(page.locator('.ipa-limit')).not.toBeVisible();
    await click(option(page, 'en'));
    await checkPair(page, 'es');
    await expect(detail.locator('[data-language=en]')).toHaveCount(0);
    await expect(audio).not.toHaveAttribute('src');
    expect(await audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
    await click(option(page, 'zh'));
    await checkPair(page, 'es', 'zh');
    await page.keyboard.press('Escape');
    await click(shared);
    await expect(detail.locator('[data-language=zh]')).toContainText('一 yī');
    await click(detail.locator('[data-language=zh] .ipa-word'));
    await expect(audio).toHaveAttribute('src', recording('zh', '一 yī'));
    await click(sound(page, 'pʰ'));
    await expect(audio).toHaveAttribute('src', recording('ipa', 'pʰ'));
    await expect(detail).not.toContainText(copy.demo);
    await expect(detail.locator('[data-language=zh] .ipa-variant')).toHaveAccessibleDescription(copy.demo);
    await click(sound(page, 'ʈ͡ʂʰ'));
    await expect(audio).toHaveAttribute('src', recording('zh', 'ʈ͡ʂʰ'));
    await expect(detail).not.toContainText(copy.noDemo);
    await expect(detail).toContainText('车');
    await expect(detail.locator('[data-language=es]')).toContainText(copy.outside);
    await expect(sound(page,'ɚ')).toHaveAccessibleName(copy.sound + ' [ɚ]');
    await click(sound(page, 'ɚ'));
    await expect(audio).toHaveAttribute('src', recording('zh', 'ɚ'));
    await expect(detail).toContainText('儿');
    await click(detail.locator('[data-language=zh] .ipa-word'));
    await expect(audio).toHaveAttribute('src', recording('zh', '儿 ér'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});

test('Mandarin and English share classified vowel rows and keep their own rhotic details', async ({ page }) => {
  await page.setViewportSize({ width: 678, height: 812 });
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  await modes(page).last().click();
  const toggleEnglish = async () => {
    await trigger(page).click();
    await option(page, 'en').click();
    await page.keyboard.press('Escape');
  };
  await toggleEnglish();
  const rhotics = page.locator('.ipa-classified[data-category=rhotic-vowel]');
  const diphthongs = page.locator('.ipa-classified[data-category=diphthong]');
  await expect(rhotics).toHaveCount(1);
  await expect(diphthongs).toHaveCount(1);
  await expect(rhotics.locator('.ipa-symbol')).toHaveText(['ɚ', 'ɝ']);
  await expect(rhotics.locator('.ipa-primary.ipa-comparison')).toHaveText('ɚ');
  await expect(diphthongs.locator('.ipa-primary')).toHaveCount(11);
  await expect(diphthongs.locator('.ipa-comparison')).toHaveCount(5);
  await expect(diphthongs.locator('.ipa-comparison')).toContainText(['eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'oʊ']);
  const detail = page.locator('.ipa-detail');
  const audio = page.locator('.ipa-page audio');
  await audio.evaluate((el: HTMLAudioElement) => { el.muted = true; el.loop = true; });
  await sound(page, 'ɚ').click();
  await expect(audio).toHaveAttribute('src', recording('zh', 'ɚ'));
  await expect(detail).not.toContainText(copy.sound);
  await expect(detail.locator('.ipa-detail-head')).toHaveText('ɚ×');
  await expect(detail.locator('.ipa-variant')).toHaveText(['[ɚ]', '[ɚ]']);
  await expect(detail.locator('[data-language=en]')).toContainText('/əɹ/ → [ɚ]');
  await expect(detail.locator('[data-language=zh]')).not.toContainText('→');
  await expect(detail.locator('[data-language=en]')).toHaveCSS('border-top-width', '0px');
  const headings = await detail.locator('.ipa-detail-body > div > strong').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
  expect(headings[1]).toBe(headings[0]);
  const mandarin = detail.locator('[data-language=zh] .ipa-variant');
  const american = detail.locator('[data-language=en] .ipa-variant');
  await expect(mandarin).toHaveAccessibleName(`${copy.sound} · ${copy.varieties.zh} · [ɚ]`);
  await expect(american).toHaveAccessibleName(`${copy.sound} · ${copy.varieties.en} · [ɚ]`);
  await expect(detail.locator('[data-language=en]')).toContainText(copy.rhoticNote);
  await expect(detail.locator('[data-language=zh]')).not.toContainText(copy.rhoticNote);
  await american.press('Enter');
  await expect(audio).toHaveAttribute('src', english.find(row => row.ipa === 'ɚ')!.soundAudio);
  await expect(american).toHaveAttribute('aria-pressed', 'true');
  await expect(mandarin).toHaveAttribute('aria-pressed', 'false');
  await mandarin.click();
  await expect(audio).toHaveAttribute('src', recording('zh', 'ɚ'));
  await expect(sound(page, 'ɚ')).toHaveAttribute('aria-pressed', 'true');
  await toggleEnglish();
  await expect(detail).toHaveCount(0);
  await expect(audio).not.toHaveAttribute('src');
  await sound(page, 'ɚ').click();
  await expect(detail.locator('.ipa-detail-head')).toHaveText('ɚ×');
  await expect(detail.locator('.ipa-variant')).toHaveText(['[ɚ]']);
  await expect(detail).toContainText('儿 ér');
  await expect(detail).not.toContainText(copy.rhoticNote);
  await expect(rhotics.locator('.ipa-symbol')).toHaveText(['ɚ']);
  await expect(diphthongs.locator('.ipa-symbol')).toHaveCount(11);
  await expect(audio).toHaveAttribute('src', recording('zh', 'ɚ'));
  await mandarin.press('Space');
  await expect(audio).toHaveJSProperty('paused', true);
  await mandarin.press('Space');
  await expect(audio).toHaveAttribute('src', recording('zh', 'ɚ'));
  await expect(sound(page, 'ɚ')).toHaveAttribute('aria-pressed', 'true');
});

test.describe('shared sound controls with enlarged text', () => {
  test.use({ locale: 'de', viewport: { width: 320, height: 568 } });
  test('a comparison recording cannot displace the primary language’s general IPA demo', async ({ page }) => {
    const labels = languagePacks.de.ipaChart;
    await page.goto('/library/ipa');
    await selectPicker(page, labels.primary, 'ko');
    await modes(page).last().click();
    await trigger(page).click();
    await option(page, 'zh').click();
    await page.keyboard.press('Escape');
    const audio = page.locator('.ipa-page audio');
    const demo = (language: string) => page.locator(`.ipa-detail [data-language=${language}] .ipa-variant`);
    await audio.evaluate((el: HTMLAudioElement) => { el.muted = true; el.loop = true; });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await sound(page, 't͡ɕʰ').click();
    await expect(audio).toHaveAttribute('src', recording('ipa', 't͡ɕʰ'));
    expect(await page.locator('.ipa-detail-head strong').evaluate(el => el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1)).toBe(true);
    await expect(demo('ko')).toHaveText('/t͡ɕʰ/');
    await expect(demo('ko')).toHaveAccessibleDescription(labels.demo);
    await expect(page.locator('.ipa-detail')).not.toContainText(labels.demo);
    await expect(page.locator('.ipa-detail')).not.toContainText(labels.sound);
    await expect(demo('ko')).toHaveAttribute('aria-pressed', 'true');
    await demo('zh').click();
    await expect(audio).toHaveAttribute('src', recording('zh', 't͡ɕʰ'));
    await expect(demo('ko')).toHaveAttribute('aria-pressed', 'false');
    await expect(demo('zh')).toHaveAttribute('aria-pressed', 'true');
    await modes(page).first().click();
    await expect(audio).not.toHaveAttribute('src');
    await sound(page, 't͡ɕʰ').click();
    await expect(audio).toHaveAttribute('src', recording('ipa', 't͡ɕʰ'));
    await demo('ko').click();
    await expect(audio).toHaveJSProperty('paused', true);
    await page.locator('.ipa-detail-head strong').click();
    await expect(audio).toHaveJSProperty('paused', true);
    await demo('ko').click();
    await expect(demo('ko')).toHaveAttribute('aria-pressed', 'true');
  });
});

test('view, preference and UI language changes restore only valid selections', async ({ page }) => {
  await page.goto('/library/ipa');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page, 'fr').press('Space');
  await page.keyboard.press('Escape');
  await selectPicker(page, copy.marking.label, 'none');
  await modes(page).first().click();
  await sound(page,'ɝ').click();
  await selectPicker(page, copy.primary, 'ja');
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await expect(page.locator('audio')).not.toHaveAttribute('src');
  await page.reload();
  await expect(trigger(page)).toHaveAttribute('data-value','ja');
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value','ja,fr');
  await expect(markPicker(page)).toHaveAttribute('data-value', 'none');
  await expect(page.locator('.ipa-legend')).toHaveCount(0);
  await selectPicker(page, copy.marking.label, 'all');
  await checkPair(page,'ja','fr');
  await page.goto('/settings');
  await selectPicker(page, '语言', 'ar');
  await page.goto('/library/ipa');
  await expect(trigger(page)).toHaveAttribute('data-value','ja');
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value','ja,fr');
  await expect(page.locator('.ipa-legend')).toContainText(languagePacks.ar.ipaChart.languages.fr);
  await modes(page).first().click();
  await selectPicker(page, languagePacks.ar.ipaChart.primary, 'fr');
  await modes(page).last().click();
  await expect(trigger(page)).toHaveAttribute('data-value','fr');
  await expect(page.locator('.ipa-comparison')).toHaveCount(0);
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    await settings.put({ key: 'profile:local-guest:ipaChart', value: '{"primary":"invalid"}' });
  });
  await page.reload();
  await expect(trigger(page)).toBeEnabled();
  await expect(trigger(page)).toHaveAttribute('data-value','en');
});

test('clearing the last language persists the IPA reference independently of Simple', async ({ page }) => {
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  await modes(page).last().click();
  await sound(page, 'i').click();
  await expect(page.locator('.ipa-detail')).toBeVisible();
  await trigger(page).click();
  await option(page, 'zh').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await expect(trigger(page)).toContainText(copy.reference);
  await expect(page.locator('.ipa-legend,.ipa-mark-controls,.ipa-classified,.ipa-primary,.ipa-comparison')).toHaveCount(0);
  await expect(page.locator('[data-ipa="ʈ͡ʂʰ"],[data-ipa="ɚ"],[data-ipa="tʃ"]')).toHaveCount(0);
  await expect(page.locator('.ipa-vowel-map,.ipa-table-consonants,.ipa-airstreams,.ipa-tone-columns')).toHaveCount(4);
  await sound(page, 'k͡p').click();
  await expect(page.locator('audio')).toHaveAttribute('src', recording('ipa', 'k͡p'));
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await sound(page, 'i').click();
  await expect(page.locator('audio')).toHaveAttribute('src', english[0].soundAudio);
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await page.reload();
  await expect(trigger(page)).toHaveAttribute('data-value', 'zh');
  await modes(page).last().click();
  await expect(trigger(page)).toContainText(copy.reference);
  await trigger(page).click();
  await option(page, 'fr').click();
  await page.keyboard.press('Escape');
  await checkPair(page, 'fr');
  await expect(page.locator('.ipa-detail')).toHaveCount(0);
  await modes(page).first().click();
  await expect(trigger(page)).toHaveAttribute('data-value', 'fr');
});

test('a shared vowel keeps two separate recordings and one stable detail dock as the chart scrolls', async ({ page }) => {
  await page.goto('/library/ipa');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page, 'fr').click();
  await page.keyboard.press('Escape');
  await sound(page, 'i').click();
  const detail = page.locator('.ipa-detail'), audio = page.locator('audio');
  await expect(detail.locator('.ipa-word')).toHaveCount(2);
  await expect(detail.locator('[data-language=en] .ipa-word strong')).toHaveText('ee');
  await detail.locator('[data-language=fr] .ipa-word').click();
  await expect(audio).toHaveAttribute('src', recording('fr', 'lit'));
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime > 0 && !el.error)).toBe(true);
  await detail.locator('[data-language=en] .ipa-word').click();
  await expect(audio).toHaveAttribute('src', english[0].audio);
  await modes(page).first().click();
  await selectPicker(page, copy.primary, 'zh');
  const example = sound(page, 'k');
  await example.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await example.click();
  // Measure scroll stability once the entrance has reached its resting position.
  await detail.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const tops = await example.evaluate(async el => {
    const positions: number[] = [], panel = document.querySelector('.ipa-detail')!;
    for (const offset of [0.4, 0.82, 0.94, 1.1, 0.92, 0.55]) {
      window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight * offset, behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      positions.push(panel.getBoundingClientRect().top);
    }
    return positions;
  });
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  await expect(detail).toContainText(copy.varieties.zh);
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await expect(example).toBeFocused();
});

test('a lost reference request recovers on reconnect without changing language or view', async ({ page }) => {
  let reads = 0;
  await page.route('**/ipa/full-sounds.json', route => ++reads === 1 ? route.abort('internetdisconnected') : route.continue());
  await page.goto('/library/ipa');
  await selectPicker(page, copy.primary, 'zh');
  await modes(page).last().click();
  await expect(page.locator('.ipa-page [role=alert]')).toContainText(copy.failed);
  await page.context().setOffline(true);
  await page.context().setOffline(false);
  await expect(page.locator('.ipa-full-chart')).toBeVisible();
  await expect(page.locator('.ipa-page [role=alert]')).toHaveCount(0);
  await checkPair(page, 'zh');
  expect(reads).toBe(2);
});

test('supplementary vowels share the chart row when space permits and align with consonants', async ({ page }) => {
  await page.goto('/library/ipa');
  await modes(page).last().click();
  await trigger(page).click();
  await option(page,'zh').click();
  await expect(trigger(page)).toHaveAttribute('data-value','en,zh');
  await page.keyboard.press('Escape');
  const extras = page.locator('.ipa-vowel-extras > .ipa-classified');
  await expect(extras.locator('h3')).toContainText(['R-colored vowels', 'Diphthongs', 'Triphthongs']);
  for (const [width, scale, side] of [[1512,100,true],[1024,100,true],[768,100,true],[390,100,false],[320,100,false],[1024,200,false]] as const) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(scale => { document.documentElement.style.fontSize = scale + '%'; }, scale);
    // Read all three boxes in the same frame as the navigation bars resize.
    const { map, table, rows } = await extras.evaluateAll(elements => ({
      map: document.querySelector('.ipa-vowel-scroll')!.getBoundingClientRect().toJSON(),
      table: document.querySelector('.ipa-table-scroll')!.getBoundingClientRect().toJSON(),
      rows: elements.map(el => el.getBoundingClientRect().toJSON()),
    }));
    expect(map.left).toBeCloseTo(table.left, 0);
    if (side) expect(rows[0].top).toBeCloseTo(map.top, 0);
    for (const row of rows) {
      if (side) expect(row.left).toBeGreaterThan(map.right);
      else {
        expect(row.top).toBeGreaterThan(map.bottom);
        expect(row.left).toBeCloseTo(map.left, 0);
      }
      expect(row.right).toBeLessThanOrEqual(table.right + 1);
      expect(row.bottom).toBeLessThan(table.top);
    }
  }
});
