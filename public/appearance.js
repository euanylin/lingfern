// Restore presentation before styles and public prerendered content can paint.
(() => {
  let mode = 'system', palette = 'basic', cached = false, displayCached = false;
  const root = document.documentElement;
  try {
    const saved = JSON.parse(localStorage.getItem('lingfern-appearance-v1') || 'null');
    if (saved && ['system', 'light', 'dark'].includes(saved.mode)) { mode = saved.mode; cached = true; }
    if (saved && ["basic", "original", "ruby", "coral", "terracotta", "amber", "honey", "olive", "lime", "moss", "sage", "pine", "jade", "mint", "teal", "lagoon", "cyan", "ice", "sky", "ocean", "cobalt", "indigo", "iris", "violet", "lavender", "plum", "orchid", "magenta", "rose", "blush", "cocoa", "sand", "slate"].includes(saved.palette)) palette = saved.palette;
  } catch { /* Storage may be unavailable; the neutral default remains usable. */ }
  const treeEntry = typeof location !== 'undefined' && location.pathname === '/library/trees';
  try {
    const display = JSON.parse(localStorage.getItem('lingfern-interface-v1') || 'null');
    if (display && ['text', 'icon', 'both'].includes(display.desktop) && ['text', 'icon', 'both'].includes(display.mobile)) {
      root.dataset.desktopNav = display.desktop;
      root.dataset.mobileNav = display.mobile;
      displayCached = true;
      if (display.locale !== root.lang) root.dataset.localePending = '';
    }
  } catch { /* The application will read the saved interface directly. */ }
  if (treeEntry && cached) document.documentElement.dataset.treeRestorePending = '';
  if (!cached || !displayCached || treeEntry || 'localePending' in root.dataset) {
    if (!cached || !displayCached) root.dataset.appearancePending = '';
    const reveal = () => { delete root.dataset.appearancePending; delete root.dataset.treeRestorePending; delete root.dataset.localePending; };
    window.addEventListener('error', reveal, { once: true });
    window.addEventListener('unhandledrejection', reveal, { once: true });
    setTimeout(reveal, 3000);
  }
  document.documentElement.dataset.theme = mode;
  document.documentElement.dataset.palette = palette;
})();
