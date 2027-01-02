import { expect, it, vi } from 'vitest';
import { cachedFilesPresent, offlineCacheName, offlineGroupReady, offlineGroups, offlineInventory, offlineMarker, waitForOfflineWorker } from '../src/data/offline';
import { communityCacheName, communityPackageReady, communityMarker, installCommunityPack } from '../src/data/communityInstall';
import { communityPacks } from '../src/data/db';
import { installImportedPack } from '../src/data/installImportedPack';
import { lessonSchema } from '../src/shared/content';
import { withStoredCatalogue } from './fixtures/installedPack';
import listening from './fixtures/content/a1-listening.json';
import Dexie, { type Transaction } from 'dexie';

it('checks complete cached URL sets once without opening media responses or accepting another origin', async () => {
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  const keys = vi.fn(async () => [new Request('https://lingfern.test/audio/test.mp3'), new Request('https://foreign.test/audio/other.mp3')]);
  const match = vi.fn(() => { throw new Error('MEDIA_BODY_OPENED'); }), cache = { keys, match } as unknown as Cache;
  try {
    expect(await cachedFilesPresent(cache, ['/audio/test.mp3', '/audio/test.mp3'])).toBe(true);
    expect(keys).toHaveBeenCalledTimes(1);
    expect(await cachedFilesPresent(cache, ['/audio/other.mp3'])).toBe(false);
    expect(await cachedFilesPresent(cache, ['/audio/test.mp3?different=1'])).toBe(false);
    expect(match).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it('requires every media key and the installation marker without creating a missing cache', async () => {
  const lesson = lessonSchema.parse(listening), hash = 'f'.repeat(64), pack = { hash, lessons: [lesson] };
  const paths = [communityMarker(hash), ...lesson.materials.map(material => material.audio!.src)];
  let available = [...paths];
  const cache = { keys: vi.fn(async () => available.map(path => new Request(new URL(path, 'https://lingfern.test')))) };
  const storage = { has: vi.fn(async () => true), open: vi.fn(async () => cache) };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' }); vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  try {
    expect(await communityPackageReady(pack)).toBe(true);
    available = paths.slice(0, -1); expect(await communityPackageReady(pack)).toBe(false);
    available = paths.slice(1); expect(await communityPackageReady(pack)).toBe(false);
    storage.has.mockResolvedValue(false); const opened = storage.open.mock.calls.length;
    expect(await communityPackageReady(pack)).toBe(false); expect(storage.open).toHaveBeenCalledTimes(opened);
  } finally { vi.unstubAllGlobals(); }
});

it('waits for activation before installation, bounds unsupported startup and respects cancellation', async () => {
  vi.useFakeTimers();
  try {
    let activate!: (registration: { active: object }) => void;
    vi.stubGlobal('navigator', { serviceWorker: { ready: new Promise(resolve => { activate = resolve; }) } });
    let finished = false;
    const waiting = waitForOfflineWorker().then(() => { finished = true; });
    await Promise.resolve();
    expect(finished).toBe(false);
    activate({ active: {} });
    await waiting;
    expect(finished).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    vi.stubGlobal('navigator', { serviceWorker: { ready: new Promise(() => {}) } });
    const unavailable = expect(waitForOfflineWorker()).rejects.toThrow('WORKER_START_TIMEOUT');
    await vi.advanceTimersByTimeAsync(60_000);
    await unavailable;
    expect(vi.getTimerCount()).toBe(0);
    const controller = new AbortController();
    controller.abort();
    await expect(waitForOfflineWorker(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

it('cancels an in-progress activation wait immediately and releases its timeout', async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  vi.stubGlobal('navigator', { serviceWorker: { ready: new Promise(() => {}) } });
  let outcome: unknown;
  const waiting = waitForOfflineWorker(controller.signal).catch(error => { outcome = error; });
  try {
    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(outcome).toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
  } finally { await vi.runAllTimersAsync(); await waiting; vi.useRealTimers(); vi.unstubAllGlobals(); }
});

function firstInstallation() {
  const worker = Object.assign(new EventTarget(), { state: 'installing' });
  const registration = Object.assign(new EventTarget(), {
    active: null as typeof worker | null, installing: worker as typeof worker | null, waiting: null,
  });
  const container = Object.assign(new EventTarget(), {
    getRegistration: async () => registration, ready: Promise.resolve(registration),
  });
  vi.stubGlobal('navigator', { serviceWorker: container });
  const report = (done: number, source = worker) => container.dispatchEvent(Object.assign(new Event('message'), {
    data: { type: 'PRECACHE_PROGRESS', done, total: 1000 }, source,
  }));
  const finish = (success: boolean) => {
    registration.installing = null;
    if (success) registration.active = worker;
    worker.state = success ? 'activated' : 'redundant';
    worker.dispatchEvent(new Event('statechange'));
  };
  return { report, finish, worker };
}

it('keeps a progressing first install alive past both deadlines and only saves after activation', async () => {
  vi.useFakeTimers();
  try {
    const { report, finish, worker } = firstInstallation();
    const progress = vi.fn(), saved = vi.fn(), removed = vi.spyOn(worker, 'removeEventListener');
    const result = waitForOfflineWorker(undefined, progress).then(saved);
    await vi.advanceTimersByTimeAsync(85_000);
    report(400);
    await vi.advanceTimersByTimeAsync(105_000);
    report(830);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(progress.mock.calls).toEqual([[.4], [.83]]);
    expect(saved).not.toHaveBeenCalled();
    finish(true);
    await result;
    expect(saved).toHaveBeenCalledOnce();
    expect(removed).toHaveBeenCalledWith('statechange', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

it.each(['failed', 'cancelled', 'stalled'])('releases the first installation wait when %s and ignores late messages', async reason => {
  vi.useFakeTimers();
  try {
    const { report, finish } = firstInstallation();
    const controller = new AbortController(), progress = vi.fn();
    const result = expect(waitForOfflineWorker(controller.signal, progress)).rejects.toThrow(
      reason === 'failed' ? 'WORKER_INSTALL_FAILED' : reason === 'cancelled' ? 'cancelled' : 'WORKER_START_TIMEOUT');
    await vi.advanceTimersByTimeAsync(1000);
    report(10);
    if (reason === 'failed') finish(false);
    else if (reason === 'cancelled') controller.abort(new Error('cancelled'));
    else {
      await vi.advanceTimersByTimeAsync(110_000);
      report(900, Object.assign(new EventTarget(), { state: 'installing' })); report(10); report(9); report(1001);
      await vi.advanceTimersByTimeAsync(10_000);
    }
    await result;
    report(20);
    finish(true);
    expect(progress.mock.calls).toEqual([[.01]]);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

it('checks local media during first activation without writing or leaving a worker timer on failure', async () => {
  vi.useFakeTimers();
  const hash = 'b'.repeat(64), storage = { has: async () => false, open: vi.fn() }, persist = vi.fn();
  vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: new Promise(() => {}) }, storage: { persist } });
  try {
    const pack = { id: 'invalid-media', hash, lessons: [], sources: [], dictionary: [], media: { 'extra.mp3': new Uint8Array(1) } };
    const result = expect(installCommunityPack(pack, 'isolated-early-check')).rejects.toThrow('COMMUNITY_MEDIA');
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(storage.open).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

it('does not block a community import on the optional storage prompt', async () => {
  const profileId = 'pending-persist', hash = '2'.repeat(64);
  const storage = { has: async () => true, open: async () => ({
    keys: async () => [new Request(new URL(communityMarker(hash), 'https://lingfern.test'))],
  }) };
  const persist = vi.fn(() => new Promise<boolean>(() => {}));
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) }, storage: { persist } });
  try {
    await installCommunityPack({ id: 'reading', hash, lessons: [], sources: [], dictionary: [], media: {} }, profileId);
    expect(persist).toHaveBeenCalledOnce();
    expect((await communityPacks.get([profileId, hash]))?.state).toBe('ready');
  } finally { await communityPacks.delete([profileId, hash]); vi.unstubAllGlobals(); }
});

it.each(['storage', 'readiness'])('does not register a cached package after cancellation during %s', async phase => {
  const profileId = `cancelled-install-${phase}`, hash = 'c'.repeat(64), controller = new AbortController();
  const cache = { keys: async () => {
    if (phase === 'readiness') controller.abort();
    return [new Request(new URL(communityMarker(hash), 'https://lingfern.test'))];
  } };
  const storage = { has: async () => true, open: async () => cache, delete: vi.fn() };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) }, storage: { persist: async () => {
    if (phase === 'storage') controller.abort();
    return true;
  } } });
  try {
    await expect(installCommunityPack({ id: 'cached-reading', hash, lessons: [], sources: [], dictionary: [], media: {} }, profileId, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(await communityPacks.get([profileId, hash])).toBeUndefined();
    expect(storage.delete).not.toHaveBeenCalled();
  } finally { await communityPacks.delete([profileId, hash]); vi.unstubAllGlobals(); }
});

it('removes its unregistered new cache when cancelled while its ready marker is written', async () => {
  const profileId = 'cancelled-install-marker', hash = 'd'.repeat(64), controller = new AbortController();
  const cache = { put: vi.fn(async () => { controller.abort(); }) };
  const storage = { has: async () => false, open: async () => cache, delete: vi.fn(async () => true) };
  vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) } });
  try {
    await expect(installCommunityPack({ id: 'reading-install', hash, lessons: [], sources: [], dictionary: [], media: {} }, profileId, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(await communityPacks.get([profileId, hash])).toBeUndefined();
    expect(cache.put).toHaveBeenCalledTimes(1);
    expect(storage.delete.mock.calls).toEqual([[`lingfern-community-${hash}`]]);
  } finally { await communityPacks.delete([profileId, hash]); vi.unstubAllGlobals(); }
});

it('keeps an incomplete new package out of the profile and discards its unowned cache', async () => {
  const profileId = 'incomplete-import', hash = '6'.repeat(64);
  const pack = { id: 'incomplete-reading', hash, lessons: [], sources: [], dictionary: [], media: {} };
  let exists = false;
  const cache = { put: async () => {}, keys: async () => [] };
  const storage = { has: async () => exists, open: async () => { exists = true; return cache; }, delete: vi.fn(async () => { exists = false; return true; }) };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) } });
  try {
    await expect(installCommunityPack(pack, profileId)).rejects.toThrow('INCOMPLETE_PACKAGE');
    expect(await communityPacks.get([profileId, hash])).toBeUndefined();
    expect(exists).toBe(false);
  } finally { await communityPacks.delete([profileId, hash]); vi.unstubAllGlobals(); }
});

it.each(['before registration', 'after registration', 'repair'])('counts a cancelled community import against the requesting profile: %s', async phase => {
  const profileId = 'batch-import-target', other = 'batch-import-other', hash = 'b'.repeat(64), marker = communityMarker(hash);
  const pack = { id: 'batch-import', hash, lessons: [], sources: [], dictionary: [], media: {} };
  const row = { ...pack, state: 'ready' as const, installedAt: '2026-11-01T00:00:00.000Z' };
  const controller = new AbortController();
  let marked = false;
  const cache = {
    put: async () => { marked = true; if (phase !== 'after registration') controller.abort(); },
    keys: async () => marked ? [new Request(new URL(marker, 'https://lingfern.test'))] : [],
  };
  const storage = { has: async () => true, open: async () => cache, delete: vi.fn() };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  const dispatchEvent = vi.fn();
  vi.stubGlobal('window', { caches: storage, dispatchEvent }); vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) } });
  const afterRegistration = (_key: unknown, record: { profileId: string }, transaction: Transaction) => {
    if (record.profileId === profileId && phase === 'after registration') transaction.on('complete', () => controller.abort());
  };
  communityPacks.hook('creating', afterRegistration);
  try {
    await communityPacks.put({ ...row, profileId: other });
    if (phase === 'repair') await communityPacks.put({ ...row, profileId });
    const task = installImportedPack({ kind: 'community', pack }, profileId, controller.signal);
    if (phase === 'before registration') await expect(task).rejects.toMatchObject({ name: 'AbortError' });
    else await expect(task).resolves.toBeUndefined();
    expect(controller.signal.aborted).toBe(true);
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(await communityPackageReady(pack)).toBe(true);
    expect(!!(await communityPacks.get([profileId, hash]))).toBe(phase !== 'before registration');
    expect((await communityPacks.get([other, hash]))?.state).toBe('ready');
    expect(storage.delete).not.toHaveBeenCalled();
  } finally { communityPacks.hook('creating').unsubscribe(afterRegistration); await communityPacks.bulkDelete([[profileId, hash], [other, hash]]); vi.unstubAllGlobals(); }
});

