/// <reference lib="webworker" />
import { canonicalPagePath, pageRoute } from './shared/pageRoutes';
import { PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { cachedRange } from './workerRange';
import { cataloguePath, completedOfflineMarker, previousOfflineCaches, publicResourcePathSchema } from './shared/resourceCatalogue';
import { previousParser, replaceBuildRoots } from './shared/portableWasm';
import { verifiedResourceBytes, verifyBytes } from './data/resourceBytes';
import { pageSeo, renderPageHtml } from './shared/seo';
import { requestLocale } from './shared/locale';
import { assetHistorySchema, isBuildAsset, isDocumentAsset, nextAssetHistory, type AssetHistory } from './workerAssetHistory';
import { reusableChunks, type ChunkEntry } from './workerChunkReuse';
import { packedNotices } from './workerNotices';
import { ensureShell, startupAssets, usableAsset, verifiedAsset } from './workerShell';
import { publicDocRequest, serveDocument } from './docs/service';
import { savedAsset } from './shared/docCache';
import { workerResourcePaths, invalidateResourcePaths } from './workerResourcePaths';

const sw = self as unknown as ServiceWorkerGlobalScope & { lingfernPrecache: ChunkEntry[] };
const precache = new PrecacheController();
const matchPrecache = (url: string) => precache.matchPrecache(url);
registerRoute(({ request, url }) => url.origin === sw.location.origin && publicDocRequest(request, url),
  ({ request, url, event }) => serveDocument(request, url, event as FetchEvent));
function serveCached(request: Request, response: Response) {
  if (request.headers.has('Range')) return cachedRange(request, response);
  // Previously installed packages may still carry the old download-only Markdown type.
  if (request.mode === 'navigate' && response.headers.get('Content-Type')?.startsWith('text/markdown')) {
    const headers = new Headers(response.headers);
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response(response.body, { status: response.status, headers });
  }
  return response;
}
const communityMedia = /^\/(?:audio\/community-([a-f0-9]{64})\/[a-z0-9-]+\.mp3|images\/community-([a-f0-9]{64})\/[a-z0-9-]+\.png)$/;

async function verifiedResource(response: Response | undefined, file: { bytes: number; sha256: string }, previousHash?: string) {
  if (response?.status !== 200 || !response.body) return;
  try {
    const bytes = await verifiedResourceBytes(response.body, previousHash ? { ...file, sha256: previousHash } : file, 'RESOURCE_INTEGRITY');
    if (previousHash) {
      replaceBuildRoots(bytes, previousHash);
      await verifyBytes(bytes, file.sha256, 'RESOURCE_INTEGRITY');
    }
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
  const group = (await workerResourcePaths())?.get(url.pathname);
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
      const prior = url.pathname.endsWith('.wasm') && previousParser(group);
      const previousHash = prior && cacheName === `lingfern-public-${group.id}-${prior.previous}` ? prior.wasm.sha256 : undefined;
      const verified = await verifiedResource(response, group, previousHash);
      if (verified) return serveCached(request, verified);
    }
  }
  const firstTask = await matchPrecache(url.pathname);
  const fallback = group ? await verifiedResource(firstTask, group) : firstTask;
  return fallback ? serveCached(request, fallback) : fetch(request);
});

async function processQueue<T>(items: T[], handle: (item: T) => Promise<unknown>, progress?: (done: number) => void) {
  let done = 0;
  const queue = items.values();
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, async () => {
    for (const item of queue) { await handle(item); progress?.(++done); }
  }));
}

