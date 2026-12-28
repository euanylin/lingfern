import Dexie from 'dexie';
import { afterEach, expect, it, vi } from 'vitest';
import { communityPacks, db } from '../src/data/db';
import { mutateResourceCache } from '../src/data/resourceMutation';
import { communityDictionary, communityDictionaryTerms } from '../src/data/communityInstall';
import { offlineCacheName, offlineGroups, offlineGroupReady, offlineInventory, offlineMarker, removeOfflineResources, storedOfflineGroups } from '../src/data/offline';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('lists each cache once per Library scan and rechecks interrupted or incomplete groups', async () => {
  const origin = 'https://lingfern.test';
  const groups = new Map(offlineGroups.map(item => [offlineCacheName(item), item]));
  const [partial, unmarked] = offlineGroups;
  let complete = false;
  const worker = vi.fn(async () => ({ active: {} }));
  const list = vi.fn(async () => [...groups.keys()]);
  const files = vi.fn(async (item: typeof partial) => item.files.slice(0, !complete && item === partial ? -1 : undefined)
    .map(file => ({ url: new URL(file.path, origin).href })));
  const cache = {
    keys: list, has: async (name: string) => groups.has(name),
    open: async (name: string) => {
      const item = groups.get(name)!;
      return {
        match: async (path: string) => path === offlineMarker(item) && (complete || item !== unmarked) ? new Response(item.version) : undefined,
        keys: () => files(item),
      };
    },
    match: async () => undefined,
  };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('caches', cache);
  vi.stubGlobal('window', { caches: cache });
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: worker } });
  const first = await offlineInventory();
  expect(list).toHaveBeenCalledTimes(1);
  expect(worker).toHaveBeenCalledTimes(1);
  expect(files).toHaveBeenCalledTimes(groups.size);
  expect(first.installed).toEqual(new Set(offlineGroups.slice(2).map(item => item.id)));
  expect(first.stored).toEqual(new Set(offlineGroups.map(item => item.id)));
  complete = true;
  expect((await offlineInventory()).installed).toEqual(first.stored);
  expect(files).toHaveBeenCalledTimes(2 * groups.size);
});

it('notifies observers of a failed batch only after its other cache removals finish', async () => {
  const [first, second] = offlineGroups, order: string[] = [];
  const cache = {
    keys: async () => [],
    delete: async (name: string) => {
      if (name === offlineCacheName(first)) throw new Error('DELETE_FAILED');
      await new Promise(resolve => setTimeout(resolve, 5));
      order.push('removed');
      return true;
    },
    has: async () => false,
  };
  vi.stubGlobal('caches', cache);
  vi.stubGlobal('window', { caches: cache, dispatchEvent: () => order.push('notified') });
  vi.stubGlobal('navigator', { locks: { request: (_name: string, _options: LockOptions, work: () => Promise<void>) => work() } });
  await expect(removeOfflineResources([first.id, second.id])).rejects.toThrow('DELETE_FAILED');
  expect(order).toEqual(['removed', 'notified']);
});

it('removes reusable older versions before the current one and preserves another group with a matching prefix', async () => {
  const item = offlineGroups.find(group => group.id === 'corpus')!;
  const current = offlineCacheName(item), older = 'lingfern-public-corpus-v1', other = 'lingfern-public-corpus-open-reading-v1';
  const names = new Set([current, older, other, current + '-staged-123']);
  const removed: string[] = [];
  const cache = {
    keys: async () => [...names],
    open: async (name: string) => {
      expect(name).toBe(current);
      return { keys: async () => [new Request('https://lingfern.test/unrelated.txt')] };
    },
    match: async (path: string, { cacheName }: MultiCacheQueryOptions) =>
      (cacheName === older && path === '/offline-complete-corpus-v1' || cacheName === other && path === '/offline-complete-corpus-open-reading-v1')
        ? new Response('v1') : undefined,
    delete: async (name: string) => { removed.push(name); return names.delete(name); },
    has: async (name: string) => names.has(name),
  };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('caches', cache);
  vi.stubGlobal('window', { caches: cache, dispatchEvent: vi.fn() });
  vi.stubGlobal('navigator', { locks: { request: (_name: string, _options: LockOptions, work: () => Promise<void>) => work() } });
  expect((await storedOfflineGroups()).retained).toEqual(new Set([item.id, 'corpus-open-reading']));
  await removeOfflineResources(item.id);
  expect((await storedOfflineGroups()).retained).toEqual(new Set(['corpus-open-reading']));
  expect(removed).toEqual([older, current]);
  expect([...names]).toEqual([other, current + '-staged-123']);
});

