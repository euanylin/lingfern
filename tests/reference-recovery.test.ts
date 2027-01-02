import { afterEach, expect, it, vi } from 'vitest';
import { readWithReconnect } from '../src/app/useReferenceData';
import { serveDocument } from '../src/docs/service';
import { loadSearch } from '../src/docs/search';
import { recentDocs } from '../src/shared/docCache';
import { readJsonStream, referenceJson } from '../src/shared/referenceJson';
import { lookupDictionary, lookupDictionarySense, suggestDictionary } from '../src/shared/dictionary';
import { loadWordNetPos } from '../src/shared/wordnet-pos';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function stalledBody(signal?: AbortSignal | null) {
  return new Response(new ReadableStream<Uint8Array>({ start(controller) {
    controller.enqueue(new TextEncoder().encode('{'));
    signal?.addEventListener('abort', () => controller.error(signal.reason), { once: true });
  } }));
}

it('retries interrupted reads once per reconnect and ignores late results after cleanup', async () => {
  const events = new EventTarget();
  vi.stubGlobal('window', events);
  const online = () => events.dispatchEvent(new Event('online'));
  const first = Promise.withResolvers<number>(), final = Promise.withResolvers<number>();
  const read = vi.fn<() => Promise<number>>().mockReturnValueOnce(first.promise)
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(3).mockReturnValueOnce(final.promise);
  const ready = vi.fn(), failed = vi.fn();
  readWithReconnect(read, ready, failed);
  online(); online();
  expect(read).toHaveBeenCalledOnce();
  first.reject(new Error('offline'));
  await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
  expect(read).toHaveBeenCalledTimes(2);
  online();
  await vi.waitFor(() => expect(ready).toHaveBeenCalledWith(3));
  online();
  const stop = readWithReconnect(read, ready);
  stop();
  final.resolve(4);
  await final.promise;
  online();
  expect(read).toHaveBeenCalledTimes(4);
  expect(ready).toHaveBeenCalledOnce();
});

it('skips stale spelling rankings without cancelling the shared index', async () => {
  let current = true;
  const read = vi.fn(async () => Response.json(['education', 'educator']));
  vi.stubGlobal('fetch', read);
  const stale = suggestDictionary('edu', () => current);
  const latest = suggestDictionary('education', () => true);
  current = false;
  expect(await stale).toEqual([]);
  expect((await latest)[0]).toBe('education');
  expect(read).toHaveBeenCalledOnce();
});

it('releases a stalled dictionary bucket for all readers and retries on the next lookup', async () => {
  vi.useFakeTimers();
  const read = vi.fn(async (_path: string, init?: RequestInit) => stalledBody(init?.signal));
  vi.stubGlobal('fetch', read);
  const first = lookupDictionary('zebra'), other = lookupDictionary('zebrafish');
  expect(read).toHaveBeenCalledOnce();
  const results = Promise.allSettled([first, other]);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await results).toMatchObject([0, 1].map(() => ({ status: 'rejected', reason: { name: 'TimeoutError' } })));
  read.mockResolvedValueOnce(Response.json({ zebra: [{ id: 'zebra%1:05:00::', definition: 'example', pos: 'noun' }] }));
  expect((await lookupDictionary('zebra')).senses[0].definition).toBe('example');
  expect(read).toHaveBeenCalledTimes(2);
});

it('retains direct readings when the forms body stalls and restores irregulars on retry', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('navigator', { onLine: true });
  let stalled = true;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('forms.json')) return stalled ? stalledBody(init?.signal) : Response.json({ sat: ['sit'] });
    return Response.json({ sat: 1, sit: 10 << 4 });
  });
  const first = loadWordNetPos(['sat']);
  await vi.advanceTimersByTimeAsync(30_000);
  expect((await first)?.('sat')).toEqual([['noun', 1]]);
  stalled = false;
  expect((await loadWordNetPos(['sat']))?.('sat')).toEqual([['noun', 1], ['verb', 10]]);
});

