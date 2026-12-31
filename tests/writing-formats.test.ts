import { expect, it, vi } from 'vitest';
import { strToU8, unzipSync, Zip, ZipDeflate, zipSync } from 'fflate';
import * as downloads from '../src/app/downloadTextFile';
import { importBatch, readWritingText } from '../src/app/writing/files';
import { importExtensions } from '../src/app/writing/extensionStore';
import { readWriting } from '../src/data/writing';
import { unpackZip, unpackZipAsync } from '../src/data/zip';
import {
  exportDocuments, importZip, parsePortableDocument, portableDocumentJson,
  rtfToMarkdown,
} from '../src/app/writing/formats';

it('imports multilingual ZIP folders without accepting unsafe paths or unrelated files', async () => {
  const archive = (path: string) => new File([new Uint8Array(zipSync({ [path]: strToU8('Hello') }))], 'notes.zip');
  const nested = new File([new Uint8Array(zipSync({
    '笔记 1/': [new Uint8Array(), { level: 0 }], '笔记 1/مراجعة/': new Uint8Array(),
    '笔记 1/مراجعة/第 1 章.md': strToU8('中文'),
  }))], 'notes.zip');
  await expect(importZip(nested, 'Inbox')).resolves.toEqual([{ title: '第 1 章', folder: 'Inbox/笔记 1/مراجعة', markdown: '中文' }]);
  for (const path of ['../bad.md', '/absolute.md', 'C:/bad.md', 'bad\\name.md', 'a//b.md', 'a/../b.md', 'a/run.exe']) {
    await expect(importZip(archive(path), '')).rejects.toThrow('WRITING_ZIP');
  }
  const skill = streamedZip({
    '写作工具/': new Uint8Array(), '写作工具/SKILL.md': strToU8('---\nname: writing-test\ndescription: Test\n---\nReview'),
    '写作工具/资料/用法 1.md': strToU8('Example'),
  });
  await expect(importExtensions(new File([new Uint8Array(skill)], 'skill.zip'))).resolves.toMatchObject([
    { enabled: false, files: [{ path: '资料/用法 1.md', text: 'Example' }] },
  ]);
});

it.each([false, true])('reopens exported folders from the active document without duplicating their path (drop=%s)', async partial => {
  const download = vi.spyOn(downloads, 'downloadBlob').mockImplementation(() => {});
  try {
    for (const folder of ['Inbox', 'x'.repeat(100), '记录/'.repeat(66) + '附录', 'Topic:/Notes', '文'.repeat(86), 'x'.repeat(150)]) {
      exportDocuments([folder, '', 'Sibling'].map((path, index) => ({
        id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
        title: 'Note', folder: path, markdown: 'Draft ' + index, deleted: false,
      })));
      const [name, blob] = download.mock.calls.at(-1)!;
      const { imported, failed } = await importBatch(crypto.randomUUID(), [new File([blob], name)], folder, 'Draft', partial);
      expect(failed).toBe(false);
      expect(Object.fromEntries(imported.map(row => [row.markdown, row.folder]))).toEqual({
        'Draft 0': (await importZip(new File([blob], name), '')).find(row => row.markdown === 'Draft 0')!.folder,
        'Draft 1': '', 'Draft 2': 'Sibling',
      });
    }
  } finally {
    download.mockRestore();
  }
});

it('offers both valid destinations only when a ZIP name may have been sanitized', async () => {
  const zip = (folder: string) => new File([new Uint8Array(zipSync({
    'Root.md': strToU8('A'), 'Other/Info.md': strToU8('B'), [folder + '/Note.md']: strToU8('C'),
  }))], 'notes.zip');
  const file = zip('A_B');
  const choice = vi.fn(async () => 'current' as 'current' | 'archive');
  const folders = async () => (await importZip(file, 'A:B', choice)).map(row => row.folder).sort();
  expect(await folders()).toEqual(['A:B', 'A:B/A_B', 'A:B/Other']);
  expect(choice).toHaveBeenCalledWith('notes.zip', 'A:B', 'A_B/Note.md');
  choice.mockResolvedValueOnce('archive');
  expect(await folders()).toEqual(['', 'A_B', 'Other']);
  for (const name of ['', 'Other', 'A_B', 'Unrelated']) await importZip(file, name, choice);
  await importZip(zip('x'.repeat(110) + '_'), 'x'.repeat(110) + ':', choice);
  expect(choice).toHaveBeenCalledTimes(2);
});

