import { openSnapshot, completeWorkspace, failNextSessionWrite, focusQuestion } from './workspace';
import { confirmTask } from './task-start';
import { expect, test, type Page } from '@playwright/test';
import { selectPicker } from './picker';
import { languagePacks } from '../../src/locales';

async function highlightPassageWord(page: Page, word: string) {
  await page.locator('.passage').first().scrollIntoViewIfNeeded();
  return page.locator('.passage').first().evaluate((paragraph, selected) => {
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    let text: Node | null;
    while ((text = walker.nextNode()) && !text.textContent?.includes(selected)) {}
    if (!text) throw new Error('Passage word not found');
    const offset = text.textContent!.indexOf(selected);
    const range = document.createRange();
    range.setStart(text, offset); range.setEnd(text, offset + selected.length);
    getSelection()!.removeAllRanges(); getSelection()!.addRange(range);
    const rect = range.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }, word);
}

async function selectPassageWord(page: Page, word: string) {
  await highlightPassageWord(page, word);
}

test('reading lookups ignore discretionary breaks and retain exact highlights', async ({ page }) => {
  const word = 's\u00adtu\u200bd\u2060en\ufefft';
  await page.goto('/today');
  const { id, start } = await page.evaluate(async word => {
    const { createSession } = await import('/src/data/db.ts' as string);
    const lesson = structuredClone((await import('/tests/fixtures/content/a1-reading.json' as string)).default);
    const block = lesson.materials[0].blocks[0];
    block.text += ' Each ' + word + ' has a card.';
    return { id: (await createSession(lesson)).id, start: block.text.indexOf(word) };
  }, word);
  await page.goto('/learn/' + id);
  await selectPassageWord(page, word);
  const menu = page.locator('.selection-dictionary-menu');
  const lookup = menu.getByRole('button', { name: '查词', exact: true });
  await expect(lookup).toBeVisible();
  await menu.getByRole('button', { name: languagePacks['zh-Hans'].readingMaterial_readingAnnotationCopy.highlight }).click();
  const mark = page.locator('.passage mark');
  await expect(mark).toBeVisible();
  expect(await mark.textContent()).toBe(word);
  await mark.click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addStyleTag({ content: '.selection-dictionary { animation-play-state: paused !important }' });
  await lookup.click();
  await expect(page.locator('.selection-dictionary h2')).toHaveText('student');
  const animations = () => page.locator('.selection-dictionary').evaluate(element =>
    element.getAnimations().filter(animation => animation instanceof CSSAnimation).map(animation => animation.animationName));
  await expect.poll(animations).toEqual(['lookup-appear']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(animations).toEqual([]);
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id))
    .readingAnnotations[0].highlights, id)).toMatchObject([{ start, end: start + word.length, text: word }]);
});

test('a failed highlight can be retried after changing the interface language', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { id } = await openSnapshot(page, 'a1-reading', true);
  await failNextSessionWrite(page, 'readingAnnotations');
  const zh = languagePacks['zh-Hans'], en = languagePacks.en.readingMaterial_readingAnnotationCopy;
  const menu = page.locator('.selection-dictionary-menu');
  await selectPassageWord(page, 'library');
  await menu.getByRole('button', { name: zh.readingMaterial_readingAnnotationCopy.highlight, exact: true }).click();
  await expect(menu.getByRole('alert')).toHaveText(zh.readingMaterial_readingAnnotationCopy.error);
  await expect(page.locator('.passage mark')).toHaveCount(0);
  const settings = await context.newPage();
  try {
    await settings.goto('/settings');
    await selectPicker(settings, zh.app.language, 'en');
    await expect(menu.getByRole('alert')).toHaveText(en.error);
  } finally { await settings.close(); }
  await menu.getByRole('button', { name: en.highlight, exact: true }).click();
  await expect(page.locator('.passage mark')).toHaveText('library');
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.reading-notes [role=status]')).toHaveText(en.saved);
  expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id))
    .readingAnnotations[0].highlights, id)).toMatchObject([{ text: 'library' }]);
});

test('a dismissed pending lookup cannot mark the next material as dictionary-assisted', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/dictionary/oewn-2025/l.json', async route => {
    await pending;
    await route.fulfill({ json: { library: [{ id: 'library%1:00:00::', pos: 'noun', definition: 'A place where you can read or borrow books.' }] } });
  });
  const { id, lesson } = await openSnapshot(page, 'a1-reading', true);
  await selectPassageWord(page, 'library');
  const requested = page.waitForRequest('**/dictionary/oewn-2025/l.json');
  await page.getByRole('button', { name: '查词', exact: true }).click();
  await requested;
  try {
    await expect(page.locator('.selection-dictionary-menu button[aria-busy=true]')).toBeVisible();
    await expect(page.locator('.selection-dictionary')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.selection-dictionary')).toHaveCount(0);
    await focusQuestion(page, lesson, 1);
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).position, id)).toBe(1);
  } finally { release(); }
  // Join the shared fetch, then read after any queued assistance transaction.
  const assistance = await page.evaluate(async id => {
    await (await import('/src/shared/dictionary.ts' as string)).lookupDictionary('library');
    return (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance;
  }, id);
  expect(assistance.dictionaryUsed).not.toBe(true);
});

