import { replaceWritingText } from './writing-workspace';
import { expect, test, webkit, type Browser, type Locator } from '@playwright/test';
import { Document, Packer, Paragraph } from 'docx';
import { readFileSync } from 'node:fs';
import { publicPages, prerenderPath } from '../../src/shared/seo';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const origin = 'http://127.0.0.1:8787';
const paths = Object.keys(publicPages);

test('fresh mobile visitors see the public dictionary while application scripts wait', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.route('**/assets/*.js', async route => { await waiting; await route.continue(); });
    await page.goto(origin + '/library/dictionary', { waitUntil: 'commit' });
    await expect(page.locator('.dictionary h1')).toBeVisible({ timeout: 2500 });
    await expect(page.locator('#root')).toHaveAttribute('data-public-page', /dictionary/);
    expect(await page.evaluate(async () => (await indexedDB.databases()).some(db => db.name === 'lingfern'))).toBe(false);
    release();
    await expect(page.locator('.dictionary textarea').first()).toBeEnabled();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
  } finally { release(); await context.close(); }
});

test('the mobile shell preloads only the active route and saved interface language', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(origin + '/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, 'ar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await page.goto(origin + '/today');
    await expect(page.locator('.today-hero .fern')).toBeVisible();
    const files = await page.locator('link[rel="modulepreload"]').evaluateAll(links => links.map(link => link.getAttribute('href')!.split('/').pop()!));
    expect(files.some(name => name.startsWith('messages-ar-'))).toBe(true);
    expect(files.some(name => name.startsWith('dailyQuoteOnDemand-'))).toBe(true);
    expect(files.some(name => /^(?:messages-zh-Hans|TreeAgent|ProfileBackup|SessionHistory)-/.test(name))).toBe(false);
    expect(new Set(files).size).toBe(files.length);
  } finally { await context.close(); }
});

