import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useMessageKey } from '../useMessageKey';
import { createPortal } from 'react-dom';
import { liveQuery } from 'dexie';
import { chatHistory, removeChat, sameConversation, type ChatScope, type Conversation } from '../../data/assistantChats';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { WritingIcon } from './WritingIcon';

function chatTitle(chat: Conversation) {
  return chat.messages.find(line => line.role === 'user')?.content || chat.messages[0].content;
}

function chatDate(locale: Locale) {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function ChatDeleteDialog({ locale, chat, disabled, remove, onClose }: {
  locale: Locale; chat: Conversation; disabled: boolean; remove: () => Promise<void>; onClose: (deleted: boolean) => void;
}) {
  const t = messages('writing')[locale], common = messages('historyDeletion')[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useMessageKey({
    conflict: messages('growth')[locale].errors.conflict, chatChanged: t.chatChanged, failed: common.failed,
  });
  useLayoutEffect(() => { showModal(dialog.current); }, []);
  function dismiss(deleted = false) {
    closeModal(dialog.current, () => onClose(deleted));
  }
  async function confirm() {
    if (disabled || deleting) return;
    setDeleting(true);
    setDeleteFailed('');
    try {
      await remove();
      dismiss(true);
    } catch (error) {
      setDeleting(false);
      const code = error instanceof Error ? error.message : '';
      setDeleteFailed(code === 'TREE_DRAFT_CHANGED' ? 'conflict' : code === 'CHAT_CHANGED' ? 'chatChanged' : 'failed');
    }
  }
  return createPortal(<dialog ref={dialog} role="alertdialog" className="practice-restart-dialog" aria-labelledby={heading}
      aria-describedby={heading+'-title'} onCancel={event => { event.preventDefault(); if (!deleting) dismiss(); }}
      onClick={event => { if (!deleting && isBackdropClick(event)) dismiss(); }} onKeyDown={event => event.stopPropagation()}>
      <h2 id={heading}>{t.deleteChat}</h2>
      <div id={heading+'-title'}>
        <p className="writing-chat-delete-title" dir="auto">{chatTitle(chat)}</p>
        {chat.updated > 0 && <p className="muted">{chatDate(locale).format(chat.updated)}</p>}
      </div>
      {deleteFailed && <p className="error" role="alert">{deleteFailed}</p>}
      <div className="practice-restart-actions">
        <button type="button" className="button" disabled={deleting} onClick={() => dismiss()}>{common.cancel}</button>
        <button type="button" className="button offline-remove-confirm" disabled={disabled || deleting} onClick={() => void confirm()}>{common.confirm}</button>
      </div>
    </dialog>, document.body);
}

export function useClearChat(locale: Locale, current: Conversation | undefined, disabled: boolean, clear: () => Promise<void>) {
  const [selected, setSelected] = useState<Conversation>();
  function request() {
    if (disabled) return;
    if (current) setSelected(current);
    else void clear();
  }
  return { request, dialog: selected && <ChatDeleteDialog locale={locale} chat={selected} disabled={disabled}
    onClose={() => setSelected(undefined)} remove={async () => {
      if (!sameConversation(selected, current)) throw new Error('CHAT_CHANGED');
      await clear();
    }}/> };
}

export function ChatHistory({ scope, locale, current, removeCurrent, onChoose, onRemoved, disabled }: {
  scope: ChatScope; locale: Locale; current?: Conversation; onChoose: (chat: Conversation) => void; disabled: boolean;
  onRemoved: (id: string) => void; removeCurrent?: (chat: Conversation) => Promise<void>;
}) {
  const { profileId, area, target, snapshotId } = scope;
  const t = messages('writing')[locale];
  const list = useRef<HTMLDivElement>(null);
  const [removal, setRemoval] = useState<{
    chat: Conversation; saved?: Conversation; selected: boolean; trigger: HTMLButtonElement; neighbor?: HTMLButtonElement | null;
  }>();
  const [history, setHistory] = useState<Awaited<ReturnType<typeof chatHistory>>>();
  const rows = history?.items;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useLayoutEffect(() => {
    setHistory(undefined);
    setFailed(false);
    const observer = liveQuery(() => chatHistory({ profileId, area, target, snapshotId }, current)).subscribe({
      next: setHistory, error: () => setFailed(true),
    });
    return () => observer.unsubscribe();
  }, [profileId, area, target, snapshotId, current, retry]);
  // Keep an open dialog mounted while deleting the current chat refreshes the list.
  if (!history && !failed && !removal) return <span className="sr-only" role="status">{messages('app')[locale].loading}</span>;
  const date = chatDate(locale);
  const chats = current && !history?.removed.has(current.id) ? [history?.current ?? current, ...(rows ?? []).filter(row => row.id !== current.id)] : rows;
  return <div className="writing-chat-settings writing-conversations" ref={list} tabIndex={-1} aria-label={t.chatHistory}>
    {failed && <p className="error" role="alert">{messages('app')[locale].readError}{' '}
      <button className="button" type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}>{t.retry}</button></p>}
    {chats?.length === 0 && <p className="writing-chat-status" role="status">{t.noChats}</p>}
    {chats?.map(chat => {
      const title = chatTitle(chat);
      const last = chat.messages.at(-1)!;
      const selected = sameConversation(chat, current);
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
            setRemoval({ chat, selected, saved:rows?.find(item => item.id === chat.id), trigger, neighbor });
          }}>
          <WritingIcon name="trash"/>
        </button>
      </div>;
    })}
    {removal && <ChatDeleteDialog locale={locale} chat={removal.chat} disabled={disabled}
      remove={async () => {
        if (removal.selected && removeCurrent) await removeCurrent(removal.chat);
        else await removeChat(scope, removal.chat.id, removal.saved);
        onRemoved(removal.chat.id);
      }}
      onClose={deleted => {
        setRemoval(undefined);
        const target = deleted ? removal.neighbor : removal.trigger;
        (target?.isConnected ? target : list.current)?.focus({ preventScroll: true });
      }}/>}
  </div>;
}