for (const failure of ['local', 'record']) test('selection dictionary retries a failed ' + failure + ' lookup before opening links', async ({ page }) => {
  const { id } = await openSnapshot(page, 'a1-reading', true);
  if (failure === 'local') await page.route('**/dictionary/oewn-2025/s.json', route => route.abort(), { times: 1 });
  else await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'sessions' && args[0]?.assistance?.dictionaryUsed) {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic write failure', 'QuotaExceededError');
      }
      return put.apply(this, args);
    };
  });
  const used = () => page.evaluate(async id =>
    !!(await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.dictionaryUsed, id);
  await selectPassageWord(page, 'student');
  await page.getByRole('button', { name: '查词', exact: true }).click();
  const popup = page.locator('.selection-dictionary');
  const alert = popup.getByRole('alert');
  await expect(alert).toBeVisible();
  expect(await used()).toBe(failure === 'local');
  await expect(popup.locator('a.selection-dictionary-online')).toHaveCount(failure === 'local' ? 1 : 0);
  await alert.getByRole('button').click();
  await expect(alert).toHaveCount(0);
  await expect(popup.locator('a.selection-dictionary-online')).toBeVisible();
  expect(await used()).toBe(true);
});

test('local suggestions rank exact entries first and support keyboard and touch-sized selection', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  const bookmark = await page.locator('.dictionary-bookmarks').boundingBox();
  expect(bookmark!.width).toBeGreaterThanOrEqual(44);
  expect(bookmark!.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole('button', { name: '查询', exact: true })).toHaveCount(0);
  await query.fill('a');
  const options = page.getByRole('listbox', { name: '查询建议' }).getByRole('option');
  await expect(options).toHaveCount(64);
  expect(await options.evaluateAll(items => items.every(item => item.getBoundingClientRect().height >= 44))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await query.press('ArrowUp');
  await expect(query).toHaveAttribute('aria-activedescendant', 'dictionary-suggestion-63');
  await query.press('ArrowDown');
  await expect(query).toHaveAttribute('aria-activedescendant', 'dictionary-suggestion-0');
  await query.press('ArrowUp');
  await expect(query).toHaveAttribute('aria-activedescendant', 'dictionary-suggestion-63');
  await expect(options.last()).toBeInViewport();
  await query.press('ArrowDown');
  await query.fill('apple');
  await expect(options.first()).toHaveText('apple');
  await query.press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await expect(page.locator('footer .footer-wordmark')).toHaveCount(0);
  await expect(query).not.toBeFocused();
  await query.fill('librar');
  await page.getByRole('option', { name: 'library', exact: true }).click();
  await expect(query).toHaveValue('library');
  await expect(page.locator('.dictionary-results h3')).toHaveText('library');
  await expect(page.locator('footer .footer-wordmark')).toHaveCount(0);
});

test('refining a prefix preserves the selected word and records a restorable lookup', async ({ page }) => {
  await page.goto('/library/dictionary');
  const input = page.locator('#dictionary-query');
  const list = page.getByRole('listbox');
  await input.fill('appl');
  await expect(list.getByRole('option', { name: 'apple', exact: true })).toBeVisible();
  await expect(list).toHaveCSS('opacity', '1');
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  await input.press('End');
  await input.press('e');
  await expect(list.getByRole('option').first()).toHaveText('apple');
  await expect(list).toHaveCSS('opacity', '1');
  await input.press('ArrowDown');
  await page.clock.runFor(200);
  await expect(list.locator('[aria-selected=true]')).toHaveText('apple');
  await input.press('Enter');
  await page.clock.resume();
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await page.goto('/library/history');
  await page.locator('.lookup-history a[href="/library/dictionary?q=apple"]').click();
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  await page.reload();
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
});

test('English completion prefixes precede their endings in an Arabic dictionary', async ({ page }) => {
  await page.goto('/settings');
  const language = page.locator('.settings-language .setting-trigger');
  await selectPicker(page, (await language.getAttribute('aria-label'))!, 'ar');
  await page.goto('/library/dictionary');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const query = page.locator('#dictionary-query');
  await query.fill('appl');
  const word = page.getByRole('option', { name: 'apple', exact: true });
  await expect(word).toBeVisible();
  expect(await word.evaluate(option => {
    const prefix = option.querySelector('strong')!;
    const ending = document.createRange();
    ending.selectNodeContents(prefix.nextSibling!);
    return prefix.getBoundingClientRect().right <= ending.getBoundingClientRect().left + 1;
  })).toBe(true);
  await query.press('ArrowDown');
  await expect(word).toHaveAttribute('aria-selected', 'true');
  await query.press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
});

test('dictionary keyboard suggestions stay reachable between fixed navigation bars', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 440 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/dictionary');
  await page.locator('#dictionary-query').waitFor();
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const query = page.locator('#dictionary-query');
  await query.fill('a');
  const list = page.getByRole('listbox');
  await expect(list.getByRole('option')).toHaveCount(64);
  const before = await page.evaluate(() => scrollY);
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowUp']) {
    await query.press(key);
    await expect(query).toBeFocused();
    await expect.poll(() => list.getByRole('option', { selected: true }).evaluate(item => {
      const box = item.getBoundingClientRect();
      const header = document.querySelector('#root > header')!.getBoundingClientRect();
      const nav = document.querySelector('#root > .mobile-nav')!.getBoundingClientRect();
      return box.top >= header.bottom - 1 && box.bottom <= nav.top + 1 &&
        item.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    })).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  }
  await query.press('Escape');
  await expect(list).toBeHidden();
});