function stallCacheWrite(name: string, target: string) {
  const entries = new Map<string, Map<string, Response>>();
  const stalled = Promise.withResolvers<void>(), writing = Promise.withResolvers<IDBTransaction>();
  const queued = Promise.withResolvers<void>();
  let transaction: IDBTransaction | undefined, first = true;
  const original = IDBDatabase.prototype.transaction;
  const transactionSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function(this: IDBDatabase, ...args: Parameters<IDBDatabase['transaction']>) {
    const current = Reflect.apply(original, this, args) as IDBTransaction;
    if (this.name === 'lingfern-resource-mutations' && current.mode === 'readwrite') {
      if (first) transaction = current;
      else queued.resolve();
    }
    return current;
  });
  const storage = {
    has: async (name: string) => entries.has(name),
    keys: async () => [...entries.keys()],
    delete: vi.fn(async (name: string) => entries.delete(name)),
    open: async (name: string) => {
      const values = entries.get(name) ?? new Map<string, Response>();
      entries.set(name, values);
      return {
        keys: async () => [...values.keys()].map(path => new Request(new URL(path, 'https://lingfern.test'))),
        match: async (path: string) => values.get(path)?.clone(),
        put: async (path: string, response: Response) => {
          if (path === target && first) {
            first = false;
            if (!transaction) throw new Error('Missing cache transaction');
            writing.resolve(transaction);
            await stalled.promise;
          }
          values.set(path, response);
        },
      };
    },
  };
  const dispatchEvent = vi.fn();
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage, dispatchEvent }); vi.stubGlobal('caches', withStoredCatalogue(storage));
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  const restore = () => { transactionSpy.mockRestore(); vi.unstubAllGlobals(); };
  return { name, storage, release: stalled.resolve, writing: writing.promise, queued: queued.promise, restore, dispatchEvent };
}

