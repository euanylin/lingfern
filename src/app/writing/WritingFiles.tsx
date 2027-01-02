import { SettingsPicker } from '../SettingsPicker';
import { useEffect, useRef, useState } from 'react';
import { useMessageKey } from '../useMessageKey';
import { exportWriting, restoreWriting } from '../../data/writing';
import type { WritingRevision } from '../../shared/writing';
import { downloadTextFile } from '../downloadTextFile';
import type { WritingCopy } from './copy';
import type { Format } from './formats';
import { readWritingText, fileStem, importAccept, importBatch, type ChooseZipFolder } from './files';
import { WritingIcon } from './WritingIcon';
import { loadWritingFormats } from './wordReader';

export function WritingFiles({ canImport, chooseZipFolder, archive, close, busy, setBusy, profileId, t, backupReady, folder, document, documents, currentContent, onNew, onChoose, onImported, onBackup, onReadDocument }: {
  chooseZipFolder: ChooseZipFolder;
  archive: boolean; profileId: string; t: WritingCopy; backupReady: string; folder: string; document?: WritingRevision; documents: WritingRevision[];
  canImport: boolean; close: () => void; busy: boolean; setBusy: (busy: boolean) => void;
  currentContent: (row: WritingRevision) => WritingRevision;
  onNew: () => Promise<unknown>; onChoose: (id: string) => Promise<void>; onImported: (rows: WritingRevision[]) => void; onBackup: () => Promise<void>;
  onReadDocument: (row: WritingRevision) => Promise<WritingRevision>;
}) {
  const root = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const saveAs = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const [view, setView] = useState<'file' | 'save'>('file');
  const [format, setFormat] = useState<Format | 'pdf' | 'doc'>('md');
  const formatOptions: { value: Format | 'pdf' | 'doc'; label: string }[] = [
    { value: 'md', label: t.formatMd }, { value: 'txt', label: t.formatTxt }, { value: 'html', label: t.formatHtml },
    { value: 'json', label: t.formatJson }, { value: 'rtf', label: t.formatRtf }, { value: 'docx', label: t.formatDocx },
    { value: 'doc', label: 'Word 97–2003 (.doc)' },
    { value: 'odt', label: t.formatOdt }, { value: 'pdf', label: t.formatPdf },
  ];
  const [error, setError] = useMessageKey(t);
  const [done, setDone] = useMessageKey({ exportOverLimit: t.exportOverLimit, restored: t.restored, backupReady });

  useEffect(() => {
    if (view === 'save') back.current?.focus({ preventScroll: true });
    else if (returning.current) {
      returning.current = false;
      saveAs.current?.focus({ preventScroll: true });
    } else if (!window.document.documentElement.hasAttribute('data-pointer-input')) {
      root.current?.querySelector<HTMLElement>('button:enabled, input:enabled')?.focus({ preventScroll: true });
    }
  }, [view]);

  const switchView = (next: typeof view) => { setError(''); setDone(''); setView(next); };
  async function run(action: () => Promise<unknown> | void, dismiss = false) {
    if (busy) return;
    setBusy(true); setError(''); setDone('');
    try {
      if (await action() === 'overImportLimit') setDone('exportOverLimit');
      else if (dismiss) close();
    }
    catch (failure) { setError(failure instanceof Error && failure.name === 'WordEditUnsupported' ? 'wordEditUnsupported' : 'error'); }
    finally { setBusy(false); }
  }

  const title = archive ? t.fileEdit : view === 'save' ? t.fileSaveAs : t.file;
  const name = document && fileStem(document.title);
  const suffix = format === 'pdf' ? '' : '.' + format;
  return <section ref={root} id={archive ? 'writing-archive-menu' : 'writing-file-menu'}
    className={archive ? 'writing-dropdown writing-archive-menu' : 'writing-dropdown writing-file-menu'} aria-label={title} aria-busy={busy}>
    {view === 'save' && <div className="writing-save-heading">
      <button type="button" ref={back} className="button writing-icon-button writing-file-back" aria-label={t.back}
        disabled={busy} onClick={() => { returning.current = true; switchView('file'); }}><WritingIcon name="back"/></button>
      <div>{title}{name && <small dir="ltr" title={name + suffix}><bdi>{name}</bdi>{suffix}</small>}</div>
    </div>}
    <div className={'writing-file-body' + (view === 'save' ? ' writing-file-format' : '')}>
      {!archive && view === 'file' && <>
        <button className="writing-file-row" type="button" disabled={!canImport || busy} onClick={() => void run(onNew, true)}><WritingIcon name="plus"/>{t.newDocument}</button>
        <label className="writing-file-row writing-file"><WritingIcon name="folder"/>{t.fileOpen}<input type="file" aria-label={t.fileOpen} disabled={!canImport || busy} multiple accept={importAccept} onChange={event => {
          const files = [...(event.currentTarget.files ?? [])]; event.currentTarget.value = '';
          if (!files.length) return;
          void run(async () => {
            const { imported } = await importBatch(profileId, files, folder, t.untitled, false, chooseZipFolder);
            if (!imported.length) return;
            onImported(imported);
            await onChoose(imported.at(-1)!.id);
          }, true);
        }}/></label>
        <button ref={saveAs} className="writing-file-row" type="button" disabled={!document || busy} onClick={() => { setFormat(document?.docx ? 'docx' : 'md'); switchView('save'); }}><WritingIcon name="download"/><span>{t.fileSaveAs}{document && <small aria-hidden="true" dir="auto">{document.title}</small>}</span><WritingIcon name="chevron"/></button>
      </>}
      {view === 'save' && document && <>
        <SettingsPicker variant="field" floating label={t.fileSaveAs} value={format} options={formatOptions}
          disabled={busy} onChange={value => { setDone(''); setError(''); setFormat(value as typeof format); }}/>
        {format === 'doc' && <p className="writing-file-status">{t.wordLegacyNote}</p>}
        <button className="primary" type="button" disabled={busy} onClick={() => void run(async () => {
          const latest = await onReadDocument(document);
          const { printDocument, exportLegacyWord, exportDocument } = await loadWritingFormats();
          return format === 'pdf' ? printDocument(latest) : format === 'doc' ? exportLegacyWord(latest) : exportDocument(latest, format);
        }, true)}>{format === 'pdf' ? t.print : t.save}</button>
      </>}
      {archive && <>
        <button className="writing-file-row" type="button" disabled={busy || !documents.some(item => !item.deleted)} onClick={() => void run(async () => (await loadWritingFormats()).exportDocuments(documents.filter(item => !item.deleted).map(currentContent)))}><WritingIcon name="archive"/>{t.batch}</button>
        <button className="writing-file-row" type="button" disabled={busy} onClick={() => void run(async () => {
          await onBackup();
          const backup = JSON.stringify(await exportWriting(profileId));
          if (new Blob([backup]).size > 64_000_000) throw new Error('WRITING_SIZE');
          downloadTextFile('lingfern-writing.json', backup, 'application/json');
          setDone('backupReady');
        })}><WritingIcon name="download"/>{t.backup}</button>
        <label className="writing-file-row writing-file"><WritingIcon name="restore"/>{t.restoreBackup}<input type="file" disabled={!canImport || busy} accept=".json" onChange={event => {
          const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
          if (file) void run(async () => {
            if (file.size > 64_000_000) throw new Error('WRITING_SIZE');
            onImported(await restoreWriting(profileId, JSON.parse(await readWritingText(file))));
            setDone('restored');
          });
        }}/></label>
      </>}
      {done && <p role="status" className="writing-file-status">{done}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  </section>;
}
