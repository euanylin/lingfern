import { afterEach, expect, it, vi } from 'vitest';

vi.unmock('../src/data/runtimeResources');
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.resetModules(); });

const data = (version: string) => ({
  version: 1, offline: { version, groups: [] }, sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] },
});
function setup(locks = true) {
  const index = { saved: Response.json(data('r1')), full: false };
  const match = async () => index.saved.clone();
  const put = vi.fn(async (_path: string, response: Response) => {
    if (index.full) throw new DOMException('No space', 'QuotaExceededError');
    index.saved = response.clone();
  });
  const storage = { match, has: async () => true, open: async () => ({ match, put }) };
  const request = async (_key: string, _options: LockOptions, run: () => Promise<unknown>) => run();
  const postMessage = vi.fn();
  vi.stubGlobal('navigator', { locks: locks ? { request } : undefined, serviceWorker: { controller: { postMessage } } });
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('window', new EventTarget());
  return { index, put, postMessage };
}

it.each(['older finishes last', 'older finishes first', 'same clock', 'skewed page clocks', 'old client', 'no Web Locks'])(
  'serializes racing catalogue updates and allows retries after a clock reset (%s)', async mode => {
    const { index, postMessage } = setup(mode !== 'no Web Locks');
    const first = await import('../src/data/runtimeResources');
    vi.resetModules();
    const second = await import('../src/data/runtimeResources');
    const older = Promise.withResolvers<Response>(), newer = Promise.withResolvers<Response>();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const pageClock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
      .mockImplementation(async () => Response.json(data('r3'))));
    const a = first.loadRuntimeResources(true);
    if (mode !== 'same clock') clock.mockReturnValue(1001);
    if (mode !== 'same clock') pageClock.mockReturnValue(mode === 'skewed page clocks' ? 999 : 1001);
    const b = second.loadRuntimeResources(true);
    if (mode === 'older finishes first') {
      older.resolve(Response.json(data('r1')));
      await a;
    }
    newer.resolve(Response.json(data('r2')));
    await b;
    if (mode === 'old client') index.saved = Response.json(data('r2'));
    older.resolve(Response.json(data('r1')));
    if (mode !== 'older finishes first') expect((await a).offline.version).toBe('r2');
    expect(await index.saved.clone().json()).toEqual(data('r2'));
    expect(postMessage).toHaveBeenCalledWith({ type: 'RESOURCES_CATALOGUE_UPDATED' });
    clock.mockReturnValue(1);
    await first.loadRuntimeResources('verify');
    expect(await index.saved.clone().json()).toEqual(data('r3'));
  });

it.each([
  { newestFirst: true, denied: false }, { newestFirst: false, denied: false },
  { newestFirst: true, denied: true }, { newestFirst: false, denied: true },
])('orders racing catalogue requests across a clock rollback ($newestFirst, storage blocked $denied)', async ({ newestFirst, denied }) => {
  const { index } = setup();
  const values = new Map<string, string>();
  if (denied) Object.defineProperty(window, 'indexedDB', { value: indexedDB });
  Object.defineProperty(window, 'localStorage', denied ? { get() { throw new DOMException('Blocked', 'SecurityError'); } } : { value: {
    getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value),
  } });
  const first = await import('../src/data/runtimeResources');
  vi.resetModules();
  const second = await import('../src/data/runtimeResources');
  const older = Promise.withResolvers<Response>(), newer = Promise.withResolvers<Response>();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(5000);
  const fetcher = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
  vi.stubGlobal('fetch', fetcher);
  const a = first.loadRuntimeResources(true);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  clock.mockReturnValue(100);
  const b = second.loadRuntimeResources(true);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  if (newestFirst) {
    newer.resolve(Response.json(data('r3')));
    await b;
  }
  older.resolve(Response.json(data('r2')));
  await a;
  if (!newestFirst) newer.resolve(Response.json(data('r3')));
  expect((await b).offline.version).toBe('r3');
  expect(await index.saved.json()).toEqual(data('r3'));
});