it.each([false, true])('cancels an ambiguous ZIP before saving anything in the batch (partial %s)', async partial => {
  const profile = crypto.randomUUID();
  const zip = new File([new Uint8Array(zipSync({ 'A_B/Note.md': strToU8('C') }))], 'notes.zip');
  const result = await importBatch(profile, [new File(['text'], 'first.txt'), zip], 'A:B', 'Draft', partial, async () => undefined);
  expect(result).toEqual({ imported: [], failed: false });
  expect((await readWriting(profile)).documents).toEqual([]);
});

it('uses a single ZIP base for root files, similar prefixes and long paths', async () => {
  const paths = async (name: string, folder = 'Inbox') => {
    const archive = zipSync({ 'Root.md': strToU8('A'), [name + '/Note.md']: strToU8('B') });
    const rows = await importZip(new File([new Uint8Array(archive)], 'other.zip'), folder);
    return Object.fromEntries(rows.map(row => [row.title, row.folder]));
  };
  expect(await paths('Inbox2')).toEqual({ Root: 'Inbox', Note: 'Inbox/Inbox2' });
  expect(await paths('😀'.repeat(97))).toEqual({ Root: 'Inbox', Note: 'Inbox/' + '😀'.repeat(97) });
  expect(await paths('Inbox-2')).toEqual({ Root: 'Inbox', Note: 'Inbox/Inbox-2' });
  expect(await paths('inbox')).toEqual({ Root: 'Inbox', Note: 'Inbox/inbox' });
  expect(await paths('e\u0301', 'é')).toEqual({ Root: 'é', Note: 'é/e\u0301' });
  const outside = zipSync({ 'A/Other/a.md': strToU8('A'), 'A-2/Leaf/b.md': strToU8('B') });
  const other = await importZip(new File([new Uint8Array(outside)], 'other.zip'), 'A/Leaf');
  expect(other.map(row => row.folder).sort()).toEqual(['A/Leaf/A-2/Leaf', 'A/Leaf/A/Other']);
});

it.each([false, true])('keeps mixed folders separate after an intermediate name collision (reversed=%s)', async reversed => {
  const download = vi.spyOn(downloads, 'downloadBlob').mockImplementation(() => {});
  try {
    const prefix = 'a'.repeat(90), child = 'b'.repeat(105), stem = 'x'.repeat(120);
    for (const folders of [
      ['Topic:/X', 'Topic*/Y'],
      ['Topic:/X', 'Topic_/Y'],
      [prefix + 'A/' + child + '/x', prefix + 'a/' + child + '/x', prefix + 'a/' + child],
      [stem + '-2/X', stem + '?/Y', stem + '*/Z'],
    ]) {
      if (reversed) folders.reverse();
      exportDocuments([...folders, '', 'Other'].map(folder => ({ title: 'Note', folder, markdown: 'Draft ' + folder, deleted: false,
        id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() })));
      const [name, blob] = download.mock.calls.at(-1)!;
      const archive = new File([blob], name);
      const root = await importZip(archive, '');
      expect(new Set(root.map(row => row.folder)).size).toBe(folders.length + 2);
      for (const target of folders) expect(await importZip(archive, target), target).toEqual(root);
    }
  } finally {
    download.mockRestore();
  }
});