it('uses the browser cache lock and passes cancellation through without running rejected work', async () => {
  const controller = new AbortController(), work = vi.fn(async () => true);
  const request = vi.fn(async (_name: string, options: LockOptions) => { controller.abort(); options.signal!.throwIfAborted(); });
  vi.stubGlobal('navigator', { locks: { request } });
  await expect(mutateResourceCache('lingfern-resource-test', work, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(request).toHaveBeenCalledWith('lingfern-resource-test', { signal: controller.signal }, expect.any(Function));
  expect(work).not.toHaveBeenCalled();
});

it('serializes fallback mutations across independent IndexedDB connections and cancels queued work', async () => {
  vi.stubGlobal('navigator', {});
  await mutateResourceCache('lingfern-resource-test', async () => {});
  const other = new Dexie('lingfern-resource-mutations'); await other.open();
  let release!: () => void, reached!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; }), entered = new Promise<void>(resolve => { reached = resolve; });
  const first = other.transaction('rw', other.table('locks'), async () => { await other.table('locks').get('lingfern-resource-test'); reached(); await Dexie.waitFor(gate, Infinity); });
  await entered;
  const controller = new AbortController(), work = vi.fn(async () => true);
  const second = mutateResourceCache('lingfern-resource-test', work, controller.signal).catch(error => error);
  try {
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(work).not.toHaveBeenCalled();
    controller.abort(); release(); await first;
    expect(await second).toMatchObject({ name: 'AbortError' });
    expect(work).not.toHaveBeenCalled();
    expect(await mutateResourceCache('lingfern-resource-test', async () => 'recovered')).toBe('recovered');
  } finally { release(); await first; other.close(); }
});

it('allows main-database answer coordination while a fallback cache mutation is held', async () => {
  vi.stubGlobal('navigator', {});
  let release!: () => void, reached!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; }), entered = new Promise<void>(resolve => { reached = resolve; });
  const held = mutateResourceCache('lingfern-resource-test', async () => { reached(); await gate; });
  const profileId = 'resource-mutation-answer-coordination';
  try {
    await entered;
    await db.transaction('rw', db.table('syncClocks'), async () => {
      await db.table('syncClocks').put({ profileId, deviceId: 'synthetic-device', counter: 1 });
    });
    expect((await db.table('syncClocks').get(profileId)).counter).toBe(1);
  } finally { release(); await held; await db.table('syncClocks').delete(profileId); }
});

it('prevents late fallback work from mutating state after its IndexedDB transaction aborts', async () => {
  vi.stubGlobal('navigator', {});
  let release!: () => void, reached!: () => void, transaction!: IDBTransaction;
  const original = IDBDatabase.prototype.transaction;
  vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function(this: IDBDatabase, ...args: Parameters<IDBDatabase['transaction']>) {
    const current = Reflect.apply(original, this, args) as IDBTransaction;
    if (this.name === 'lingfern-resource-mutations' && current.mode === 'readwrite') transaction = current;
    return current;
  });
  const gate = new Promise<void>(resolve => { release = resolve; }), entered = new Promise<void>(resolve => { reached = resolve; });
  const cleanup = vi.fn();
  let late!: Promise<void>;
  const first = mutateResourceCache('lingfern-resource-test', async assertActive => {
    reached();
    late = gate.then(() => { assertActive(); cleanup(); });
    await late;
  }).catch(error => error);
  await entered;
  transaction.abort();
  expect(await Dexie.ignoreTransaction(() => mutateResourceCache('lingfern-resource-test', async () => 'success'))).toBe('success');
  release();
  await expect(late).rejects.toThrow('RESOURCE_MUTATION_ABORTED');
  expect(await first).toBeInstanceOf(Error);
  expect(cleanup).not.toHaveBeenCalled();
});

