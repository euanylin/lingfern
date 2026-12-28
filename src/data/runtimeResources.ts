import { catalogueCacheName, catalogueMaxBytes, cataloguePath, resourceCatalogueSchema, type ResourceCatalogue } from '../shared/resourceCatalogue';
import { notifyResourceChange } from './resourceChanges';
import { resourceDigest } from './resourceBytes';

export const runtimeResources: ResourceCatalogue = { version: 1, offline: { version: '', groups: [] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] } };
let loaded: 'cache' | 'current' | undefined;
// Catalogue arrays retain their identity for existing readers.
export let catalogueRevision = 0;
let inflight: { request: Promise<ResourceCatalogue>; forceWrite: boolean } | undefined;
let cachedLoad: Promise<void> | undefined;
async function readCatalogue(response: Response) {
  const length = response.headers.get('content-length');
  const failure = !response.ok || !response.body || /text\/html/i.test(response.headers.get('content-type') ?? '') ? 'RESOURCE_CATALOGUE_HTTP'
    : length && (!/^\d+$/.test(length) || Number(length) > catalogueMaxBytes) ? 'RESOURCE_CATALOGUE_SIZE' : undefined;
  if (failure) { await response.body?.cancel().catch(() => {}); throw new Error(failure); }
  const reader = response.body!.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength; if (size > catalogueMaxBytes) throw new Error('RESOURCE_CATALOGUE_SIZE'); chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const body = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  // Build-time validation covers only byte-identical copies. Future updates,
  // custom catalogues and damaged caches always go through the full schema.
  const matches = typeof __LINGFERN_CATALOGUE_DIGESTS__ !== 'undefined' && globalThis.crypto?.subtle
    && __LINGFERN_CATALOGUE_DIGESTS__.includes(await resourceDigest(body).catch(() => ''));
  const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  return matches ? value as ResourceCatalogue : resourceCatalogueSchema.parse(value);
}
function applyCatalogue(value: ResourceCatalogue, source: 'cache' | 'current' = 'current') {
  runtimeResources.offline.version = value.offline.version;
  runtimeResources.offline.groups.splice(0, runtimeResources.offline.groups.length, ...value.offline.groups);
  runtimeResources.sources.packs.splice(0, runtimeResources.sources.packs.length, ...value.sources.packs);
  runtimeResources.downloads.packs.splice(0, runtimeResources.downloads.packs.length, ...value.downloads.packs);
  catalogueRevision++;
  loaded = source; return runtimeResources;
}
export function applyRuntimeCatalogue(input: unknown) {
  return applyCatalogue(resourceCatalogueSchema.parse(input));
}
async function readCachedCatalogue() {
  if (typeof caches === 'undefined' || !await caches.has(catalogueCacheName)) return;
  const cached = await (await caches.open(catalogueCacheName)).match(cataloguePath);
  if (cached) return readCatalogue(cached);
}
export async function loadCachedRuntimeResources() {
  if (loaded) return;
  return cachedLoad ??= readCachedCatalogue().then(cached => {
    if (cached && !loaded) applyCatalogue(cached, 'cache');
  }).finally(() => { cachedLoad = undefined; });
}
async function fetchCatalogue() {
  const deadline = AbortSignal.timeout(10_000);
  try {
    const response = await fetch(cataloguePath, { cache: 'no-cache', credentials: 'omit', redirect: 'error', signal: deadline });
    if (response.url && typeof location !== 'undefined' && new URL(response.url).origin !== location.origin) {
      await response.body?.cancel().catch(() => {});
      throw new Error('RESOURCE_CATALOGUE_ORIGIN');
    }
    const value = await readCatalogue(response);
    const serialized = JSON.stringify(value);
    // A matching startup read saves a write unless a refresh joins to repair storage.
    const reuse = loaded === 'cache' && !inflight?.forceWrite && serialized === JSON.stringify(runtimeResources);
    if (typeof caches !== 'undefined') {
      try {
        if (!reuse) {
          const cache = await caches.open(catalogueCacheName);
          await cache.put(cataloguePath, new Response(serialized, { headers: { 'Content-Type': 'application/json' } }));
        }
        if (typeof navigator !== 'undefined') navigator.serviceWorker?.controller?.postMessage({ type: 'RESOURCES_CATALOGUE_UPDATED' });
      } catch { /* A cache failure must not discard the validated online catalogue. */ }
    }
    if (reuse) return runtimeResources;
    const changed = loaded && serialized !== JSON.stringify(runtimeResources);
    if (loaded && !changed) { loaded = 'current'; return runtimeResources; }
    applyCatalogue(value);
    if (changed) notifyResourceChange();
    return runtimeResources;
  } catch (error) {
    // Installed-corpus readers treat fetch transport failures as recoverable.
    if (deadline.aborted && error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new TypeError('RESOURCE_CATALOGUE_TIMEOUT', { cause: error });
    }
    throw error;
  }
}
export async function loadRuntimeResources(refresh: boolean | 'await-refresh' | 'verify' = false): Promise<ResourceCatalogue> {
  if (!refresh && !loaded && typeof navigator !== 'undefined' && navigator.onLine === false) {
    await loadCachedRuntimeResources().catch(() => {});
  }
  if (loaded && !refresh) return runtimeResources;
  if (refresh === 'await-refresh' && loaded && !inflight) return runtimeResources;
  const update = inflight ??= { request: fetchCatalogue().finally(() => { inflight = undefined; }), forceWrite: false };
  if (refresh === true || refresh === 'verify') update.forceWrite = true;
  const request = update.request.catch(async error => {
    // Resource actions need a validated catalogue on disk when online revalidation fails.
    if (refresh === 'verify' && loaded && (typeof navigator === 'undefined' || navigator.onLine)) {
      if (!await readCachedCatalogue().catch(() => undefined)) throw error;
    }
    await loadCachedRuntimeResources().catch(() => {});
    if (loaded) return runtimeResources;
    throw error;
  });
  if (refresh) return request;
  // Ordinary readers can use the installed catalogue while the network updates it.
  return Promise.race([request, loadCachedRuntimeResources().then(() => loaded ? runtimeResources : request, () => request)]);
}
export { catalogueCacheName, cataloguePath };
