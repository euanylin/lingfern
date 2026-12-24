import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

// A keyed menu retains only the outgoing item. A new key replaces it immediately.
export function useExitPresence<T extends boolean | string | undefined>(open: T, element: RefObject<HTMLElement | null>) {
  const [retained, setRetained] = useState(open);
  // Capture the outgoing key before committing the children. Updating it in
  // an effect would mount a large menu and immediately render it again.
  if (open && open !== retained) setRetained(open);
  useEffect(() => {
    if (open || !retained) return;
    // A reversed transition can be much shorter than its declared duration.
    // Wait only for the shell, never for a busy indicator inside the panel.
    const exits = element.current?.getAnimations().filter(animation =>
      animation instanceof CSSTransition && ['grid-template-rows', 'opacity', 'transform', 'scale', 'translate'].includes(animation.transitionProperty));
    if (!exits?.length) { setRetained(open); return; }
    let cancelled = false;
    void Promise.allSettled(exits.map(exit => exit.finished)).then(() => {
      if (!cancelled) setRetained(open);
    });
    return () => { cancelled = true; };
  }, [open, element, retained]);
  return open || retained;
}

export function DisclosurePanel({ id, open, children, className = '', keepMounted = false }: { id: string; open: boolean; children: () => ReactNode; className?: string; keepMounted?: boolean }) {
  const panel = useRef<HTMLDivElement>(null), present = useExitPresence(open, panel);
  return <div ref={panel} id={id} className={`disclosure-panel ${className}`.trim()} data-open={open} aria-hidden={!open} inert={!open}>
    <div className="disclosure-clip" hidden={!present}>{(present || keepMounted) && children()}</div>
  </div>;
}