async function openCommunitySuggestions(page: Page) {
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox');
  await expect(query).toBeVisible();
  await page.evaluate(async () => {
    const { communityPacks } = await import('/src/data/db.ts' as string);
    await communityPacks.put({ profileId: 'local-guest', hash: 'b'.repeat(64), id: 'synthetic-suggestion-scope', lessons: [], sources: [], dictionary: ['fernaudit', 'fernauditb', 'fernauditc'].map(term => ({ term, sourceId: 'synthetic', definition: 'Synthetic suggestion regression.', example: 'A synthetic entry.' })), state: 'ready', installedAt: new Date().toISOString() });
  });
  await query.fill('fernaudit');
  return query;
}

test('community suggestions remain available while the built-in index is loading', async ({ page }) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const index = '**/dictionary/oewn-2025/headwords.json';
  await page.route(index, async route => {
    await promise;
    await route.fulfill({ json: ['fernauditd'] });
  });
  const loading = page.waitForRequest(index);
  const query = await openCommunitySuggestions(page);
  await loading;
  const options = page.getByRole('listbox').getByRole('option');
  try {
    await expect(options).toHaveCount(3);
    await query.press('ArrowDown');
  } finally { resolve(); }
  await expect(options).toHaveCount(4);
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
});

test('a refreshed dictionary suggestion list cannot submit a removed keyboard selection', async ({ page }) => {
  const query = await openCommunitySuggestions(page);
  const options = page.getByRole('listbox').getByRole('option');
  await expect(options).toHaveCount(3);
  await query.press('ArrowDown'); await query.press('ArrowDown');
  await expect(query).toHaveAttribute('aria-activedescendant', 'dictionary-suggestion-1');
  await page.evaluate(async () => {
    const { communityPacks } = await import('/src/data/db.ts' as string);
    const key = ['local-guest', 'b'.repeat(64)], pack = await communityPacks.get(key);
    await communityPacks.update(key, { dictionary: pack.dictionary.slice(0, 1) });
  });
  await expect(options).toHaveCount(1);
  await expect(query).not.toHaveAttribute('aria-activedescendant');
  await query.press('Enter');
  await expect(page.locator('.dictionary-results h3')).toHaveText('fernaudit');
  await expect(page.locator('.dictionary-results')).toContainText('Synthetic suggestion regression.');
});

test('empty dictionary fits without scrolling and keeps the active navigation at the bottom', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }, { width: 320, height: 640 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/library/dictionary');
    await expect(page.getByRole('heading', { level: 1, name: '英英词典' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '资料库' })).toHaveCount(0);
    const geometry = await page.evaluate(() => ({ content: document.querySelector('.dictionary')!.getBoundingClientRect().bottom, navTop: document.querySelector('.mobile-nav')!.getBoundingClientRect().top, nav: document.querySelector('.mobile-nav')!.getBoundingClientRect().bottom, pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight }));
    if (viewport.width < 768) { expect(geometry.nav).toBeCloseTo(viewport.height, 0); expect(geometry.content).toBeLessThanOrEqual(geometry.navTop - 8); }
    expect(geometry.pageWidth).toBeLessThanOrEqual(viewport.width);
    expect(geometry.pageHeight).toBeLessThanOrEqual(viewport.height);
  }
  await page.getByRole('textbox', { name: '查询单词或短语' }).fill('book');
  await page.getByLabel('查询单词或短语').press('Enter');
  await expect(page.getByText('其他可能的词义')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(568);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.mobile-nav')).toBeInViewport();
  const bottom = await page.evaluate(() => ({ content: document.querySelector('.dictionary')!.getBoundingClientRect().bottom, nav: document.querySelector('.mobile-nav')!.getBoundingClientRect().top }));
  expect(bottom.content).toBeLessThan(bottom.nav);
  await expect(page.locator('.footer-wordmark')).toHaveCount(0);
});

