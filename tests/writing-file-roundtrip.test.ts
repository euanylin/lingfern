import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, downloadTextFile } from '../src/app/downloadTextFile';
import { fileStem } from '../src/app/writing/files';
import { exportDocument, exportDocuments, importDocument, importWritingFiles, importZip } from '../src/app/writing/formats';
import { writingBranchCopy } from '../src/data/writingBranches';
import { writingContent, type WritingRevision } from '../src/shared/writing';

vi.mock('../src/app/downloadTextFile', () => ({ downloadBlob: vi.fn(), downloadTextFile: vi.fn() }));
afterEach(() => { vi.clearAllMocks(); });

describe('Writing document files', () => {
  it('keeps graphemes intact when importing long filenames and naming recovered sync copies', async () => {
    const prefix = 'a'.repeat(159);
    for (const cluster of ['👩🏽‍💻', 'e\u0301']) {
      const file = new File(['Text'], prefix + cluster + '.md');
      const [doc] = await importWritingFiles(file, '', 'Untitled');
      expect(doc.title).toBe(prefix);
    }
    const revision = crypto.randomUUID();
    const label = ' [sync version ' + revision.slice(0, 8) + ']';
    const stem = prefix.slice(0, 159 - label.length);
    const copy = writingBranchCopy({ title: stem + '🌿', revision, id: crypto.randomUUID(), folder: '',
      updatedAt: new Date().toISOString(), deleted: false, parents: [], markdown: 'Text' });
    expect(copy.title).toBe(stem + label);
  });

  it('keeps short names and distinguishes long titles past the old cutoff in every text format', async () => {
    expect(fileStem('Lesson 1')).toBe('Lesson 1');
    expect(fileStem('Draft: A/B')).toBe('Draft_ A_B');
    expect(fileStem('...')).toBe('document');
    const prefix = 'The first chapter ' + 'x'.repeat(110);
    const title = prefix + ' A';
    const stem = fileStem(title);
    expect(stem).toMatch(/^The first chapter-[a-z0-9]{6}$/);
    expect(fileStem(prefix + ' B')).not.toBe(stem);
    const row = { title, folder: '', markdown: 'Full body', deleted: false,
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    for (const format of ['md', 'txt', 'json'] as const) {
      await exportDocument(row, format);
      const [filename, text] = vi.mocked(downloadTextFile).mock.calls.at(-1)!;
      expect(filename).toBe(stem + '.' + format);
      if (format === 'json') expect(JSON.parse(text)).toMatchObject({ title, markdown: 'Full body' });
      else expect(text).toContain('Full body');
    }
  });

  it('measures UTF-8 bytes and keeps combining marks and emoji together', () => {
    expect(fileStem('文'.repeat(10) + '12')).toBe('文'.repeat(10) + '12');
    expect(fileStem('文'.repeat(11))).toMatch(/^文{8}-[a-z0-9]{6}$/u);
    expect(fileStem('文'.repeat(7) + '👩🏽‍💻期末报告')).toMatch(/^文{7}-[a-z0-9]{6}$/u);
    expect(fileStem('e\u0301'.repeat(30))).toBe(fileStem('é'.repeat(30)));
  });

  it('preserves longer titles inside a ZIP and cuts only at grapheme boundaries', async () => {
    const title = '课堂记录'.repeat(14);
    const rows = [title, 'x'.repeat(119) + 'e\u0301', '文'.repeat(83) + '👩🏽‍💻'].map((title, index) => ({
      title, folder: '', markdown: String(index), deleted: false, id: crypto.randomUUID(),
      revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(Object.fromEntries(restored.map(row => [row.markdown, row.title]))).toEqual({
      0: title, 1: 'x'.repeat(119), 2: '文'.repeat(83),
    });
  });

  it.each([
    [String.raw`{\rtf1\ansi\uc1 before \u8212\emdash after}`, 'before —after'],
    [String.raw`{\rtf1\uc1 {\u8212}after}`, '—after'],
    [String.raw`{\rtf1\uc1 \u8212{after}}`, '—after'],
    [String.raw`{\rtf1\uc1 \u8212\unknown after}`, '—after'],
    [String.raw`{\rtf1\uc1 caf\u233?}`, 'café'],
    [String.raw`{\rtf1\ansi\uc1 caf\u233\'e9}`, 'café'],
    [String.raw`{\rtf1\uc1 A\u160\~B}`, 'A\u00a0B'],
  ])('imports Unicode RTF fallback without consuming following text (%s)', async (rtf, text) => {
    await expect(importDocument(new File([rtf], 'example.rtf'))).resolves.toBe(text);
  });

  it.each([false, true])('exports and reimports documents whose titles collide with folder paths (reversed: %s)', async reversed => {
    const rows: WritingRevision[] = [
      ['Notes', '', 'Root notes'],
      ['Child', 'notes.md/nested', 'Nested notes'],
      ['Other', 'Notes-2.md', 'Reserve the first numbered alternative'],
      ['NOTES', '', 'Second root notes'],
    ].map(([title, folder, markdown]) => ({
      title, folder, markdown, deleted: false, id: crypto.randomUUID(), revision: crypto.randomUUID(),
      updatedAt: '2026-12-11T00:00:00.000Z',
    }));
    exportDocuments(reversed ? rows.reverse() : rows);
    expect(downloadBlob).toHaveBeenCalledOnce();
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const file = new File([blob], filename);
    const restored = await importZip(file, '');
    expect(restored).toHaveLength(4);
    expect(restored).toEqual(expect.arrayContaining([
      { title: 'Child', folder: 'notes.md/nested', markdown: 'Nested notes' },
      { title: 'Other', folder: 'Notes-2.md', markdown: 'Reserve the first numbered alternative' },
    ]));
    expect(restored.filter(row => !row.folder).map(row => row.title.toLowerCase()).sort())
      .toEqual(['notes-3', 'notes-4']);
    expect(restored.filter(row => !row.folder).map(row => row.markdown).sort()).toEqual(['Root notes', 'Second root notes']);
  });

  it('avoids Unicode-equivalent file and directory names without renaming the folder', async () => {
    const folder = 'Cafe\u0301.md';
    const rows = [
      ['Café', '', 'Root'],
      ['Child', folder, 'Nested'],
    ].map(([title, folder, markdown]) => ({ id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), title, folder, markdown, deleted: false }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(restored).toEqual(expect.arrayContaining([
      { title: 'Café-2', folder: '', markdown: 'Root' },
      { title: 'Child', folder, markdown: 'Nested' },
    ]));
  });

  it('keeps multibyte paths under 255 bytes including collision suffixes', async () => {
    const longFolder = '文'.repeat(85);
    const longTitle = '文'.repeat(83) + '😀 end';
    const rows = [
      [longTitle, longFolder + 'A', 'First'],
      [longTitle, longFolder + 'B', 'Second'],
      [longTitle, longFolder + 'A', 'Third'],
      ['x'.repeat(119) + '😀', '', 'Cut pair'],
    ].map(([title, folder, markdown]) => ({ id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), title, folder, markdown, deleted: false }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(Object.fromEntries(restored.map(row => [row.markdown, [row.folder, row.title]]))).toEqual({
      First: [longFolder, '文'.repeat(83)],
      Second: ['文'.repeat(84) + '-2', '文'.repeat(83)],
      Third: [longFolder, '文'.repeat(83) + '-2'],
      'Cut pair': ['', 'x'.repeat(119)],
    });
    for (const { title, folder } of restored) {
      for (const component of [...folder.split('/'), title + '.md']) {
        expect(new TextEncoder().encode(component).length).toBeLessThanOrEqual(255);
      }
    }
  });
});

it.each([false, true])('keeps full-length colliding directory paths reimportable (reversed: %s)', async reversed => {
  const parent = 'a'.repeat(100);
  const folders = [parent + '/' + 'b'.repeat(99), parent + '/' + 'B'.repeat(99)];
  const rows = folders.map((folder, index): WritingRevision => ({
    title: 'Document ' + index, folder, markdown: 'Text ' + index, deleted: false,
    id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: '2026-12-11T00:00:00.000Z',
  }));
  exportDocuments(reversed ? rows.reverse() : rows);
  const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
  const restored = (await importZip(new File([blob], filename), '')).map(row => writingContent.parse({ ...row, deleted: false }));
  expect(restored.map(row => row.folder.length)).toEqual([200, 200]);
  expect(new Set(restored.map(row => row.folder.toLowerCase())).size).toBe(2);
  expect(restored.map(row => row.markdown).sort()).toEqual(['Text 0', 'Text 1']);
});
