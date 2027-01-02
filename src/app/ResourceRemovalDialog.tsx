import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { closeModal, isBackdropClick, showModal } from './modal';

type Props = {
  locale: Locale;
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  detail: ReactNode;
  busy: boolean;
  onClose: (confirmed: boolean) => void;
  onConfirm: () => void;
};

export function ResourceRemovalDialog({ locale, dialog, title, detail, busy, onClose, onConfirm }: Props) {
  const t = messages('offlineInstall')[locale];
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { showModal(dialog.current); cancel.current?.focus(); }, [dialog]);
  function close(confirmed: boolean) {
    if (busy || dialog.current?.dataset.closing) return;
    closeModal(dialog.current, () => onClose(confirmed));
    if (confirmed) onConfirm();
  }
  return createPortal(<dialog role="alertdialog" ref={dialog} className="offline-remove-dialog"
    aria-labelledby="offline-remove-title" aria-describedby="offline-remove-detail"
    onCancel={event => { event.preventDefault(); close(false); }} onClick={event => { if (isBackdropClick(event)) close(false); }}>
    <h2 id="offline-remove-title">{title}</h2>
    <p id="offline-remove-detail">{detail}</p>
    <div className="offline-remove-dialog-actions">
      <button className="button" ref={cancel} type="button" disabled={busy} onClick={() => close(false)}>{t.cancel}</button>
      <button className="button offline-remove-confirm" type="button" disabled={busy} onClick={() => close(true)}>{t.remove}</button>
    </div>
  </dialog>, document.body);
}
