export function dismissOnScroll(popup: HTMLElement, close: () => void, { update, onViewportScroll }: {
  update?: () => void; onViewportScroll?: () => void;
} = {}) {
  const visual = window.visualViewport;
  const openingScroll = new Map<EventTarget, { owner: Element; left: number; top: number }>();
  for (let owner: Element | null = popup; owner; owner = owner.parentElement) openingScroll.set(owner, { owner, left: owner.scrollLeft, top: owner.scrollTop });
  const page = document.scrollingElement;
  if (page) openingScroll.set(document, { owner: page, left: page.scrollLeft, top: page.scrollTop });
  const visualLeft = visual?.offsetLeft, visualTop = visual?.offsetTop;
  const dismiss = (event: Event) => {
    if (event.target instanceof Node && popup.contains(event.target)) return;
    close();
  };
  const scrolled = (event: Event) => {
    // Only ancestor scrolls move the trigger. A sibling editor may still be revealing its caret.
    const initial = event.target && openingScroll.get(event.target);
    if (!initial && event.target instanceof Element) return;
    if (initial && initial.owner.scrollLeft === initial.left && initial.owner.scrollTop === initial.top) return;
    // A narrow RTL settings panel can shift inline by a couple of pixels while
    // opening the menu. Keep its keyboard focus through that layout correction.
    // Gesture-driven scroll still dismisses via wheel/touch handlers below.
    if (initial?.owner.matches('.writing-chat-settings') && initial.owner.scrollTop === initial.top
        && Math.abs(initial.owner.scrollLeft - initial.left) <= 2) {
      update?.();
      return;
    }
    if (event.target === document && onViewportScroll && getComputedStyle(document.documentElement).overflowY === 'hidden') {
      // iOS pans even a locked document as its keyboard changes the visual viewport.
      onViewportScroll();
      return;
    }
    if (event.target === visual && visual?.offsetLeft === visualLeft && visual?.offsetTop === visualTop) return;
    dismiss(event);
  };
  let touch: Touch | undefined;
  const touchStart = (event: TouchEvent) => { touch = event.target instanceof Node && popup.contains(event.target) ? undefined : event.touches[0]; };
  const touchMove = (event: TouchEvent) => { const point = event.touches[0]; if (touch && point && Math.hypot(point.clientY - touch.clientY, point.clientX - touch.clientX) > 10) dismiss(event); };
  // Attach scroll handlers after focus settles.
  const frame = requestAnimationFrame(() => { update?.(); window.addEventListener('scroll', scrolled, true); });
  window.addEventListener('wheel', dismiss, { capture: true, passive: true });
  window.addEventListener('touchstart', touchStart, { capture: true, passive: true });
  window.addEventListener('touchmove', touchMove, { capture: true, passive: true });
  const viewportScrolled = onViewportScroll ?? scrolled;
  visual?.addEventListener('scroll', viewportScrolled);
  const writing = onViewportScroll && popup.closest('main.writing-workspace');
  const observer = writing && new ResizeObserver(onViewportScroll);
  if (writing && observer) observer.observe(writing);
  return () => {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', scrolled, true);
    window.removeEventListener('wheel', dismiss, true);
    window.removeEventListener('touchstart', touchStart, true);
    window.removeEventListener('touchmove', touchMove, true);
    visual?.removeEventListener('scroll', viewportScrolled);
  };
}
