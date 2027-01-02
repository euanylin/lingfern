import { docsPath, docsRoute, isSearchIndex } from '../shared/docs';
import { openResourceReader } from '../data/resourceBytes';
import { fetchUntilAborted, untilAborted, withDeadline } from '../shared/deadline';
import { readJsonStream } from '../shared/referenceJson';
import { docFileMaxBytes, installHeader, mediaPath, offlineDocument, readableDocument, readDocumentText, recentDocs, installedDocs } from '../shared/docCache';
import { languages, type Language } from '../shared/languages';
import { requestLocale } from '../shared/locale';
import { documentAtPath } from '../shared/indexing';

export function publicDocRequest(request: Request, url: URL) {
  return request.method === 'GET' && !url.search && !request.headers.has('Authorization') && !request.headers.has(installHeader)
    && !request.headers.has('Range') && (url.pathname === '/docs' || url.pathname.startsWith('/docs/') || mediaPath.test(url.pathname));
}

const mediaType = (response: Response) => response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();

// A cache miss releases the live response for streaming. Finish validation in the background.
async function checkBody(response: Response, signal: AbortSignal, backup?: Promise<Response | undefined>, progress?: () => void) {
  const missing = new AbortController();
  void backup?.then(cached => { if (!cached) missing.abort(); });
  const { reader, close } = openResourceReader(response.clone().body!, AbortSignal.any([signal, missing.signal]));
  const decoder = mediaType(response) === 'text/html' ? new TextDecoder('utf-8', { fatal: true }) : undefined;
  let bytes = 0, readable = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) {
        if (missing.signal.aborted) return;
        decoder?.decode();
        return readable;
      }
      if (!value.byteLength) continue;
      bytes += value.byteLength;
      if (bytes > docFileMaxBytes) return false;
      progress?.();
      const text = decoder?.decode(value, { stream: true });
      readable ||= text === undefined || !!text.trim();
    }
  } finally { close(); }
}

// Validate in the background so the reader can still observe each new chunk.
async function rememberRecent(path: string, copy: Response, signal: AbortSignal, checked: boolean) {
  if (!checked && !await withDeadline(signal, 30_000, (stop, extend) =>
    checkBody(copy, stop, undefined, () => extend(30_000)))) {
    void copy.body?.cancel().catch(() => {});
    return;
  }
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
  const matches = (copy: Response) => mediaType(copy) === (route?.contentType ?? 'image/webp')
    && (!route || copy.headers.get('Content-Language')?.toLowerCase() === lang.toLowerCase());
  // Both routes share the edition's cache key. Adapt the response on read
  // without changing the stored edition or its verified offline bytes.
  async function cachedDocument(cached: Response) {
    if (!route) return cached;
    const headers = new Headers(cached.headers);
    headers.delete('Content-Length');
    headers.delete('Content-Encoding');
    const html = documentAtPath(await readDocumentText(cached), route.canonical);
    if (!html.trim()) return;
    // Check availability before following a language change from another tab.
    return new Response(html.replace('<html ', '<html data-docs-fallback '), { headers });
  }
  const fallback = async (mode: 'lookup' | 'recover' | 'match' = 'recover') => {
    const read = (key: string, locale: Language) => {
      if (mode === 'lookup') return offlineDocument(key, locale, 'lookup');
      return offlineDocument(key, locale, async (copy, verified) => {
        if (mode === 'match' && !matches(copy)) return;
        if (route?.contentType === 'text/html') return cachedDocument(copy);
        return verified ? copy : readableDocument(copy, request.signal);
      }, request.signal);
    };
    const cached = await read(path, lang);
    if (cached || mode === 'match') return cached;
    // Only a language-neutral URL may open a different installed edition. The
    // reader then applies the saved interface language before the first paint.
    if (route && !route.fixed) {
      const saved = await caches.open(installedDocs);
      for (const key of await saved.keys()) {
        const edition = docsRoute(new URL(key.url).pathname, lang);
        if (edition && edition.locale !== lang) {
          const other = await read(docsPath(edition.locale, route.page), edition.locale);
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
  const lookup = () => fallback('lookup').catch(() => undefined);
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
    response = await fetchUntilAborted(request, signal);
    // Keep redirects and client errors authoritative. Only a full response can replace a saved page.
    if (!response.ok && response.status < 500) return response;
    if (response.status === 200) {
      if (response.redirected) return response;
      if (!matches(response)) {
        // Replace an unexpected response only with a readable copy of the requested edition.
        saved = fallback('match').catch(() => undefined);
      } else {
        progress();
        // The search reader needs live bytes to renew its own timeout and can recover its own copy.
        const checked = !!response.body && (route?.page === 'search.json' || await checkBody(response, signal, lookup(), progress));
        if (checked !== false) {
          const copy = response.clone();
          event.waitUntil(rememberRecent(path, copy, signal, !!checked).catch(() => { void copy.body?.cancel().catch(() => {}); }));
          return response;
        }
      }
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