it.each(['receiver', 'sender', 'send failure', 'both'])('follows resource changes once through storage or broadcast (%s)', async mode => {
  setup();
  const stored = vi.fn(), changed = vi.fn(), follow = vi.fn(async () => true);
  Object.defineProperty(window, 'localStorage', { value: { setItem: stored } });
  let deliver: ((data: string | null) => void) | undefined;
  class Channel {
    onmessage?: (event: { data: string | null }) => void;
    constructor() { deliver = data => this.onmessage?.({ data }); }
    postMessage() { if (mode === 'send failure') throw new Error('Blocked'); }
    close() {}
  }
  if (mode !== 'receiver') vi.stubGlobal('BroadcastChannel', Channel);
  const { subscribeToResources } = await import('../src/data/resourceChanges');
  const stop = subscribeToResources(changed, follow);
  const notify = deliver;
  vi.resetModules();
  vi.stubGlobal('BroadcastChannel', mode === 'sender' ? undefined : Channel);
  const { broadcastResourceChange } = await import('../src/data/resourceChanges');
  const emit = () => {
    broadcastResourceChange('catalogue');
    const [key, newValue] = stored.mock.lastCall!;
    if (mode === 'both') notify?.('catalogue');
    window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }));
  };
  try {
    emit();
    await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(follow).toHaveBeenCalledOnce();
    follow.mockResolvedValue(false);
    emit();
    expect(follow).toHaveBeenCalledTimes(2);
  } finally { stop(); }
  window.dispatchEvent(new Event('focus'));
  const [key, newValue] = stored.mock.lastCall!;
  window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }));
  expect(follow).toHaveBeenCalledTimes(2);
  expect(changed).toHaveBeenCalledOnce();
});

it('rescans an unchanged catalogue on focus when a peer cannot signal an installation', async () => {
  setup();
  Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked'); } });
  const { subscribeToResources } = await import('../src/data/resourceChanges');
  const changed = vi.fn(), follow = vi.fn(async () => false);
  const stop = subscribeToResources(changed, follow);
  try {
    window.dispatchEvent(new Event('focus'));
    await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(follow).toHaveBeenCalledOnce();
  } finally { stop(); }
  window.dispatchEvent(new Event('focus'));
  expect(follow).toHaveBeenCalledOnce();
});

it.each([1, 2])('keeps the network result when catalogue comparison %i stalls', async delayed => {
  const { index, put } = setup();
  const blocked = Promise.withResolvers<void>(), resume = Promise.withResolvers<void>();
  let reads = 0;
  const match = async () => {
    if (++reads === delayed) { blocked.resolve(); await resume.promise; }
    return index.saved.clone();
  };
  vi.stubGlobal('caches', { match, open: async () => ({ match, put }) });
  vi.stubGlobal('fetch', async () => Response.json(data('r2')));
  const { loadRuntimeResources } = await import('../src/data/runtimeResources');
  vi.useFakeTimers();
  let visible: string | undefined;
  const request = loadRuntimeResources('verify').then(result => { visible = result.offline.version; });
  try {
    await blocked.promise;
    await vi.advanceTimersByTimeAsync(3000);
    expect(visible).toBe('r2');
  } finally {
    vi.useRealTimers();
    resume.resolve();
    await request;
  }
  expect(put).not.toHaveBeenCalled();
  expect(await index.saved.clone().json()).toEqual(data('r1'));
  await loadRuntimeResources('verify');
  expect(await index.saved.clone().json()).toEqual(data('r2'));
});

it.each(['open', 'send', 'missing'])('keeps local resource updates and removal errors when tab notifications fail (%s)', async failure => {
  setup();
  if (failure !== 'missing') vi.stubGlobal('BroadcastChannel', class {
    constructor() { if (failure === 'open') throw new DOMException('Blocked', 'SecurityError'); }
    postMessage() { throw new DOMException('Closed', 'InvalidStateError'); }
    close() {}
  });
  const { watchResourceChanges } = await import('../src/data/runtimeResources');
  const { notifyResourceChange, removeResources } = await import('../src/data/resourceChanges');
  const changed = vi.fn();
  const stop = watchResourceChanges(changed);
  try {
    notifyResourceChange();
    expect(changed).toHaveBeenCalledTimes(1);
    await expect(removeResources([1], async () => { throw new Error('Failed to remove'); })).rejects.toThrow('Failed to remove');
    expect(changed).toHaveBeenCalledTimes(2);
  } finally { stop(); }
  notifyResourceChange();
  expect(changed).toHaveBeenCalledTimes(2);
});

