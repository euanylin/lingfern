import { expect, it, vi } from 'vitest';
import { archiveReader } from '../src/data/listeningStart';
import { listeningRanges, priorityHeader } from '../src/shared/listeningRanges';
import { listeningStream } from '../worker/listeningStream';

const filename = 'listening-travel-5aa64a886921.zip';
const endpoint = 'https://example.test/api/listening-stream/' + filename;
const source = Uint8Array.from({ length: 113 }, (_, i) => i);
function stream(bytes: Uint8Array, step: number) {
  let i = 0;
  return new ReadableStream<Uint8Array>({ pull(controller) {
    if (i >= bytes.length) controller.close();
    else { controller.enqueue(bytes.slice(i, i + step)); i += step; }
  } });
}

it.each(['0-7', '5-23,65-112', '4-8,8-24', '2-6,45-113'])('delivers %s first and reconstructs the exact archive across chunk boundaries', async priority => {
  const read = vi.fn(async (request: Request) => {
    expect(request.url).toBe('https://example.test/source-packs/' + filename);
    expect([...request.headers.keys()]).toEqual(['accept-encoding']);
    return new Response(stream(source, 13), { headers: { 'Content-Type': 'application/zip' } });
  });
  const request = new Request(endpoint, { headers: { [priorityHeader]: priority, Cookie: 'fixture', Authorization: 'fixture' } });
  const response = await listeningStream(request, { fetch: read } as unknown as Env['ASSETS']);
  expect(response.headers.get(priorityHeader)).toBe(priority);
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  const plan = listeningRanges(priority, source.length)!;
  const data = new Uint8Array(await response.arrayBuffer());
  const spans = [...plan.first, ...plan.rest];
  expect(data).toEqual(new Uint8Array(spans.flatMap(([a, b]) => [...source.slice(a, b)])));
  for (const step of [1, 9, 56, 113]) {
    const reader = archiveReader(stream(data, step), source.length);
    await reader.read(plan.first);
    for (const [a, b] of plan.first) expect(reader.bytes.slice(a, b)).toEqual(source.slice(a, b));
    expect(await reader.finish(plan.rest)).toEqual(source);
  }
});

it('only accepts bounded GETs for site listening packages and ordered non-overlapping positions', async () => {
  const read = vi.fn();
  const invalid = ['0-0', '', '-1-2', '20-19', '1-10,3-20', '4-6,0-2', '0-1,1-2,2-3', '1-99999999'];
  const requests = invalid.map(priority => new Request(endpoint, { headers: { [priorityHeader]: priority } }));
  const headers = { [priorityHeader]: '1-42' };
  requests.push(new Request(endpoint, { method: 'POST', headers }), new Request(endpoint + '?key=fixture', { headers }),
    new Request(endpoint.replace('listening-travel-', 'reading-travel-'), { headers }),
    new Request(endpoint.replace('travel', 'travel%2Fsecret'), { headers }));
  for (const request of requests) expect((await listeningStream(request, { fetch: read } as unknown as Env['ASSETS'])).status).toBe(404);
  expect(read).not.toHaveBeenCalled();
  expect(listeningRanges('0-44', 43)).toBeUndefined();
});

it('closes a cancelled asset before opening the tail, and rejects short and oversized bodies', async () => {
  const stop = vi.fn();
  const read = vi.fn(async () => new Response(new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(4)); }, cancel: stop,
  }), { headers: { 'Content-Type': 'application/zip' } }));
  const response = await listeningStream(new Request(endpoint, { headers: { [priorityHeader]: '4-52' } }), { fetch: read } as unknown as Env['ASSETS']);
  const reader = response.body!.getReader();
  await reader.read();
  await reader.cancel();
  expect(read).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledOnce();
  for (const bytes of [source.slice(1), new Uint8Array(114)]) {
    const archive = archiveReader(stream(bytes, 7), source.length);
    await expect(archive.finish([[0, source.length]])).rejects.toThrow('CORPUS_INTEGRITY');
  }
});

it('cancels a pending upstream read without waiting for another chunk', async () => {
  const stop = vi.fn();
  const read = vi.fn(async () => new Response(new ReadableStream({ cancel: stop }), { headers: { 'Content-Type': 'application/zip' } }));
  const response = await listeningStream(new Request(endpoint, { headers: { [priorityHeader]: '3-77' } }), { fetch: read } as unknown as Env['ASSETS']);
  const reader = response.body!.getReader();
  const first = reader.read();
  await reader.cancel();
  expect((await first).done).toBe(true);
  expect(read).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledOnce();
});

it('allows steady transfers past two minutes and times out only an idle read', async () => {
  vi.useFakeTimers();
  try {
    const download = new AbortController();
    let send!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start(controller) {
      send = controller;
      download.signal.addEventListener('abort', () => controller.error(download.signal.reason));
    } });
    const archive = archiveReader(body, 8, download);
    for (let i = 0; i < 7; i++) {
      const piece = archive.read([[i, i + 1]]);
      vi.advanceTimersByTime(20_000);
      send.enqueue(Uint8Array.of(i));
      await piece;
    }
    expect(download.signal.aborted).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    const stalled = expect(archive.finish([[7, 8]])).rejects.toMatchObject({ name: 'TimeoutError' });
    vi.advanceTimersByTime(30_000);
    await stalled;
    expect(download.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});
