import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { localCalendar, useLocalCalendar } from './useLocalCalendar';
import { messages } from '../locales';
import type { Locale } from '../shared/content';

const todayLabel = messages('practiceCard_today');
// Only the toggled row renders. Keep its last choice if a refresh moves it
// across a block boundary and React has to mount it under another parent.
export function useHistoryDisclosure(expanded: Set<string>, id: string) {
  const [open, setOpen] = useState(() => expanded.has(id));
  function toggle() {
    if (open) expanded.delete(id); else expanded.add(id);
    setOpen(!open);
  }
  // Keep the original record key, but expose one unambiguous ARIA target.
  return { open, toggle, panelId: id.replace(/[%\s]/g, encodeURIComponent) };
}

function historyDates(locale: Locale, { day, timeZone }: ReturnType<typeof localCalendar>) {
  const clock = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone } as const;
  const time = new Intl.DateTimeFormat(locale, clock);
  const dateFormat = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', ...clock });
  const format = (date: Date, full = false) => {
    if (full) return date.toLocaleString(locale, { timeZone });
    if (!Number.isFinite(date.getTime())) return date.toString();
    return date.toDateString() === day ? `${todayLabel[locale]} ${time.format(date)}` : dateFormat.format(date);
  };
  return { dateFormat, format };
}

export function useHistoryDates(locale: Locale) {
  const calendar = useLocalCalendar();
  return useMemo(() => historyDates(locale, calendar), [locale, calendar]);
}

const DateLabel = createContext<ReturnType<typeof historyDates>['format'] | null>(null);

export function HistoryCalendar({ locale, children }: { locale: Locale; children: ReactNode }) {
  const { format } = useHistoryDates(locale);
  return <DateLabel value={format}>{children}</DateLabel>;
}

export function HistoryTime({ timestamp, locale, full }: { timestamp: string; locale: Locale; full?: boolean }) {
  const format = useContext(DateLabel) ?? historyDates(locale, localCalendar()).format;
  return <time dateTime={timestamp}>{format(new Date(timestamp), full)}</time>;
}

type Props = {
  title: string; english: boolean; timestamp: string; locale: Locale;
  label: string; panelId: string; open: boolean; toggle: () => void; children: ReactNode;
} & ({ href: string } | { busy: boolean; practice?: () => void });

export function HistoryHeading(props: Props) {
  const { title, english, timestamp, locale, label, panelId, open, toggle, children } = props;
  const content = <><span dir="auto" lang={english ? 'en' : undefined}>{title}</span><HistoryTime timestamp={timestamp} locale={locale}/></>;
  return <div className="history-entry-heading">
    {'href' in props
      ? <a className="history-entry-link" href={props.href} title={title}>{content}</a>
      : <button type="button" className="history-entry-link history-summary-label" title={title} aria-busy={props.busy} disabled={props.busy}
          aria-expanded={props.practice ? undefined : open} aria-controls={props.practice ? undefined : panelId} onClick={props.practice ?? toggle}>{content}</button>}
    <button className="history-records-toggle" type="button" title={label} aria-label={label} aria-expanded={open} aria-controls={panelId} onClick={toggle}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    {children}
  </div>;
}
