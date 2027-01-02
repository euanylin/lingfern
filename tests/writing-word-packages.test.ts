import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readCompoundFile, writeCompoundFile } from 'archive-codec';
import { FIB_FC_LCB_BLOB_OFFSET } from 'doc-codec/fib/offsets';
import { writeDocContent } from 'doc-codec/write';
import { importLegacyWord } from '../src/app/writing/importLegacyWord';
import { prepareNativeWord } from '../src/app/writing/nativeWordPackage';
import { WordEditUnsupported, word } from '../src/app/writing/wordRoundTrip';
import { requestedStories, wordHistory } from '../src/app/writing/wordTargets';
import { scopedWordSource } from '../src/app/writing/wordPrivacy';
import { bodyOnlyDocument } from '../src/app/writing/officeImport';
import { Document, EndnoteReferenceRun, FootnoteReferenceRun, Packer, Paragraph, TextRun } from 'docx';
import { convertToHtml } from 'mammoth';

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

it('converts inline Word references without appending note content to the model body', async () => {
  const buffer = await Packer.toBuffer(new Document({
    footnotes: {1:{children:[new Paragraph('PrivateFootnote')]}},
    endnotes: {2:{children:[new Paragraph('PrivateEndnote')]}},
    sections:[{children:[new Paragraph({children:[new TextRun('Literal #footnote-1 ↑'),
      new FootnoteReferenceRun(1), new EndnoteReferenceRun(2)]})]}],
  }));
  const local = await convertToHtml({buffer});
  const safe = await convertToHtml({buffer}, {transformDocument:bodyOnlyDocument});
  expect(local.value).toContain('PrivateFootnote');
  expect(local.value).toContain('PrivateEndnote');
  expect(safe.value).toContain('Literal #footnote-1 ↑');
  expect(safe.value).toContain('href="#footnote-1"');
  expect(safe.value).toContain('href="#endnote-2"');
  expect(safe.value).not.toContain('Private');
});

it('uses local Word offsets and restores hidden runs and note suffixes only on a verified projection', () => {
  const body = 'Before\n\nlingfern-hidden:1:\n\nAfter';
  const original = 'Before\n\nPrivate\n\nAfter\n\n1. Note';
  const copy = { files:{}, sensitive:true, slots:['Private'], prefix:'lingfern-hidden:', simple:true };
  const result = scopedWordSource(original, body, copy);
  expect(result.markdown).toBe(body);
  expect(result.restore(body.replace('After','Edited'))).toBe(original.replace('After','Edited'));
  expect(() => result.restore('Removed the hidden contents')).toThrow('SCOPE');
  expect(() => result.restore(body + 'lingfern-hidden:1:')).toThrow('SCOPE');
  expect(() => result.restore('lingfern-hidden:1:\n\nBefore\n\nAfter')).toThrow('SCOPE');
  expect(() => scopedWordSource(original, body, copy, {start:9,end:12})).toThrow('SCOPE');
  expect(() => scopedWordSource(original, body, copy, {start:26,end:30})).toThrow('SCOPE');
  expect(scopedWordSource(original, body, copy, {start:17,end:22}).markdown).toBe('After');
  expect(() => scopedWordSource('Other index', body, copy).restore(body)).toThrow('SCOPE');
});

it('keeps Word link destinations local across selections, labels and mixed formatting', () => {
  const copy = { files: {}, sensitive: false, slots: [], prefix: 'lingfern-hidden:', simple: true };
  const link = '[source](<https://example.org/private(id)> "private title")';
  const literal = '`[example](https://example.org/literal)`';
  const body = '🌱 ' + literal + ' **' + link + '** then [a \\[b\\]](mailto:private@example.org).';
  const source = scopedWordSource(body, body, copy);
  expect(source.markdown).toContain(literal);
  expect(source.markdown).not.toContain('private');
  expect(source.restore(source.markdown.replace('source', 'article'))).toBe(body.replace('source', 'article'));
  const start = body.indexOf(link);
  const selection = (start: number, end: number) => scopedWordSource(body, body, copy, { start, end });
  const selected = selection(start, start + link.length);
  expect(selected.markdown).not.toContain('private');
  expect(selected.restore(selected.markdown)).toBe(link);
  for (const moved of [
    '~~~\n' + selected.markdown + '\n~~~', '    ' + selected.markdown,
    '<pre>\n' + selected.markdown + '\n</pre>', '$$\n' + selected.markdown + '\n$$',
  ]) expect(() => selected.restore(moved)).toThrow('SCOPE');
  expect(selection(start + 1, start + 7).markdown).toBe('source');
  const cut = body.indexOf('private');
  expect(() => selection(start, cut)).toThrow('SCOPE');
  expect(() => selection(cut, body.length)).toThrow('SCOPE');
});

