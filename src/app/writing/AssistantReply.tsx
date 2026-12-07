import { useMemo } from 'react';
import { renderMarkdown } from './formats';

export default function AssistantReply({ text }: { text: string }) {
  const html = useMemo(() => {
    try { return renderMarkdown(text); } catch { return undefined; }
  }, [text]);
  return html === undefined ? text : <div className="writing-chat-markdown" dangerouslySetInnerHTML={{ __html: html }}/>;
}