test('focusing dictionary search keeps the mobile navigation fixed and compact', async ({ page }) => {
  for (const width of [320, 375, 640]) {
    await page.setViewportSize({ width, height: 746 });
    await page.goto('/library/dictionary');
    const nav = page.locator('.mobile-nav');
    const initial = await nav.boundingBox();
    await page.getByRole('textbox', { name: '查询单词或短语' }).focus();
    await expect(nav).toHaveCSS('position', 'fixed');
    await expect(page.locator('footer')).toHaveCount(0);
    const focused = await nav.boundingBox();
    expect(focused!.y + focused!.height).toBeCloseTo(746, 0);
    expect(await nav.evaluate(el => parseFloat(getComputedStyle(el, '::before').height))).toBeLessThanOrEqual(focused!.height + 1);
    expect(focused!.height).toBeLessThanOrEqual(initial!.height + 1);
    expect(focused!.width).toBeLessThanOrEqual(width);
    expect(await nav.locator('a').evaluateAll(links => links.every(link => link.getBoundingClientRect().height >= 44))).toBe(true);
    if (width === 375) {
      await page.setViewportSize({ width, height: 440 });
      await expect(nav).toHaveCSS('position', 'fixed');
      const resized = await nav.boundingBox();
      expect(resized!.y + resized!.height).toBeCloseTo(440, 0);
      await expect(page.locator('footer')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.getByRole('textbox', { name: '查询单词或短语' }).evaluate(input => (input as HTMLInputElement).blur());
    await expect(page.locator('footer')).toHaveCount(0);
  }
  await page.goto('/library/grammar');
  await page.getByRole('textbox', { name: '搜索单词、搭配或用法疑问' }).focus();
  await expect(page.locator('footer')).toHaveCount(0);
  await page.goto('/library');
  await page.locator('.package-row:visible input[type=checkbox]').first().focus();
  await expect(page.locator('footer')).toHaveCount(0);
  await expect.poll(() => page.locator('.mobile-nav').evaluate(el => getComputedStyle(el).position)).toBe('fixed');
});

test('empty progress page does not scroll at a regular mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/progress');
  await expect(page.getByRole('heading', { name: '历史记录', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(812);
});

test('empty narrow dictionary fits in every interface language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const locale of ['zh-Hant', 'en']) {
    await page.goto('/settings');
    await selectPicker(page, (await page.locator('.settings-preferences .setting-trigger').first().getAttribute('aria-label'))!, locale);
    await page.goto('/library/dictionary');
    await expect(page.locator('.dictionary-search textarea')).toBeVisible();
    const geometry = await page.evaluate(() => ({ pageHeight: document.documentElement.scrollHeight, navTops: [...document.querySelectorAll('.mobile-nav a')].map(link => link.getBoundingClientRect().top) }));
    expect(geometry.pageHeight).toBe(568);
    expect(new Set(geometry.navTops).size).toBe(1);
  }
});

test('dictionary loads independent sources together and reuses the projected bookmark list', async ({ page }) => {
  await page.route(/\/src\/data\/communityInstall\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
const readCommunityDictionary = communityDictionary;
communityDictionary = async function(...args) {
  await new Promise(resolve => window.releaseCommunityLookup = resolve);
  return readCommunityDictionary(...args);
};` });
  });
  await page.route('**/dictionary/oewn-2025/b.json', route => route.fulfill({ json: { book: [
    { id: 'book%1:00:00::', pos: 'noun', definition: 'Synthetic saved book definition.' },
    { id: 'book%2:00:00::', pos: 'verb', definition: 'Synthetic unsaved book definition.' },
  ] } }));
  await page.goto('/library/dictionary');
  await expect(page.locator('.dictionary-search')).toBeVisible();
  await page.evaluate(async () => {
    const { memories, settings } = await import('/src/data/db.ts' as string);
    const profileId = (await settings.get('activeProfile'))!.value;
    await memories.put({ profileId, memoryId: 'book%1:00:00::', term: 'book', definition: 'Synthetic saved book definition.', savedAt: new Date().toISOString() });
    const state = window as unknown as { bookmarkReads: number };
    state.bookmarkReads = 0;
    const get = memories.get.bind(memories);
    memories.get = (...args: unknown[]) => { state.bookmarkReads++; return get(...args); };
  });
  const dictionaryRequested = page.waitForRequest('**/dictionary/oewn-2025/b.json');
  await page.getByRole('textbox').fill('book');
  await page.getByRole('textbox').press('Enter');
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseCommunityLookup?: unknown }).releaseCommunityLookup)).toBe('function');
  await dictionaryRequested;
  await expect(page.locator('.dictionary-results')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { releaseCommunityLookup: () => void }).releaseCommunityLookup());
  await expect(page.locator('.dictionary-results .sense-star[aria-pressed=true]')).toHaveCount(1);
  await expect(page.locator('.dictionary-results .sense-star[aria-pressed=false]')).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { bookmarkReads: number }).bookmarkReads)).toBe(0);
  const bookmarks = await page.context().newPage();
  await bookmarks.goto('/library/saved');
  const savedStar = bookmarks.locator('.saved-word .sense-star').first();
  const dictionaryStar = page.locator('.dictionary-results .sense-star').first();
  await savedStar.click();
  await expect(dictionaryStar).toHaveAttribute('aria-pressed', 'false');
  await savedStar.click();
  await expect(dictionaryStar).toHaveAttribute('aria-pressed', 'true');
  await bookmarks.close();
});

test('a delayed bookmark write respects the other tab and repeated clicks', async ({ page }) => {
  await page.route(/\/src\/data\/memory\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
const removeNormally = removeSense;
let removedOnce = false;
removeSense = async function(...args) {
  await removeNormally(...args);
  if (!removedOnce) {
    removedOnce = true;
    await new Promise(resolve => window.finishBookmarkRemoval = resolve);
  }
};` });
  });
  await page.goto('/library/dictionary?q=book');
  const star = page.locator('.dictionary-results .sense-star').first();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  const bookmarks = await page.context().newPage();
  await bookmarks.goto('/library/saved');
  const otherStar = bookmarks.locator('.saved-word .sense-star').first();
  await expect(otherStar).toHaveAttribute('aria-pressed', 'true');
  await star.click();
  await expect(star).toBeDisabled();
  await expect(otherStar).toHaveAttribute('aria-pressed', 'false');
  await otherStar.click();
  await expect(otherStar).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => (window as unknown as { finishBookmarkRemoval: () => void }).finishBookmarkRemoval());
  await expect(star).toBeEnabled();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await star.click();
  await star.click();
  await expect(star).toBeEnabled();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(otherStar).toHaveAttribute('aria-pressed', 'true');
  await bookmarks.close();
});

