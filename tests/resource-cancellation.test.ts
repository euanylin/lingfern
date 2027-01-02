import { withStoredCatalogue } from './fixtures/installedPack';
import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '../src/data/db';
import { installOfflineResources, offlineCacheName, offlineGroupReady, offlineGroups, offlineInventory, offlineMarker } from '../src/data/offline';
import { installImportedPack, installResourcePack } from '../src/data/installImportedPack';
import { readResourceBytes, resourceDigest } from '../src/data/resourceBytes';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

const group = offlineGroups.find(group => group.id === 'grammar')!;
const files = Object.fromEntries(group.files.map(file => [file.path.slice(1), new Uint8Array(readFileSync(`public${file.path}`))]));

it('hashes exactly the requested view and leaves its backing storage intact', async () => {
  const text = '中文 🌿';
  const bytes = new TextEncoder().encode('[' + text + ']');
  const expected = await resourceDigest(text);
  for (const buffer of [new ArrayBuffer(bytes.length), new SharedArrayBuffer(bytes.length)]) {
    const full = new Uint8Array(buffer);
    full.set(bytes);
    expect(await resourceDigest(full.subarray(1, -1))).toBe(expected);
    expect([...full]).toEqual([...bytes]);
  }
});

it('can discard owned download chunks after copying, without detaching slices or changing bytes', async () => {
  const owned = new Uint8Array([4, 3]), shared = new Uint8Array([9, 2, 1, 8]);
  const progress: number[] = [];
  const result = await readResourceBytes(new ReadableStream({
    start(controller) {
      controller.enqueue(owned);
      controller.enqueue(shared.subarray(1, 3));
      controller.close();
    },
  }), 4, 'size', { onProgress: value => progress.push(value), releaseFetchChunks: true });
  expect([...result]).toEqual([4, 3, 2, 1]);
  expect(progress).toEqual([2, 4]);
  if ('transfer' in owned.buffer) expect(owned.byteLength).toBe(0);
  expect([...shared]).toEqual([9, 2, 1, 8]);
  const retained = await readResourceBytes(new ReadableStream({
    start(controller) { controller.enqueue(shared); controller.close(); },
  }), 4, 'size');
  expect(retained).toEqual(shared);
});

