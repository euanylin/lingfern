import { SingleLineField } from './SingleLineField';
import { closeModal, isBackdropClick, showModal } from './modal';
import { labelText, messages } from '../locales';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { liveQuery } from 'dexie';
import type { Locale } from '../shared/content';
import type { BackupInspection } from '../data/backup';
import { db, profiles, settings, type Profile } from '../data/db';
import { deleteLocalProfile, ProfileDocumentsChanged } from '../data/deletion';
import { readWritingRevisions } from '../data/writing';
import { SettingsPicker } from './SettingsPicker';
import { duplicateLabels, profileName } from './duplicateLabels';
import { downloadBlob } from './downloadTextFile';

const labels = messages('profileBackup');
const subscribe = () => () => {};
type BackupFeedback = { profileId: string; key: 'bad' | 'failed' | 'done' | 'deleted' | 'prepared' };

export function ProfileBackup({ locale, activeProfile, selectedProfile, onProfileChange }: { locale: Locale; activeProfile: string; selectedProfile?: Profile; onProfileChange: () => Promise<void> }) {
  const t = labels[locale];
  // Render plain text for hydration because engines can split the same Chinese text differently.
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  const segmenter = inBrowser && (locale === 'zh-Hans' || locale === 'zh-Hant') ? new Intl.Segmenter(locale, { granularity: 'word' }) : undefined;
  const wrapWords = (text: string) => segmenter ? <span className="backup-copy">{Array.from(segmenter.segment(text), part => part.isWordLike ? <span className="backup-word" key={part.index}>{part.segment}</span> : part.segment)}</span> : text;
  const [items, setItems] = useState<Profile[]>();
  const options = useMemo(() => duplicateLabels((items ?? (selectedProfile ? [selectedProfile] : [])).map(profile => ({
    value: profile.id, label: profileName(profile.name, t.local, profile.nameIsCustom), createdAt: profile.createdAt,
  })), locale), [items, selectedProfile, t.local, locale]);
  const [inspection, setInspection] = useState<BackupInspection>();
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<BackupFeedback>();
  const message = feedback?.profileId === activeProfile ? feedback.key : undefined;
  const [confirming, setConfirming] = useState<Profile & { documents: ReadonlyMap<string, string> }>();
  const confirmDetail = confirming && options.find(option => option.value === confirming.id)?.detail;
  const confirmDocuments = confirming?.documents.size ?? 0;
  const [deleteError, setDeleteError] = useState<'' | 'deleteBusy' | 'documentsChanged' | 'failed'>('');
  const [exporting, setExporting] = useState<string>();
  const [exportName, setExportName] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [exportError, setExportError] = useState<'' | 'invalidName' | 'failed' | 'incompleteArtwork'>('');
  const fileInput = useRef<HTMLInputElement>(null);
  const exportNameField = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDialogElement>(null), cancel = useRef<HTMLButtonElement>(null), removeButton = useRef<HTMLButtonElement>(null);
  const exportDialog = useRef<HTMLDialogElement>(null), exportCancel = useRef<HTMLButtonElement>(null), downloadButton = useRef<HTMLButtonElement>(null);
  const revision = useRef(0);
  useEffect(() => {
    const observer = liveQuery(() => profiles.toArray()).subscribe({ next: setItems, error: () => setFeedback({ profileId: activeProfile, key: 'failed' }) });
    dialog.current?.close(); setConfirming(undefined); setDeleteError('');
    exportDialog.current?.close(); setExporting(undefined);
    setInspection(undefined); setFileName(''); setBusy(false);
    setFeedback(previous => previous?.profileId === activeProfile ? previous : undefined);
    return () => { observer.unsubscribe(); revision.current++; };
  }, [activeProfile]);
  useEffect(() => { if (confirming) { showModal(dialog.current); cancel.current?.focus(); } }, [confirming]);
  useEffect(() => { if (exporting) { exportCancel.current?.setAttribute('autofocus', ''); showModal(exportDialog.current); } }, [exporting]);
  async function finishProfileChange(profileId: string, key: 'done' | 'deleted') {
    await onProfileChange();
    if ((await settings.get('activeProfile'))?.value === profileId) setFeedback({ profileId, key });
  }
  function closeExport() { if (busy) return; closeModal(exportDialog.current, () => { setExporting(undefined); downloadButton.current?.focus(); }); }
  function startExport() {
    if (busy) return;
    downloadButton.current?.focus({ preventScroll: true });
    const now = new Date();
    const timestamp = `lingfern-${[now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-')}`;
    setExporting(timestamp); setExportName(''); setRecovery(false); setExportError(''); setFeedback(undefined);
  }
  function closeDelete() { if (busy) return; closeModal(dialog.current, () => { setConfirming(undefined); setDeleteError(''); removeButton.current?.focus(); }); }
  async function askDelete() {
    const target = items?.find(profile => profile.id === activeProfile);
    if (!target || busy) return;
    const current = revision.current;
    setBusy(true); setFeedback(undefined);
    try {
      const documents = await readWritingRevisions(target.id);
      if (current !== revision.current) return;
      setDeleteError(''); setConfirming({ ...target, documents });
    } catch { if (current === revision.current) setFeedback({ profileId: target.id, key: 'failed' }); }
    finally { if (current === revision.current) setBusy(false); }
  }
  async function remove() {
    if (!confirming || busy) return;
    const current = revision.current;
    setBusy(true); setDeleteError('');
    try {
      const nextProfile = await deleteLocalProfile(confirming.id, confirming.name, confirming.documents);
      if (current === revision.current) closeModal(dialog.current, () => setConfirming(undefined));
      await finishProfileChange(nextProfile, 'deleted');
    } catch (error) {
      if (current !== revision.current) return;
      if (error instanceof ProfileDocumentsChanged) {
        setConfirming({ ...confirming, documents: error.documents });
        setDeleteError('documentsChanged');
      } else setDeleteError(error instanceof Error && error.message === 'BUSY' ? 'deleteBusy' : 'failed');
    } finally {
      if (current === revision.current) setBusy(false);
      requestAnimationFrame(() => { if (document.activeElement === document.body) removeButton.current?.focus({ preventScroll: true }); });
    }
  }
  async function download() {
    if (!exporting || busy) return;
    const current = revision.current;
    const filename = (exportName.trim() || exporting).replace(/\.zip$/i, '');
    if (!filename || /[<>:"/\\|?*]/.test(filename) || /[. ]$/.test(filename) || Array.from(filename).some(character => character.charCodeAt(0) < 32)) {
      setExportError('invalidName');
      requestAnimationFrame(() => exportNameField.current?.focus());
      return;
    }
    setBusy(true); setFeedback(undefined);
    try {
      const { exportBackup } = await import('../data/backup');
      const bytes = await exportBackup(activeProfile, filename, { recovery });
      if (current !== revision.current) return;
      downloadBlob(`${filename}.zip`, new Blob([new Uint8Array(bytes)], { type: 'application/zip' }));
      setFeedback({ profileId: activeProfile, key: 'prepared' });
      closeModal(exportDialog.current, () => {
        setExporting(undefined);
        requestAnimationFrame(() => {
          if (current === revision.current && document.activeElement === document.body) downloadButton.current?.focus();
        });
      });
    } catch (error) {
      if (current === revision.current) setExportError(error instanceof Error && error.message === 'BACKUP_GROWTH_INCOMPLETE' ? 'incompleteArtwork' : 'failed');
    } finally { if (current === revision.current) setBusy(false); }
  }
  async function choose(file?: File) {
    if (!file || busy) return;
    const current = revision.current;
    setFileName(file.name);
    setInspection(undefined); setFeedback(undefined);
    if (file.size > 32 * 1024 * 1024) { setFeedback({ profileId: activeProfile, key: 'bad' }); return; }
    setBusy(true);
    try { const { inspectBackup } = await import('../data/backup'); const checked = await inspectBackup(new Uint8Array(await file.arrayBuffer())); if (current === revision.current) setInspection(checked); }
    catch { if (current === revision.current) setFeedback({ profileId: activeProfile, key: 'bad' }); }
    finally { if (current === revision.current) setBusy(false); }
  }
  function cancelImport() {
    setInspection(undefined);
    setFileName('');
    setFeedback(undefined);
    fileInput.current?.focus();
  }
  async function restore() {
    if (!inspection || busy) return;
    const current = revision.current;
    setBusy(true); setFeedback(undefined);
    try {
      const { importBackup } = await import('../data/backup');
      const id = await importBackup(inspection, undefined, activeProfile);
      if (current === revision.current) { setInspection(undefined); setFileName(''); }
      await finishProfileChange(id, 'done');
    } catch { if (current === revision.current) setFeedback({ profileId: activeProfile, key: 'failed' }); }
    finally { if (current === revision.current) setBusy(false); }
  }
  async function switchProfile(id: string) {
    if (id === activeProfile || busy) return;
    const current = revision.current;
    setBusy(true); setFeedback(undefined);
    try {
      await db.transaction('rw', profiles, settings, async () => {
        if (!await profiles.get(id) || (await settings.get('activeProfile'))?.value !== activeProfile) throw new Error('SYNC_SCOPE_CHANGED');
        await settings.put({ key: 'activeProfile', value: id });
      });
      await onProfileChange();
    } catch { if (current === revision.current) setFeedback({ profileId: activeProfile, key: 'failed' }); }
    finally { if (current === revision.current) setBusy(false); }
  }
  return <section className="profile-backup"><h2>{t.title}</h2>
    <p className="muted">{wrapWords(t.shortNote)}</p>
    <div className="backup-profile-row" data-awaiting-controls={!items || undefined}>
    <SettingsPicker label={t.profile} value={activeProfile} disabled={!items} pending={busy} options={options} onChange={value => void switchProfile(value)}/>
    </div>
    <div className="backup-actions offline-actions"><button ref={downloadButton} className="primary backup-download" type="button" disabled={busy} onClick={startExport}>{wrapWords(busy ? t.busy : t.export)}</button>
    <label className="backup-file-label"><input ref={fileInput} className="sr-only" type="file" accept=".zip,application/zip" aria-label={t.choose} disabled={busy} onChange={event => { void choose(event.target.files?.[0]); event.target.value = ''; }}/><span className="button backup-file-button">{wrapWords(t.choose)}</span></label>
    <button ref={removeButton} data-awaiting-controls={!items || undefined} className="button offline-remove" type="button" disabled={busy || !items?.some(profile => profile.id === activeProfile)} onClick={() => void askDelete()}>{wrapWords(t.delete)}</button></div>
    {fileName && <p className="backup-file-name"><bdi>{fileName}</bdi></p>}
    {exporting && createPortal(<dialog ref={exportDialog} className="offline-remove-dialog backup-export-dialog" aria-labelledby="backup-export-title"
      onCancel={event => { event.preventDefault(); closeExport(); }} onClick={event => { if (isBackdropClick(event)) closeExport(); }}>
      <form autoComplete="off" onSubmit={event => { event.preventDefault(); void download(); }}>
        <h2 id="backup-export-title">{t.exportTitle}</h2>
        <label className="backup-recovery"><input type="checkbox" aria-label={t.recovery} checked={recovery} disabled={busy}
          onChange={event => { setRecovery(event.target.checked); setExportError(''); }}/>{wrapWords(t.recovery)}</label>
        <label className="backup-export-label" htmlFor="backup-export-name">{t.fileName}</label>
        <div className="backup-export-field">
          <SingleLineField ref={exportNameField} id="backup-export-name" dir="auto" maxLength={80} disabled={busy} value={exportName}
            placeholder={exporting} data-default={!exportName.trim()} aria-describedby={exportError === 'invalidName' ? 'backup-export-extension backup-export-error' : 'backup-export-extension'}
            aria-invalid={exportError === 'invalidName'} onChange={event => { setExportName(event.target.value); setExportError(''); }}/>
          <span id="backup-export-extension" className="muted" dir="ltr">.zip</span>
        </div>
        {exportError && <p id="backup-export-error" className="error" role="alert">{t[exportError]}</p>}
        <div className="offline-remove-dialog-actions">
          <button className="button" ref={exportCancel} type="button" disabled={busy} onClick={closeExport}>{t.cancel}</button>
          <button className="primary" type="submit" disabled={busy}>{busy ? t.busy : t.save}</button>
        </div>
      </form>
    </dialog>, document.body)}
    {confirming && createPortal(<dialog role="alertdialog" ref={dialog} className="offline-remove-dialog profile-delete-dialog" aria-labelledby="profile-delete-title" aria-describedby={confirmDocuments ? "profile-delete-name profile-delete-detail profile-delete-documents" : "profile-delete-name profile-delete-detail"} onCancel={event => { event.preventDefault(); closeDelete(); }} onClick={event => { if (isBackdropClick(event)) closeDelete(); }}><h2 id="profile-delete-title">{t.deleteTitle}</h2><p id="profile-delete-name" className="backup-file-name"><bdi>{profileName(confirming.name, t.local, confirming.nameIsCustom)}</bdi>{confirmDetail && <bdi>{confirmDetail}</bdi>}</p><p id="profile-delete-detail" className="muted">{t.deleteDetail}</p>{confirmDocuments > 0 && <p id="profile-delete-documents" className="error">{t.deleteDocuments.replace('{count}', String(confirmDocuments))}</p>}{deleteError && <p className="error" role="alert">{t[deleteError]}</p>}<div className="offline-remove-dialog-actions"><button className="button" ref={cancel} type="button" disabled={busy} onClick={closeDelete}>{t.cancel}</button><button className="button offline-remove-confirm" type="button" disabled={busy} onClick={() => void remove()}>{wrapWords(t.delete)}</button></div></dialog>, document.body)}
    {inspection && <div className="backup-preview"><strong>{labelText(locale, t.preview)}<bdi>{profileName(inspection.summary.profileName, t.local, inspection.summary.nameIsCustom)}</bdi></strong><p>{t.sessions} {inspection.summary.sessions} · {t.attempts} {inspection.summary.attempts} · {t.exposures} {inspection.summary.exposures} · {t.memories} {inspection.summary.memories} · {t.feedback} {inspection.summary.feedbackNotes} · {t.documents} {inspection.summary.documents} · {t.versions} {inspection.summary.versions} · {t.size} <bdi dir="ltr">{(inspection.summary.bytes / 1024).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} KiB</bdi></p><p className="muted">{t.note}</p><div className="offline-actions"><button className="button" type="button" disabled={busy} onClick={cancelImport}>{t.cancel}</button><button className="primary" type="button" disabled={busy} onClick={() => void restore()}>{t.import}</button></div></div>}
    {message && <p role="status" className={message === 'bad' || message === 'failed' ? 'error' : 'muted'}>{t[message]}</p>}
  </section>;
}
