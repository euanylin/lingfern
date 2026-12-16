import { useLayoutEffect, useRef, useState } from 'react';

// Markdown, figures and proposal controls can finish rendering after the
// message is committed. Follow their size only while reading the latest turn.
export function useChatScroll(visible: boolean, running: boolean, latest: object | undefined) {
  const thread = useRef<HTMLDivElement>(null);
  const pinThread = useRef(true);
  const pending = useRef<{ previous?: object }>(undefined);
  const [away, setAway] = useState(false);
  function jump(pointer = false) {
    const view = thread.current;
    if (!view) return;
    const smooth = pointer && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    pinThread.current = !smooth;
    view.scrollTo({ top:view.scrollHeight, behavior:smooth ? 'smooth' : 'instant' });
    if (!smooth) setAway(false);
    view.focus({ preventScroll:true });
  }
  useLayoutEffect(() => {
    if (running) pending.current ??= {previous:latest};
    const view = thread.current;
    if (!view || !visible) return;
    const finished = !running && pending.current;
    const arrived = finished && latest && finished.previous !== latest;
    if (!running) pending.current = undefined;
    // Start a tall answer at its first line. Leave room for the preceding
    // question when it fits, and never steal a reader's place in older turns.
    const replies = arrived && view.querySelectorAll<HTMLElement>(':scope > [data-role="assistant"]');
    let reply = replies ? replies[replies.length - 1] : finished
      ? view.querySelector<HTMLElement>(':scope > .writing-feedback') : undefined;
    const onScroll = () => {
      if (!view.clientHeight) return;
      const remaining = view.scrollHeight - view.scrollTop - view.clientHeight;
      pinThread.current = remaining < 12;
      if (!pinThread.current) reply = undefined;
      // Following new content has a tolerance. The jump action stays available
      // through the last pixels of a smooth scroll, including if interrupted.
      setAway(remaining > 1);
    };
    const follow = () => {
      if (!view.clientHeight) return;
      // The disclosure has already positioned its summary. Following the new
      // height here would scroll a long preview straight to the last line.
      if (pinThread.current && !view.querySelector('details[data-expanded]')) {
        // A failed write can leave a long recoverable proposal below the alert.
        view.scrollTop = reply && view.contains(reply)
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
    view.addEventListener('toggle', onScroll, true);
    return () => {
      messages.disconnect();
      resize.disconnect();
      view.removeEventListener('scroll', onScroll);
      view.removeEventListener('toggle', onScroll, true);
    };
  }, [visible,running,latest]);
  return { thread, pinThread, jump:visible && away ? jump : undefined };
}
