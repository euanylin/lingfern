let position = 0, restoring = false, restoreTimer: ReturnType<typeof setTimeout> | undefined;

export function initializePageHistory() {
  position = Number.isSafeInteger(history.state?.lingfernPosition) ? history.state.lingfernPosition : 0;
  history.replaceState({ ...history.state, lingfernPosition: position }, '', location.href);
}

export function restoreReloadScroll() {
  const key = 'lingfern-reload-scroll';
  let target: unknown;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    sessionStorage.removeItem(key);
    if (saved?.path === location.pathname) target = saved.y;
  } catch { /* Native restoration still applies if session storage is unavailable. */ }
  const save = () => {
    try {
      if (scrollY > 0 && !location.hash) sessionStorage.setItem(key, JSON.stringify({ path: location.pathname, y: scrollY }));
      else sessionStorage.removeItem(key);
    } catch { /* The browser may disallow writes during pagehide. */ }
  };
  window.addEventListener('pagehide', save);
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (entry?.type !== 'reload' || location.hash || typeof target !== 'number' || !Number.isFinite(target) || target <= 0) {
    return () => window.removeEventListener('pagehide', save);
  }

  // The browser may try to restore the viewport while the React root is still empty.
  const address = location.href;
  const events = new AbortController();
  const restore = () => {
    if (location.href !== address) return stop();
    if (document.documentElement.scrollHeight - innerHeight + 1 >= target) {
      if (Math.abs(scrollY - target) > 1) window.scrollTo({ top: target, behavior: 'instant' });
      stop();
    }
  };
  const observer = new ResizeObserver(restore);
  function stop() {
    observer.disconnect();
    events.abort();
    clearTimeout(timer);
  }
  const timer = setTimeout(stop, 3000);
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'popstate', 'pagehide']) {
    window.addEventListener(type, stop, { capture: true, passive: true, signal: events.signal });
  }
  observer.observe(document.getElementById('root')!);
  restore();
  return () => { stop(); window.removeEventListener('pagehide', save); };
}

export function pushPageHistory(state: object | null, url: string) {
  history.pushState({ ...state, lingfernPosition: ++position }, '', url);
}

export function replacePageHistory(state: object | null, url: string) {
  history.replaceState({ ...state, lingfernPosition: position }, '', url);
}

export function acceptPageHistory(canLeave: () => boolean) {
  const destination = history.state?.lingfernPosition;
  if (!Number.isSafeInteger(destination)) return true;
  clearTimeout(restoreTimer);
  if (restoring && destination === position) { restoring = false; return false; }
  if (!restoring && (destination === position || canLeave())) { position = destination; return true; }
  restoring = true;
  // Restore the existing entry after queued Back/Forward events, without replacing the history stack.
  restoreTimer = setTimeout(() => {
    const current = history.state?.lingfernPosition;
    if (Number.isSafeInteger(current) && current !== position) history.go(position - current);
    else restoring = false;
  }, 0);
  return false;
}
