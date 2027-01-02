import { withDeadline } from './deadline.ts';
import { readLimitedBytes } from '../data/resourceBytes.ts';

const idle = 30_000;

// Use the public asset limit unless the caller supplies a smaller one.
export async function readJsonStream<T = unknown>(stream: ReadableStream<Uint8Array>, signal: AbortSignal, received: () => void,
  limit = 20 * 1024 * 1024) {
  const bytes = await readLimitedBytes(stream, limit, 'REFERENCE_SIZE', signal, received);
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as T;
}

// A shared lookup must settle even when a browser ignores abort during fetch.
export function referenceJson<T = unknown>(url: string, error: string,
  { maxBytes, ...options }: Pick<RequestInit, 'cache' | 'credentials' | 'signal'> & { maxBytes?: number } = {}) {
  return withDeadline(options.signal ?? new AbortController().signal, idle, async (signal, extend) => {
    const response = await fetch(url, { ...options, signal });
    if (response.status !== 200 || !response.body || signal.aborted) {
      void response.body?.cancel().catch(() => {});
      signal.throwIfAborted();
      throw new Error(error, { cause: response.status });
    }
    extend(idle);
    return readJsonStream<T>(response.body, signal, () => extend(idle), maxBytes);
  }, 'REFERENCE_TIMEOUT');
}
