// Runs after the shared appearance script and before the reader can paint.
// Static editions already contain their full text and navigation.
(() => {
  const root = document.documentElement;
  const neutral = '/docs' + (root.dataset.docs ? '/' + root.dataset.docs : '');
  if (location.pathname !== neutral) delete root.dataset.localePending;
  delete root.dataset.appearancePending;
  root.dataset.readerStarting = '';
  // Apply an explicit theme before lazy screenshots load, even if the reader
  // module is still downloading. Without scripts, picture follows the OS.
  document.addEventListener('readystatechange', () => {
    const mode = root.dataset.theme;
    for (const source of document.querySelectorAll('.screenshot source')) {
      if (mode === 'light' || mode === 'dark') source.media = mode === 'dark' ? 'all' : 'not all';
      if (matchMedia(source.media).matches) source.closest('a').href = source.srcset;
    }
  }, { once: true });
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    try {
      if (sessionStorage.getItem('lingfern-reader-layout')) root.dataset.appearancePending = '';
    } catch { /* Native restoration is available without session storage. */ }
  }
  // Keep the static page usable when a module could not load.
  const reveal = () => {
    delete root.dataset.appearancePending;
    delete root.dataset.localePending;
    delete root.dataset.readerStarting;
  };
  window.addEventListener('error', reveal, { once: true });
  setTimeout(reveal, 3000);
})();