precache.addToCacheList(sw.lingfernPrecache);
const shellKey = precache.getCacheKeyForURL('/index.html');
const shellRevision = sw.lingfernPrecache.find(entry => entry.url === 'index.html')?.revision;
async function checkUpdateAssets() {
  if (!shellKey || !shellRevision) return;
  const cache = await caches.open(precache.strategy.cacheName);
  const signal = AbortSignal.timeout(10_000);
  const shell = await ensureShell(cache, shellKey, shellRevision, signal);
  // Older workers could cache a stale 200 under a current URL. Read only
  // the startup files, and also repair any evicted lazy chunks by key.
  const startup = startupAssets(await shell.text(), sw.location.origin);
  const keys = precache.getURLsToCacheKeys();
  for (const url of startup) if (!keys.has(url)) throw new Error('UPDATE_ASSET_MISSING');
  const cached = new Set((await cache.keys()).map(request => request.url));
  const assets = [...keys].filter(([url, key]) => startup.has(url) || !cached.has(key));
  await processQueue(assets, async ([url, key]) => {
    const integrity = precache.getIntegrityForCacheKey(key);
    if (!integrity) {
      if (startup.has(url)) throw new Error('UPDATE_ASSET_UNVERIFIED');
      return;
    }
    if (cached.has(key) && await verifiedAsset(cache, key, url, integrity)) return;
    const response = await fetch(url, { signal, cache: 'reload', credentials: 'same-origin', redirect: 'error', integrity });
    if (!usableAsset(response, url)) throw new Error('UPDATE_ASSET_MISSING');
    await cache.put(key, response);
  });
}
sw.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(precache.strategy.cacheName);
    const cached = new Set((await cache.keys()).map(request => request.url));
    const missing = [...precache.getURLsToCacheKeys()].filter(([, key]) => key === shellKey || !cached.has(key));
    const reuse = reusableChunks(sw.lingfernPrecache, cached, sw.registration.scope);
    const downloads = new AbortController();
    const notice = !sw.registration.active && !cached.size
      ? packedNotices(sw.lingfernPrecache, sw.registration.scope, downloads.signal) : undefined;
    let lastReport = -Infinity;
    const report = (done: number) => {
      const now = performance.now();
      if (now - lastReport < 1000 && done < missing.length) return;
      lastReport = now;
      // The tab requesting its first download is not controlled yet. Reporting
      // is best effort and must never delay or invalidate the installation.
      void sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        for (const client of clients) client.postMessage({ type: 'PRECACHE_PROGRESS', done, total: missing.length });
      }).catch(() => {});
    };
    let prepared: Promise<Response | undefined> = Promise.resolve(undefined);
    try {
      await processQueue(missing, async ([url, cacheKey]) => {
        downloads.signal.throwIfAborted();
        if (cacheKey === shellKey && shellRevision) return ensureShell(cache, cacheKey, shellRevision, downloads.signal);
        // Check cached chunks in parallel. Preserve size order when dispatching
        // downloads so small misses cannot jump ahead of a large chunk being checked.
        const check = notice?.(url) ?? reuse(cache, cacheKey, downloads.signal);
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
        // A previous deployment can return an immutable 404 for a new chunk.
        // Only reuse the page's HTTP cache on first install. Updates already
        // skip intact precache entries and rebuild reusable chunks above.
        const firstLoad = !sw.registration.active && url === cacheKey;
        const request = new Request(url, {
          cache: dictionary ? 'no-store' : firstLoad ? 'default' : 'reload', credentials: 'same-origin',
          integrity: precache.getIntegrityForCacheKey(cacheKey), signal: downloads.signal,
        });
        await Promise.all(precache.strategy.handleAll({ event, request, params: { cacheKey } }));
      }, report);
      // Installation can activate without a confirmation once all tabs close.
      await checkUpdateAssets();
    } catch (error) { downloads.abort(); throw error; }
  })());
});
const historyCache = 'lingfern-build-asset-history-v1', historyKey = '/build-asset-history';
let history: Promise<AssetHistory | undefined> | undefined;
const loadHistory = () => history ??= (async () => {
  const stored = await caches.match(historyKey, { cacheName: historyCache });
  if (stored) return assetHistorySchema.safeParse(await stored.json().catch(() => undefined)).data;
})();

async function ownsRetiredAsset(clientId: string, path: string) {
  const state = await loadHistory();
  if (!clientId || !state?.documents.length) return false;
  const owners = state.documents.filter(group => group.paths.includes(path));
  if (!owners.length) return false;
  if (owners.some(group => group.clients.includes(clientId))) return true;
  // Dedicated workers import their own chunks under a separate client ID.
  const client = await sw.clients.get(clientId).catch(() => undefined);
  if (client?.type !== 'worker') return false;
  const entry = new URL(client.url);
  if (entry.origin !== sw.location.origin || entry.search || !isBuildAsset(entry.pathname)
    || state.current.includes(entry.pathname)) return false;
  // A recovered registry may list the same worker in several releases.
  const releases = state.documents.filter(group => group.paths.includes(entry.pathname));
  return releases.length > 0 && releases.every(group => owners.includes(group));
}

