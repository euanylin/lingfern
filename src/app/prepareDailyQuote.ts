import { localDay } from '../core/dailyQuoteFormat';
import type { dailyQuoteOnDemand } from '../core/dailyQuoteOnDemand';

export type DailyQuoteSelection = Awaited<ReturnType<typeof dailyQuoteOnDemand>>;
let preparedQuote: { path: string; day: string; previous?: string; promise: Promise<DailyQuoteSelection>; cancel?: () => void } | undefined;
function discardPreparedQuote() {
  preparedQuote?.cancel?.();
  preparedQuote = undefined;
  window.removeEventListener('popstate', discardPreparedQuote);
  window.removeEventListener('pagehide', discardPreparedQuote);
}

export function prepareDailyQuote(destination?: '/today') {
  if (typeof window === 'undefined' || location.search || preparedQuote) return;
  const path = destination ?? location.pathname;
  if (path !== '/today' && path !== '/introduction') return;
  let previous: string | undefined;
  try { previous = localStorage.getItem('lingfern:last-daily-quote') ?? undefined; } catch { /* Allow disabled storage. */ }
  const date = new Date();
  const load = () => {
    if (previous) void import('virtual:daily-quote-ids').catch(() => {});
    return import('../core/dailyQuoteOnDemand').then(module => module.dailyQuoteOnDemand(date, previous));
  };
  let cancel: (() => void) | undefined;
  // Let prerendered content paint before the quote arrives.
  const promise = path === '/today' || performance.getEntriesByName('first-contentful-paint', 'paint').length ? load() : new Promise<DailyQuoteSelection>((resolve, reject) => {
    let frame = 0, task = 0, started = false, observer: PerformanceObserver | undefined;
    const start = () => {
      if (started) return;
      started = true; observer?.disconnect();
      if (location.pathname !== '/introduction' || location.search) { reject(new DOMException('Cancelled', 'AbortError')); return; }
      void load().then(resolve, reject);
    };
    cancel = () => { started = true; observer?.disconnect(); cancelAnimationFrame(frame); clearTimeout(task); reject(new DOMException('Cancelled', 'AbortError')); };
    // First visits wait for Welcome before painting.
    if (document.getElementById('root')?.dataset.publicPage && typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('paint')) {
      try {
        observer = new PerformanceObserver(list => { if (list.getEntries().some(entry => entry.name === 'first-contentful-paint')) start(); });
        observer.observe({ type: 'paint', buffered: true });
        return;
      } catch { observer?.disconnect(); observer = undefined; }
    }
    frame = requestAnimationFrame(() => { frame = 0; task = window.setTimeout(() => {
      task = 0;
      start();
    }, 0); });
  });
  // Handle early failures while preserving the consumer's rejection.
  void promise.catch(() => {});
  preparedQuote = { path, day: localDay(date), previous, promise, cancel };
  window.addEventListener('popstate', discardPreparedQuote, { once: true });
  window.addEventListener('pagehide', discardPreparedQuote, { once: true });
}

export function takePreparedDailyQuote(date: Date, previous?: string) {
  const prepared = preparedQuote;
  const matches = prepared && typeof window !== 'undefined' && location.pathname === prepared.path && !location.search && prepared.day === localDay(date) && prepared.previous === previous;
  if (prepared) { if (matches) prepared.cancel = undefined; discardPreparedQuote(); }
  return matches ? prepared.promise : undefined;
}

// This small module can run before the rest of the shell on a direct Today visit.
if (import.meta.env.PROD && !import.meta.env.SSR && location.pathname === '/today') prepareDailyQuote();
