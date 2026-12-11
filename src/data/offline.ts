import { readResourceBytes } from './resourceBytes';
import { loadRuntimeResources, runtimeResources } from './runtimeResources';
import { notifyResourceChange, removeResources } from './resourceChanges';
import { mutateResourceCache } from './resourceMutation';
import { completedOfflineMarker, previousOfflineCaches } from '../shared/resourceCatalogue';

export const offlineGroups = runtimeResources.offline.groups;
type OfflineGroup = (typeof offlineGroups)[number];
const group = (id: string | OfflineGroup) => typeof id === 'string' ? offlineGroups.find(item => item.id === id) : id;
export const offlineCacheName = (id: string | OfflineGroup) => {
  const item = group(id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  return `lingfern-public-${item.id}-${item.version}`;
};
export const offlineMarker = (id: string | OfflineGroup) => {
  const item = group(id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  return `/offline-complete-${item.id}-${item.version}`;
};

export async function waitForOfflineWorker(signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!('serviceWorker' in navigator)) throw new Error('UNSUPPORTED');
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    const registration = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, reject) => {
      // A first install validates and caches the offline application before activation.
      timeout = setTimeout(() => reject(new Error('WORKER_START_TIMEOUT')), 60_000);
      abort = () => reject(signal?.reason);
      signal?.addEventListener('abort', abort, { once: true });
    })]);
    signal?.throwIfAborted();
    if (!registration.active) throw new Error('UNSUPPORTED');
  } finally { clearTimeout(timeout); if (abort) signal?.removeEventListener('abort', abort); }
}

export async function offlineGroupReady(id: string | OfflineGroup) {
  const item = group(id);
  if (!item || !('caches' in window) || !('serviceWorker' in navigator) || !(await navigator.serviceWorker.getRegistration('/'))?.active) return false;
  const name = offlineCacheName(item);
  if (!await caches.has(name)) return false;
  const cache = await caches.open(name);
  if (!await completedOfflineMarker(await cache.match(offlineMarker(item)), item.version)) return false;
  const ready = await cachedFilesPresent(cache, item.files.map(file => file.path));
  return ready && group(item.id)?.version === item.version;
}

export async function cachedFilesPresent(cache: Cache, paths: readonly string[]) {
  // Installers store canonical GET URLs without Vary; avoid opening every media body.
  const urls = new Set((await cache.keys()).map(request => request.url));
  return paths.every(path => urls.has(new URL(path, location.origin).href));
}

export async function installedOfflineGroups() {
  await loadRuntimeResources();
  const states = await Promise.all(offlineGroups.map(async item => [item.id, await offlineGroupReady(item.id)] as const));
  return new Set(states.filter(([, ready]) => ready).map(([id]) => id));
}

// Report reclaimable storage separately from install/availability state.
export async function storedOfflineGroups() {
  await loadRuntimeResources();
  const stored = new Set<string>(), retained = new Set<string>();
  if (!('caches' in window)) return { stored, retained };
  const names = await caches.keys(), existing = new Set(names);
  await Promise.all(offlineGroups.map(async item => {
    const cacheName = offlineCacheName(item);
    // A corrupt marker is not proof of readiness, but the exact key plus a
    // manifest-owned file identify a current package that can still be freed.
    if (existing.has(cacheName) && await caches.match(offlineMarker(item), { cacheName })) {
      const cache = await caches.open(cacheName);
      const urls = new Set((await cache.keys()).map(request => request.url));
      if (item.files.some(file => urls.has(new URL(file.path, location.origin).href))) stored.add(item.id);
    }
    const previous = await previousOfflineCaches(item, names).next();
    if (!previous.done) { retained.add(item.id); stored.add(item.id); }
  }));
  return { stored, retained };
}

export async function removeOfflineResources(ids: string | string[]) {
  await loadRuntimeResources('await-refresh');
  const selected = [...new Set(typeof ids === 'string' ? [ids] : ids)].map(id => {
    const item = group(id);
    if (!item) throw new Error('UNKNOWN_PACKAGE');
    return item;
  });
  if (!('caches' in window)) throw new Error('UNSUPPORTED');
  const names = await caches.keys();
  const remove = (name: string) => mutateResourceCache(name, async assertActive => {
    assertActive();
    await caches.delete(name);
    if (await caches.has(name)) throw new Error('REMOVE_FAILED');
  });
  await removeResources(selected, async item => {
    for await (const old of previousOfflineCaches(item, names)) await remove(old);
    await remove(offlineCacheName(item));
  });
}

export async function installOfflineResources(id: string, onProgress: (bytes: number) => void, signal: AbortSignal) {
  await loadRuntimeResources('await-refresh');
  const item = group(id);
  if (!item) throw new Error('UNKNOWN_PACKAGE');
  if (!('caches' in window) || !crypto.subtle) throw new Error('UNSUPPORTED');
  await waitForOfflineWorker(signal);
  await navigator.storage?.persist?.().catch(() => false);
  const ready = await offlineGroupReady(item);
  signal.throwIfAborted();
  if (ready) return true;
  const name = offlineCacheName(item), stagedName = `${name}-staged-${crypto.randomUUID()}`;
  const cache = await caches.open(stagedName);
  let completed = 0;
  try {
    for (const file of item.files) {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      const response = await fetch(`${file.path}?offline-install=${item.version}`, { cache: 'no-store', credentials: 'omit', redirect: 'error', signal });
      const type = response.headers.get('content-type') ?? '';
      if (response.status !== 200 || response.type !== 'basic' || response.url && new URL(response.url).origin !== location.origin || /text\/html/i.test(type) || (file.path.endsWith('.json') && !/json/i.test(type)) || (file.path.endsWith('.mp3') && !/audio\//i.test(type))) {
        await response.body?.cancel().catch(() => {});
        throw new Error(`HTTP_OR_TYPE:${file.path}`);
      }
      if (!response.body) throw new Error(`NO_BODY:${file.path}`);
      const body = await readResourceBytes(response.body, file.bytes, `SIZE:${file.path}`, bytes => onProgress(completed + bytes));
      const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body.buffer))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (digest !== file.sha256) throw new Error(`HASH:${file.path}`);
      await cache.put(file.path, new Response(body.buffer, { headers: { 'Content-Type': type, 'Content-Length': String(body.byteLength) } }));
      completed += body.byteLength; onProgress(completed);
    }
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    const complete = await mutateResourceCache(name, async assertActive => {
      const ready = await offlineGroupReady(item);
      signal.throwIfAborted(); assertActive();
      if (ready) return true;
      const destination = await caches.open(name);
      for (const file of item.files) {
        signal.throwIfAborted(); assertActive();
        const response = await cache.match(file.path);
        if (!response) throw new Error('INCOMPLETE_PACKAGE');
        assertActive(); await destination.put(file.path, response);
      }
      signal.throwIfAborted(); assertActive();
      await destination.put(offlineMarker(item), new Response(item.version));
      signal.throwIfAborted(); assertActive();
      const complete = await offlineGroupReady(item);
      signal.throwIfAborted(); assertActive();
      return complete;
    }, signal);
    notifyResourceChange();
    return complete;
  } catch (error) {
    notifyResourceChange();
    throw error;
  } finally { await caches.delete(stagedName); }
}
