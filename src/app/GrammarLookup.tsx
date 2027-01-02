import { referenceJson } from '../shared/referenceJson';
import { graphemePrefix } from '../shared/graphemes';
import { keyboardClick } from './cardInteraction';
import { SingleLineField } from './SingleLineField';
import { useBriefReferenceWait, useReferenceData } from './useReferenceData';
import { AnimatedDetails } from './AnimatedDetails';
import { labelText, messages } from '../locales';
import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { cambridgeGrammarUrl } from './onlineDictionaries';
import type { Locale } from '../shared/content';
import { recordLookup } from '../data/lookupHistory';

const translated = z.object({ 'zh-Hans': z.string().min(1), 'zh-Hant': z.string().min(1), en: z.string().min(1) }).strict();
const entrySchema = z.object({ id: z.string().min(1), title: translated, headword: z.string().min(1), question: translated, keywords: z.array(z.string()), summary: translated, usage: translated, pitfall: translated, examples: z.array(z.string().min(1)).min(2), pattern: z.string().min(1), example: z.string().min(1), contrast: z.string().min(1), related: z.array(z.string()) }).strict();
const referenceSchema = z.object({ reviewStatus: z.string(), entries: z.array(entrySchema).min(1) }).strict();
const overlayEntrySchema = z.object({ title: z.string().min(1), question: z.string().min(1), summary: z.string().min(1), usage: z.string().min(1), pitfall: z.string().min(1), keywords: z.array(z.string().min(1)).min(1) }).strict();
const overlaySchema = z.record(z.string().min(1), overlayEntrySchema);
type Entry = z.infer<typeof entrySchema>;
type Overlay = z.infer<typeof overlaySchema>;
type Prose = { title: string; question: string; summary: string; usage: string; pitfall: string };
const labels = messages('grammarLookup');
const initial = (headword: string) => headword.match(/[a-z]/i)?.[0].toUpperCase() ?? '#';
const bundled = (locale: Locale): locale is 'zh-Hans' | 'zh-Hant' | 'en' => locale === 'zh-Hans' || locale === 'zh-Hant' || locale === 'en';
// Match history whitespace while keeping catalogue field boundaries.
const searchKey = (value: string, locale: Locale) => value.normalize('NFKC').replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ').toLocaleLowerCase(locale);

/** Choose equal columns that fit, keeping each row's button count as close as the width allows. */
function grammarIndexColumns(count: number, width: number, minItem = 44, gap = 6) {
  if (count <= 1 || width <= 0) return 1;
  const max = Math.max(1, Math.min(count, Math.floor((width + gap) / (minItem + gap))));
  let best = max, bestScore = Infinity, bestShortfall = Infinity;
  for (let columns = 1; columns <= max; columns++) {
    const remainder = count % columns;
    const shortfall = remainder === 0 ? 0 : columns - remainder;
    const score = shortfall + (max - columns);
    if (score < bestScore || (score === bestScore && (shortfall < bestShortfall || (shortfall === bestShortfall && columns > best)))) {
      best = columns;
      bestScore = score;
      bestShortfall = shortfall;
    }
  }
  return best;
}


function proseFor(entry: Entry, locale: Locale, overlay: Overlay | null): { prose: Prose; lang: string } {
  const translated = overlay?.[entry.id];
  if (!bundled(locale) && translated) return { lang: locale, prose: translated };
  const lang = bundled(locale) ? locale : 'en';
  return { lang, prose: { title: entry.title[lang], question: entry.question[lang], summary: entry.summary[lang], usage: entry.usage[lang], pitfall: entry.pitfall[lang] } };
}

