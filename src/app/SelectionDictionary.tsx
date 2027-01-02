import { isImeKey } from './ime';
import { messages } from '../locales';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { lookupLocalDictionary, type communityDictionary } from '../data/communityInstall';
import { type lookupDictionary, suggestDictionary } from '../shared/dictionary';
import type { Locale } from '../shared/content';
import { onlineDictionaryUrl, type OnlineDictionaryId } from './onlineDictionaries';

export type SelectedWord = { term: string; rect: { left: number; right: number; top: number; bottom: number }; x: number; y: number; input: 'mouse' | 'touch' };
type Entry = Awaited<ReturnType<typeof lookupDictionary>>;
type Community = Awaited<ReturnType<typeof communityDictionary>>;

const labels = messages('selectionDictionary');

export function SelectionDictionary({ selected, locale, profileId, online, defaultId, onLookup, onClose, lookupEnabled = true, actions }: { selected: SelectedWord; locale: Locale; profileId: string; online: boolean; defaultId: OnlineDictionaryId; onLookup: () => Promise<void>; onClose: () => void; lookupEnabled?: boolean; actions?: ReactNode }) {
  const t = labels[locale];
  const root = useRef<HTMLDivElement>(null);
  const [term, setTerm] = useState(selected.term);
  const [entry, setEntry] = useState<Entry>();
  const [community, setCommunity] = useState<Community>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [error, setError] = useState<'failed' | 'offline' | 'recordFailed'>();
  const [loading, setLoading] = useState(false);
  const open = !!entry || !!error;
  const [all, setAll] = useState(false);
  const [menuSize, setMenuSize] = useState({ width: 116, height: 52 });
  const request = useRef(0);
  useLayoutEffect(() => () => { request.current++; }, []);

  useLayoutEffect(() => {
    const element = root.current;
    if (open || !element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setMenuSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element, { box: 'border-box' });
    return () => observer.disconnect();
  }, [open]);

  useLayoutEffect(() => { if (open) root.current?.querySelector<HTMLButtonElement>('.selection-dictionary-heading button')?.focus({ preventScroll: true }); }, [open, term]);
  function dismiss(returnFocus = false) {
    onClose();
    if (returnFocus) document.querySelector<HTMLElement>('.reading-workspace')?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) onClose(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !isImeKey(event)) { event.preventDefault(); dismiss(true); } };
    const scroll = (event: Event) => { if (!(event.target instanceof Node && root.current?.contains(event.target))) onClose(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', onClose);
    const viewport = innerWidth < 1200 ? window.visualViewport : undefined;
    viewport?.addEventListener('scroll', onClose); viewport?.addEventListener('resize', onClose);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', onClose); viewport?.removeEventListener('scroll', onClose); viewport?.removeEventListener('resize', onClose); };
  }, [onClose]);

  async function lookup(term: string) {
    if (!lookupEnabled || loading) return;
    const token = ++request.current;
    // Keep the current result visible while loading the entry and suggestions.
    setLoading(true);
    try {
      const result = await lookupLocalDictionary(profileId, term).catch(() => undefined);
      // A closed popup must not mark a later question as assisted.
      if (token !== request.current) return;
      if (result || online) await onLookup();
      if (token !== request.current) return;
      if (!result) {
        setEntry(undefined);
        setError(online ? 'failed' : 'offline');
        return;
      }
      const { community: local, ...found } = result;
      const related = found.suggestion ? [found.suggestion] : [];
      const suggestions = !local.length && !found.course.length && !found.senses.length
        ? [...new Set([...related, ...await suggestDictionary(term, () => token === request.current).catch(() => [])])].filter(word => word !== term).slice(0, 3)
        : found.alternatives ?? [];
      if (token === request.current) {
        setEntry(found); setCommunity(local); setSuggestions(suggestions); setError(undefined);
      }
    } catch {
      if (token === request.current) {
        setEntry(undefined);
        setError('recordFailed');
      }
    } finally {
      if (token === request.current) { setTerm(term); setAll(false); setLoading(false); }
    }
  }

  const viewport = window.visualViewport;
  const viewportLeft = viewport?.offsetLeft ?? 0, viewportTop = viewport?.offsetTop ?? 0;
  const viewportWidth = viewport?.width ?? window.innerWidth, viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
  // Pinch zoom pans a smaller visible viewport inside the layout viewport.
  const width = Math.min(380, viewportWidth - 24);
  const left = Math.max(viewportLeft + 12, Math.min(selected.rect.left, viewportLeft + viewportWidth - width - 12));
  const tip = Math.max(24, Math.min(width - 24, (selected.rect.left + selected.rect.right) / 2 - left - 7));
  const below = viewportBottom - selected.rect.bottom >= selected.rect.top - viewportTop;
  const spaceBySelection = (below ? viewportBottom - selected.rect.bottom : selected.rect.top - viewportTop) - 26;
  const useViewport = spaceBySelection < 160 || selected.rect.top >= viewportBottom || selected.rect.bottom <= viewportTop;
  const availableHeight = useViewport ? viewportBottom - viewportTop - 26 : spaceBySelection;
  const edge = useViewport ? { bottom: window.innerHeight - viewportBottom + 12 }
    : below ? { top: selected.rect.bottom + 14 } : { bottom: window.innerHeight - selected.rect.top + 14 };
  const popupStyle: CSSProperties & { '--lookup-tip-x': string; '--lookup-height': string } = { left, width, '--lookup-height': `${availableHeight}px`, '--lookup-tip-x': `${tip}px`, ...edge };
  const menuBelow = viewportBottom - selected.rect.bottom >= menuSize.height + 10;
  return <div ref={root} className={open ? 'selection-dictionary' : 'selection-dictionary-menu'} data-placement={useViewport && open ? 'viewport' : below ? 'below' : 'above'} data-input={selected.input} style={open ? popupStyle : { left: Math.max(viewportLeft + 8, Math.min(selected.x - menuSize.width / 2, viewportLeft + viewportWidth - menuSize.width - 8)), top: Math.max(viewportTop + 8, Math.min(menuBelow ? selected.rect.bottom + 10 : selected.rect.top - menuSize.height - 10, viewportBottom - menuSize.height - 8)), maxWidth: `${viewportWidth - 16}px`, maxHeight: `${Math.max(44, viewportBottom - viewportTop - 16)}px`, overflowY: 'auto' }}>
    {!open ? <>{lookupEnabled && <button type="button" aria-busy={loading || undefined} onMouseDown={event => event.preventDefault()} onClick={() => void lookup(selected.term)}>
      {t.lookup}
    </button>}{actions}</> : <section role="dialog" aria-modal="false" aria-label={`${t.lookup}: ${term}`}>
      <div className="selection-dictionary-heading"><h2 lang="en">{term}</h2><button type="button" aria-label={t.close} onClick={() => dismiss(true)}>×</button></div>
      <div className="selection-dictionary-body" aria-live="polite">
        {loading && <p className="sr-only" role="status">{t.loading}</p>}
        {error && <p role="alert">{error === 'recordFailed' ? t.recordFailed : t.failed} <button type="button" disabled={loading} onClick={() => void lookup(term)}>{messages('app')[locale].retry}</button></p>}
        {entry && <>{entry.matched !== entry.term && <p className="muted">{t.base}: <span lang="en">{entry.matched}</span></p>}
          {!entry.course.length && !community.length && !entry.senses.length && <p>{t.missing}</p>}
          {suggestions.map(word => <button className="selection-dictionary-suggestion" key={word} type="button" onClick={() => void lookup(word)}>{t.suggestion} <bdi lang="en">{word}</bdi>?</button>)}
          {entry.course.map((sense, i) => <article key={`${sense.term}-${i}`}><small>{t.course}</small><p lang="en">{sense.definition}</p><p className="muted" lang="en">{sense.example}</p></article>)}
          {community.map((sense, i) => <article key={`${sense.sourceId}-${i}`}><small>{t.community} · {sense.source}</small><p lang="en">{sense.definition}</p><p className="muted" lang="en">{sense.example}</p></article>)}
          {entry.senses.length > 0 && <><small>{t.source}</small>{entry.senses.slice(0, all ? undefined : 2).map(sense => <article key={sense.id}><small lang="en">{sense.pos}</small><p lang="en">{sense.definition}</p>{sense.example && <p className="muted" lang="en">{sense.example}</p>}</article>)}{entry.senses.length > 2 && !all && <button className="selection-dictionary-more" type="button" onClick={() => setAll(true)}>{t.more} ({entry.senses.length})</button>}</>}
        </>}
      </div>
      {(entry || error === 'failed' || !online) && (online ? <a className="selection-dictionary-online" href={onlineDictionaryUrl(term, defaultId)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t.online}</a> : <p className="selection-dictionary-online muted">{t.offline}</p>)}
    </section>}
  </div>;
}
