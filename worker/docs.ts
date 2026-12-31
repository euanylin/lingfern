import { docsRoute } from '../src/shared/docs';
import { requestLocale } from '../src/shared/locale';
import { documentRobots, documentTransform } from '../src/shared/indexing';

// Serve only published build assets. Omit cookies, validators, byte ranges and search terms.
export async function serveDocs(request: Request, assets: Pick<Env['ASSETS'], 'fetch'>) {
  const url = new URL(request.url);
  const route = docsRoute(url.pathname, requestLocale(request.headers.get('Accept-Language')));
  if (!route || !['GET', 'HEAD'].includes(request.method)) return;
  if (url.pathname !== route.canonical) {
    return Response.redirect(new URL(route.canonical + url.search, url), 301);
  }
  const asset = await assets.fetch(new Request(new URL(route.file, url), { method: request.method, headers: { 'Accept-Encoding': 'identity' } }));
  if (asset.status !== 200 || request.method === 'HEAD') await asset.body?.cancel().catch(() => {});
  if (asset.status !== 200) return;
  const headers = new Headers(asset.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('Content-Type', route.contentType + '; charset=utf-8');
  headers.set('Content-Language', route.locale);
  if (!route.fixed) headers.append('Vary', 'Accept-Language');
  headers.set('Cache-Control', url.search ? 'private, no-store' : route.fixed ? 'no-cache' : 'private, no-cache');
  const robots = documentRobots(route.contentType, url.search);
  headers.set('X-Robots-Tag', robots);
  const transform = documentTransform(route, robots);
  const body = request.method === 'HEAD' ? null : transform ? transform(await asset.text()) : asset.body;
  return new Response(body, { headers });
}
