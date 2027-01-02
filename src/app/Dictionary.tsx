import { SingleLineField } from './SingleLineField';
import { messages } from '../locales';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMessageKey } from './useMessageKey';
import { liveQuery } from 'dexie';
import { dictionaryPrefix, normaliseTerm, rankDictionarySuggestions, suggestDictionary } from '../shared/dictionary';
import type { Locale } from '../shared/content';
import { OnlineLookup } from './OnlineLookup';
import { useBriefReferenceWait } from './useReferenceData';
import { removeSense, saveSense, savedSenseIds } from '../data/memory';
import { lookupLocalDictionary, communityDictionaryTerms } from '../data/communityInstall';
import { recordLookup } from '../data/lookupHistory';

type Result = Awaited<ReturnType<typeof lookupLocalDictionary>>;
const labels = messages('dictionary');

function revealActiveSuggestion(list: HTMLUListElement) {
  const option = list.querySelector<HTMLElement>('[aria-selected=true]');
  if (!option) return;
  // Arrow keys scroll the list without moving the focused input.
  const top = option.offsetTop, bottom = top + option.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export function Dictionary({ locale, online, profileId, initialQuery = '', disabled = false }: { locale: Locale; online: boolean; profileId: string; initialQuery?: string; disabled?: boolean }) {
  const t = labels[locale];
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useMessageKey({
    invalid: t.invalid, failed: t.failed, saveFailed: t.saveFailed,
    historyFailed: messages('lookupHistory_lookupHistoryCopy')[locale].saveFailed,
  });
  const [busy, setBusy] = useState(false);
  const animateResult = useRef(false);
  const [all, setAll] = useState(false);
  const [savedIds, setSavedIds] = useState<string[] | null>();
  const missing = result && !result.course.length && !result.community.length && !result.senses.length;
  const related = missing && result.suggestion ? [result.suggestion] : result?.alternatives;
  const resultReady = result && (!result.senses.length || savedIds !== undefined);
  const restoringTerm = useBriefReferenceWait(!!initialQuery && !animateResult.current && !error && !resultReady);
  const addedSense = useRef<string | undefined>(undefined);
  const [bookmarkStatus, setBookmarkStatus] = useState<'reading' | 'ready' | 'writing'>('reading');
  const writingBookmark = bookmarkStatus === 'writing';
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const builtInMatches = useRef<string[]>([]);
  const [communityTerms, setCommunityTerms] = useState<string[]>([]), [termsRequested, setTermsRequested] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeWord, setActiveWord] = useState<string>();
  const activeSuggestion = activeWord === undefined ? -1 : suggestions.indexOf(activeWord);
  const lookupId = useRef(0);
  const queryInput = useRef<HTMLTextAreaElement>(null);
  const suggestionList = useRef<HTMLUListElement>(null);
  const showSuggestions = suggestionsOpen && suggestions.length > 0;
  useEffect(() => () => { lookupId.current++; }, []);
  useEffect(() => { if (initialQuery && !disabled) void searchTerm(initialQuery, false); }, [initialQuery, disabled]);
  async function remember(term: string, request = lookupId.current) {
    try { await recordLookup(profileId, 'dictionary', term); }
    catch { if (request === lookupId.current) setError('historyFailed'); }
  }
  useEffect(() => {
    if (!result?.senses.length || writingBookmark) return;
    const request = lookupId.current;
    const ids = result.senses.map(sense => sense.id);
    // Dexie needs an async callback to track reads after bookmark ID normalization.
    const subscription = liveQuery(async () => savedSenseIds(profileId, ids)).subscribe({
      next: ids => { if (request === lookupId.current) { setSavedIds(ids); setBookmarkStatus('ready'); } },
      error: () => { if (request === lookupId.current) { setSavedIds(null); setError('saveFailed'); } },
    });
    return () => subscription.unsubscribe();
  }, [result, profileId, t.saveFailed, writingBookmark]);
  useEffect(() => {
    if (!termsRequested) return;
    const subscription = liveQuery(async () => communityDictionaryTerms(profileId)).subscribe({ next: setCommunityTerms, error: () => setCommunityTerms([]) });
    return () => subscription.unsubscribe();
  }, [termsRequested, profileId]);
  useEffect(() => {
    if (!suggestionsOpen || !dictionaryPrefix(query)) return;
    let live = true;
    const timer = window.setTimeout(() => {
      const local = rankDictionarySuggestions(query, communityTerms);
      const show = (builtIn: string[]) => {
        const ranked = local.length ? rankDictionarySuggestions(query, [...new Set([...local, ...builtIn])]) : builtIn;
        setSuggestions(ranked);
        setActiveWord(word => word && ranked.includes(word) ? word : undefined);
      };
      // A slow index download must not delay changes to installed dictionaries.
      show(rankDictionarySuggestions(query, builtInMatches.current));
      void suggestDictionary(query, () => live).catch(() => []).then(builtIn => {
        if (!live) return;
        builtInMatches.current = builtIn;
        show(builtIn);
      });
    }, 100);
    return () => { live = false; window.clearTimeout(timer); };
  }, [query, suggestionsOpen, communityTerms]);
  useLayoutEffect(() => {
    const field = queryInput.current, list = suggestionList.current;
    if (!showSuggestions || !field || !list) return;
    const header = document.querySelector('#root > header');
    const nav = document.querySelector('#root > .mobile-nav');
    const visual = window.visualViewport;
    const place = () => {
      const bounds = field.getBoundingClientRect();
      const top = Math.max(visual?.offsetTop ?? 0, header?.getBoundingClientRect().bottom ?? 0);
      const navBounds = nav?.getBoundingClientRect();
      const bottom = Math.min((visual?.offsetTop ?? 0) + (visual?.height ?? innerHeight), navBounds?.height ? navBounds.top : Infinity);
      const above = bounds.top - top - 8, below = bottom - bounds.bottom - 8;
      const openAbove = above > below && below < Math.min(3 * 44, list.scrollHeight);
      list.toggleAttribute('data-above', openAbove);
      list.style.setProperty('--suggestion-space', `${Math.max(0, openAbove ? above : below)}px`);
      revealActiveSuggestion(list);
    };
    place();
    const resize = new ResizeObserver(place);
    for (const element of [field, header, nav]) if (element) resize.observe(element);
    window.addEventListener('scroll', place);
    visual?.addEventListener('scroll', place);
    visual?.addEventListener('resize', place);
    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', place);
      visual?.removeEventListener('scroll', place);
      visual?.removeEventListener('resize', place);
    };
  }, [showSuggestions, suggestions.length]);
  useLayoutEffect(() => {
    if (showSuggestions && suggestionList.current) revealActiveSuggestion(suggestionList.current);
  }, [activeSuggestion, showSuggestions]);
  async function searchTerm(term: string, animate = true) {
    if (disabled) return;
    const id = ++lookupId.current;
    animateResult.current = animate;
    addedSense.current = undefined;
    setQuery(term); setSuggestionsOpen(false); setSuggestions([]); setActiveWord(undefined);
    setError(''); setResult(undefined); setAll(false); setSavedIds(undefined); setBookmarkStatus('reading');
    if (!normaliseTerm(term)) { setError('invalid'); return; }
    queryInput.current?.blur();
    setBusy(true);
    try {
      const found = await lookupLocalDictionary(profileId, term);
      if (id !== lookupId.current) return;
      setResult(found);
      await remember(found.term);
    } catch { if (id === lookupId.current) setError('failed'); }
    finally { if (id === lookupId.current) setBusy(false); }
  }
  async function toggle(id: string, term: string, definition: string) {
    if (disabled || !savedIds || bookmarkStatus !== 'ready') return;
    const saved = savedIds.includes(id);
    addedSense.current = saved ? undefined : id;
    const request = lookupId.current;
    setBookmarkStatus('writing'); setError('');
    try {
      if (saved) await removeSense(profileId, id);
      else await saveSense(profileId, id, term, definition);
    }
    catch { if (request === lookupId.current) setError('saveFailed'); }
    // Read a fresh snapshot before enabling the stars again, including after a failed write.
    finally { if (request === lookupId.current) setBookmarkStatus('reading'); }
  }
  const prefix = showSuggestions ? dictionaryPrefix(query) : '';
  return <section className="dictionary" aria-label={t.title} hidden={restoringTerm}>
    <div className="dictionary-heading"><h1>{t.title}</h1><a className="dictionary-bookmarks" href="/library/saved">{t.bookmarks}</a></div>
    <form autoComplete="off" onSubmit={event => { event.preventDefault(); void searchTerm(suggestions[activeSuggestion] ?? query); }} className="dictionary-search"><label htmlFor="dictionary-query">{t.search}</label><div className="dictionary-search-field"><SingleLineField pastedLineBreak=" " disabled={disabled} ref={queryInput} id="dictionary-query" submitOnEnter enterKeyHint="search" aria-autocomplete="list" aria-haspopup="listbox" aria-controls="dictionary-suggestions" aria-activedescendant={!suggestionsOpen || activeSuggestion < 0 ? undefined : `dictionary-suggestion-${activeSuggestion}`} aria-busy={busy} lang="en" value={query} onChange={event => {
      const next = event.target.value;
      animateResult.current = true;
      lookupId.current++; setBusy(false); setQuery(next); setResult(undefined); setError('');
      if (suggestionList.current) suggestionList.current.scrollTop = 0;
      setSuggestions(previous => rankDictionarySuggestions(next, previous)); setActiveWord(undefined); setSuggestionsOpen(true);
    }} onFocus={() => { setTermsRequested(true); setSuggestionsOpen(true); }} onBlur={event => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setSuggestionsOpen(false); setActiveWord(undefined); }} onKeyDown={event => { if (event.key === 'Escape') { setSuggestionsOpen(false); setActiveWord(undefined); } else if (suggestionsOpen && suggestions.length && event.key === 'ArrowDown') { event.preventDefault(); setActiveWord(suggestions[(activeSuggestion + 1) % suggestions.length]); } else if (suggestionsOpen && suggestions.length && event.key === 'ArrowUp') { event.preventDefault(); setActiveWord(suggestions[activeSuggestion < 0 ? suggestions.length - 1 : (activeSuggestion + suggestions.length - 1) % suggestions.length]); } }} maxLength={80}/><ul ref={suggestionList} id="dictionary-suggestions" className="dictionary-suggestions" role="listbox" aria-label={t.suggestions} data-open={showSuggestions} hidden={!suggestions.length} aria-hidden={!showSuggestions} inert={!showSuggestions}>{suggestions.map((word, index) => {
      const match = prefix && word.startsWith(prefix);
      return <li key={word} id={`dictionary-suggestion-${index}`} role="option" aria-label={word} aria-selected={index === activeSuggestion} onMouseDown={event => event.preventDefault()} onClick={() => void searchTerm(word)}><span lang="en" dir="ltr">{match ? <><strong>{word.slice(0, prefix.length)}</strong>{word.slice(prefix.length)}</> : word}</span></li>;
    })}</ul></div></form>
    <OnlineLookup query={query} locale={locale} online={online} onOpen={() => { if (!disabled && normaliseTerm(query)) void remember(query); }}/>
    {error && <p role="alert" className="error">{error}</p>}
    {resultReady && <div className="dictionary-results" data-nosnippet="" data-requested={animateResult.current || undefined} aria-live="polite"><h3 lang="en">{result.term}</h3>{result.matched !== result.term && <p>{t.lemma}: <span lang="en">{result.matched}</span></p>}
      {(missing || related?.length) && <div>{missing && <p>{t.missing}</p>}
        {related?.map(suggestion => <button key={suggestion} type="button" className="button" disabled={disabled} onClick={() => void searchTerm(suggestion)}>
          {messages('selectionDictionary')[locale].suggestion} <bdi lang="en">{suggestion}</bdi>?
        </button>)}</div>}
      {result.course.map(entry => <article key={entry.term + entry.definition}><p className="eyebrow">{t.course}</p><p lang="en">{entry.definition}</p><p className="muted" lang="en">{entry.example}</p></article>)}
      {result.community.map((entry, index) => <article key={`${entry.sourceId}:${entry.term}:${index}`}><p className="eyebrow">{t.community} · {entry.source}</p><p lang="en">{entry.definition}</p><p className="muted" lang="en">{entry.example}</p></article>)}
      {!!result.senses.length && <><p className="eyebrow">{result.course.length ? t.senses : t.source}</p>{result.senses.slice(0, all ? undefined : 6).map(sense => <article key={sense.id}><span className="muted" lang="en" dir="ltr">{sense.pos}</span><div className="sense-definition"><button className="sense-star" data-added={addedSense.current === sense.id || undefined} type="button" disabled={disabled || !savedIds} aria-disabled={disabled || !savedIds || bookmarkStatus !== 'ready'} aria-pressed={savedIds?.includes(sense.id) ?? false} aria-label={`${savedIds?.includes(sense.id) ? t.remove : t.save} ${sense.definition}`} title={savedIds?.includes(sense.id) ? t.remove : t.save} onClick={() => void toggle(sense.id, result.matched, sense.definition)}><span aria-hidden="true">{savedIds?.includes(sense.id) ? '★' : '☆'}</span></button><p lang="en">{sense.definition}</p></div>{sense.example && <p className="muted sense-example" lang="en">{sense.example}</p>}</article>)}{result.senses.length > 6 && !all && <button className="button" type="button" onClick={() => setAll(true)}>{t.more} ({result.senses.length})</button>}</>}
      
    </div>}
  </section>;
}
