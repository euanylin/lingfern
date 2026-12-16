import { useLayoutEffect, useRef, useState } from 'react';

// Markdown, figures and proposal controls can finish rendering after the
// message is committed. Follow their size only while reading the latest turn.
export function useChatScroll(visible: boolean, running: boolean, latest: object | undefined) {
  const thread = useRef<HTMLDivElement>(null);
  const pinThread = useRef(true);
  const pending = useRef<{ previous?: object }>(undefined);
  const [away, setAway] = useState(false);
  function jump() {
    const view = thread.current;
    if (!view) return;
    pinThread.current = true;
    view.scrollTop = view.scrollHeight;
    setAway(false);
    view.focus({ preventScroll:true });
  }
  useLayoutEffect(() => {
    if (running) pending.current ??= {previous:latest};
    const view = thread.current;
    if (!view || !visible) return;
    const arrived = !running && pending.current && latest && pending.current.previous !== latest;
    if (!running) pending.current = undefined;
    // Start a tall answer at its first line. Leave room for the preceding
    // question when it fits, and never steal a reader's place in older turns.
    const replies = arrived && view.querySelectorAll<HTMLElement>(':scope > [data-role="assistant"]');
    let reply = replies ? replies[replies.length - 1] : undefined;
    const onScroll = () => {
      if (!view.clientHeight) return;
      pinThread.current = view.scrollHeight - view.scrollTop - view.clientHeight < 12;
      if (!pinThread.current) reply = undefined;
      setAway(!pinThread.current);
    };
    const follow = () => {
      if (!view.clientHeight) return;
      if (pinThread.current) {
        view.scrollTop = reply && reply.offsetHeight > view.clientHeight
          ? view.scrollTop + reply.getBoundingClientRect().top - view.getBoundingClientRect().top - 8
          : view.scrollHeight;
      }
      onScroll();
    };
    const resize = new ResizeObserver(follow);
    const observe = () => {
      resize.disconnect();
      resize.observe(view);
      for (const child of view.children) resize.observe(child);
      follow();
    };
    const messages = new MutationObserver(observe);
    observe();
    messages.observe(view, { childList: true });
    view.addEventListener('scroll', onScroll);
    return () => {
      messages.disconnect();
      resize.disconnect();
      view.removeEventListener('scroll', onScroll);
    };
  }, [visible,running,latest]);
  return { thread, pinThread, jump:visible && away ? jump : undefined };
}