it.each([false, true])('only interrupts a stalled document request if a copy exists (cached: %s)', async cached => {
  vi.useFakeTimers();
  const url = new URL('https://lingfern.test/docs/fr/guide');
  const event = { waitUntil: vi.fn() } as unknown as FetchEvent;
  vi.stubGlobal('caches', { match: async (path: string, { cacheName }: { cacheName: string }) =>
    cached && path === url.pathname && cacheName === recentDocs ? new Response('saved') : undefined });
  const aborted = vi.fn();
  vi.stubGlobal('fetch', (_: Request, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
    const timer = setTimeout(() => resolve(new Response('slow')), 20_000);
    init?.signal?.addEventListener('abort', () => { clearTimeout(timer); aborted(); reject(init.signal?.reason); }, { once: true });
  }));
  const read = serveDocument(new Request(url), url, event);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(aborted).toHaveBeenCalledTimes(cached ? 1 : 0);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await (await read).text()).toBe(cached ? 'saved' : 'slow');
});

it('keeps one slow bucket alive for both lookup and saved definitions while bytes arrive', async () => {
  vi.useFakeTimers();
  const id = 'quartz%1:27:00::', entry = { id, pos: 'noun', definition: 'synthetic' };
  const bytes = new TextEncoder().encode(JSON.stringify({ quartz: [entry] }));
  const read = vi.fn(async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      setTimeout(() => controller.enqueue(bytes.slice(0, 1)), 20_000);
      setTimeout(() => { controller.enqueue(bytes.slice(1)); controller.close(); }, 40_000);
    },
  })));
  vi.stubGlobal('fetch', read);
  const done = expect(Promise.all([lookupDictionary('quartz'), lookupDictionarySense(id)]))
    .resolves.toMatchObject([{ senses: [entry] }, { term: 'quartz', definition: 'synthetic' }]);
  await vi.advanceTimersByTimeAsync(40_000);
  await done;
  expect(read).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('allows retry despite a fetch ignoring abort and discards the late body', async () => {
  vi.useFakeTimers();
  let release!: (response: Response) => void;
  const read = vi.fn(() => new Promise<Response>(resolve => { release = resolve; }));
  vi.stubGlobal('fetch', read);
  const stalled = expect(lookupDictionary('xylophone')).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(30_000);
  await stalled;
  read.mockResolvedValueOnce(Response.json({ xylophone: [{ id: 'x', pos: 'noun', definition: 'retry' }] }));
  expect((await lookupDictionary('xylophone')).senses[0].definition).toBe('retry');
  const cancel = vi.fn();
  release(new Response(new ReadableStream({ cancel })));
  await vi.advanceTimersByTimeAsync(0);
  expect(cancel).toHaveBeenCalledOnce();
  expect((await lookupDictionary('xylophone')).senses[0].definition).toBe('retry');
  expect(read).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it.each(['abort', 'limit', 'progress'])('unlocks a reference stream after %s even if cleanup stalls', async reason => {
  const stop = new AbortController(), cancel = vi.fn(() => new Promise<void>(() => {}));
  const stream = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(Uint8Array.of(123, 125)); }, cancel,
  });
  const pending = readJsonStream(stream, stop.signal, () => {
    if (reason === 'progress') throw Error('PROGRESS');
  }, reason === 'limit' ? 1 : 2);
  if (reason === 'abort') stop.abort(Error('ABORTED'));
  await expect(pending).rejects.toThrow(reason === 'abort' ? 'ABORTED' : reason === 'limit' ? 'REFERENCE_SIZE' : 'PROGRESS');
  expect(cancel).toHaveBeenCalledOnce();
  expect(stream.locked).toBe(false);
});

