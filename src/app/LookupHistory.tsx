import { messages } from '../locales';
import { liveQuery } from 'dexie';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../shared/content';
import { treeJson } from '../shared/tree-diagram';
import { lookupHistoryUrl, readLookupHistory, removeLookup, type LookupRecord } from '../data/lookupHistory';
import { downloadTextFile } from './downloadTextFile';
import { copy } from './i18n';
import { DeleteHistory } from './DeleteHistory';

const lookupHistoryCopy = messages('lookupHistory_lookupHistoryCopy');

function TreeCopies({ copies, locale, dateFormat }: {
  copies: NonNullable<LookupRecord['copies']>; locale: Locale; dateFormat: Intl.DateTimeFormat;
}) {
  const [notice, setNotice] = useState<'jsonTooLarge' | 'exportFailed'>();
  const tree = messages('treeDiagram')[locale];
  return <details className="lookup-tree-copies">
    <summary>{lookupHistoryCopy[locale].treeCopies} ({copies.length})</summary>
    {copies.map(({ id, diagram, lookedUpAt }, i) => <button className="button" type="button" key={id} onClick={() => {
      try {
        const { text, tooLarge } = treeJson(diagram);
        const date = new Date(lookedUpAt).toISOString().slice(0, 19).replaceAll(':', '-');
        downloadTextFile(`tree-${date}Z-${i + 1}.json`, text, 'application/json');
        setNotice(tooLarge ? 'jsonTooLarge' : undefined);
      } catch { setNotice('exportFailed'); }
    }}>
      <bdi>{i + 1}. {dateFormat.format(new Date(lookedUpAt))}</bdi>
      <span>{tree.downloadTex} JSON</span>
    </button>)}
    {notice && <p role="alert" className="error">{tree[notice]}</p>}
  </details>;
}

export function LookupHistory({ locale, profileId, entryPending, onEntryRead }: { locale: Locale; profileId: string; entryPending?: boolean; onEntryRead?: () => void }) {
  const t = lookupHistoryCopy[locale];
  const [rows, setRows] = useState<LookupRecord[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const observer = liveQuery(() => readLookupHistory(profileId, undefined, true)).subscribe({ next(result) { setRows(result); setError(false); onEntryRead?.(); }, error() { setError(true); onEntryRead?.(); } });
    return () => observer.unsubscribe();
  }, [profileId, attempt, onEntryRead]);
  const today = new Date().toDateString();
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dateFormat = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return <section className="library-page lookup-history">
    {!entryPending && <><a className="records-back back-button" href="/library" aria-label={copy[locale].library}><span dir="ltr" aria-hidden="true">←</span></a><h1 ref={heading} tabIndex={-1}>{t.title}</h1></>}
    {error ? <p className="error" role="alert">{t.failed} <button className="button" type="button" onClick={() => { heading.current?.focus(); setError(false); setRows(undefined); setAttempt(previous => previous + 1); }}>{copy[locale].retry}</button></p> : !rows ? <p className="sr-only" role="status">{copy[locale].loading}</p> : !rows.length ? <p>{t.empty}</p> : <ul className="lookup-history-list">{rows.map(row => {
      const date = new Date(row.lookedUpAt);
      const lang = row.kind === 'tree' ? undefined : row.kind === 'ipa' ? 'und-fonipa' : 'en';
      return <li className="history" key={row.id}><a href={lookupHistoryUrl(row)}>
        {/* IPA history stores a symbol without a language or phonological analysis. */}
        <strong lang={lang} dir="ltr">{row.term}</strong>
        <time dateTime={row.lookedUpAt}>{date.toDateString() === today ? `${messages('practiceCard_today')[locale]} ${timeFormat.format(date)}` : dateFormat.format(date)}</time>
      </a>
      <DeleteHistory locale={locale} title={row.term} titleLang={lang} linked={row.copies && t.removeCopies}
        onDelete={() => removeLookup(profileId, row)}/>
      <span className="lookup-history-kind">{copy[locale][row.kind === 'dictionary' ? 'dictionaryEntry' : row.kind === 'tree' ? 'trees' : row.kind]}</span>
      {row.copies && <TreeCopies copies={row.copies} locale={locale} dateFormat={dateFormat}/>}
      </li>;
    })}</ul>}
  </section>;
}