it.each([false, true])('keeps distinct names after trimming, cutting and saving a ZIP (reversed=%s)', async reversed => {
  const download = vi.spyOn(downloads, 'downloadBlob').mockImplementation(() => {});
  try {
    const long = 'x'.repeat(119);
    const folders = ['A/B', 'A//B', '/A/B', 'A/_B', '_A/B', '. Science', 'Science', long, long + ' more'];
    const titles = ['. Note', 'Note', 'document', 'A' + '\u20d0'.repeat(84), '文' + '\u20d0'.repeat(84)];
    const rows = [...folders.map(folder => [folder, 'Log']), ...titles.map(title => ['', title])].map(([folder, title], i) => ({
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
      folder, title, markdown: '正文 ' + i + '\n\n*αβ* 🪴\n', deleted: false,
    }));
    exportDocuments(reversed ? rows.reverse() : rows);
    const [name, blob] = download.mock.calls.at(-1)!;
    const file = new File([blob], name);
    const paths = Object.keys(unzipSync(new Uint8Array(await file.arrayBuffer())));
    expect(paths.some(path => path.split('/').at(-1) === '.md')).toBe(false);
    const root = await importZip(file, '');
    for (const folder of folders) expect(await importZip(file, folder), folder).toEqual(root);
    const profile = crypto.randomUUID();
    await importBatch(profile, [file], long + ' more', 'Draft', reversed);
    const stored = (await readWriting(profile)).documents;
    expect(new Set(stored.map(row => row.folder)).size).toBe(folders.length + 1);
    expect(new Set(stored.map(row => row.folder + '/' + row.title)).size).toBe(rows.length);
    expect(stored.map(row => row.markdown).sort()).toEqual(rows.map(row => row.markdown).sort());
  } finally {
    download.mockRestore();
  }
});

it('recognizes older ZIP names before applying the active folder length limit', async () => {
  const long = 'x'.repeat(119);
  for (const [folder, prior] of [
    ['. ' + long, ' ' + long],
    [long + ' extra', long + ' '],
    [long + '.extra', long + '.'],
    [long + '//Section', long + '/Section'],
    ['/' + long + '/Section', long + '/Section'],
  ]) {
    const archive = zipSync({ [prior + '/Leaf.md']: strToU8('Leaf'), 'Root.md': strToU8('Root') });
    const file = new File([new Uint8Array(archive)], 'old.zip');
    const { imported } = await importBatch(crypto.randomUUID(), [file], folder, 'Draft');
    expect(Object.fromEntries(imported.map(row => [row.title, row.folder]))).toEqual({ Leaf: prior.trim(), Root: '' });
  }
});

it('keeps nested ZIP skills in the same pack without sharing private references', async () => {
  const archive = zipSync({
    'SKILL.md': strToU8('---\nname: one\ndescription: Root\n---\nReview'),
    'two/SKILL.md': strToU8('---\nname: two\ndescription: Nested\n---\nRevise'),
    'two/notes.txt': strToU8('Nested only'),
  });
  const [one, two] = await importExtensions(new File([new Uint8Array(archive)], 'team.zip'));
  expect(one.pack).toEqual({ id: expect.any(String), name: 'team' });
  expect(one).toMatchObject({ enabled: false, files: [] });
  expect(two).toMatchObject({ enabled: false, pack: one.pack, files: [{ path: 'notes.txt', text: 'Nested only' }] });
});

function draftArchive(length: number) {
  const zip = zipSync(Object.fromEntries(Array.from({ length }, (_, index) => [`Notes/${index}.md`, strToU8('Draft ' + index)])));
  return new File([new Uint8Array(zip)], 'lingfern-writing.zip');
}

it('imports a workspace ZIP containing more than 50 drafts in one batch', async () => {
  const { imported } = await importBatch(crypto.randomUUID(), [draftArchive(51)], '', 'Draft');
  expect(imported).toHaveLength(51);
  expect(imported).toContainEqual(expect.objectContaining({ title: '50', folder: 'Notes', markdown: 'Draft 50' }));
});

