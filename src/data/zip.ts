import { Inflate } from 'fflate';
import { forPackageFiles } from './packageFiles.ts';
import { readResourceBytes } from './resourceBytes.ts';

const decoder = new TextDecoder('utf-8', { fatal: true });
const crcTable = Uint32Array.from({ length: 256 }, (_, code) => {
  for (let bit = 0; bit < 8; bit++) code = (code >>> 1) ^ (code & 1 ? 0xedb88320 : 0);
  return code;
});

function crc32(data: Uint8Array) {
  let crc = -1;
  for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}

type ZipEntry = { start: number; compressed: number; size: number; method: number; directory: boolean; crc: number; comment?: Uint8Array };

type ZipOptions = {
  maxCompressed: number;
  maxExpanded: number;
  maxFiles: number;
  validCounts?: number[];
  allowDirectories?: boolean;
  officeNames?: boolean;
  writingNames?: boolean;
  allowName: (name: string, directory: boolean) => boolean;
  error: string;
  onEntry?: (name: string, entry: Readonly<ZipEntry>, bytes: Uint8Array) => void;
};

function zipEntries(bytes: Uint8Array, options: ZipOptions) {
  const invalid = () => new Error(`${options.error}_ZIP`);
  const oversized = () => new Error(`${options.error}_SIZE`);
  if (bytes.length > options.maxCompressed || bytes.length < 22) throw oversized();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50 && offset + 22 + view.getUint16(offset + 20, true) === bytes.length) { end = offset; break; }
  }
  if (end < 0 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw invalid();
  const count = view.getUint16(end + 10, true);
  const size = view.getUint32(end + 12, true);
  const start = view.getUint32(end + 16, true);
  if (count > options.maxFiles || (options.validCounts && !options.validCounts.includes(count)) || count !== view.getUint16(end + 8, true) || start + size !== end) throw invalid();
  const documentArchive = options.writingNames || options.officeNames;
  const namePattern = options.writingNames ? /^[^\\:*?"<>|\x00-\x1f\x7f]+$/
    : options.officeNames ? /^[A-Za-z0-9_\[\]][A-Za-z0-9./_\[\] -]*$/ : /^[A-Za-z0-9][A-Za-z0-9./_-]*$/;
  const entries = new Map<string, ZipEntry>();
  const ranges: [number, number][] = [];
  let offset = start, total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw invalid();
    const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true);
    const compressed = view.getUint32(offset + 20, true), uncompressed = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true), extra = view.getUint16(offset + 30, true), comment = view.getUint16(offset + 32, true);
    const attributes = view.getUint32(offset + 38, true);
    const fileType = (attributes >>> 16) & 0xf000;
    const local = view.getUint32(offset + 42, true);
    const descriptor = Boolean(flags & 8);
    if (flags & 1 || (descriptor && !documentArchive) || ![0, 8].includes(method) || compressed === 0xffffffff || uncompressed === 0xffffffff || local === 0xffffffff || offset + 46 + nameLength + extra + comment > end || local + 30 > start) throw invalid();
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    const directory = name.endsWith('/');
    const logical = directory ? name.slice(0, -1) : name;
    if (directory ? !options.allowDirectories || uncompressed || (method === 8 && !documentArchive) || fileType && fileType !== 0x4000
      : fileType && fileType !== 0x8000 || attributes & 0x10) throw invalid();
    if (!namePattern.test(logical) || logical.split('/').some(segment => !segment || segment === '.' || segment === '..') || !options.allowName(logical, directory) || entries.has(name)) throw invalid();
    if (view.getUint32(local, true) !== 0x04034b50 || view.getUint16(local + 6, true) !== flags || view.getUint16(local + 8, true) !== method) throw invalid();
    const localNameLength = view.getUint16(local + 26, true), localExtra = view.getUint16(local + 28, true);
    const dataStart = local + 30 + localNameLength + localExtra;
    const dataEnd = dataStart + compressed;
    if (dataEnd > start || decoder.decode(bytes.subarray(local + 30, local + 30 + localNameLength)) !== name) throw invalid();
    let localEnd = dataEnd;
    if (descriptor) {
      if (dataEnd + 12 > start) throw invalid();
      const fields = dataEnd + (view.getUint32(dataEnd, true) === 0x08074b50 ? 4 : 0);
      localEnd = fields + 12;
      if (localEnd > start || view.getUint32(fields, true) !== crc
        || view.getUint32(fields + 4, true) !== compressed || view.getUint32(fields + 8, true) !== uncompressed) throw invalid();
    } else if (view.getUint32(local + 14, true) !== crc || view.getUint32(local + 18, true) !== compressed || view.getUint32(local + 22, true) !== uncompressed) throw invalid();
    if (method === 0 ? compressed !== uncompressed : !compressed) throw invalid();
    ranges.push([local, localEnd]);
    const entry: ZipEntry = { start: dataStart, compressed, size: uncompressed, method, directory, crc };
    if (comment && options.onEntry) entry.comment = bytes.subarray(offset + 46 + nameLength + extra, offset + 46 + nameLength + extra + comment);
    entries.set(name, entry);
    total += uncompressed;
    if (total > options.maxExpanded) throw oversized();
    offset += 46 + nameLength + extra + comment;
  }
  if (offset !== end || ranges.sort((a, b) => a[0] - b[0]).some((range, index) => index > 0 && range[0] < ranges[index - 1][1])) throw invalid();

  return [...entries].map(([name, entry], index) => ({
    name, entry, index, packed: bytes.subarray(entry.start, entry.start + entry.compressed),
  }));
}