it('keeps dictionary output while excluding empty, staged and other-profile packages', async () => {
  const profileId = 'isolated-community-dictionary';
  const entry = { term: 'Apple', definition: 'A fruit.', example: 'I ate an apple.', sourceId: 'fruit' };
  const record = (hash: string, dictionary?: typeof entry[], state: 'ready' | 'staged' = 'ready', profile = profileId) => ({ profileId: profile, hash, id: hash, lessons: [], sources: [], dictionary, state, installedAt: new Date().toISOString() });
  await communityPacks.bulkPut([
    record('undefined'), record('empty', []), record('mixed', [entry, { ...entry, term: 'Banana' }]),
    record('staged', [entry], 'staged'), record('foreign', [entry], 'ready', 'other-dictionary-profile'),
  ]);
  try {
    expect(await communityDictionary(profileId, '  apple  ')).toEqual([{ ...entry, source: 'mixed' }]);
    expect(await communityDictionaryTerms(profileId)).toEqual(['apple', 'banana']);
    expect(await communityDictionary(profileId, '')).toEqual([]);
  } finally { await communityPacks.where('profileId').anyOf([profileId, 'other-dictionary-profile']).delete(); }
});


it.each(['damaged', 'missing'])('allows freeing a current package with a %s marker without marking it ready', async state => {
  const item = offlineGroups.find(group => group.id === 'corpus')!;
  const name = offlineCacheName(item), marker = offlineMarker(item), origin = 'https://lingfern.test';
  const names = new Set([name, name + '-staged-123']);
  const cache = {
    keys: async () => [...names],
    match: async (path: string, options?: MultiCacheQueryOptions) =>
      state === 'damaged' && path === marker && options?.cacheName === name && names.has(name) ? new Response('damaged') : undefined,
    open: async () => ({
      match: (path: string) => cache.match(path, { cacheName: name }),
      keys: async () => [new Request(new URL(item.files[0].path, origin))],
    }),
    has: async (value: string) => names.has(value),
    delete: async (value: string) => names.delete(value),
  };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('caches', cache);
  vi.stubGlobal('window', { caches: cache, dispatchEvent: vi.fn() });
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: {} }) }, locks: { request: (_name: string, _options: LockOptions, work: () => Promise<void>) => work() } });
  expect(await offlineGroupReady(item)).toBe(false);
  expect(await storedOfflineGroups()).toEqual({ stored: new Set([item.id]), retained: new Set() });
  await removeOfflineResources(item.id);
  expect(await storedOfflineGroups()).toEqual({ stored: new Set(), retained: new Set() });
  expect([...names]).toEqual([name + '-staged-123']);
});

it('recognizes only complete, compatible parser installs and keeps their old cache keys', async () => {
  const origin = 'https://lingfern.test';
  const group = offlineGroups.find(item => item.id === 'tree-constituency')!;
  const prior = { ...group, version: '06efae56c0c6974b' };
  let version = prior.version, complete = true;
  const cache = {
    keys: async () => [offlineCacheName(prior)],
    has: async (name: string) => name === offlineCacheName(prior),
    match: async (path: string) => path === offlineMarker(prior) ? new Response(version) : undefined,
    open: async () => ({
      match: cache.match,
      keys: async () => prior.files.filter(file => complete || !file.path.endsWith('.wasm'))
        .map(file => ({ url: new URL(file.path, origin).href })),
    }),
  };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('window', { caches: cache });
  vi.stubGlobal('caches', cache);
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: {} }) } });
  expect(await offlineGroupReady(group)).toBe(true);
  expect((await offlineInventory()).installed).toEqual(new Set([group.id]));
  expect(await offlineGroupReady({ ...group, version: 'future' })).toBe(false);
  version = 'bad-marker';
  expect(await offlineGroupReady(group)).toBe(false);
  version = prior.version;
  complete = false;
  expect(await offlineGroupReady(group)).toBe(false);
  expect((await offlineInventory()).installed.size).toBe(0);
});
