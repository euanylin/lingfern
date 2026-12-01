/// <reference lib="webworker" />
import { canonicalPagePath, pageRoute } from './shared/pageRoutes';
import { PrecacheController, PrecacheRoute, type PrecacheEntry } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { createPartialResponse } from 'workbox-range-requests';
import { catalogueCacheName, cataloguePath, publicResourcePathSchema, resourceCatalogueSchema } from './shared/resourceCatalogue';
import { pageSeo, renderPageHtml } from './shared/seo';
import { requestLocale } from './shared/locale';
import { isBuildAsset, nextAssetHistory, type AssetHistory } from './workerAssetHistory';

const sw = self as unknown as ServiceWorkerGlobalScope & { lingfernPrecache: PrecacheEntry[] };
const precache = new PrecacheController();
const matchPrecache = (url: string) => precache.matchPrecache(url);
const serveCached = (request: Request, response: Response) => request.headers.has('Range') ? createPartialResponse(request, response) : response;
let resourcePaths: Promise<Map<string, { id: string; version: string; bytes: number; sha256: string }>> | undefined;
const paths = () => resourcePaths ??= (async () => {
  const cached = await (await caches.open(catalogueCacheName)).match(cataloguePath);
  if (!cached) return new Map();
  const catalogue = resourceCatalogueSchema.parse(await cached.json());
  return new Map(catalogue.offline.groups.flatMap(group => group.files.map(file => [file.path, { id: group.id, version: group.version, bytes: file.bytes, sha256: file.sha256 }] as const)));
})().catch(() => new Map());
const communityMedia = /^\/(?:audio\/community-([a-f0-9]{64})\/[a-z0-9-]+\.mp3|images\/community-([a-f0-9]{64})\/[a-z0-9-]+\.png)$/;

registerRoute(({ request, url }) => request.method === 'GET' && url.origin === sw.location.origin && communityMedia.test(url.pathname) && !url.search && !request.headers.has('Authorization'), async ({ request, url }) => {
  const match = communityMedia.exec(url.pathname)!;
  const hash = match[1] ?? match[2];
  const cache = await caches.open(`lingfern-community-${hash}`);
  if (!await cache.match(`/audio/community-${hash}/ready`)) return new Response('Not found', { status: 404 });
  const response = await cache.match(url.pathname);
  return response ? serveCached(request, response) : new Response('Not found', { status: 404 });
});

registerRoute(({ request, url }) => request.method === 'GET' && url.origin === sw.location.origin && url.pathname !== cataloguePath && publicResourcePathSchema.safeParse(url.pathname).success && !url.search && !request.headers.has('Authorization'), async ({ request, url }) => {
  const group = (await paths()).get(url.pathname);
  if (group) {
    const cache = await caches.open(`lingfern-public-${group.id}-${group.version}`);
    if (await cache.match(`/offline-complete-${group.id}-${group.version}`)) {
      const response = await cache.match(url.pathname);
      if (response) return serveCached(request, response);
    }
  }
  // Reuse unchanged IPA files after an online catalogue update.
  if (group?.id === 'ipa') for (const name of (await caches.keys()).filter(name => /^lingfern-public-ipa-[a-f0-9]{16}$/.test(name) && name !== `lingfern-public-ipa-${group.version}`).reverse()) {
    try {
      const previous = await caches.open(name), version = name.slice('lingfern-public-ipa-'.length);
      if (!await previous.match(`/offline-complete-ipa-${version}`)) continue;
      const response = await previous.match(url.pathname);
      if (!response?.ok || response.headers.get('Content-Length') !== String(group.bytes)) continue;
      const bytes = await response.clone().arrayBuffer();
      if (bytes.byteLength !== group.bytes) continue;
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
      if (hash === group.sha256) return serveCached(request, response);
    } catch { continue; }
  }
  const firstTask = await matchPrecache(url.pathname);
  return firstTask ? serveCached(request, firstTask) : fetch(request);
});