it('counts documents inside ZIPs toward the 50-document limit for mixed imports', async () => {
  const profile = crypto.randomUUID();
  const note = new File(['A separate note'], 'note.txt');
  await expect(importBatch(profile, [note, draftArchive(50)], '', 'Draft', true)).rejects.toThrow('WRITING_SIZE');
  expect((await readWriting(profile)).documents).toEqual([]);
  const { imported } = await importBatch(profile, [draftArchive(49), note], '', 'Draft');
  expect(imported).toHaveLength(50);
  expect(imported).toContainEqual(expect.objectContaining({ title: 'note', markdown: 'A separate note' }));
});

it('can reopen a long extracted document from local storage, portable JSON and a Writing ZIP', async () => {
  const profile = crypto.randomUUID();
  const markdown = 'A long page of text.\n\n'.repeat(100_000) + 'Last page';
  const archive = zipSync({ 'Reading.md': strToU8(markdown) });
  const { imported } = await importBatch(profile, [new File([new Uint8Array(archive)], 'writing.zip')], '', 'Draft');
  expect((await readWriting(profile)).documents[0].markdown === markdown).toBe(true);
  expect(parsePortableDocument(portableDocumentJson(imported[0])).markdown === markdown).toBe(true);
});

it('exports duplicate draft titles without colliding with numbered or differently cased titles', async () => {
  const download = vi.spyOn(downloads, 'downloadBlob').mockImplementation(() => {});
  try {
    exportDocuments(['Report', 'report-2', 'report', 'Report'].map((title, index) => ({
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
      title, folder: 'Review', markdown: 'Draft ' + index, deleted: false,
    })));
    const [name, blob] = download.mock.calls[0];
    const drafts = await importZip(new File([blob], name), '');
    expect(Object.fromEntries(drafts.map(({ title, markdown }) => [title, markdown]))).toEqual({
      Report: 'Draft 0', 'report-2': 'Draft 1', 'report-3': 'Draft 2', 'Report-4': 'Draft 3',
    });
  } finally {
    download.mockRestore();
  }
});

it.each([false, true])('restores the saved folder of a portable JSON, including the root (drop=%s)', async partial => {
  const draft = { id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    deleted: false, title: 'Note', markdown: 'Draft', docx: 'QUJD', originalDocx: 'REVG' };
  const files = [
    new File([portableDocumentJson({ ...draft, folder: '' })], 'Root.json'),
    new File([portableDocumentJson({ ...draft, folder: 'Archive/Notes' })], 'Filed.json'),
    new File([JSON.stringify({ markdown: 'Legacy' })], 'Legacy.json'),
  ];
  const { imported } = await importBatch(crypto.randomUUID(), files, 'Inbox', 'Draft', partial);
  expect(imported.map(row => row.folder)).toEqual(['', 'Archive/Notes', 'Inbox']);
  expect(imported[0]).toMatchObject({ markdown: 'Draft', docx: 'QUJD', originalDocx: 'REVG' });
});

it('reimports a portable document with two Word packages beyond the ordinary batch limit', async () => {
  const profile = crypto.randomUUID();
  const packageBytes = 'QUJD'.repeat(3_100_000);
  const markdown = '正文🌿'.repeat(5_200_000);
  const content = { title: 'Large document', folder: 'Notes', markdown, deleted: false, docx: packageBytes, originalDocx: packageBytes };
  const file = new File([portableDocumentJson({ ...content, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() })], 'Large document.json');
  expect(file.size).toBeGreaterThan(76_000_000);
  const { imported } = await importBatch(profile, [file], '', 'Draft');
  expect(imported).toHaveLength(1);
  expect(imported[0].markdown === markdown).toBe(true);
  expect(imported[0].docx === packageBytes && imported[0].originalDocx === packageBytes).toBe(true);
  await expect(importBatch(profile, [file, new File(['Another'], 'another.txt')], '', 'Draft')).rejects.toThrow('WRITING_SIZE');
});

