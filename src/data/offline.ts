import { prepareDownload, type PreparationProgress } from './workerReady';
import { withDeadline } from '../shared/deadline';
import { readResourceBytes, releaseResourceBuffer, verifyBytes } from './resourceBytes';
import { catalogueRevision, ensureOfflineCatalogue, includesGroup, loadRuntimeResources, runtimeResources } from './runtimeResources';
import { notifyResourceChange, removeResources } from './resourceChanges';
import { mutateResourceCache } from './resourceMutation';
import { abandonedStages } from './packageFiles';
import { previousParser } from '../shared/portableWasm';
import { completedOfflineMarker, previousOfflineCaches } from '../shared/resourceCatalogue';

export const offlineGroups = runtimeResources.offline.groups;
type OfflineGroup = (typeof offlineGroups)[number];
const group = (id: string | OfflineGroup) => typeof id === 'string' ? offlineGroups.find(item => item.id === id) : id;
const publicCachePrefix = 'lingfern-public-';
export const offlineCacheName = (id: string | OfflineGroup) => {
  const item = group(id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  return `${publicCachePrefix}${item.id}-${item.version}`;
};
export const offlineMarker = (id: string | OfflineGroup) => {
  const item = group(id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  return `/offline-complete-${item.id}-${item.version}`;
};

export { waitForOfflineWorker } from './workerReady';

export async function offlineGroupReady(id: string | OfflineGroup) {
  return !!await installedOfflineVersion(id);
}

export async function installedOfflineVersion(id: string | OfflineGroup) {
  const item = group(id);
  if (!item || !('caches' in window) || !('serviceWorker' in navigator) || !(await navigator.serviceWorker.getRegistration('/'))?.active) return;
  return inspectInstalled(item, true);
}

async function inspectInstalled(item: OfflineGroup, active: boolean, stored?: Set<string>, existing?: Set<string>) {
  const previous = previousParser(item);
  for (const version of previous ? [item.version, previous.previous] : [item.version]) {
    const name = offlineCacheName({ ...item, version });
    if (existing && !existing.has(name) || !await caches.has(name)) continue;
    if (await inspectGroup(item, await caches.open(name), active, stored, version)) return version;
  }
}

async function cachedUrls(cache: Cache) {
  // Installers store canonical GET URLs without Vary; avoid opening every media body.
  return new Set((await cache.keys()).map(request => request.url));
}

export async function cachedFilesPresent(cache: Cache, paths: readonly string[]) {
  const urls = await cachedUrls(cache);
  return paths.every(path => urls.has(new URL(path, location.origin).href));
}

async function inspectGroup(item: OfflineGroup, cache: Cache, active: boolean, stored: Set<string> | undefined, version: string) {
  const complete = active && await completedOfflineMarker(await cache.match(offlineMarker({ ...item, version })), version);
  if (!complete && !stored) return false;
  const urls = await cachedUrls(cache);
  const present = (file: OfflineGroup['files'][number]) => urls.has(new URL(file.path, location.origin).href);
  // Interrupted installs can leave reclaimable files before the final marker.
  if (stored && item.files.some(present)) stored.add(item.id);
  return complete && item.files.every(present) && group(item.id)?.version === item.version;
}

type CataloguePolicy = 'always' | 'if-stored';

// The Library needs both states. Share one cache listing within each scan only.
export async function offlineInventory(mode: 'installed' | 'storage' | 'both' = 'both', catalogue: CataloguePolicy = 'always') {
  // Practice prepares the catalogue for offline use. An empty tree editor can wait for the parser panel.
  if (catalogue === 'always') await loadRuntimeResources();
  const installed = new Set<string>(), stored = new Set<string>(), retained = new Set<string>();
  const result = { installed, stored, retained };
  if (!('caches' in window) || mode === 'installed' && !('serviceWorker' in navigator)) return result;
  const names = await caches.keys();
  if (!names.some(name => name.startsWith(publicCachePrefix))) return result;
  if (catalogue === 'if-stored') await loadRuntimeResources();
  const active = mode !== 'storage' && 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration('/'))?.active;
  if (!active && mode === 'installed') return result;
  const existing = new Set(names);
  await Promise.all(offlineGroups.map(async item => {
    if (await inspectInstalled(item, !!active, mode === 'installed' ? undefined : stored, existing)) installed.add(item.id);
    if (mode === 'installed') return;
    const previous = await previousOfflineCaches(item, names).next();
    if (!previous.done) { retained.add(item.id); stored.add(item.id); }
    if (!stored.has(item.id) && await hasAbandonedStage(item, names)) stored.add(item.id);
  }));
  return result;
}

export async function installedOfflineGroups(catalogue: CataloguePolicy = 'always') {
  return (await offlineInventory('installed', catalogue)).installed;
}

export async function storedOfflineGroups() {
  const { stored, retained } = await offlineInventory('storage');
  return { stored, retained };
}

export async function removeOfflineResources(ids: string | string[], revision?: number) {
  await loadRuntimeResources('await-refresh');
  const checkCatalogue = () => {
    if (revision !== undefined && revision !== catalogueRevision) throw new Error('RESOURCE_CATALOGUE_CHANGED');
  };
  checkCatalogue();
  const selected = [...new Set(typeof ids === 'string' ? [ids] : ids)].map(id => {
    const item = group(id);
    if (!item) throw new Error('UNKNOWN_PACKAGE');
    return item;
  });
  if (!('caches' in window)) throw new Error('UNSUPPORTED');
  const remove = (name: string) => mutateResourceCache(name, async assertActive => {
    assertActive(); checkCatalogue();
    await caches.delete(name);
    if (await caches.has(name)) throw new Error('REMOVE_FAILED');
  });
  async function removeGroup(item: OfflineGroup, locked: boolean) {
    const names = await caches.keys();
    if (locked) {
      for await (const name of abandonedStages(names, lockedPrefix(item), item.files)) {
        checkCatalogue();
        await caches.delete(name);
        if (await caches.has(name)) throw new Error('REMOVE_FAILED');
      }
    }
    for await (const old of previousOfflineCaches(item, names)) await remove(old);
    await remove(offlineCacheName(item));
  }
  await removeResources(selected, item => {
    if (!navigator.locks) return removeGroup(item, false);
    return navigator.locks.request(downloadLock(item), { ifAvailable: true }, lock => {
      if (lock === null) throw new Error('REMOVE_FAILED');
      return removeGroup(item, true);
    });
  });
}

let persistenceRequested = false;

const downloadLock = (item: OfflineGroup) => offlineCacheName(item) + ':download';
const lockedPrefix = (item: OfflineGroup) => offlineCacheName(item) + '-staged-locked-';

async function hasAbandonedStage(item: OfflineGroup, names: string[]) {
  const prefix = lockedPrefix(item);
  if (!names.some(name => name.startsWith(prefix)) || !navigator.locks) return false;
  return navigator.locks.request(downloadLock(item), { ifAvailable: true }, async lock =>
    lock !== null && !(await abandonedStages(names, prefix, item.files).next()).done).catch(() => false);
}

export async function installOfflineResources(target: string | OfflineGroup, onProgress: (bytes: number) => void, signal: AbortSignal, repair = false,
  onPrepare?: PreparationProgress) {
  await loadRuntimeResources('await-refresh', signal);
  // A batch may outlive its catalogue. Only fetch the edition the user selected.
  if (typeof target !== 'string' && !includesGroup(runtimeResources, target)) throw new Error('RESOURCE_CATALOGUE_CHANGED');
  const item = group(typeof target === 'string' ? target : target.id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  if (!('caches' in window) || !crypto.subtle) throw new Error('UNSUPPORTED');
  await prepareDownload(signal, onPrepare);
  // Two tabs can otherwise download and stage the same package twice.
  // Keep the short commit lock separate from this cancellable network wait.
  const name = offlineCacheName(item);
  if (navigator.locks) {
    return navigator.locks.request(downloadLock(item), { signal }, async lock => {
      if (lock === null) throw new Error('RESOURCE_MUTATION_ABORTED');
      signal.throwIfAborted();
      const prefix = lockedPrefix(item);
      try {
        for await (const stage of abandonedStages(await caches.keys(), prefix, item.files, signal)) {
          signal.throwIfAborted();
          await caches.delete(stage);
        }
      } catch { /* A storage denial during cleanup should not prevent a retry. */ }
      signal.throwIfAborted();
      return installGroup(item, onProgress, signal, repair, prefix);
    });
  }
  return installGroup(item, onProgress, signal, repair, name + '-staged-');
}

async function installGroup(item: OfflineGroup, onProgress: (bytes: number) => void, signal: AbortSignal, repair: boolean, stagePrefix: string) {
  // The catalogue can change while another tab holds the download lock.
  await ensureOfflineCatalogue(item, signal);
  const ready = await offlineGroupReady(item);
  signal.throwIfAborted();
  // An explicit repair may be necessary even when every cache key exists.
  // The previous copy remains in place while downloading and verifying.
  if (ready && !repair) {
    await ensureOfflineCatalogue(item, signal, 'published');
    return true;
  }
  // Firefox can leave this optional prompt pending indefinitely. The Cache
  // API works without it. Never stall a download or its cancel button here.
  if (!persistenceRequested && navigator.storage?.persist) {
    persistenceRequested = true;
    void navigator.storage.persist().catch(() => false);
  }
  const name = offlineCacheName(item), stagedName = stagePrefix + crypto.randomUUID();
  const cache = await caches.open(stagedName);
  let completed = 0, committed = false;
  try {
    for (const file of item.files) {
      signal.throwIfAborted();
      const largeModel = item.id.startsWith('tree-') && file.bytes >= 1_048_576;
      const { body, type } = await withDeadline(signal, 60_000, async (operation, extend) => {
        const response = await fetch(`${file.path}?offline-install=${item.version}`, {
          cache: 'no-store', credentials: 'omit', redirect: 'error', signal: operation,
        });
        const type = response.headers.get('content-type') ?? '';
        if (operation.aborted || response.status !== 200 || response.type !== 'basic'
          || response.url && new URL(response.url).origin !== location.origin || /text\/html/i.test(type)
          || file.path.endsWith('.json') && !/json/i.test(type) || file.path.endsWith('.mp3') && !/audio\//i.test(type)) {
          void response.body?.cancel().catch(() => {});
          operation.throwIfAborted();
          throw new Error(`HTTP_OR_TYPE:${file.path}`);
        }
        if (!response.body) throw new Error(`NO_BODY:${file.path}`);
        extend(60_000);
        const body = await readResourceBytes(response.body, file.bytes, `SIZE:${file.path}`, {
          signal: operation, releaseFetchChunks: largeModel,
          onProgress(bytes) { extend(60_000); onProgress(completed + bytes); },
        });
        return { body, type };
      }, 'OFFLINE_DOWNLOAD_TIMEOUT');
      try {
        await verifyBytes(body, file.sha256, `HASH:${file.path}`);
        signal.throwIfAborted();
        await cache.put(file.path, new Response(body.buffer, { headers: { 'Content-Type': type, 'Content-Length': String(body.byteLength) } }));
      } finally {
        if (largeModel) releaseResourceBuffer(body.buffer);
      }
      signal.throwIfAborted();
      completed += file.bytes; onProgress(completed);
    }
    signal.throwIfAborted();
    const complete = await mutateResourceCache(name, async assertActive => {
      const ready = await offlineGroupReady(item);
      signal.throwIfAborted(); assertActive();
      if (ready && !repair) return true;
      const destination = await caches.open(name);
      for (const file of item.files) {
        signal.throwIfAborted(); assertActive();
        const response = await cache.match(file.path);
        signal.throwIfAborted();
        if (!response) throw new Error('INCOMPLETE_PACKAGE');
        assertActive(); await destination.put(file.path, response);
      }
      signal.throwIfAborted(); assertActive();
      await destination.put(offlineMarker(item), new Response(item.version));
      committed = true;
      signal.throwIfAborted(); assertActive();
      const complete = await offlineGroupReady(item);
      signal.throwIfAborted(); assertActive();
      return complete;
    }, signal);
    // The IndexedDB fallback serializes all names. Release the group lock first.
    if (complete) await ensureOfflineCatalogue(item, signal, 'before-notification');
    return complete;
  } catch (error) {
    // A cancelled download is counted if the final inventory finds its marker.
    if (committed && signal.aborted) await ensureOfflineCatalogue(item, undefined, 'before-notification');
    throw error;
  } finally {
    try { await caches.delete(stagedName); }
    finally { notifyResourceChange(); }
  }
}
