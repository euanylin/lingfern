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
    mountChatFigures(node, rendered.figures);
    const blocks = [...node.querySelectorAll<HTMLElement>('pre.chat-diagram')];
    if (!blocks.length) return;
    const controller = new AbortController();
    drawDiagrams(blocks, controller.signal);
    return () => controller.abort();
  }, [rendered]);
  return rendered ? <div ref={root} className="writing-chat-markdown" dangerouslySetInnerHTML={{ __html: rendered.html }}/> : text;
}