it('preserves BOM-marked UTF-16 and refuses damaged text instead of saving replacement characters', async () => {
  const bytes = Buffer.from('\uFEFF你好\r\nCafé', 'utf16le');
  const [draft] = (await importBatch(crypto.randomUUID(), [new File([bytes], 'draft.md')], '', 'Draft')).imported;
  expect(draft.markdown).toBe('你好\nCafé');
  const archive = zipSync({ 'draft.md': bytes.swap16() });
  await expect(importZip(new File([new Uint8Array(archive)], 'draft.zip'), '')).resolves.toMatchObject([{ markdown: draft.markdown }]);
  await expect(importBatch(crypto.randomUUID(), [new File([Uint8Array.of(0xc3)], 'bad.txt')], '', 'Draft')).rejects.toThrow();
});

it('preserves split characters and rejects a truncated final chunk', async () => {
  const size = 4 * 1024 * 1024;
  const utf16 = Buffer.from('\uFEFF' + 'a'.repeat(size / 2 - 2) + '🌿末', 'utf16le');
  for (const bytes of [utf16, Buffer.from(utf16).swap16()]) {
    const text = await readWritingText(new File([bytes], 'large.md'));
    expect(text.slice(-3)).toBe('🌿末');
    expect(text.length).toBe(size / 2 + 1);
  }
  const damaged = new File(['a'.repeat(size - 1), Uint8Array.of(0xf0, 0x9f, 0x8c)], 'damaged.md');
  await expect(readWritingText(damaged)).rejects.toThrow();
});

it('imports portable JSON and Unicode RTF with an embedded picture locally', () => {
  const portable = parsePortableDocument(JSON.stringify({ title: 'Note', folder: 'Inbox', markdown: '# Hello' }));
  expect(portable.markdown).toBe('# Hello');
  expect(portable.title).toBe('Note');

  const round = JSON.parse(portableDocumentJson({ id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), ...portable, deleted: false }));
  expect(round.markdown).toBe('# Hello');

  expect(rtfToMarkdown('{\\rtf1\\ansi Hello\\par World\\line Again}')).toBe('Hello\n\nWorld  \nAgain');
  expect(rtfToMarkdown(String.raw`{\rtf1\ansi \ldblquote A\~B\emdash C\rdblquote\par pre\_test\-ing}`))
    .toBe('“A\u00a0B—C”\n\npre\u2011test\u00ading');
  expect(rtfToMarkdown(String.raw`{\rtf1\ansi\ansicpg936 \'c4
\'e3\'ba\'c3 \uc2\u20320\'c4\'e3\'ba\'c3}`)).toBe('你好 你好');

  expect(rtfToMarkdown('{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\uc1 \\u20320? {\\pict\\pngblip\\picw1\n89504e470d0a1a0a}}')).toBe('你 \n\n![](data:image/png;base64,iVBORw0KGgo=)');
});

it('accepts reserved Office package names only when requested and refuses traversal', () => {
  const zip = zipSync({ '[Content_Types].xml': strToU8('types'), '_rels/': new Uint8Array(), '_rels/.rels': strToU8('rels') });
  const options = { maxFiles: 10, maxExpanded: 1000, maxCompressed: 1000, allowDirectories: true, allowName: () => true, error: 'WRITING' };
  expect(Object.keys(unpackZip(zip, { ...options, officeNames: true }))).toEqual(['[Content_Types].xml', '_rels/.rels']);
  expect(() => unpackZip(zip, options)).toThrow();
  expect(() => unpackZip(zipSync({ 'word/../escape': strToU8('x') }), { ...options, officeNames: true })).toThrow();
});

