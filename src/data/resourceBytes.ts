// The validated catalogue bounds each allocation before a download starts.
export async function readResourceBytes(stream: ReadableStream<Uint8Array>, size: number, sizeError: string, onProgress?: (bytes: number) => void) {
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
      onProgress?.(offset);
    }
    if (offset !== size) throw new Error(sizeError);
    return bytes;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
