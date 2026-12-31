import { expect, test } from '@playwright/test';
import { pageSeo, publicPages, siteOrigin } from '../../src/shared/seo';
import { localeDirection, localeSchema } from '../../src/shared/locale';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const origin = 'http://127.0.0.1:8787';

test('the root has a readable overview and direct public links without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, locale: 'ar', viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(origin + '/?utm_source=synthetic');
    await expect(page.locator('main h1')).toHaveText('Lingfern');
    await expect(page.locator('main p')).toHaveText(pageSeo('/', '', 'ar').description);
    for (const path of Object.keys(publicPages)) await expect(page.locator(`main a[href="${path}"]`)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('a[href="/library/ipa"]').click();
    await expect(page.locator('.ipa-page h1')).toBeVisible();
  } finally { await context.close(); }
});

test('the root never adopts private metadata while choosing the first visit destination', async ({ page }) => {
  await page.addInitScript(() => {
    const directives: string[] = [];
    Reflect.set(window, 'rootDirectives', directives);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node instanceof HTMLMetaElement && node.name === 'robots') directives.push(node.content);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(origin + '/');
  await expect(page).toHaveURL(origin + '/introduction');
  await expect(page.locator('.welcome-start')).toBeVisible();
  expect(await page.evaluate(() => [...new Set(Reflect.get(window, 'rootDirectives'))])).toEqual(['index, follow']);
  await page.locator('.welcome-start').click();
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('head link[rel=canonical]')).toHaveCount(0);
  for (let step = 0; step < 4; step++) await page.locator('.first-run > .primary').click();
  await expect(page).toHaveURL(origin + '/today');
  await page.goto(origin + '/');
  await expect(page).toHaveURL(origin + '/today');
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('head link[rel=canonical], main[data-site-entry]')).toHaveCount(0);
});

test('tracking parameters keep the public body and hydrate in place', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr', serviceWorkers: 'block' });
  const page = await context.newPage();
  const url = origin + '/library/dictionary?utm_source=synthetic#preserved';
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  try {
    await page.route('**/assets/*.js', async route => { await pending; await route.continue(); });
    await page.goto(url, { waitUntil: 'commit' });
    const heading = page.locator('.dictionary h1');
    await expect(heading).toHaveText(languagePacks.fr.dictionary.title);
    const original = await heading.elementHandle();
    release();
    await expect(page.locator('#root')).not.toHaveAttribute('data-public-page');
    expect(await original!.evaluate(node => node === document.querySelector('.dictionary h1'))).toBe(true);
    await expect(page).toHaveURL(url);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', siteOrigin + '/library/dictionary');
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('one public URL serves all fourteen descriptions with correctly varied HTML', async ({ page, context }) => {
  for (const locale of localeSchema.options) for (const path of ['/', ...Object.keys(publicPages)]) {
    const response = await context.request.get(origin + path, { headers: { Accept: 'text/html', 'Accept-Language': locale } });
    expect(response.status(), `${path}/${locale}`).toBe(200);
    expect(response.headers()['content-language']).toBe(locale);
    expect(response.headers().vary.toLowerCase()).toContain('accept-language');
    const source = await response.text();
    const document = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const state = doc.querySelector('#root')?.getAttribute('data-public-page');
      const descriptions = [...doc.querySelectorAll('meta[name=description],meta[property="og:description"],meta[name="twitter:description"]')].map(meta => meta.getAttribute('content'));
      return { lang: doc.documentElement.lang, dir: doc.documentElement.dir, descriptions, canonical: doc.querySelector('link[rel=canonical]')?.getAttribute('href'), alternate: doc.querySelectorAll('link[hreflang]').length, locale: state ? JSON.parse(state).locale : undefined, dictionary: doc.querySelector('.dictionary h1')?.textContent, about: doc.querySelector('.about-page')?.getAttribute('lang') };
    }, source);
    const seo = pageSeo(path, '', locale);
    expect(document).toMatchObject({ lang: locale, dir: localeDirection(locale), descriptions: Array(3).fill(seo.description), canonical: seo.canonical, alternate: 0 });
    if (path !== '/') expect(document.locale).toBe(locale);
    if (path === '/library/dictionary') expect(document.dictionary).toBe(languagePacks[locale].dictionary.title);
    if (path === '/settings/about') expect(document.about).toBe('en');
  }
  const fallback = await context.request.get(origin + '/introduction', { headers: { 'Accept-Language': '' } });
  expect(fallback.headers()['content-language']).toBe('en');
  expect(await fallback.text()).toContain(pageSeo('/introduction').description);
});

