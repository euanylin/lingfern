import { sha256Hex as resourceDigest } from '../shared/digest.ts';

// Only use this for privately owned, fully consumed buffers. Large downloads
// otherwise compete with the model heap until a browser decides to collect.
export function releaseResourceBuffer(buffer: ArrayBufferLike) {
  if ('transfer' in buffer && typeof buffer.transfer === 'function') {
    try { buffer.transfer(0); } catch { /* A non-transferable buffer is left to GC. */ }
  }
}

// A fetch body may outlive its signal. Release its lock even if cancellation stalls.
export function openResourceReader(stream: ReadableStream<Uint8Array>, signal?: AbortSignal) {
  const reader = stream.getReader();
  const cancel = () => { void reader.cancel(signal?.reason).catch(() => {}); };
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort', cancel, { once: true });
  return { reader, close() {
    signal?.removeEventListener('abort', cancel);
    if (!signal?.aborted) cancel();
    reader.releaseLock();
  } };
}

export async function consumeResource(stream: ReadableStream<Uint8Array>, signal?: AbortSignal, onChunk?: (bytes: Uint8Array) => void) {
  const { reader, close } = openResourceReader(stream, signal);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) return;
      if (value.byteLength) onChunk?.(value);
    }
  } finally { close(); }
}

// Grow a single buffer when the decoded size is unknown.
export async function readLimitedBytes(stream: ReadableStream<Uint8Array>, limit: number, sizeError: string,
  signal?: AbortSignal, received?: () => void) {
  let body = new Uint8Array(0), size = 0;
  await consumeResource(stream, signal, chunk => {
    const end = size + chunk.byteLength;
    if (end > limit) throw new Error(sizeError);
    if (end > body.length) {
      const next = new Uint8Array(Math.min(limit, Math.max(end, body.length * 2)));
      next.set(body.subarray(0, size));
      body = next;
    }
    body.set(chunk, size);
    size = end;
    received?.();
  });
  return body.subarray(0, size);
}

type ReadOptions = {
  signal?: AbortSignal;
  onProgress?: (bytes: number) => void;
  releaseFetchChunks?: boolean;
};

// The validated catalogue bounds each allocation before a download starts.
export async function readResourceBytes(stream: ReadableStream<Uint8Array>, size: number, sizeError: string,
  { signal, onProgress, releaseFetchChunks }: ReadOptions = {}) {
  const bytes = new Uint8Array(size);
  let offset = 0;
  await consumeResource(stream, signal, value => {
    if (value.byteLength > size - offset) throw new Error(sizeError);
    bytes.set(value, offset);
    offset += value.byteLength;
    if (releaseFetchChunks && value.byteOffset === 0 && value.byteLength === value.buffer.byteLength) {
      releaseResourceBuffer(value.buffer);
    }
    onProgress?.(offset);
  });
  if (offset !== size) throw new Error(sizeError);
  return bytes;
}

export async function verifiedResourceBytes(stream: ReadableStream<Uint8Array>, file: { bytes: number; sha256: string }, error: string, signal?: AbortSignal) {
  const bytes = await readResourceBytes(stream, file.bytes, error, { signal });
  await verifyBytes(bytes, file.sha256, error);
  return bytes;
}

export { resourceDigest };

export async function verifyBytes(bytes: Uint8Array<ArrayBuffer>, sha256: string, error: string) {
  if (await resourceDigest(bytes) !== sha256) throw new Error(error);
}
