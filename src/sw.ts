/// <reference lib="webworker" />
import { canonicalPagePath, pageRoute } from './shared/pageRoutes';
import { PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { createPartialResponse } from 'workbox-range-requests';
import { catalogueCacheName, cataloguePath, completedOfflineMarker, previousOfflineCaches, publicResourcePathSchema, resourceCatalogueSchema } from './shared/resourceCatalogue';
import { readResourceBytes } from './data/resourceBytes';
import { pageSeo, renderPageHtml } from './shared/seo';
import { requestLocale } from './shared/locale';
import { assetHistorySchema, isBuildAsset, nextAssetHistory, type AssetHistory } from './workerAssetHistory';
import { reusableChunks, type ChunkEntry } from './workerChunkReuse';
import { publicDocRequest, serveDocument } from './docs/service';
import { savedAsset } from './shared/docCache';

const sw = self as unknown as ServiceWorkerGlobalScope & { lingfernPrecache: ChunkEntry[] };
const precache = new PrecacheController();
const matchPrecache = (url: string) => precache.matchPrecache(url);
registerRoute(({ request, url }) => url.origin === sw.location.origin && publicDocRequest(request, url),
  ({ request, url, event }) => serveDocument(request, url, event as FetchEvent));
function serveCached(request: Request, response: Response) {
  if (request.headers.has('Range')) return createPartialResponse(request, response);
  // Previously installed packages may still carry the old download-only Markdown type.
  if (request.mode === 'navigate' && response.headers.get('Content-Type')?.startsWith('text/markdown')) {
    const headers = new Headers(response.headers);
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response(response.body, { status: response.status, headers });
  }
  return response;
}
let resourcePaths: Promise<Map<string, { id: string; version: string; bytes: number; sha256: string }>> | undefined;
const paths = () => resourcePaths ??= (async () => {
  const cached = await (await caches.open(catalogueCacheName)).match(cataloguePath);
  if (!cached) return new Map();
  const catalogue = resourceCatalogueSchema.parse(await cached.json());
  return new Map(catalogue.offline.groups.flatMap(group => group.files.map(file => [file.path, { id: group.id, version: group.version, bytes: file.bytes, sha256: file.sha256 }] as const)));
})().catch(() => new Map());
const communityMedia = /^\/(?:audio\/community-([a-f0-9]{64})\/[a-z0-9-]+\.mp3|images\/community-([a-f0-9]{64})\/[a-z0-9-]+\.png)$/;

async function verifiedResource(response: Response | undefined, file: { bytes: number; sha256: string }) {
  if (response?.status !== 200 || !response.body) return;
  try {
    const bytes = await readResourceBytes(response.body, file.bytes, 'RESOURCE_SIZE');
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== file.sha256) return;
    const headers = new Headers(response.headers);
    headers.delete('Content-Encoding');
    headers.set('Content-Length', String(file.bytes));
    return new Response(bytes.buffer, { headers });
  } catch { return; }
}

registerRoute(({ request, url }) => request.method === 'GET' && url.origin === sw.location.origin && communityMedia.test(url.pathname) && !url.search && !request.headers.has('Authorization'), async ({ request, url }) => {
  const match = communityMedia.exec(url.pathname)!;
  const hash = match[1] ?? match[2];
  const options = { cacheName: `lingfern-community-${hash}` };
  if (!await caches.match(`/audio/community-${hash}/ready`, options)) return new Response('Not found', { status: 404 });
  const response = await caches.match(url.pathname, options);
  return response ? serveCached(request, response) : new Response('Not found', { status: 404 });
});

