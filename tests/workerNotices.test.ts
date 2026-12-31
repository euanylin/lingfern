import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { packedNotices } from '../src/workerNotices';
import type { ChunkEntry } from '../src/workerChunkReuse';

const scope = 'https://example.test/';
const text = '\ufeffCopyright © A\r\n\n完整条款。\n';
const body = JSON.stringify({ same: text });
const notices = { sha256: createHash('sha256').update(body).digest('hex'), bytes: Buffer.byteLength(body) };
const entries: ChunkEntry[] = [
  { url: 'licenses/first/LICENSE', revision: 'same', notices },
  { url: 'licenses/@example/NOTICE.md', revision: 'same' },
  { url: 'licenses/other/LICENSE', revision: 'changed' },
  { url: 'assets/example.js', revision: 'same' },
];
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('shares a single verified transfer while retaining separate plain-text responses and exact bytes', async () => {
  const fetch = vi.fn(async () => new Response(body));
  vi.stubGlobal('fetch', fetch);
  const read = packedNotices(entries, scope, new AbortController().signal)!;
  expect(read(scope + entries[3].url)).toBeUndefined();
  expect(read('https://other.test/' + entries[0].url)).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
  const [first, second, missing] = await Promise.all(entries.map(entry => read(scope + entry.url)));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(missing).toBeUndefined();
  for (const response of [first, second]) {
    expect(response?.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(response?.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(Buffer.from(await response!.arrayBuffer())).toEqual(Buffer.from(text));
  }
});

it('leaves individual downloads available after a missing, truncated or corrupted batch', async () => {
  expect(packedNotices(entries.slice(1), scope, new AbortController().signal)).toBeUndefined();
  for (const response of [new Response(null, { status: 404 }), new Response(body.slice(1)), new Response(body.replace('A', 'B'))]) {
    const fetch = vi.fn(async () => response);
    vi.stubGlobal('fetch', fetch);
    const read = packedNotices(entries, scope, new AbortController().signal)!;
    expect(await read(scope + entries[0].url)).toBeUndefined();
    expect(await read(scope + entries[1].url)).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  }
});

it('does not populate a cancelled installation with late results', async () => {
  const controller = new AbortController();
  vi.stubGlobal('fetch', async () => new Response(body));
  const read = packedNotices(entries, scope, controller.signal)!;
  const pending = read(scope + entries[0].url);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
});

it('falls back to individual notices if a detached batch body ignores its timeout', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const fetch = vi.fn(async () => new Response(stream));
  vi.stubGlobal('fetch', fetch);
  const read = packedNotices(entries, scope, new AbortController().signal)!;
  const first = read(scope + entries[0].url);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await first).toBeUndefined(); expect(await read(scope + entries[1].url)).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(1); expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false); expect(vi.getTimerCount()).toBe(0);
});