it.each(['first file', 'marker'])('refreshes inventory once after a late ZIP %s write outlives the IndexedDB lock', async stage => {
  const group = offlineGroups.find(item => item.id === 'grammar')!;
  const files = Object.fromEntries(group.files.map(file => [file.path.slice(1), new Uint8Array([1])]));
  const target = stage === 'marker' ? offlineMarker(group) : group.files[0].path;
  const { release, writing, restore, dispatchEvent } = stallCacheWrite(offlineCacheName(group), target);
  const pack = { id: group.id, version: group.version, files };
  const task = installImportedPack({ kind: 'resource', pack }, 'late-zip', new AbortController().signal).catch(error => error);
  try {
    (await writing).abort();
    expect(await task).toBeInstanceOf(Error);
    expect(dispatchEvent).not.toHaveBeenCalled();
    release();
    await vi.waitFor(() => expect(dispatchEvent).toHaveBeenCalledOnce());
    const inventory = await offlineInventory();
    expect(inventory.stored.has(group.id)).toBe(true);
    expect(inventory.installed.has(group.id)).toBe(stage === 'marker');
  } finally { release(); restore(); }
});

it('preserves a completed package when another concurrent installer is cancelled', async () => {
  const profileId = 'concurrent-install-cancellation', hash = 'e'.repeat(64), controller = new AbortController();
  const { name, storage, release, writing, queued, restore } = stallCacheWrite(communityCacheName(hash), communityMarker(hash));
  const pack = { id: 'concurrent-reading', hash, lessons: [], sources: [], dictionary: [], media: {} };
  const cancelled = installCommunityPack(pack, profileId, controller.signal);
  const rejected = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
  try {
    await writing;
    const completed = Dexie.ignoreTransaction(() => installCommunityPack(pack, profileId));
    await queued;
    controller.abort(); release(); await rejected;
    await completed;
    expect(await storage.has(name)).toBe(true);
    expect(await communityPackageReady(pack)).toBe(true);
    expect((await communityPacks.get([profileId, hash]))?.state).toBe('ready');
  } finally { release(); await cancelled.catch(() => {}); await communityPacks.delete([profileId, hash]); restore(); }
});

