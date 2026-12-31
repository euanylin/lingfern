import type { Language } from '../shared/languages';
import { installHeader, installedDocs, manifestPath, packName, savedEdition, validateManifest } from '../shared/docCache';
import type { DocFile, DocsManifest } from '../shared/docs';
import { untilAborted } from '../shared/deadline';
import { readJsonStream } from '../shared/referenceJson';
import { abandonedStages, forPackageFiles } from '../data/packageFiles';
import { readResourceBytes, verifyBytes } from '../data/resourceBytes';

// Only time out transfers that have stopped making progress.
async function fetchFile<T>(path: string, read: (response: Response, signal: AbortSignal, received: () => void) => Promise<T>) {
  const controller = new AbortController();
  const { signal } = controller;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const received = () => {
    if (signal.aborted) return;
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), 60_000);
  };
  received();
  try {
    return await untilAborted(signal, async () => {
      const response = await fetch(path, {
        cache: 'no-store', credentials: 'omit', redirect: 'error', headers: { [installHeader]: '1' }, signal,
      });
      if (signal.aborted) {
        void response.body?.cancel().catch(() => {});
        signal.throwIfAborted();
      }
      received();
      return read(response, signal, received);
    });
  } finally { clearTimeout(timer); }
}

async function verified(response: Response, file: DocFile, signal?: AbortSignal, onProgress?: () => void) {
  if (response.status !== 200 || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw Error('DOCS_DOWNLOAD');
  }
  const data = await readResourceBytes(response.body, file.bytes, 'DOCS_LENGTH', { signal, onProgress });
  await verifyBytes(data, file.sha256, 'DOCS_DIGEST');
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.delete('Vary');
  headers.set('Content-Length', String(data.byteLength));
  return new Response(data, { headers });
}

async function save(locale: Language, progress: (value: number) => void, locked: boolean) {
  const previous = await savedEdition(locale);
  const key = manifestPath(locale);
  const files = await fetchFile(key, async (manifest, signal, received) => {
    if (manifest.status !== 200 || !manifest.body) {
      void manifest.body?.cancel().catch(() => {});
      throw Error('DOCS_CATALOGUE');
    }
    return validateManifest(await readJsonStream<DocsManifest>(manifest.body, signal, received), locale);
  });
  const prefix = packName(locale) + (locked ? 'locked-' : '');
  if (locked) {
    try {
      // Skip recovery if the installed index was unreadable or changed during the fetch.
      const unchanged = previous ? (await savedEdition(locale))?.name === previous.name
        : !await caches.match(key, { cacheName: installedDocs });
      if (unchanged) {
        const names = (await caches.keys()).filter(name => name !== previous?.name);
        for await (const abandoned of abandonedStages(names, prefix, files)) await caches.delete(abandoned);
      }
    } catch { /* An optional cleanup must not block saving a new edition. */ }
  }
  const name = prefix + crypto.randomUUID();
  const store = await caches.open(name);
  const hashes = new Map(previous?.files.map(file => [file.url, file.sha256]));
  let done = 0;
  try {
    await forPackageFiles(files, async file => {
      let response: Response | undefined;
      if (previous && hashes.get(file.url) === file.sha256) {
        try {
          const prior = await caches.match(file.url, { cacheName: previous.name });
          if (prior) response = await verified(prior, file);
        } catch { /* Fetch a fresh copy if the old entry cannot be read or verified. */ }
      }
      response ??= await fetchFile(file.url, (response, signal, received) => verified(response, file, signal, received));
      await store.put(file.url, response);
      progress(++done / files.length);
    });
    // Publish only after every file has been verified and stored.
    const index = await caches.open(installedDocs);
    if ((await savedEdition(locale))?.name !== previous?.name) throw new Error('DOCS_DOWNLOAD');
    // The manifest path is reserved, so even a lost index cannot expose a
    // published edition to the next interrupted-download cleanup.
    if (locked) await store.put(key, new Response('ready'));
    await index.put(key, Response.json({ name, locale, files }));
  } catch (err) {
    await caches.delete(name);
    throw err;
  }
  if (previous) await caches.delete(previous.name).catch(() => false);
}

export function saveOffline(locale: Language, progress: (value: number) => void) {
  if (!navigator.locks) return save(locale, progress, false);
  return navigator.locks.request(packName(locale), lock => {
    if (lock === null) throw new Error('DOCS_DOWNLOAD');
    return save(locale, progress, true);
  });
}
