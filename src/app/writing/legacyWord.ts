import { readCompoundFile, writeCompoundFile } from 'archive-codec';
import { readUint16LE, readUint32LE } from 'doc-codec/bytes';
import { DataStreamBuilder } from 'doc-codec/data-stream';
import { parseFib } from 'doc-codec/fib/fib';
import { buildFib } from 'doc-codec/fib/write';
import { buildChpxPages, buildPropertyBinTable, firstFcOfPage, type ChpxRunToWrite } from 'doc-codec/prop/fkp-write';
import { readGrpprl } from 'doc-codec/prop/sprm';
import { parsePlc } from 'doc-codec/plc';
import { parseChpxFkp, FKP_PAGE_SIZE } from 'doc-codec/prop/fkp';
import { packageFromEntries } from 'ooxml.js/package-io/read';
import { readDocxContent } from 'ooxml.js/typed/docx/read';
import { writeDocContent } from 'doc-codec/write';
import type { HeaderFooterStory } from 'doc-codec/headers-footers';
import { officePackage } from './officeImport';

export function legacyWord(bytes: Uint8Array<ArrayBuffer>) {
  // Reuse the validated DOCX members.
  const files = officePackage(bytes);
  const entries = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, new Uint8Array(bytes)]));
  const content = readDocxContent(packageFromEntries(entries));
  const headerFooterStories: HeaderFooterStory[] = [];
  content.sectionHeaderFooters?.forEach((refs, section) => {
    for (const kind of ['header', 'footer'] as const) {
      for (const key of ['default', 'even', 'first'] as const) {
        const path = refs[kind]?.[key];
        const part = path && content.headerFooterParts?.find(item => item.path === path && item.kind === kind);
        if (!part) continue;
        const side = key === 'default' ? 'odd' : key;
        headerFooterStories.push({ section, slot: `${side}${kind === 'header' ? 'Header' : 'Footer'}`, blocks: part.blocks });
      }
    }
  });
  const { metadata, sections } = content;
  return finishDoc(writeDocContent({ kind: 'wordprocessing', metadata, sections, headerFooterStories }));
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

// Restore the OfficeArt frame and blip reference omitted by doc-codec 6.1.30.
function pictureData(data: Uint8Array, offsets: Map<number, number>) {
  const output = new DataStreamBuilder();
  for (let at = 0; at < data.length;) {
    const blip = at + 68 + 8; // PICF and empty OfficeArtSpContainer
    const length = 8 + readUint32LE(data, blip + 4);
    const type = readUint16LE(data, blip + 2);
    if (readUint32LE(data, at) || readUint32LE(data, at + 72) || blip + length > data.length
      || (type !== 0xf01e && type !== 0xf01d)) throw new Error('WRITING_FORMAT');
    const format = type === 0xf01e ? 6 : 5;
    const record = new Uint8Array(68 + 38 + 44 + length);
    const fields = view(record);
    record.set(data.subarray(at, at + 68));
    fields.setUint32(0, record.length, true);
    fields.setUint16(4, 68, true);
    const header = (start: number, flags: number, kind: number, bytes: number) => {
      fields.setUint16(start, flags, true);
      fields.setUint16(start + 2, kind, true);
      fields.setUint32(start + 4, bytes, true);
    };
    header(68, 15, 0xf004, 30); // SpContainer
    header(76, (75 << 4) | 2, 0xf00a, 8); // picture frame
    fields.setUint32(84, 1025 + offsets.size, true);
    fields.setUint32(88, 0x0a00, true);
    header(92, 0x13, 0xf00b, 6); // one property, pib = 1
    fields.setUint16(100, 0x4104, true);
    fields.setUint32(102, 1, true);
    header(106, (format << 4) | 2, 0xf007, 36 + length);
    record[114] = record[115] = format;
    record[132] = 0xff;
    fields.setUint32(134, length, true);
    fields.setUint32(138, 1, true);
    record.set(data.subarray(blip, blip + length), 150);
    offsets.set(at, output.append(record));
    at = blip + length;
  }
  return output.build();
}