precache.addToCacheList(sw.lingfernPrecache);
sw.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(precache.strategy.cacheName);
    const cached = new Set((await cache.keys()).map(request => request.url));
    const missing = [...precache.getURLsToCacheKeys()].filter(([, key]) => !cached.has(key));
    const queue = missing.values(), downloads = new AbortController();
    // Each slot takes the next revision as soon as its previous cache write finishes.
    const download = async () => {
      for (const [url, cacheKey] of queue) {
        downloads.signal.throwIfAborted();
        const request = new Request(url, {
          cache: url === cacheKey ? 'default' : 'reload', credentials: 'same-origin',
          integrity: precache.getIntegrityForCacheKey(cacheKey), signal: downloads.signal,
        });
        await Promise.all(precache.strategy.handleAll({ event, request, params: { cacheKey } }));
      }
    };
    try { await Promise.all(Array.from({ length: Math.min(6, missing.length) }, download)); }
    catch (error) { downloads.abort(); throw error; }
  })());
});
const historyCache = 'lingfern-build-asset-history-v1', historyKey = '/build-asset-history';
let history: Promise<AssetHistory | undefined> | undefined;
const loadHistory = () => history ??= (async () => {
  const stored = await (await caches.open(historyCache)).match(historyKey);
  return stored?.json() as Promise<AssetHistory> | undefined;
})();

sw.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(precache.strategy.cacheName);
    const [cached, previous, windows] = await Promise.all([
      cache.keys(), loadHistory(), sw.clients.matchAll({ type: 'window', includeUncontrolled: true }),
    ]);
    const expected = new Set(precache.getURLsToCacheKeys().values());
    const paths = (urls: Iterable<string>) => Array.from(urls, url => url.slice(sw.location.origin.length))
      .filter(isBuildAsset);
    const next = nextAssetHistory(previous, paths(expected), paths(cached.map(key => key.url)), windows.map(client => client.id));
    await (await caches.open(historyCache)).put(historyKey, new Response(JSON.stringify(next)));
    history = Promise.resolve(next);
    for (const { paths } of next.documents) for (const path of paths) expected.add(sw.location.origin + path);
    for (const key of cached) if (!expected.has(key.url)) await cache.delete(key);
    await sw.clients.claim();
  })());
});
registerRoute(new PrecacheRoute(precache));
registerRoute(({ request, url }) => url.origin === sw.location.origin && !url.search &&
  !request.headers.has('Authorization') && isBuildAsset(url.pathname), async ({ event, request, url }) => {
  const state = await loadHistory();
  if (state?.documents.some(group => group.clients.includes((event as FetchEvent).clientId) && group.paths.includes(url.pathname))) {
    const cached = await (await caches.open(precache.strategy.cacheName)).match(url.href);
    if (cached) return cached;
  }
  return fetch(request);
});
registerRoute(({ request, url }) => request.mode === 'navigate' && url.origin === sw.location.origin && (pageRoute(url.pathname) || canonicalPagePath(url.pathname) || url.pathname === '/'), async ({ request, url }) => {
  const canonical = canonicalPagePath(url.pathname);
  if (canonical) return Response.redirect(new URL(canonical + url.search, url).href, 301);
  const shell = await matchPrecache('/index.html');
  if (!shell) return fetch(request);
  const locale = requestLocale(request.headers.get('Accept-Language'));
  const seo = pageSeo(url.pathname, url.search, locale), headers = new Headers(shell.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('X-Robots-Tag', seo.robots);
  headers.set('Content-Language', locale);
  headers.append('Vary', 'Accept-Language');
  headers.set('Cache-Control', seo.robots.startsWith('noindex') ? 'private, no-store' : 'no-cache');
  return new Response(renderPageHtml(await shell.text(), url.pathname, url.search, locale), { status: shell.status, headers });
});
sw.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(sw.skipWaiting());
  if (event.data?.type === 'RESOURCES_CATALOGUE_UPDATED') resourcePaths = undefined;
});
