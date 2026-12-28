// Only use this for privately owned, fully consumed buffers. Large downloads
// otherwise compete with the model heap until a browser decides to collect.
export function releaseResourceBuffer(buffer: ArrayBufferLike) {
  if ('transfer' in buffer && typeof buffer.transfer === 'function') {
    try { buffer.transfer(0); } catch { /* A non-transferable buffer is left to GC. */ }
  }
}

// The validated catalogue bounds each allocation before a download starts.
export async function readResourceBytes(stream: ReadableStream<Uint8Array>, size: number, sizeError: string,
  onProgress?: (bytes: number) => void, releaseFetchChunks = false) {
  const bytes = new Uint8Array(size);
  const reader = stream.getReader();
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > size - offset) throw new Error(sizeError);
      bytes.set(value, offset);
      offset += value.byteLength;
      if (releaseFetchChunks && value.byteOffset === 0 && value.byteLength === value.buffer.byteLength) {
        releaseResourceBuffer(value.buffer);
      }
      onProgress?.(offset);
    }
    if (offset !== size) throw new Error(sizeError);
    return bytes;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function verifiedResourceBytes(stream: ReadableStream<Uint8Array>, file: { bytes: number; sha256: string }, error: string) {
  const bytes = await readResourceBytes(stream, file.bytes, error);
  await verifyBytes(bytes, file.sha256, error);
  return bytes;
}

export async function resourceDigest(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyBytes(bytes: Uint8Array<ArrayBuffer>, sha256: string, error: string) {
  if (await resourceDigest(bytes) !== sha256) throw new Error(error);
}