// Patch only locally generated uncompressed streams.
function finishDoc(bytes: Uint8Array<ArrayBuffer>) {
  const streams = readCompoundFile(bytes);
  const stream = (path: string) => streams.find(part => part.path === path)?.bytes;
  const word = stream('WordDocument')!, table = stream('1Table')!, data = stream('Data');
  const offsets = new Map<number, number>();
  const pictures = data && pictureData(data, offsets);
  const fib = parseFib(word);
  const { fcPlcfBteChpx: start, lcbPlcfBteChpx: length } = fib;
  const runs: ChpxRunToWrite[] = [];
  const pages = parsePlc(table.subarray(start, start + length), 4, 'PlcfBteChpx');
  let expanded = false;
  let changed = false;
  for (let i = 0; i < pages.count; i++) {
    const at = readUint32LE(pages.element(i), 0) * FKP_PAGE_SIZE;
    const page = word.subarray(at, at + FKP_PAGE_SIZE);
    const { rgfc, grpprl } = parseChpxFkp(page);
    for (let j = 0; j < rgfc.length - 1; j++) {
      const props = grpprl(j);
      const fc = readUint32LE(page, j * 4);
      if (!props) { runs.push({ fc, grpprl: undefined }); continue; }
      if (props.length === 6 && readUint16LE(props, 0) === 0x6a03) {
        const offset = offsets.get(readUint32LE(props, 2));
        if (offset === undefined) throw new Error('WRITING_FORMAT');
        view(props).setUint32(2, offset, true);
      }
      // doc-codec writes only the Latin font and size. Mirror them for East Asian and complex scripts.
      const formatted = [...props];
      for (const { sprm, operand } of readGrpprl(props)) {
        if (sprm.value === 0x4a4f) formatted.push(0x50, 0x4a, ...operand, 0x51, 0x4a, ...operand, 0x5e, 0x4a, ...operand);
        if (sprm.value === 0x4a43) formatted.push(0x61, 0x4a, ...operand);
      }
      expanded ||= formatted.length !== props.length;
      runs.push({ fc, grpprl: formatted });
      // LibreOffice drops runs that include the pre-table paragraph mark.
      const end = rgfc[j + 1];
      if (j + 2 < rgfc.length && end - rgfc[j] > 2 && readUint16LE(word, end - 2) === 13 && !grpprl(j + 1)) {
        view(page).setUint32((j + 1) * 4, end - 2, true);
        changed = true;
      }
    }
  }
  if (!expanded && !changed && !pictures) return bytes;
  const replacements = new Map<string, Uint8Array<ArrayBuffer>>();
  if (pictures) replacements.set('Data', pictures);
  if (expanded) {
    // Repack character properties without moving the text, paragraph pages or section records.
    const limit = pages.keyAt(pages.count);
    const rebuilt = buildChpxPages(runs, limit);
    const extra = Math.ceil(word.length / FKP_PAGE_SIZE);
    const numbers = rebuilt.map((_, i) => i < pages.count ? readUint32LE(pages.element(i), 0) : extra + i - pages.count);
    const updated = new Uint8Array(Math.max(word.length, (numbers.at(-1)! + 1) * FKP_PAGE_SIZE));
    updated.set(word);
    rebuilt.forEach((page, i) => updated.set(page, numbers[i] * FKP_PAGE_SIZE));
    const index = buildPropertyBinTable([...rebuilt.map(firstFcOfPage), limit], numbers);
    const tables = new DataStreamBuilder();
    tables.append(table);
    updated.set(buildFib({ ...fib, cbMac: updated.length, fcPlcfBteChpx: tables.append(index), lcbPlcfBteChpx: index.length }));
    replacements.set('WordDocument', updated);
    replacements.set('1Table', tables.build());
  }
  return writeCompoundFile(streams.map(part => ({ ...part, bytes: replacements.get(part.path) ?? part.bytes })));
}
