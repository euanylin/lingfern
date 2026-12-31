import { useState, type ReactNode } from 'react';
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

const formats = new Map<Locale, { time: Intl.DateTimeFormat; date: Intl.DateTimeFormat }>();
function historyTime(timestamp: string, locale: Locale) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return date.toString();
  let format = formats.get(locale);
  if (!format) {
    const clock = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
    format = {
      time: new Intl.DateTimeFormat(locale, clock),
      date: new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', ...clock }),
    };
    formats.set(locale, format);
  }
  return date.toDateString() === new Date().toDateString()
    ? `${todayLabel[locale]} ${format.time.format(date)}` : format.date.format(date);
}

type Props = {
  title: string; english: boolean; timestamp: string; locale: Locale;
  label: string; panelId: string; open: boolean; toggle: () => void; children: ReactNode;
} & ({ href: string } | { busy: boolean; practice?: () => void });

export function HistoryHeading(props: Props) {
  const { title, english, timestamp, locale, label, panelId, open, toggle, children } = props;
  const time = historyTime(timestamp, locale);
  const content = <><span dir="auto" lang={english ? 'en' : undefined}>{title}</span><time dateTime={timestamp}>{time}</time></>;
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
