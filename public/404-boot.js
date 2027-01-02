(() => {
  const page = document.documentElement;
  page.dataset.notFoundPending = '';
  const reveal = () => { delete page.dataset.notFoundPending; };
  window.addEventListener('error', reveal, { capture: true, once: true });
  window.addEventListener('unhandledrejection', reveal, { once: true });
  // A stalled module request may never emit an error.
  setTimeout(reveal, 3000);
})();
