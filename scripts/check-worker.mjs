import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pageSeo, prerenderPath, publicPages, renderPageHtml, siteOrigin } from '../src/shared/seo.ts';
import { docsPath, docsRoute } from '../src/shared/docs.ts';
import { languages } from '../src/shared/languages.ts';

const origin = 'http://127.0.0.1:8787';

async function isolatedWorker() {
  if (process.argv.length === 2) return null;
  assert(process.argv.length === 3 && process.argv[2] === '--isolated', 'Usage: check-worker.mjs [--isolated]');
  const { createTestHarness } = await import('wrangler');
  // Wrangler also loads .dev.vars.local and .env files for tests. Keep the
  // unconfigured route checks independent of a developer's preview credentials.
  const server = createTestHarness({ workers: [{
    configPath: 'wrangler.jsonc',
    env: 'local',
    vars: { LOCAL_AUTH: 'true', GITHUB_CLIENT_ID: '', GITHUB_APP_SLUG: '', SYNC_ENABLED: 'false', WRITING_MCP_ENDPOINTS: '' },
    secrets: { GITHUB_CLIENT_SECRET: '', GITHUB_WEBHOOK_SECRET: '', TOKEN_ENCRYPTION_KEY: '', SHARE_ENCRYPTION_KEY: '' },
  }] });
  return {
    listen: () => server.listen(),
    fetch: (url, init) => server.fetch(url, init),
    [Symbol.asyncDispose]: () => server.close(),
  };
}