test('metadata follows saved language changes without changing page addresses', async ({ page }) => {
  await page.goto(origin + '/settings');
  for (const locale of ['fr', 'ar'] as const) {
    await selectPicker(page, (await page.locator('.settings-language .setting-trigger').getAttribute('aria-label'))!, locale);
    await page.locator('.desktop-nav a[href="/library"]').click();
    await page.locator('a[href="/library/dictionary"]').click();
    await expect(page).toHaveURL(origin + '/library/dictionary');
    await expect(page).toHaveTitle('Lingfern');
    await expect(page.locator('head meta[name=description]')).toHaveAttribute('content', pageSeo('/library/dictionary', '', locale).description);
    await page.reload();
    await expect(page).toHaveTitle('Lingfern');
    await expect(page.locator('head meta[name=description]')).toHaveAttribute('content', pageSeo('/library/dictionary', '', locale).description);
    await expect(page.locator('html')).toHaveAttribute('dir', localeDirection(locale));
    await page.locator('.desktop-nav a[href="/settings"]').click();
  }
});

test('raw HTML exposes accurate public metadata and keeps personal routes unindexed', async ({ page, context }) => {
  const paths = ['/', ...Object.keys(publicPages), '/today', '/settings', '/progress', '/start', '/library?q=synthetic-secret-query', '/library/saved', '/library/history', '/learn/synthetic-private-id', '/library/dictionary?q=synthetic-secret-query', '/writing?document=synthetic-private-id'];
  for (const path of paths) {
    const response = await context.request.get(origin + path, { headers: { Accept: 'text/html', 'Accept-Language': 'zh-CN', ...(path === '/' ? {} : { 'If-None-Match': '*', Range: 'bytes=0-4' }) } });
    expect(response.status()).toBe(200);
    const html = await response.text(), url = new URL(path, origin), seo = pageSeo(url.pathname, url.search, 'zh-Hans');
    const metadata = await page.evaluate(source => {
      const document = new DOMParser().parseFromString(source, 'text/html');
      return { title: document.title, description: document.querySelector('meta[name=description]')?.getAttribute('content'), robots: document.querySelector('meta[name=robots]')?.getAttribute('content'), canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') ?? null, image: document.querySelector('meta[property="og:image"]')?.getAttribute('content'), url: document.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? null };
    }, html);
    expect(metadata).toEqual({ title: 'Lingfern', description: seo.description, robots: seo.robots, canonical: seo.canonical ?? null, image: seo.image ?? `${siteOrigin}/icon-512.png`, url: seo.canonical ?? null });
    const masks = html.match(/<link rel="preload" href="\/icon\.svg" as="image"[^>]*crossorigin="anonymous"/g) ?? [];
    expect(masks, path).toHaveLength(['/', '/introduction', '/writing'].includes(url.pathname) ? 0 : 1);
    expect(html).toContain('<link rel="icon" href="/icon.svg"');
    expect(html).not.toMatch(/synthetic-private-id|synthetic-secret-query/);
    if (seo.robots.startsWith('noindex')) expect(html).not.toContain('data-public-page=');
    expect(response.headers()['x-robots-tag']).toBe(seo.robots);
    if (path === '/introduction') expect(html).toContain('class="welcome-stage" data-nosnippet=');
    if (seo.robots.startsWith('noindex')) expect(response.headers()['cache-control']).toContain('no-store');
  }
  const head = await context.request.head(origin + '/library/ipa', { headers: { Accept: 'text/html' } });
  expect(head.status()).toBe(200); expect(head.headers()['x-robots-tag']).toBe('index, follow'); expect(await head.text()).toBe('');
  for (const accept of ['*/*', 'application/xhtml+xml']) {
    const bot = await context.request.get(origin + '/library/ipa', { headers: { Accept: accept, 'Accept-Language': 'en' } });
    expect(bot.status()).toBe(200);
    expect(await bot.text()).toContain('property="og:title" content="Interactive IPA pronunciation chart"');
  }
  expect((await context.request.get(origin + '/library/ipa', { headers: { Accept: 'application/json' } })).status()).toBe(404);
});

test('metadata follows navigation and back without duplicates, private details or CSP errors', async ({ page }) => {
  const errors: string[] = [], external: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && /Content Security Policy|Refused to execute|violates.*directive/.test(message.text())) errors.push(message.text()); });
  page.on('request', request => { if (new URL(request.url()).origin !== origin) external.push(request.url()); });
  await page.goto(origin + '/library/ipa');
  await expect(page).toHaveTitle('Lingfern');
  const tabTitle = await page.locator('head title').elementHandle();
  await page.locator('nav a[href="/settings"]:visible').first().click();
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('head link[rel=canonical],head meta[property="og:url"]')).toHaveCount(0);
  await page.locator('.settings-update a[href="/settings/about"]').click();
  await expect(page).toHaveTitle('Lingfern');
  await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute('content', 'About Lingfern');
  await expect(page.locator('head link[rel=canonical]')).toHaveAttribute('href', siteOrigin + '/settings/about');
  await page.goBack();
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
  expect(await tabTitle!.evaluate(node => node === document.head.querySelector('title'))).toBe(true);
  await page.goto(origin + '/introduction');
  await expect(page.locator('.welcome')).toBeVisible();
  await expect(page.locator('head title')).toHaveCount(1);
  await expect(page.locator('head meta[name=description]')).toHaveCount(1);
  await expect(page.locator('head link[rel=canonical]')).toHaveCount(1);
  const structured = JSON.parse((await page.locator('head script[type="application/ld+json"]').textContent())!);
  expect(structured).toMatchObject({ '@type': 'WebSite', name: 'Lingfern', url: siteOrigin + '/' });
  expect(errors).toEqual([]); expect(external).toEqual([]);
});

