import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from '../src/app/downloadTextFile';
import { exportDocuments, importDocument, importZip } from '../src/app/writing/formats';
import { writingContent, type WritingRevision } from '../src/shared/writing';

vi.mock('../src/app/downloadTextFile', () => ({ downloadBlob: vi.fn(), downloadTextFile: vi.fn() }));
afterEach(() => { vi.clearAllMocks(); });

describe('Writing document files', () => {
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
