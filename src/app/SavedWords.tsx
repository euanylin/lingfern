import { compareTimestamps } from '../shared/timestamps';
import { openListDetails } from './AnimatedDetails';
import { MeasuredList } from './MeasuredList';
import { messages } from '../locales';
import { liveQuery } from 'dexie';
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Locale } from '../shared/content';
import { syncEvents, type Memory } from '../data/db';
import { removeSense, saveSense, projectMemories, type MemoryProblem } from '../data/memory';
import { copy } from './i18n';
import { lookupLabel, onlineDictionaries, onlineDictionaryUrl, type OnlineDictionaryId } from './onlineDictionaries';

const problemCopy = messages('savedWords_problemCopy');
const labels = messages('savedWords');
const dictionaryLabels = messages('dictionary');

type Word = Pick<Memory, 'memoryId' | 'term' | 'definition'>;
const Stars = createContext<{
  savedIds: Set<string>; added?: string; blocked: boolean; toggle: (word: Word, saved: boolean) => void;
} | null>(null);

function Star({ item, locale }: { item: Word; locale: Locale }) {
  const { savedIds, added, blocked, toggle } = useContext(Stars)!;
  const saved = savedIds.has(item.memoryId);
  const label = saved ? dictionaryLabels[locale].remove : dictionaryLabels[locale].save;
  return <button type="button" aria-disabled={blocked} className="sense-star" data-added={added === item.memoryId || undefined}
    aria-pressed={saved} aria-label={`${label} ${item.definition}`} title={label} onClick={() => toggle(item, saved)}>
    <span aria-hidden="true">{saved ? '★' : '☆'}</span>
  </button>;
}

// Background session checks must not republish the context to every star.
export const SavedWords = memo(function SavedWords({ locale, profileId, online, defaultId, entryPending, onEntryRead }: { locale: Locale; profileId: string; online: boolean; defaultId: OnlineDictionaryId; entryPending?: boolean; onEntryRead?: () => void }) {
  const t = labels[locale];
  const [items, setItems] = useState<Word[]>([]);
  const [savedIds, setSavedIds] = useState(() => new Set<string>());
  const [problems, setProblems] = useState<MemoryProblem[]>([]);
  const [readState, setReadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [readAttempt, setReadAttempt] = useState(0);
  const [writeFailed, setWriteFailed] = useState(false);
  const readRevision = useRef(0);
  const [added, setAdded] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  async function load() {
    const revision = ++readRevision.current;
    try {
      const result = await projectMemories(profileId);
      if (revision !== readRevision.current) return;
      setItems(previous => {
        // Keep row order and unchecked entries until the page is reopened or refreshed.
        const rows = new Map(previous.map(item => [item.memoryId, item]));
        let changed = false;
        for (const item of result.items.sort((a, b) => compareTimestamps(b.savedAt, a.savedAt))) {
          const current = rows.get(item.memoryId);
          if (current && current.term === item.term && current.definition === item.definition) continue;
          rows.set(item.memoryId, item);
          changed = true;
        }
        // A star toggle changes membership but leaves the measured text intact.
        return changed ? [...rows.values()] : previous;
      });
      setSavedIds(new Set(result.items.map(item => item.memoryId))); setProblems(result.problems);
      setReadState('ready');
    } catch { if (revision === readRevision.current) setReadState('failed'); }
    if (revision === readRevision.current) onEntryRead?.();
  }
  useEffect(() => {
    const observer = liveQuery(() => syncEvents.where('[profileId+type]').equals([profileId, 'saved_item']).count()).subscribe({
      next: () => { void load(); },
      error: () => { readRevision.current++; setReadState('failed'); onEntryRead?.(); },
    });
    return () => { readRevision.current++; observer.unsubscribe(); };
  }, [profileId, readAttempt, onEntryRead]);
  async function act(fn?: () => Promise<unknown>) {
    if (busy || readState !== 'ready') return;
    setBusy(true); setWriteFailed(false);
    try { await fn?.(); await load(); }
    catch { setWriteFailed(true); }
    finally { setBusy(false); }
  }
  const blocked = busy || readState !== 'ready';
  function toggle(item: Word, saved: boolean) {
    void act(() => {
      setAdded(saved ? undefined : item.memoryId);
      return saved ? removeSense(profileId, item.memoryId) : saveSense(profileId, item.memoryId, item.term, item.definition);
    });
  }
  // During a save only the stars change. Keep every disclosure and its measured height.
  const rows = useMemo(() => {
    const dictionary = onlineDictionaries.find(entry => entry.id === defaultId)!;
    return items.map(item => {
      const onlineLabel = lookupLabel(copy[locale].onlineLookupLink, dictionary.name, item.term);
      return <article key={item.memoryId} className="saved-word"><details {...openListDetails}>
        <summary className="saved-word-heading"><h2 lang="en" dir="ltr">{item.term}</h2><span className="saved-word-actions">
          {online ? <a className="saved-word-lookup" href={onlineDictionaryUrl(item.term, defaultId)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" title={onlineLabel} aria-label={onlineLabel}>{copy[locale].onlineLookup} ↗</a>
            : <span className="saved-word-lookup muted" aria-disabled="true">{copy[locale].onlineLookup} ↗</span>}
          <Star item={item} locale={locale}/>
        </span></summary>
        <div className="sense-definition"><p lang="en" dir="ltr">{item.definition}</p></div>
      </details></article>;
    });
  }, [items, online, defaultId, locale]);
  return <section className="saved-words"><h1 hidden={entryPending} ref={heading} tabIndex={-1}>{t.title}</h1>
    {readState === 'loading' && <p className="sr-only" role="status">{copy[locale].loading}</p>}
    {readState === 'failed' && <p role="alert" className="error">{copy[locale].readError} <button className="button" type="button" onClick={() => { heading.current?.focus(); setReadState('loading'); setReadAttempt(previous => previous + 1); }}>{copy[locale].retry}</button></p>}
    {writeFailed && <p role="alert" className="error">{t.failed}</p>}
    {readState === 'ready' && !items.length && !problems.length && <p>{t.empty}</p>}{!online && !!items.length && <p role="status" className="muted">{copy[locale].onlineLookupOffline}</p>}
    {problems.length > 0 && <section className="memory-problems" aria-live="polite"><ul>{problems.map(problem => <li key={problem.memoryId}><span>{items.find(item => item.memoryId === problem.memoryId)?.term ?? problem.memoryId}: {problemCopy[locale].dictionary}</span>
      <button className="button" type="button" disabled={blocked} onClick={() => void act(() => removeSense(profileId, problem.memoryId))}>{t.remove}</button></li>)}</ul><button className="button" type="button" disabled={blocked} onClick={() => void act()}>{problemCopy[locale].retry}</button></section>}
    {!!items.length && <Stars value={{ savedIds, added, blocked, toggle }}>
      <MeasuredList className="saved-words-list" groupClassName="saved-words-group" retainAdjacent>{rows}</MeasuredList>
    </Stars>}
  </section>;
});