it('does not erase a later successful installation when an aborted transaction finishes a late marker write', async () => {
  const profileId = 'aborted-install-late-marker', hash = 'a'.repeat(64);
  const { name, storage, release, writing, restore } = stallCacheWrite(communityCacheName(hash), communityMarker(hash));
  const pack = { id: 'late-marker-reading', hash, lessons: [], sources: [], dictionary: [], media: {} };
  const aborted = installCommunityPack(pack, profileId).catch(error => error);
  try {
    (await writing).abort();
    expect(await aborted).toBeInstanceOf(Error);
    await Dexie.ignoreTransaction(() => installCommunityPack(pack, profileId));
    const deletions = storage.delete.mock.calls.length;
    release(); await new Promise(resolve => setTimeout(resolve, 0));
    expect(storage.delete).toHaveBeenCalledTimes(deletions);
    expect(await storage.has(name)).toBe(true);
    expect(await communityPackageReady(pack)).toBe(true);
    expect((await communityPacks.get([profileId, hash]))?.state).toBe('ready');
  } finally { release(); await aborted; await communityPacks.delete([profileId, hash]); restore(); }
});

it.each(['community', 'resource'] as const)('repairs same-key damaged %s audio only during explicit installation', async kind => {
  const hash = '7'.repeat(64), profileId = 'synthetic-media-repair', origin = 'https://lingfern.test';
  const group = offlineGroups.find(item => item.id === 'audio-a1')!;
  const path = kind === 'resource' ? group.files.find(file => file.path.endsWith('.mp3'))!.path : `/audio/community-${hash}/sample.mp3`;
  const name = kind === 'resource' ? offlineCacheName(group) : communityCacheName(hash);
  const expected = new Uint8Array([1, 2, 3]);
  const lesson = lessonSchema.parse(listening), first = lesson.materials[0];
  lesson.materials = [{ ...first, questions: [], illustration: undefined, audio: { ...first.audio!, src: path, duration: 1 } }];
  const pack = { id: 'sample', hash, lessons: [lesson], sources: [], dictionary: [], media: { 'sample.mp3': expected } };
  const files = Object.fromEntries(group.files.map(file => [file.path.slice(1), expected]));
  const item = kind === 'community' ? { kind, pack } : { kind, pack: { id: group.id, version: group.version, files } };
  const recording = (data: Uint8Array<ArrayBuffer>) => new Response(data, { headers: { 'Content-Type': 'audio/mpeg' } });
  const entries = new Map<string, Response>();
  if (kind === 'community') entries.set(communityMarker(hash), new Response('ready'));
  else {
    entries.set(offlineMarker(group), new Response(group.version));
    for (const file of group.files) entries.set(file.path, file.path.endsWith('.mp3') ? recording(expected)
      : new Response(expected, { headers: { 'Content-Type': 'text/plain' } }));
  }
  entries.set(path, recording(new Uint8Array([1, 2, 4])));
  const cache = {
    keys: async () => [...entries.keys()].map(key => new Request(new URL(key, origin))),
    match: async (key: string) => entries.get(key)?.clone(),
    put: vi.fn(async (key: string, response: Response) => { entries.set(key, response.clone()); }),
  };
  let cancel: AbortController | undefined;
  const storage = withStoredCatalogue({
    open: async () => cache, has: async (key: string) => key === name,
    match: vi.fn(async (key: string, options: MultiCacheQueryOptions) => {
      if (key === path) cancel?.abort();
      return options.cacheName === name ? cache.match(key) : undefined;
    }),
  });
  const registration = { active: { state: 'activated' } };
  vi.stubGlobal('location', { origin });
  const dispatchEvent = vi.fn();
  vi.stubGlobal('window', { caches: storage, dispatchEvent });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => registration, ready: Promise.resolve(registration) } });
  vi.stubGlobal('Audio', class {
    duration = 1;
    onloadedmetadata?: () => void;
    load() { this.onloadedmetadata?.(); }
    removeAttribute() {}
  });
  try {
    if (kind === 'community') {
      await communityPacks.put({ profileId, id: pack.id, hash, lessons: pack.lessons, sources: [], state: 'ready', installedAt: new Date().toISOString() });
      expect(await communityPackageReady(pack)).toBe(true);
    } else expect(await offlineGroupReady(group)).toBe(true);
    expect(storage.match).not.toHaveBeenCalled();
    cancel = new AbortController();
    await expect(installImportedPack(item, profileId, cancel.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(cache.put).not.toHaveBeenCalled();
    expect(dispatchEvent).not.toHaveBeenCalled();
    cancel = undefined;
    const install = () => installImportedPack(item, profileId, new AbortController().signal);
    await Promise.all([install(), install()]);
    expect(dispatchEvent).toHaveBeenCalledTimes(2);
    expect(cache.put.mock.calls.map(([key]) => key)).toEqual([path]);
    expect(new Uint8Array(await entries.get(path)!.arrayBuffer())).toEqual(expected);
    if (kind === 'community') {
      // Cancelling verification of a healthy copy must not launch another scan or report success.
      cancel = new AbortController();
      storage.match.mockClear();
      await expect(installImportedPack(item, profileId, cancel.signal)).rejects.toMatchObject({ name: 'AbortError' });
      expect(storage.match).toHaveBeenCalledTimes(1);
      expect(cache.put).toHaveBeenCalledTimes(1);
    }
  } finally {
    vi.unstubAllGlobals();
    if (kind === 'community') await communityPacks.delete([profileId, hash]);
  }
});