it('does not block installation or cancellation on a pending persistence permission', async () => {
  const controller = new AbortController();
  const persist = vi.fn(() => new Promise<boolean>(() => {}));
  const storage = { has: async () => false, open: async () => ({}), delete: vi.fn() };
  vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() });
  vi.stubGlobal('caches', withStoredCatalogue(storage));
  vi.stubGlobal('navigator', { storage: { persist }, serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  const download = vi.fn(async () => { controller.abort(); controller.signal.throwIfAborted(); });
  vi.stubGlobal('fetch', download);
  try {
    await expect(installOfflineResources(group.id, () => {}, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(persist).toHaveBeenCalledOnce();
    expect(download).toHaveBeenCalledOnce();
    expect(storage.delete).toHaveBeenCalledOnce();
  } finally { vi.unstubAllGlobals(); }
});
it.each(['cancel', 'stall'])('releases an offline package transfer when the connection ignores %s', async action => {
  vi.useFakeTimers();
  const put = vi.fn(), discard = vi.fn(), cancel = vi.fn();
  const storage = { has: async () => false, keys: async () => [], open: async () => ({ put }), delete: discard };
  vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() });
  vi.stubGlobal('caches', withStoredCatalogue(storage));
  const locks = { request: (_: string, _options: unknown, run: (lock: object) => unknown) => run({}) };
  vi.stubGlobal('navigator', { locks, serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  const stream = new ReadableStream<Uint8Array>({
    start(c) { c.enqueue(new Uint8Array([1])); }, cancel,
  });
  const response = new Response(stream, { headers: { 'Content-Type': 'application/json' } });
  Object.defineProperty(response, 'type', { value: 'basic' });
  vi.stubGlobal('fetch', async () => response);
  const request = new AbortController();
  try {
    const outcome = installOfflineResources(group.id, () => {}, request.signal).catch(error => error);
    await vi.waitFor(() => expect(stream.locked).toBe(true));
    if (action === 'cancel') request.abort();
    await vi.advanceTimersByTimeAsync(action === 'cancel' ? 1 : 60_000);
    expect(cancel).toHaveBeenCalledOnce();
    expect(stream.locked).toBe(false);
    expect(await outcome).toMatchObject({ name: action === 'cancel' ? 'AbortError' : 'TimeoutError' });
    expect(put).not.toHaveBeenCalled();
    expect(discard).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

const installers = [
  { name: 'download', install: (signal: AbortSignal) => installOfflineResources(group.id, () => {}, signal) },
  { name: 'ZIP import', install: (signal: AbortSignal) => installResourcePack({ id: group.id, version: group.version, files }, signal) },
];

it.each(installers.flatMap(installer => ['cached', 'marker', 'final readiness'].map(phase => ({ ...installer, phase }))))('rejects $name cancellation during $phase without deleting an existing complete cache', async ({ install, phase }) => {
  const controller = new AbortController(), name = offlineCacheName(group.id), marker = offlineMarker(group.id);
  const entries = new Map<string, Map<string, Response>>();
  const key = (request: RequestInfo | URL) => new URL(request instanceof Request ? request.url : String(request), 'https://lingfern.test').pathname;
  let cancelledAt: string | undefined;
  const cancel = () => { cancelledAt = phase; controller.abort(); };
  if (phase === 'cached') entries.set(name, new Map([
    ...group.files.map(file => [file.path, new Response(new Uint8Array(files[file.path.slice(1)]))] as const),
    [marker, new Response(group.version)],
  ]));
  const put = vi.fn(async (cacheName: string, request: RequestInfo | URL, response: Response) => {
    const path = key(request);
    entries.get(cacheName)!.set(path, response.clone());
    if (cacheName === name && path === marker && phase === 'marker') cancel();
  });
  const storage = {
    open: async (cacheName: string) => {
      const values = entries.get(cacheName) ?? new Map<string, Response>(); entries.set(cacheName, values);
      return {
        put: (request: RequestInfo | URL, response: Response) => put(cacheName, request, response),
        match: async (request: RequestInfo | URL) => values.get(key(request))?.clone(),
        keys: async () => {
          if (cacheName === name && (phase === 'cached' || phase === 'final readiness' && values.has(marker))) cancel();
          return [...values.keys()].map(path => new Request(new URL(path, 'https://lingfern.test')));
        },
      };
    },
    has: async (cacheName: string) => entries.has(cacheName),
    delete: vi.fn(async (cacheName: string) => entries.delete(cacheName)),
  };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() }); vi.stubGlobal('caches', withStoredCatalogue(storage));
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    const response = new Response(new Uint8Array(files[path.split('?')[0].slice(1)]), { headers: { 'Content-Type': path.includes('.json') ? 'application/json' : 'text/plain' } });
    Object.defineProperty(response, 'type', { value: 'basic' }); return response;
  }));
  try {
    await expect(install(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(cancelledAt).toBe(phase);
    expect(storage.delete.mock.calls.some(([deleted]) => deleted === name)).toBe(false);
    expect([...entries.keys()]).toEqual([name]);
    const retained = entries.get(name)!;
    expect(retained.size).toBe(group.files.length + 1);
    expect(await retained.get(marker)!.clone().text()).toBe(group.version);
    for (const file of group.files) expect(Buffer.from(await retained.get(file.path)!.clone().arrayBuffer()).equals(files[file.path.slice(1)]), file.path).toBe(true);
    if (phase === 'cached') {
      expect(storage.delete).not.toHaveBeenCalled(); expect(put).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
    } else if (install === installers[0].install) {
      expect(storage.delete).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(new RegExp(`^${name}-staged-`)));
    } else expect(storage.delete).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it.each(['before commit', 'after commit', 'repair', 'before installation', 'partial cancel', 'partial quota'])('counts a public ZIP in an interrupted batch only when usable: %s', async phase => {
  const controller = new AbortController(), name = offlineCacheName(group), marker = offlineMarker(group);
  const entries = new Map<string, Response>();
  if (phase === 'repair' || phase === 'before installation') entries.set(marker, new Response(group.version));
  if (phase === 'before installation') {
    group.files.forEach(file => entries.set(file.path, new Response()));
    controller.abort();
  }
  const last = group.files[group.files.length - 1].path;
  const cache = {
    put: async (path: string, response: Response) => {
      if (phase === 'partial quota' && entries.size === 1) throw new DOMException('Full', 'QuotaExceededError');
      entries.set(path, response.clone());
      if (phase === 'partial cancel') controller.abort();
      if (path === (phase === 'after commit' ? marker : last)) controller.abort();
    },
    match: async (path: string) => entries.get(path)?.clone(),
    keys: async () => [...entries.keys()].map(path => new Request(new URL(path, 'https://lingfern.test'))),
  };
  const dispatchEvent = vi.fn();
  const storage = { has: vi.fn(async (key: string) => key === name), keys: async () => [name], open: async () => cache, match: cache.match };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage, dispatchEvent }); vi.stubGlobal('caches', withStoredCatalogue(storage));
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }), getRegistration: async () => ({ active: {} }) } });
  try {
    const task = installImportedPack({ kind: 'resource', pack: { id: group.id, version: group.version, files } }, 'batch-import', controller.signal);
    if (phase === 'after commit' || phase === 'repair') await expect(task).resolves.toBeUndefined();
    else if (phase === 'partial quota') await expect(task).rejects.toMatchObject({ name: 'QuotaExceededError' });
    else await expect(task).rejects.toMatchObject({ name: 'AbortError' });
    expect(controller.signal.aborted).toBe(phase !== 'partial quota');
    if (phase === 'before installation') expect(storage.has).not.toHaveBeenCalled();
    expect(dispatchEvent).toHaveBeenCalledTimes(phase === 'before installation' ? 0 : 1);
    if (phase.startsWith('partial')) expect(entries.size).toBe(1);
    const inventory = await offlineInventory();
    expect(inventory.stored.has(group.id)).toBe(true);
    expect(inventory.installed.has(group.id)).toBe(phase !== 'before commit' && !phase.startsWith('partial'));
  } finally { vi.unstubAllGlobals(); }
});

