import assert from 'node:assert/strict';

// Only the two reviewed ID3v2.4 inputs have a leading TXXX comment containing
// a workstation path. Keep all other tags, audio offsets and MPEG frames intact.
const recordings = new Set([
  '6f28206b64b16fc5ab3bb322b59551f68b694da33a13532372bc23a9c1dfe52d',
  '1598642ff16722ea8bf9dea63a2a4762d3039c2621306adec3e468262f1a43fc',
]);

export function portableRecording(input, verifiedHash) {
  if (!recordings.has(verifiedHash)) return input;
  const bytes = Buffer.from(input);
  const size = offset => bytes.subarray(offset, offset + 4).reduce((n, value) => n * 128 + value, 0);
  const tagEnd = 10 + size(6), next = 20 + size(14);
  assert(bytes.toString('ascii', 0, 4) === 'ID3\x04' && bytes.toString('ascii', 10, 14) === 'TXXX');
  assert(next <= tagEnd && tagEnd < bytes.length && bytes.toString('ascii', 21, 29) === 'comment\0');
  bytes.copyWithin(10, next, tagEnd);
  bytes.fill(0, tagEnd - (next - 10), tagEnd);
  return bytes;
}