test('metadata route loops keep head text bounded while preserving public and private tags', async ({ page }) => {
  await page.goto('/library');
  await expect(page.locator('.library-page-heading')).toBeVisible();
  const textNodes = () => page.evaluate(() => [...document.head.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).length);
  const before = await textNodes();
  for (let round = 0; round < 6; round++) for (const path of ['/library/dictionary', '/library/history', '/library']) {
    await page.evaluate(path => { history.pushState(null, '', path); dispatchEvent(new PopStateEvent('popstate')); }, path);
    await expect(page.locator(path === '/library' ? '.library-page-heading' : path === '/library/history' ? '.lookup-history' : '.dictionary-heading')).toBeVisible();
    const seo = pageSeo(path, '', 'zh-Hans');
    await expect(page).toHaveTitle('Lingfern');
    await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute('content', seo.title);
    await expect(page.locator('head title')).toHaveCount(1);
    await expect(page.locator('head meta[name=description]')).toHaveCount(1);
    await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', seo.robots);
    await expect(page.locator('head link[rel=canonical]')).toHaveCount(seo.canonical ? 1 : 0);
    if (seo.canonical) await expect(page.locator('head link[rel=canonical]')).toHaveAttribute('href', seo.canonical);
  }
  expect(await textNodes()).toBe(before);
});

