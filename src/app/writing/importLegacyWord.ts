import { readUint16LE, readUint32LE } from 'doc-codec/bytes';
import { FIB_FC_LCB_BLOB_OFFSET } from 'doc-codec/fib/offsets';
import { readDocContent, readDocStreams } from 'doc-codec/read';
import { serializePackage } from 'ooxml.js/package-io/write';
import { buildDocxPackageFromContent, type DocxContent } from 'ooxml.js/typed/docx/write';
import { writingDocxLimit, writingLimit } from '../../shared/writing';

// Import into a new OOXML package. Never put an OLE file in a DOCX field.
export function importLegacyWord(bytes: Uint8Array<ArrayBuffer>) {
  const { fib, wordDocument, table } = readDocStreams(bytes);
  // FibBase.fWriteReservation. Encrypted streams are rejected by readDocStreams.
  if (readUint16LE(wordDocument, 10) & 0x0800) throw new Error('WRITING_FORMAT');
  // The converter doesn't carry protection or mandatory revision tracking.
  // [MS-DOC] FibRgFcLcb97.fcDop, DopBase.fRevMarking/fLockAtn/fProtEnabled/fLockRev.
  const entry = FIB_FC_LCB_BLOB_OFFSET + 31 * 8;
  const dop = readUint32LE(wordDocument, entry);
  const size = readUint32LE(wordDocument, entry + 4);
  if (size && (size < 8 || dop + size > table.length || readUint32LE(table, dop + 4) & 0x42108000)) {
    throw new Error('WRITING_FORMAT');
  }
  const lengths = [fib.ccpText, fib.ccpFtn, fib.ccpHdd, fib.ccpAtn, fib.ccpEdn, fib.ccpTxbx, fib.ccpHdrTxbx];
  if (lengths.some(length => length < 0) || lengths.reduce((sum, length) => sum + length, 0) > writingLimit) {
    throw new Error('WRITING_SIZE');
  }

  const content = readDocContent(bytes);
  if (content.kind !== 'wordprocessing' || !content.sections.length) throw new Error('WRITING_FORMAT');
  const sectionHeaderFooters: NonNullable<DocxContent['sectionHeaderFooters']>[number][] = content.sections.map(() => ({}));
  const headerFooterParts: DocxContent['headerFooterParts'] = content.headerFooterStories.map(({ section, slot, blocks }, index) => {
    const kind = slot.endsWith('Header') ? 'header' : 'footer';
    const variant = slot.startsWith('odd') ? 'default' : slot.startsWith('even') ? 'even' : 'first';
    const path = 'word/' + kind + (index + 1) + '.xml';
    (sectionHeaderFooters[section][kind] ??= {})[variant] = path;
    return { kind, path, blocks: [...blocks] };
  });
  const output = serializePackage(buildDocxPackageFromContent({ ...content, sectionHeaderFooters, headerFooterParts }));
  if (output.length > writingDocxLimit) throw new Error('WRITING_SIZE');
  return output;
}
