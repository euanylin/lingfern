export function watchNavigationHeight() {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('#root>header');
  const nav = document.querySelector<HTMLElement>('#root>.mobile-nav');
  if (!header) return;
  let frame = 0;
  const measure = () => {
    frame = 0;
    // Read both boxes before changing inherited styles on the whole page.
    const height = `${header.offsetHeight}px`, mobile = nav && `${nav.offsetHeight}px`;
    if (root.style.getPropertyValue('--site-header-height') !== height) root.style.setProperty('--site-header-height', height);
    if (mobile && root.style.getPropertyValue('--mobile-nav-height') !== mobile) root.style.setProperty('--mobile-nav-height', mobile);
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
