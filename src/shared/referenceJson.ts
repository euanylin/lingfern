import { withDeadline } from './deadline.ts';

const idle = 30_000;

export function readJsonStream<T = unknown>(stream: ReadableStream<Uint8Array>, signal: AbortSignal, received: () => void, limit = Infinity) {
  let size = 0;
  const body = stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(bytes, output) {
      size += bytes.byteLength;
      if (size > limit) throw new Error('REFERENCE_SIZE');
      if (bytes.byteLength) received();
      output.enqueue(bytes);
    },
  }), { signal });
  return new Response(body).json() as Promise<T>;
}

// A shared lookup must settle even when a browser ignores abort during fetch.
export function referenceJson<T = unknown>(url: string, error: string, options: Pick<RequestInit, 'cache' | 'credentials' | 'signal'> = {}) {
  return withDeadline(options.signal ?? new AbortController().signal, idle, async (signal, extend) => {
    const response = await fetch(url, { ...options, signal });
    if (!response.ok || !response.body || signal.aborted) {
      void response.body?.cancel().catch(() => {});
      signal.throwIfAborted();
      throw new Error(error, { cause: response.status });
    }
    extend(idle);
    return readJsonStream<T>(response.body, signal, () => extend(idle));
  }, 'REFERENCE_TIMEOUT');
}
