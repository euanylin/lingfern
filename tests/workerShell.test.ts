import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { renderPageHtml } from '../src/shared/seo';
import { localeSchema } from '../src/shared/locale';
import { ensureShell, startupAssets, verifiedAsset, verifiedShell } from '../src/workerShell';

const shell = renderPageHtml(readFileSync('index.html', 'utf8').replace('/src/main.tsx', '/assets/current-12345678.js'), '/');
const revision = createHash('sha256').update(shell).digest('hex');
const key = 'https://example.test/index.html?__WB_REVISION__=' + revision;
const stale = shell.replace('current-12345678', 'earlier-12345678');
const response = (html: string) => new Response(html, { headers: {
  'Content-Type': 'text/html; charset=utf-8', 'Content-Language': 'ar', Vary: 'Accept-Language',
  'Content-Security-Policy': "script-src 'self'", ETag: 'obsolete', 'Content-Encoding': 'gzip',
} });
afterEach(() => vi.unstubAllGlobals());

it('checks the actual startup bytes and MIME types of reused cache entries', async () => {
  const urls = startupAssets('<script src="/appearance.js"></script><link href="/assets/page.css"><link href="/favicon.png">', 'https://example.test');
  expect([...urls]).toEqual(['https://example.test/appearance.js', 'https://example.test/assets/page.css']);
  const css = 'body{}';
  const integrity = 'sha256-' + createHash('sha256').update(css).digest('base64');
  const match = vi.fn();
  const check = () => verifiedAsset({ match } as unknown as Cache, 'key', '/assets/page.css', integrity);
  for (const [body, type] of [[css, 'text/html'], ['stale', 'text/css'], [css, 'text/css; charset=utf-8']]) {
    match.mockResolvedValueOnce(new Response(body, { headers: { 'Content-Type': type } }));
    expect(await check()).toBe(body === css && type.startsWith('text/css'));
  }
});

it.each(localeSchema.options)('checks a localized %s index against the built shell and preserves policy', async locale => {
  const result = await verifiedShell(response(renderPageHtml(shell, '/', '', locale)), revision);
  expect(await result?.text()).toBe(shell);
  expect(result?.headers.get('Content-Security-Policy')).toBe("script-src 'self'");
  for (const name of ['Vary', 'ETag', 'Content-Encoding']) expect(result?.headers.has(name)).toBe(false);
});

it('rejects a stale 200, login page, wrong MIME or HTTP failure', async () => {
  for (const item of [response(stale), response('<html>login</html>'), new Response(shell),
    new Response(shell, { status: 503, headers: { 'Content-Type': 'text/html' } })]) {
    expect(await verifiedShell(item, revision)).toBeUndefined();
  }
});

it('repairs a bad cached entry only with verified bytes, then works without a network', async () => {
  const match = vi.fn().mockImplementation(() => response(stale));
  const put = vi.fn();
  const cache = { match, put } as unknown as Cache;
  const fetch = vi.fn().mockResolvedValueOnce(response(stale)).mockResolvedValueOnce(response(shell));
  vi.stubGlobal('fetch', fetch);
  await expect(ensureShell(cache, key, revision)).rejects.toThrow('UPDATE_SHELL_MISMATCH');
  expect(put).not.toHaveBeenCalled();
  await ensureShell(cache, key, revision);
  expect(put).toHaveBeenCalledWith(key, expect.any(Response));
  match.mockResolvedValueOnce(put.mock.calls[0][1]);
  expect(await (await ensureShell(cache, key, revision)).text()).toBe(shell);
  expect(fetch).toHaveBeenCalledTimes(2);
});
