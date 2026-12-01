import { messages } from '../locales';
import { useRef, useState } from 'react';
import { deleteLearningRecord } from '../data/deletion';
import type { Locale } from '../shared/content';

export const deletionCopy = messages('deleteRecord_deletionCopy');

export function DeleteRecord({ locale, profileId, recordId, onChange }: { locale: Locale; profileId: string; recordId: string; onChange: () => Promise<void> }) {
  const t = deletionCopy[locale];
  const trigger = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [deleted, setDeleted] = useState(false), [removeExposure, setRemoveExposure] = useState(false);
  function cancel() {
    setConfirm(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  async function remove() {
    setBusy(true); setFailed(false);
    try { await deleteLearningRecord(profileId, recordId, removeExposure); setDeleted(true); setConfirm(false); await onChange(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div className="record-delete">{confirm ? <><p className="muted">{t.detail}</p><label className={`option${removeExposure ? ' selected' : ''}`}><input type="checkbox" disabled={busy} checked={removeExposure} onChange={event => setRemoveExposure(event.target.checked)}/><span>{t.exposure}</span></label><div className="practice-restart-actions"><button className="offline-remove-confirm" type="button" disabled={busy} onClick={() => void remove()}>{t.confirm}</button><button type="button" disabled={busy} autoFocus onClick={cancel}>{t.cancel}</button></div></> : !deleted && <button ref={trigger} type="button" onClick={() => { setRemoveExposure(false); setFailed(false); setConfirm(true); }}>{t.remove}</button>}{failed && <p role="status">{deleted ? t.refresh : t.failed}</p>}</div>;
}
