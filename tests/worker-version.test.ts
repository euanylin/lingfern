import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import worker from '../worker/index';
import { prerenderPath, renderPageHtml } from '../src/shared/seo';

// The OAuth provider runs in the workerd integration suite.
vi.mock('../worker/oauth', () => ({ oauthRoute: async () => null }));

it('keeps Worker runtime bindings and routes aligned in the production template', () => {
  const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
  const template = JSON.parse(readFileSync('worker/production.template.jsonc', 'utf8'));
  expect(template.version_metadata).toEqual(config.version_metadata);
  expect(template.compatibility_flags).toEqual(config.compatibility_flags);
  expect(template.assets.run_worker_first).toEqual(config.assets.run_worker_first);
});

it('marks the actual HTML Worker version while retaining document bodies and route cache policy', async () => {
  const id = '22222222-2222-4222-8222-222222222222';
  const shell = '<head><!--seo:start--><!--seo:end--></head><body>exact shell bytes</body>';
  const publicPage = shell.replace('exact shell bytes', 'exact public bytes');
  const fetch = vi.fn(async (request: Request) => new Response(request.method === 'POST' ? null : new URL(request.url).pathname === prerenderPath('/library/ipa') ? publicPage : shell, {
    status: request.method === 'POST' ? 405 : 200,
    headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache', 'Content-Security-Policy': "frame-ancestors 'none'" },
  }));
  const env = { LOCAL_AUTH: 'true', CF_VERSION_METADATA: { id }, ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
  const ctx = {} as ExecutionContext;
  const handle = (request: Request) => worker.fetch(request as Parameters<typeof worker.fetch>[0], env, ctx);
  const response = await handle(new Request('https://lingfern.com/today', { headers: { Accept: 'text/html' } }));
  expect(response.status).toBe(200); expect(response.headers.get('X-Lingfern-Version')).toBe(id);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store'); expect(response.headers.get('Content-Security-Policy')).toBe("frame-ancestors 'none'");
  expect(await response.text()).toBe(renderPageHtml(shell, '/today'));
  expect(fetch.mock.calls[0][0].url).toBe('https://lingfern.com/');
  const publicResponse = await handle(new Request('https://lingfern.com/library/ipa'));
  expect(publicResponse.headers.get('X-Lingfern-Version')).toBe(id);
  expect(publicResponse.headers.get('Cache-Control')).toBe('no-cache');
  expect(publicResponse.headers.get('Content-Security-Policy')).toBe("frame-ancestors 'none'");
  expect(await publicResponse.text()).toBe(renderPageHtml(publicPage, '/library/ipa'));
  expect(fetch.mock.calls[1][0].url).toBe('https://lingfern.com' + prerenderPath('/library/ipa'));
  const asset = await handle(new Request('https://lingfern.com/assets/a.js'));
  expect(asset.headers.has('X-Lingfern-Version')).toBe(false);
  const wrongMethod = await handle(new Request('https://lingfern.com/today', { method: 'POST', headers: { Accept: 'text/html' } }));
  expect(wrongMethod.status).toBe(405); expect(wrongMethod.headers.has('X-Lingfern-Version')).toBe(false);
  const unknownApi = await handle(new Request('https://lingfern.com/api/unknown'));
  expect(unknownApi.status).toBe(404); expect(unknownApi.headers.has('X-Lingfern-Version')).toBe(false);
});

it('redirects only known trailing-slash pages and gives document 404s a return link', async () => {
  const missing = '<h1>Page not found</h1><a href="/today">Back to Today</a>';
  const fetch = vi.fn(async (request: Request) => new URL(request.url).pathname === '/404' ? new Response(missing, { headers: { 'Content-Type': 'text/html' } }) : new Response(null, { status: 404 }));
  const env = { LOCAL_AUTH: 'true', ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
  const handle = (path: string, method = 'GET', accept = 'text/html') => worker.fetch(new Request('https://lingfern.com' + path, { method, headers: { Accept: accept } }) as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
  for (const path of ['/introduction', '/today', '/library', '/settings', '/settings/about', '/learn/valid-session']) {
    const response = await handle(path + '/?q=one%20two&x=1');
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('https://lingfern.com' + path + '?q=one%20two&x=1');
  }
  const response = await handle('/unknown');
  expect(response.status).toBe(404); expect(await response.text()).toBe(missing);
  const head = await handle('/unknown', 'HEAD'); expect(head.status).toBe(404); expect(await head.text()).toBe('');
  expect(await (await handle('/missing.html')).text()).toBe(missing);
  for (const path of ['/missing.js', '/missing.zip']) expect(await (await handle(path, 'GET', '*/*')).text()).toBe('');
  const api = await handle('/api/missing'); expect(api.status).toBe(404); expect(api.headers.get('Content-Type')).toContain('application/json');
});

it('requests headers only for application, documentation and missing pages', async () => {
  const id = '22222222-2222-4222-8222-222222222222';
  const fetch = vi.fn(async (request: Request) => {
    const status = new URL(request.url).pathname === '/unknown' ? 404 : 200;
    const html = '<head><!--seo:start--><!--seo:end--></head>';
    return new Response(request.method === 'HEAD' ? null : html, { status, headers: { 'Content-Type': 'text/html' } });
  });
  const env = { LOCAL_AUTH: 'true', CF_VERSION_METADATA: { id }, ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
  for (const path of ['/today', '/library/ipa', '/docs/fr/guide', '/unknown']) {
    const request = new Request('https://lingfern.test' + path, { method: 'HEAD', headers: { Accept: 'text/html' } });
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
    expect(response.status).toBe(path === '/unknown' ? 404 : 200);
    expect(response.body).toBeNull();
    if (path === '/today') expect(response.headers.get('X-Lingfern-Version')).toBe(id);
    if (path === '/docs/fr/guide') expect(response.headers.get('Content-Language')).toBe('fr');
  }
  expect(fetch.mock.calls.map(([request]) => request.method)).toEqual(Array(5).fill('HEAD'));
});

it.each([204, 206, 302, 403, 503])('distinguishes an upstream %i from an absent article', async status => {
  for (const method of ['GET', 'HEAD']) {
    const cancel = vi.fn();
    const fetch = vi.fn(async () => new Response(status === 204 ? null : new ReadableStream({ cancel }), {
      status, headers: { Location: '/prerender/internal' },
    }));
    const env = { ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
    const request = new Request('https://lingfern.test/docs/en/guide', { method });
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
    expect(fetch).toHaveBeenCalledOnce();
    expect(response.status).toBe(status >= 400 ? status : 502);
    expect(response.body).toBeNull();
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.has('Location')).toBe(false);
    if (status !== 204) expect(cancel).toHaveBeenCalledOnce();
  }
});

it('does not publish unreadable or blank article text when adapting a neutral link', async () => {
  for (const body of [null, '  ', new Uint8Array([0x61, 0xff]), new ReadableStream({ start(c) { c.error(Error('offline')); } })]) {
    const env = { ASSETS: { fetch: async () => new Response(body) } } as unknown as Parameters<typeof worker.fetch>[1];
    const request = new Request('https://lingfern.test/docs/guide');
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
    expect(response.status).toBe(502);
    expect(response.body).toBeNull();
  }
});

it('rejects a broken application shell before rendering route metadata', async () => {
  const env = { LOCAL_AUTH: 'true', CF_VERSION_METADATA: { id: 'local' } };
  for (const candidate of [new Response(null, { status: 204 }), new Response('part', { status: 206 }),
    new Response('   '), new Response(Uint8Array.of(97, 255)), new Response('x'.repeat(65537))]) {
    const request = new Request('https://lingfern.test/today');
    const assets = { ASSETS: { fetch: async () => candidate } };
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0],
      { ...env, ...assets } as unknown as Parameters<typeof worker.fetch>[1], {} as ExecutionContext);
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.has('X-Lingfern-Version')).toBe(false);
    expect(response.body).toBeNull();
  }
});

it('serves HEAD and missing pages without waiting for a discarded body to settle', async () => {
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const fetch = async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path === '/404' && request.method === 'GET') return new Response('Back to Today');
    return new Response(new ReadableStream({ cancel }), { status: path === '/missing' ? 404 : 200 });
  };
  const env = { LOCAL_AUTH: 'true', CF_VERSION_METADATA: { id: 'local' }, ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
  for (const [path, method] of [['/today', 'HEAD'], ['/docs/guide', 'HEAD'], ['/missing', 'HEAD'], ['/missing', 'GET']]) {
    const request = new Request('https://lingfern.test' + path, { method, headers: { Accept: 'text/html' } });
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
    expect(response.status).toBe(path === '/missing' ? 404 : 200);
    expect(await response.text()).toBe(method === 'GET' ? 'Back to Today' : '');
  }
  expect(cancel).toHaveBeenCalledTimes(5);
});

it('releases discarded document responses and keeps the chosen 404 readable', async () => {
  for (const fallback of ['custom', 'missing', 'offline']) {
    const cancelled: string[] = [];
    const fetch = async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/404' && fallback === 'custom') return new Response('return to Today');
      if (path === '/404' && fallback === 'offline') throw new TypeError('Unavailable');
      if (path === '/docs/en/missing' && fallback !== 'custom') return new Response('original', { status: 404 });
      return new Response(new ReadableStream({ cancel() { cancelled.push(path); } }), { status: 404 });
    };
    const env = { LOCAL_AUTH: 'true', ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
    const request = new Request('https://lingfern.test/docs/en/missing', { headers: { Accept: 'text/html' } });
    const response = await worker.fetch(request as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe(fallback === 'custom' ? 'return to Today' : 'original');
    const discarded = ['/prerender/docs/en/missing.html.txt'];
    if (fallback !== 'offline') discarded.push(fallback === 'custom' ? '/docs/en/missing' : '/404');
    expect(cancelled).toEqual(discarded);
  }
});
