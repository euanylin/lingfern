import { afterEach, expect, it, vi } from 'vitest';

vi.unmock('../src/data/runtimeResources');
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

const cases = ['download', 'ZIP'].flatMap(method => [true, false].flatMap(locks =>
  ['replacement', 'unrelated', 'eviction', 'cancelled', 'shrink', ...(method === 'download' ? ['staged', 'quota'] : []),
    ...(method === 'download' && locks ? ['queued'] : [])]
    .map(change => ({ method, locks, change }))));

it.each(cases)('checks the Worker catalogue for $method ($change, Web Locks $locks)', async ({ method, locks, change }) => {
  const { applyRuntimeCatalogue, catalogueCacheName, cataloguePath } = await import('../src/data/runtimeResources');
  const { installOfflineResources, offlineCacheName, offlineGroupReady, offlineMarker } = await import('../src/data/offline');
  const { installImportedPack } = await import('../src/data/installImportedPack');
  const { resourceDigest } = await import('../src/data/resourceBytes');
  const bytes = new TextEncoder().encode('hello');
  const file = { path: '/resources/book.txt', bytes: bytes.length, sha256: await resourceDigest(bytes) };
  const group = { id: 'book', version: 'v1', bytes: bytes.length, files: [file] };
  const data = { version: 1, offline: { version: 'r1', groups: [group] },
    sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] } };
  applyRuntimeCatalogue(data);
  const peer = structuredClone(data);
  peer.offline.version = 'r2';
  const replaced = ['replacement', 'cancelled', 'queued', 'shrink'].includes(change);
  if (change === 'shrink') peer.offline.groups.length = 0;
  else if (replaced) {
    peer.offline.groups[0].version = 'v2';
    peer.offline.groups[0].files[0].sha256 = await resourceDigest('world');
  } else peer.offline.groups.push({ ...group, id: 'other', files: [{ ...file, path: '/resources/other.txt' }] });

  const name = offlineCacheName(group), marker = offlineMarker(group);
  const origin = 'https://lingfern.test', controller = new AbortController();
  const index = new Map([[cataloguePath, Response.json(data)]]);
  const stores = new Map([[catalogueCacheName, index]]);
  const storage = {
    has: async (key: string) => stores.has(key),
    keys: async () => [...stores.keys()],
    match: async (path: string, { cacheName }: MultiCacheQueryOptions) => stores.get(cacheName!)?.get(path)?.clone(),
    delete: async (key: string) => stores.delete(key),
    open: async (key: string) => {
      const cache = stores.get(key) ?? new Map<string, Response>();
      stores.set(key, cache);
      return {
        keys: async () => [...cache.keys()].map(path => new Request(new URL(path, origin))),
        match: async (path: string) => {
          if (change === 'staged' && key.startsWith(name + '-staged-')) controller.abort();
          return cache.get(path)?.clone();
        },
        put: async (path: string, response: Response) => {
          if (change === 'quota' && key === name) throw new DOMException('Full', 'QuotaExceededError');
          cache.set(path, response.clone());
          if (key !== name || path !== marker) return;
          // Another tab changes only persistent storage, never this page's arrays.
          if (change === 'eviction') index.delete(cataloguePath);
          else index.set(cataloguePath, Response.json(peer));
          if (change === 'cancelled') controller.abort();
        },
      };
    },
  };
  const active = new Set<string>(), postMessage = vi.fn(), dispatchEvent = vi.fn();
  const request = async (key: string, options: LockOptions, work: (lock: object) => Promise<unknown>) => {
    options.signal?.throwIfAborted();
    if (active.has(key) || key === catalogueCacheName && active.has(name)) throw Error('Nested resource lock');
    if (change === 'queued' && key === name + ':download') index.set(cataloguePath, Response.json(peer));
    active.add(key);
    try { return await work({}); } finally { active.delete(key); }
  };
  const registration = { active: { state: 'activated' } };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('window', { caches: storage, dispatchEvent });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { locks: locks ? { request } : undefined, serviceWorker: {
    controller: { postMessage }, ready: Promise.resolve(registration), getRegistration: async () => registration,
  } });
  const fetcher = vi.fn(async () => Object.defineProperty(new Response(bytes), 'type', { value: 'basic' }));
  vi.stubGlobal('fetch', fetcher);
  const result = method === 'download' ? installOfflineResources(group.id, () => {}, controller.signal)
    : installImportedPack({ kind: 'resource', pack: { id: group.id, version: group.version, files: { [file.path.slice(1)]: bytes } } }, 'test', controller.signal);
  if (change === 'staged' || change === 'quota') {
    const failure = await result.catch(error => error);
    expect(failure).toBeInstanceOf(DOMException);
    expect(failure.name).toBe(change === 'quota' ? 'QuotaExceededError' : 'AbortError');
    expect(stores.get(name)?.size ?? 0).toBe(0);
    expect([...stores.keys()].some(key => key.startsWith(name + '-staged-'))).toBe(false);
    expect(active.size).toBe(0);
    return;
  }
  if (replaced) await expect(result).rejects.toThrow('RESOURCE_CATALOGUE_CHANGED');
  else expect(await result).toBe(method === 'download' ? true : undefined);
  expect(active.size).toBe(0);
  expect(await offlineGroupReady(group.id)).toBe(!replaced);
  expect(await index.get(cataloguePath)?.clone().json()).toEqual(change === 'eviction' ? data : peer);
  if (change === 'queued') {
    expect(fetcher).not.toHaveBeenCalled();
    expect(stores.has(name)).toBe(false);
    return;
  }
  expect(await stores.get(name)?.get(marker)?.clone().text()).toBe(group.version);
  expect(await stores.get(name)?.get(file.path)?.clone().text()).toBe('hello');
  if (change === 'cancelled') {
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'lingfern-resources-installed' }));
  }
  if (replaced || change === 'eviction') expect(postMessage).toHaveBeenCalledWith({ type: 'RESOURCES_CATALOGUE_UPDATED' });
});

