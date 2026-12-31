import { verifiedResourceBytes } from './data/resourceBytes';
import { withDeadline } from './shared/deadline';
import type { ChunkEntry } from './workerChunkReuse';

async function readNotices(file: NonNullable<ChunkEntry['notices']>, signal: AbortSignal) {
  return withDeadline(signal, 10_000, async operation => {
    const response = await fetch('/assets/notices-' + file.sha256 + '.json', {
      credentials: 'omit', cache: 'no-store', redirect: 'error', signal: operation,
    });
    if (operation.aborted || !response.ok || !response.body) {
      void response.body?.cancel().catch(() => {});
      return;
    }
    const body = await verifiedResourceBytes(response.body, file, 'NOTICE_INTEGRITY', operation);
    return JSON.parse(new TextDecoder().decode(body)) as Record<string, string>;
  });
}

// Only use a verified batch for plain-text notices. On any miss Workbox fetches the original.
export function packedNotices(entries: ChunkEntry[], scope: string, signal: AbortSignal) {
  const bundle = entries.find(entry => entry.notices)?.notices;
  if (!bundle) return;
  const revisions = new Map(entries.filter(entry => entry.url.startsWith('licenses/'))
    .map(entry => [new URL(entry.url, scope).href, entry.revision]));
  let request: ReturnType<typeof readNotices> | undefined;
  return (url: string) => {
    const revision = revisions.get(url);
    if (!revision) return;
    request ??= readNotices(bundle, signal).catch(() => undefined);
    return request.then(notices => {
      signal.throwIfAborted();
      const text = notices?.[revision];
      if (typeof text === 'string') return new Response(text, { headers: {
        'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'", 'Referrer-Policy': 'no-referrer',
      } });
    });
  };
}