for (const width of [390, 1440]) test(`Writing keeps the empty workspace stable on first paint at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  let releaseApp!: () => void;
  const app = new Promise<void>(resolve => { releaseApp = resolve; });
  await page.route('**/assets/*.js', async route => { await app; await route.continue(); });
  try {
    await page.goto(origin + '/writing', { waitUntil: 'commit' });
    const workspace = page.locator('.writing-main');
    await expect(workspace).toHaveCSS('display', 'flex');
    await expect(workspace).toBeVisible();
    const controls = workspace.locator('.writing-editor-controls').last();
    await expect(controls.locator('.writing-toolbar-toggle, .writing-history-trigger').filter({ visible: true })).toHaveCount(0);
    const initialControls = await controls.boundingBox();
    const loading = await workspace.locator(':scope > [aria-busy=true]').boundingBox();
    expect(loading?.height).toBeGreaterThan(600);
    expect(await workspace.locator('.writing-paper-loading').evaluate(node => getComputedStyle(node, '::before').content)).toBe('none');

    releaseApp();
    await expect(workspace.locator('.writing-empty-create')).toBeEnabled();
    await expect(workspace.locator('.writing-empty p')).toHaveCount(0);
    expect(await workspace.locator('.writing-empty').boundingBox()).toEqual(loading);
    expect(await controls.boundingBox()).toEqual(initialControls);
    await expect(page.locator('html')).not.toHaveAttribute('data-writing-entry-empty');
    const styles = await page.evaluate(() => Array.from(document.styleSheets, sheet => sheet.href));
    expect(styles.some(url => /\/assistant-[^/]+\.css$/.test(url ?? ''))).toBe(false);
  } finally { releaseApp(); }
});

for (const width of [390, 740, 1440]) test(`Writing keeps its controls visible while reloading at ${width}px`,
  ({ browser }) => checkWritingReload(browser, width));

test('Writing keeps its controls visible when WebKit cancels a pending editor import', async () => {
  const browser = await webkit.launch({ channel: '' });
  try { await checkWritingReload(browser, 740); }
  finally { await browser.close(); }
});

async function checkWritingReload(browser: Browser, width: number) {
  const word = width === 740;
  const context = await browser.newContext({
    locale: 'zh-CN', viewport: { width, height: 820 }, hasTouch: width === 390, serviceWorkers: 'block',
    colorScheme: word ? 'dark' : 'light', reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  const workspace = page.locator('#root .writing-main'), preview = page.locator('#writing-refresh-chrome');
  const toolbarSelector = '.writing-editor-toolbar, .writing-word-menu, .writing-word-tools, .writing-word-command-row, .writing-footer';
  const bars = workspace.locator(toolbarSelector);
  const toggle = workspace.locator('.writing-toolbar-toggle');
  const chevron = (area: Locator) => area.locator('.writing-toolbar-toggle svg').evaluate(icon => getComputedStyle(icon).transform);
  const geometry = (area: Locator) => area.locator(toolbarSelector).evaluateAll(elements => elements.flatMap(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return width && height ? [[x, y, width, height].map(Math.round)] : [];
  }));
  let releaseApp!: () => void, releaseEditor!: () => void, releaseStyles!: () => void;
  let releaseAssistant!: () => void, assistantPending = false;
  let navigation = 0, editorPending = false;
  const app = new Promise<void>(resolve => { releaseApp = resolve; });
  const editorChunk = new Promise<void>(resolve => { releaseEditor = resolve; });
  const editorStyles = new Promise<void>(resolve => { releaseStyles = resolve; });
  const assistantStyles = new Promise<void>(resolve => { releaseAssistant = resolve; });
  try {
    await page.route('**/assets/assistant-*.css', async route => {
      if (width >= 768 && navigation) {
        assistantPending = true;
        await assistantStyles;
      }
      await route.continue();
    });
    await page.route('**/assets/NativeWord-*.css', async route => {
      if (navigation) await editorStyles;
      await route.continue();
    });
    await page.route('**/assets/*.js', async route => {
      const generation = navigation;
      if (generation) {
        await app;
        if (generation === navigation && /\/(?:WordWorkspace|NativeWord)-[^/]+\.js$/.test(new URL(route.request().url()).pathname)) {
          editorPending = true;
          await editorChunk;
        }
      }
      if (generation === navigation) await route.continue();
      else await route.abort().catch(() => {});
    });
    await page.goto(origin + '/writing');
    const editor = workspace.locator('.docx-page').first();
    if (word) {
      await page.locator('.writing-file-trigger').click();
      const buffer = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Synthetic reload draft')] }] }));
      await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true })
        .setInputFiles({ name: 'Synthetic.docx', mimeType: 'application/octet-stream', buffer });
      await expect(editor).toContainText('Synthetic reload draft');
      await expect(workspace.locator('.writing-word-font')).toBeEnabled();
      await workspace.locator('.writing-zoom .setting-trigger').click();
      await workspace.getByRole('option', { name: '自定义…', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: /^缩放/ });
      await dialog.getByRole('textbox').fill('36%');
      await dialog.getByRole('button', { name: '确认', exact: true }).click();
      await expect(workspace.locator('.writing-zoom .setting-trigger')).toHaveText('36%', { useInnerText: true });
    } else {
      await page.locator('.writing-empty-create').click();
      await replaceWritingText(page, 'Synthetic reload draft');
    }
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    if (width >= 768) {
      await page.locator('.writing-documents-trigger').click();
      await expect(page.locator('#writing-documents')).toBeVisible();
      await page.locator('.writing-agent-trigger').click();
      await expect(page.locator('#writing-assistant')).toBeVisible();
      await toggle.click();
    }
    await expect(page.locator('.writing-footer .writing-zoom')).toBeVisible();
    // Saving can finish before the debounced word count.
    const stats = '3 词 · 22 字符';
    await expect(workspace.locator('.writing-footer > span').first()).toHaveText(stats);
    const railGeometry = (root: Locator) => root.locator('.writing-documents, .writing-documents-header, .writing-documents-footer, .writing-assistant, .writing-chat-header, .writing-chat-compose').evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height];
    }));
    if (width >= 768) {
      await page.locator('#writing-assistant textarea[aria-autocomplete=list]').fill('Synthetic private prompt');
      await page.locator('.writing-documents-search').getByRole('searchbox').fill('Synthetic private search');
      await page.locator('.writing-documents-search').getByRole('searchbox').clear();
      await expect(page.locator('#root .writing-documents-title')).toHaveText('未命名');
      // Compare the restored layout with the docked rails after their entrance.
      await expect(page.locator('#writing-documents')).toHaveCSS('transform', 'none');
      await expect(page.locator('#writing-assistant')).toHaveCSS('transform', 'none');
    }
    const rails = await railGeometry(page.locator('#root'));
    const before = await geometry(workspace);
    const paper = (sheet: Locator) => sheet.evaluate(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { rect: [x, y, width, height].map(Math.round), color: getComputedStyle(node).backgroundColor };
    });
    const originalPaper = await paper(editor);
    // Compare the saved toolbar state, not an intermediate angle during the toggle.
    await toggle.locator('svg').evaluate(icon => Promise.all(icon.getAnimations().map(animation => animation.finished)));
    const direction = await chevron(workspace);
    const footer = before.at(-1)!;
    expect(before.length).toBeGreaterThanOrEqual(word ? 5 : 2);
    expect(footer[1] + footer[3]).toBe(820);
    const zoom = await workspace.locator('.writing-zoom .setting-trigger').innerText();
    const wordButtons = word ? await workspace.locator('.writing-word-command-row .docx-toolbar__button').count() : 0;
    const wordFont = word ? await workspace.locator('.writing-word-font').inputValue() : '';
    if (word) await workspace.locator('.writing-word-font').fill('Synthetic private font query');

    async function reloadWithControls() {
      navigation++;
      const response = await page.reload({ waitUntil: 'commit' });
      const html = await response!.text();
      expect(html).not.toContain('Synthetic reload draft');
      expect(html).not.toContain('writing-intro');
      await expect(preview).toBeVisible();
      await expect(preview).not.toContainText('Synthetic reload draft');
      const sheet = preview.locator('.writing-refresh-sheet').first();
      await expect(sheet).toBeVisible();
      await expect(sheet).toBeEmpty();
      await expect.poll(() => paper(sheet)).toEqual(originalPaper);
      if (width === 390) {
        await page.emulateMedia({ colorScheme: 'dark' });
        await expect(sheet).toHaveCSS('background-color', 'rgb(51, 51, 51)');
        await page.emulateMedia({ colorScheme: 'light' });
        await expect.poll(() => paper(sheet)).toEqual(originalPaper);
      }
      releaseStyles();
      expect(await page.evaluate(() => sessionStorage.getItem('lingfern-writing-refresh-v2'))).not.toContain('Synthetic private');
      if (width >= 768) {
        await expect(preview.locator('.writing-documents-title')).toHaveText('未命名');
        await expect(preview.locator('.writing-refresh-filename')).toHaveText('未命名');
        if (navigation === 1) {
          await expect.poll(() => assistantPending).toBe(true);
          await expect(preview.locator('.writing-assistant')).toBeAttached();
          await expect(preview.locator('.writing-documents')).toBeVisible();
          expect(await preview.locator('.writing-skill-picker').isVisible()).toBe(false);
          releaseAssistant();
        }
        await expect(preview.locator('.writing-skill-picker')).toBeVisible();
        await expect(preview.locator('.writing-assistant-mark')).toHaveCSS('animation-name', 'none');
        expect(rails).toHaveLength(6);
        expect(await railGeometry(preview)).toEqual(rails);
      }
      await expect(preview.locator('.writing-zoom .setting-trigger')).toHaveText(zoom, { useInnerText: true });
      await expect(preview.locator('.writing-footer > span').first()).toHaveText(stats);
      if (word) {
        expect(wordButtons).toBeGreaterThan(0);
        await expect(preview.locator('.writing-word-command-row .docx-toolbar__button')).toHaveCount(wordButtons);
        await expect(preview.locator('.writing-word-font')).toHaveValue(wordFont);
        await expect(preview.locator('input[type=file]')).toHaveCount(0);
      }
      await expect.poll(() => geometry(preview)).toEqual(before);
      expect(await chevron(preview)).toBe(direction);
      await bars.evaluateAll(elements => { Object.assign(window, { writingRefreshBars: elements }); });
    }

    await reloadWithControls();
    if (word) await reloadWithControls();

    releaseApp();
    await expect(workspace.locator('.writing-filename')).toBeAttached();
    if (word) await expect.poll(async () => editorPending || await editor.count() > 0).toBe(true);
    if (editorPending) {
      await expect(editor).toHaveCount(0);
      expect(await geometry(preview)).toEqual(before);
      if (word) await reloadWithControls();
    }
    releaseEditor();
    await expect(editor).toContainText('Synthetic reload draft');
    await expect(preview).toHaveCount(0);
    await expect(workspace.locator('.writing-footer > span').first()).toHaveText(stats);
    await expect.poll(() => paper(editor)).toEqual(originalPaper);
    expect(await geometry(workspace)).toEqual(before);
    expect(await chevron(workspace)).toBe(direction);
    expect(await bars.evaluateAll(elements => {
      const original = (window as unknown as { writingRefreshBars: Element[] }).writingRefreshBars;
      return elements[0] === original[0] && elements.at(-1) === original.at(-1);
    })).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
    if (width >= 768) {
      const assistant = page.locator('#writing-assistant');
      const mark = assistant.locator('.writing-chat-empty .writing-assistant-mark');
      await expect(mark).toHaveCSS('animation-name', 'writing-mark-sway');
      await assistant.locator('.writing-dismiss').click();
      await expect(assistant).toBeHidden();
      await page.locator('.writing-agent-trigger').click();
      await expect(mark).toBeVisible();
      await expect(mark).toHaveCSS('animation-name', 'writing-mark-sway');
      await expect(mark.locator('[data-part="0"]')).toHaveCSS('animation-name', 'writing-mark-grow');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(mark).toHaveCSS('animation-name', 'none');
    }
  } finally {
    releaseApp(); releaseEditor(); releaseStyles(); releaseAssistant();
    await page.unrouteAll({ behavior: 'wait' });
    await context.close();
  }
}

for (const width of [412, 1440]) test(`the syntax tree fits before hydration at ${width}px`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height: 823 }, isMobile: width < 768, hasTouch: width < 768, serviceWorkers: 'block' });
  const page = await context.newPage();
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  const canvas = page.locator('.tree-canvas');
  const zoom = page.locator('.tree-zoom-level');
  const node = page.getByRole('treeitem', { name: 'S', exact: true }).first();
  try {
    await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
    await page.goto(origin + '/library/trees', { waitUntil: 'commit' });
    await expect(page.locator('#root')).toHaveAttribute('data-public-page', /library\/trees/);
    await expect(page.locator('.tree-scroll')).toHaveCSS('overflow-x', 'hidden');
    await expect(node).toBeVisible();
    await expect(zoom).toHaveText('—');
    await expect(zoom).toHaveAccessibleName('Fit to width');
    await page.locator('.tree-frame').evaluate(frame => Promise.all(frame.getAnimations().map(animation => animation.finished)));
    const viewport = (await page.locator('.tree-scroll').boundingBox())!;
    const before = (await canvas.boundingBox())!;
    const firstNode = (await node.boundingBox())!;
    expect(before.x).toBeGreaterThanOrEqual(viewport.x + 23);
    expect(before.x + before.width).toBeLessThanOrEqual(viewport.x + viewport.width - 23);
    expect(before.y).toBeGreaterThanOrEqual(viewport.y + 67);
    expect(before.y + before.height).toBeLessThanOrEqual(viewport.y + viewport.height - 23);
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await expect(canvas).not.toHaveAttribute('data-awaiting-fit');
    const percent = await page.locator('.tree-board').evaluate(board =>
      Math.round(new DOMMatrixReadOnly(getComputedStyle(board).transform).a * 100) + '%');
    await expect(zoom).toHaveText(percent);
    await expect(zoom).toHaveAccessibleName('Fit to width: ' + percent);
    const fittedNode = (await node.boundingBox())!;
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(fittedNode[key] - firstNode[key]), key).toBeLessThan(1);
    await page.locator('.tree-zoom button').nth(2).click();
    await expect.poll(async () => (await node.boundingBox())!.width).toBeGreaterThan(fittedNode.width);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

for (const locale of ['fr', 'ar'] as const) test(`public markup keeps its heading when saved ${locale} differs from the request language`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage(), errors: string[] = [];
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && /hydration|hydrating|Minified React error/i.test(message.text())) errors.push(message.text()); });
    await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
    await page.goto(origin + '/library/dictionary', { waitUntil: 'commit' });
    await expect(page.locator('.dictionary h1')).toHaveText(languagePacks['zh-Hans'].dictionary.title);
    await expect(page.locator('.dictionary h1')).toBeHidden();
    await page.evaluate(() => { (window as unknown as { originalHeading: Element | null }).originalHeading = document.querySelector('.dictionary h1'); });
    release();
    await expect(page.locator('.dictionary h1')).toHaveText(languagePacks[locale].dictionary.title);
    await expect(page.locator('.dictionary h1')).toBeVisible();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { originalHeading: Element | null }).originalHeading === document.querySelector('.dictionary h1'))).toBe(true);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('public navigation uses the saved display modes alongside the prerendered heading', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    await selectPicker(page, '桌面端导航', 'both');
    await selectPicker(page, '移动端导航', 'icon');
    const chunk = '**/assets/About-*.js';
    await page.route(chunk, async route => { await pending; await route.continue(); });
    await Promise.all([page.waitForRequest(chunk), page.goto(origin + '/settings/about', { waitUntil: 'commit' })]);
    await expect(page.locator('main h1')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    const desktop = page.locator('#root .desktop-nav');
    await expect(desktop.locator('svg').first()).toBeVisible();
    await expect(desktop.locator('.nav-label').first()).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobile = page.locator('#root>.mobile-nav');
    await expect(mobile.locator('svg').first()).toBeVisible();
    await expect(mobile.locator('.nav-label').first()).toBeHidden();
    const first = await mobile.boundingBox();
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    expect(await mobile.boundingBox()).toEqual(first);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('public preview chunks download while the main view is pending', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage(), requested = new Set<string>(), errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/assets/*.js', async route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!;
    for (const chunk of ['messages-zh-Hans', 'Welcome', 'GithubIdentity', 'ProfileBackup', 'SyncConflicts']) if (name.startsWith(chunk + '-')) requested.add(chunk);
    if (name.startsWith('Welcome-')) await pending;
    await route.continue();
  });
  try {
    await page.goto(origin + '/introduction', { waitUntil: 'commit' });
    await expect(page.locator('.welcome-caption')).toBeVisible();
    await expect.poll(() => [...requested].sort()).toEqual(['GithubIdentity', 'ProfileBackup', 'SyncConflicts', 'Welcome', 'messages-zh-Hans']);
    const library = page.locator('.welcome-dots button').nth(1);
    await expect(library).toBeDisabled();
    await expect(page.locator('.welcome-start')).toBeDisabled();
    await expect(page.locator('.welcome-stage nav').first()).toHaveAttribute('inert', '');
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await library.click();
    await expect(library).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.welcome-card[data-current=true] nav').first()).not.toHaveAttribute('inert', '');
    await page.locator('.welcome-start').click();
    await expect(page).toHaveURL(/\/start$/);
    expect(errors).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('Introduction can start while a Settings preview module is still loading', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage(), errors: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && /hydrat|Minified React error/i.test(message.text())) errors.push(message.text()); });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const chunk = '**/assets/SyncConflicts-*.js';
  await page.route(chunk, async route => { await pending; await route.continue(); });
  try {
    await Promise.all([page.waitForRequest(chunk), page.goto(origin + '/introduction', { waitUntil: 'commit' })]);
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await page.locator('.welcome-start').click();
    await expect(page).toHaveURL(/\/start$/);
    await expect(page.locator('.first-run')).toBeVisible();
    expect(errors).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('reference and settings pages keep quotation data unloaded', async ({ browser }) => {
  for (const path of ['/library/dictionary', '/library/ipa', '/library/grammar', '/settings', '/settings/about']) {
    const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
    const page = await context.newPage(), quotes: string[] = [];
    page.on('request', request => { if (/\/assets\/(?:dailyQuoteOnDemand|daily-quote-index|\d{3})-/.test(new URL(request.url()).pathname)) quotes.push(request.url()); });
    try {
      await page.goto(origin + path);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('head link[rel="modulepreload"][href*="/daily-quote-index-"]')).toHaveCount(0);
      await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
      expect(quotes, path).toEqual([]);
    } finally { await context.close(); }
  }
});

test('a Settings refresh paints prepared account and backup sections with preferences while the account request waits', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    await expect(page.locator('.profile-backup')).toBeVisible();
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('lingfern');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction(['profiles', 'settings'], 'readwrite');
        tx.objectStore('profiles').put({ id: 'frame-test', name: 'Synthetic selected profile', nameIsCustom: true, createdAt: new Date().toISOString() });
        tx.objectStore('settings').put({ key: 'activeProfile', value: 'frame-test' });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }));
    await page.addInitScript(() => {
      function sample() {
        if (!document.querySelector('.settings-preferences')) { requestAnimationFrame(sample); return; }
        const present = (selector: string) => !!document.querySelector(selector)?.getBoundingClientRect().height;
        Reflect.set(window, 'settingsFirstFrame', {
          sections: ['.github-identity', '.mcp-settings', '.profile-backup', '.settings-update'].map(present),
          profile: document.querySelector('.backup-profile-row .setting-trigger bdi')?.textContent,
        });
      }
      requestAnimationFrame(sample);
    });
    await page.route('**/api/session', async route => { await pending; await route.continue(); });
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction(() => Reflect.has(window, 'settingsFirstFrame'));
    expect(await page.evaluate(() => Reflect.get(window, 'settingsFirstFrame'))).toEqual({ sections: [true, true, true, true], profile: 'Synthetic selected profile' });
    await expect(page.locator('.github-status-line .github-status')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('#settings-update-value')).toHaveCSS('animation-name', 'none');
    const profiles = page.locator('.backup-profile-row .setting-trigger');
    await expect(profiles).toBeEnabled();
    await profiles.press('Enter');
    await expect(page.getByRole('option')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await page.locator('.settings-language .setting-trigger').press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('refreshing Settings keeps local preferences usable while the sync panel loads', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', colorScheme: 'dark', serviceWorkers: 'block' });
  const page = await context.newPage();
  const heading = page.getByRole('heading', { name: languagePacks['zh-Hans'].app.settings, exact: true });
  const language = page.locator('.settings-language .setting-trigger');
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    await expect(language).toBeEnabled();
    const chunk = '**/assets/SyncConflicts-*.js';
    await page.route(chunk, async route => { await pending; await route.continue(); });
    await Promise.all([page.waitForRequest(chunk), page.reload({ waitUntil: 'commit' })]);
    await expect(heading).toBeVisible();
    await language.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('Escape');
    release();
    await page.waitForLoadState('networkidle');
    await expect(language).toBeFocused();
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('a failed public route chunk keeps the existing retry and recovers after reload', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  let blocked = true;
  const requests: { url: string; type: string; blocked: boolean }[] = [];
  await page.route('**/assets/Dictionary-*.js', route => {
    requests.push({ url: route.request().url(), type: route.request().resourceType(), blocked });
    return blocked ? route.abort('failed') : route.continue();
  });
  const theme = (write = false) => page.evaluate(write => new Promise<string | undefined>((resolve, reject) => {
    const request = indexedDB.open('lingfern'); request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result, transaction = database.transaction('settings', write ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('settings'), key = 'profile:local-guest:theme';
      let value: string | undefined;
      if (write) { store.put({ key, value: 'dark' }); value = 'dark'; }
      else { const result = store.get(key); result.onsuccess = () => { value = result.result?.value; }; }
      transaction.oncomplete = () => { database.close(); resolve(value); };
      transaction.onerror = transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  }), write);
  try {
    await page.goto(origin + '/library/dictionary');
    await expect(page.getByRole('alert')).toContainText('重试');
    expect(requests.some(request => request.blocked)).toBe(true);
    expect(await theme(true)).toBe('dark');
    blocked = false;
    await page.getByRole('button', { name: '重试', exact: true }).click();
    await page.getByRole('textbox').fill('apple');
    await page.getByRole('textbox').press('Enter');
    await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
    expect(requests.some(request => !request.blocked && request.type === 'fetch')).toBe(true);
    expect(new Set(requests.map(request => request.url)).size).toBe(1);
    expect(await theme()).toBe('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page).toHaveURL(origin + '/library/dictionary');
  } finally { await context.close(); }
});

test('a continuing module failure keeps its error until another explicit retry and preserves the current URL', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block' }), page = await context.newPage();
  const url = origin + '/library/dictionary?from=synthetic-module-retry#preserved';
  let blocked = true, navigations = 0, recoveryRequests = 0;
  // Same-document history initialization is not a page reload.
  page.on('request', request => { if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations++; });
  await page.route('**/assets/Dictionary-*.js', route => {
    if (route.request().resourceType() === 'fetch') recoveryRequests++;
    return blocked ? route.fulfill({ status: 503, contentType: 'text/javascript', headers: { 'Cache-Control': 'no-store' }, body: '/* Synthetic temporary failure. */' }) : route.continue();
  });
  try {
    await page.goto(url);
    await expect(page.getByRole('alert')).toContainText('重试');
    const retry = page.getByRole('button', { name: '重试', exact: true });
    await retry.focus(); await page.keyboard.press('Enter');
    await expect.poll(() => recoveryRequests).toBe(1);
    await expect(retry).toBeEnabled();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(navigations).toBe(1); await expect(page).toHaveURL(url);
    blocked = false;
    await retry.focus(); await page.keyboard.press('Enter');
    await page.getByRole('textbox').fill('apple'); await page.getByRole('textbox').press('Enter');
    await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
    expect(recoveryRequests).toBe(2); expect(navigations).toBe(2);
    await expect(page).toHaveURL(url);
  } finally { await context.close(); }
});

test('both simple IPA controls wait for local storage and recover through its existing retry', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    Object.assign(window, { restoreStorage: () => { IDBFactory.prototype.open = open; } });
    IDBFactory.prototype.open = () => { throw new DOMException('Synthetic unavailable storage', 'UnknownError'); };
  });
  try {
    await page.goto(origin + '/library/ipa');
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await expect(page.getByRole('alert')).toBeVisible();
    const controls = page.locator('.ipa-entry[data-ipa=i] button');
    await expect(controls).toHaveCount(2);
    for (const control of await controls.all()) await expect(control).toBeDisabled();
    await expect(page.locator('.ipa-page audio')).not.toHaveAttribute('src');
    await page.evaluate(() => (window as unknown as { restoreStorage: () => void }).restoreStorage());
    await page.getByRole('alert').getByRole('button').click();
    for (const control of await controls.all()) await expect(control).toBeEnabled();
    await controls.first().click();
    await expect(page.locator('.ipa-page audio')).toHaveAttribute('src', /\.mp3$/);
  } finally { await context.close(); }
});

test('mobile Today starts one quote chunk before the app finishes downloading', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const scripts = Promise.withResolvers<void>();
  let quotes = 0, waiting = false;
  page.on('request', request => { if (/\/assets\/\d{3}-[^/]+\.js$/.test(request.url())) quotes++; });
  await page.route('**/assets/react-*.js', async route => {
    waiting = true;
    await scripts.promise;
    await route.continue();
  });
  try {
    await page.goto(origin + '/today', { waitUntil: 'commit' });
    await expect.poll(() => waiting && quotes).toBe(1);
    await expect(page.locator('.practice-card')).toHaveCount(0);
    scripts.resolve();
    await expect(page.locator('.daily-quote[data-quote-id] blockquote')).toBeVisible();
    expect(quotes).toBe(1);
  } finally { scripts.resolve(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('narrow Today keeps practice and navigation usable when its first quotation stalls', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.route(/\/assets\/\d{3}-[^/]+\.js$/, async route => { await pending; await route.continue(); });
    await page.goto(origin + '/today', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.daily-quote[data-pending]')).toBeVisible();
    await expect(page.locator('.daily-quote [role=status]')).toHaveClass('sr-only');
    await expect(page.locator('.mobile-nav a[aria-current=page]')).toHaveAttribute('href', '/today');
    const history = page.locator('.practice-section-heading a');
    await expect(history).toBeVisible();
    await history.press('Enter');
    await expect(page).toHaveURL(/\/progress$/);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('the normal root keeps first-visit onboarding and its saved seen state', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN' });
  const page = await context.newPage();
  try {
    await page.goto(origin + '/');
    await expect(page).toHaveURL(/\/introduction$/);
    await expect(page.locator('.welcome-start')).toBeVisible();
    await page.locator('.welcome-start').click();
    await expect(page).toHaveURL(/\/start$/);
    await page.goto(origin + '/');
    await expect(page).toHaveURL(/\/start$/);
  } finally { await context.close(); }
});

for (const locale of ['en', 'zh-Hans'] as const) test(`canonical public documents contain the existing body without executing JavaScript: ${locale}`, async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, locale });
  const page = await context.newPage();
  try {
    for (const path of paths) {
      const response = await page.goto(origin + path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('#root h1').first()).toBeVisible();
      await expect(page.locator('#root')).toHaveAttribute('data-public-page', /"path"/);
      const missing = await page.locator('[aria-controls], [aria-labelledby], [aria-describedby]').evaluateAll(nodes =>
        nodes.flatMap(node => ['aria-controls', 'aria-labelledby', 'aria-describedby']
          .flatMap(name => node.getAttribute(name)?.split(/\s+/) ?? [])
          .filter(id => !document.getElementById(id))));
      expect(missing, path).toEqual([]);
      if (path === '/library') {
        await expect(page.locator('.library-page-heading h1')).toHaveText(languagePacks[locale].app.library);
        await expect(page.locator('.library-references h2 + a')).toHaveAttribute('href', '/library/dictionary');
        const links = await page.locator('.library-references a').evaluateAll(items => items.map(item => item.getAttribute('href')));
        expect(links).toEqual(['/library/dictionary', '/library/grammar', '/library/ipa', '/library/trees']);
        await expect(page.locator('.offline-install, .community-import, .installed-resources')).toHaveCount(0);
      }
      if (path === '/library/dictionary') await expect(page.locator('.dictionary > p')).toHaveCount(0);
      if (path === '/library/grammar' || path === '/library/ipa') {
        expect((await page.locator('#root').getAttribute('data-public-page'))!.length).toBeLessThan(512);
        await expect(page.locator('#root + template[data-public-reference]')).toHaveCount(1);
      }
      if (path === '/library/grammar') expect(await page.locator('.grammar-results>details').count()).toBe(JSON.parse(readFileSync('public/grammar/entries.json', 'utf8')).entries.length);
      if (path === '/library/ipa') expect(await page.locator('.ipa-entry').count()).toBeGreaterThan(30);
      if (path === '/settings/about') await expect(page.locator('.about-projects')).toContainText('React');
      if (path === '/writing') {
        await expect(page.locator('.writing-main h1')).toHaveText(languagePacks[locale].writing.title);
        await expect(page.locator('.writing-intro')).toHaveCount(0);
        await expect(page.locator('.writing-paper-loading')).toBeEmpty();
        await expect(page.locator('.writing-editor-toolbar')).toBeVisible();
        await expect(page.locator('.writing-footer')).toBeVisible();
        await expect(page.locator('[contenteditable]')).toHaveCount(0);
      }
      if (path === '/introduction') await expect(page.locator('.welcome-caption')).toContainText(languagePacks[locale].app.today);
    }
    const internal = await context.request.get(origin + prerenderPath('/library/ipa'));
    expect(internal.headers()['x-robots-tag']).toContain('noindex');
  } finally { await context.close(); }
});

for (const path of paths) test(`hydrated public views match navigation from the cached shell: ${path}`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', reducedMotion: 'reduce', viewport: { width: path === '/introduction' ? 390 : 1440, height: 844 } });
  const page = await context.newPage(), samples: Buffer[] = [], geometry: unknown[] = [];
  try {
    for (const index of [0, 1]) {
      if (index) await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15000 }).toBe(true);
      const response = (await page.goto(origin + path))!;
      expect(response.fromServiceWorker()).toBe(index === 1);
      expect((await response.text()).includes('data-public-page=')).toBe(index === 0);
      await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready);
      const suffix = path.replaceAll('/', '-');
      samples.push(await page.screenshot({ path: `output/playwright/prerender${suffix}-${index}.png`, animations: 'disabled' }));
      if (path === '/introduction') geometry.push(await page.locator('.welcome-stage,.welcome-caption').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON())));
    }
    if (path === '/introduction') expect(geometry[0]).toEqual(geometry[1]);
    else if (path === '/library/trees' && !samples[0].equals(samples[1])) {
      // Chromium can round a single antialiased SVG pixel by one shade after hydration.
      const difference = await page.evaluate(async images => {
        const [a, b] = await Promise.all(images.map(async encoded => {
          const image = await createImageBitmap(new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))]));
          const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, image.width, image.height);
        }));
        if (a.width !== b.width || a.height !== b.height) return Infinity;
        let sum = 0;
        for (let i = 0; i < a.data.length; i += 4) {
          sum += Math.max(...[0, 1, 2, 3].map(c => Math.abs(a.data[i + c] - b.data[i + c])));
        }
        return sum;
      }, samples.map(buffer => buffer.toString('base64')));
      expect(difference).toBeLessThanOrEqual(1);
    }
    else expect(samples[0].equals(samples[1]), path).toBe(true);
  } finally { await context.close(); }
});

test('a saved profile and RTL preferences load before public actions write records', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(origin + '/today');
    await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('lingfern');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, transaction = db.transaction(['profiles', 'settings', 'communityPacks'], 'readwrite');
        transaction.objectStore('profiles').put({ id: 'seo-synthetic', name: 'Synthetic public test', createdAt: new Date().toISOString() });
        for (const [profileId, char] of [['local-guest', 'a'], ['seo-synthetic', 'b']]) {
          transaction.objectStore('communityPacks').put({ profileId, id: 'private-pack-' + profileId, hash: char.repeat(64), lessons: [], sources: [], state: 'ready', installedAt: new Date().toISOString() });
        }
        for (const [key, value] of [['activeProfile', 'seo-synthetic'], ['profile:seo-synthetic:locale', 'ar'], ['profile:seo-synthetic:theme', 'dark']]) transaction.objectStore('settings').put({ key, value });
        transaction.oncomplete = () => { db.close(); resolve(); }; transaction.onerror = () => { db.close(); reject(transaction.error); };
      };
    }));
    const library = await page.goto(origin + '/library');
    expect(await library!.text()).not.toContain('private-pack-');
    await expect(page.locator('.installed-resources [data-nosnippet] .installed-resource-title')).toHaveText('private-pack-seo-synthetic');
    expect(await page.locator('head').innerHTML()).not.toContain('private-pack-');
    await page.goto(origin + '/library/dictionary');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('textbox').fill('apple'); await page.getByRole('textbox').press('Enter');
    await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
    expect(await page.evaluate(() => new Promise<Record<string, number>>((resolve, reject) => {
      const request = indexedDB.open('lingfern'); request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, transaction = db.transaction('syncEvents'), read = transaction.objectStore('syncEvents').getAll();
        transaction.oncomplete = () => { const lookups = read.result.filter(row => row.type === 'lookup'); db.close(); resolve(Object.fromEntries(['local-guest', 'seo-synthetic'].map(id => [id, lookups.filter(row => row.profileId === id).length]))); };
        transaction.onerror = () => { db.close(); reject(transaction.error); };
      };
    }))).toEqual({ 'local-guest': 0, 'seo-synthetic': 1 });
    await page.goto(origin + '/writing');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('.writing-empty-create').click();
    const editor = page.locator('#root .docx-pages');
    await replaceWritingText(page, 'Synthetic private body');
    await page.locator('.writing-filename').fill('Synthetic private title');
    await page.locator('.writing-filename').press('Enter');
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    const response = await page.reload();
    expect(await response!.text()).not.toContain('Synthetic private');
    expect(await page.evaluate(() => sessionStorage.getItem('lingfern-writing-refresh-v2'))).not.toContain('Synthetic private');
    await expect(editor).toHaveText('Synthetic private body');
    await expect(page.locator('.writing-filename')).toHaveValue('Synthetic private title');
    expect(await page.locator('head').innerHTML()).not.toContain('Synthetic private');
    await expect(page.locator('head link[rel=canonical]')).toHaveAttribute('href', 'https://lingfern.com/writing');
    expect(await page.pageErrors()).toEqual([]);
  } finally { await context.close(); }
});

test('mobile introduction hydrates with the saved theme and palette already applied', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.goto(origin + '/settings');
    await selectPicker(page, languagePacks.en.app.theme, 'dark');
    await selectPicker(page, languagePacks.en.app.palette, 'ocean');
    await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
    await page.goto(origin + '/introduction', { waitUntil: 'commit' });
    const heading = await page.locator('.welcome-caption h1').first().elementHandle();
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(root).toHaveAttribute('data-palette', 'ocean');
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await expect(page.locator('.welcome-stage .settings-appearance .setting-trigger').first()).toHaveAttribute('data-value', 'dark');
    await expect(page.locator('.welcome-stage .settings-appearance .setting-trigger').nth(1)).toHaveAttribute('data-value', 'ocean');
    expect(await heading?.evaluate(node => node.isConnected)).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await context.close(); }
});

test('mobile Arabic preview keeps its prerendered date until the local day changes', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'ar-EG', timezoneId: 'UTC', viewport: { width: 320, height: 640 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const format = Date.prototype.toLocaleDateString;
    Date.prototype.toLocaleDateString = function (locale?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      const text = format.call(this, locale, options);
      return locale === 'ar' && options?.month === 'long' ? text + '،' : text;
    };
  });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
  try {
    await page.goto(origin + '/introduction', { waitUntil: 'commit' });
    const time = page.locator('.welcome-stage time').first();
    await expect(time).toBeVisible();
    const initial = await time.elementHandle();
    const dayLabel = await time.textContent();
    const noon = Date.parse(`${await time.getAttribute('datetime')}T12:00:00Z`);
    await page.clock.setFixedTime(noon);
    const browserLabel = await time.evaluate(node => new Date(`${node.getAttribute('datetime')}T12:00:00`).toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' }));
    expect(dayLabel).not.toBe(browserLabel);
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    expect(await initial?.evaluate(node => node.isConnected)).toBe(true);
    await expect(time).toHaveText(dayLabel!);
    const tomorrow = new Date(noon + 86_400_000);
    await page.clock.setFixedTime(tomorrow);
    const nextLabel = await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      return new Date().toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
    });
    await expect(time).toHaveAttribute('datetime', tomorrow.toISOString().slice(0, 10));
    await expect(time).toHaveText(nextLabel);
    expect(await initial?.evaluate(node => node.isConnected)).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await context.close(); }
});

test('the introduction hydrates in place with the MCP address of the serving origin', async ({ browser }) => {
  const baseURL = 'https://preview.example';
  const context = await browser.newContext({ baseURL, locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await context.newPage();
  const scripts = Promise.withResolvers<void>();
  const preview = Promise.withResolvers<void>();
  // Serve the local build under a different origin so a baked-in development URL cannot pass.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL || route.request().method() !== 'GET') return route.abort();
    if (url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js')) await scripts.promise;
    if (url.pathname.startsWith('/assets/ApiSettingsSummary-')) await preview.promise;
    await route.fulfill({ response: await route.fetch({ url: origin + url.pathname + url.search }) });
  });
  try {
    await page.goto('/introduction', { waitUntil: 'commit' });
    const card = page.locator('#mcp');
    const initial = await card.elementHandle();
    scripts.resolve();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    preview.resolve();
    await expect(card.locator('.sharing-endpoint')).toHaveText(baseURL + '/mcp');
    await page.waitForLoadState('networkidle');
    expect(await page.pageErrors()).toEqual([]);
    expect(await initial?.evaluate(node => node.isConnected)).toBe(true);
  } finally {
    scripts.resolve();
    preview.resolve();
    await page.unrouteAll({ behavior: 'wait' });
    await context.close();
  }
});

test('mobile Chinese backup preview hydrates with different browser word boundaries', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const segment = Intl.Segmenter.prototype.segment;
    Intl.Segmenter.prototype.segment = function (text: string) {
      const { locale, granularity } = this.resolvedOptions();
      return locale.startsWith('zh') && granularity === 'word'
        ? segment.call(new Intl.Segmenter(locale, { granularity: 'grapheme' }), text)
        : segment.call(this, text);
    };
  });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
  try {
    await page.goto(origin + '/introduction', { waitUntil: 'commit' });
    const copy = page.locator('.profile-backup > p.muted');
    const initial = await copy.elementHandle();
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    await expect(copy.locator('.backup-copy')).toHaveCount(1);
    expect(await initial?.evaluate(node => node.isConnected)).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await context.close(); }
});

for (const path of paths) test(`public markup hydrates without replacement or errors: ${path}`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: path === '/introduction' ? 390 : 1440, height: 844 } });
  const page = await context.newPage(), errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && /hydration|hydrating|Minified React error|Content Security Policy|violates.*directive/i.test(message.text())) errors.push(message.text()); });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
  try {
    await page.goto(origin + path, { waitUntil: 'commit' });
    await expect(page.locator('#root h1').first()).toBeVisible();
    await page.evaluate(() => { (window as unknown as { originalHeading: Element | null }).originalHeading = document.querySelector('#root h1'); });
    release();
    try { await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans'); }
    catch (error) { await test.info().attach('hydration-errors', { body: JSON.stringify(errors), contentType: 'application/json' }); throw error; }
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { originalHeading: Element | null }).originalHeading === document.querySelector('#root h1'))).toBe(true);
    if (path === '/library') {
      await expect(page.locator('.offline-install[data-nosnippet] .offline-search textarea')).toBeEnabled();
      await expect(page.locator('.community-import[data-nosnippet] input[type=file]')).toBeEnabled();
      await page.locator('.library-history-entry a').click();
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
      await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
    } else if (path === '/library/dictionary') {
      await page.getByRole('textbox').fill('apple'); await page.getByRole('textbox').press('Enter');
      await expect(page.locator('.dictionary-results h3')).toHaveText('apple');
    } else if (path === '/library/grammar') {
      await page.getByRole('textbox').fill('each');
      await page.locator('#grammar-each-every>summary').click();
      await expect(page.locator('#grammar-each-every .grammar-detail')).toBeVisible();
    } else if (path === '/library/ipa') {
      await page.locator('.ipa-entry[data-ipa=i] button').first().click();
      await expect(page.locator('.ipa-page audio')).toHaveAttribute('src', /\.mp3$/);
    } else if (path === '/library/trees') {
      const source = page.getByRole('textbox', { name: '句子、括号、缩进或依存' });
      await expect(source).toBeEnabled();
      await source.fill('the cat sat');
      await source.press('Enter');
      await expect(page.getByRole('treeitem', { name: 'NN', exact: true })).toHaveCount(1);
    } else if (path === '/writing') {
      await page.locator('.writing-empty-create').click();
      await expect(page.locator('.writing-page[data-nosnippet] .docx-pages')).toBeEditable();
    } else if (path === '/introduction') {
      await page.locator('.welcome-start').click();
      await expect(page).toHaveURL(/\/start$/);
    } else {
      await page.locator('.about-back').click();
      await expect(page).toHaveURL(/\/settings$/);
    }
    expect(errors).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

for (const [part, asset] of [
  ['index', /\/assets\/(?:dailyQuoteOnDemand|daily-quote-index)-[^/?]+\.js(?:\?.*)?$/],
  ['chunk', /\/assets\/\d{3}-[^/?]+\.js(?:\?.*)?$/],
] as const) test(`a failed Introduction quotation ${part} keeps welcome controls usable and recovers through its retry`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage(), errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let blocked = true, failedRequests = 0, recoveredRequests = 0;
  await page.route(asset, route => {
    if (blocked) { failedRequests++; return route.abort('failed'); }
    recoveredRequests++; return route.continue();
  });
  try {
    await page.goto(origin + '/introduction');
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    const quote = page.locator('.daily-quote');
    await expect(quote.getByRole('status')).toHaveText('引文加载失败，请重新加载页面。');
    await expect(page.locator('.welcome-content .practice-section')).toBeVisible();
    expect(errors).toEqual([]);
    expect(failedRequests).toBeGreaterThan(0);
    await expect(page.locator('.welcome-start')).toBeEnabled();
    await page.locator('.welcome-dots button').nth(1).click();
    await expect(page.locator('.welcome-card[data-current=true] .library-page')).toBeVisible();
    await page.locator('.welcome-dots button').first().click();
    await expect(quote.getByRole('status')).toBeVisible();
    blocked = false;
    await quote.getByRole('button', { name: '重试', exact: true }).click();
    await expect(quote).toHaveAttribute('data-quote-id', /^wikiquote-[a-f0-9]{64}$/);
    expect(recoveredRequests).toBeGreaterThan(0);
    const catalogue = JSON.parse(readFileSync('content/daily-quotes-runtime.json', 'utf8')) as { quotes: { id: string; text: string; credit: string }[] };
    const id = await quote.getAttribute('data-quote-id'), displayed = catalogue.quotes.find(entry => entry.id === id);
    expect(displayed).toBeDefined();
    expect(await quote.locator('blockquote').textContent()).toBe(displayed!.text);
    await expect(quote.locator('.daily-quote-attribution a')).toHaveText(displayed!.credit);
    await expect(quote.getByRole('status')).toHaveCount(0);
    await page.locator('.welcome-start').click();
    await expect(page).toHaveURL(/\/start$/);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

for (const [entry, gate] of [['/introduction', 'messages-zh-Hans'], ['/introduction', 'Welcome'], ['/', 'Welcome']]) test(`${entry === '/' ? 'First-visit root' : 'Introduction'} prepares its complete quotation while ${gate} is pending without delaying controls`, async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', reducedMotion: 'reduce', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage(), requested = new Set<string>(), errors: string[] = [];
  const catalogue = JSON.parse(readFileSync('content/daily-quotes-runtime.json', 'utf8')) as { quotes: { id: string; text: string; credit: string }[] };
  const previous = catalogue.quotes[0];
  const index = JSON.parse(readFileSync('content/daily-quote-index.json', 'utf8')) as { id: string; pageTitle: string; eligible: boolean }[];
  const calendar = JSON.parse(readFileSync('content/quote-calendar.json', 'utf8')) as { date: string; pages: string[] }[];
  const expectedDraws = 2 + Number(calendar.some(event => event.date === '10-30' && index.some(quote => quote.eligible && quote.id !== previous.id.slice(-16) && event.pages.includes(quote.pageTitle))));
  await page.clock.setSystemTime(new Date(2026, 9, 30, 12));
  await page.addInitScript(id => {
    localStorage.setItem('lingfern:last-daily-quote', id);
    let draws = 0, previousReads = 0;
    Object.assign(window, { quoteDrawCount: () => draws, quotePreviousReads: () => previousReads });
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'lingfern:last-daily-quote') previousReads++;
      return getItem.call(this, key);
    };
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => values instanceof Uint32Array && values.length === 1 ? (draws++, values[0] = 1349303770, values) : random(values);
  }, previous.id);
  page.on('pageerror', error => errors.push(error.message));
  let releaseView!: () => void, releaseQuote!: () => void;
  const viewPending = new Promise<void>(resolve => { releaseView = resolve; }), quotePending = new Promise<void>(resolve => { releaseQuote = resolve; });
  await page.route('**/assets/*.js', async route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!;
    if (/^(?:dailyQuoteOnDemand|daily-quote-index)-/.test(name)) requested.add('loader');
    if (/^\d{3}-/.test(name)) { requested.add('chunk'); await quotePending; }
    if (name.startsWith(gate + '-')) { requested.add('gate'); await viewPending; }
    await route.continue();
  });
  try {
    await page.goto(origin + entry, { waitUntil: 'commit' });
    if (entry === '/introduction') await expect(page.locator('.welcome-caption')).toBeVisible();
    else await expect(page).toHaveURL(/\/introduction$/);
    await expect.poll(() => [...requested].sort()).toEqual(['chunk', 'gate', 'loader']);
    if (entry === '/introduction') await expect(page.locator('#root')).toHaveAttribute('data-public-page', /introduction/);
    else {
      // The URL is already /introduction, but Welcome cannot render yet.
      await context.setOffline(true);
      await expect(page.locator('.network-status')).toHaveAttribute('data-state', 'offline');
      await expect(page.locator('#root > header, #root > .mobile-nav')).toHaveCount(0);
      await expect(page.locator('#root .sr-only[role=status]').first()).toBeAttached();
      await context.setOffline(false);
    }
    expect(await page.evaluate(() => localStorage.getItem('lingfern.onboarding.seen'))).toBeNull();
    releaseView();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    const quote = page.locator('.daily-quote');
    await expect(quote.getByRole('status')).toHaveText('正在加载引文…');
    await expect(page.locator('.welcome-content .practice-section')).toBeHidden();
    if (entry === '/introduction' && gate === 'Welcome') {
      await expect.poll(() => page.evaluate(() => (window as unknown as { quotePreviousReads: () => number }).quotePreviousReads())).toBe(2);
      expect(await page.evaluate(() => (window as unknown as { quoteDrawCount: () => number }).quoteDrawCount())).toBe(expectedDraws);
      await page.evaluate(async () => {
        for (let count = 0; count < 3; count++) document.dispatchEvent(new Event('visibilitychange'));
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      });
      expect(await page.evaluate(() => (window as unknown as { quoteDrawCount: () => number }).quoteDrawCount())).toBe(expectedDraws);
    }
    await expect(page.locator('.welcome-start')).toBeEnabled();
    await page.locator('.welcome-dots button').nth(1).click();
    await expect(page.locator('.welcome-card[data-current=true] .library-page')).toBeVisible();
    await page.locator('.welcome-dots button').first().click();
    releaseQuote();
    await expect(quote).toHaveAttribute('data-quote-id', /^wikiquote-[a-f0-9]{64}$/);
    await expect(page.locator('.welcome-content .practice-section')).toBeVisible();
    const id = await quote.getAttribute('data-quote-id'), displayed = catalogue.quotes.find(entry => entry.id === id);
    expect(displayed).toBeDefined(); expect(id).not.toBe(previous.id);
    expect(await quote.locator('blockquote').textContent()).toBe(displayed!.text);
    expect(displayed!.text).not.toBe(previous.text);
    await expect(quote.locator('.daily-quote-attribution a')).toHaveText(displayed!.credit);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('lingfern:last-daily-quote'))).toBe(id);
    expect(await page.evaluate(() => (window as unknown as { quoteDrawCount: () => number }).quoteDrawCount())).toBe(expectedDraws);
    expect(await page.evaluate(() => localStorage.getItem('lingfern.onboarding.seen'))).toBeNull();
    await page.locator('.welcome-start').click();
    await expect(page).toHaveURL(/\/start$/);
    expect(await page.evaluate(() => localStorage.getItem('lingfern.onboarding.seen'))).toBe('1');
    expect(errors).toEqual([]);
  } finally { releaseView(); releaseQuote(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});
