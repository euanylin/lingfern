import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pageSeo, prerenderPath, publicPages, renderPageHtml, seoHead, siteOrigin } from '../src/shared/seo';
import { localeDirection, localeSchema, requestLocale } from '../src/shared/locale';
import { seoCopy } from '../src/locales/seo';
import { appSitemap } from '../scripts/sitemaps';

describe('page metadata', () => {
  it('keeps the tab title fixed while localizing share titles', () => {
    const shell = readFileSync('index.html', 'utf8');
    const tabTitle = '<title lang="en">Lingfern</title>';
    expect(readFileSync('404.html', 'utf8')).toContain(tabTitle);
    for (const locale of localeSchema.options) {
      const titles = new Set<string>();
      for (const path of Object.keys(publicPages)) {
        const { title } = pageSeo(path, '', locale);
        const head = seoHead(path, '', locale);
        expect(title.trim()).toBeTruthy();
        expect(renderPageHtml(shell, path, '', locale)).toContain(tabTitle);
        expect(head).not.toContain('<title');
        const encoded = head.match(/property="og:title" content="([^"]+)"/)![1];
        expect(head).toContain(`name="twitter:title" content="${encoded}"`);
        expect(head).not.toContain('| Lingfern');
        if (locale !== 'en' && path !== '/settings/about') expect(title).not.toBe(pageSeo(path).title);
        titles.add(title);
      }
      expect(titles.size).toBe(Object.keys(publicPages).length);
    }
  });

  it.each(localeSchema.options)('provides complete %s descriptions without extra public URLs', locale => {
    for (const key of ['descriptions', 'titles'] as const) {
      expect(Object.keys(seoCopy[locale][key]).sort()).toEqual(Object.keys(seoCopy.en[key]).sort());
    }
    for (const path of Object.keys(publicPages)) {
      const seo = pageSeo(path, '', locale);
      expect(seo.canonical).toBe(siteOrigin + path);
      expect(seo.description).toBe(seoCopy[locale].descriptions[publicPages[path].key]);
      expect(seo.description.length).toBeGreaterThan(20);
      if (locale !== 'en') expect(seo.description).not.toBe(pageSeo(path).description);
      const html = renderPageHtml('<html lang="en" dir="ltr"><head><!--seo:start--><!--seo:end--></head></html>', path, '', locale);
      expect(html).toContain(`lang="${locale}" dir="${localeDirection(locale)}"`);
      expect(html).not.toContain('hreflang');
      expect(pageSeo(path, '?q=private-term', locale).canonical).toBe(siteOrigin + path);
      expect(seoHead(path, '?q=private-term', locale)).not.toContain('private-term');
    }
  });

  it('negotiates supported request languages by quality and defaults to English', () => {
    for (const [header, expected] of [[null, 'en'], ['', 'en'], ['xx-ZZ, en-GB;q=0.8', 'en'], ['en;q=0.2, zh-CN;q=0.9', 'zh-Hans'], ['zh-TW,zh;q=0.9', 'zh-Hant'], ['de;q=0,fr;q=0.7', 'fr'], ['*;q=1,ja;q=0.5', 'en'], ['ar;q=2,ja;q=0.9', 'ja'], ['en;q=0,ko;q=0.5', 'ko'], ['zh_CN', 'en'], ['zh-CN-u-co-emoji', 'zh-Hans'], ['zh-Hant-CN', 'zh-Hant'], ['zh-Hans-MO', 'zh-Hans'], ['zh-MO', 'zh-Hant']] as const) expect(requestLocale(header)).toBe(expected);
    for (const locale of localeSchema.options) expect(requestLocale(locale)).toBe(locale);
    expect(requestLocale('en;q=0,*;q=1,fr;q=0.7')).toBe('fr');
    expect(requestLocale('*;q=1,EN;q=0.2,ja;q=0.5')).toBe('ja');
    expect(requestLocale('en;q=0, en-AU, *;q=0.4')).toBe('en');
  });

  it.each(localeSchema.options)('describes private features in %s without indexing or disclosing session data', locale => {
    const pages = {
      '/today': 'today', '/start': 'start', '/progress': 'progress', '/learn/synthetic-session': 'learn',
      '/library/saved': 'saved', '/library/history': 'history',
      '/settings': 'settings', '/settings/assistant': 'api', '/settings/growth': 'growth',
    } as const;
    const descriptions = Object.values(seoCopy[locale].descriptions);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const [path, key] of Object.entries(pages)) {
      const seo = pageSeo(path, '?q=synthetic-term', locale);
      expect(seo).toMatchObject({ description: seoCopy[locale].descriptions[key], robots: 'noindex, follow', canonical: undefined });
      expect(seo.description.trim()).not.toBe('');
      expect(prerenderPath(path, locale)).toBeUndefined();
      expect(seoHead(path, '?q=synthetic-term', locale)).not.toContain('synthetic-');
    }
  });

  it('indexes exactly the public sitemap entries with distinct share titles and descriptions', () => {
    const sitemap = readFileSync('public/sitemap.xml', 'utf8');
    expect(sitemap).toBe(appSitemap());
    expect([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])).toEqual(Object.keys(publicPages).map(path => siteOrigin + path));
    const count = Object.keys(publicPages).length;
    expect(new Set(Object.values(publicPages).map(page => page.key)).size).toBe(count);
    for (const locale of localeSchema.options) expect(new Set(Object.keys(publicPages).map(path => pageSeo(path, '', locale).description)).size).toBe(count);
    for (const path of Object.keys(publicPages)) expect(pageSeo(path).robots).toBe('index, follow');
    expect(pageSeo('/').canonical).toBe(siteOrigin + '/introduction');
    expect(pageSeo('/').title).toBe(pageSeo('/introduction').title);
    expect(pageSeo('/').title).toMatch(/Lingfern.*English/);
    expect(pageSeo('/today').title).toBe('Lingfern');
  });

  it('omits private identifiers and query text from every metadata field', () => {
    for (const path of ['/today', '/start', '/progress', '/settings', '/library/saved', '/library/history', '/learn/synthetic-private-id', '/missing']) {
      expect(pageSeo(path, '?token=synthetic-secret')).toMatchObject({ robots: 'noindex, follow', canonical: undefined });
      expect(seoHead(path, '?token=synthetic-secret')).not.toMatch(/synthetic|rel="canonical"|og:url/);
    }
    const head = seoHead('/library/dictionary', '?q=synthetic-secret-query');
    expect(head).toContain('noindex, follow');
    expect(head).not.toContain('synthetic-secret-query');
    expect(pageSeo('/library/dictionary', '?utm_source=example').robots).toBe('index, follow');
    expect(pageSeo('/library/dictionary', '?q=example').canonical).toBe(siteOrigin + '/library/dictionary');
    expect(pageSeo('/writing', '?document=synthetic-private-id')).toMatchObject({ robots: 'noindex, follow', canonical: siteOrigin + '/writing' });
    expect(seoHead('/writing', '?document=synthetic-private-id')).not.toContain('synthetic-private-id');
  });

  it('limits public templates to indexable requests, even with encoded or mixed parameters', () => {
    for (const path of Object.keys(publicPages)) {
      const tracking = '?utm_source=synthetic&ref=example';
      const file = prerenderPath(path, 'fr', tracking);
      expect(file).toBe(path === '/writing' ? undefined : prerenderPath(path, 'fr'));
      expect(pageSeo(path, tracking).robots).toBe(file ? 'index, follow' : 'noindex, follow');
      for (const search of ['?q=', '?ref=example&%71=term', '?q=one&q=two', '?utm_source=example&token=one', '?utm_secret=example', '?%5BS%20NP%5D']) {
        expect(prerenderPath(path, 'en', search)).toBeUndefined();
        expect(pageSeo(path, search).robots).toBe('noindex, follow');
      }
    }
  });

  it('localizes the cached entry and clears it on every other navigation', () => {
    const shell = readFileSync('index.html', 'utf8');
    const home = renderPageHtml(shell, '/');
    for (const locale of localeSchema.options) {
      const localized = renderPageHtml(home, '/', '?ref=synthetic-private', locale);
      expect(localized).toBe(renderPageHtml(shell, '/', '', locale));
      expect(localized.match(/data-site-entry/g)).toHaveLength(1);
      expect(localized).not.toContain('href="/docs');
      expect(localized).not.toContain('synthetic-private');
      for (const path of ['/today', '/writing', '/library/dictionary', '/introduction']) {
        expect(renderPageHtml(localized, path)).toBe(renderPageHtml(shell, path));
        expect(renderPageHtml(localized, path)).not.toContain('data-site-entry');
      }
    }
  });

  it('preloads the navigation mask only on pages that use it', () => {
    const source = readFileSync('index.html', 'utf8');
    const initial = renderPageHtml(source, '/today');
    for (const path of ['/', '/introduction', '/writing', '/today', '/library/trees', '/learn/sample', '/settings/about']) {
      const page = renderPageHtml(initial, path, '?test=1', 'ar');
      const expected = ['/', '/introduction', '/writing'].includes(path) ? 0 : 1;
      expect(page.match(/<link rel="preload" href="\/icon\.svg"/g) ?? [], path).toHaveLength(expected);
      expect(page).toContain('<link rel="icon" href="/icon.svg"');
      expect(renderPageHtml(page, '/today')).toBe(initial);
    }
  });

  it('changes only one metadata block and rejects missing or duplicate templates', () => {
    const source = '<head><!--seo:start-->old<!--seo:end--></head><body>unchanged</body>';
    expect(renderPageHtml(source, '/settings/about')).toBe(`<head><!--seo:start-->${seoHead('/settings/about')}<link rel="preload" href="/icon.svg" as="image" type="image/svg+xml" fetchpriority="high" crossorigin="anonymous" /><!--seo:end--></head><body>unchanged</body>`);
    expect(() => renderPageHtml('unmarked HTML', '/today')).toThrow('SEO_TEMPLATE');
    expect(() => renderPageHtml(source + source, '/today')).toThrow('SEO_TEMPLATE');
    expect(renderPageHtml(renderPageHtml(source, '/today'), '/library/ipa')).toBe(renderPageHtml(source, '/library/ipa'));
  });

  it('reuses the existing installation icon and supplies truthful website structured data', () => {
    const icon = readFileSync('public/icon-512.png');
    expect([icon.readUInt32BE(16), icon.readUInt32BE(20)]).toEqual([512, 512]);
    expect(seoHead('/')).toContain(`${siteOrigin}/icon-512.png`);
    const match = seoHead('/').match(/type="application\/ld\+json">([^<]+)<\/script>/)!;
    expect(JSON.parse(match[1])).toMatchObject({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Lingfern', url: siteOrigin + '/' });
    expect(seoHead('/library/ipa')).toContain('/docs-media/en/ipa.webp');
    expect(seoHead('/library/ipa', '?q=private')).not.toContain('application/ld+json');
    expect(seoHead('/')).not.toMatch(/aggregateRating|reviewCount|hreflang/);
  });
});