it('rejects damaged ZIP contents even when the decoded length is unchanged', () => {
  const options = { maxFiles: 1, maxExpanded: 1000, maxCompressed: 1000, allowName: () => true, error: 'WRITING' };
  const zip = zipSync({ 'doc.md': strToU8('draft') }, { level: 0 });
  zip[30 + 'doc.md'.length] ^= 1;
  expect(() => unpackZip(zip, options)).toThrow('WRITING_ZIP');
  const compressed = zipSync({ 'doc.md': strToU8('draft') });
  compressed[14] ^= 1;
  compressed[compressed.length - 22 - 46 - 'doc.md'.length + 16] ^= 1;
  expect(() => unpackZip(compressed, options)).toThrow('WRITING_ZIP');
});

function streamedZip(files: Record<string, Uint8Array>) {
  const chunks: Uint8Array[] = [];
  const writer = new Zip((error, data) => { if (error) throw error; chunks.push(data); });
  for (const [name, body] of Object.entries(files)) {
    const member = new ZipDeflate(name);
    writer.add(member);
    member.push(body, true);
  }
  writer.end();
  return Buffer.concat(chunks);
}

it('imports streamed drafts only when their data descriptors match', async () => {
  const zip = streamedZip({ 'hello.md': strToU8('Hello') });
  const read = () => importZip(new File([new Uint8Array(zip)], 'notes.zip'), 'Inbox');
  await expect(read()).resolves.toEqual([{ title: 'hello', folder: 'Inbox', markdown: 'Hello' }]);
  const descriptor = zip.indexOf(Buffer.from([0x50, 0x4b, 0x07, 0x08]));
  expect(descriptor).toBeGreaterThan(0);
  zip[descriptor + 4] ^= 1;
  await expect(read()).rejects.toThrow('WRITING_ZIP');
});

it('verifies deflated directories before reporting any files and never reports directories', async () => {
  const zip = zipSync({ 'notes/hello.md': strToU8('Hello'), 'notes/': new Uint8Array() });
  const options = { maxFiles: 2, maxExpanded: 5, maxCompressed: 1000, allowDirectories: true, allowName: () => true, error: 'WRITING' };
  expect(() => unpackZip(zip, options)).toThrow('WRITING_ZIP');
  const onEntry = vi.fn();
  const writing = { ...options, writingNames: true, onEntry };
  expect(Object.keys(await unpackZipAsync(zip, writing))).toEqual(['notes/hello.md']);
  expect(onEntry.mock.calls.map(([name]) => name)).toEqual(['notes/hello.md']);
  onEntry.mockClear();
  const directory = zip.length - 22 - 46 - 'notes/'.length;
  const local = new DataView(zip.buffer).getUint32(directory + 42, true);
  zip[local + 14] ^= 1;
  zip[directory + 16] ^= 1;
  expect(() => unpackZip(zip, writing)).toThrow('WRITING_ZIP');
  await expect(unpackZipAsync(zip, writing)).rejects.toThrow('WRITING_ZIP');
  expect(onEntry).not.toHaveBeenCalled();
});

it('reads the verified data descriptors used by streaming Office ZIP writers', () => {
  const body = strToU8('<text>Hello from Office</text>');
  const zip = streamedZip({ 'content.xml': body });
  const options = { maxFiles: 10, maxExpanded: 1000, maxCompressed: 1000, allowName: () => true, error: 'WRITING' };
  expect(() => unpackZip(zip, options)).toThrow();
  expect(unpackZip(zip, { ...options, officeNames: true })['content.xml']).toEqual(body);
  const descriptor = zip.indexOf(Buffer.from([0x50, 0x4b, 0x07, 0x08]));
  expect(descriptor).toBeGreaterThan(0);
  zip.writeUInt32LE(body.length + 1, descriptor + 12);
  expect(() => unpackZip(zip, { ...options, officeNames: true })).toThrow();
});