it.each(installers.flatMap(installer => ['worker readiness', 'cache write'].map(phase => ({ ...installer, phase }))))('keeps $name bytes in their inspected version when the catalogue changes during $phase', async ({ install, phase }) => {
  const index = offlineGroups.indexOf(group), name = offlineCacheName(group.id);
  const replacement = { ...group, version: '0000000000000000', files: group.files.map(file => ({ ...file, sha256: '0'.repeat(64) })) };
  const entries = new Map<string, Map<string, Response>>();
  let refreshed = false;
  const refresh = () => { if (!refreshed) { refreshed = true; offlineGroups.splice(index, 1, replacement); } };
  const key = (request: RequestInfo | URL) => new URL(request instanceof Request ? request.url : String(request), 'https://lingfern.test').pathname;
  const storage = {
    open: async (cacheName: string) => {
      const values = entries.get(cacheName) ?? new Map<string, Response>(); entries.set(cacheName, values);
      return {
        put: async (request: RequestInfo | URL, response: Response) => {
          values.set(key(request), response.clone());
          if (phase === 'cache write' && !cacheName.includes('-staged-')) refresh();
        },
        match: async (request: RequestInfo | URL) => values.get(key(request))?.clone(),
        keys: async () => [...values.keys()].map(path => new Request(new URL(path, 'https://lingfern.test'))),
      };
    },
    has: async (cacheName: string) => entries.has(cacheName),
    delete: async (cacheName: string) => entries.delete(cacheName),
  };
  vi.stubGlobal('location', { origin: 'https://lingfern.test' });
  vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() }); vi.stubGlobal('caches', withStoredCatalogue(storage));
  vi.stubGlobal('navigator', { serviceWorker: {
    get ready() { if (phase === 'worker readiness') refresh(); return Promise.resolve({ active: {} }); },
    getRegistration: async () => ({ active: {} }),
  } });
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    const response = new Response(new Uint8Array(files[path.split('?')[0].slice(1)]), { headers: { 'Content-Type': path.includes('.json') ? 'application/json' : 'text/plain' } });
    Object.defineProperty(response, 'type', { value: 'basic' }); return response;
  }));
  try {
    const outcome = await install(new AbortController().signal).catch(error => error);
    expect(refreshed).toBe(true);
    expect(await offlineGroupReady(group.id)).toBe(false);
    expect(entries.has(offlineCacheName(group.id))).toBe(false);
    expect(outcome === false || outcome instanceof Error).toBe(true);
    expect(entries.get(name)?.has(offlineMarker(group.id))).toBe(false);
    expect(await entries.get(name)?.get(`/offline-complete-${group.id}-${group.version}`)?.clone().text()).toBe(group.version);
    for (const file of group.files) {
      const retained = entries.get(name)?.get(file.path);
      if (retained) expect(Buffer.from(await retained.clone().arrayBuffer()).equals(files[file.path.slice(1)]), file.path).toBe(true);
    }
  } finally { offlineGroups.splice(index, 1, group); vi.unstubAllGlobals(); }
});

