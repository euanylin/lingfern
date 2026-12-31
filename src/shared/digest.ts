const encoder = new TextEncoder();

export async function sha256Hex(input: string | Uint8Array) {
  const bytes = typeof input === 'string' ? encoder.encode(input) : input;
  // Web Crypto accepts ordinary views directly. Copy only shared or foreign buffers.
  const view = bytes.buffer instanceof ArrayBuffer
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', view);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