test('leaving a pending dictionary lookup does not add an unseen history entry', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/dictionary/oewn-2025/z.json', async route => {
    await pending;
    await route.fulfill({ json: { zlookupnotread: [{ id: 'zlookupnotread%1:00:00::', pos: 'noun', definition: 'Synthetic delayed result.' }] } });
  });
  await page.goto('/library/dictionary');
  const requested = page.waitForRequest('**/dictionary/oewn-2025/z.json');
  await page.getByRole('textbox').fill('zlookupnotread');
  await page.getByRole('textbox').press('Enter');
  await requested;
  await page.locator('.desktop-nav a[href="/library"]').click();
  await expect(page.locator('.library-page-heading')).toBeVisible();
  const response = page.waitForResponse('**/dictionary/oewn-2025/z.json');
  release(); await (await response).finished();
  // Allow the released lookup and its IndexedDB continuations to finish before checking absence.
  await page.waitForTimeout(200);
  expect(await page.evaluate(async () => (await import('/src/data/lookupHistory.ts' as string)).readLookupHistory('local-guest'))).toEqual([]);
});

test('dictionary finds course, WordNet, inflected, multiword and missing terms', async ({ page }) => {
  await page.goto('/library/dictionary');
  await expect(page.getByRole('heading', { level: 1, name: '英英词典' })).toBeVisible();
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.focus();
  expect(await query.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('none');
  expect(await query.evaluate(el => getComputedStyle(el).borderTopWidth)).toBe('0px');
  expect(await query.evaluate(el => getComputedStyle(el).boxShadow)).toBe('none');
  async function lookup(term: string) { await query.fill(term); await page.getByLabel('查询单词或短语').press('Enter'); }
  await lookup('book');
  await expect(page.getByText('A set of pages with words or pictures that you can read.')).toBeVisible();
  await expect(page.getByText('其他可能的词义')).toBeVisible();
  await lookup('children');
  await expect(page.getByText(`${languagePacks['zh-Hans'].dictionary.lemma}: child`)).toBeVisible();
  await lookup('front desk');
  await expect(page.getByText('The place near an entrance where staff help visitors.')).toBeVisible();
  await lookup('took place');
  await expect(page.getByText(`${languagePacks['zh-Hans'].dictionary.lemma}: take place`)).toBeVisible();
  await lookup('take places');
  await expect(page.getByText('站内词典未收录这个词条。')).toBeVisible();
  await lookup('zzzxxyyqq');
  await expect(page.getByText('站内词典未收录这个词条。')).toBeVisible();
  await expect(page.locator('.online-lookup-links').getByRole('link', { name: '在 Cambridge Dictionary 中查询“zzzxxyyqq”（打开外部网站）' })).toHaveAttribute('href', /zzzxxyyqq/);
  await query.fill('cost $& tax');
  await expect(page.locator('.online-lookup-links').getByRole('link', { name: '在 Cambridge Dictionary 中查询“cost $& tax”（打开外部网站）' }))
    .toHaveAttribute('href', /cost%20%24%26%20tax/);
});

for (const view of ['bookmarks', 'reading'] as const) test(`open ${view} links follow the dictionary chosen in another tab`, async ({ page, context }) => {
  if (view === 'bookmarks') {
    await page.goto('/library/dictionary?q=apple');
    const star = page.locator('.dictionary-results .sense-star').first();
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('link', { name: '书签' }).click();
  } else {
    await page.goto('/today');
    await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click();
    await confirmTask(page);
    await openSnapshot(page, 'a1-reading', true);
    await selectPassageWord(page, 'library');
    await page.getByRole('button', { name: '查词', exact: true }).click();
  }
  const link = page.locator(view === 'bookmarks' ? '.saved-word-lookup' : 'a.selection-dictionary-online');
  const term = view === 'bookmarks' ? 'apple' : 'library';
  await expect(link).toHaveAttribute('href', `https://dictionary.cambridge.org/search/english/?q=${term}`);
  const settings = await context.newPage();
  await settings.goto('/settings');
  await expect(settings.getByRole('button', { name: '默认在线词典' })).toHaveAttribute('data-value', 'cambridge');
  await selectPicker(settings, '默认在线词典', 'oxford');
  await expect(link).toHaveAttribute('href', `https://www.oxfordlearnersdictionaries.com/search/english/?q=${term}`);
  if (view === 'bookmarks') await expect(link).toHaveAttribute('aria-label', /Oxford/);
  else await expect(page.locator('.question-number bdi')).toHaveText('1/2');
});

test('learning lookup retains the current task while opening one external dictionary', async ({ page, context }) => {
  await context.route('https://dictionary.cambridge.org/**', route => route.abort());
  await page.goto('/today');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await confirmTask(page);
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await expect(page.locator('.dictionary-panel')).toHaveCount(0);
  await selectPassageWord(page, 'library');
  expect(await page.locator('.passage').first().evaluate(el => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(true);
  await page.getByRole('button', { name: '查词', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '查词: library' })).toBeVisible();
  await expect(page.getByText('A place where you can read or borrow books.')).toBeVisible();
  const position = await page.evaluate(() => scrollY);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('.selection-dictionary-online').click()]);
  await popup.close();
  await expect(page.getByRole('dialog', { name: '查词: library' })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await expect(page.locator('.question-number bdi')).toHaveText('1/2');
  await expect(page.locator('.workspace-question h2')).toContainText('Where do we meet?');
  await page.getByRole('radio', { name: 'At the library.' }).check();
  await completeWorkspace(page, lesson);
  const saved = await page.evaluate(async () => {
    const request = indexedDB.open('lingfern');
    const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = database.transaction('attempts');
    const all = tx.objectStore('attempts').getAll();
    return new Promise<unknown[]>((resolve, reject) => { all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); });
  });
  expect(saved).toHaveLength(2);
  expect(saved).toEqual(expect.arrayContaining([expect.objectContaining({ questionId: 'library-place', assistance: expect.objectContaining({ dictionaryUsed: true }) })]));
});

