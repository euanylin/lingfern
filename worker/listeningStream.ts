import { listeningRanges, maxListeningBytes, priorityHeader, type ListeningRange } from '../src/shared/listeningRanges';

// Read the immutable asset twice internally to avoid buffering up to an entire
// archive per concurrent request. Every byte crosses the network to the learner once.
async function* ranges(reader: ReadableStreamDefaultReader<Uint8Array>, spans: ListeningRange[]) {
  let offset = 0, index = 0;
  try {
    while (index < spans.length) {
      const { value, done } = await reader.read();
      if (done) break;
      const end = offset + value.length;
      if (end > maxListeningBytes) throw new Error('Oversize archive');
      while (index < spans.length) {
        const [from, to] = spans[index];
        if (from < end && to > offset) yield value.slice(Math.max(0, from - offset), to - offset);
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
  const open = async () => {
    const asset = await assets.fetch(new Request(new URL('/source-packs/' + name, url), { headers: { 'Accept-Encoding': 'identity' } }));
    if (asset.status === 200 && asset.body && asset.headers.get('Content-Type')?.startsWith('application/zip')) return asset.body;
    await asset.body?.cancel();
  };
  const archive = await open();
  if (!archive) return unavailable();
  let reader = archive.getReader(), cancelled = false;
  async function* ordered() {
    yield* ranges(reader, plan!.first);
    if (cancelled) return;
    const remaining = await open();
    if (!remaining) throw new Error('Missing archive');
    if (cancelled) { await remaining.cancel(); return; }
    reader = remaining.getReader();
    yield* ranges(reader, plan!.rest);
  }
  const stream = ordered();
  return new Response(new ReadableStream<Uint8Array>({
    async pull(controller) {
      const item = await stream.next();
      if (cancelled) return;
      if (item.done) controller.close();
      else controller.enqueue(item.value);
    },
    async cancel() {
      cancelled = true;
      // A pending read would otherwise block the generator's return().
      await reader.cancel().catch(() => {});
      await stream.return();
    },
  }), { headers: {
    'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff', [priorityHeader]: priority,
  } });
}
