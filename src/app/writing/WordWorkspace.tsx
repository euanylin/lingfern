import { useEffect, useRef, useState, type RefObject } from 'react';
import { readWritingDocument, saveWriting } from '../../data/writing';
import type { Locale } from '../../shared/locale';
import { writingFields, type WritingRevision } from '../../shared/writing';
import type { WritingCopy } from './copy';
import { downloadTextFile } from '../downloadTextFile';
import { fileStem } from './files';
import type { wordLocale } from './wordLocale';
import type { ReportSelection } from './offsets';

export type PageHandle = { selectAll(): void; flush: () => Promise<boolean>; report: () => void };

function sameBody(a: WritingRevision, b: WritingRevision) {
  return a.markdown === b.markdown && a.docx === b.docx;
}

async function openDocument(row: WritingRevision) {
  if (row.docx) {
    // Reuse the package already unpacked and checked against the saved Markdown.
    const { currentWord } = await import('./formats');
    return currentWord(row.docx, row.markdown);
  }
  const [{ exportOffice }, { officePackage }, formats] = await Promise.all([
    import('./officeExport'), import('./officeImport'), row.markdown ? import('./formats') : undefined,
  ]);
  const body = document.createElement('div');
  body.innerHTML = formats ? formats.renderMarkdown(row.markdown) : '<p></p>';
  const blob = await exportOffice(body, 'docx', row.title);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const files = officePackage(bytes);
  if (formats) {
    const { wordProjectionHtml } = await import('./wordRoundTrip');
    const projection = await formats.wordMarkdown(files);
    const html = (text: string) => wordProjectionHtml(formats.renderMarkdown(text)).innerHTML.replaceAll('<br>', '\n');
    if (row.markdown.includes('<!--') || html(projection) !== html(row.markdown)) throw new Error('WRITING_FORMAT');
  }
  return { bytes, files };
}

export default function WordWorkspace({ row, profileId, locale, t, settle, remember, openFiles, dirty, onState, discard, handle, report, onText }: {
  row: WritingRevision; profileId: string; locale: Locale; t: WritingCopy;
  settle: () => Promise<void>; remember: (rows: WritingRevision[]) => void; openFiles: () => void;
  dirty: boolean; onState: (state: 'saving' | 'error' | 'saved') => void; discard: () => void;
  handle: RefObject<PageHandle | null>; report?: ReportSelection; onText: (text: string) => void;
}) {
  const revision = useRef<WritingRevision>(null);
  const [failed, setFailed] = useState(false);
  function unsupported() {
    setFailed(true);
    setSource(undefined);
    revision.current = null;
    onText(row.markdown);
    report?.();
  }
  const lastCheckpoint = useRef(0);
  const [source, setSource] = useState<{ Editor: typeof import('./NativeWord').default; bytes: Uint8Array<ArrayBuffer>; parts: Record<string, Uint8Array>; catalogue: ReturnType<typeof wordLocale>; key: string }>();

  useEffect(() => {
    // Save echoes must preserve selection and undo.
    if (dirty || (revision.current && sameBody(revision.current, row))) return;
    let active = true;
    async function open() {
      setFailed(false);
      setSource(undefined);
      const [{ bytes, files: parts }, { default: Editor, wordLocale }, { editableWordBody }] = await Promise.all([
        openDocument(row), import('./NativeWord'), import('./wordRoundTrip'),
      ]);
      if (!active) return;
      editableWordBody(parts);
      revision.current = row;
      setSource({ Editor, bytes, parts, catalogue: wordLocale(locale, t), key: row.revision });
    }
    void open().catch(() => {
      if (active) unsupported();
    });
    return () => { active = false; };
  }, [row.markdown, row.docx, dirty, locale]);

  async function commit(bytes: Uint8Array<ArrayBuffer>) {
    const [{ encodeWordSource }, { projectWord }] = await Promise.all([import('./wordRoundTrip'), import('./formats')]);
    const markdown = await projectWord(bytes);
    await settle();
    const current = await readWritingDocument(profileId, row.id);
    if (!current || current.deleted || !revision.current || !sameBody(current, revision.current)) throw new Error('WRITING_CONFLICT');
    const now = Date.now();
    const checkpoint = now - lastCheckpoint.current >= 30_000;
    const saved = await saveWriting(profileId, current.id, current.revision, {
      ...writingFields(current), markdown, docx: encodeWordSource(bytes), originalDocx: current.originalDocx ?? current.docx,
    }, checkpoint);
    if (checkpoint) lastCheckpoint.current = now;
    revision.current = saved;
    remember([saved]);
  }

  if (failed) return <div className="writing-paged writing-source-preview">
    <p role="alert">{t.readOnlyPreview}</p>
    <div className="writing-actions">
      <button className="button" type="button" onClick={discard}>{t.retry}</button>
      <button className="button" type="button"
        onClick={() => downloadTextFile(fileStem(row.title) + '.md', row.markdown, 'text/markdown')}>{t.export} Markdown</button>
    </div>
    <pre dir="auto">{row.markdown}</pre>
  </div>;

  return <div className={source ? 'writing-paged' : 'writing-paged writing-paper-loading'} role="region" aria-label={t.document} aria-busy={!source}>
    {source && <source.Editor key={source.key} bytes={source.bytes} parts={source.parts} catalogue={source.catalogue} locale={locale}
      t={t} title={row.title} markdown={row.markdown} unsupported={unsupported} report={report} onText={onText}
      commit={commit} openFiles={openFiles} handle={handle} onState={onState} discard={discard}/>}
  </div>;
}