export function GrammarLookup({ locale, online, profileId, initialQuery = '', initialData, initialTranslation, disabled = false }: { locale: Locale; online: boolean; profileId: string; initialQuery?: string; initialData?: unknown; initialTranslation?: unknown; disabled?: boolean }) {
  const t = labels[locale];
  const reference = useReferenceData('/grammar/entries.json', referenceSchema, initialData);
  const entries = reference.data?.entries;
  const searchInput = useRef<HTMLTextAreaElement>(null);
  const initialOverlay = useMemo(() => initialTranslation === undefined ? undefined : overlaySchema.parse(initialTranslation), [initialTranslation]);
  const [translation, setTranslation] = useState<{ locale: Locale; overlay: Overlay | null }>();
  const translated = initialOverlay !== undefined ? { locale, overlay: initialOverlay } : translation?.locale === locale ? translation : undefined;
  const overlay = translated?.overlay ?? null;
  const hasOverlay = overlay !== null;
  const visibleEntries = bundled(locale) || translated ? entries : undefined;
  const restoringEntries = useBriefReferenceWait((initialData !== undefined || !!initialQuery) && !visibleEntries && !reference.failed);
  const [query, setQuery] = useState(() => graphemePrefix(initialQuery, 80).replace(/\p{Cs}$/u, ''));
  const pendingQuery = useRef(false);
  const [letter, setLetter] = useState('');
  const displayedQuery = useDeferredValue(query);
  const [destination, setDestination] = useState<{ headword: string; focus: boolean } | null>(() => initialQuery ? { headword: initialQuery, focus: false } : null);
  const [historyError, setHistoryError] = useState(false);
  const remember = useCallback(async (term: string) => {
    if (disabled || !term.trim()) return;
    try { await recordLookup(profileId, 'grammar', term); setHistoryError(false); }
    catch { setHistoryError(true); }
  }, [profileId, disabled]);
  function commitQuery() {
    pendingQuery.current = false;
    void remember(query);
  }
  const showRelated = useCallback((entry: Entry) => {
    pendingQuery.current = false;
    setQuery(entry.headword); setLetter('');
    setDestination({ headword: entry.headword, focus: true });
  }, []);
  useEffect(() => {
    if (bundled(locale) || initialTranslation !== undefined || hasOverlay) return;
    // Show the fallback while retrying on connectivity changes. Cached translations may also
    // work offline.
    const controller = new AbortController();
    void referenceJson(`/grammar/i18n/${locale}.json`, 'GRAMMAR_LOCALE_UNAVAILABLE', { signal: controller.signal })
      .then(value => overlaySchema.parse(value)).catch(() => null).then(overlay => {
        if (!controller.signal.aborted) setTranslation({ locale, overlay });
      });
    return () => controller.abort();
  }, [locale, initialTranslation, online, hasOverlay]);
  useEffect(() => {
    if (disabled || !destination || !visibleEntries || query !== displayedQuery) return;
    const entry = visibleEntries.find(item => item.headword === destination.headword);
    const detail = entry && document.getElementById(`grammar-${entry.id}`);
    if (detail instanceof HTMLDetailsElement) {
      if (detail.open) void remember(destination.headword);
      detail.open = true;
      if (destination.focus) detail.querySelector('summary')?.focus();
    }
    setDestination(null);
  }, [visibleEntries, destination, disabled, remember, query, displayedQuery]);
  const term = searchKey(displayedQuery, locale);
  const indexed = useMemo(() => visibleEntries?.map(entry => {
    const extra = overlay?.[entry.id];
    const fields = [entry.id, entry.headword, ...Object.values(entry.title), ...Object.values(entry.question),
      ...Object.values(entry.summary), ...Object.values(entry.usage), ...Object.values(entry.pitfall), ...entry.keywords,
      ...(extra ? [extra.title, extra.question, extra.summary, extra.usage, extra.pitfall, ...extra.keywords] : []),
      entry.pattern, entry.example, ...entry.examples, entry.contrast];
    // Normalize a whole entry in one pass while retaining field boundaries.
    return { entry, initial: initial(entry.headword), headword: searchKey(entry.headword, locale),
      terms: searchKey(fields.join('\0'), locale).split('\0') };
  }) ?? [], [visibleEntries, locale, overlay]);
  const matches = useMemo(() => {
    if (!term) return indexed.filter(item => !letter || item.initial === letter).map(item => item.entry);
    return indexed.filter(item => item.terms.some(value => value.includes(term)))
      .sort((a, b) => Number(b.headword === term) - Number(a.headword === term) || Number(b.headword.startsWith(term)) - Number(a.headword.startsWith(term))).map(item => item.entry);
  }, [indexed, term, letter]);
  // The input can paint immediately without reconciling the previous list again.
  const cards = useMemo(() => visibleEntries && matches.map(entry => <GrammarEntry key={entry.id}
    entry={entry} entries={visibleEntries} initialOpen={destination?.focus === false && destination.headword === entry.headword}
    locale={locale} overlay={overlay} onRemember={remember} onRelated={showRelated}/>),
  [visibleEntries,matches,destination,locale,overlay,remember,showRelated]);
  const letters = useMemo(() => [...new Set(indexed.map(item => item.initial))].sort(), [indexed]);
  const indexNav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = indexNav.current;
    if (!nav) return;
    const sample = nav.querySelector('button');
    let minItem = 44;
    if (sample) {
      const probe = sample.cloneNode(true) as HTMLButtonElement;
      probe.style.cssText = 'position:absolute;visibility:hidden;width:max-content;min-width:44px;min-height:0;padding:8px 4px';
      document.body.appendChild(probe);
      minItem = Math.max(44, probe.offsetWidth);
      probe.remove();
    }
    const apply = () => {
      if (nav.clientWidth <= 0) return;
      nav.style.setProperty('--grammar-index-columns', String(grammarIndexColumns(nav.childElementCount, nav.clientWidth, minItem)));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [letters, t.all]);
  return <section className="reference-page grammar-page" hidden={restoringEntries}><h1>{t.title}</h1>
    <label className="reference-search">{t.search}<SingleLineField pastedLineBreak=" " ref={searchInput} disabled={disabled} enterKeyHint="search" value={query}
      onChange={event => { pendingQuery.current = true; setDestination(null); setQuery(event.target.value); setLetter(''); }}
      onBlur={() => { if (pendingQuery.current) commitQuery(); }}
      onKeyDown={event => { if (event.key === 'Enter') commitQuery(); }} maxLength={80}/></label>
    <section className="online-lookup" aria-label={t.online}>
      <div className="online-lookup-links">{online ? <a href={cambridgeGrammarUrl(query)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={() => void remember(query)}>{t.online} <span aria-hidden="true">↗</span></a> : <span className="online-lookup-disabled" aria-disabled="true">{t.online} ↗</span>}</div>
      <p className="muted">{online ? t.privacy : t.offline}</p>
    </section>
    {!visibleEntries && !reference.failed && <p role="status">{t.loading}</p>}{reference.failed && <p role="alert" className="error">{t.failed} <button type="button" className="button" onClick={event => {
      if (keyboardClick(event.nativeEvent)) searchInput.current?.focus();
      reference.retry();
    }}>{messages('app')[locale].retry}</button></p>}
    {historyError && <p role="alert" className="error">{messages('lookupHistory_lookupHistoryCopy')[locale].saveFailed}</p>}
    {visibleEntries && <><nav className="grammar-index" ref={indexNav} aria-label={t.index}><button type="button" aria-pressed={!letter && !term} onClick={() => { setQuery(''); setLetter(''); }}>{t.all}</button>{letters.map(char => <button key={char} type="button" aria-pressed={letter === char && !term} onClick={() => { setQuery(''); setLetter(char); }}>{char}</button>)}</nav>{matches.length === 0 && <p>{t.none}</p>}<div className="grammar-results" aria-busy={displayedQuery !== query || undefined}>{cards}</div></>}
  </section>;
}

const GrammarEntry = memo(function GrammarEntry({ entry, entries, initialOpen, locale, overlay, onRemember, onRelated }: { entry: Entry; entries: Entry[]; initialOpen: boolean; locale: Locale; overlay: Overlay | null; onRemember: (term: string) => Promise<void>; onRelated: (entry: Entry) => void }) {
  const [initiallyOpen] = useState(initialOpen), [open, setOpen] = useState(initiallyOpen), t = labels[locale];
  const { prose, lang } = proseFor(entry, locale, overlay);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const pressOrigin = useRef<{ x: number; y: number } | undefined>(undefined);
  return <AnimatedDetails id={`grammar-${entry.id}`} open={initiallyOpen} onExpandedChange={expanded => { if (expanded) { setOpen(true); void onRemember(entry.headword); } }} onToggle={event => setOpen(event.currentTarget.open)} onClickCapture={event => {
    const origin = pressOrigin.current;
    pressOrigin.current = undefined;
    if (!origin || keyboardClick(event.nativeEvent) || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) <= 4) return;
    const selection = window.getSelection();
    const summary = event.target instanceof Element ? event.target.closest('summary') : null;
    if (selection?.isCollapsed === false && summary?.contains(selection.anchorNode)) event.preventDefault();
  }}><summary onPointerDown={event => { pressOrigin.current = { x: event.clientX, y: event.clientY }; }}><span><strong lang="en" dir="ltr">{entry.headword}</strong><small lang={lang} dir={dir}>{prose.question}</small></span></summary>{open && <div className="grammar-detail"><p><strong lang={locale}>{labelText(locale, t.answer)}</strong><span lang={lang} dir={dir}>{prose.summary}</span></p><div><strong lang={locale}>{labelText(locale, t.usage)}</strong>{prose.usage.split('\n\n').map((paragraph, index) => <p key={index} lang={lang} dir={dir}>{paragraph}</p>)}</div><p><strong lang={locale}>{labelText(locale, t.pattern)}</strong><span lang="en" dir="ltr">{entry.pattern}</span></p><div><strong lang={locale}>{t.examples}</strong><ul lang="en" dir="ltr">{entry.examples.map(example => <li key={example}>{example}</li>)}</ul></div><p><strong lang={locale}>{labelText(locale, t.pitfall)}</strong><span lang={lang} dir={dir}>{prose.pitfall}</span></p><p><strong lang={locale}>{labelText(locale, t.contrast)}</strong><span lang="en" dir="ltr">{entry.contrast}</span></p>{entry.related.length > 0 && <p className="muted">{labelText(locale, t.related)}{entry.related.map(id => { const related = entries.find(other => other.id === id); return related && <button className="grammar-related" key={id} type="button" onClick={() => onRelated(related)}>{related.headword}</button>; })}</p>}</div>}</AnimatedDetails>;
});
