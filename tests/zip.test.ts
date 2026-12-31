import { randomBytes } from 'node:crypto';
import { zipSync } from 'fflate';
import { afterEach, expect, it, vi } from 'vitest';
import { unpackZip, unpackZipAsync } from '../src/data/zip';

const options = { maxFiles: 5, maxCompressed: 200_000, maxExpanded: 200_000, allowName: () => true, error: 'PACKAGE' };
const payload = new Uint8Array(randomBytes(50_000));
const archive = zipSync({
  'first.bin': payload,
  'stored.bin': [Uint8Array.of(1, 2, 3), { level: 0 }],
  'empty.txt': new Uint8Array(),
  'last.bin': payload,
});

afterEach(() => vi.unstubAllGlobals());

it.each(['native', 'missing', 'unsupported'])('preserves ZIP contents and entry order with %s raw deflate', async mode => {
  const native = globalThis.DecompressionStream;
  const decoder = vi.fn(class {
    constructor(format: CompressionFormat) {
      if (mode === 'unsupported') throw new TypeError('Unsupported format');
      return new native(format);
    }
  });
  vi.stubGlobal('DecompressionStream', mode === 'missing' ? undefined : decoder);
  const names: string[] = [];
  const view = new Uint8Array(archive.length + 3);
  view.set(archive, 2);
  const result = await unpackZipAsync(view.subarray(2, -1), { ...options, onEntry: name => names.push(name) });
  const expected = unpackZip(archive, options);
  expect(names).toEqual(Object.keys(expected));
  expect(Object.keys(result)).toEqual(names);
  for (const name of names) expect(Buffer.from(result[name]).equals(expected[name])).toBe(true);
  if (mode === 'native') expect(decoder).toHaveBeenCalledWith('deflate-raw');
});

it.each(['short', 'long', 'crc'])('withholds all callbacks for a %s mismatch in the last entry', async kind => {
  const copy = archive.slice();
  const view = new DataView(copy.buffer);
  const directory = copy.length - 22 - 46 - 'last.bin'.length;
  const local = view.getUint32(directory + 42, true);
  const crc = kind === 'crc';
  const at = directory + (crc ? 16 : 24);
  const changed = view.getUint32(at, true) + (kind === 'short' ? -1 : 1);
  view.setUint32(at, changed, true);
  view.setUint32(local + (crc ? 14 : 22), changed, true);
  const onEntry = vi.fn();
  const error = kind === 'short' ? 'PACKAGE_SIZE' : 'PACKAGE_ZIP';
  expect(() => unpackZip(copy, { ...options, onEntry })).toThrow(error);
  await expect(unpackZipAsync(copy, { ...options, onEntry })).rejects.toThrow(error);
  expect(onEntry).not.toHaveBeenCalled();
});