test('cached shell restores correct public and private metadata while offline', async ({ page, context }) => {
  await page.goto(origin + '/settings');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto(origin + '/settings/about');
  await expect(page).toHaveTitle('Lingfern');
  await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute('content', 'About Lingfern');
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'index, follow');
  await page.goto(origin + '/progress');
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
  await expect(page.locator('head meta[name=description]')).toHaveAttribute('content', pageSeo('/progress', '', 'zh-Hans').description);
  await expect(page.locator('head link[rel=canonical]')).toHaveCount(0);
});

test('cached root navigation preserves the requested language and query metadata', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'ar' });
  try {
    const page = await context.newPage();
    await page.goto(origin + '/settings');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    for (const offline of [false, true]) {
      await context.setOffline(offline);
      for (const search of ['', '?utm_source=entry', '?utm_unknown=entry']) {
        const response = (await page.goto(origin + '/' + search))!;
        expect(response.fromServiceWorker()).toBe(true);
        const seo = pageSeo('/', search, 'ar');
        const entry = await page.evaluate(source => {
          const doc = new DOMParser().parseFromString(source, 'text/html');
          return { lang: doc.documentElement.lang, dir: doc.documentElement.dir,
            text: doc.querySelector('main[data-site-entry] p')?.textContent,
            robots: doc.querySelector('meta[name=robots]')?.getAttribute('content') };
        }, await response.text());
        expect(entry).toEqual({ lang: 'ar', dir: 'rtl', text: seo.description, robots: seo.robots });
        expect(response.headers()['content-language']).toBe('ar');
        expect(response.headers()['x-robots-tag']).toBe(seo.robots);
        expect(response.headers()['cache-control']).toBe(search ? 'private, no-store' : 'no-cache');
      }
    }
  } finally { await context.close(); }
});

test('cached navigation has the fixed tab title and destination metadata before client scripts run', async ({ page, context }) => {
  await page.goto(origin + '/settings');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    for (const path of ['/today', '/settings', '/progress', '/settings/about', '/library', '/library?utm_source=synthetic-secret-query', '/library/history', '/library/dictionary?q=synthetic-secret-query', '/writing', '/writing?document=synthetic-private-id', '/introduction']) {
      const response = (await page.goto(origin + path))!;
      expect(response.fromServiceWorker()).toBe(true);
      const source = await response.text(), url = new URL(path, origin), seo = pageSeo(url.pathname, url.search, 'zh-Hans');
      const metadata = await page.evaluate(source => {
        const document = new DOMParser().parseFromString(source, 'text/html');
        return { title: document.title, robots: document.querySelector('meta[name=robots]')?.getAttribute('content'), canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') ?? null };
      }, source);
      expect(metadata).toEqual({ title: 'Lingfern', robots: seo.robots, canonical: seo.canonical ?? null });
      expect(response.headers()['x-robots-tag']).toBe(seo.robots);
      expect(response.headers()['cache-control']).toBe(url.search || seo.robots.startsWith('noindex') ? 'private, no-store' : 'no-cache');
      expect(source).not.toContain('synthetic-secret-query');
      expect(source).not.toContain('data-site-entry');
      await expect(page).toHaveTitle('Lingfern');
    }
  }
});

test('protocol responses preserve errors and forbid indexing', async ({ context }) => {
  for (const [path, status] of [['/api/session', 503], ['/api/writing/generate', 405], ['/api/writing/models', 405], ['/api/writing/mcp', 405], ['/mcp', 503], ['/.well-known/oauth-protected-resource/mcp', 503], ['/api/unknown', 404], ['/oauth/missing', 404]] as const) {
    const response = await context.request.get(origin + path);
    expect(response.status()).toBe(status);
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect(response.headers()['content-type']).toContain('application/json');
  }
  const missing = await context.request.get(origin + '/missing-seo-page', { headers: { Accept: 'text/html' } });
  expect(missing.status()).toBe(404);
});
