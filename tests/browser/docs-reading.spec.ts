import { expect, test, webkit, type Page } from '@playwright/test';
import { docsPath } from '../../src/shared/docs';
import { languages } from '../../src/shared/languages';

test.use({ baseURL: 'http://127.0.0.1:8787', serviceWorkers: 'block', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test.describe('static documentation', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });

  test('all languages keep the index concise and article summaries readable before scripts run', async ({ page }) => {
    for (const locale of languages) {
      await page.goto(docsPath(locale));
      await expect(page.locator('.home > .docs-intro')).toHaveCount(0);
      await expect(page).toHaveTitle(locale === 'zh-Hans' ? '说明文档' : await page.locator('h1').innerText());
      await page.locator(`.featured a[href="${docsPath(locale, 'syntax')}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page).toHaveTitle(await page.locator('h1').innerText());
      const intro = page.locator('.article-head .docs-intro');
      await expect(intro).toBeVisible();
      await expect(intro).toHaveText((await page.locator('meta[name=description]').getAttribute('content'))!);
      await expect(page.locator('#steps')).toContainText('The birds sing.');
      await expect(page.locator('.try-link')).toHaveAttribute('href', '/library/trees');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await page.locator(`.prose a[href="${docsPath(locale, 'edit-trees')}"]`).click();
      await expect(page.locator('.prose')).toContainText('LaTeX');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
    }
  });
});

test('the reader reports a blocked clipboard without interrupting the article', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    get() { throw new DOMException('Access denied', 'SecurityError'); },
  }));
  await page.goto('/docs/en/syntax');
  await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
  await page.locator('[data-copy-page]').click();
  await expect(page.locator('#notice')).toHaveText('Copy failed');
  expect(errors).toEqual([]);
});

for (const api of ['serviceWorker', 'caches']) test(`blocked ${api} leaves the mobile catalogue and search usable`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 750 });
  await page.addInitScript(api => {
    Object.defineProperty(api === 'caches' ? window : navigator, api, {
      get() { throw new DOMException('Storage denied', 'SecurityError'); },
    });
  }, api);
  await page.goto('/docs/en/syntax');
  await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
  await page.locator('[data-drawer]').click();
  await expect(page.locator('#drawer #catalogue')).toBeVisible();
  await expect(page.locator('.download')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('[data-search]:visible').first().click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});

test('document search keeps a keyboard focus outline in system colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  for (const path of ['/docs/en', '/docs/ar/syntax']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    await page.keyboard.press('Control+k');
    const field = page.getByRole('searchbox');
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'solid');
    await expect(field).toHaveCSS('outline-width', '2px');
    await page.keyboard.press('Escape');
  }
});

test('search uses the saved index when a response body is interrupted', async ({ page }) => {
  await page.goto('/docs/ja/guide');
  await page.evaluate(async () => {
    const path = '/docs/ja/search.json';
    const cache = await caches.open('lingfern-docs-recent');
    await cache.put(path, Response.json([{
      slug: 'writing', title: 'Writing', description: 'Overview', group: 'practice',
      sections: [{ id: 'github-sync', heading: 'Sync', text: 'Synthetic saved phrase' }],
    }]));
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.endsWith(path)) return original(input, init);
      return new Response(new ReadableStream({
        start(controller) { controller.error(new TypeError('Interrupted')); },
      }));
    };
  });
  await page.locator('[data-search]:visible').first().click();
  await page.locator('.search-panel input').fill('synthetic saved phrase');
  await expect(page.locator('.search-panel ol a')).toHaveAttribute('href', '/docs/ja/writing#github-sync');
});

for (const action of ['reopen', 'retype', 'move', 'submit']) test(`document search respects the latest key during initial loading (${action})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const release = Promise.withResolvers<void>();
  await page.route('**/docs/en/search.json', async route => {
    await release.promise;
    await route.fulfill({ json: [{
      slug: 'writing', title: 'Writing', description: 'Markdown', group: 'practice',
      sections: [{ id: 'github-sync', heading: 'Sync', text: 'Markdown' }],
    }] });
  });
  try {
    await page.goto('/docs/en/syntax');
    const query = page.getByRole('searchbox');
    await page.locator('[data-search]:visible').first().click();
    await query.fill('Markdown');
    await expect(query).toHaveAttribute('aria-busy', 'true');
    await query.press('Enter');
    if (action === 'reopen') {
      await query.press('Escape');
      await expect(query).toBeHidden();
      await page.keyboard.press('Control+k');
      await expect(query).toBeFocused();
    } else if (action === 'retype') {
      await query.fill('');
      await query.fill('Markdown');
    } else if (action === 'move') await query.press('ArrowDown');
    release.resolve();
    if (action === 'submit') {
      await expect(page).toHaveURL('/docs/en/writing#github-sync');
      return;
    }
    const first = page.locator('#hits a').first();
    await expect(first).toBeVisible();
    await expect(action === 'move' ? first : query).toBeFocused();
    await expect(page).toHaveURL('/docs/en/syntax');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/docs/en/writing#github-sync');
  } finally { release.resolve(); }
});

for (const path of ['/docs/en', '/docs/en/syntax']) test('Tab keeps focus on the latest search result at ' + path, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/docs/en/search.json', route => route.fulfill({ json: [
    { slug: 'dictionary', title: 'Dictionary', description: '', group: 'practice', sections: [] },
    { slug: 'writing', title: 'Writing', description: '', group: 'practice', sections: [] },
  ] }));
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
  await page.keyboard.press('Control+k');
  const field = page.getByRole('searchbox'), first = page.locator('#hits a').first();
  await field.fill('Dictionary');
  await expect(first).toHaveAttribute('href', '/docs/en/dictionary');
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  await field.fill('Writing');
  await field.press('Tab');
  await expect(first).toHaveAttribute('href', '/docs/en/writing');
  await page.clock.runFor(200);
  await expect(first).toBeFocused();
});

