import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueMaxBytes, resourceCatalogueSchema } from '../src/shared/resourceCatalogue';
import { readSourcePackFixture } from './fixtures/source-pack-regression';
vi.unmock('../src/data/runtimeResources');
const hash = 'a'.repeat(64);
const fixture = () => ({ version: 1, offline: { version: 'r1', groups: [{ id: 'future-dictionary', version: 'v1', bytes: 5, files: [{ path: '/resources/new-book.txt', bytes: 5, sha256: hash }] }] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [{ id: 'future-dictionary', version: 'v1', path: '/packs/future-v1.zip', bytes: 4, sha256: hash }] } });
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
describe('runtime resource catalogue trust boundary', () => {
  it.each([true, false])('checks a ZIP against a read-only catalogue when online is %s', async online => {
    const { inspectResourcePack } = await import('../src/data/resourcePack');
    const put = vi.fn();
    const match = vi.fn(async () => Response.json(fixture()));
    const open = vi.fn(async () => ({ put, match }));
    vi.stubGlobal('caches', { has: async () => true, open });
    vi.stubGlobal('fetch', async () => {
      if (!online) throw new TypeError('Offline');
      return Response.json(fixture());
    });
    await expect(inspectResourcePack(new Uint8Array(4))).rejects.toThrow('PACKAGE_INTEGRITY');
    expect(put).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledTimes(online ? 0 : 1);
    expect(match).toHaveBeenCalledTimes(online ? 0 : 1);
  });
  it('rechecks the Worker catalogue before installation even after a successful write', async () => {
    const { loadRuntimeResources, ensureOfflineCatalogue } = await import('../src/data/runtimeResources');
    let saved: Response | undefined;
    const put = vi.fn(async (_path: string, value: Response) => { saved = value; });
    const cache = { match: async () => saved?.clone(), put };
    vi.stubGlobal('caches', { has: async () => true, open: async () => cache });
    vi.stubGlobal('fetch', async () => Response.json(fixture()));
    const group = (await loadRuntimeResources(true)).offline.groups[0];
    expect(put).toHaveBeenCalledOnce();
    saved = undefined;
    await ensureOfflineCatalogue(group);
    expect(put).toHaveBeenCalledTimes(2);
    await ensureOfflineCatalogue(group);
    expect(put).toHaveBeenCalledTimes(2);
    const other = fixture();
    other.offline.groups[0].version = other.downloads.packs[0].version = 'v2';
    saved = Response.json(other);
    await expect(ensureOfflineCatalogue(group)).rejects.toThrow('RESOURCE_CATALOGUE_CHANGED');
    expect(await saved.json()).toEqual(other);
  });
  it('defers the tree catalogue on an empty device but still verifies packages installed later', async () => {
    const names = ['workbox-precache'];
    const origin = 'https://lingfern.test';
    const storage = {
      keys: async () => names, has: async (name: string) => names.includes(name),
      open: async () => ({
        put: async () => {},
        match: async (path: string) => path === '/offline-complete-future-dictionary-v1' ? new Response('v1') : undefined,
        keys: async () => [{ url: origin + '/resources/new-book.txt' }],
      }),
    };
    const fetcher = vi.fn(async () => Response.json(fixture()));
    vi.stubGlobal('location', { origin });
    vi.stubGlobal('caches', storage);
    vi.stubGlobal('window', { caches: storage });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: {} }) } });
    vi.stubGlobal('fetch', fetcher);
    const { installedOfflineGroups } = await import('../src/data/offline');
    expect(await installedOfflineGroups('if-stored')).toEqual(new Set());
    expect(fetcher).not.toHaveBeenCalled();
    names.push('lingfern-public-future-dictionary-v1');
    expect(await installedOfflineGroups('if-stored')).toEqual(new Set(['future-dictionary']));
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('persists the first catalogue before returning an empty installed inventory', async () => {
    const put = vi.fn<(path: string, response: Response) => Promise<void>>().mockResolvedValue(undefined);
    const cache = { keys: async () => [], has: async () => false, open: async () => ({ put }) };
    const fetcher = vi.fn(async () => Response.json(fixture()));
    vi.stubGlobal('window', { caches: cache });
    vi.stubGlobal('caches', cache);
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: vi.fn() } });
    vi.stubGlobal('fetch', fetcher);
    const { installedOfflineGroups, offlineGroups } = await import('../src/data/offline');
    expect(await installedOfflineGroups()).toEqual(new Set());
    expect(offlineGroups[0]?.id).toBe('future-dictionary');
    expect(put).toHaveBeenCalledWith('/resources/catalogue.json', expect.any(Response));
    expect(await put.mock.calls[0][1].json()).toEqual(fixture());
    expect(await installedOfflineGroups()).toEqual(new Set());
    expect(fetcher).toHaveBeenCalledOnce();
    expect(navigator.serviceWorker.getRegistration).not.toHaveBeenCalled();
  });

  it('reuses validation only for the exact built bytes and still rejects a same-length change', async () => {
    const body = JSON.stringify(fixture());
    const { resourceDigest } = await import('../src/data/resourceBytes');
    const expected = await resourceDigest(new TextEncoder().encode(body));
    vi.stubGlobal('__LINGFERN_CATALOGUE_DIGESTS__', [expected]);
    vi.stubGlobal('caches', undefined);
    const fetcher = vi.fn(async () => new Response(body));
    vi.stubGlobal('fetch', fetcher);
    const { resourceCatalogueSchema: schema } = await import('../src/shared/resourceCatalogue');
    const parse = vi.spyOn(schema, 'parse');
    try {
      const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
      expect((await module.loadRuntimeResources()).offline.groups[0].id).toBe('future-dictionary');
      expect(parse).not.toHaveBeenCalled();
      const invalid = body.replace('/resources/', '/forbidden/');
      expect(invalid).toHaveLength(body.length);
      fetcher.mockImplementation(async () => new Response(invalid));
      const current = await module.loadRuntimeResources(true);
      expect(parse).toHaveBeenCalledOnce();
      expect(current.offline.groups[0].files[0].path).toBe(fixture().offline.groups[0].files[0].path);
      fetcher.mockImplementation(async () => new Response(body.replaceAll('future-dictionary', 'another-dictionary')));
      expect((await module.loadRuntimeResources(true)).offline.groups[0].id).toBe('another-dictionary');
      expect(parse).toHaveBeenCalledTimes(2);
    } finally { parse.mockRestore(); }
  });

  it('validates network input once while retaining validation for direct application', async () => {
    vi.stubGlobal('caches', undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(fixture()))));
    const { resourceCatalogueSchema: schema } = await import('../src/shared/resourceCatalogue');
    const parse = vi.spyOn(schema, 'parse');
    try {
      const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
      await module.loadRuntimeResources(true); expect(parse).toHaveBeenCalledTimes(1);
      expect(() => module.applyRuntimeCatalogue({})).toThrow(); expect(parse).toHaveBeenCalledTimes(2);
    } finally { parse.mockRestore(); }
  });
  it('accepts future groups, rejects injection, private paths and metadata mismatch', () => {
    expect(resourceCatalogueSchema.safeParse(fixture()).success).toBe(true);
    for (const path of ['/api/x.json', '/oauth/x', '/mcp/x', '/private/x', '/users/a', '/.well-known/x', '//other.test/x', '/resources/%2e%2e/x', '/resources/../x', '/resources/a?x=1', '/resources/catalogue.json']) {
      const x = fixture(); x.offline.groups[0].files[0].path = path; expect(resourceCatalogueSchema.safeParse(x).success, path).toBe(false);
    }
    const wrong = fixture(); wrong.offline.groups[0].bytes++; expect(resourceCatalogueSchema.safeParse(wrong).success).toBe(false);
    const unknown = fixture(); unknown.downloads.packs[0].version = 'wrong'; expect(resourceCatalogueSchema.safeParse(unknown).success).toBe(false);
    const duplicate = fixture(); duplicate.offline.groups.push(duplicate.offline.groups[0]); expect(resourceCatalogueSchema.safeParse(duplicate).success).toBe(false);
    const oversized = fixture(); oversized.offline.groups[0].files[0].bytes = 25 * 1024 * 1024 + 1; expect(resourceCatalogueSchema.safeParse(oversized).success).toBe(false);
  });
  it('validates source expansion byte and skill accounting', () => {
    const source = { id: 'new-reading', topic: 'culture', title: { 'zh-Hans': '书', 'zh-Hant': '書', en: 'Book' }, skill: 'reading', bytes: 4, sha256: hash, roots: 1, passages: 1, sourceFamilies: ['future-source'], path: '/source-packs/new-reading.zip', minWords: 120, minSeconds: null, expandedBytes: 5, mediaBytes: 0, metadataBytes: 5, audioSeconds: 0 };
    const x = { ...fixture(), sources: { version: 1, packs: [source] } }; expect(resourceCatalogueSchema.safeParse(x).success).toBe(true);
    source.mediaBytes = 1; expect(resourceCatalogueSchema.safeParse(x).success).toBe(false);
  });
  it('shares fetch, preserves arrays on refresh and recovers validated cache without replacing it with bad input', async () => {
    const stored = new Map<string, Response>();
    const put = vi.fn(async (key: string, response: Response) => { stored.set(key, response.clone()); });
    vi.stubGlobal('caches', { has: async () => stored.size > 0, open: vi.fn(async () => ({ put, match: async (key: string) => stored.get(key)?.clone() })) });
    const fetcher = vi.fn(async () => new Response(JSON.stringify(fixture()), { headers: { 'Content-Type': 'application/json' } })); vi.stubGlobal('fetch', fetcher);
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    const identity = module.runtimeResources.offline.groups;
    await Promise.all([module.loadRuntimeResources(true), module.loadRuntimeResources(true)]); expect(fetcher).toHaveBeenCalledTimes(1); expect(put).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]).toEqual(['/resources/catalogue.json', { cache: 'no-cache', credentials: 'omit', redirect: 'error', signal: expect.any(AbortSignal) }]);
    const next = fixture(); next.offline.groups.push({ id: 'new-group', version: 'v2', bytes: 1, files: [{ path: '/resources/another.txt', bytes: 1, sha256: hash }] });
    fetcher.mockImplementation(async () => new Response(JSON.stringify(next))); await module.loadRuntimeResources(true);
    expect(module.runtimeResources.offline.groups).toBe(identity); expect(identity).toHaveLength(2);
    fetcher.mockImplementation(async () => new Response('x'.repeat(catalogueMaxBytes + 1))); await module.loadRuntimeResources(true); expect(put).toHaveBeenCalledTimes(2); expect(identity).toHaveLength(2);
    fetcher.mockRejectedValue(new Error('offline')); await module.loadRuntimeResources(true); expect(identity).toHaveLength(2);
  });
  it.each([
    ['unchanged', 'r1', 'await-refresh', 0],
    ['updated', 'r2', 'await-refresh', 1],
    ['evicted during revalidation', 'r1', 'verify', 1],
  ] as const)('handles a startup cache that is %s', async (_, version, mode, writes) => {
    const network = Promise.withResolvers<Response>(), fresh = fixture();
    fresh.offline.version = version;
    let installed = true;
    const put = vi.fn(), postMessage = vi.fn();
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { controller: { postMessage } } });
    vi.stubGlobal('caches', {
      has: async () => installed,
      open: async () => ({ match: async () => installed ? new Response(JSON.stringify(fixture())) : undefined, put }),
    });
    const fetcher = vi.fn(() => network.promise);
    vi.stubGlobal('fetch', fetcher);
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    const first = await module.loadRuntimeResources();
    const group = first.offline.groups[0];
    const revision = module.catalogueRevision;
    expect(first.offline.version).toBe('r1');
    if (mode === 'verify') installed = false;
    const refresh = module.loadRuntimeResources(mode);
    network.resolve(new Response(JSON.stringify(fresh)));
    await refresh;
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(first.offline.version).toBe(version);
    expect(module.catalogueRevision).toBe(version === 'r1' ? revision : revision + 1);
    if (version === 'r1') expect(first.offline.groups[0]).toBe(group);
    expect(put).toHaveBeenCalledTimes(writes);
    if (writes) {
      expect(put.mock.calls[0][0]).toBe(module.cataloguePath);
      expect(await put.mock.calls[0][1].json()).toEqual(fresh);
    }
    expect(postMessage).toHaveBeenCalledWith({ type: 'RESOURCES_CATALOGUE_UPDATED' });
  });
  it('serves cold and warm readers from the installed catalogue while mutations await the refresh', async () => {
    const cached = fixture(), fresh = fixture();
    fresh.offline.version = 'r2';
    const response = Promise.withResolvers<Response>();
    vi.stubGlobal('caches', {
      has: async () => true,
      open: async () => ({ match: async () => new Response(JSON.stringify(cached)), put: async () => {} }),
    });
    vi.stubGlobal('fetch', () => response.promise);
    const notify = vi.fn();
    vi.stubGlobal('window', { dispatchEvent: notify });
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    const refresh = module.loadRuntimeResources(true);
    const mutation = module.loadRuntimeResources('await-refresh').then(catalogue => catalogue.offline.version);
    expect((await module.loadRuntimeResources()).offline.version).toBe('r1');
    expect((await module.loadRuntimeResources()).offline.version).toBe('r1');
    response.resolve(new Response(JSON.stringify(fresh)));
    expect((await refresh).offline.version).toBe('r2'); expect(await mutation).toBe('r2');
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'lingfern-resources-installed' }));
  });
  it('shares revalidation while requiring a recoverable catalogue for online resource controls', async () => {
    let online = true, persisted = false;
    const cached = JSON.stringify(fixture());
    vi.stubGlobal('navigator', { get onLine() { return online; } });
    vi.stubGlobal('caches', {
      has: async () => persisted,
      open: async () => ({ match: async () => new Response(cached) }),
    });
    const fetcher = vi.fn(async () => new Response('', { status: 503 }));
    vi.stubGlobal('fetch', fetcher);
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    module.applyRuntimeCatalogue(fixture());
    const ordinary = module.loadRuntimeResources(true);
    await expect(module.loadRuntimeResources('verify')).rejects.toThrow('RESOURCE_CATALOGUE_HTTP');
    await expect(ordinary).resolves.toBe(module.runtimeResources);
    expect(fetcher).toHaveBeenCalledTimes(1);
    persisted = true;
    await expect(module.loadRuntimeResources('verify')).resolves.toBe(module.runtimeResources);
    persisted = false;
    online = false;
    await expect(module.loadRuntimeResources('verify')).resolves.toBe(module.runtimeResources);
  });
  it('bounds stalled requests, retries after a cold timeout and keeps a loaded catalogue without storage', async () => {
    const signal = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(signal.signal);
    try {
      vi.stubGlobal('caches', undefined);
      vi.stubGlobal('fetch', (_path: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal!.addEventListener('abort', () => reject(init.signal!.reason), { once: true });
      }));
      const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
      const pending = module.loadRuntimeResources();
      expect(timeout).toHaveBeenCalledWith(10_000);
      signal.abort(new DOMException('Timed out', 'TimeoutError'));
      await expect(pending).rejects.toMatchObject({ name: 'TypeError', message: 'RESOURCE_CATALOGUE_TIMEOUT', cause: signal.signal.reason });
      vi.stubGlobal('fetch', async () => new Response(JSON.stringify(fixture())));
      await module.loadRuntimeResources();
      vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
      expect((await module.loadRuntimeResources(true)).offline.version).toBe('r1');
    } finally { timeout.mockRestore(); }
  });
  it.each(['headers', 'body'])('retries a catalogue after an ignored timeout during %s', async phase => {
    vi.stubGlobal('caches', undefined);
    const { loadRuntimeResources } = await import('../src/data/runtimeResources');
    const deadline = new AbortController(), pending = Promise.withResolvers<Response>(), cancel = vi.fn();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(deadline.signal);
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array([123])); }, cancel });
    const read = vi.fn(async () => Response.json(fixture())).mockReturnValueOnce(pending.promise);
    vi.stubGlobal('fetch', read);
    try {
      const first = loadRuntimeResources();
      const done = expect(first).rejects.toThrow('RESOURCE_CATALOGUE_TIMEOUT');
      if (phase === 'body') {
        pending.resolve(new Response(body));
        await vi.waitFor(() => expect(body.locked).toBe(true));
      }
      deadline.abort(new DOMException('Timed out', 'TimeoutError'));
      await done;
      expect((await loadRuntimeResources()).offline.version).toBe('r1');
      if (phase === 'headers') pending.resolve(new Response(body));
      await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
      expect(body.locked).toBe(false);
      expect(read).toHaveBeenCalledTimes(2);
    } finally { timeout.mockRestore(); }
  });
  it('reads an installed community corpus after a cold catalogue timeout and still rejects invalid online metadata', async () => {
    const { loadReadingCorpus } = await import('../src/data/corpus');
    const { communityPacks } = await import('../src/data/db');
    const { installedPack } = await import('./fixtures/installedPack');
    const pack = await installedPack(readSourcePackFixture('wikipedia-reading-001'));
    const profileId = 'installed-reading-without-catalogue';
    const deadline = new AbortController(), requested = Promise.withResolvers<void>();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(deadline.signal);
    try {
      await communityPacks.put({ ...pack, profileId, state: 'ready', installedAt: new Date().toISOString() });
      vi.stubGlobal('caches', undefined);
      vi.stubGlobal('fetch', (_path: string, init: RequestInit) => new Promise((_resolve, reject) => {
        requested.resolve();
        init.signal!.addEventListener('abort', () => reject(init.signal!.reason), { once: true });
      }));
      const reading = loadReadingCorpus(profileId);
      await requested.promise;
      deadline.abort(new DOMException('Timed out', 'TimeoutError'));
      const corpus = await reading;
      const passage = corpus.records[0].passages[0];
      expect(pack.corpus!.records.find(record => record.rootId === corpus.records[0].rootId)?.passages).toContainEqual(passage);
      vi.stubGlobal('fetch', async () => new Response('{}'));
      await expect(loadReadingCorpus(profileId)).rejects.toMatchObject({ name: 'ZodError' });
    } finally {
      timeout.mockRestore();
      await communityPacks.where('profileId').equals(profileId).delete();
    }
  });
  it('does not install anything or accept an uncached oversized or invalid catalogue', async () => {
    vi.stubGlobal('caches', undefined); vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    await expect(module.loadRuntimeResources(true)).rejects.toThrow(); expect(module.runtimeResources.offline.groups).toEqual([]);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { headers: { 'Content-Length': String(catalogueMaxBytes + 1) } })));
    await expect(module.loadRuntimeResources(true)).rejects.toThrow('RESOURCE_CATALOGUE_SIZE');
  });
  it('requires a complete catalogue even when a partial response contains valid JSON', async () => {
    const { readCatalogue } = await import('../src/data/catalogueReader');
    const data = fixture();
    const body = JSON.stringify(data);
    const length = new TextEncoder().encode(body).length;
    await expect(readCatalogue(new Response(body, { status: 206 }))).rejects.toThrow('RESOURCE_CATALOGUE_HTTP');
    for (const bytes of [length - 1, length + 1]) {
      const headers = { 'Content-Length': String(bytes) };
      await expect(readCatalogue(new Response(body, { headers }))).rejects.toThrow('RESOURCE_CATALOGUE_SIZE');
    }
    const headers = { 'Content-Length': '100', 'Content-Encoding': 'gzip' };
    await expect(readCatalogue(new Response(body, { headers }))).resolves.toEqual(data);
  });
  it.each(['open', 'put', 'notify'])('keeps a validated network catalogue when cache %s fails', async phase => {
    const previous = fixture(), next = fixture();
    next.offline.version = 'r2';
    const failure = () => { throw new DOMException('Storage unavailable', 'QuotaExceededError'); };
    const cache = { put: vi.fn(async () => { if (phase === 'put') failure(); }), match: vi.fn(async () => new Response(JSON.stringify(previous))) };
    vi.stubGlobal('caches', { open: vi.fn(async () => { if (phase === 'open') failure(); return cache; }) });
    vi.stubGlobal('navigator', { serviceWorker: { controller: { postMessage: () => { if (phase === 'notify') failure(); } } } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(next))));
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    expect((await module.loadRuntimeResources(true)).offline.version).toBe('r2');
    expect(cache.match).not.toHaveBeenCalled();
  });
  it.each(['download', 'ZIP'])('requires a recoverable Worker catalogue before publishing a %s after a failed write', async method => {
    const { catalogueCacheName, cataloguePath, loadRuntimeResources } = await import('../src/data/runtimeResources');
    const { installOfflineResources, offlineCacheName, offlineGroupReady } = await import('../src/data/offline');
    const { installResourcePack } = await import('../src/data/installImportedPack');
    const { resourceDigest } = await import('../src/data/resourceBytes');
    const data = fixture(), [group] = data.offline.groups, [file] = group.files;
    const body = new TextEncoder().encode('hello');
    file.sha256 = await resourceDigest(body);
    const origin = 'https://lingfern.test', stores = new Map<string, Map<string, Response>>();
    const quota = new DOMException('No space', 'QuotaExceededError');
    let full = true;
    const storage = {
      has: async (name: string) => stores.has(name),
      delete: async (name: string) => stores.delete(name),
      open: async (name: string) => {
        const entries = stores.get(name) ?? new Map<string, Response>();
        stores.set(name, entries);
        return {
          match: async (path: string) => entries.get(path)?.clone(),
          keys: async () => [...entries.keys()].map(path => new Request(new URL(path, origin))),
          put: async (path: string, response: Response) => {
            if (path === cataloguePath && full) throw quota;
            entries.set(path, response.clone());
          },
        };
      },
    };
    const postMessage = vi.fn(), registration = { active: { state: 'activated' } };
    vi.stubGlobal('location', { origin });
    vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() });
    vi.stubGlobal('caches', storage);
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { controller: { postMessage },
      getRegistration: async () => registration, ready: Promise.resolve(registration) } });
    vi.stubGlobal('fetch', vi.fn(async (path: string) => path === cataloguePath ? Response.json(data)
      : Object.defineProperty(new Response(body), 'type', { value: 'basic' })));
    const install = () => method === 'download'
      ? installOfflineResources(group.id, () => {}, new AbortController().signal)
      : installResourcePack({ id: group.id, version: group.version, files: { [file.path.slice(1)]: body } });
    expect(await loadRuntimeResources('verify')).toEqual(data);
    await expect(install()).rejects.toBe(quota);
    expect(stores.has(offlineCacheName(group))).toBe(false);
    expect(fetch).toHaveBeenCalledOnce();
    full = false;
    const other = fixture(), catalogue = stores.get(catalogueCacheName)!;
    other.offline.version = 'r2';
    other.offline.groups[0].version = other.downloads.packs[0].version = 'v2';
    catalogue.set(cataloguePath, Response.json(other));
    await expect(install()).rejects.toThrow('RESOURCE_CATALOGUE_CHANGED');
    expect(await catalogue.get(cataloguePath)!.clone().json()).toEqual(other);
    expect(stores.has(offlineCacheName(group))).toBe(false);
    catalogue.delete(cataloguePath);
    await install();
    expect(await offlineGroupReady(group)).toBe(true);
    expect(await stores.get(catalogueCacheName)?.get(cataloguePath)?.json()).toEqual(data);
    expect(postMessage).toHaveBeenCalledWith({ type: 'RESOURCES_CATALOGUE_UPDATED' });
  });
  it('uses a compatible stored group without replacing another tab’s catalogue when storage is full', async () => {
    const saved = fixture(), data = fixture();
    saved.offline.version = 'another-edition';
    const put = vi.fn(async () => { throw new DOMException('No space', 'QuotaExceededError'); });
    const request = vi.fn(async (_name: string, _options: unknown, work: () => Promise<void>) => work());
    vi.stubGlobal('navigator', { locks: { request } });
    vi.stubGlobal('caches', { open: async () => ({ match: async () => Response.json(saved), put }) });
    vi.stubGlobal('fetch', async () => Response.json(data));
    const { loadRuntimeResources, ensureOfflineCatalogue, catalogueCacheName } = await import('../src/data/runtimeResources');
    const current = await loadRuntimeResources(true);
    await ensureOfflineCatalogue(current.offline.groups[0]);
    expect(put).toHaveBeenCalledOnce();
    expect(request.mock.calls.map(([name]) => name)).toEqual([catalogueCacheName, catalogueCacheName]);
  });
  it.each([
    [{ status: 503 }, 'RESOURCE_CATALOGUE_HTTP'],
    [{ headers: { 'Content-Type': 'text/html' } }, 'RESOURCE_CATALOGUE_HTTP'],
    [{ headers: { 'Content-Length': String(catalogueMaxBytes + 1) } }, 'RESOURCE_CATALOGUE_SIZE'],
    [{ headers: { 'Content-Length': 'invalid' } }, 'RESOURCE_CATALOGUE_SIZE'],
  ] as const)('cancels a rejected catalogue response before reading its body: %j', async (init, error) => {
    const cancel = vi.fn();
    vi.stubGlobal('caches', undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream({ cancel }), init)));
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    await expect(module.loadRuntimeResources(true)).rejects.toThrow(error);
    expect(cancel).toHaveBeenCalledTimes(1);
  });
  it('cancels a foreign-origin response without hiding its validation error', async () => {
    const cancel = vi.fn(() => { throw new Error('cancel failed'); });
    const response = new Response(new ReadableStream({ cancel }));
    Object.defineProperty(response, 'url', { value: 'https://other.test/resources/catalogue.json' });
    vi.stubGlobal('location', { origin: 'https://lingfern.com' });
    vi.stubGlobal('caches', undefined);
    vi.stubGlobal('fetch', vi.fn(async () => response));
    const module = await vi.importActual<typeof import('../src/data/runtimeResources')>('../src/data/runtimeResources');
    await expect(module.loadRuntimeResources(true)).rejects.toThrow('RESOURCE_CATALOGUE_ORIGIN');
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