it('does not remove a replacement that reused a confirmed resource ID', async () => {
  const resources = await import('../src/data/runtimeResources');
  const { removeOfflineResources } = await import('../src/data/offline');
  const { removeSourcePack } = await import('../src/data/sourcePacks');
  const catalogue = (version: string) => ({
    version: 1, downloads: { version: 1, packs: [] },
    offline: { version, groups: [{ id: 'book', version, bytes: 1,
      files: [{ path: '/resources/book.txt', bytes: 1, sha256: version.repeat(64) }] }] },
    sources: { version: 1, packs: [{ id: 'topic', topic: 'books', title: { en: 'Book', 'zh-Hans': '书', 'zh-Hant': '書' },
      skill: 'reading', bytes: 1, sha256: version.repeat(64), roots: 1, passages: 1, sourceFamilies: ['test'],
      path: '/source-packs/book.zip', minWords: 1, minSeconds: null, expandedBytes: 1, metadataBytes: 1, mediaBytes: 0, audioSeconds: 0 }] },
  });
  resources.applyRuntimeCatalogue(catalogue('a'));
  const revision = resources.catalogueRevision;
  const remove = vi.fn();
  vi.stubGlobal('caches', { delete: remove, keys: async () => [], has: async () => false });
  vi.stubGlobal('window', { caches, dispatchEvent: vi.fn() });
  const book = removeOfflineResources('book', revision);
  const topic = removeSourcePack('topic', 'synthetic', revision);
  resources.applyRuntimeCatalogue(catalogue('b'));
  await Promise.all([book, topic].map(task => expect(task).rejects.toThrow('RESOURCE_CATALOGUE_CHANGED')));
  expect(remove).not.toHaveBeenCalled();
});

it('cancels each installer without cancelling a background catalogue refresh shared with History', async () => {
  const { loadRuntimeResources, cataloguePath } = await import('../src/data/runtimeResources');
  const { installOfflineResources } = await import('../src/data/offline');
  const { installImportedPack } = await import('../src/data/installImportedPack');
  const { installSourcePack } = await import('../src/data/sourcePacks');
  const file = { path: '/audio/sample.mp3', bytes: 1, sha256: '1'.repeat(64) };
  const group = { id: 'audio-b1', version: 'v1', bytes: 1, files: [file] };
  const pack = {
    id: 'reading-one', topic: 'example', title: { 'zh-Hans': 'A', 'zh-Hant': 'A', en: 'A' },
    skill: 'reading', bytes: 1, sha256: '2'.repeat(64), roots: 1, passages: 1, sourceFamilies: ['voa'],
    path: '/source-packs/reading-one.zip', minWords: 1, minSeconds: null, expandedBytes: 1,
    mediaBytes: 0, metadataBytes: 1, audioSeconds: 0,
  };
  const data = { version: 1, offline: { version: 'r1', groups: [group] },
    sources: { version: 1, packs: [pack] }, downloads: { version: 1, packs: [] } };
  const storage = { has: async () => true, open: async () => ({ match: async () => Response.json(data) }) };
  vi.stubGlobal('window', { caches: storage });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { onLine: true });
  let release!: () => void;
  const deferred = new Promise<void>(resolve => { release = resolve; });
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () => {
    await deferred;
    return Response.json(data);
  });
  vi.stubGlobal('fetch', fetcher);
  await loadRuntimeResources();
  const shared = loadRuntimeResources('await-refresh');
  const controller = new AbortController();
  const installs = [
    installOfflineResources(group.id, () => {}, controller.signal),
    installSourcePack(pack.sha256, 'test', controller.signal),
    installImportedPack({ kind: 'resource', pack: {
      id: group.id, version: group.version, files: { 'audio/sample.mp3': new Uint8Array([1]) },
    } }, 'test', controller.signal),
  ];
  const result = vi.fn();
  const settled = Promise.allSettled(installs).then(result);
  try {
    controller.abort();
    await vi.waitFor(() => expect(result).toHaveBeenCalledOnce());
    expect(result.mock.calls[0][0]).toMatchObject(installs.map(() => ({ status: 'rejected', reason: { name: 'AbortError' } })));
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0][0]).toBe(cataloguePath);
    expect(fetcher.mock.calls[0][1].signal?.aborted).toBe(false);
  } finally {
    release();
    await Promise.all([shared, settled]);
  }
});
