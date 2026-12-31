import { expect, it, vi } from 'vitest';

vi.stubGlobal('self', {});
const { cachedRange } = await import('../src/workerRange');
vi.unstubAllGlobals();

const request = (range: string) => new Request('https://lingfern.test/audio/example.mp3', { headers: { Range: range } });

it.each([
  ['0-0', '0', '0-0'], ['3-6', '3456', '3-6'], ['7-', '789', '7-9'], ['-2', '89', '8-9'],
  ['8-10', '89', '8-9'], ['8-99999999', '89', '8-9'], ['-11', '0123456789', '0-9'],
])('returns the exact cached bytes for %s', async (range, body, interval) => {
  const variants: HeadersInit[] = [{}, { 'Content-Length': '10' }, { 'Content-Encoding': 'gzip', 'Content-Length': '30' }];
  for (const variant of variants) {
    const headers = new Headers(variant);
    headers.set('Content-Type', 'audio/mpeg');
    const response = await cachedRange(request('bytes=' + range), new Response('0123456789', { headers }));
    expect(response.status).toBe(206);
    expect(response.headers.get('Content-Range')).toBe('bytes ' + interval + '/10');
    expect(response.headers.get('Content-Length')).toBe(String(body.length));
    expect(response.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(response.headers.has('Content-Encoding')).toBe(false);
    expect(await response.text()).toBe(body);
  }
});

it.each(['10-', '11-20', '9-1', '-', '-0', '1-2,3-5', 'invalid0-2', '0-2x'])('rejects an unsatisfiable or unsupported range %s', async range => {
  const response = await cachedRange(request('bytes=' + range), new Response('0123456789'));
  expect(response.status).toBe(416);
  expect(response.headers.get('Content-Range')).toBe('bytes */10');
  expect(await response.text()).toBe('');
});

it('keeps existing partial responses and rejects ranges on an empty file', async () => {
  const partial = new Response('abc', { status: 206 });
  expect(await cachedRange(request('bytes=0-2'), partial)).toBe(partial);
  const empty = await cachedRange(request('bytes=0-'), new Response(null));
  expect(empty.status).toBe(416);
  expect(empty.headers.get('Content-Range')).toBe('bytes */0');
});
