import { expect, it } from 'vitest';
import { decodeBase64, encodeBase64 } from '../src/shared/base64';

it('keeps binary data and padding intact across chunk boundaries and sliced buffers', () => {
  const storage = Uint8Array.from({ length: 65_539 }, (_, i) => i);
  for (const size of [0, 1, 2, 3, 8189, 8190, 8191, 8192, 16380, 65536]) {
    const bytes = storage.subarray(3, 3 + size);
    const encoded = encodeBase64(bytes);
    expect(encoded).toBe(Buffer.from(bytes).toString('base64'));
    expect(Buffer.from(decodeBase64(encoded)).equals(bytes)).toBe(true);
  }
});

it('rejects invalid payloads instead of dropping characters', () => {
  expect(() => decodeBase64('Y!Q==')).toThrow();
  expect(() => decodeBase64('YQ==YQ==')).toThrow();
});
