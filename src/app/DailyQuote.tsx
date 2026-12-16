import { contentText, messages } from '../locales';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { localDay, quoteSourceUrl } from '../core/dailyQuoteFormat';
import type { dailyQuoteOnDemand } from '../core/dailyQuoteOnDemand';
import type { Locale } from '../shared/content';
import { retryPage } from './retryPage';

const labels = messages('dailyQuote');
export type DailyQuoteSelection = Awaited<ReturnType<typeof dailyQuoteOnDemand>>;
let preparedQuote: { path: string; day: string; previous?: string; promise: Promise<DailyQuoteSelection>; cancel?: () => void } | undefined;
function discardPreparedQuote() {
  preparedQuote?.cancel?.();
  preparedQuote = undefined;
  window.removeEventListener('popstate', discardPreparedQuote);
  window.removeEventListener('pagehide', discardPreparedQuote);
}

export function prepareDailyQuote() {
  if (typeof window === 'undefined' || location.search || preparedQuote) return;
  const path = location.pathname;
  if (path !== '/today' && path !== '/introduction') return;
  let previous: string | undefined;
  try { previous = localStorage.getItem('lingfern:last-daily-quote') ?? undefined; } catch { /* Allow disabled storage. */ }
  const date = new Date();
  const load = () => import('../core/dailyQuoteOnDemand').then(module => module.dailyQuoteOnDemand(date, previous));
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

export function quoteNeedsExpansion(fullHeight: number, lineHeight: number) {
  // A fifth line takes less space than the expand button below a four-line preview.
  return Number.isFinite(fullHeight) && Number.isFinite(lineHeight) && lineHeight > 0 && fullHeight > lineHeight * 5 + 1;
}

export function DailyQuote({ locale, onDayChange, initialSelection, onSelection, onEntryRead }: { locale: Locale; onDayChange: (day: string) => void; initialSelection?: DailyQuoteSelection; onSelection?: (selection: DailyQuoteSelection) => void; onEntryRead?: () => void }) {
  const [selection, setSelection] = useState<DailyQuoteSelection>(initialSelection);
  const current = useRef(selection);
  const request = useRef(0);
  const pendingDay = useRef<string | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => { if (selection || failed) onEntryRead?.(); }, [selection, failed, onEntryRead]);
  const [retrying, setRetrying] = useState(false);
  const retryController = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => retryController.current?.abort(), []);
  async function retry() {
    if (retryController.current) return;
    const controller = new AbortController(); retryController.current = controller;
    setRetrying(true);
    try { await retryPage(controller.signal); }
    catch { /* Keep the existing error visible for another explicit retry. */ }
    finally { retryController.current = undefined; if (!controller.signal.aborted) setRetrying(false); }
  }
  async function choose() {
    const token = ++request.current;
    setFailed(false);
    let previous = current.current?.quote.id;
    try { previous ??= localStorage.getItem('lingfern:last-daily-quote') ?? undefined; } catch { /* Allow browsers with disabled storage. */ }
    try {
      const date = new Date();
      pendingDay.current = localDay(date);
      const prepared = takePreparedDailyQuote(date, previous);
      const next = prepared ? await prepared : await (await import('../core/dailyQuoteOnDemand')).dailyQuoteOnDemand(date, previous);
      if (token === request.current) { current.current = next; setSelection(next); onSelection?.(next); }
    } catch { if (token === request.current) setFailed(true); }
    finally { if (token === request.current) pendingDay.current = undefined; }
  }
  const chooseRef = useRef(choose); chooseRef.current = choose;
  const t = labels[locale];
  const [expandedId, setExpandedId] = useState<string>();
  const quoteText = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState<{ id: string; needed: boolean }>();
  useLayoutEffect(() => {
    const text = quoteText.current, element = text?.parentElement, id = selection?.quote.id;
    if (!text || !element || !id) return;
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      // Measure overflow without disturbing browser-bar motion.
      const height = text.offsetHeight;
      const needed = quoteNeedsExpansion(height, parseFloat(getComputedStyle(element).lineHeight));
      const measured = height + 'px';
      if (element.style.getPropertyValue('--quote-height') !== measured) element.style.setProperty('--quote-height', measured);
      setOverflow(current => current && current.id === id && current.needed === needed ? current : { id, needed });
    };
    measure();
    // Updating the expanded height also resizes the document. Defer this
    // write past ResizeObserver delivery, keeping the first measure synchronous.
    let frame = 0;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(text);
    document.fonts?.addEventListener('loadingdone', measure);
    void document.fonts?.ready.then(measure);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', measure);
    };
  }, [selection?.quote.id, locale]);
  useEffect(() => {
    setExpandedId(undefined);
    try { if (selection) localStorage.setItem('lingfern:last-daily-quote', selection.quote.id); } catch { /* Display quotes even when storage fails. */ }
  }, [selection?.quote.id]);
  useEffect(() => {
    const refresh = () => {
      const day = localDay(new Date()); onDayChange(day);
      if (day !== current.current?.day && day !== pendingDay.current) void chooseRef.current();
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => { request.current++; pendingDay.current = undefined; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [onDayChange]);
  const quote = selection?.quote;
  const licensed = quote && 'kind' in quote.rightsEvidence && quote.rightsEvidence.kind === 'cc-by-4.0';
  const expanded = !!quote && expandedId === quote.id;
  const canExpand = overflow && overflow.id === quote?.id && overflow.needed;
  return <section className="daily-quote" aria-labelledby="daily-quote-title" data-quote-id={quote?.id} data-pending={!quote && !failed ? '' : undefined}>
    <h2 id="daily-quote-title" className="sr-only">{t.title}</h2>
    {failed && <div className="daily-quote-error"><p role="status">{t.loadError}</p><button disabled={retrying} aria-busy={retrying} onClick={() => void retry()}>{messages('app')[locale].retry}</button></div>}
    {!quote && !failed && <p className="sr-only" role="status">{t.loading}</p>}
    {quote && <>
      <blockquote data-expanded={canExpand ? expanded : undefined} key={quote.id} id="daily-quote-text" lang="en-US" dir="ltr" aria-live="polite"><span ref={quoteText}>{quote.text}</span></blockquote>
      {canExpand && <button type="button" className="update-action" aria-expanded={expanded} aria-controls="daily-quote-text" onClick={() => setExpandedId(expanded ? undefined : quote.id)}>
        {expanded ? t.collapse : t.expand}
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
      </button>}
      <div className="daily-quote-credit" dir="ltr">
        <p className="daily-quote-attribution" lang="en"><a href={quoteSourceUrl(quote)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
          {quote.credit}
        </a></p>
        {selection?.event && <p className="daily-quote-event" dir="auto"><a href={selection.event.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{contentText(selection.event.labels, locale)}</a></p>}
        {licensed && <p className="daily-quote-license"><a href={quote.rightsEvidence.rightsUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">CC BY 4.0</a></p>}
      </div>
    </>}
  </section>;
}
