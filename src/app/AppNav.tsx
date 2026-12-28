import { useLayoutEffect, useRef } from 'react';
import { followMotionPreference } from './motion.ts';
import { NavIcon } from './NavIcon.tsx';
import type { NavDisplay } from './initialInterface.ts';

const pages = ['today', 'library', 'writing', 'settings'] as const;

export function HomeMark() {
  return <>
    <a className="home-mark" href="/today" aria-label="Lingfern"><span className="brand-symbol" aria-hidden="true"/></a>
    <a className="mobile-brand" href="/today" aria-label="Lingfern"><span className="brand-symbol" aria-hidden="true"/></a>
  </>;
}

function slideHighlight(from: HTMLAnchorElement, to: HTMLAnchorElement) {
  const nav = to.parentElement!;
  const layer = nav.querySelector<HTMLElement>('.nav-highlight');
  const media = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  if (!layer || !document.documentElement.hasAttribute('data-pointer-input') || media.matches) return;
  const bounds = nav.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  if (!end.width || !end.height) return;
  // Read the interpolated box before cancelling, including on a rapid reversal.
  const [running] = layer.getAnimations();
  const start = (running ? layer : from).getBoundingClientRect();
  const left = bounds.left + nav.clientLeft, top = bounds.top + nav.clientTop;
  const transform = (box: DOMRect) =>
    `translate3d(${box.left - left}px,${box.top - top}px,0) scale(${box.width / end.width},${box.height / end.height})`;
  if (running) {
    running.onfinish = null;
    running.cancel();
  }
  // Size just the moving surface once. The links retain their normal hit areas.
  layer.style.width = end.width + 'px';
  layer.style.height = end.height + 'px';
  const distance = Math.abs(end.left - start.left);
  const duration = Math.min(230, 160 + distance * .22);
  const motion = layer.animate({ transform: [transform(start), transform(end)] },
    { duration, easing: 'cubic-bezier(.25,.55,.26,1)', fill: 'both' });
  followMotionPreference(motion, media);
  nav.dataset.sliding = to.pathname;
  const clear = () => {
    if (motion.playState === 'idle') return;
    delete nav.dataset.sliding;
    motion.cancel();
  };
  return { motion, clear, forward: end.left > start.left };
}

export function slideToLink(link: HTMLAnchorElement) {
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
    if (!from || !to || from === to || bar.current!.dataset.sliding === to.pathname) return;
    const slide = slideHighlight(from, to);
    if (slide) slide.motion.onfinish = slide.clear;
  }, [active]);

  return <nav ref={bar} className={mobile ? 'mobile-nav' : 'desktop-nav'} dir="ltr" aria-label={labels.navigation}
    data-display={display ?? (mobile ? 'both' : 'text')} data-pending={pending ? '' : undefined}>
    {pages.map(name => <a key={name} className="nav-link" href={`/${name}`} aria-label={labels[name]} aria-current={active === name ? 'page' : undefined}>
      <NavIcon name={name}/><span className="nav-label" dir="auto">{labels[name]}</span>
    </a>)}
    <span className="nav-highlight" aria-hidden="true"/>
  </nav>;
}