it.each(['resource', 'catalogue', 'broken', 'unpublished'])('rechecks a peer notification before announcing it (%s)', async mode => {
  const { index, put } = setup();
  let send!: (value: null | string) => void;
  const broadcast = vi.fn();
  vi.stubGlobal('BroadcastChannel', class {
    onmessage?: (message: { data: string | null }) => void;
    constructor() { send = data => this.onmessage?.({ data }); }
    postMessage = broadcast;
    close() {}
  });
  const runtime = await import('../src/data/runtimeResources');
  const current = runtime.applyRuntimeCatalogue(data('r1'));
  if (mode === 'unpublished') {
    index.full = true;
    vi.stubGlobal('fetch', async () => Response.json(data('r3')));
    await runtime.loadRuntimeResources(true);
    put.mockClear();
    broadcast.mockClear();
  }
  index.saved = Response.json(mode === 'broken' ? {} : data('r2'));
  const observed = Promise.withResolvers<string>();
  const stop = runtime.watchResourceChanges(() => observed.resolve(current.offline.version));
  try {
    send(mode === 'catalogue' ? 'catalogue' : null);
    expect(await observed.promise).toBe(mode === 'broken' ? 'r1' : mode === 'unpublished' ? 'r3' : 'r2');
    expect(put).not.toHaveBeenCalled();
    expect(broadcast).not.toHaveBeenCalled();
  } finally { stop(); }
});

it.each([true, false])('keeps the newest peer catalogue when two reads overlap (older first %s)', async olderFirst => {
  const { postMessage } = setup();
  const { applyRuntimeCatalogue, followStoredCatalogue } = await import('../src/data/runtimeResources');
  const current = applyRuntimeCatalogue(data('r1'));
  const pending = [Promise.withResolvers<Response>(), Promise.withResolvers<Response>()];
  const match = vi.fn().mockReturnValueOnce(pending[0].promise).mockReturnValueOnce(pending[1].promise);
  vi.stubGlobal('caches', { has: async () => true, open: async () => ({ match }) });
  const reads = [followStoredCatalogue(), followStoredCatalogue()];
  await vi.waitFor(() => expect(match).toHaveBeenCalledTimes(2));
  for (const index of olderFirst ? [0, 1] : [1, 0]) {
    pending[index].resolve(Response.json(data('r' + (index + 2))));
    await reads[index];
  }
  expect(current.offline.version).toBe('r3');
  expect(postMessage).toHaveBeenCalledOnce();
});

it.each(['offline', 'unavailable', 'unpublished'])('uses a verified peer catalogue after a missed notification (%s)', async mode => {
  const { index, put, postMessage } = setup();
  vi.stubGlobal('navigator', { ...navigator, onLine: mode !== 'offline' });
  const runtime = await import('../src/data/runtimeResources');
  await runtime.loadCachedRuntimeResources();
  if (mode === 'unpublished') {
    index.full = true;
    vi.stubGlobal('fetch', async () => Response.json(data('r3')));
    await runtime.loadRuntimeResources(true);
    put.mockClear();
  }
  index.saved = Response.json(data('r2'));
  const broadcast = vi.fn(), changed = vi.fn();
  vi.stubGlobal('BroadcastChannel', class { postMessage = broadcast; close() {} });
  vi.stubGlobal('fetch', async () => {
    if (mode === 'offline') throw new TypeError('offline');
    return new Response(null, { status: 503 });
  });
  const stop = runtime.watchResourceChanges(changed);
  try {
    const current = await runtime.loadRuntimeResources('verify');
    expect(current.offline.version).toBe(mode === 'unpublished' ? 'r3' : 'r2');
    expect(postMessage).toHaveBeenCalledTimes(mode === 'unpublished' ? 0 : 1);
    expect(changed).toHaveBeenCalledTimes(mode === 'unpublished' ? 0 : 1);
    expect(put).not.toHaveBeenCalled();
    expect(broadcast).not.toHaveBeenCalled();
  } finally { stop(); }
});