// Both paths exercise the same absolute URLs. The isolated runtime never borrows port 8787.
await using worker = await isolatedWorker();
await worker?.listen();
const fetch = worker?.fetch ?? globalThis.fetch;
const home = await fetch(origin);
assert.equal(home.status, 200);
assert.match(home.headers.get('content-type'), /text\/html/);
assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
const html = await home.text();
assert.equal(html, await readFile('dist/index.html', 'utf8'));
assert.match(html, /<main data-site-entry>/);
assert.equal(home.headers.get('x-robots-tag'), 'index, follow');
for (const pathname of [...Object.keys(publicPages), '/start', '/today', '/progress', '/library/saved', '/library/history', '/settings', '/settings/assistant', '/settings/growth', '/learn/test-id']) {
  const response = await fetch(origin + pathname, { headers: { Accept: 'text/html' } });
  assert.equal(response.status, 200, pathname);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(response.headers.get('x-lingfern-version'), /^[a-f0-9-]{36}$/);
  const file = prerenderPath(pathname);
  const template = file ? await readFile('dist' + file, 'utf8') : html;
  const body = await response.text();
  assert.equal(body, renderPageHtml(template, pathname));
  assert(!body.includes('data-site-entry'), pathname);
  assert.equal(response.headers.get('x-robots-tag'), pageSeo(pathname).robots);
  if (file) {
    assert.equal(response.headers.get('x-robots-tag'), 'index, follow', pathname);
    assert(body.includes('name="robots" content="index, follow"'), pathname);
    assert(body.includes(`rel="canonical" href="${siteOrigin}${pathname}"`), pathname);
    assert(body.includes('data-public-page=') && body.includes('<h1'), pathname);
    const tracked = await fetch(origin + pathname + '?utm_source=synthetic');
    const privateQuery = pathname === '/writing';
    assert.equal(tracked.status, 200);
    assert.equal(tracked.headers.get('cache-control'), 'private, no-store');
    assert.equal(tracked.headers.get('x-robots-tag'), privateQuery ? 'noindex, follow' : 'index, follow');
    assert.equal(await tracked.text(), privateQuery ? renderPageHtml(html, pathname, '?utm_source=synthetic') : body);
  }
}
for (const removed of ['/settings/api', '/settings/api/']) {
  const response = await fetch(origin + removed, { headers: { Accept: 'text/html' }, redirect: 'manual' });
  assert.equal(response.status,404,removed);
  assert.equal(response.headers.get('location'),null);
}
for (const path of ['/introduction', '/today', '/library', '/settings', '/settings/about', '/settings/assistant', '/settings/growth', '/learn/test-id']) {
  const response = await fetch(origin + path + '/?q=one%20two&x=1', { redirect: 'manual' });
  assert.equal(response.status, 301, path);
  assert.equal(response.headers.get('Location'), origin + path + '?q=one%20two&x=1');
}
const missingPage = await fetch(origin + '/unknown-page', { headers: { Accept: 'text/html' } });
assert.equal(missingPage.status, 404);
assert.match(await missingPage.text(), /Back to Today/);
const appearance = await fetch(origin + '/appearance.js');
assert.equal(appearance.status, 200);
assert.deepEqual(Buffer.from(await appearance.arrayBuffer()), await readFile('dist/appearance.js'), 'Preview is serving a different appearance script');
const sitemapXml = await readFile('public/sitemap.xml', 'utf8');
const sitemap = await fetch(origin + '/sitemap.xml', { headers: { Accept: 'text/html' } });
assert.equal(sitemap.status, 200);
assert.match(sitemap.headers.get('content-type'), /^application\/xml/);
assert.equal(await sitemap.text(), sitemapXml);
assert.deepEqual([...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]), Object.keys(publicPages).map(path => siteOrigin + path));
for (const [requestOrigin, code] of [[origin, 400], ['https://untrusted.example', 403]]) {
  const response = await fetch(origin + '/api/ai/grade', { method: 'POST', headers: { Origin: requestOrigin, 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(response.status, code);
  assert.match(response.headers.get('cache-control'), /no-store/);
}
for (const method of ['GET', 'HEAD']) assert.equal((await fetch(origin + '/sitemap', { method })).status, 404);
const robots = await fetch(origin + '/robots.txt');
assert.equal(robots.status, 200);
assert.match(robots.headers.get('content-type'), /^text\/plain/);
assert.equal(await robots.text(), await readFile('public/robots.txt', 'utf8'));
const docMap = await fetch(origin + '/docs-sitemap.xml');
assert.equal(docMap.status, 200);
assert.match(docMap.headers.get('content-type'), /^application\/xml/);
const docXml = await docMap.text();
assert.equal(docXml, await readFile('dist/docs-sitemap.xml', 'utf8'));
const docSlugs = ['', ...JSON.parse(await readFile('docs/site/catalogue.json', 'utf8')).map(row => row.slug)];
assert.deepEqual([...docXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).sort(),
  languages.flatMap(locale => docSlugs.map(slug => siteOrigin + docsPath(locale, slug))).sort());
for (const locale of languages) {
  for (const path of ['/docs', '/docs/first-steps', docsPath(locale), docsPath(locale, 'first-steps')]) {
    const route = docsRoute(path, locale);
    const response = await fetch(origin + path, { headers: { 'Accept-Language': route.fixed ? 'es' : locale, Accept: 'text/html' } });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-language'), locale);
    assert.match(response.headers.get('content-type'), /^text\/html/);
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(response.headers.get('x-robots-tag'), 'index, follow');
    if (!route.fixed) assert.match(response.headers.get('vary'), /accept-language/i);
    const body = await response.text();
    const original = await readFile('dist' + route.file, 'utf8');
    if (route.fixed) assert.equal(body, original);
    else assert.equal(body.slice(body.indexOf('<body')), original.slice(original.indexOf('<body')));
    assert(body.includes(`rel="canonical" href="${siteOrigin}${path}"`));
    assert(body.includes(`hreflang="x-default" href="${siteOrigin}${docsPath(undefined, route.page)}"`));
    assert(body.includes(`<html lang="${locale}"`) && body.includes('<h1'));
    assert.equal([...body.matchAll(/<link rel="alternate" hreflang="/g)].length, languages.length + 1);
  }
}
for (const path of ['/docs/guide', '/docs/en/feed.xml', '/docs/en/search.json', '/docs/en/offline.json', '/docs/en/guide?q=test']) {
  const response = await fetch(origin + path, { method: 'HEAD', headers: { 'Accept-Language': 'zh-HK' } });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get('content-language'), path === '/docs/guide' ? 'zh-Hant' : 'en');
  assert.equal(response.headers.get('x-robots-tag'), path === '/docs/guide' ? 'index, follow' : 'noindex, follow');
  assert.equal(await response.text(), '');
}
for (const path of ['/docs/en/history', '/docs/zz/guide', '/docs/zh-hans/private', '/docs/en/unknown.md']) {
  assert.equal((await fetch(origin + path, { headers: { Accept: 'text/html' } })).status, 404, path);
}
const serviceWorker = await fetch(origin + '/sw.js');
assert.equal(serviceWorker.status, 200);
assert.deepEqual(Buffer.from(await serviceWorker.arrayBuffer()), await readFile('dist/sw.js'), 'Preview is serving a different Service Worker build');
assert.match(serviceWorker.headers.get('content-type'), /javascript/);
assert.match(serviceWorker.headers.get('cache-control'), /no-store/);
for (const pack of [...JSON.parse(await readFile('content/resource-packs.json', 'utf8')).packs, ...JSON.parse(await readFile('content/retained-resource-packs.json', 'utf8')).packs]) {
  const response = await fetch(origin + pack.path);
  assert.equal(response.status, 200, pack.path);
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'), pack.sha256);
}
const manifest = await fetch(origin + '/manifest.webmanifest');
assert.equal(manifest.status, 200);
const appManifest = await manifest.json();
assert.equal(appManifest.start_url, '/');
assert.equal(appManifest.description, pageSeo('/').description);
assert.deepEqual(appManifest.icons.filter(icon => icon.type === 'image/png').map(icon => icon.sizes), ['192x192', '512x512']);
for (const icon of appManifest.icons) {
  const response = await fetch(origin + icon.src);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^image\//);
}
const modules = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="(\/assets\/[^"]+\.js)"/g)];
assert.ok(modules.length, 'Missing built JavaScript modules');
for (const [, asset] of modules) {
  const response = await fetch(origin + asset);
  assert.equal(response.status, 200, asset);
  assert.match(response.headers.get('cache-control'), /immutable/, asset);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', asset);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile('dist' + asset), asset);
}
for (const pathname of ['/tasks', '/tests', '/settings/ai', '/introduction/missing', '/introductions']) {
  const response = await fetch(origin + pathname, { headers: { Accept: 'text/html' } });
  assert.equal(response.status, 404, pathname);
}
for (const pathname of ['/api', '/api/unknown', '/oauth/missing']) {
  const response = await fetch(origin + pathname);
  assert.equal(response.status, 404, pathname);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await response.json(), { error: 'NOT_AVAILABLE' });
}
for (const pathname of ['/mcp', '/.well-known/oauth-protected-resource/mcp']) {
  const response = await fetch(origin + pathname);
  assert.equal(response.status, 503, pathname);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await response.json(), { error: 'MCP_NOT_CONFIGURED' });
}
for (const pathname of ['/api/session', '/api/auth/start', '/api/auth/callback', '/api/auth/setup', '/api/sync/repositories', '/api/sync/changes']) {
  const response = await fetch(origin + pathname);
  assert.equal(response.status, 503, pathname);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.deepEqual(await response.json(), { error: 'AUTH_NOT_CONFIGURED' });
}
for (const pathname of ['/api/sync/inspect', '/api/sync/bind', '/api/sync/disconnect', '/api/sync/batches']) {
  assert.equal((await fetch(origin + pathname)).status, 405);
  const response = await fetch(origin + pathname, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(response.status, 503);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.deepEqual(await response.json(), { error: 'AUTH_NOT_CONFIGURED' });
}
const wrongMethod = await fetch(origin + '/api/auth/logout');
assert.equal(wrongMethod.status, 405);
assert.equal((await fetch(origin + '/api/auth/disconnect')).status, 405);
const webhook = await fetch(origin + '/api/auth/webhook', { method: 'POST' });
assert.equal(webhook.status, 503);
assert.match(webhook.headers.get('cache-control'), /private, no-store/);
assert.deepEqual(await webhook.json(), { error: 'WEBHOOK_NOT_CONFIGURED' });
for (const path of ['/api/ai/shares', '/api/ai/connections']) {
  const response = await fetch(origin + path);
  assert.equal(response.status, 503, path);
  assert.deepEqual(await response.json(), { error: 'SHARING_NOT_CONFIGURED' });
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
}
const crossOriginAuth = await fetch(origin + '/api/auth/start', { headers: { Origin: 'https://foreign.example' } });
assert.equal(crossOriginAuth.status, 403);
for (const pathname of ['/missing.js', '/content/missing.zip', '/audio/missing.mp3', '/library/missing', '/settings/missing']) {
  const response = await fetch(origin + pathname);
  assert.equal(response.status, 404, pathname);
  assert.notEqual(await response.text(), html);
}
const dictionary = await fetch(origin + '/dictionary/oewn-2025/b.json');
assert.equal(dictionary.status, 200);
assert.match(dictionary.headers.get('cache-control'), /immutable/);
assert.match(dictionary.headers.get('content-type'), /application\/json/);
assert.ok((await dictionary.json()).book.length > 1);
const missingDictionary = await fetch(origin + '/dictionary/oewn-2025/missing.json');
assert.equal(missingDictionary.status, 404);
const ipa = await fetch(origin + '/ipa/entries.json');
assert.equal(ipa.status, 200);
const chart = await ipa.json();
assert.equal(chart.entries.length, 41);
const isolated = await fetch(origin + chart.entries[0].soundAudio);
assert.equal(isolated.status, 200);
assert.match(isolated.headers.get('content-type'), /audio\/mpeg/);
const fullIpa = await fetch(origin + '/ipa/full-sounds.json');
assert.equal(fullIpa.status, 200);
assert.deepEqual(await fullIpa.json(), JSON.parse(await readFile('public/ipa/full-sounds.json', 'utf8')));
const languageRecordings = await fetch(origin + '/ipa/LANGUAGE_SOURCES.json');
assert.equal(languageRecordings.status, 200);
const extraRecordings = JSON.parse(await readFile('public/ipa/LANGUAGE_SOURCES.json', 'utf8'));
assert.deepEqual(await languageRecordings.json(), extraRecordings);
for (const sound of [...JSON.parse(await readFile('content/ipa-phoneme-sources.json', 'utf8')), ...extraRecordings]) {
  const response = await fetch(origin + sound.path);
  assert.equal(response.status, 200, sound.path);
  assert.match(response.headers.get('content-type'), /audio\/mpeg/);
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'), sound.sha256);
}
const grammar = await fetch(origin + '/grammar/entries.json');
assert.equal(grammar.status, 200);
assert.deepEqual(await grammar.json(), JSON.parse(await readFile('public/grammar/entries.json', 'utf8')));
let fullResponses = 0;
for (const audio of JSON.parse(await readFile('content/audio-sources.json', 'utf8'))) {
  const response = await fetch(origin + audio.path);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /audio\/mpeg/);
  const recording = Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(recording).digest('hex'), audio.sha256);
  const partial = await fetch(origin + audio.path, { headers: { Range: 'bytes=0-99' } });
  const bytes = Buffer.from(await partial.arrayBuffer());
  if (partial.status === 206) {
    assert.equal(partial.headers.get('content-range'), `bytes 0-99/${recording.length}`);
    assert.deepEqual(bytes, recording.subarray(0, 100));
  } else {
    // A full response is valid under RFC 9110 §14.2 but cannot confirm range support.
    assert.equal(partial.status, 200);
    assert(bytes.equals(recording), audio.path);
    fullResponses++;
  }
}
if (fullResponses) console.log(`Verified ${fullResponses} complete audio responses (200). These do not establish Range support.`);
for (const fixture of JSON.parse(await readFile('tests/fixtures/audio-sources.json', 'utf8'))) {
  const response = await fetch(origin + fixture.path);
  assert.equal(response.status, 404, `Fictional fixture must not be published: ${fixture.path}`);
}
console.log('PASS: real local Worker + Static Assets, statuses, no fallback, static/Worker headers; fictional recordings are absent. No production deployment.');
