import { untilAborted } from '../shared/deadline';
import { catalogueCacheName, cataloguePath, resourceCatalogueSchema, type ResourceCatalogue } from '../shared/resourceCatalogue';
import { broadcastResourceChange, notifyResourceChange, subscribeToResources } from './resourceChanges';
import { readCachedCatalogue, readCatalogue, requestCatalogue, withCatalogueReadTimeout } from './catalogueReader';
import { mutateResourceCache } from './resourceMutation';

export const runtimeResources: ResourceCatalogue = { version: 1, offline: { version: '', groups: [] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] } };
let loaded: 'cache' | 'current' | undefined;
// Catalogue arrays retain their identity for existing readers.
export let catalogueRevision = 0;
let inflight: { request: Promise<ResourceCatalogue>; forceWrite: boolean } | undefined;
let cachedLoad: Promise<void> | undefined;
let unpublished = false;

function applyCatalogue(value: ResourceCatalogue, source: 'cache' | 'current' = 'current') {
  runtimeResources.offline.version = value.offline.version;
  runtimeResources.offline.groups.splice(0, runtimeResources.offline.groups.length, ...value.offline.groups);
  runtimeResources.sources.packs.splice(0, runtimeResources.sources.packs.length, ...value.sources.packs);
  runtimeResources.downloads.packs.splice(0, runtimeResources.downloads.packs.length, ...value.downloads.packs);
  catalogueRevision++;
  if (source === 'cache') unpublished = false;
  loaded = source; return runtimeResources;
}
export function applyRuntimeCatalogue(input: unknown) {
  return applyCatalogue(resourceCatalogueSchema.parse(input));
}
export function watchResourceChanges(changed: () => void) {
  return subscribeToResources(changed, followStoredCatalogue);
}
export async function loadCachedRuntimeResources() {
  if (loaded) return;
  return cachedLoad ??= readCachedCatalogue().then(cached => {
    if (cached && !loaded) applyCatalogue(cached, 'cache');
  }).finally(() => { cachedLoad = undefined; });
}
function notifyWorker() {
  try { navigator.serviceWorker?.controller?.postMessage({ type: 'RESOURCES_CATALOGUE_UPDATED' }); }
  catch { /* A closed controller can read the stored catalogue on restart. */ }
}

let peerRequest = 0;
// Older clients send a bare resource-change message. Read validated storage
// once before observers rescan, without rebroadcasting to the sender.
export async function followStoredCatalogue() {
  if (!loaded || unpublished) return false;
  const revision = catalogueRevision, request = ++peerRequest;
  const saved = await readCachedCatalogue();
  return request === peerRequest && adoptStoredCatalogue(saved, revision);
}

function adoptStoredCatalogue(saved: ResourceCatalogue | undefined, revision: number) {
  if (saved && revision === catalogueRevision && !unpublished && JSON.stringify(saved) !== JSON.stringify(runtimeResources)) {
    applyCatalogue(saved, 'cache');
    notifyWorker();
    return true;
  }
  return false;
}

const ticketHeader = 'X-Lingfern-Catalogue-Request';
let lastPublishedTicket: string | undefined;
type Update = { serialized: string; started: number; before: string | undefined; raced: boolean };

// All tabs use the same counter even when one cannot access localStorage.
function catalogueClock(mode: 'reserve' | 'read') {
  const now = Date.now();
  if (typeof window === 'undefined' || !('localStorage' in window || 'indexedDB' in window)) return now;
  const key = 'lingfern-catalogue-start';
  return withCatalogueReadTimeout(async signal => {
    if ('indexedDB' in window) {
      try {
        const { catalogueCounter } = await import('./resourceMutationFallback');
        return await catalogueCounter(key, now, signal, mode);
      } catch { signal.throwIfAborted(); }
    }
    if (mode === 'read') return Number(window.localStorage.getItem(key));
    return mutateResourceCache(key, async assertActive => {
      const next = Number(window.localStorage.getItem(key)) + 1;
      const started = Number.isSafeInteger(next) ? Math.max(now, next) : now;
      signal.throwIfAborted();
      assertActive();
      window.localStorage.setItem(key, String(started));
      return started;
    }, signal);
  }).catch(() => now);
}

// A stalled cache read must not block a valid online catalogue or allow a late write.
function catalogueSnapshot(update?: Update) {
  return withCatalogueReadTimeout(async signal => {
    const saved = await caches.match(cataloguePath, { cacheName: catalogueCacheName });
    const ticket = saved?.headers.get(ticketHeader);
    if (ticket && (!update || !update.raced && (ticket === update.before || Number(ticket.split(':', 1)[0]) < update.started))) {
      return { ticket };
    }
    // Older cache entries have no ticket. Compare their validated contents.
    const value = saved && await readCatalogue(saved, signal).catch(() => undefined);
    return { ticket: ticket || (value ? JSON.stringify(value) : ''), value };
  });
}

type OfflineGroup = ResourceCatalogue['offline']['groups'][number];
export function includesGroup(catalogue: ResourceCatalogue, expected: OfflineGroup) {
  const group = catalogue.offline.groups.find(item => item.id === expected.id);
  return group === expected || group?.version === expected.version && JSON.stringify(group.files) === JSON.stringify(expected.files);
}