it('rejects malformed portable files and preserves valid drops without a partial picker import', async () => {
  const profile = crypto.randomUUID();
  const valid = new File(['first\r\nsecond'], 'draft.md');
  const invalid = new File(['{"markdown":42}'], 'bad.json');
  await expect(importBatch(profile, [valid, invalid], '', 'Draft')).rejects.toThrow('WRITING_FORMAT');
  expect((await readWriting(profile)).documents).toHaveLength(0);
  const result = await importBatch(profile, [valid, invalid], '', 'Draft', true);
  expect(result.failed).toBe(true);
  expect(result.imported).toMatchObject([{ title: 'draft', markdown: 'first\nsecond' }]);
  await expect(importBatch(profile, Array(51).fill(valid), '', 'Draft')).rejects.toThrow('WRITING_SIZE');
});

it('keeps valid dropped files when another file fails document validation', async () => {
  const profile = crypto.randomUUID();
  const text = new File(['Keep this draft'], 'keep.md');
  const bytes = zipSync({ 'inside.md': strToU8('Do not import half the archive'), 'Nested/rejected.md': strToU8('Too deep') });
  const archive = new File([new Uint8Array(bytes)], 'notes.zip');
  const folder = 'a'.repeat(198);
  await expect(importBatch(profile, [text, archive], folder, 'Draft')).rejects.toThrow();
  expect((await readWriting(profile)).documents).toEqual([]);
  const result = await importBatch(profile, [text, archive], folder, 'Draft', true);
  expect(result).toMatchObject({ failed: true, imported: [{ title: 'keep', markdown: 'Keep this draft' }] });
  expect((await readWriting(profile)).documents).toHaveLength(1);
});

it('keeps Latin, East Asian and complex-script DOC typography across property pages', async () => {
  const { Document, Packer, Paragraph, TextRun } = await import('docx');
  const { legacyWord } = await import('../src/app/writing/legacyWord');
  const { readCompoundFile } = await import('archive-codec');
  const { parseFib } = await import('doc-codec/fib/fib');
  const { parsePlc } = await import('doc-codec/plc');
  const { readUint16LE, readUint32LE } = await import('doc-codec/bytes');
  const { parseChpxFkp, FKP_PAGE_SIZE } = await import('doc-codec/prop/fkp');
  const { readGrpprl } = await import('doc-codec/prop/sprm');
  const children = Array.from({ length: 64 }, (_, i) => new TextRun({
    text: 'Mixed 中文 ' + i, font: i % 2 ? 'Georgia' : 'Hiragino Sans GB', size: i % 2 ? 21 : 37,
  }));
  const source = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children })] }] }));
  const streams = readCompoundFile(legacyWord(new Uint8Array(source)));
  const word = streams.find(part => part.path === 'WordDocument')!.bytes;
  const table = streams.find(part => part.path === '1Table')!.bytes;
  const { fcPlcfBteChpx: start, lcbPlcfBteChpx: length } = parseFib(word);
  const pages = parsePlc(table.subarray(start, start + length), 4, 'PlcfBteChpx');
  expect(pages.count).toBeGreaterThan(1);
  let count = 0;
  for (let i = 0; i < pages.count; i++) {
    const offset = readUint32LE(pages.element(i), 0) * FKP_PAGE_SIZE;
    const { rgfc, grpprl } = parseChpxFkp(word.subarray(offset, offset + FKP_PAGE_SIZE));
    for (let j = 0; j < rgfc.length - 1; j++) {
      const properties = grpprl(j);
      if (!properties) continue;
      const values = new Map(readGrpprl(properties).map(({ sprm, operand }) => [sprm.value, readUint16LE(operand, 0)]));
      const face = values.get(0x4a4f);
      expect(face).toBeDefined();
      expect([values.get(0x4a50), values.get(0x4a51), values.get(0x4a5e)]).toEqual([face, face, face]);
      expect(values.get(0x4a61)).toBe(count++ % 2 ? 21 : 37);
    }
  }
  expect(count).toBe(children.length);
});
