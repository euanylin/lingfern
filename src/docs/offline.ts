import type { Language } from '../shared/languages';
import { installHeader, installedDocs, manifestPath, packName, savedEdition, validateManifest } from '../shared/docCache';
import type { DocFile } from '../shared/docs';
import { readResourceBytes } from '../data/resourceBytes';

const fetchFile = (path: string) => fetch(path, {
  cache: 'no-store', credentials: 'omit', redirect: 'error', headers: { [installHeader]: '1' }, signal: AbortSignal.timeout(60_000),
});

async function verified(response: Response, file: DocFile) {
  if (response.status !== 200 || !response.body) throw Error('DOCS_DOWNLOAD');
  const data = await readResourceBytes(response.body, file.bytes, 'DOCS_LENGTH');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  if (Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== file.sha256) throw Error('DOCS_DIGEST');
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.delete('Vary');
  headers.set('Content-Length', String(data.byteLength));
  return new Response(data, { headers });
}

async function save(locale: Language, progress: (value: number) => void) {
  const previous = await savedEdition(locale);
  const manifest = await fetchFile(manifestPath(locale));
  if (!manifest.ok) throw Error('DOCS_CATALOGUE');
  const files = validateManifest(await manifest.json(), locale);
  const name = packName(locale) + crypto.randomUUID();
  const store = await caches.open(name);
  const queue = files.values();
  let done = 0, failure: unknown;
  const download = async () => {
    try {
      for (const file of queue) {
        if (failure) break;
        let response: Response | undefined;
        if (previous?.files.some(f => f.url === file.url && f.sha256 === file.sha256)) {
          const prior = await caches.match(file.url, { cacheName: previous.name });
          if (prior) response = await verified(prior, file).catch(() => undefined);
        }
        response ??= await verified(await fetchFile(file.url), file);
        await store.put(file.url, response);
        progress(++done / files.length);
      }
    } catch (err) { failure = err; }
  };
  try {
    await Promise.all(Array.from({ length: 4 }, download));
    if (failure) throw failure;
    // Only this small pointer is replaced in place. An interrupted install never
    // exposes a partial collection or drops the previous copy.
    const index = await caches.open(installedDocs);
    await index.put(manifestPath(locale), Response.json({ name, locale, files }));
  } catch (err) {
    await caches.delete(name);
    throw err;
  }
  if (previous) await caches.delete(previous.name).catch(() => false);
}

export function saveOffline(locale: Language, progress: (value: number) => void) {
  return navigator.locks ? navigator.locks.request(packName(locale), () => save(locale, progress)) : save(locale, progress);
}