sw.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(precache.strategy.cacheName);
    const [cached, previous, windows] = await Promise.all([
      cache.keys(), loadHistory(), sw.clients.matchAll({ type: 'window', includeUncontrolled: true }),
    ]);
    const expected = new Set(precache.getURLsToCacheKeys().values());
    const paths = (urls: Iterable<string>) => Array.from(urls, url => url.slice(sw.location.origin.length))
      .filter(isDocumentAsset);
    const next = nextAssetHistory(previous, paths(expected), paths(cached.map(key => key.url)), windows.map(client => client.id));
    await (await caches.open(historyCache)).put(historyKey, new Response(JSON.stringify(next)));
    history = Promise.resolve(next);
    for (const { paths } of next.documents) for (const path of paths) expected.add(sw.location.origin + path);
    await processQueue(cached.filter(key => !expected.has(key.url)), key => cache.delete(key));
    await sw.clients.claim();
  })());
});
// Current chunks match the precache route even when their cache entry was evicted.
precache.strategy.plugins.push({
  async handlerDidError({ request, event }) {
    if (event.type !== 'fetch' || request.headers.has('Authorization') || request.headers.has('Range')) return;
    const url = new URL(request.url);
    if (url.origin !== sw.location.origin || url.search || !isBuildAsset(url.pathname)) return;
    const key = precache.getCacheKeyForURL(url.href);
    const integrity = key && precache.getIntegrityForCacheKey(key);
    if (!integrity || (request.integrity && request.integrity !== integrity)) return;
    const saved = await savedAsset(url.pathname, integrity);
    if (saved && usableAsset(saved, url.href)) return saved;
  },
});
registerRoute(new PrecacheRoute(precache, {
  // Localize root navigations below. Direct /index.html requests still use the verified shell.
  directoryIndex: '',
  // Static Assets encodes package versions in links. Installed copies use the file name.
  urlManipulation: ({ url }) => {
    if (!url.pathname.startsWith('/licenses/') || !url.pathname.includes('%40')) return [];
    url.pathname = url.pathname.replaceAll('%40', '@');
    return [url];
  },
}));
registerRoute(({ request, url }) => url.origin === sw.location.origin && !url.search &&
  !request.headers.has('Authorization') && isDocumentAsset(url.pathname), async ({ event, request, url }) => {
  if (await ownsRetiredAsset((event as FetchEvent).clientId, url.pathname)) {
    const cached = await (await caches.open(precache.strategy.cacheName)).match(url.href);
    if (cached) return cached;
  }
  if (!isBuildAsset(url.pathname)) return fetch(request);
  return await savedAsset(url.pathname) ?? fetch(request);
});
// A confirmation belongs to the outgoing window only. Never cache the receipt
// or show it to another tab that happens to be claimed at the same time.
const updateReloads = new Map<string, number>();
registerRoute(({ request, url }) => request.mode === 'navigate' && url.origin === sw.location.origin && (pageRoute(url.pathname) || canonicalPagePath(url.pathname) || url.pathname === '/'), async ({ request, url, event }) => {
  const canonical = canonicalPagePath(url.pathname);
  if (canonical) return Response.redirect(new URL(canonical + url.search, url).href, 301);
  const client = (event as FetchEvent).clientId;
  const confirmed = (updateReloads.get(client) ?? 0) > Date.now();
  updateReloads.delete(client);
  const shell = shellKey && shellRevision
    ? await caches.open(precache.strategy.cacheName)
      .then(cache => ensureShell(cache, shellKey, shellRevision, AbortSignal.timeout(10_000))).catch(() => undefined)
    : undefined;
  if (!shell) return fetch(request);
  const locale = requestLocale(request.headers.get('Accept-Language'));
  const seo = pageSeo(url.pathname, url.search, locale), headers = new Headers(shell.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('X-Robots-Tag', seo.robots);
  headers.set('Content-Language', locale);
  headers.append('Vary', 'Accept-Language');
  headers.set('Cache-Control', confirmed || url.search || seo.robots.startsWith('noindex') ? 'private, no-store' : 'no-cache');
  const html = renderPageHtml(await shell.text(), url.pathname, url.search, locale);
  // Some browsers omit the outgoing client id for navigation. The new page
  // can still match the exact shell to the receipt in its own tab.
  const marker = confirmed ? 'data-update-reload' : `data-worker-shell="${shellRevision}"`;
  return new Response(html.replace('<html ', `<html ${marker} `), { status: shell.status, headers });
});
sw.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING' || event.data?.type === 'UPDATE_RELOAD') {
    const source = event.source;
    const activate = event.data.type === 'SKIP_WAITING';
    if (!activate) event.ports[0]?.postMessage('checking');
    event.waitUntil((async () => {
      // A waiting worker may have been parked for days. Keep the old page
      // usable if its replacement no longer has a valid offline entry.
      await checkUpdateAssets();
      // Older pages only send SKIP_WAITING. New ones acknowledge the reload
      // separately after their final editor save has committed.
      if ((!activate || !event.data.deferReload) && source && 'id' in source) {
        for (const [client, expiry] of updateReloads) if (expiry <= Date.now()) updateReloads.delete(client);
        updateReloads.set(source.id, Date.now() + 30_000);
      }
      if (activate) await sw.skipWaiting();
      else event.ports[0]?.postMessage(shellRevision);
    })().catch(() => {
      if (activate) source?.postMessage({ type: 'UPDATE_UNAVAILABLE' });
      else event.ports[0]?.postMessage(false);
    }));
  }
  if (event.data?.type === 'RESOURCES_CATALOGUE_UPDATED') invalidateResourcePaths();
});
