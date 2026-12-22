export function watchNavigationHeight() {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('#root>header');
  const nav = document.querySelector<HTMLElement>('#root>.mobile-nav');
  if (!header) return;
  let frame = 0;
  const measure = () => {
    frame = 0;
    root.style.setProperty('--site-header-height', `${header.offsetHeight}px`);
    if (nav) root.style.setProperty('--mobile-nav-height', `${nav.offsetHeight}px`);
  };
  measure();
  const observer = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(measure);
  });
  observer.observe(header, { box: 'border-box' });
  if (nav) observer.observe(nav, { box: 'border-box' });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    root.style.removeProperty('--site-header-height');
    root.style.removeProperty('--mobile-nav-height');
  };
}
