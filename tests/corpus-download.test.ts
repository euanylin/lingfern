import { afterEach, expect, it, vi } from 'vitest';
import { downloadCorpusBytes } from '../src/data/corpusDownload';
import { readingQuotes } from '../src/data/readingArchive';
import { resourceDigest } from '../src/data/resourceBytes';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('releases a stalled reading index so a retry can load verified bytes', async () => {
  const file = { path: '/synthetic.json', bytes: 2, sha256: await resourceDigest('[]') };
  vi.useFakeTimers();
  const fetcher = vi.fn(async (_path: string, init?: RequestInit) => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([91]));
      init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason), { once: true });
    },
  })));
  vi.stubGlobal('fetch', fetcher);
  const first = readingQuotes(file);
  expect(readingQuotes(file)).toBe(first);
  const rejected = expect(first).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(31_000);
  await rejected;
  fetcher.mockResolvedValueOnce(new Response('[]'));
  expect(await readingQuotes(file)).toEqual([]);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('bounds the wait for archive headers and propagates explicit cancellation', async () => {
  vi.useFakeTimers();
  const stopped = vi.fn();
  vi.stubGlobal('fetch', (_path: string, init: RequestInit) => new Promise<Response>((_, reject) => {
    init.signal?.addEventListener('abort', () => { stopped(); reject(init.signal?.reason); }, { once: true });
  }));
  const file = { path: '/synthetic.zip', bytes: 2 }, options = { onProgress: vi.fn() };
  const rejected = expect(downloadCorpusBytes(file, undefined, options)).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(31_000);
  await rejected;
  const cancel = new AbortController();
  const next = downloadCorpusBytes(file, cancel.signal, options);
  cancel.abort();
  await expect(next).rejects.toMatchObject({ name: 'AbortError' });
  expect(stopped).toHaveBeenCalledTimes(2);
  expect(options.onProgress).not.toHaveBeenCalled();
});

it('extends the idle timeout while a slow archive is making progress', async () => {
  vi.useFakeTimers();
  const onProgress = vi.fn();
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      setTimeout(() => controller.enqueue(new Uint8Array([1])), 20_000);
      setTimeout(() => { controller.enqueue(new Uint8Array([2])); controller.close(); }, 40_000);
    },
  })));
  const result = downloadCorpusBytes({ path: '/synthetic.zip', bytes: 2 }, undefined, { onProgress });
  await vi.advanceTimersByTimeAsync(40_000);
  expect(await result).toEqual(new Uint8Array([1, 2]));
  expect(onProgress.mock.calls).toEqual([[1], [2]]);
});

it('discards a late archive without reporting progress after cancellation', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn(), onProgress = vi.fn(), request = new AbortController();
  let release!: (response: Response) => void;
  vi.stubGlobal('fetch', () => new Promise<Response>(resolve => { release = resolve; }));
  const pending = downloadCorpusBytes({ path: '/synthetic.zip', bytes: 2 }, request.signal, { onProgress });
  request.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  release(new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1])); }, cancel })));
  await vi.advanceTimersByTimeAsync(0);
  expect(onProgress).not.toHaveBeenCalled();
  expect(cancel).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it.each(['abort', 'idle'])('releases a stalled archive body on %s even if fetch ignores abort', async stop => {
  vi.useFakeTimers();
  const cancel = vi.fn(() => new Promise<void>(() => {})), onProgress = vi.fn();
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array([1])); }, cancel,
  });
  vi.stubGlobal('fetch', async () => new Response(body));
  const request = new AbortController();
  const result = downloadCorpusBytes({ path: '/synthetic.zip', bytes: 2 }, request.signal, { onProgress });
  const done = expect(result).rejects.toMatchObject({ name: stop === 'abort' ? 'AbortError' : 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(1);
  if (stop === 'abort') request.abort();
  await vi.advanceTimersByTimeAsync(30_000);
  await done;
  expect(onProgress.mock.calls).toEqual([[1]]);
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});