test('the syntax example produces the illustrated phrases and dependencies', async ({ page }) => {
  await page.goto('/docs/zh-hans/syntax');
  const example = await page.locator('#steps code').first().innerText();
  expect(example).toBe('The birds sing.');
  await page.locator('.try-link').click();
  const input = page.locator('#tree-source');
  await input.fill(example);
  await input.press('Enter');
  for (const name of ['birds', 'sing', 'The', 'NP', 'VP']) {
    await expect(page.getByRole('treeitem', { name, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await expect(page.getByText('nsubj', { exact: true })).toBeVisible();
  await expect(page.getByText('det', { exact: true })).toBeVisible();
});

test('a missing diagram renderer leaves one source block and a working retry button', async ({ page }) => {
  const path = docsPath('en', 'syntax');
  const chart = '<div class="code-block" data-lang="mermaid"><pre><code>graph LR\n  A-->B</code></pre></div>';
  await page.route(path, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('</article>', chart + '<button class="enhanced diagram">Draw</button></article>');
    await route.fulfill({ response, body });
  });
  const asset = '**/assets/mermaid.core-*.js';
  await page.route(asset, route => route.abort('failed'));
  await page.goto(path);
  const button = page.getByRole('button', { name: 'Draw', exact: true });
  const failed = page.waitForEvent('requestfailed', request => request.url().includes('/assets/mermaid.core-'));
  await button.click();
  await failed;
  await expect(button).toBeVisible();
  await expect(page.locator('.code-block[data-lang=mermaid]')).toHaveCount(1);
  await page.unroute(asset);
  await button.click();
  await expect(page.locator('[data-kind=mermaid] svg')).toBeVisible();
  await expect(button).toHaveCount(0);
  await expect(page.locator('.code-block[data-lang=mermaid]')).toHaveCount(1);
});

test('narrow articles keep translated controls and labelled table rows in view', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/docs/id/first-reading', '/docs/ja/brand', '/docs/ar/structure-tree', '/docs/en/structure-tree']) {
    await page.goto(path);
    await expect(page.locator('.reader-tools .language summary')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    if (!path.endsWith('/structure-tree')) continue;
    const table = page.locator('.prose table').first();
    const headers = await table.locator('th').allTextContents();
    const cells = table.locator('tbody tr').first().locator('td');
    expect(await cells.evaluateAll(nodes => nodes.map(el => el.dataset.label))).toEqual(headers);
    await expect(cells.first()).toHaveCSS('display', 'block');
    expect(await table.evaluate(el => el.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 780 });
    await expect(cells.first()).toHaveCSS('display', 'table-cell');
    await page.setViewportSize({ width: 320, height: 700 });
  }
});

test.describe('documentation language changes', () => {
  test.use({ viewport: { width: 390, height: 680 }, locale: 'fr', reducedMotion: 'reduce' });

  async function serveCachedEdition(page: Page, path = '/docs/writing') {
    await page.route('**' + path, async route => {
      const response = await route.fetch({ url: new URL('/docs/ja/writing', route.request().url()).href });
      const body = (await response.text()).replace('<html ', '<html data-docs-fallback ');
      await route.fulfill({ response, body });
    });
  }

  test('the current language choice follows the check mark when the browser and explicit language agree', async ({ page }) => {
    await page.goto('/docs/fr');
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    const menu = page.locator('.language');
    const current = menu.locator('[aria-current=true]');
    await expect(current).toHaveAttribute('data-choice', 'browser');
    for (const choice of ['fr', 'browser']) {
      await menu.locator('summary').click();
      await expect(current.locator('.i-tick')).toBeVisible();
      await menu.locator(`[data-choice=${choice}]`).click();
      await expect(current).toHaveAttribute('data-choice', choice);
      await expect(menu).not.toHaveAttribute('open', '');
    }
  });

  test('a cached edition survives a server outage while the browser still reports online', async ({ page }) => {
    await serveCachedEdition(page);
    await page.route('**/docs/fr/writing', route => route.fulfill({ status: 503 }));
    await page.goto('/docs/writing#github-sync');
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    expect(await page.evaluate(() => navigator.onLine)).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#github-sync')).toBeInViewport();
    await expect(page).toHaveURL('/docs/writing#github-sync');
  });

  for (const [event, path] of [
    ['storage', '/docs/writing'], ['languagechange', '/docs/writing'], ['storage', '/docs/ja/writing'],
  ]) test(`a cached article survives a subsequent ${event} during an outage (${path})`, async ({ page }) => {
    await serveCachedEdition(page, path);
    await page.route('**/docs/de/writing', route => route.fulfill({ status: 503 }));
    await page.goto(path + '#github-sync');
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    await expect(page.locator('#github-sync')).toBeInViewport();
    await page.evaluate(event => {
      if (event === 'storage') {
        const key = 'lingfern-interface-v1', newValue = JSON.stringify({ locale: 'de', followBrowser: false });
        localStorage.setItem(key, newValue);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
      } else {
        Object.defineProperty(navigator, 'languages', { value: ['de'] });
        window.dispatchEvent(new Event('languagechange'));
      }
    }, event);
    await expect(page.locator('#notice')).toBeVisible();
    await expect(page).toHaveURL(path + '#github-sync');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#github-sync')).toBeInViewport();
  });

  test('an explicit language change can retry from a cached article without saving a failed choice', async ({ page }) => {
    await serveCachedEdition(page, '/docs/ja/writing');
    const methods: string[] = [];
    let unavailable = true;
    await page.route('**/docs/de/writing', route => {
      methods.push(route.request().method());
      return unavailable ? route.fulfill({ status: 503 }) : route.continue();
    });
    await page.goto('/docs/ja/writing#github-sync');
    await expect(page.locator('#github-sync')).toBeInViewport();
    const preference = () => page.evaluate(() => localStorage.getItem('lingfern-interface-v1'));
    const previous = await preference();
    const choice = page.locator('.language [data-choice=de]');
    await page.locator('.language summary').click();
    await choice.click();
    await expect(page.locator('#notice')).toBeVisible();
    await expect(page).toHaveURL('/docs/ja/writing#github-sync');
    expect(await preference()).toBe(previous);
    expect(methods).toEqual(['HEAD']);
    unavailable = false;
    await choice.click();
    await expect(page).toHaveURL('/docs/de/writing#github-sync');
    await expect(page.locator('#github-sync')).toBeInViewport();
    expect(JSON.parse((await preference())!)).toMatchObject({ locale: 'de', followBrowser: false });
    expect(methods).toEqual(['HEAD', 'HEAD', 'GET']);
  });

  test('a late offline lookup respects the reader’s language choice', async ({ page }) => {
    await serveCachedEdition(page);
    await page.addInitScript(() => {
      const match = CacheStorage.prototype.match;
      CacheStorage.prototype.match = async function(request, options) {
        if (request !== '/docs/fr/writing') return match.call(this, request, options);
        await new Promise<void>(resolve => {
          window.addEventListener('resume-cache', () => resolve(), { once: true });
          document.documentElement.dataset.lookup = 'waiting';
        });
        return new Response('Cached article');
      };
    });
    const navigations: string[] = [];
    page.on('request', request => {
      if (request.isNavigationRequest()) navigations.push(new URL(request.url()).pathname);
    });
    await page.goto('/docs/writing#github-sync');
    await expect(page.locator('html')).toHaveAttribute('data-lookup', 'waiting');
    await page.locator('.language summary').click();
    await page.locator('.language [data-choice=ja]').click();
    await expect(page.locator('.language')).not.toHaveAttribute('open', '');
    await page.evaluate(async () => {
      window.dispatchEvent(new Event('resume-cache'));
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    expect(navigations).toEqual(['/docs/writing']);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page).toHaveURL('/docs/writing#github-sync');
  });

  test('WebKit lets a tap reach the language and topic links', async ({ baseURL }) => {
    const browser = await webkit.launch({ channel: '' });
    try {
      const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 810 }, hasTouch: true, serviceWorkers: 'block' });
      await page.goto('/docs/en/writing');
      await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
      await page.locator('#github-sync').evaluate(el => el.scrollIntoView());
      await page.locator('.language summary').tap();
      await page.locator('.language [data-choice=fr]').tap();
      await expect(page).toHaveURL('/docs/fr/writing#github-sync');
      await page.goto('/docs/fr');
      await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
      await page.locator('.topics summary').tap();
      const topic = page.locator('.topics nav a').first();
      const href = await topic.getAttribute('href');
      await topic.tap();
      await expect(page).toHaveURL('/docs/fr' + href);
    } finally { await browser.close(); }
  });

  for (const [article, initial, section] of [
    ['writing', '', 'github-sync'],
    ['writing', '#editing-and-navigation', 'github-sync'],
    ['structure-tree', '#英语长句和标点', '标点和引语'],
    ['structure-tree', '#标点和引语', '标点和引语'],
    ['syntax', '#steps', 'check'],
  ]) test(`keeps the reading section in ${article}${initial} after scrolling to ${section}`, async ({ page }) => {
    await page.goto('/docs/en/' + article + initial);
    await expect(page.locator('html')).toHaveAttribute('data-enhanced', '');
    const heading = page.locator('#' + section);
    await heading.evaluate(async el => {
      await document.fonts.ready;
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    await expect(heading).toBeInViewport();
    expect(decodeURIComponent(new URL(page.url()).hash)).toBe(initial);
    const summary = page.locator('.language summary');
    if (initial === '#editing-and-navigation') {
      await summary.press('Home');
      await expect(page.locator('.language [data-choice=browser]')).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await summary.click();
      await page.locator('.language [data-choice=fr]').click();
    }
    await expect(page).toHaveURL(url => url.pathname === '/docs/fr/' + article && decodeURIComponent(url.hash) === '#' + section);
    await expect(heading).toBeInViewport();
  });

  test('switching language after returning to the top leaves the old section behind', async ({ page }) => {
    await page.goto('/docs/en/writing#github-sync');
    await expect(page.locator('#github-sync')).toBeInViewport();
    await page.locator('.reading-bar').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await page.locator('.language summary').click();
    await page.locator('.language [data-choice=fr]').click();
    await expect(page).toHaveURL('/docs/fr/writing');
    await expect(page.locator('h1')).toBeInViewport();
  });

  test('the desktop language menu stays within reach of the current section', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 780 });
    await page.goto('/docs/en/writing#editing-and-navigation');
    const heading = page.locator('#github-sync');
    await heading.evaluate(async el => { await document.fonts.ready; el.scrollIntoView(); });
    const menu = page.locator('.language summary');
    await expect(menu).toBeInViewport({ ratio: 1 });
    const top = await heading.evaluate(el => el.getBoundingClientRect().top);
    await menu.click();
    expect(Math.abs(await heading.evaluate(el => el.getBoundingClientRect().top) - top)).toBeLessThan(1);
    await page.locator('.language [data-choice=fr]').click();
    await expect(page).toHaveURL('/docs/fr/writing#github-sync');
    await expect.poll(() => heading.evaluate(el =>
      el.getBoundingClientRect().top - document.querySelector('.reader-tools')!.getBoundingClientRect().bottom,
    )).toBeGreaterThan(0);
  });

  test('another tab changes the language without resetting the desktop reading section', async ({ page, context }) => {
    await page.setViewportSize({ width: 1366, height: 780 });
    await page.goto('/docs/en/writing#editing-and-navigation');
    await page.locator('#github-sync').evaluate(el => el.scrollIntoView());
    await expect(page.locator('.toc [aria-current=location]')).toHaveAttribute('href', '#github-sync');
    const other = await context.newPage();
    await other.goto('/docs/en');
    await other.locator('.language summary').click();
    await other.locator('.language [data-choice=fr]').click();
    await expect(page).toHaveURL('/docs/fr/writing#github-sync');
    await expect(page.locator('#github-sync')).toBeInViewport();
  });
});

