import { docsRoute } from '../src/shared/docs';
import { readDocumentText } from '../src/shared/docCache';
import { requestLocale } from '../src/shared/locale';
import { documentRobots, documentTransform } from '../src/shared/indexing';
import { discardBody } from './body';

export function unavailableAsset(status = 502) {
  return new Response(null, {
    status: status >= 400 ? status : 502,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

// Serve only published build assets. Omit cookies, validators, byte ranges and search terms.
export async function serveDocs(request: Request, assets: Pick<Env['ASSETS'], 'fetch'>) {
  const url = new URL(request.url);
  const route = docsRoute(url.pathname, requestLocale(request.headers.get('Accept-Language')));
  if (!route || !['GET', 'HEAD'].includes(request.method)) return;
  if (url.pathname !== route.canonical) {
    return Response.redirect(new URL(route.canonical + url.search, url), 301);
  }
  const head = request.method === 'HEAD';
  const source = new Request(new URL(route.file, url), { method: request.method, headers: { 'Accept-Encoding': 'identity' } });
  let asset: Response;
  try { asset = await assets.fetch(source); }
  catch { return unavailableAsset(); }
  if (asset.status !== 200 || head) discardBody(asset.body);
  // Only an absent file should reach the public 404 handler. An outage can use a saved edition.
  if (asset.status === 404) return;
  if (asset.status !== 200 || (!head && !asset.body)) return unavailableAsset(asset.status);
  const headers = new Headers(asset.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('Content-Type', route.contentType + '; charset=utf-8');
  headers.set('Content-Language', route.locale);
  if (!route.fixed) headers.append('Vary', 'Accept-Language');
  headers.set('Cache-Control', url.search ? 'private, no-store' : route.fixed ? 'no-cache' : 'private, no-cache');
  const robots = documentRobots(route.contentType, url.search);
  headers.set('X-Robots-Tag', robots);
  const transform = documentTransform(route, robots);
  if (head || !transform) return new Response(head ? null : asset.body, { headers });
  try {
    const html = await readDocumentText(asset);
    return html.trim() ? new Response(transform(html), { headers }) : unavailableAsset();
  } catch { return unavailableAsset(); }
}
