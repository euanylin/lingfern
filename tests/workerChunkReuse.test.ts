import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { chunkReference, reusableChunks, type ChunkEntry } from '../src/workerChunkReuse';

const scope = 'https://example.test/';
const source = (hash: string) => `import "./app~shared-${hash}.js"; export const css="/assets/main-${hash}.css";\n//# sourceMappingURL=Editor-${hash}.js.map`;
const expected = source('newhash2');
const integrity = 'sha256-' + createHash('sha256').update(expected).digest('base64');
const entries: ChunkEntry[] = [
  { url: 'assets/Editor-newhash2.js', revision: null, refs: [1, 2, 0], integrity },
  { url: 'assets/app~shared-newhash2.js', revision: null },
  { url: 'assets/main-newhash2.css', revision: null },
];
const url = scope + entries[0].url;
const old = scope + 'assets/Editor-oldhash1.js';
const script = (body: string) => new Response(body, { headers: {
  'Content-Type': 'text/javascript; charset=utf-8', 'Content-Encoding': 'gzip', 'Content-Length': '42',
  'Content-Security-Policy': "default-src 'none'", ETag: 'old',
} });

it('reuses only exact new bytes across split chunks and retains script policy without stale body headers', async () => {
  expect(expected.match(chunkReference)).toEqual(['app~shared-newhash2.js', 'main-newhash2.css', 'Editor-newhash2.js']);
  const reuse = reusableChunks(entries, new Set([old, scope + 'assets/Editor-aaaaaaaa.js']), scope);
  const match = vi.fn(async (key: string) => script(key === old ? source('oldhash1') : source('aaaaaaaa') + '/* different */'));
  const response = await reuse({ match } as unknown as Cache, url, new AbortController().signal);
  expect(await response?.text()).toBe(expected);
  expect(response?.headers.get('Content-Security-Policy')).toBe("default-src 'none'");
  for (const name of ['Content-Length', 'Content-Encoding', 'ETag']) expect(response?.headers.has(name)).toBe(false);
});

it('falls back to download for changed logic, stale metadata, invalid MIME, unreadable and evicted scripts', async () => {
  const reuse = reusableChunks(entries, new Set([old]), scope);
  const match = vi.fn().mockResolvedValueOnce(script(source('oldhash1') + ' // changed'))
    .mockResolvedValueOnce(script('export default 1')).mockResolvedValueOnce(new Response(source('oldhash1')))
    .mockRejectedValueOnce(new Error('cache unavailable')).mockResolvedValueOnce(undefined);
  for (let i = 0; i < 5; i++) expect(await reuse({ match } as unknown as Cache, url, new AbortController().signal)).toBeUndefined();
  expect(match).toHaveBeenCalledTimes(5);
});

it('skips unrelated cache keys and limits reads across retained generations', async () => {
  const match = vi.fn().mockResolvedValue(undefined);
  const cache = { match } as unknown as Cache;
  const signal = new AbortController().signal;
  const unrelated = new Set([url, old + '?v=1', old.replace('example.test', 'other.test'), scope + 'assets/other-oldhash1.js']);
  expect(await reusableChunks(entries, unrelated, scope)(cache, url, signal)).toBeUndefined();
  expect(match).not.toHaveBeenCalled();
  const cached = new Set(Array.from({ length: 10 }, (_, i) => old.replace('oldhash1', 'oldhash' + i)));
  const reuse = reusableChunks(entries, cached, scope);
  expect(await reuse(cache, url, signal)).toBeUndefined();
  expect(match).toHaveBeenCalledTimes(3);
  await expect(reuse(cache, url, AbortSignal.abort())).rejects.toThrow();
  expect(match).toHaveBeenCalledTimes(3);
});
