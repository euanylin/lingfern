import { listeningRanges, maxListeningBytes, priorityHeader, type ListeningRange } from '../src/shared/listeningRanges';

// Reordering can take two passes over the asset, without buffering a whole ZIP.
async function* ranges(reader: ReadableStreamDefaultReader<Uint8Array>, spans: ListeningRange[]) {
  let offset = 0, index = 0;
  try {
    while (index < spans.length) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value.length) continue;
      const end = offset + value.length;
      if (end > maxListeningBytes) throw new Error('Oversize archive');
      while (index < spans.length) {
        const [from, to] = spans[index];
        if (from <= offset && to >= end) yield value;
        else if (from < end && to > offset) yield value.slice(Math.max(0, from - offset), to - offset);
        if (to > end) break;
        index++;
      }
      offset = end;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function listeningStream(request: Request, assets: Env['ASSETS']) {
  const url = new URL(request.url);
  const name = /^\/api\/listening-stream\/(listening-[a-z][a-z-]{0,48}-[a-f0-9]{12}\.zip)$/.exec(url.pathname)?.[1];
  const priority = request.headers.get(priorityHeader) ?? '';
  const plan = listeningRanges(priority);
  const unavailable = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  if (!name || !plan || url.search || request.method !== 'GET') return unavailable();
  const { first, rest } = plan;
  const sequential = first.every(([start], index) => start === (first[index - 1]?.[1] ?? 0));
  const download = new AbortController();
  const open = async () => {
    const asset = await assets.fetch(new Request(new URL('/source-packs/' + name, url), {
      headers: { 'Accept-Encoding': 'identity' }, signal: download.signal,
    }));
    if (asset.status === 200 && asset.body && asset.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() === 'application/zip') return asset.body;
    await asset.body?.cancel().catch(() => {});
    return undefined;
  };
  const archive = await open();
  if (!archive) return unavailable();
  let reader = archive.getReader();
  async function* ordered() {
    if (sequential) return yield* ranges(reader, [[0, maxListeningBytes]]);
    yield* ranges(reader, first);
    if (download.signal.aborted) return;
    const remaining = await open();
    if (download.signal.aborted) { await remaining?.cancel(); return; }
    if (!remaining) throw new Error('Missing archive');
    reader = remaining.getReader();
    yield* ranges(reader, rest);
  }
  const stream = ordered();
  return new Response(new ReadableStream<Uint8Array>({
    async pull(controller) {
      const item = await stream.next();
      if (download.signal.aborted) return;
      if (item.done) controller.close();
      else controller.enqueue(item.value);
    },
    async cancel() {
      download.abort();
      await reader.cancel().catch(() => {});
      // A pending asset fetch may ignore the abort. Dispose its body when it arrives.
      void stream.return().catch(() => {});
    },
  }), { headers: {
    'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff', [priorityHeader]: priority,
  } });
}
