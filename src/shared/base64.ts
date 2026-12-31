export function encodeBase64(bytes: Uint8Array) {
  const chunks: string[] = [];
  // Use whole triples so only the final chunk can contain padding.
  const size = 8190;
  for (let offset = 0; offset < bytes.length; offset += size) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + size))));
  }
  return chunks.join('');
}

export function decodeBase64(source: string) {
  const binary = atob(source);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
