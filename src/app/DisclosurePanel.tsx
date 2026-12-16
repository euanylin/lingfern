import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

export function useExitPresence(open: boolean, element: RefObject<HTMLElement | null>) {
  const [retained, setRetained] = useState(open);
  useEffect(() => {
    if (open) { setRetained(true); return; }
    if (!retained) return;
    // A large list must stay mounted until its row finishes collapsing, even
    // when the browser delays the first frame or a user reverses mid-slide.
    const row = element.current?.getAnimations().find(animation =>
      animation instanceof CSSTransition && animation.transitionProperty === 'grid-template-rows');
    if (row) {
      let cancelled = false;
      void Promise.allSettled([row.finished]).then(() => { if (!cancelled) setRetained(false); });
      return () => { cancelled = true; };
    }
    const duration = element.current ? parseFloat(getComputedStyle(element.current).transitionDuration) * 1000 : 0;
    if (!duration) { setRetained(false); return; }
    // Keep contents mounted through the closing transition, then release their DOM.
    const timer = window.setTimeout(() => setRetained(false), duration + 50);
    return () => clearTimeout(timer);
  }, [open, element, retained]);
  return open || retained;
}

export function DisclosurePanel({ id, open, children, className = '', keepMounted = false }: { id: string; open: boolean; children: () => ReactNode; className?: string; keepMounted?: boolean }) {
  const panel = useRef<HTMLDivElement>(null), present = useExitPresence(open, panel);
  return <div ref={panel} id={id} className={`disclosure-panel ${className}`.trim()} data-open={open} aria-hidden={!open} inert={!open}>
    <div className="disclosure-clip" hidden={!present}>{(present || keepMounted) && children()}</div>
  </div>;
}