test.describe('documentation picker scrollbars', () => {
  test.use({ colorScheme: 'dark' });

  for (const path of ['/docs/zh-hans', '/docs/ar/guide']) test(`native scroll stays inside the language menu at ${path}`, async ({ page }) => {
    await page.goto(path);
    const summary = page.locator('.language summary');
    const list = page.locator('.language-list');
    await summary.click();
    await expect(list).toHaveAttribute('data-scrollbar-y', 'true');
    await expect(list).toHaveCSS('scrollbar-width', 'thin');
    await expect(list).toHaveCSS('scrollbar-color', 'auto');
    const insets = await list.evaluate(async el => {
      await Promise.allSettled(el.parentElement!.getAnimations().map(animation => animation.finished));
      const box = el.getBoundingClientRect(), frame = el.parentElement!.getBoundingClientRect();
      return [box.left - frame.left, frame.right - box.right, box.top - frame.top, frame.bottom - box.bottom];
    });
    for (const inset of insets) expect(inset).toBeCloseTo(6, 1);
    const before = await page.evaluate(() => scrollY);
    // locator.hover() can scroll the page to centre the menu, dismissing it.
    const box = (await list.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 180);
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect(list.locator('a').last()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Home');
    await expect(list.locator('a').first()).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(list).toHaveCSS('scrollbar-width', 'auto');
    await page.keyboard.press('Escape');
    await expect(summary).toBeFocused();
  });
});

test('article progress ends with the prose and the entire track returns to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 750 });
  await page.goto('/docs/zh-hans/guide');
  const bar = page.getByRole('button', { name: '回到顶部' });
  const hint = bar.locator('.reading-hint');
  const fraction = () => bar.locator('.reading-fill').evaluate(el => el.getBoundingClientRect().width / innerWidth);
  await expect(bar).toBeDisabled();
  await expect(page.locator('.to-top')).toHaveCount(0);
  const { middle, end } = await page.locator('.prose').evaluate(async el => {
    await document.fonts.ready;
    const rect = el.getBoundingClientRect();
    const start = rect.top - document.querySelector('header')!.offsetHeight - document.querySelector<HTMLElement>('.reader-tools')!.offsetHeight;
    const end = Math.ceil(rect.bottom - innerHeight);
    return { middle: (start + end) / 2, end };
  });
  await page.evaluate(y => scrollTo(0, y), middle);
  await expect.poll(fraction).toBeCloseTo(.5, 2);
  const edge = await bar.evaluate(el => el.getBoundingClientRect().top);
  for (const panel of ['.sidebar', '.toc']) {
    expect(await page.locator(panel).evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(edge);
  }
  await expect(hint).toHaveCSS('opacity', '1');
  await expect(hint).toHaveCSS('opacity', '0');
  await page.mouse.move(1250, 738);
  await expect(hint).toHaveCSS('opacity', '1');
  await expect.poll(() => bar.locator('.reading-track').evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(3);
  await page.mouse.click(1250, 738);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(bar).toBeDisabled();
  await expect(page.locator('main')).toBeFocused();

  await page.mouse.move(5, 5);
  await page.evaluate(y => scrollTo(0, y), middle);
  await expect(bar).toHaveAttribute('data-hint', '');
  await expect(bar).not.toHaveAttribute('data-hint');
  await page.evaluate(y => scrollTo(0, y), end);
  await expect.poll(fraction).toBe(1);
  await expect(hint).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(bar).toBeEnabled();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await bar.press('Enter');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe('touch reader', () => {
  test.use({ viewport: { width: 375, height: 700 }, hasTouch: true, reducedMotion: 'reduce' });

  test('touch pickers show a thumb only during user scrolling without moving their edges', async ({ page }) => {
    await page.goto('/docs/es');
    const transparent = 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)';
    for (const selector of ['.language', '.topics']) {
      const picker = page.locator(selector);
      await picker.locator('summary').tap();
      const list = picker.locator('.setting-menu-scroll');
      await expect(list).toBeVisible();
      await expect(list).toHaveCSS('scrollbar-color', transparent);
      const before = await list.boundingBox();
      await page.keyboard.press('Home');
      await page.keyboard.press('End');
      await expect(list).toHaveAttribute('data-scrollbar-active', '');
      await expect(list).not.toHaveCSS('scrollbar-color', transparent);
      await expect(list).not.toHaveAttribute('data-scrollbar-active');
      await expect(list).toHaveCSS('scrollbar-color', transparent);
      expect(await list.boundingBox()).toEqual(before);
      await page.keyboard.press('Escape');
    }
  });

  test('short articles keep the bottom edge tappable and leave footer links accessible', async ({ page }) => {
    await page.goto('/docs/zh-hans/first-reading');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const bar = page.locator('.reading-bar');
    await expect(bar).toBeEnabled();
    await expect(bar.locator('.reading-hint')).toContainText('点击返回顶部');
    expect(await bar.locator('.reading-fill').evaluate(el => el.getBoundingClientRect().width)).toBe(375);
    await page.locator('footer a[href$="feed.xml"]').tap({ trial: true });
    await page.touchscreen.tap(10, 680);
    await expect(bar).toBeDisabled();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test('the index keeps its original control and articles work without JavaScript', async ({ page, browser }) => {
  await page.goto('/docs/en');
  await expect(page.locator('.reading-bar')).toHaveCount(0);
  await expect(page.locator('.to-top')).toHaveCount(1);
  const plain = await browser.newPage({ javaScriptEnabled: false });
  try {
    await plain.goto(new URL('/docs/en/guide', page.url()).href);
    await expect(plain.locator('.reading-bar')).toBeHidden();
    await plain.locator('footer a[href="#top"]').click();
    await expect(plain.locator('h1')).toBeInViewport();
  } finally { await plain.close(); }
});
