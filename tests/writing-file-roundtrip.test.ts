import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from '../src/app/downloadTextFile';
import { exportDocuments, importDocument, importZip } from '../src/app/writing/formats';
import type { WritingRevision } from '../src/shared/writing';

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
    [String.raw`{\rtf1\uc1 \u160\~word}`, '\u00a0word'.trim()],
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
});
