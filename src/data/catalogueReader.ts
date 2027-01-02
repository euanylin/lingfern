import { catalogueCacheName, catalogueMaxBytes, cataloguePath, resourceCatalogueSchema, type ResourceCatalogue } from '../shared/resourceCatalogue';
import { readLimitedBytes, readResourceBytes, resourceDigest } from './resourceBytes';
import { untilAborted, withDeadline } from '../shared/deadline';

export async function readCatalogue(response: Response, signal?: AbortSignal) {
  const length = response.headers.get('content-length');
  const failure = response.status !== 200 || !response.body || /text\/html/i.test(response.headers.get('content-type') ?? '') ? 'RESOURCE_CATALOGUE_HTTP'
    : length !== null && (!/^\d+$/.test(length) || Number(length) > catalogueMaxBytes) ? 'RESOURCE_CATALOGUE_SIZE' : undefined;
  if (failure) { void response.body?.cancel().catch(() => {}); throw new Error(failure); }
  // Fetch decodes compressed bodies but keeps their wire length.
  const body = length !== null && !response.headers.has('content-encoding')
    ? await readResourceBytes(response.body!, Number(length), 'RESOURCE_CATALOGUE_SIZE', { signal })
    : await readLimitedBytes(response.body!, catalogueMaxBytes, 'RESOURCE_CATALOGUE_SIZE', signal);
  // Only byte-identical copies can reuse build-time validation.
  const matches = typeof __LINGFERN_CATALOGUE_DIGESTS__ !== 'undefined' && globalThis.crypto?.subtle
    && __LINGFERN_CATALOGUE_DIGESTS__.includes(await resourceDigest(body).catch(() => ''));
  const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  return matches ? value as ResourceCatalogue : resourceCatalogueSchema.parse(value);
}

// Keep writes outside this deadline. Cache Storage cannot cancel them.
export function withCatalogueReadTimeout<T>(read: (signal: AbortSignal) => Promise<T>) {
  return withDeadline(new AbortController().signal, 1500, read, 'RESOURCE_CATALOGUE_TIMEOUT');
}

export function readCachedCatalogue(cache?: Cache) {
  return withCatalogueReadTimeout(async signal => {
    if (!cache && (typeof caches === 'undefined' || !await caches.has(catalogueCacheName))) return;
    const stored = cache ?? await caches.open(catalogueCacheName);
    const cached = await stored.match(cataloguePath);
    if (cached) return readCatalogue(cached, signal);
  });
}

export async function requestCatalogue() {
  const deadline = AbortSignal.timeout(10_000);
  try {
    return await untilAborted(deadline, async () => {
      const response = await fetch(cataloguePath, { cache: 'no-cache', credentials: 'omit', redirect: 'error', signal: deadline });
      if (response.url && typeof location !== 'undefined' && new URL(response.url).origin !== location.origin) {
        void response.body?.cancel().catch(() => {});
        throw new Error('RESOURCE_CATALOGUE_ORIGIN');
      }
      return readCatalogue(response, deadline);
    });
  } catch (error) {
    // Installed-corpus readers treat fetch transport failures as recoverable.
    if (deadline.aborted && error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new TypeError('RESOURCE_CATALOGUE_TIMEOUT', { cause: error });
    }
    throw error;
  }
}
