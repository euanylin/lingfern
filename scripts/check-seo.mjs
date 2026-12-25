// Verify the raw responses of a built local preview. Parse inert HTML and XML
// with the browser so client-side navigation cannot fix broken initial metadata.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { article, catalogue, digest, labels, sourceLink } from './docs/content.ts';
import { appSitemap, docsIndexUpdated, docsSitemap } from './sitemaps.ts';
import { docsPath } from '../src/shared/docs.ts';
import { validateManifest } from '../src/shared/docCache.ts';
import { languages } from '../src/shared/languages.ts';
import { pageSeo, publicPages, shareLocale, siteOrigin } from '../src/shared/seo.ts';

const origin = 'http://127.0.0.1:8787';
const items = catalogue();
const privatePaths = ['/today', '/start', '/progress', '/learn/:id', '/library/saved', '/library/history', '/settings', '/settings/assistant', '/settings/growth'];
const mappings = new Map(), files = new Map(), entries = [], targets = new Set(), fragments = new Set();
const ids = new Map(), references = items.filter(item => item.source?.startsWith('public/'));
const verify = (value, path, field) => assert(value, path + ' — ' + field);

async function get(path, locale, robots, type = 'text/html') {
  const url = new URL(path, origin);
  assert.equal(url.origin, origin);
  const headers = { Accept: type, 'Accept-Language': locale ?? 'en' };
  const pair = await Promise.all(['GET', 'HEAD'].map(async method => {
    const response = await fetch(url, { method, headers, redirect: 'manual' });
    const key = method + ' ' + path;
    assert.equal(response.status, 200, key);
    verify(response.headers.get('content-type')?.startsWith(type), key, 'content-type');
    if (robots) assert.equal(response.headers.get('x-robots-tag'), robots, key);
    if ((robots?.startsWith('noindex') && type === 'text/html') || url.search) {
      verify(response.headers.get('cache-control')?.includes('no-store'), key, 'no-store');
    }
    if (locale) assert.equal(response.headers.get('content-language'), locale, key);
    const body = await response.text();
    if (method === 'HEAD') assert.equal(body.length, 0, key);
    return body;
  }));
  return pair[0];
}

