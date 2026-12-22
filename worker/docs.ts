import { docsRoute } from '../src/shared/docs';
import { requestLocale } from '../src/shared/locale';

// Only published, build-time files can be served here. Do not forward cookies,
// client validators, ranges, or a reader's search terms to the asset binding.
export async function serveDocs(request: Request, assets: Pick<Env['ASSETS'], 'fetch'>) {
  const url = new URL(request.url);
  const route = docsRoute(url.pathname, requestLocale(request.headers.get('Accept-Language')));
  if (!route || !['GET', 'HEAD'].includes(request.method)) return;
  if (url.pathname !== route.canonical) {
    return Response.redirect(new URL(route.canonical + url.search, url), 301);
  }
  const asset = await assets.fetch(new Request(new URL(route.file, url), { headers: { 'Accept-Encoding': 'identity' } }));
  if (asset.status !== 200) return;
  const headers = new Headers(asset.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('Content-Type', route.contentType + '; charset=utf-8');
  headers.set('Content-Language', route.locale);
  if (!route.fixed) headers.append('Vary', 'Accept-Language');
  headers.set('Cache-Control', url.search ? 'private, no-store' : route.fixed ? 'no-cache' : 'private, no-cache');
  headers.set('X-Robots-Tag', !url.search && route.contentType === 'text/html' ? 'index, follow' : 'noindex, follow');
  return new Response(request.method === 'HEAD' ? null : asset.body, { headers });
}
