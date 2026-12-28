import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { closeModal, isBackdropClick, showModal } from './modal';

type Props = { locale: Locale; title: string; linked?: boolean; onDelete: () => Promise<void>; onChange?: () => Promise<void> };

export function DeleteHistory(props: Props) {
  const t = messages('historyDeletion')[props.locale];
  const [trigger, setTrigger] = useState<HTMLButtonElement>();
  return <><button type="button" className="history-delete" aria-label={`${t.remove}: ${props.title}`} onClick={event => setTrigger(event.currentTarget)}>{t.remove}</button>
    {trigger && <Confirmation {...props} dismiss={removed => {
      setTrigger(undefined);
      if (removed) document.getElementById('main')?.focus(); else trigger.focus();
    }}/>}
  </>;
}

function Confirmation({ locale, title, linked, onDelete, onChange, dismiss }: Props & { dismiss: (removed: boolean) => void }) {
  const t = messages('historyDeletion')[locale];
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null), cancel = useRef<HTMLButtonElement>(null), pending = useRef(false);
  const headingId = useId();
  useEffect(() => { showModal(dialog.current); cancel.current?.focus(); }, []);
  function close() {
    if (pending.current) return;
    closeModal(dialog.current, () => dismiss(false));
  }
  async function remove() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    let deleted = false;
    try {
      await onDelete(); deleted = true;
      await onChange?.();
      closeModal(dialog.current, () => dismiss(true));
    } catch { setError(deleted ? t.refresh : t.failed); }
    finally { pending.current = false; setBusy(false); }
  }
  return createPortal(<dialog ref={dialog} className="practice-restart-dialog" aria-labelledby={headingId} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (isBackdropClick(event)) close(); }}>
      <h2 id={headingId}>{t.confirm}</h2><p lang="en" dir="ltr">{title}</p>{linked && <p>{t.linked}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="practice-restart-actions"><button className="button" type="button" ref={cancel} disabled={busy} onClick={close}>{t.cancel}</button><button type="button" className="button offline-remove-confirm" disabled={busy} onClick={() => void remove()}>{t.confirm}</button></div>
  </dialog>, document.body);
}