test('selected-word popup fits a narrow dark learning view and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/today');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await confirmTask(page);
  const firstPosition = page.evaluate(() => new Promise<number[]>(resolve => {
    const observer = new MutationObserver(() => {
      const rect = document.querySelector('.selection-dictionary-menu')?.getBoundingClientRect();
      if (rect) { observer.disconnect(); resolve([rect.x, rect.y]); }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }));
  await selectPassageWord(page, 'library');
  const toolbar = page.locator('.selection-dictionary-menu');
  await expect(toolbar).toHaveCSS('opacity', '1');
  const position = (await toolbar.boundingBox())!;
  expect(await firstPosition).toEqual([position.x, position.y]);
  expect(await page.locator('.passage').first().evaluate(el => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(true);
  await page.getByRole('button', { name: '查词', exact: true }).click();
  const popup = page.getByRole('dialog', { name: '查词: library' });
  await expect(popup).toBeVisible();
  await expect(popup.getByText('A place where you can read or borrow books.')).toBeVisible();
  const bounds = await popup.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(375);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(812);
  await expect(page.locator('.selection-dictionary')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'output/playwright/learning-word-popup-375x812-dark-zh-Hans.png' });
  await page.keyboard.press('Escape');
  await expect(popup).toHaveCount(0);
  await selectPassageWord(page, 'library');
  await expect(page.locator('.selection-dictionary-menu')).toBeVisible();
  await page.evaluate(() => window.visualViewport!.dispatchEvent(new Event('scroll')));
  await expect(page.locator('.selection-dictionary-menu')).toHaveCount(0);
});

test('selection actions and lookup fit the panned visual viewport after zoom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSnapshot(page, 'a1-reading', true);
  const point = await highlightPassageWord(page, 'library');
  const viewport = { left: Math.max(0, Math.min(point.x - 15, 190)), top: Math.max(0, point.y - 60), width: 200, height: 300 };
  await page.evaluate(viewport => {
    for (const [property, value] of Object.entries({ offsetLeft: viewport.left, offsetTop: viewport.top, width: viewport.width, height: viewport.height, scale: 1.95 })) Object.defineProperty(window.visualViewport!, property, { configurable: true, value });
  }, viewport);
  const menu = page.locator('.selection-dictionary-menu'); await expect(menu).toBeVisible();
  const bounds = async (locator: typeof menu) => {
    const box = (await locator.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(viewport.left + 7.5); expect(box.x + box.width).toBeLessThanOrEqual(viewport.left + viewport.width - 7.5);
    expect(box.y).toBeGreaterThanOrEqual(viewport.top + 7.5); expect(box.y + box.height).toBeLessThanOrEqual(viewport.top + viewport.height - 7.5);
  };
  await bounds(menu);
  await page.getByRole('button', { name: '查词', exact: true }).click();
  const popup = page.locator('.selection-dictionary'); await expect(popup).toBeVisible();
  await expect(popup.getByText('A place where you can read or borrow books.')).toBeVisible();
  await expect(popup).toHaveCSS('transform', 'none'); await bounds(popup);
  await page.keyboard.press('Escape'); await expect(popup).toHaveCount(0);
});

for (const [width, term] of [[568, 'library'], [320, 'Meet at the library at ten. Bring your student card. We will read together.']] as const) test(`enlarged learning lookups scroll inside a short viewport at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 320 });
  await openSnapshot(page, 'a1-reading', true);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const point = await highlightPassageWord(page, term);
  await page.evaluate(async y => {
    const selection = getSelection()!, range = selection.getRangeAt(0).cloneRange();
    selection.removeAllRanges();
    scrollBy(0, y - innerHeight / 2);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    selection.addRange(range);
  }, point.y);
  await page.locator('.selection-dictionary-menu button').first().press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading', { name: term, exact: true })).toBeAttached();
  await expect(card.getByRole('status')).toHaveCount(0);
  const bounds = (await card.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(8);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(312);
  const position = await page.evaluate(() => scrollY);
  await card.hover();
  await page.mouse.wheel(0, 2500);
  await expect.poll(() => card.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  const online = card.locator('.selection-dictionary-online');
  await expect(online).toBeInViewport();
  expect(await online.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await page.keyboard.press('Escape');
  await expect(page.locator('.reading-workspace')).toBeFocused();
});

test.describe('touch selection', () => {
  test.use({ hasTouch: true });

  test('a tap opens a suggestion without losing the search field first', async ({ page }) => {
    await page.goto('/library/dictionary');
    await page.locator('#dictionary-query').fill('appl');
    await page.getByRole('option', { name: 'apple', exact: true }).tap();
    await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
  });

  test('a tap highlights the selected passage word', async ({ page }) => {
    await openSnapshot(page, 'a1-reading', true);
    await selectPassageWord(page, 'library');
    const name = languagePacks['zh-Hans'].readingMaterial_readingAnnotationCopy.highlight;
    await page.locator('.selection-dictionary-menu').getByRole('button', { name, exact: true }).tap();
    await expect(page.locator('.passage mark').first()).toHaveText('library');
  });

  test('selecting text reveals an adjacent action and a bounded glass card', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/today');
    await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click(); await confirmTask(page);
    await highlightPassageWord(page, 'library');
    const menu = page.locator('.selection-dictionary-menu');
    await expect(menu).toHaveAttribute('data-input', 'touch');
    await expect(menu).toHaveCSS('backdrop-filter', /blur/);
    const selectionBottom = await page.evaluate(() => getSelection()!.getRangeAt(0).getBoundingClientRect().bottom);
    expect((await menu.boundingBox())!.y).toBeCloseTo(selectionBottom + 10, 0);
    await page.screenshot({ path: 'output/playwright/learning-word-menu-touch-375x812-dark-zh-Hans.png' });
    await page.getByRole('button', { name: '查词', exact: true }).tap();
    const card = page.locator('.selection-dictionary');
    await expect(card).toHaveCSS('backdrop-filter', /blur/);
    await expect(page.getByRole('dialog', { name: '查词: library' }).getByText('A place where you can read or borrow books.')).toBeVisible();
    const bounds = await card.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(375);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(812);
    await page.screenshot({ path: 'output/playwright/learning-word-popup-touch-375x812-dark-zh-Hans.png' });
    const outside = { x: bounds!.x + bounds!.width / 2, y: bounds!.y >= 48 ? bounds!.y - 48 : bounds!.y + bounds!.height + 48 };
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.selection-dictionary'), outside)).toBe(false);
    // Avoid Chromium touch-target adjustment into the card.
    await page.touchscreen.tap(outside.x, outside.y);
    await expect(card).toHaveCount(0);
    await page.setViewportSize({ width: 820, height: 900 });
    await highlightPassageWord(page, 'library');
    await page.getByRole('button', { name: '查词', exact: true }).click();
    const tablet = await card.boundingBox();
    expect(tablet!.width).toBeLessThanOrEqual(560);
    expect(tablet!.x).toBeGreaterThanOrEqual(0);
    expect(tablet!.x + tablet!.width).toBeLessThanOrEqual(820);
  });
});

test('dictionary keeps bundled course definitions but reports unavailable non-course entries at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route('**/dictionary/oewn-2025/b.json', route => route.abort());
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.fill('book');
  await query.press('Enter');
  await expect(page.getByText('A set of pages with words or pictures that you can read.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await query.fill('badger');
  await query.press('Enter');
  await expect(page.getByRole('alert')).toContainText('词典文件无法读取');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('four external lookups follow the current phrase without prefetching or leaving Lingfern', async ({ page, context }) => {
  const external: string[] = [];
  await context.route(/https:\/\/(dictionary\.cambridge\.org|www\.oxfordlearnersdictionaries\.com|en\.wiktionary\.org|www\.merriam-webster\.com)\//, route => {
    external.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  const links = page.locator('.online-lookup-links a');
  await expect(links).toHaveCount(0);
  await expect(page.locator('.online-lookup-disabled')).toHaveCount(4);
  await query.fill('take off');
  await expect(links).toHaveCount(4);
  expect(await links.allTextContents()).toEqual(['Cambridge ↗', 'Oxford ↗', 'Wiktionary ↗', 'Merriam-Webster ↗']);
  await expect(page.locator('.online-lookup-links [title]')).toHaveCount(0);
  await links.first().focus();
  await expect(links.first()).toBeFocused();
  expect(await links.first().evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  expect(await links.evaluateAll(els => els.every(el => el.getBoundingClientRect().height >= 44))).toBe(true);
  expect(external).toEqual([]);
  for (const index of [0, 1]) {
    const link = links.nth(index);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link).toHaveAttribute('referrerpolicy', 'no-referrer');
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
    await popup.close();
    await expect(query).toHaveValue('take off');
    expect(page.url()).toContain('/library/dictionary');
  }
  expect(external).toHaveLength(2);
  await query.fill('US');
  for (const link of await links.all()) await expect(link).toHaveAttribute('href', /US/);
  expect(external).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.setOffline(true);
  await page.evaluate(() => dispatchEvent(new Event('offline')));
  await expect(page.getByText('在线查询需要联网。')).toBeVisible();
  await expect(links).toHaveCount(0);
  await expect(page.locator('.online-lookup-disabled')).toHaveCount(4);
});

test('online dictionary preference persists and invalid saved values fall back', async ({ page, context }) => {
  await context.route('https://dictionary.cambridge.org/**', route => route.abort());
  await page.goto('/settings');
  const picker = page.getByRole('button', { name: '默认在线词典' });
  await expect(picker).toHaveAttribute('data-value', 'cambridge');
  await selectPicker(page, '默认在线词典', 'oxford');
  await expect(picker).toHaveAttribute('data-value', 'oxford');
  await page.reload();
  await expect(picker).toHaveAttribute('data-value', 'oxford');
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.fill('apple');
  await query.press('Escape');
  await expect(page.locator('.online-lookup h3')).toHaveCount(0);
  await expect(page.locator('.online-lookup-links a').first()).toHaveAttribute('href', /dictionary\.cambridge\.org/);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('.online-lookup-links a').first().click()]);
  await popup.close();
  await page.goto('/settings');
  await expect(picker).toHaveAttribute('data-value', 'oxford');
  await page.evaluate(async () => {
    const request = indexedDB.open('lingfern');
    const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = database.transaction('settings', 'readwrite');
    tx.objectStore('settings').put({ key: 'onlineDictionary', value: 'invalid' });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    database.close();
  });
  await page.reload();
  // Preserve valid profile events against corrupt legacy values.
  await expect(picker).toHaveAttribute('data-value', 'oxford');
  // Reject corrupt scoped values when no valid dictionary event exists.
  const fresh = await context.browser()!.newContext({ locale: 'zh-CN' });
  try {
    const freshPage = await fresh.newPage();
    await freshPage.goto('/settings');
    await expect(freshPage.getByRole('button', { name: '默认在线词典' })).toHaveAttribute('data-value', 'cambridge');
    await freshPage.evaluate(async () => {
      const request = indexedDB.open('lingfern');
      const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const tx = database.transaction('settings', 'readwrite');
      tx.objectStore('settings').put({ key: 'profile:local-guest:onlineDictionary', value: 'invalid' });
      await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
      database.close();
    });
    await freshPage.reload();
    await expect(freshPage.getByRole('button', { name: '默认在线词典' })).toHaveAttribute('data-value', 'cambridge');
  } finally { await fresh.close(); }
});

test('online lookup labels follow all three interface languages without contacting providers', async ({ page, context }) => {
  const requests: string[] = [];
  await context.route(/https:\/\/(dictionary\.cambridge\.org|www\.oxfordlearnersdictionaries\.com|en\.wiktionary\.org|www\.merriam-webster\.com)\//, route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/settings');
  for (const [locale, entry, heading, label, suggestions] of [
    ['zh-Hans', '英英词典', '在线查询', '在 Cambridge Dictionary 中查询“apple”（打开外部网站）', '查询建议'],
    ['zh-Hant', '英英詞典', '線上查詢', '在 Cambridge Dictionary 中查詢「apple」（開啟外部網站）', '查詢建議'],
    ['en', 'Dictionary', 'Online lookup', 'Look up “apple” in Cambridge Dictionary (opens an external website)', 'Suggestions'],
  ]) {
    await selectPicker(page, (await page.locator('.settings-preferences .setting-trigger').first().getAttribute('aria-label'))!, locale);
    await page.goto('/library');
    await expect(page.locator('.library-references').getByRole('link', { name: entry, exact: true })).toBeVisible();
    await page.goto('/library/dictionary');
    await page.locator('#dictionary-query').fill('apple');
    await expect(page.getByRole('listbox', { name: suggestions }).getByRole('option').first()).toHaveText('apple');
    await expect(page.getByRole('region', { name: heading, exact: true })).toBeVisible();
    await expect(page.locator('.online-lookup h3')).toHaveCount(0);
    await expect(page.locator('.online-lookup a')).toHaveCount(4);
    await expect(page.locator('.online-lookup-links a').first()).toHaveAttribute('aria-label', label);
    await page.goto('/settings');
  }
  expect(requests).toEqual([]);
});


test('reviewed course meanings rank the matching sense ahead of unrelated uses', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  for (const [word, definition] of [['record', 'register electronically'], ['work out', 'do physical exercise'], ['book', 'physical objects consisting of a number of pages bound together']]) {
    await query.fill(word); await query.press('Enter');
    await expect(page.locator('.sense-definition p').first()).toHaveText(definition);
    expect(await page.locator('.sense-definition').count()).toBeGreaterThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.screenshot({ path: 'output/playwright/dictionary-reviewed-sense-320-light-zh-Hans.png' });
});

test('a possible related term opens on request without presenting a guess as a lemma', async ({ page }) => {
  await page.goto('/library/dictionary?q=scoped');
  const result = page.locator('.dictionary-results');
  await expect(result.locator('.sense-definition')).toHaveCount(0);
  await result.getByRole('button', { name: /scope/ }).click();
  await expect(result.locator('h3')).toHaveText('scope');
  await expect(result.locator('.sense-definition').first()).toBeVisible();
});

test('an alternative verb opens its own senses and bookmarks in the dictionary', async ({ page }) => {
  await page.goto('/library/dictionary?q=routed');
  const result = page.locator('.dictionary-results');
  await expect(result.locator('h3')).toHaveText('routed');
  await result.getByRole('button', { name: /route/ }).click();
  await expect(result.locator('h3')).toHaveText('route');
  const star = result.locator('.sense-star').first();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/library/saved');
  await expect(page.locator('.saved-word h2').first()).toHaveText('route');
});

test('selected text offers another valid base without mixing the definitions', async ({ page }) => {
  await page.goto('/today');
  const id = await page.evaluate(async () => {
    const { createSession } = await import('/src/data/db.ts' as string);
    const lesson = structuredClone((await import('/tests/fixtures/content/a1-reading.json' as string)).default);
    lesson.materials[0].blocks[0].text += ' The clouds were tinged with red.';
    return (await createSession(lesson)).id;
  });
  await page.goto('/learn/' + id);
  await selectPassageWord(page, 'tinged');
  await page.locator('.selection-dictionary-menu').getByRole('button', { name: '查词', exact: true }).click();
  const popup = page.locator('.selection-dictionary');
  await expect(popup.locator('h2')).toHaveText('tinged');
  await popup.getByRole('button', { name: /tinge/ }).click();
  await expect(popup.locator('h2')).toHaveText('tinge');
  await expect(popup.locator('article').first()).toBeVisible();
});
