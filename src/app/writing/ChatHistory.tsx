import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { chatHistory, type ChatScope, type Conversation } from '../../data/assistantChats';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { WritingIcon } from './WritingIcon';

export function ChatHistory({ scope, locale, current, onChoose, disabled }: {
  scope: ChatScope; locale: Locale; current?: Conversation; onChoose: (chat: Conversation) => void; disabled: boolean;
}) {
  const { profileId, area, target, snapshotId } = scope;
  const t = messages('writing')[locale];
  const [history, setHistory] = useState<Awaited<ReturnType<typeof chatHistory>>>();
  const rows = history?.items;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setHistory(undefined);
    const observer = liveQuery(() => chatHistory({ profileId, area, target, snapshotId })).subscribe({
      next: setHistory, error: () => setFailed(true),
    });
    return () => observer.unsubscribe();
  }, [profileId, area, target, snapshotId, retry]);
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const latest = current && rows?.find(row => row.id === current.id && row.updated > current.updated);
  const chats = current && !history?.removed.has(current.id) ? [latest ?? current, ...(rows ?? []).filter(row => row.id !== current.id)] : rows;
  return <div className="writing-chat-settings writing-conversations">
    {failed && <p className="error" role="alert">{messages('app')[locale].readError}{' '}
      <button className="button" type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}>{t.retry}</button></p>}
    {chats?.length === 0 && <p className="writing-chat-status">{t.noChats}</p>}
    {chats?.map(chat => {
      const title = chat.messages.find(line => line.role === 'user')?.content || chat.messages[0].content;
      const last = chat.messages.at(-1)!;
      const selected = chat.id === current?.id && chat.updated === current.updated;
      return <button type="button" className="button writing-conversation" key={chat.id}
        disabled={disabled} aria-current={selected || undefined} onClick={() => onChoose(chat)}>
        <span dir="auto">{title}</span>
        <small dir="auto">{last.proposalCount ? t.edit : last.content}</small>
        {chat.updated > 0 && <time dateTime={new Date(chat.updated).toISOString()}>{date.format(chat.updated)}</time>}
        {selected && <WritingIcon name="check"/>}
      </button>;
    })}
  </div>;
}