it.each(['abort', 'idle'] as const)('stops a reference body on %s without extending the deadline for empty chunks', async reason => {
  vi.useFakeTimers();
  const cancel = vi.fn(), request = new AbortController();
  const read = vi.fn(async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) { setTimeout(() => controller.enqueue(new Uint8Array()), 20_000); }, cancel,
  })));
  vi.stubGlobal('fetch', read);
  const path = '/ipa/entries.json';
  const pending = referenceJson(path, 'REFERENCE_UNAVAILABLE', { signal: request.signal, cache: 'reload' });
  const done = expect(pending).rejects.toMatchObject({ name: reason === 'abort' ? 'AbortError' : 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(20_000);
  if (reason === 'abort') request.abort();
  await vi.advanceTimersByTimeAsync(reason === 'idle' ? 10_000 : 0);
  await done;
  expect(read).toHaveBeenCalledWith(path, expect.objectContaining({ cache: 'reload' }));
  expect(cancel).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it.each(['interrupted', 'stalled', 'slow', 'uncached'])('handles article bodies after headers arrive (%s)', async scenario => {
  vi.useFakeTimers();
  const url = new URL('https://lingfern.test/docs/fr/guide');
  const put = vi.fn(), cancel = vi.fn();
  const event = { waitUntil: vi.fn() } as unknown as FetchEvent;
  vi.stubGlobal('caches', {
    match: async (key: string, { cacheName }: { cacheName: string }) =>
      scenario !== 'uncached' && key === url.pathname && cacheName === recentDocs ? new Response('saved') : undefined,
    open: async () => ({ put }),
  });
  const live = new Response(new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new Uint8Array([65]));
      if (scenario === 'interrupted') setTimeout(() => c.error(new TypeError('Disconnected')), 100);
      if (scenario === 'stalled') setTimeout(() => c.enqueue(new Uint8Array()), 6_000);
      if (scenario === 'slow') setTimeout(() => c.enqueue(new Uint8Array([66])), 6_000);
      if (scenario === 'slow' || scenario === 'uncached') setTimeout(() => c.close(), 12_000);
    }, cancel,
  }), { headers: { 'Content-Type': 'text/html', 'Content-Language': 'fr' } });
  vi.stubGlobal('fetch', async () => live);
  const read = serveDocument(new Request(url), url, event);
  const saved = scenario === 'interrupted' || scenario === 'stalled';
  const done = expect(read.then(r => r.text())).resolves.toBe(saved ? 'saved' : scenario === 'slow' ? 'AB' : 'A');
  await vi.advanceTimersByTimeAsync(12_000);
  await done;
  if (!saved) expect(await read).toBe(live);
  expect(put).toHaveBeenCalledTimes(saved ? 0 : 1);
  expect(cancel).toHaveBeenCalledTimes(scenario === 'stalled' ? 1 : 0);
  expect(vi.getTimerCount()).toBe(0);
});

it.each([200, 302, 404, 503])('uses a saved index only for an empty 200 or a server failure (HTTP %i)', async status => {
  const index = [{ slug: 'guide', title: 'Saved article', description: 'Offline', group: 'start', sections: [] }];
  const match = vi.fn(async (key: string, { cacheName }: { cacheName: string }) =>
    key === '/docs/fr/search.json' && cacheName === recentDocs ? Response.json(index) : undefined);
  vi.stubGlobal('caches', { match });
  vi.stubGlobal('fetch', async () => new Response(null, { status }));
  const read = loadSearch('fr', { start: 'Start' });
  if (status === 302 || status === 404) {
    await expect(read).rejects.toThrow('SEARCH');
    expect(match).not.toHaveBeenCalled();
  } else expect((await read)('saved').hits[0].entry.slug).toBe('guide');
});

it('forwards slow search progress through the worker even when an older index is saved', async () => {
  vi.useFakeTimers();
  const index = (title: string) => [{ slug: 'guide', title, description: '', group: 'start', sections: [] }];
  const url = new URL('https://lingfern.test/docs/fr/search.json');
  vi.stubGlobal('caches', {
    match: async (key: string, { cacheName }: { cacheName: string }) =>
      key === url.pathname && cacheName === recentDocs ? Response.json(index('Saved')) : undefined,
    open: async () => ({ put: vi.fn() }),
  });
  const bytes = new TextEncoder().encode(JSON.stringify(index('Live')));
  vi.stubGlobal('fetch', async (path: string | Request, init?: RequestInit) => {
    if (typeof path === 'string') return serveDocument(new Request(url, init), url, { waitUntil: vi.fn() } as unknown as FetchEvent);
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 6; i++) setTimeout(() => {
          if (init?.signal?.aborted) return;
          controller.enqueue(i === 5 ? bytes.slice(i) : bytes.slice(i, i + 1));
          if (i === 5) controller.close();
        }, 6_000 * (i + 1));
      },
    }), { headers: { 'Content-Language': 'fr', 'Content-Type': 'application/json' } });
  });
  const read = loadSearch('fr', { start: 'Introduction' });
  await vi.advanceTimersByTimeAsync(36_000);
  expect((await read)('Live').hits[0]?.entry.title).toBe('Live');
  expect(vi.getTimerCount()).toBe(0);
});