it.each(['bytes', 'type', 'read', 'write', 'cancel'])('checks installed non-media ZIP files on explicit reimport (%s)', async fault => {
  const origin = 'https://lingfern.test', name = offlineCacheName(group), marker = offlineMarker(group);
  const controller = new AbortController(), path = group.files.find(file => file.path.endsWith('.json'))!.path;
  const entries = new Map([[marker, new Response(group.version)]]);
  for (const file of group.files) entries.set(file.path, new Response(new Uint8Array(files[file.path.slice(1)]), {
    headers: { 'Content-Type': file.path.endsWith('.json') ? 'Application/JSON; charset=UTF-8' : 'text/markdown' },
  }));
  const bytes = files[path.slice(1)], damaged = new Uint8Array(bytes);
  if (fault !== 'type' && fault !== 'cancel') damaged[0] ^= 1;
  entries.set(path, new Response(damaged, { headers: { 'Content-Type': fault === 'type' ? 'text/html' : 'application/json' } }));
  let first = true;
  const cache = {
    keys: async () => [...entries.keys()].map(key => new Request(new URL(key, origin))),
    match: async (key: string) => entries.get(key)?.clone(),
    put: vi.fn(async (key: string, response: Response) => {
      if (first && fault === 'write') throw new Error('FULL');
      entries.set(key, response.clone());
    }),
  };
  const match = vi.fn(async (key: string, options: MultiCacheQueryOptions) => {
    if (first && key === path) {
      if (fault === 'cancel') controller.abort();
      if (fault === 'read') throw new Error('UNREADABLE');
    }
    return options.cacheName === name ? cache.match(key) : undefined;
  });
  const storage = withStoredCatalogue({ has: async (key: string) => key === name, open: async () => cache, match });
  const registration = { active: { state: 'activated' } };
  vi.stubGlobal('location', { origin });
  const dispatchEvent = vi.fn();
  vi.stubGlobal('window', { caches: storage, dispatchEvent });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => registration, ready: Promise.resolve(registration) } });
  const pack = { id: group.id, version: group.version, files: { ...files, 'manifest.json': new Uint8Array([1]) } };
  const install = (signal = new AbortController().signal) => installImportedPack({ kind: 'resource', pack }, 'test', signal);
  try {
    expect(await offlineGroupReady(group)).toBe(true);
    expect(match).not.toHaveBeenCalled();
    if (fault === 'write' || fault === 'cancel') {
      if (fault === 'write') await expect(install()).rejects.toThrow('FULL');
      else {
        await expect(install(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
        expect(match.mock.calls.filter(([key]) => key === path)).toHaveLength(1);
      }
      expect(cache.put).toHaveBeenCalledTimes(fault === 'write' ? 1 : 0);
      expect(dispatchEvent).not.toHaveBeenCalled();
      expect(new Uint8Array(await entries.get(path)!.clone().arrayBuffer())).toEqual(damaged);
      first = false;
      cache.put.mockClear();
    }
    await install();
    first = false;
    await install();
    expect(cache.put.mock.calls.map(([key]) => key)).toEqual(fault === 'cancel' ? [] : [path]);
    expect(dispatchEvent).toHaveBeenCalledTimes(2);
    expect(match.mock.calls.every(([key]) => key !== '/manifest.json')).toBe(true);
    expect(new Uint8Array(await entries.get(path)!.clone().arrayBuffer())).toEqual(bytes);
    expect(await entries.get(marker)!.clone().text()).toBe(group.version);
  } finally { vi.unstubAllGlobals(); }
});
