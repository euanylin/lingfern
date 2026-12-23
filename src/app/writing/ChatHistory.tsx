import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { liveQuery } from 'dexie';
import { chatHistory, removeChat, type ChatScope, type Conversation } from '../../data/assistantChats';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { WritingIcon } from './WritingIcon';

export function ChatHistory({ scope, locale, current, onChoose, onRemoved, disabled }: {
  scope: ChatScope; locale: Locale; current?: Conversation; onChoose: (chat: Conversation) => void; disabled: boolean;
  onRemoved: (id: string) => void;
}) {
  const { profileId, area, target, snapshotId } = scope;
  const t = messages('writing')[locale], common = messages('historyDeletion')[locale];
  const list = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [removal, setRemoval] = useState<{ id: string; title: string; updated: number; trigger: HTMLButtonElement; neighbor?: HTMLButtonElement | null }>();
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  useLayoutEffect(() => { if (removal) showModal(dialog.current); }, [removal]);
  function dismiss(deleted = false) {
    if (!removal) return;
    closeModal(dialog.current, () => {
      setRemoval(undefined);
      setDeleting(false);
      setDeleteFailed(false);
      // With reduced motion the dialog may close before the live query removes the row.
      const target = deleted ? removal.neighbor : removal.trigger;
      (target?.isConnected ? target : list.current)?.focus({ preventScroll: true });
    });
  }
  async function confirm() {
    if (disabled || deleting || !removal) return;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      await removeChat(scope, removal.id);
      onRemoved(removal.id);
      dismiss(true);
    } catch {
      setDeleting(false);
      setDeleteFailed(true);
    }
  }
  const [history, setHistory] = useState<Awaited<ReturnType<typeof chatHistory>>>();
  const rows = history?.items;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useLayoutEffect(() => {
    setHistory(undefined);
    setFailed(false);
    const observer = liveQuery(() => chatHistory({ profileId, area, target, snapshotId })).subscribe({
      next: setHistory, error: () => setFailed(true),
    });
    return () => observer.unsubscribe();
  }, [profileId, area, target, snapshotId, retry]);
  // Mount the animated list only when the current conversation can be
  // reconciled with stored revisions and deletions.
  if (!history && !failed) return <span className="sr-only" role="status">{messages('app')[locale].loading}</span>;
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const latest = current && rows?.find(row => row.id === current.id && row.updated > current.updated);
  const chats = current && !history?.removed.has(current.id) ? [latest ?? current, ...(rows ?? []).filter(row => row.id !== current.id)] : rows;
  return <div className="writing-chat-settings writing-conversations" ref={list} tabIndex={-1} aria-label={t.chatHistory}>
    {failed && <p className="error" role="alert">{messages('app')[locale].readError}{' '}
      <button className="button" type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}>{t.retry}</button></p>}
    {chats?.length === 0 && <p className="writing-chat-status" role="status">{t.noChats}</p>}
    {chats?.map(chat => {
      const title = chat.messages.find(line => line.role === 'user')?.content || chat.messages[0].content;
      const last = chat.messages.at(-1)!;
      const selected = chat.id === current?.id && chat.updated === current.updated;
      return <div className="writing-conversation-row" key={chat.id}>
        <button type="button" className="button writing-conversation"
          disabled={disabled} aria-current={selected || undefined} onClick={() => onChoose(chat)}>
          <span dir="auto">{title}</span>
          <small dir="auto">{last.proposalCount ? t.edit : last.content}</small>
          {chat.updated > 0 && <time dateTime={new Date(chat.updated).toISOString()}>{date.format(chat.updated)}</time>}
          {selected && <WritingIcon name="check"/>}
        </button>
        <button type="button" className="button writing-icon-button" disabled={disabled}
          title={t.deleteChat} aria-label={t.deleteChat+' · '+title} aria-haspopup="dialog"
          onClick={event => {
            const trigger = event.currentTarget, row = trigger.parentElement!;
            const neighbor = (row.nextElementSibling ?? row.previousElementSibling)?.querySelector<HTMLButtonElement>('.writing-conversation');
            setRemoval({ id:chat.id, updated:chat.updated, title, trigger, neighbor });
          }}>
          <WritingIcon name="trash"/>
        </button>
      </div>;
    })}
    {removal && createPortal(<dialog ref={dialog} role="alertdialog" className="practice-restart-dialog" aria-labelledby={heading}
      aria-describedby={heading+'-title'} onCancel={event => { event.preventDefault(); if (!deleting) dismiss(); }}
      onClick={event => { if (!deleting && isBackdropClick(event)) dismiss(); }} onKeyDown={event => event.stopPropagation()}>
      <h2 id={heading}>{t.deleteChat}</h2>
      <div id={heading+'-title'}>
        <p className="writing-chat-delete-title" dir="auto">{removal.title}</p>
        {removal.updated > 0 && <p className="muted">{date.format(removal.updated)}</p>}
      </div>
      {deleteFailed && <p className="error" role="alert">{common.failed}</p>}
      <div className="practice-restart-actions">
        <button type="button" className="button" disabled={deleting} onClick={() => dismiss()}>{common.cancel}</button>
        <button type="button" className="button offline-remove-confirm" disabled={disabled || deleting} onClick={() => void confirm()}>{common.confirm}</button>
      </div>
    </dialog>, document.body)}
  </div>;
}
