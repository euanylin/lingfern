import type { FirstFormat } from './WordFormatting';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { readWritingDocument, saveWriting } from '../../data/writing';
import type { Locale } from '../../shared/locale';
import type { WritingRevision } from '../../shared/writing';
import type { WritingCopy } from './copy';
import { exportWord, projectWord, renderMarkdown } from './formats';
import { wordLocale } from './wordLocale';
import { contentOf } from './useWriting';
import type { Range } from './offsets';
import './word-workspace.css';

export type PageHandle = { selectAll(): void; flush: () => Promise<boolean>; report: () => void };
export type ReportPassage = (selection?: Range | null, paragraph?: Range) => void;

function sameBody(a: WritingRevision, b: WritingRevision) {
  return a.markdown === b.markdown && a.docx === b.docx;
}

export default function WordWorkspace({ row, profileId, locale, t, settle, remember, openFiles, dirty, onState, discard, handle, report, onText, firstFormat, unsupported }: {
  row: WritingRevision; profileId: string; locale: Locale; t: WritingCopy;
  settle: () => Promise<void>; remember: (rows: WritingRevision[]) => void; openFiles: () => void;
  dirty: boolean; onState: (state: 'saving' | 'error' | 'saved') => void; discard: () => void;
  handle: RefObject<PageHandle | null>; report?: ReportPassage; onText: (text: string) => void; firstFormat?: FirstFormat; unsupported: () => void;
}) {
  const revision = useRef<WritingRevision>(null);
  const lastCheckpoint = useRef(0);
  const [source, setSource] = useState<{ Editor: typeof import('./NativeWord').default; bytes: Uint8Array<ArrayBuffer>; parts: Record<string, Uint8Array>; catalogue: Awaited<ReturnType<typeof wordLocale>>; key: string }>();

  useEffect(() => {
    // Save echoes must preserve selection and undo.
    if (dirty || (revision.current && sameBody(revision.current, row))) return;
    let active = true;
    async function open() {
      setSource(undefined);
      const [blob, catalogue, { default: Editor }, { editableWordBody, wordProjectionHtml }, { officePackage }] = await Promise.all([
        exportWord(row), wordLocale(locale, t), import('./NativeWord'), import('./wordRoundTrip'), import('./officeImport'),
      ]);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const parts = officePackage(bytes);
      editableWordBody(parts);
      if (!row.docx && row.markdown) {
        const projection = await projectWord(bytes);
        const html = (text: string) => wordProjectionHtml(renderMarkdown(text)).innerHTML;
        if (row.markdown.includes('<!--') || html(projection) !== html(row.markdown)) throw new Error('WRITING_FORMAT');
      }
      if (!active) return;
      revision.current = row;
      setSource({ Editor, bytes, parts, catalogue, key: row.revision });
    }
    void open().catch(() => {
      if (active) unsupported();
    });
    return () => { active = false; };
  }, [row.markdown, row.docx, dirty, locale]);

  async function commit(bytes: Uint8Array<ArrayBuffer>) {
    const { encodeWordSource } = await import('./wordRoundTrip');
    const markdown = await projectWord(bytes);
    await settle();
    const current = await readWritingDocument(profileId, row.id);
    if (!current || current.deleted || !revision.current || !sameBody(current, revision.current)) throw new Error('WRITING_CONFLICT');
    const now = Date.now();
    const checkpoint = now - lastCheckpoint.current >= 30_000;
    const saved = await saveWriting(profileId, current.id, current.revision, {
      ...contentOf(current), markdown, docx: encodeWordSource(bytes), originalDocx: current.originalDocx ?? current.docx,
    }, checkpoint);
    if (checkpoint) lastCheckpoint.current = now;
    revision.current = saved;
    remember([saved]);
  }

  return <div className="writing-paged" role="region" aria-label={t.document} aria-busy={!source}>
    {source && <source.Editor key={source.key} bytes={source.bytes} parts={source.parts} catalogue={source.catalogue} locale={locale}
      t={t} title={row.title} markdown={row.markdown} firstFormat={firstFormat} unsupported={unsupported} report={report} onText={onText}
      commit={commit} openFiles={openFiles} handle={handle} onState={onState} discard={discard}/>}
  </div>;
}
