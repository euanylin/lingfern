import { useLayoutEffect, useRef } from 'react';
import { NavIcon } from './NavIcon';
import type { NavDisplay } from './initialInterface';

const pages = ['today', 'library', 'writing', 'settings'] as const;

function slideHighlight(from: HTMLAnchorElement, to: HTMLAnchorElement) {
  const nav = to.parentElement!;
  const layer = nav.querySelector<HTMLElement>('.nav-highlight');
  if (!layer || !document.documentElement.hasAttribute('data-pointer-input') ||
      matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
  const bounds = layer.getBoundingClientRect();
  if (!bounds.width) return;
  const clip = (link: HTMLAnchorElement) => {
    const box = link.getBoundingClientRect();
    return `inset(${box.top - bounds.top}px ${bounds.right - box.right}px ${bounds.bottom - box.bottom}px ${box.left - bounds.left}px round ${getComputedStyle(link).borderRadius})`;
  };
  // Retarget a second click from the visible highlight, even between two links.
  const [running] = layer.getAnimations();
  const start = running ? getComputedStyle(layer).clipPath : clip(from);
  if (running) {
    running.onfinish = null;
    running.cancel();
  }
  const motion = layer.animate({ clipPath: [start, clip(to)] },
    { duration: 220, easing: 'cubic-bezier(.2,0,0,1)', fill: 'both' });
  nav.dataset.sliding = to.pathname;
  const clear = () => {
    delete nav.dataset.sliding;
    motion.cancel();
  };
  return { motion, clear };
}

// Writing replaces the entire shell. Reach its link before taking the old page snapshot.
export function slideToWriting(link: HTMLAnchorElement) {
  const from = link.parentElement?.querySelector<HTMLAnchorElement>('a[aria-current]');
  if (from && from !== link) return slideHighlight(from, link);
}

export function AppNav({ mobile, display, pending, active, labels }: {
  mobile?: boolean; display?: NavDisplay; pending: boolean; active: string;
  labels: Record<typeof pages[number] | 'navigation', string>;
}) {
  const bar = useRef<HTMLElement>(null);
  const previous = useRef<HTMLAnchorElement | null>(null);
  useLayoutEffect(() => {
    const from = previous.current;
    const to = bar.current!.querySelector<HTMLAnchorElement>('a[aria-current]');
    previous.current = to;
    if (!from || !to || from === to) return;
    const slide = slideHighlight(from, to);
    if (slide) slide.motion.onfinish = slide.clear;
  }, [active]);

  return <nav ref={bar} className={mobile ? 'mobile-nav' : 'desktop-nav'} dir="ltr" aria-label={labels.navigation}
    data-display={display ?? (mobile ? 'both' : 'text')} data-pending={pending ? '' : undefined}>
    {pages.map(name => <a key={name} href={`/${name}`} aria-label={labels[name]} aria-current={active === name ? 'page' : undefined}>
      <NavIcon name={name}/><span className="nav-label" dir="auto">{labels[name]}</span>
    </a>)}
    <span className="nav-highlight" aria-hidden="true"/>
  </nav>;
}
