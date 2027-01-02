let position = 0, restoring = false, restoreTimer: ReturnType<typeof setTimeout> | undefined;

function entryPosition(): number | undefined {
  const index = window.navigation?.currentEntry?.index;
  if (index !== undefined && index >= 0) return index;
  const saved = history.state?.lingfernPosition;
  return Number.isSafeInteger(saved) ? saved : undefined;
}

export function initializePageHistory() {
  position = entryPosition() ?? 0;
  history.replaceState({ ...history.state, lingfernPosition: position }, '', location.href);
}

export function restoreReloadScroll({ keepFragmentPosition = false, onReady }: { keepFragmentPosition?: boolean; onReady?: () => void } = {}) {
  const key = 'lingfern-reload-scroll';
  let target: unknown, updateTop: unknown;
  const update = location.pathname === '/settings' && document.documentElement.hasAttribute('data-update-reload');
  const path = () => location.pathname + (keepFragmentPosition ? location.hash : '');
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    sessionStorage.removeItem(key);
    if (saved?.path === path()) { target = saved.y; updateTop = saved.updateTop; }
  } catch { /* Native restoration still applies if session storage is unavailable. */ }
  const save = () => {
    try {
      // Preserve the reader's return to the top across WebKit fragment reloads.
      const row = location.pathname === '/settings' && document.querySelector('.update-confirm-dialog button[aria-busy=true]')
        ? document.querySelector('.settings-update-row') : null;
      if (row || (location.hash ? keepFragmentPosition : scrollY > 0)) sessionStorage.setItem(key, JSON.stringify({
        path: path(), y: Math.max(0, scrollY), updateTop: row?.getBoundingClientRect().top,
      }));
      else sessionStorage.removeItem(key);
    } catch { /* The browser may disallow writes during pagehide. */ }
  };
  window.addEventListener('pagehide', save);
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const savedPosition = typeof target === 'number' && Number.isFinite(target) && target >= 0 ? target : undefined;
  if (entry?.type !== 'reload' || !update && (location.hash && !keepFragmentPosition || savedPosition === undefined)) {
    onReady?.();
    return () => window.removeEventListener('pagehide', save);
  }

  // The browser may try to restore the viewport while the React root is still empty.
  const address = location.href;
  const events = new AbortController();
  let waitingForFragment = keepFragmentPosition && !!location.hash;
  let reveal = 0;
  const restore = () => {
    if (location.href !== address) return stop();
    if (update) {
      // Settings cards load independently and may change height across builds.
      // Keep the actual control in view, until the first user input.
      const row = document.querySelector('.settings-update-row');
      if (!row) return;
      const box = row.getBoundingClientRect();
      const previousTop = typeof updateTop === 'number' ? updateTop : box.top + scrollY - (savedPosition ?? 0);
      const top = previousTop >= 0 && previousTop + box.height <= innerHeight ? previousTop : (innerHeight - box.height) / 2;
      if (Math.abs(box.top - top) > 1) window.scrollTo({ top: scrollY + box.top - top, behavior: 'instant' });
      // Let the cards settle for one full frame before revealing the restored
      // position. A resize restarts the wait, never the user's first input.
      if (document.documentElement.hasAttribute('data-update-reload')) {
        cancelAnimationFrame(reveal);
        reveal = requestAnimationFrame(() => {
          reveal = requestAnimationFrame(() => { delete document.documentElement.dataset.updateReload; });
        });
      }
      return;
    }
    if (savedPosition !== undefined && document.documentElement.scrollHeight - innerHeight + 1 >= savedPosition) {
      if (Math.abs(scrollY - savedPosition) > 1) window.scrollTo({ top: savedPosition, behavior: 'instant' });
      if (!waitingForFragment) stop();
    }
  };
  const observer = new ResizeObserver(restore);
  function stop() {
    if (events.signal.aborted) return;
    if (update) { cancelAnimationFrame(reveal); delete document.documentElement.dataset.updateReload; }
    observer.disconnect();
    events.abort();
    clearTimeout(timer);
    onReady?.();
  }
  const timer = setTimeout(stop, 3000);
  if (waitingForFragment) {
    // WebKit can apply the URL fragment after DOMContentLoaded. A reload should
    // keep the position reached by the reader after following that fragment.
    const afterLoad = () => requestAnimationFrame(() => {
      if (events.signal.aborted) return;
      restore();
      requestAnimationFrame(() => {
        waitingForFragment = false;
        if (!events.signal.aborted) restore();
      });
    });
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('pageshow', afterLoad, { signal: events.signal, once: true });
  }
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'popstate', 'pagehide']) {
    window.addEventListener(type, stop, { capture: true, passive: true, signal: events.signal });
  }
  observer.observe(document.getElementById('root')!);
  restore();
  return () => { stop(); window.removeEventListener('pagehide', save); };
}

export function pushPageHistory(state: object | null, url: string) {
  const next = position + 1;
  history.pushState({ ...state, lingfernPosition: next }, '', url);
  position = entryPosition() ?? next;
}

export function replacePageHistory(state: object | null, url: string) {
  history.replaceState({ ...state, lingfernPosition: position }, '', url);
}

export function isBracketTreeLink(search: string) {
  return /^\?(?:\[|%5b)/i.test(search);
}

// Bind only this history entry. A link opened separately belongs to the receiving profile.
export function searchForProfile(profileId?: string) {
  if (!profileId || !location.search || !/^\/library\/(dictionary|grammar|ipa|trees)$/.test(location.pathname)) return location.search;
  const url = new URL(location.href);
  const { lingfernLookupProfile: owner, ...state } = history.state ?? {};
  const bracketed = url.pathname === '/library/trees' && isBracketTreeLink(url.search);
  if (owner === profileId || !bracketed && !url.searchParams.has('q')) return location.search;
  if (owner === undefined) replacePageHistory({ ...state, lingfernLookupProfile: profileId }, url.href);
  else {
    if (bracketed) url.search = '';
    else url.searchParams.delete('q');
    replacePageHistory(state, url.href);
  }
  return url.search;
}

export function acceptPageHistory(canLeave: () => boolean) {
  // Native fragment links create entries without the app's position marker.
  const destination = entryPosition() ?? position + 1;
  if (!Number.isSafeInteger(history.state?.lingfernPosition)) {
    history.replaceState({ ...history.state, lingfernPosition: destination }, '', location.href);
  }
  clearTimeout(restoreTimer);
  if (restoring && destination === position) { restoring = false; return false; }
  if (!restoring && canLeave()) { position = destination; return true; }
  restoring = true;
  // Restore the existing entry after queued Back/Forward events, without replacing the history stack.
  restoreTimer = setTimeout(() => {
    const current = entryPosition();
    if (current !== undefined && current !== position) history.go(position - current);
    else restoring = false;
  }, 0);
  return false;
}
