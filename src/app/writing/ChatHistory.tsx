import { useEffect, useState } from 'react';
import { readChats, type ChatScope, type Conversation } from '../../data/assistantChats';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { WritingIcon } from './WritingIcon';

export function ChatHistory({ scope, locale, current, onChoose, disabled }: {
  scope: ChatScope; locale: Locale; current?: Conversation; onChoose: (chat: Conversation) => void; disabled: boolean;
}) {
  const { profileId, area, target } = scope;
  const t = messages('writing')[locale];
  const [rows, setRows] = useState<Conversation[]>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    readChats({ profileId, area, target }).then(items => {
      if (live) setRows(items);
    }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [profileId, area, target, retry]);
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const chats = current ? [current, ...(rows ?? []).filter(row => row.id !== current.id)] : rows;
  return <div className="writing-chat-settings writing-conversations">
    {failed && <p className="error" role="alert">{messages('app')[locale].readError}{' '}
      <button className="button" type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}>{t.retry}</button></p>}
    {chats?.length === 0 && <p className="writing-chat-status">{t.noChats}</p>}
    {chats?.map(chat => {
      const title = chat.messages.find(line => line.role === 'user')?.content || chat.messages[0].content;
      const last = chat.messages.at(-1)!;
      const selected = chat.id === current?.id;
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