type Check = 'start' | 'published' | 'before-notification';
async function storeCatalogue(input: Update | OfflineGroup, signal?: AbortSignal, phase: Check = 'start') {
  return mutateResourceCache(catalogueCacheName, async assertActive => {
    const cache = await withCatalogueReadTimeout(() => caches.open(catalogueCacheName));
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if ('serialized' in input) {
      // Compare only changes made during this request. A clock reset or a bad
      // old ticket must never prevent a subsequent explicit refresh.
      if (input.before !== undefined) {
        const other = await catalogueSnapshot(input);
        if ((input.raced || other.ticket !== input.before) && other.value) return other.value;
      }
      headers[ticketHeader] = input.started + ':' + crypto.randomUUID();
    } else {
      // A different tab can replace the catalogue while a page is open.
      const catalogue = await readCachedCatalogue(cache);
      if (catalogue) {
        signal?.throwIfAborted(); assertActive();
        if (includesGroup(catalogue, input) && (phase === 'start' || includesGroup(runtimeResources, input))) return false;
        // Follow a peer's replacement only after this group passed the initial check.
        // Keep the old version available for recovery without advertising it as installed.
        if (phase !== 'start' && runtimeResources.offline.groups.includes(input)) {
          applyCatalogue(catalogue, 'cache');
          notifyWorker();
          if (phase === 'published') notifyResourceChange();
        }
        throw new Error('RESOURCE_CATALOGUE_CHANGED');
      }
      if (!runtimeResources.offline.groups.includes(input)) throw new Error('RESOURCE_CATALOGUE_CHANGED');
    }
    signal?.throwIfAborted(); assertActive();
    const serialized = 'serialized' in input ? input.serialized : JSON.stringify(runtimeResources);
    await cache.put(cataloguePath, new Response(serialized, { headers }));
    lastPublishedTicket = headers[ticketHeader];
    return true;
  }, signal);
}

// Online readers can keep using validated data in memory. The Worker needs a persistent copy.
export async function ensureOfflineCatalogue(group: OfflineGroup, signal?: AbortSignal, phase: Check = 'start') {
  if (await storeCatalogue(group, signal, phase)) { unpublished = false; notifyWorker(); }
  signal?.throwIfAborted();
}

// The first cache read can already contain a later request's publication.
// Check the shared counter only if it and the wall clock could disagree.
async function peerPublished(ticket: string, wall: number, started: number) {
  if (ticket === lastPublishedTicket) return false;
  const published = Number(ticket.split(':', 1)[0]);
  if (!Number.isSafeInteger(published)) return false;
  const now = Date.now();
  if (published >= started) return published <= now || published <= await catalogueClock('read');
  return now < wall && published <= now && await catalogueClock('read') < started;
}

async function fetchCatalogue() {
  const compare = typeof caches !== 'undefined' && typeof caches.match === 'function';
  const wall = Date.now();
  const start = compare ? catalogueClock('reserve') : wall;
  const started = typeof start === 'number' ? start : await start;
  const snapshot = compare ? catalogueSnapshot().then(state => state.ticket, () => null) : undefined;
  let value = await requestCatalogue();
  const before = await snapshot;
  const raced = !!before && await peerPublished(before, wall, started);
  let serialized = JSON.stringify(value);
  let written = false;
  // A matching startup read saves a write unless a refresh joins to repair storage.
  const reuse = loaded === 'cache' && !raced && !inflight?.forceWrite && serialized === JSON.stringify(runtimeResources);
  if (typeof caches !== 'undefined') {
    try {
      if (!reuse) {
        if (before === null) throw new Error('RESOURCE_CATALOGUE_UNAVAILABLE');
        const result = await storeCatalogue({ serialized, started, before, raced });
        if (typeof result === 'object') {
          value = result;
          serialized = JSON.stringify(value);
        } else written = result;
      }
      unpublished = false;
      notifyWorker();
    } catch { unpublished = true; }
  }
  if (reuse) return runtimeResources;
  const changed = loaded && serialized !== JSON.stringify(runtimeResources);
  if (loaded && !changed) loaded = 'current';
  else applyCatalogue(value);
  if (changed) notifyResourceChange();
  else if (written) broadcastResourceChange('catalogue');
  return runtimeResources;
}
export async function loadRuntimeResources(refresh: boolean | 'await-refresh' | 'verify' = false, signal?: AbortSignal): Promise<ResourceCatalogue> {
  // Only cancel this caller's wait. Other views share the refresh.
  if (signal) return untilAborted(signal, () => loadRuntimeResources(refresh));
  if (!refresh && !loaded && typeof navigator !== 'undefined' && navigator.onLine === false) {
    await loadCachedRuntimeResources().catch(() => {});
  }
  if (loaded && !refresh) return runtimeResources;
  if (refresh === 'await-refresh' && loaded && !inflight) return runtimeResources;
  const update = inflight ??= { request: fetchCatalogue().finally(() => { inflight = undefined; }), forceWrite: false };
  if (refresh === true || refresh === 'verify') update.forceWrite = true;
  const request = update.request.catch(async error => {
    // Resource actions need a validated catalogue on disk when online revalidation fails.
    if (refresh === 'verify' && loaded) {
      // A peer may have installed a newer edition while this tab missed its notification.
      const revision = catalogueRevision;
      const saved = await readCachedCatalogue().catch(() => undefined);
      if (!saved && (typeof navigator === 'undefined' || navigator.onLine)) throw error;
      if (adoptStoredCatalogue(saved, revision)) notifyResourceChange('local');
    } else await loadCachedRuntimeResources().catch(() => {});
    if (loaded) return runtimeResources;
    throw error;
  });
  if (refresh) return request;
  // Ordinary readers can use the installed catalogue while the network updates it.
  return Promise.race([request, loadCachedRuntimeResources().then(() => loaded ? runtimeResources : request, () => request)]);
}
export { catalogueCacheName, cataloguePath };
