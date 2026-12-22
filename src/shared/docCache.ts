import { docsPath, docsRoute, type DocsManifest } from './docs.ts';
import { languages, type Language } from './languages.ts';

export const recentDocs = 'lingfern-docs-recent';
export const installedDocs = 'lingfern-docs-installed';
export const packName = (lang: Language) => 'lingfern-docs-' + lang.toLowerCase() + '-';
export const manifestPath = (lang: Language) => docsPath(lang, 'offline.json');
export const mediaPath = /^\/docs-media\/([a-z-]+)\/[\w-]+\.webp$/;
export const installHeader = 'X-Lingfern-Docs-Install';
export type Installed = DocsManifest & { name: string };

export async function savedEdition(lang: Language): Promise<Installed | undefined> {
  const pointer = await caches.match(manifestPath(lang), { cacheName: installedDocs });
  if (pointer) {
    const saved: Installed = await pointer.json();
    if (saved.locale === lang && saved.name?.startsWith(packName(lang))) return saved;
  }
}

export async function offlineDocument(path: string, lang: Language) {
  const saved = await savedEdition(lang);
  const ready = saved && await caches.match(path, { cacheName: saved.name, ignoreVary: true });
  return ready || caches.match(path, { cacheName: recentDocs, ignoreVary: true });
}

export async function savedAsset(path: string) {
  for (const lang of languages) {
    const saved = await savedEdition(lang);
    if (saved?.files.some(file => file.url === path)) {
      const file = await caches.match(path, { cacheName: saved.name });
      if (file) return file;
    }
  }
}

// A download manifest may only address this language's public files and immutable reader chunks.
export function validateManifest(data: DocsManifest, lang: Language) {
  if (!data || data.locale !== lang || !Array.isArray(data.files) || !data.files.length || data.files.length > 500) throw Error('DOCS_MANIFEST');
  const seen = new Set<string>();
  let total = 0;
  for (const { url, bytes, sha256 } of data.files) {
    const route = docsRoute(url, lang);
    if (!(route?.fixed && route.locale === lang && route.canonical === url && route.page !== 'offline.json')
      && mediaPath.exec(url)?.[1] !== lang.toLowerCase() && !/^\/assets\/[\w.~-]+-[\w-]{8}\.(?:m?js|css)$/.test(url)) throw Error('DOCS_URL');
    if (seen.has(url) || !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > 5_000_000 || !/^[a-f0-9]{64}$/.test(sha256)) throw Error('DOCS_FILE');
    seen.add(url);
    total += bytes;
  }
  if (!seen.has(docsPath(lang)) || !seen.has(docsPath(lang, 'search.json')) || total > 64_000_000) throw Error('DOCS_INCOMPLETE');
  return data.files;
}
