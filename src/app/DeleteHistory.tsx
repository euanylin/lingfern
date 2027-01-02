import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { closeModal, isBackdropClick, showModal } from './modal';
import { useMessageKey } from './useMessageKey';

type Props = { locale: Locale; title: string; titleLang?: string; linked?: boolean | string; onDelete: () => Promise<void>; onChange?: () => Promise<void> };

export function DeleteHistory(props: Props | (Omit<Props, 'onDelete'> & { prepareDelete: () => Props['onDelete'] })) {
  const t = messages('historyDeletion')[props.locale];
  const [confirmation, setConfirmation] = useState<{ trigger: HTMLButtonElement; onDelete: Props['onDelete'] }>();
  return <><button type="button" className="history-delete" aria-label={`${t.remove}: ${props.title}`} onClick={event => setConfirmation({
    trigger: event.currentTarget, onDelete: 'prepareDelete' in props ? props.prepareDelete() : props.onDelete,
  })}>{t.remove}</button>
    {confirmation && <Confirmation {...props} {...confirmation} dismiss={removed => {
      setConfirmation(undefined);
      if (removed) confirmation.trigger.closest('main')?.focus(); else confirmation.trigger.focus();
    }}/>}
  </>;
}

function Confirmation({ locale, title, titleLang, linked, onDelete, onChange, trigger, dismiss }: Props & { trigger: HTMLButtonElement; dismiss: (removed: boolean) => void }) {
  const t = messages('historyDeletion')[locale];
  const [busy, setBusy] = useState(false), [error, setError] = useMessageKey(t);
  const dialog = useRef<HTMLDialogElement>(null), cancel = useRef<HTMLButtonElement>(null), pending = useRef(false);
  const headingId = useId();
  useEffect(() => {
    const section = trigger.closest('section');
    showModal(dialog.current); cancel.current?.focus();
    // A live update can remove the row before the exit animation finishes.
    return () => {
      if (section?.isConnected && !trigger.isConnected && document.activeElement === document.body) section.closest('main')?.focus();
    };
  }, [trigger]);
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
    } catch (reason) {
      if (!deleted && reason instanceof Error && reason.message === 'CONFLICT') {
        try { await onChange?.(); }
        catch { setError('failed'); return; }
        closeModal(dialog.current, () => dismiss(false));
      } else setError(deleted ? 'refresh' : 'failed');
    }
    finally { pending.current = false; setBusy(false); }
  }
  return createPortal(<dialog ref={dialog} className="practice-restart-dialog" aria-labelledby={headingId}
    aria-describedby={linked ? `${headingId}-item ${headingId}-linked` : `${headingId}-item`} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (isBackdropClick(event)) close(); }}>
      <h2 id={headingId}>{t.confirm}</h2>
      <p id={headingId + '-item'} lang={titleLang} dir="auto">{title}</p>
      {linked && <p id={headingId + '-linked'}>{typeof linked === 'string' ? linked : t.linked}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="practice-restart-actions"><button className="button" type="button" ref={cancel} disabled={busy} onClick={close}>{t.cancel}</button><button type="button" className="button offline-remove-confirm" disabled={busy} onClick={() => void remove()}>{t.confirm}</button></div>
  </dialog>, document.body);
}
