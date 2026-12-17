import type { PrecacheEntry } from 'workbox-precaching';

// A Vite chunk can change solely because its imports or source map were
// renamed. The build records the new names as indices into the same manifest.
export type ChunkEntry = PrecacheEntry & { refs?: number[] };
export const chunkReference = /(?<=["'`/=])[\w.~-]{1,160}-[\w-]{8}\.(?:m?js|css)\b/g;
export const scriptStem = (path: string) => /^assets\/([\w.~-]+)-[\w-]{8}\.m?js$/.exec(path)?.[1];

export function reusableChunks(entries: ChunkEntry[], cached: Set<string>, scope: string) {
  const previous = new Map<string, string[]>();
  const current = new Map(entries.map(entry => [entry.url, entry]));
  for (const url of cached) {
    if (!url.startsWith(scope)) continue;
    const path = url.slice(scope.length);
    if (current.has(path)) continue;
    const stem = scriptStem(path);
    if (!stem) continue;
    // Code splitting may produce several chunks with the same stem. Bound
    // the search even when multiple older tabs still retain their assets.
    const versions = previous.get(stem) ?? [];
    versions.unshift(url);
    if (versions.length > 3) versions.pop();
    previous.set(stem, versions);
  }
  return async (cache: Cache, key: string, signal: AbortSignal) => {
    if (!previous.size || !key.startsWith(scope)) return;
    const entry = current.get(key.slice(scope.length));
    if (!entry?.refs || !entry.integrity || entry.revision) return;
    const stem = scriptStem(entry.url);
    if (!stem) return;
    for (const from of previous.get(stem) ?? []) {
      signal.throwIfAborted();
      const rebuilt = await cache.match(from).then(response =>
        response && rebuildChunk(response, entry, entries)).catch(() => undefined);
      if (rebuilt) return rebuilt;
    }
  };
}

// A filename match is only a hint. Never serve reconstructed code unless
// the entire byte sequence matches the new build's integrity metadata.
async function rebuildChunk(response: Response, entry: ChunkEntry, entries: ChunkEntry[]) {
  const type = response.headers.get('Content-Type')?.split(';')[0];
  if (!entry.refs || response.status !== 200 || response.redirected || (type !== 'text/javascript' && type !== 'application/javascript')) return;
  const refs = entry.refs;
  let index = 0;
  const source = (await response.text()).replace(chunkReference, name => {
    const path = entries[refs[index++]]?.url;
    return path?.startsWith('assets/') ? path.slice('assets/'.length) : name;
  });
  if (index !== refs.length) return;
  const bytes = new TextEncoder().encode(source);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  if ('sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest))) !== entry.integrity) return;
  const headers = new Headers(response.headers);
  for (const header of ['Content-Encoding', 'Content-Length', 'ETag', 'Last-Modified', 'Content-MD5', 'Digest']) headers.delete(header);
  return new Response(bytes, { headers });
}
