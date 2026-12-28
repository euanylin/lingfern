// Complete finite UI animations when the system preference changes mid-flight.
// Finishing also releases callers waiting for a navigation or a selection.
export function followMotionPreference(animation: Animation, media = matchMedia('(prefers-reduced-motion: reduce)')) {
  const settle = () => {
    if (media.matches && animation.playState !== 'idle') animation.finish();
  };
  const cleanup = () => media.removeEventListener('change', settle);
  media.addEventListener('change', settle);
  void animation.finished.then(cleanup, cleanup);
  settle();
  return animation;
}

// Keep nearby rows moving normally. Read the full extent only for a distant
// row above the viewport, where a long answer might still grow back into view.
export function settleListMotion(panel: HTMLElement, effects: Animation[], growth?: number) {
  const row = panel.parentElement;
  if (!row?.closest('[data-grouped]') || !effects.length) return;
  let observer: IntersectionObserver | undefined;
  const check: IntersectionObserverCallback = (entries, current) => {
    const last = entries.at(-1);
    if (current !== observer || !last || last.isIntersecting) return;
    current.disconnect();
    const { bottom } = last.boundingClientRect;
    if (growth === undefined && bottom < 0) {
      const height = panel.scrollHeight;
      if (bottom + height >= 0) {
        observer = new IntersectionObserver(check, { rootMargin: `${height + 1}px 0px 0px` });
        observer.observe(row);
        return;
      }
    }
    for (const effect of effects) if (effect.playState === 'running') effect.finish();
  };
  if (typeof IntersectionObserver !== 'undefined') {
    // A fixed height effect can only grow by the distance between its
    // endpoints. Avoid a layout read and a second observer during a flick.
    const above = growth === undefined ? '100%' : Math.ceil(Math.max(0, growth)) + 'px';
    observer = new IntersectionObserver(check, { rootMargin: `${above} 0px 0px` });
    observer.observe(row);
  }
  return Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
    observer?.disconnect();
    observer = undefined;
  });
}
