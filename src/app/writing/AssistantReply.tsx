import { useLayoutEffect, useMemo, useRef } from 'react';
import { drawDiagrams, mountChatFigures, renderChat } from './chatMarkdown';

export default function AssistantReply({ text }: { text: string }) {
  const rendered = useMemo(() => {
    try { return renderChat(text); } catch { return undefined; }
  }, [text]);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node || !rendered) return;
    const controller = new AbortController();
    mountChatFigures(node, rendered.figures, controller.signal);
    const blocks = [...node.querySelectorAll<HTMLElement>('pre.chat-diagram')];
    drawDiagrams(blocks, controller.signal);
    return () => controller.abort();
  }, [rendered]);
  return rendered ? <div ref={root} className="writing-chat-markdown" dangerouslySetInnerHTML={{ __html: rendered.html }}/> : text;
}
