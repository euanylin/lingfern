// Runs after the shared appearance script and before the reader can paint.
// Static editions already contain their full text and navigation.
(() => {
  const root = document.documentElement;
  const neutral = '/docs' + (root.dataset.docs ? '/' + root.dataset.docs : '');
  if (location.pathname !== neutral) delete root.dataset.localePending;
  delete root.dataset.appearancePending;
  root.dataset.readerStarting = '';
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