it('ignores late offline fallback after a newer catalogue becomes available', async () => {
  const { index, put } = setup();
  const runtime = await import('../src/data/runtimeResources');
  runtime.applyRuntimeCatalogue(data('r1'));
  const waiting = Promise.withResolvers<void>(), saved = Promise.withResolvers<Response>();
  vi.stubGlobal('navigator', { ...navigator, onLine: false });
  vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
  vi.stubGlobal('caches', { has: async () => true, open: async () => ({
    match: () => { waiting.resolve(); return saved.promise; }, put,
  }) });
  index.saved = Response.json(data('r2'));
  const verifying = runtime.loadRuntimeResources('verify');
  await Promise.race([waiting.promise, verifying]);
  runtime.applyRuntimeCatalogue(data('r3'));
  saved.resolve(index.saved);
  expect((await verifying).offline.version).toBe('r3');
  expect(put).not.toHaveBeenCalled();
});

it.each(['startup', 'install', 'verification'])('can retry a stalled catalogue read during %s', async phase => {
  const { index, put } = setup();
  vi.stubGlobal('navigator', { ...navigator, onLine: true });
  const stalled = Promise.withResolvers<Response>();
  const match = vi.fn(async () => index.saved.clone()).mockReturnValueOnce(stalled.promise);
  vi.stubGlobal('caches', { has: async () => true, open: async () => ({ match, put }) });
  vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
  const runtime = await import('../src/data/runtimeResources');
  const group = { id: 'dictionary', version: 'r1', bytes: 5, files: [{ path: '/corpus/file.json', bytes: 5, sha256: 'a'.repeat(64) }] };
  const catalogue = { ...data('r1'), offline: { version: 'r1', groups: [group] } };
  index.saved = Response.json(catalogue);
  if (phase !== 'startup') runtime.applyRuntimeCatalogue(catalogue);
  const read = () => phase === 'startup' ? runtime.loadCachedRuntimeResources()
    : phase === 'install' ? runtime.ensureOfflineCatalogue(runtime.runtimeResources.offline.groups[0])
    : runtime.loadRuntimeResources('verify');
  vi.useFakeTimers();
  try {
    let failed = false;
    const pending = read().catch(() => { failed = true; });
    await vi.advanceTimersByTimeAsync(2000);
    expect(failed).toBe(true);
    await pending;
    await read();
    stalled.resolve(Response.json(data('old')));
    await vi.advanceTimersByTimeAsync(1);
    expect(runtime.runtimeResources.offline.version).toBe('r1');
    expect(put).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});

it('notifies other tabs when a retry persists an unchanged in-memory catalogue', async () => {
  const { index } = setup();
  const postMessage = vi.fn();
  vi.stubGlobal('BroadcastChannel', class { postMessage = postMessage; close() {} });
  vi.stubGlobal('fetch', async () => Response.json(data('r2')));
  const { loadRuntimeResources, runtimeResources } = await import('../src/data/runtimeResources');
  index.full = true;
  await loadRuntimeResources(true);
  expect(runtimeResources.offline.version).toBe('r2');
  expect(await index.saved.clone().json()).toEqual(data('r1'));
  index.full = false;
  postMessage.mockClear();
  await loadRuntimeResources('verify');
  expect(await index.saved.clone().json()).toEqual(data('r2'));
  expect(postMessage).toHaveBeenCalledWith('catalogue');
});

it.each([
  'wall time', 'same tick', 'same tick without storage', 'wall rollback', 'localStorage rollback', 'IndexedDB rollback',
  'no Web Locks', 'third tab', 'warm start', 'warm network first', 'warm IndexedDB rollback',
])(
  'keeps a peer publication already observed by the delayed initial cache read (%s)', async mode => {
    const { index, put } = setup(mode !== 'no Web Locks');
    const values = new Map<string, string>();
    if (mode.includes('IndexedDB rollback') || mode === 'no Web Locks') Object.defineProperty(window, 'indexedDB', { value: indexedDB });
    if (mode === 'localStorage rollback' || mode === 'same tick') Object.defineProperty(window, 'localStorage', { value: {
      getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value),
    } });
    const hold = Promise.withResolvers<void>(), captured = Promise.withResolvers<void>();
    vi.spyOn(caches, 'match').mockImplementationOnce(async () => {
      await hold.promise;
      const saved = index.saved.clone();
      captured.resolve();
      return saved;
    });
    const first = await import('../src/data/runtimeResources');
    vi.resetModules();
    const second = await import('../src/data/runtimeResources');
    const older = Promise.withResolvers<Response>();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(5000);
    const fetcher = vi.fn().mockReturnValueOnce(older.promise).mockResolvedValueOnce(Response.json(data('r2')))
      .mockResolvedValueOnce(Response.json(data('r3')));
    vi.stubGlobal('fetch', fetcher);
    const cold = first.loadRuntimeResources(!mode.startsWith('warm'));
    // A delayed snapshot must neither serialize the network nor hide the installed copy.
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    if (mode.startsWith('warm')) expect((await cold).offline.version).toBe('r1');
    const waiting = first.loadRuntimeResources('await-refresh');
    clock.mockReturnValue(mode.includes('rollback') || mode === 'no Web Locks' ? 100 : mode.startsWith('same tick') ? 5000 : 5001);
    await second.loadRuntimeResources(true);
    expect(await index.saved.clone().json()).toEqual(data('r2'));
    if (mode === 'warm network first') {
      older.resolve(Response.json(data('r1')));
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    hold.resolve();
    await captured.promise;
    if (mode === 'third tab') {
      clock.mockReturnValue(5002);
      vi.resetModules();
      await (await import('../src/data/runtimeResources')).loadRuntimeResources(true);
    }
    older.resolve(Response.json(data('r1')));
    const version = mode === 'third tab' ? 'r3' : 'r2';
    expect((await waiting).offline.version).toBe(version);
    expect(await index.saved.clone().json()).toEqual(data(version));
    expect(put).toHaveBeenCalledTimes(mode === 'third tab' ? 2 : 1);
  });

it.each(['far future', 'malformed'])('does not let an old %s ticket block a fresh catalogue', async mode => {
  const { index } = setup();
  vi.spyOn(Date, 'now').mockReturnValue(100);
  const ticket = (mode === 'far future' ? '9999999999999' : 'invalid') + ':' + crypto.randomUUID();
  index.saved.headers.set('X-Lingfern-Catalogue-Request', ticket);
  vi.stubGlobal('fetch', async () => Response.json(data('r2')));
  const runtime = await import('../src/data/runtimeResources');
  await runtime.loadRuntimeResources(true);
  expect(await index.saved.json()).toEqual(data('r2'));
});

it('allows a same-tick explicit refresh after our own publication without shared storage', async () => {
  const { index } = setup();
  vi.spyOn(Date, 'now').mockReturnValue(100);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(data('r2'))).mockResolvedValueOnce(Response.json(data('r3'))));
  const runtime = await import('../src/data/runtimeResources');
  await runtime.loadRuntimeResources(true);
  await runtime.loadRuntimeResources('verify');
  expect(await index.saved.json()).toEqual(data('r3'));
});

it('keeps the ordinary cold-start counter to one reservation and repairs an invalid peer copy', async () => {
  const { index } = setup();
  const getItem = vi.fn(() => '500');
  Object.defineProperty(window, 'localStorage', { value: { getItem, setItem: vi.fn() } });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(600);
  index.saved.headers.set('X-Lingfern-Catalogue-Request', '500:' + crypto.randomUUID());
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(data('r2'))).mockResolvedValueOnce(Response.json(data('r3'))));
  const runtime = await import('../src/data/runtimeResources');
  await runtime.loadRuntimeResources(true);
  expect(getItem).toHaveBeenCalledTimes(1);
  expect(await index.saved.clone().json()).toEqual(data('r2'));
  index.saved = Response.json({ invalid: true }, { headers: { 'X-Lingfern-Catalogue-Request': '700:' + crypto.randomUUID() } });
  clock.mockReturnValue(700);
  await runtime.loadRuntimeResources('verify');
  expect(await index.saved.json()).toEqual(data('r3'));
});