const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  await page.route('**/*', route => route.abort());
  const robots = await get('/robots.txt', null, null, 'text/plain');
  for (const [map, expected] of [['/sitemap.xml', appSitemap()], ['/docs-sitemap.xml', docsSitemap(items)]]) {
    verify(robots.split(/\r?\n/).includes('Sitemap: ' + siteOrigin + map), map, 'robots.txt');
    const xml = await get(map, null, null, 'application/xml');
    assert.equal(xml, expected, map + ' is out of date');
    const rows = await page.evaluate(source => {
      const root = new DOMParser().parseFromString(source, 'application/xml').documentElement;
      if (root.localName !== 'urlset' || root.namespaceURI !== 'http://www.sitemaps.org/schemas/sitemap/0.9') throw Error('Invalid sitemap');
      return [...root.children].map(item => ['loc', 'lastmod'].map(tag => item.querySelector(tag)?.textContent));
    }, xml);
    for (const [url, date] of rows) {
      verify(url && date && !mappings.has(url), map, url);
      mappings.set(url, { map, date });
    }
  }

  for (const item of references) {
    const path = sourceLink(item.source);
    const original = await get(path, null, 'noindex, follow', 'text/plain');
    assert.equal(digest(original), item.digest, path);
  }
  for (const locale of languages) {
    const t = labels(locale);
    const docs = items.map(item => article(item, locale, t));
    const home = docsPath(locale);
    const asset = async (name, type) => get(docsPath(locale, name), locale, 'noindex, follow', type);
    const search = await asset('search.json', 'application/json');
    const feed = await asset('feed.xml', 'application/rss+xml');
    const manifest = validateManifest(JSON.parse(await asset('offline.json', 'application/json')), locale);
    const manifestPaths = new Set(manifest.map(entry => entry.url));
    for (const slug of ['', 'search.json', 'feed.xml', ...items.map(item => item.slug)]) {
      const path = docsPath(locale, slug);
      verify(manifestPaths.has(path), path, 'missing from offline manifest');
    }
    const shapes = docs.map(({ slug, title, description }) => ({ slug, title, description }));
    assert.deepEqual(JSON.parse(search).map(({ slug, title, description }) => ({ slug, title, description })), shapes);
    const rss = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return [...doc.querySelectorAll('rss > channel > item')].map(item => ['link', 'title', 'description', 'pubDate'].map(tag => item.querySelector(tag)?.textContent));
    }, feed);
    assert.equal(rss.length, docs.length, home);
    for (const doc of docs) {
      const row = rss.find(([link]) => link === siteOrigin + docsPath(locale, doc.slug));
      assert.deepEqual(row?.slice(1, 3), [doc.title, doc.description], doc.path);
      assert.equal(Date.parse(row[3]), Date.parse(doc.updated + 'T00:00:00+08:00'), doc.path);
    }

    const indexDate = [docsIndexUpdated, ...docs.map(doc => doc.updated)].sort().at(-1);
    const editions = [
      { route: home, type: 'docs-home', part: '', updated: indexDate, title: t.indexTitle, description: t.intro, heading: t.heading },
      ...docs.map(doc => ({ route: docsPath(locale, doc.slug), type: doc.kind, part: doc.slug, title: doc.title, heading: doc.title, description: doc.description, app: doc.app, updated: doc.updated })),
    ];
    const batch = [
      ...editions,
      ...editions.map(row => ({ ...row, route: docsPath(undefined, row.part), neutral: true })),
      ...[...Object.keys(publicPages), ...privatePaths].map(route => ({ route, type: publicPages[route] ? 'public' : 'private', updated: publicPages[route]?.updated, ...pageSeo(route, '', locale) })),
    ];
    const titles = new Set(), summaries = new Set();
    for (let i = 0; i < batch.length; i += 6) {
      const slice = batch.slice(i, i + 6);
      const sources = await Promise.all(slice.map(async row => {
        const html = await get(row.route.replace(':id', 'synthetic-private-id'), locale, row.robots ?? 'index, follow');
        verify(!html.includes('synthetic-private-id'), row.route, 'session identifier');
        if (row.part !== undefined && !row.neutral) files.set(row.route, Buffer.from(html));
        return html;
      }));
      const parsed = await page.evaluate(html => html.map(source => {
        const d = new DOMParser().parseFromString(source, 'text/html');
        const unique = selector => {
          const matches = d.querySelectorAll(selector);
          if (matches.length > 1) throw Error(d.title + ' duplicate ' + selector);
          return matches[0];
        };
        const meta = property => unique('meta[' + (property.startsWith('og:') ? 'property' : 'name') + '="' + property + '"]')?.content;
        const heading = unique('h1')?.textContent?.trim();
        const title = unique('title')?.textContent, description = meta('description');
        const canonical = unique('link[rel=canonical]')?.getAttribute('href');
        const image = meta('og:image');
        const shareTitle = meta('og:title');
        if (!title || !description || !shareTitle || shareTitle !== meta('twitter:title') ||
          description !== meta('og:description') || description !== meta('twitter:description') ||
          canonical !== meta('og:url') || image !== meta('twitter:image')) throw Error('Share metadata mismatch: ' + title);
        return {
          title, shareTitle, description, canonical, image, heading, shareLocale: meta('og:locale'), robots: meta('robots'), lang: d.documentElement.lang, dir: d.documentElement.dir,
          ld: [...d.querySelectorAll('script[type="application/ld+json"]')].map(node => JSON.parse(node.textContent)),
          intro: unique('main .docs-intro')?.textContent, cover: d.querySelector('.prose .screenshot img')?.getAttribute('src'),
          links: [...d.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
          ids: [...d.querySelectorAll('[id]')].map(el => el.id),
          alternates: [...d.querySelectorAll('link[hreflang]')].map(link => [link.hreflang, link.getAttribute('href')]),
          tool: unique('.try-link')?.getAttribute('href'),
        };
      }), sources);
      for (const [j, actual] of parsed.entries()) {
        const { route, part, type, title, description, heading, app, updated, neutral } = slice[j];
        const key = locale + ' ' + route;
        const isDoc = part !== undefined, index = type !== 'private';
        const canonical = index ? siteOrigin + route : undefined;
        const mapping = mappings.get(canonical);
        assert.equal(!!mapping, index && !neutral, key);
        assert.equal(actual.lang, locale, key);
        assert.equal(actual.shareLocale, shareLocale(locale), key);
        assert.equal(actual.dir, locale === 'ar' ? 'rtl' : 'ltr', key);
        assert.equal(actual.canonical, canonical, key);
        assert.equal(actual.robots, index ? 'index, follow' : 'noindex, follow', key);
        assert.equal(actual.title, isDoc ? heading : 'Lingfern', key);
        assert.equal(actual.shareTitle, isDoc && !title.includes('Lingfern') ? title + ' · Lingfern' : title, key);
        assert.equal(actual.description, description, key);
        if (isDoc) {
          assert.equal(actual.intro, part ? description : undefined, key);
          const alt = [...languages, 'x-default'].map(lang => [lang, siteOrigin + docsPath(lang === 'x-default' ? undefined : lang, part)]);
          assert.deepEqual(actual.alternates.sort(), alt.sort(), key);
          assert.equal(actual.ld[0].url, canonical, key);
          assert.equal(actual.ld[1].itemListElement.at(-1).item, canonical, key);
          if (part) assert.equal(actual.ld[0].mainEntityOfPage, canonical, key);
          else for (const section of actual.ld[0].hasPart) assert(section.url.startsWith(canonical + '#topic-'), key);
          // x-default serves the same translation, outside the fixed-edition sitemap and offline pack.
          if (neutral) continue;
        }
        assert(!summaries.has(description), key);
        summaries.add(description);
        if (index) {
          const pageTitle = isDoc ? actual.title : actual.shareTitle;
          verify(actual.heading && !titles.has(pageTitle), key, 'heading or duplicate title');
          titles.add(pageTitle);
          assert.equal(mapping.map, isDoc ? '/docs-sitemap.xml' : '/sitemap.xml', key);
          assert.equal(mapping.date, updated, key);
          assert.equal(actual.ld[0]?.description, description, key);
          assert.equal(actual.ld[0]?.url, route === '/introduction' ? siteOrigin + '/' : canonical, key);
          for (const href of actual.links) {
            const link = new URL(href, canonical);
            if (link.origin !== siteOrigin) continue;
            targets.add(link.pathname);
            if (link.hash && link.pathname.startsWith('/docs/')) fragments.add(link.href);
          }
        } else assert.equal(actual.ld.length, 0, key);
        if (isDoc) {
          ids.set(route, new Set(actual.ids));
          assert.equal(ids.get(route).size, actual.ids.length, key);
          assert.equal(actual.heading, heading, key);
          assert.equal(actual.tool, app, key);
          assert.equal(actual.ld[0].inLanguage, locale, key);
          assert.equal(actual.ld[0].name, actual.shareTitle, key);
          assert.equal(actual.ld[0]['@type'], part ? 'Article' : 'CollectionPage', key);
          assert.equal(actual.ld[1]['@type'], 'BreadcrumbList', key);
          if (part) {
            assert.equal(actual.ld[0].dateModified, updated, key);
            assert.equal(actual.ld[0].headline, heading, key);
          } else for (const item of docs) verify(actual.links.includes(docsPath(locale, item.slug)), key, item.slug);
          assert.equal(actual.image, actual.cover ? siteOrigin + actual.cover : undefined, key);
          assert.equal(actual.ld[0].image, actual.image, key);
        } else {
          assert.equal(actual.alternates.length, 0, key);
          assert.equal(actual.image, slice[j].image ?? siteOrigin + '/icon-512.png', key);
          if (slice[j].image) verify(manifestPaths.has(new URL(actual.image).pathname), key, 'missing local screenshot');
        }
        entries.push({ locale, route, type, title: actual.title, description, canonical, robots: actual.robots,
          sitemap: mapping?.map, lastmod: mapping?.date, image: actual.image, links: [...new Set(actual.links.filter(url => url.startsWith('/')))] });
      }
    }
    for (const path of ['/docs', '/docs/syntax', docsPath(locale, 'syntax'), '/library/dictionary', '/writing']) {
      for (const [search, tracked] of [
        ['?utm_source=synthetic-input&ref=demo', true], ['?q=synthetic-input', false],
        ['?utm_source=demo&%71=synthetic-input', false], ['?unknown=synthetic-input', false],
      ]) {
        const robots = tracked && path !== '/writing' ? 'index, follow' : 'noindex, follow';
        const html = await get(path + search, locale, robots);
        verify(html.includes('name="robots" content="' + robots + '"'), path + search, 'robots meta');
        verify(html.includes('rel="canonical" href="' + siteOrigin + path + '"'), path + search, 'canonical');
        verify(!html.includes('synthetic-input'), path + search, 'query in HTML');
      }
    }
    files.set(docsPath(locale, 'feed.xml'), Buffer.from(feed));
    files.set(docsPath(locale, 'search.json'), Buffer.from(search));
    for (const file of manifest) {
      if (!files.has(file.url)) {
        const response = await fetch(new URL(file.url, origin), { redirect: 'manual' });
        assert.equal(response.status, 200, file.url);
        files.set(file.url, Buffer.from(await response.arrayBuffer()));
      }
      assert.equal(files.get(file.url).length, file.bytes, file.url);
      assert.equal(createHash('sha256').update(files.get(file.url)).digest('hex'), file.sha256, file.url);
    }
    console.log(locale, batch.length, 'pages, RSS, search and', manifest.length, 'offline files verified');
  }
} finally {
  await browser.close();
}
assert.equal(mappings.size, new Set(entries.map(row => row.canonical).filter(Boolean)).size);
for (const href of fragments) {
  const { pathname, hash } = new URL(href);
  verify(ids.get(pathname)?.has(decodeURIComponent(hash.slice(1))), pathname, hash);
}
for (const path of targets) {
  if (mappings.has(siteOrigin + path) || files.has(path)) continue;
  const response = await fetch(origin + path, { method: 'HEAD', redirect: 'manual' });
  assert.equal(response.status, 200, path);
  if (path.endsWith('/README.md')) assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/, path);
}
const summary = { urls: mappings.size, pages: entries.length, files: files.size, originals: references.length, internalTargets: targets.size, fragments: fragments.size };
if (process.env.LINGFERN_SEO_REPORT) await writeFile(process.env.LINGFERN_SEO_REPORT, JSON.stringify({ summary, entries }, null, 2) + '\n');
console.log('PASS', summary);
