import { canonicalPagePath, pageRoute } from '../src/shared/pageRoutes';
import { sharingRoute, cleanupShares, type SharingEnv } from './sharing';
import { webhookRoute } from './webhook';
import { authRoute, privateJson } from './auth';
import { repositoryRoute } from './repository';
import { oauthRoute, type OAuthEnv } from './oauth';
import { pageSeo, prerenderPath, renderPageHtml } from '../src/shared/seo';
import { writingRoute, writingMcpRoute, writingExtensionRoute } from './writing';
import { requestLocale } from '../src/shared/locale';
import { agentRoute } from './agents';
import { agentPairRoute } from './agentPairs';
import { serveDocs, unavailableAsset } from './docs';
import { discardBody } from './body';
import { readDocumentText } from '../src/shared/docCache';
import { listeningStream } from './listeningStream';

function unindexed(response: Response) {
  const result = new Response(response.body, response);
  result.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return result;
}

export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(cleanupShares(env)); },
  async fetch(request, env, ctx) {
    const pathname = new URL(request.url).pathname;
    if (pathname.startsWith('/api/listening-stream/')) return unindexed(await listeningStream(request, env.ASSETS));
    if (pathname === '/docs' || pathname.startsWith('/docs/')) {
      const document = await serveDocs(request, env.ASSETS);
      if (document) return document;
    }
    const pair = await agentPairRoute(request, env);
    if (pair) return unindexed(pair);
    const oauth = await oauthRoute(request, env, ctx);
    if (oauth) return unindexed(oauth);
    const webhook = await webhookRoute(request, env);
    if (webhook) return unindexed(webhook);
    const auth = await authRoute(request, env);
    if (auth) return unindexed(auth);
    const repository = await repositoryRoute(request, env);
    if (repository) return unindexed(repository);
    const sharing = await agentRoute(request,env) ?? await sharingRoute(request, env);
    if (sharing) return unindexed(sharing);
    const writing = await writingRoute(request, env) ?? await writingMcpRoute(request, env) ?? await writingExtensionRoute(request, env);
    if (writing) return unindexed(writing);
    if (/^\/(api|mcp|oauth)(\/|$)/.test(pathname) || pathname.startsWith('/.well-known/')) {
      return unindexed(privateJson({ error: 'NOT_AVAILABLE' }, 404));
    }
    const accept = request.headers.get('Accept') ?? '*/*';
    const canonical = canonicalPagePath(pathname);
    if (canonical && ['GET', 'HEAD'].includes(request.method)) return Response.redirect(new URL(canonical + new URL(request.url).search, request.url).href, 301);
    if ((pathname === '/' || pageRoute(pathname)) && ['GET', 'HEAD'].includes(request.method) && ['text/html', 'application/xhtml+xml', '*/*'].some(type => accept.includes(type))) {
      const headers = new Headers(request.headers);
      for (const key of ['if-none-match', 'if-modified-since', 'range']) headers.delete(key);
      headers.set('Accept-Encoding', 'identity');
      const search = new URL(request.url).search;
      const locale = requestLocale(request.headers.get('Accept-Language'));
      const page = prerenderPath(pathname, locale, search);
      const asset = await env.ASSETS.fetch(new Request(new URL(page || '/', request.url), { method: request.method, headers }));
      if (!asset.ok) return asset;
      let html: string | null = null;
      if (asset.status !== 200 || request.method === 'HEAD') discardBody(asset.body);
      if (asset.status !== 200) return unavailableAsset();
      if (request.method !== 'HEAD') {
        const template = await readDocumentText(asset).catch(() => '');
        if (!template.trim() || template.length > (page ? 1024 * 1024 : 65536)) return unavailableAsset();
        html = renderPageHtml(template, pathname, search, locale);
      }
      const seo = pageSeo(pathname, search, locale);
      const responseHeaders = new Headers(asset.headers);
      for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) responseHeaders.delete(key);
      responseHeaders.set('Content-Type', 'text/html; charset=utf-8');
      responseHeaders.set('Content-Language', locale);
      responseHeaders.append('Vary', 'Accept-Language');
      responseHeaders.set('X-Lingfern-Version', env.CF_VERSION_METADATA.id);
      responseHeaders.set('X-Robots-Tag', seo.robots);
      responseHeaders.set('Cache-Control', search || seo.robots.startsWith('noindex') ? 'private, no-store' : 'no-cache');
      return new Response(html, { status: asset.status, headers: responseHeaders });
    }
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404 || !['GET', 'HEAD'].includes(request.method) || !/text\/html|application\/xhtml\+xml/.test(accept)) return response;
    const page = await env.ASSETS.fetch(new Request(new URL('/404', request.url), { method: request.method })).catch(() => undefined);
    if (page?.status !== 200 || (request.method === 'GET' && !page.body)) {
      discardBody(page?.body);
      return response;
    }
    discardBody(response.body);
    if (request.method === 'HEAD') discardBody(page.body);
    const headers = new Headers(page.headers);
    for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'no-cache');
    return new Response(request.method === 'HEAD' ? null : page.body, { status: 404, headers });
  },
} satisfies ExportedHandler<Env & SharingEnv & OAuthEnv & { WRITING_MCP_ENDPOINTS?: string }>;
