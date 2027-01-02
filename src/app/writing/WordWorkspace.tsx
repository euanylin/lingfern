import { Suspense, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { readWritingDocument, saveWriting } from '../../data/writing';
import { decodeBase64, encodeBase64 } from '../../shared/base64';
import type { Locale } from '../../shared/locale';
import { wordMime, writingFields, type WritingRevision } from '../../shared/writing';
import type { WritingCopy } from './copy';
import { PageRetry } from '../PageRetry';
import { downloadBlob, downloadTextFile } from '../downloadTextFile';
import { fileStem } from './files';
import type { ReportSelection } from './offsets';
import { openDocument } from './wordDocument';
import { loadWordEditor, prepareWordModules, wordRetryModules } from './wordModules';
import { lazyPreview } from './lazyPreview';

const TextPreview = lazyPreview<{ text: string }>(() => import('./WritingDiff'), ({ text }) => <pre dir="auto">{text}</pre>);

export type PageHandle = {
  selectAll(): void; clearSelection(): void; flush: () => Promise<boolean>; report: () => void;
  dropImages(files: File[], x: number, y: number): Promise<boolean>;
};

function sameBody(a: WritingRevision, b: WritingRevision) {
  return a.markdown === b.markdown && a.docx === b.docx;
}

type WordSource = {
  Editor: typeof import('./NativeWord').default; bytes: Uint8Array<ArrayBuffer>; parts: Record<string, Uint8Array>;
  locate?: typeof import('./offsets').wordSelectionRange;
  key: string; readOnly: boolean; recovered: boolean;
};

export default function WordWorkspace({ row, profileId, locale, t, settle, remember, openFiles, copyText, dirty, onState, discard, handle, report, onText }: {
  row: WritingRevision; profileId: string; locale: Locale; t: WritingCopy;
  settle: () => Promise<void>; remember: (rows: WritingRevision[]) => void; openFiles: () => void;
  copyText: () => Promise<void>;
  dirty: boolean; onState: (state: 'saving' | 'error' | 'saved') => void; discard: () => void;
  handle: RefObject<PageHandle | null>; report?: ReportSelection; onText: (text: string, revision: string, ready: boolean) => void;
}) {
  const revision = useRef<WritingRevision>(null);
  const [failed, setFailed] = useState<{ canCopy?: boolean; unavailable?: boolean; downloadError?: boolean }>();
  const [copying, setCopying] = useState(false);
  function unsupported(issue: { canCopy?: boolean; unavailable?: boolean } = {}) {
    setFailed(issue);
    setSource(undefined);
    revision.current = null;
    onText(row.markdown, row.revision, false);
    report?.();
  }
  const lastCheckpoint = useRef(0);
  const [source, setSource] = useState<WordSource>();
  // During a reload the outgoing editor may still report its old body.
  const opened = source?.key;
  const reportBody = useCallback((text: string) => {
    if (opened) onText(text, opened, !source?.readOnly);
  }, [onText, opened, source?.readOnly]);

  useEffect(() => {
    // Save echoes must preserve selection and undo.
    if (dirty || (revision.current && sameBody(revision.current, row))) return;
    let active = true;
    async function open() {
      revision.current = null;
      setFailed(undefined);
      setSource(undefined);
      const [document, editor] = await Promise.allSettled([
        prepareWordModules().then(() => openDocument(row)), loadWordEditor(),
      ]);
      if (!active) return;
      if (editor.status === 'rejected') return unsupported({ unavailable: true });
      if (document.status === 'rejected') return unsupported();
      const { bytes, files: parts, recovered, locate } = document.value;
      const { Editor, inspectWordBody } = editor.value;
      const { readOnly } = inspectWordBody(parts);
      revision.current = row;
      setSource({ Editor, bytes, parts, readOnly, recovered, locate, key: row.revision });
    }
    void open().catch(() => {
      if (active) unsupported();
    });
    return () => { active = false; };
  }, [row.markdown, row.docx, dirty]);

  async function commit(bytes: Uint8Array<ArrayBuffer>) {
    const { projectWord, wordSelectionRange } = await import('./formats');
    const markdown = await projectWord(bytes);
    await settle();
    const current = await readWritingDocument(profileId, row.id);
    if (!current || current.deleted || !revision.current || !sameBody(current, revision.current)) throw new Error('WRITING_CONFLICT');
    const now = Date.now();
    const checkpoint = now - lastCheckpoint.current >= 30_000;
    const saved = await saveWriting(profileId, current.id, current.revision, {
      ...writingFields(current), markdown, docx: encodeBase64(bytes), originalDocx: current.originalDocx ?? current.docx,
    }, checkpoint);
    if (checkpoint) lastCheckpoint.current = now;
    revision.current = saved;
    // Blank pages need the Markdown parser only after their first edit.
    if (!source?.locate) setSource(current => current && { ...current, locate: wordSelectionRange });
    remember([saved]);
  }

  const textCopy = (failed?.canCopy || source?.recovered) && row.markdown.trim() && <button className="button" type="button" disabled={copying}
    onClick={() => { setCopying(true); void copyText().finally(() => setCopying(false)); }}>{t.wordTextCopy}</button>;

  if (failed) return <div className="writing-paged writing-source-preview">
    <p role="alert">{failed.unavailable ? t.editorUnavailable : t.readOnlyPreview}{failed.downloadError && ' ' + t.error}</p>
    <div className="writing-actions">
      <button className="button" type="button" onClick={discard}>{t.retry}</button>
      {failed.unavailable && <PageRetry className="button" modules={wordRetryModules()}>{t.reloadPage}</PageRetry>}
      {textCopy}
      {row.docx && <button className="button" type="button" onClick={() => {
        try {
          downloadBlob(fileStem(row.title) + '.docx', new Blob([decodeBase64(row.docx!)], { type: wordMime }));
          if (failed.downloadError) setFailed({ ...failed, downloadError: false });
        } catch { setFailed({ ...failed, downloadError: true }); }
      }}>{t.export} DOCX</button>}
      <button className="button" type="button"
        onClick={() => downloadTextFile(fileStem(row.title) + '.md', row.markdown, 'text/markdown')}>{t.export} Markdown</button>
    </div>
    {row.docx ? <Suspense fallback={<pre dir="auto">{row.markdown}</pre>}>
      <TextPreview text={row.markdown}/>
    </Suspense> : <pre dir="auto">{row.markdown}</pre>}
  </div>;

  return <div className={source ? 'writing-paged' : 'writing-paged writing-paper-loading'} role="region" aria-label={t.document} aria-busy={!source}>
    {source?.recovered && !source.readOnly && textCopy && <div className="writing-file-status writing-actions">
      <span role="status">{t.wordRecovered}</span>{textCopy}
    </div>}
    {source && <source.Editor key={source.key} bytes={source.bytes} parts={source.parts} readOnly={source.readOnly} locale={locale} locate={source.locate}
      t={t} title={row.title} markdown={row.markdown} unsupported={() => unsupported({ canCopy: !!row.docx && !source.readOnly })} report={report} onText={reportBody}
      commit={commit} openFiles={openFiles} handle={handle} onState={onState} discard={discard}/>}
  </div>;
}
