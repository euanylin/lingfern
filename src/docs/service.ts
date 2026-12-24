import { docsPath, docsRoute } from '../shared/docs';
import { installHeader, mediaPath, offlineDocument, recentDocs, installedDocs } from '../shared/docCache';
import { languages, type Language } from '../shared/languages';
import { requestLocale } from '../shared/locale';
import { documentAtPath } from '../shared/indexing';

export function publicDocRequest(request: Request, url: URL) {
  return request.method === 'GET' && !url.search && !request.headers.has('Authorization') && !request.headers.has(installHeader)
    && !request.headers.has('Range') && (url.pathname === '/docs' || url.pathname.startsWith('/docs/') || mediaPath.test(url.pathname));
}

export async function serveDocument(request: Request, url: URL, event: FetchEvent) {
  const media = mediaPath.exec(url.pathname);
  const route = docsRoute(url.pathname, requestLocale(request.headers.get('Accept-Language')));
  const lang = route?.locale ?? languages.find(l => l.toLowerCase() === media?.[1]);
  if (!lang || route?.page === 'offline.json') return fetch(request);
  const path = route ? docsPath(lang, route.page) : url.pathname;
  // Both routes share the edition's cache key. Adapt the response on read
  // without changing the stored edition or its verified offline bytes.
  async function cachedDocument(key: string, locale: Language) {
    const cached = await offlineDocument(key, locale);
    if (!cached || route?.contentType !== 'text/html') return cached;
    const headers = new Headers(cached.headers);
    headers.delete('Content-Length');
    headers.delete('Content-Encoding');
    return new Response(documentAtPath(await cached.text(), route.canonical), { headers });
  }
  try {
    const response = await fetch(request);
    if (response.status === 200 && !response.redirected && response.headers.get('Content-Type')?.startsWith(route?.contentType ?? 'image/webp')
      && (!route || response.headers.get('Content-Language') === lang)) {
      const copy = response.clone();
      event.waitUntil(caches.open(recentDocs).then(cache => cache.put(path, copy)).catch(() => {}));
    }
    if (response.status < 500) return response;
    return await cachedDocument(path, lang) ?? response;
  } catch (error) {
    const cached = await cachedDocument(path, lang);
    if (cached) return cached;
    // Only a language-neutral URL may open a different installed edition. The
    // reader then applies the saved interface language before the first paint.
    if (route && !route.fixed) {
      const saved = await caches.open(installedDocs);
      for (const key of await saved.keys()) {
        const edition = docsRoute(new URL(key.url).pathname, lang);
        if (edition) {
          const other = await cachedDocument(docsPath(edition.locale, route.page), edition.locale);
          if (other) return other;
        }
      }
    }
    throw error;
  }
}
