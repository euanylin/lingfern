import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readCompoundFile, writeCompoundFile } from 'archive-codec';
import { FIB_FC_LCB_BLOB_OFFSET } from 'doc-codec/fib/offsets';
import { writeDocContent } from 'doc-codec/write';
import { importLegacyWord } from '../src/app/writing/importLegacyWord';
import { prepareNativeWord } from '../src/app/writing/nativeWordPackage';
import { WordEditUnsupported, word } from '../src/app/writing/wordRoundTrip';

const main = 'word/document.xml';
const xml = `<w:document xmlns:w="${word}" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
  xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
  xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"
  xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" mc:Ignorable="w14 wp14 w15">
  <w:body><w:p w14:paraId="12345678"><w:r><w:rPr><w:sz w:val="32"/><w:b/></w:rPr>
  <w:t xml:space="preserve">例子 Example</w:t></w:r></w:p>
  <w:p><w:bookmarkStart w:id="7" w:name="anchor"/><w:r><w:t>结尾</w:t></w:r><w:bookmarkEnd w:id="7"/></w:p>
  <w:sectPr><w:pgMar w:left="1200"/></w:sectPr></w:body></w:document>`;
const normalized = xml.replace('w14 wp14 w15', 'w14 w15 wp14')
  .replace('<w:sz w:val="32"/><w:b/>', '<w:b/><w:sz w:val="32"/>')
  .replace(' xml:space="preserve"', '');
const source = { [main]: strToU8(xml) };
const packed = (body: string) => new Uint8Array(zipSync({ [main]: strToU8(body) }));
const original = packed(xml);

it('accepts equivalent Office markup without changing the unedited package', () => {
  const baseline = packed(normalized);
  const save = prepareNativeWord(source, original, baseline);
  expect(save(baseline)).toBe(original);
});

it.each([
  ['text', '例子 Example', 'Example'],
  ['spaces', '例子 Example', '例子  Example'],
  ['format', '<w:b/>', ''],
  ['size', 'w:val="32"', 'w:val="28"'],
  ['paragraph ID', '12345678', '12345679'],
  ['bookmark', 'w:name="anchor"', 'w:name="lost"'],
  ['page setup', 'w:left="1200"', 'w:left="800"'],
])('refuses a baseline which changed %s', (_, before, after) => {
  expect(() => prepareNativeWord(source, original, packed(normalized.replace(before, after)))).toThrow(WordEditUnsupported);
});

function binaryWord() {
  return writeDocContent({
    kind: 'wordprocessing', metadata: {},
    sections: [{ pageSize: { widthPt: 610, heightPt: 790 }, margins: { leftPt: 76, rightPt: 74, topPt: 80, bottomPt: 82 },
      blocks: [{ kind: 'paragraph', runs: [{ text: '日记 Example', fontFamily: 'Arial', sizePt: 14, bold: true }] }],
    }],
    headerFooterStories: [{ section: 0, slot: 'oddHeader', blocks: [{ kind: 'paragraph', runs: [{ text: '保留页眉' }] }] }],
  });
}

it('imports binary Word styles, page settings and header references into a real DOCX', () => {
  const input = binaryWord();
  const copy = input.slice();
  const files = unzipSync(importLegacyWord(input));
  const body = strFromU8(files[main]);
  expect(body).toContain('日记 Example');
  expect(body).toContain('Arial');
  expect(body).toContain('w:val="28"');
  expect(body).toContain('<w:b');
  expect(body).toContain('w:left="1520"');
  expect(body).toContain('w:headerReference');
  expect(strFromU8(files['word/header1.xml'])).toContain('保留页眉');
  expect(input).toEqual(copy);
});

it('does not convert a write-reserved binary Word file into an editable copy', () => {
  const streams = readCompoundFile(binaryWord());
  streams.find(stream => stream.path === 'WordDocument')!.bytes[11] |= 8;
  expect(() => importLegacyWord(writeCompoundFile(streams))).toThrow('WRITING_FORMAT');
});

it.each([0x8000, 0x100000, 0x2000000, 0x40000000])('rejects a binary restriction in DopBase (%i)', flag => {
  const streams = readCompoundFile(binaryWord());
  const word = streams.find(stream => stream.path === 'WordDocument')!.bytes;
  const table = streams.find(stream => stream.path === '1Table')!;
  const dop = table.bytes.length;
  const data = new Uint8Array(dop + 84);
  data.set(table.bytes);
  const fib = new DataView(word.buffer, word.byteOffset, word.byteLength);
  fib.setUint32(FIB_FC_LCB_BLOB_OFFSET + 31 * 8, dop, true);
  fib.setUint32(FIB_FC_LCB_BLOB_OFFSET + 31 * 8 + 4, 84, true);
  new DataView(data.buffer).setUint32(dop + 4, flag, true);
  expect(() => importLegacyWord(writeCompoundFile(streams.map(stream =>
    stream === table ? { ...stream, bytes: data } : stream)))).toThrow('WRITING_FORMAT');
});