type Member = ReturnType<typeof zipEntries>[number];
const chunkSize = 8192;

function extract({ packed, entry }: Member, error: string) {
  if (entry.method === 0) return new Uint8Array(packed);
  const output = new Uint8Array(entry.size);
  let length = 0;
  const inflate = new Inflate(data => {
    if (length + data.length > output.length) throw new Error(error + '_SIZE');
    output.set(data, length);
    length += data.length;
  });
  for (let offset = 0; offset < packed.length; offset += chunkSize) {
    inflate.push(packed.subarray(offset, offset + chunkSize), offset + chunkSize >= packed.length);
  }
  if (length !== output.length) throw new Error(error + '_ZIP');
  return output;
}

function verified(member: Member, error: string, data = extract(member, error)) {
  if (crc32(data) !== member.entry.crc) throw new Error(error + '_ZIP');
  return data;
}

function collect(members: Member[], contents: Uint8Array[], options: ZipOptions) {
  const files: Record<string, Uint8Array> = Object.create(null);
  // Publish in archive order only after every member has passed validation.
  for (const { name, entry, index } of members) {
    if (entry.directory) continue;
    files[name] = contents[index];
    options.onEntry?.(name, entry, contents[index]);
  }
  return files;
}

export function unpackZip(bytes: Uint8Array, options: ZipOptions) {
  const members = zipEntries(bytes, options);
  return collect(members, members.map(member => verified(member, options.error)), options);
}

async function nativeInflate({ entry, packed }: Member, error: string) {
  if (entry.method !== 8 || packed.length < 32 * 1024 || typeof DecompressionStream === 'undefined') return;
  let offset = 0;
  try {
    const decoder = new DecompressionStream('deflate-raw');
    // Limit input per pull so a size mismatch can stop the decoder early.
    const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(controller) {
        controller.enqueue(new Uint8Array(packed.subarray(offset, offset + chunkSize)));
        offset += chunkSize;
        if (offset >= packed.length) controller.close();
      },
    });
    return await readResourceBytes(source.pipeThrough(decoder), entry.size, error + '_SIZE');
  } catch {
    // The portable decoder handles unsupported formats and preserves ZIP error codes.
    return undefined;
  }
}

export async function unpackZipAsync(bytes: Uint8Array, options: ZipOptions) {
  const members = zipEntries(bytes, options);
  const contents: Uint8Array[] = [];
  await forPackageFiles(members, async member => {
    contents[member.index] = verified(member, options.error, await nativeInflate(member, options.error));
  });
  return collect(members, contents, options);
}
