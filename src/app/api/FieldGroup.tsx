import { useLayoutEffect, useRef, type ReactNode } from 'react';

// Measure the natural content, never the animated box. A new result or click
// can change the destination while the previous resize is still in flight.
export function FieldGroup({ children }: { children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = body.current!, shell = content.parentElement!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let last = content.getBoundingClientRect();
    let motion: Animation | undefined;
    const stop = () => { motion?.cancel(); motion = undefined; };
    // React commits and nested tool results arrive before paint. Resizing an
    // ancestor inside ResizeObserver would invalidate the page's layout observers.
    const changes = new MutationObserver(() => {
      const next = content.getBoundingClientRect(), previous = last;
      last = next;
      if (next.height === previous.height && next.width === previous.width) return;
      const from = motion?.playState === 'running' ? shell.getBoundingClientRect().height : previous.height;
      stop();
      if (!next.width || previous.width !== next.width || reduced.matches || Math.abs(next.height - from) < 1
        || shell.closest('.animated-details[data-expanded]')) return;
      motion = shell.animate({ height: [from + 'px', next.height + 'px'], overflow: ['visible clip', 'visible clip'] },
        { id: 'assistant-fields', duration: 200, easing: 'cubic-bezier(.2,0,0,1)' });
    });
    changes.observe(content, { childList: true, characterData: true, subtree: true });
    // Keep the baseline current across viewport changes and hidden panels.
    const sizes = new ResizeObserver(() => { last = content.getBoundingClientRect(); });
    sizes.observe(content);
    reduced.addEventListener('change', stop);
    return () => { changes.disconnect(); sizes.disconnect(); reduced.removeEventListener('change', stop); stop(); };
  }, []);
  return <div className="assistant-fields"><div ref={body}>{children}</div></div>;
}
