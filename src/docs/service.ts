import { docsPath, docsRoute, isSearchIndex } from '../shared/docs';
import { openResourceReader } from '../data/resourceBytes';
import { untilAborted, withDeadline } from '../shared/deadline';
import { readJsonStream } from '../shared/referenceJson';
import { docFileMaxBytes, installHeader, mediaPath, offlineDocument, recentDocs, installedDocs } from '../shared/docCache';
import { languages } from '../shared/languages';
import { requestLocale } from '../shared/locale';
import { documentAtPath } from '../shared/indexing';

export function publicDocRequest(request: Request, url: URL) {
  return request.method === 'GET' && !url.search && !request.headers.has('Authorization') && !request.headers.has(installHeader)
    && !request.headers.has('Range') && (url.pathname === '/docs' || url.pathname.startsWith('/docs/') || mediaPath.test(url.pathname));
}

// Keep the original response and URL intact. Once forwarded, a broken body
// cannot be replaced. Stop probing at the manifest limit or on a cache miss.
async function checkBody(response: Response, signal: AbortSignal, backup?: Promise<Response | undefined>, progress?: () => void) {
  const missing = new AbortController();
  void backup?.then(cached => { if (!cached) missing.abort(); });
  const { reader, close } = openResourceReader(response.clone().body!, AbortSignal.any([signal, missing.signal]));
  const decoder = response.headers.get('Content-Type')?.startsWith('text/html') ? new TextDecoder() : undefined;
  let bytes = 0, readable = false;
  try {
    while (bytes <= docFileMaxBytes) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      // A cold miss can finish checking in the background.
      if (done) return !readable && missing.signal.aborted ? undefined : readable;
      if (!value.byteLength) continue;
      bytes += value.byteLength;
      progress?.();
      readable ||= !decoder || !!decoder.decode(value, { stream: true }).trim();
      if (!backup && readable) return true;
    }
    return readable;
  } finally { close(); }
}

// Validate in the background so the reader can still observe each new chunk.
async function rememberRecent(path: string, copy: Response, signal: AbortSignal, checked: boolean) {
  if (!checked && !await checkBody(copy, signal)) return;
  if (path.endsWith('/search.json')) {
    const stream = copy.clone().body!;
    const index = await withDeadline(signal, 30_000, (stop, extend) =>
      readJsonStream(stream, stop, () => extend(30_000), docFileMaxBytes));
    if (!isSearchIndex(index)) throw Error('DOCS_SEARCH_INDEX');
  }
  await (await caches.open(recentDocs)).put(path, copy);
}

export async function serveDocument(request: Request, url: URL, event: FetchEvent) {
  const media = mediaPath.exec(url.pathname);
  const route = docsRoute(url.pathname, requestLocale(request.headers.get('Accept-Language')));
  const lang = route?.locale ?? languages.find(l => l.toLowerCase() === media?.[1]);
  if (!lang || route?.page === 'offline.json') return fetch(request);
  const path = route ? docsPath(lang, route.page) : url.pathname;
  // Both routes share the edition's cache key. Adapt the response on read
  // without changing the stored edition or its verified offline bytes.
  async function cachedDocument(cached: Response) {
    if (!route) return cached;
    const headers = new Headers(cached.headers);
    headers.delete('Content-Length');
    headers.delete('Content-Encoding');
    const html = documentAtPath(await cached.text(), route.canonical);
    if (!html.trim()) return;
    // Check availability before following a language change from another tab.
    return new Response(html.replace('<html ', '<html data-docs-fallback '), { headers });
  }
  const fallback = async (read = route?.contentType === 'text/html' ? cachedDocument : undefined) => {
    const cached = await offlineDocument(path, lang, read);
    if (cached) return cached;
    // Only a language-neutral URL may open a different installed edition. The
    // reader then applies the saved interface language before the first paint.
    if (route && !route.fixed) {
      const saved = await caches.open(installedDocs);
      for (const key of await saved.keys()) {
        const edition = docsRoute(new URL(key.url).pathname, lang);
        if (edition && edition.locale !== lang) {
          const other = await offlineDocument(docsPath(edition.locale, route.page), edition.locale, read);
          if (other) return other;
        }
      }
    }
  };

  let response: Response | undefined, failure: unknown;
  // Switch away from a stalled connection only when an offline copy is available.
  const controller = new AbortController();
  let saved: Promise<Response | undefined> | undefined;
  // Do not decode a backup just to decide whether to probe the live stream.
  const lookup = () => fallback(async cached => cached).catch(() => undefined);
  const recover = () => saved ??= fallback().catch(() => undefined);
  const signal = AbortSignal.any([request.signal, controller.signal]);
  let revision = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const progress = () => {
    clearTimeout(timer);
    const seen = ++revision;
    timer = setTimeout(() => {
      void recover().then(cached => { if (cached && seen === revision) controller.abort(); });
    }, 8_000);
  };
  progress();
  try {
    response = await untilAborted(signal, async () => {
      const live = await fetch(request, { signal });
      if (signal.aborted) void live.body?.cancel().catch(() => {});
      return live;
    });
    if (response.status < 500) {
      if (response.status === 200 && !response.redirected && response.headers.get('Content-Type')?.startsWith(route?.contentType ?? 'image/webp')
        && (!route || response.headers.get('Content-Language') === lang)) {
        progress();
        // The search reader needs live bytes to renew its own timeout and can recover its own copy.
        const checked = !!response.body && (route?.page === 'search.json' || await checkBody(response, signal, lookup(), progress));
        if (checked === false) {
          return await untilAborted(request.signal, recover) ?? response;
        }
        const copy = response.clone();
        event.waitUntil(rememberRecent(path, copy, signal, !!checked).catch(() => { void copy.body?.cancel().catch(() => {}); }));
      }
      return response;
    }
  } catch (error) {
    void response?.body?.cancel().catch(() => {});
    response = undefined;
    failure = error;
  } finally { revision++; clearTimeout(timer); }

  const cached = await untilAborted(request.signal, recover);
  if (cached) {
    void response?.body?.cancel().catch(() => {});
    return cached;
  }
  if (response) return response;
  throw failure;
}
