// Restore the fallback if the application fails to load.
(() => {
  const page = document.documentElement;
  page.dataset.notFoundPending = '';
  const reveal = () => { delete page.dataset.notFoundPending; };
  window.addEventListener('error', reveal, { capture: true, once: true });
  window.addEventListener('unhandledrejection', reveal, { once: true });
})();