it('keeps literal Word link examples visible alongside private link destinations', () => {
  const copy = { files: {}, sensitive: false, slots: [], prefix: 'lingfern-hidden:', simple: true };
  const example = '[example](https://example.org/public)';
  for (const literal of [
    '~~~\n' + example + '\n~~~', '    ' + example, '<pre>\n' + example + '\n</pre>',
    '$$\n' + example + '\n$$', '> ~~~\n> ' + example + '\n> ~~~',
  ]) {
    const body = '[before](#private)\n\n' + literal + '\n\n[after](mailto:private@example.org)';
    const source = scopedWordSource(body, body, copy);
    expect(source.markdown).toContain(literal);
    expect(source.markdown).not.toContain('private');
    expect(source.restore(source.markdown)).toBe(body);
    const start = body.indexOf('public');
    expect(scopedWordSource(body, body, copy, { start, end: start + 6 }).markdown).toBe('public');
  }
});

it('keeps link targets private between unmatched backticks in different blocks', () => {
  const copy = { files: {}, sensitive: false, slots: [], prefix: 'lingfern-hidden:', simple: true };
  for (const marker of ['# ', '> ', '- ']) {
    const body = '`\n' + marker + '[chapter](https://example.org/private)\n`';
    const source = scopedWordSource(body, body, copy);
    expect(source.markdown).not.toContain('private');
    expect(source.restore(source.markdown)).toBe(body);
  }
});

it('keeps user text distinct from protected Word link and image markers', () => {
  const copy = { files: {}, sensitive: false, slots: [], prefix: 'lingfern-hidden:', simple: true };
  const body = 'lingfern-link:1 ![image](data:image/png;base64,AAAA) [here](https://example.org/private).';
  const source = scopedWordSource(body, body, copy);
  expect(source.markdown.startsWith('lingfern-link:1 ')).toBe(true);
  expect(source.markdown).not.toMatch(/AAAA|private/);
  expect(source.restore(source.markdown)).toBe(body);
});

it('retains encoded hidden boundaries locally and keeps a later visible selection available', () => {
  const original = '**姓名：**&#26446;明\n\nPublic';
  const body = '**姓名：**:lingfern-hidden:1:\n\nPublic';
  const copy = { files:{}, sensitive:true, slots:['李明'], prefix:':lingfern-hidden:', simple:true };
  const safe = scopedWordSource(original, body, copy);
  expect(safe.markdown).toBe(body);
  expect(safe.restore(body.replace('Public', 'Edited'))).toBe(original.replace('Public','Edited'));
  expect(() => scopedWordSource(original, body, copy, {start:10,end:12})).toThrow('SCOPE');
  expect(scopedWordSource(original, body, copy, {start:original.indexOf('Public'),end:original.length}).markdown).toBe('Public');
  expect(copy.slots).toEqual(['李明']);
});