registerRoute(({ request, url }) => request.method === 'GET' && url.origin === sw.location.origin && url.pathname !== cataloguePath && publicResourcePathSchema.safeParse(url.pathname).success && !url.search && !request.headers.has('Authorization'), async ({ request, url }) => {
  const group = (await paths()).get(url.pathname);
  if (group) {
    const current = { cacheName: `lingfern-public-${group.id}-${group.version}` };
    const marker = await caches.match(`/offline-complete-${group.id}-${group.version}`, current);
    if (await completedOfflineMarker(marker, group.version)) {
      const response = await caches.match(url.pathname, current);
      if (response) return serveCached(request, response);
    }
    for await (const cacheName of previousOfflineCaches(group, (await caches.keys()).reverse())) {
      const response = await caches.match(url.pathname, { cacheName });
      if (response?.headers.get('Content-Length') !== String(group.bytes)) continue;
      const verified = await verifiedResource(response, group);
      if (verified) return serveCached(request, verified);
    }
  }
  const firstTask = await matchPrecache(url.pathname);
  const fallback = group ? await verifiedResource(firstTask, group) : firstTask;
  return fallback ? serveCached(request, fallback) : fetch(request);
});

async function processQueue<T>(items: T[], handle: (item: T) => Promise<unknown>) {
  const queue = items.values();
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, async () => {
    for (const item of queue) await handle(item);
  }));
}

precache.addToCacheList(sw.lingfernPrecache);
sw.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(precache.strategy.cacheName);
    const cached = new Set((await cache.keys()).map(request => request.url));
    const missing = [...precache.getURLsToCacheKeys()].filter(([, key]) => !cached.has(key));
    const reuse = reusableChunks(sw.lingfernPrecache, cached, sw.registration.scope);
    const downloads = new AbortController();
    let prepared: Promise<Response | undefined> = Promise.resolve(undefined);
    try {
      await processQueue(missing, async ([url, cacheKey]) => {
        downloads.signal.throwIfAborted();
        // Check cached chunks in parallel. Preserve size order when dispatching
        // downloads so small misses cannot jump ahead of a large chunk being checked.
        const check = reuse(cache, cacheKey, downloads.signal);
        prepared = Promise.all([prepared, check]).then(([, response]) => response);
        const rebuilt = await prepared;
        downloads.signal.throwIfAborted();
        if (rebuilt) {
          // Keep the predecessor intact for open tabs and interrupted installs.
          return cache.put(cacheKey, rebuilt);
        }
        // Workbox stores these dictionary shards in Cache Storage. A second copy
        // in the HTTP cache can evict the worker imports in small browser profiles.
        const dictionary = /^\/assets\/morphology-(?:[a-z]+-)?data-/.test(new URL(url).pathname);
        const request = new Request(url, {
          cache: dictionary ? 'no-store' : url === cacheKey ? 'default' : 'reload', credentials: 'same-origin',
          integrity: precache.getIntegrityForCacheKey(cacheKey), signal: downloads.signal,
        });
        await Promise.all(precache.strategy.handleAll({ event, request, params: { cacheKey } }));
      });
    } catch (error) { downloads.abort(); throw error; }
  })());
});
const historyCache = 'lingfern-build-asset-history-v1', historyKey = '/build-asset-history';
let history: Promise<AssetHistory | undefined> | undefined;
const loadHistory = () => history ??= (async () => {
  const stored = await caches.match(historyKey, { cacheName: historyCache });
  if (stored) return assetHistorySchema.safeParse(await stored.json().catch(() => undefined)).data;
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
    await processQueue(cached.filter(key => !expected.has(key.url)), key => cache.delete(key));
    await sw.clients.claim();
  })());
});
registerRoute(new PrecacheRoute(precache, {
  // Static Assets encodes package versions in links. Installed copies use the file name.
  urlManipulation: ({ url }) => {
    if (!url.pathname.startsWith('/licenses/') || !url.pathname.includes('%40')) return [];
    url.pathname = url.pathname.replaceAll('%40', '@');
    return [url];
  },
}));
registerRoute(({ request, url }) => url.origin === sw.location.origin && !url.search &&
  !request.headers.has('Authorization') && isBuildAsset(url.pathname), async ({ event, request, url }) => {
  const state = await loadHistory();
  if (state?.documents.some(group => group.clients.includes((event as FetchEvent).clientId) && group.paths.includes(url.pathname))) {
    const cached = await (await caches.open(precache.strategy.cacheName)).match(url.href);
    if (cached) return cached;
  }
  const saved = await savedAsset(url.pathname);
  return saved ?? fetch(request);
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
