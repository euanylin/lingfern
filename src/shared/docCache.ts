import { openResourceReader, verifiedResourceBytes } from '../data/resourceBytes.ts';
import { docsPath, docsRoute, type DocsManifest } from './docs.ts';
import { languages, type Language } from './languages.ts';

export const docFileMaxBytes = 5_000_000;
export const recentDocs = 'lingfern-docs-recent';
export const installedDocs = 'lingfern-docs-installed';
export const packName = (lang: Language) => 'lingfern-docs-' + lang.toLowerCase() + '-';
export const manifestPath = (lang: Language) => docsPath(lang, 'offline.json');
export const mediaPath = /^\/docs-media\/([a-z-]+)\/[\w-]+\.webp$/;
export const installHeader = 'X-Lingfern-Docs-Install';
export type Installed = DocsManifest & { name: string };

export async function savedEdition(lang: Language): Promise<Installed | undefined> {
  try {
    const pointer = await caches.match(manifestPath(lang), { cacheName: installedDocs });
    if (!pointer) return;
    const saved: Installed = await pointer.json();
    if (typeof saved?.name !== 'string' || !saved.name.startsWith(packName(lang))) return;
    validateManifest(saved, lang);
    return saved;
  } catch { /* A damaged index must not block other editions or a fresh download. */ }
}

// Probe a clone so the caller still owns the complete response.
export async function readableDocument(cached: Response, signal?: AbortSignal) {
  const { reader, close } = openResourceReader(cached.clone().body!, signal);
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      // A cached image can fail after its first chunk. Try the next copy
      // before returning an unreadable response to the browser.
      if (done) return bytes ? cached : undefined;
      bytes += value.byteLength;
      if (bytes > docFileMaxBytes) return;
    }
  } finally { close(); }
}

// Language changes need the same complete, nonblank HTML the worker can serve.
async function readablePage(cached: Response) {
  return (await cached.clone().text()).trim() ? cached : undefined;
}

export function offlineDocument(path: string, lang: Language, read?: typeof readableDocument): Promise<Response | undefined>;
export function offlineDocument<T>(path: string, lang: Language, read: (cached: Response) => Promise<T>): Promise<T | undefined>;
export async function offlineDocument<T>(path: string, lang: Language, read?: (cached: Response) => Promise<T>) {
  const saved = await savedEdition(lang);
  const probe = read ?? (docsRoute(path, lang)?.contentType === 'text/html' ? readablePage : readableDocument);
  for (const cacheName of saved ? [saved.name, recentDocs] : [recentDocs]) {
    try {
      const cached = await caches.match(path, { cacheName, ignoreVary: true });
      if (!cached?.body || cached.bodyUsed || cached.status !== 200) continue;
      const value = await probe(cached);
      if (value !== undefined) return value;
    } catch { /* Try the next copy if this entry cannot be read. */ }
  }
}

export async function savedAsset(path: string, integrity?: string) {
  for (const lang of languages) {
    const saved = await savedEdition(lang);
    const file = saved?.files.find(file => file.url === path);
    if (!saved || !file) continue;
    if (integrity) {
      const digest = file.sha256.replace(/../g, pair => String.fromCharCode(parseInt(pair, 16)));
      if ('sha256-' + btoa(digest) !== integrity) continue;
    }
    try {
      const cached = await caches.match(path, { cacheName: saved.name });
      if (cached?.status !== 200 || !cached.body) continue;
      const bytes = await verifiedResourceBytes(cached.body, file, 'DOCS_DIGEST');
      return new Response(bytes, { headers: cached.headers });
    } catch { /* Another language may have the same reader asset. */ }
  }
}

// A download manifest may only address this language's public files and immutable reader chunks.
export function validateManifest(data: DocsManifest, lang: Language) {
  if (!data || data.locale !== lang || !Array.isArray(data.files) || !data.files.length || data.files.length > 500) throw Error('DOCS_MANIFEST');
  const seen = new Set<string>();
  let total = 0;
  for (const file of data.files) {
    if (typeof file?.url !== 'string' || typeof file.sha256 !== 'string') throw Error('DOCS_FILE');
    const { url, bytes, sha256 } = file;
    const route = docsRoute(url, lang);
    if (!(route?.fixed && route.locale === lang && route.canonical === url && route.page !== 'offline.json')
      && mediaPath.exec(url)?.[1] !== lang.toLowerCase() && !/^\/assets\/[\w.~-]+-[\w-]{8}\.(?:m?js|css)$/.test(url)) throw Error('DOCS_URL');
    if (seen.has(url) || !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > docFileMaxBytes || !/^[a-f0-9]{64}$/.test(sha256)) throw Error('DOCS_FILE');
    seen.add(url);
    total += bytes;
  }
  if (!seen.has(docsPath(lang)) || !seen.has(docsPath(lang, 'search.json')) || total > 64_000_000) throw Error('DOCS_INCOMPLETE');
  return data.files;
}