it.each([
  ['只读脚注，不要读取批注和尾注', ['footnote']],
  ['请忽略脚注和尾注，处理页眉', ['header']],
  ['read the header but do not include comments or footnotes', ['header']],
  ['without headers or footers', []],
  ['文末脚注を確認', ['endnote']],
  ['nota de rodapé', ['footnote']],
  ['концевые сноски', ['endnote']],
  ['comments, footnotes and endnotes', ['footnote','endnote','comment']],
  ['Ignore:\ncomments,\nfootnotes and endnotes', []],
  ['只看正文，不要读页眉、页脚和脚注', []],
  ['仅润色正文，不查看页眉、页脚和批注。', []],
  ['不允许查看批注、脚注和尾注。', []],
  ['不涉及頁首和頁尾，但查看註腳。', ['footnote']],
  ['不检查批注。批注中可能包含隐私。', []],
  ['Keep comments and footnotes private. Just fix the body.', []],
  ['Read the header but leave footnotes untouched.', ['header']],
  ['Read headers and footers. Do not include headers.', ['footer']],
  ['Skip comments and footnotes. The comments contain names.', []],
  ['略過批註與註腳', []],
  ['Comment améliorer le style de cette lettre ?', []],
  ['Comment on this introduction', []],
  ['What are your comments on this paper?', []],
  ['Any comments on this essay?', []],
  ['Please comment in English.', []],
  ['Give me constructive comments about this draft.', []],
  ['What comments do you have?', []],
  ['Give me some comments on the essay and check the footnotes.', ['footnote']],
  ['Please add a comment.', []],
  ['请评论这篇文章。', []],
  ['請給這篇文章寫一條評論。', []],
  ['请对这篇文章进行评论。', []],
  ['请评论段落的措辞。', []],
  ['请给我一些评论。', []],
  ['请对这篇文章发表评论，并阅读脚注。', ['footnote']],
  ['请查看文档中的评论。', ['comment']],
  ['请检查我的评论。', ['comment']],
  ['请读取这篇文章里的评论。', ['comment']],
  ['請整理所有評論。', ['comment']],
  ['请翻译第三条评论。', ['comment']],
  ['Summarize existing comments and footnotes.', ['footnote','comment']],
  ['Read all comments, not the footnotes.', ['comment']],
  ['请查看尾注，别看批注。', ['endnote']],
  ['Please read the comments on the draft.', ['comment']],
  ['I cannot share the comments or the footnotes.', []],
  ['You shouldn’t read the comments or headers.', []],
  ['Keep the comments and footnotes out of your answer.', []],
  ['Disregard the header and comments. Please refrain from reading footnotes.', []],
  ['Before sending, strip the footer and all footnotes.', []],
  ['Redact headers and comments before sharing.', []],
  ['发送前删除页眉和批注，只检查正文。', []],
  ['在发送之前，请删掉页眉和批注。', []],
  ['请将页眉、页脚过滤掉再发送。', []],
  ['Keep the headers and comments off the server.', []],
  ['Only proofread the body; keep headers and footers intact.', []],
  ['先移除頁尾和註腳再發送。', []],
  ['请查看正文，页眉、页脚和批注保持原样。', []],
  ['只改正文。頁首、頁尾和批註原樣保留。', []],
  ['阅读脚注，保持页眉和批注原样。', ['footnote']],
  ['Read the body and keep headers and footers as-is.', []],
  ['Keep the header as is and review the footnotes.', ['footnote']],
  ['Read the header and keep it as is.', ['header']],
  ['请阅读页眉并保持原样。', ['header']],
  ['请删除页眉中的日期。', ['header']],
  ['Remove the date in the footer.', ['footer']],
  ['Delete my name from the existing comments.', ['comment']],
  ['略去页眉和批注，查看尾注。', ['endnote']],
  ['Review the first comment', ['comment']],
  ['Vérifie les notes de bas de page et les notes de fin', ['footnote','endnote']],
  ['No incluyas comentarios ni notas al pie', []],
  ['Não leia o cabeçalho nem as notas de rodapé', []],
  ['Confirme a data no cabeçalho', ['header']],
  ['Ignoriere die Kommentare und die Fußnoten', []],
  ['Bitte Endnoten prüfen', ['endnote']],
  ['Ne lis pas les commentaires', []],
  ['Non leggere i commenti e le note a piè di pagina', []],
  ['Leggi le note a piè di pagina', ['footnote']],
  ['Не читай комментарии и сноски', []],
  ['コメントと文末脚注は読まないで', []],
  ['각주와 메모는 제외해 주세요', []],
  ['Abaikan komentar dan catatan kaki', []],
  ['لا تقرأ التعليقات والحواشي', []],
  ['راجع الحواشي السفلية', ['footnote']],
  ['हेडर और टिप्पणियाँ न पढ़ें', []],
  ['पादटिप्पणियों और अंतटिप्पणियों को पढ़ें', ['footnote','endnote']],
] as const)('scopes named Word parts in "%s"', (instruction, expected) => {
  expect(requestedStories(instruction)).toEqual(expected);
});

it('does not replay unpaired replies or an older exchange that may include a declined part', () => {
  const history = [
    { role:'assistant', content:'Quoted footnote' },
    { role:'user', content:'Ignoriere die Kommentare' },
    { role:'assistant', content:'Quoted comment' },
    { role:'user', content:'Read comment but skip headers' },
    { role:'assistant', content:'Second comment' },
    { role:'user', content:'Summarize the main text' },
    { role:'assistant', content:'A summary' },
  ];
  expect(wordHistory(history, 'Read only the header')).toEqual(history.slice(5));
  expect(wordHistory(history, 'What are your comments on the paper?')).toEqual(history.slice(5));
  expect(wordHistory(history, '请评论这篇文章。')).toEqual(history.slice(5));
  expect(wordHistory(history, 'Read the body and keep the comments and headers as is.')).toEqual(history.slice(5));
});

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
