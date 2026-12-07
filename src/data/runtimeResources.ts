import { catalogueCacheName, catalogueMaxBytes, cataloguePath, resourceCatalogueSchema, type ResourceCatalogue } from '../shared/resourceCatalogue';
import { notifyResourceChange } from './resourceChanges';

export const runtimeResources: ResourceCatalogue = { version: 1, offline: { version: '', groups: [] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] } };
let loaded = false;
let inflight: Promise<ResourceCatalogue> | undefined;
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
  return resourceCatalogueSchema.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)));
}
function applyCatalogue(value: ResourceCatalogue) {
  runtimeResources.offline.version = value.offline.version;
  runtimeResources.offline.groups.splice(0, runtimeResources.offline.groups.length, ...value.offline.groups);
  runtimeResources.sources.packs.splice(0, runtimeResources.sources.packs.length, ...value.sources.packs);
  runtimeResources.downloads.packs.splice(0, runtimeResources.downloads.packs.length, ...value.downloads.packs);
  loaded = true; return runtimeResources;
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
    if (cached && !loaded) applyCatalogue(cached);
  }).finally(() => { cachedLoad = undefined; });
}
export async function loadRuntimeResources(refresh: boolean | 'await-refresh' | 'verify' = false): Promise<ResourceCatalogue> {
  if (loaded && !refresh) return runtimeResources;
  if (refresh === 'await-refresh' && loaded && !inflight) return runtimeResources;
  const network = inflight ??= (async () => {
    const deadline = AbortSignal.timeout(10_000);
    try {
      const response = await fetch(cataloguePath, { cache: 'no-cache', credentials: 'omit', redirect: 'error', signal: deadline });
      if (response.url && typeof location !== 'undefined' && new URL(response.url).origin !== location.origin) {
        await response.body?.cancel().catch(() => {});
        throw new Error('RESOURCE_CATALOGUE_ORIGIN');
      }
      const value = await readCatalogue(response);
      const serialized = JSON.stringify(value);
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(catalogueCacheName);
          await cache.put(cataloguePath, new Response(serialized, { headers: { 'Content-Type': 'application/json' } }));
          if (typeof navigator !== 'undefined') navigator.serviceWorker?.controller?.postMessage({ type: 'RESOURCES_CATALOGUE_UPDATED' });
        } catch { /* A cache failure must not discard the validated online catalogue. */ }
      }
      const changed = loaded && serialized !== JSON.stringify(runtimeResources);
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
  })().finally(() => { inflight = undefined; });
  const request = network.catch(async error => {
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
