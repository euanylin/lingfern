import type { ReactNode } from 'react';
import { messages } from '../locales';
import type { Locale } from '../shared/content';

type Props = {
  title: string; english: boolean; timestamp: string; locale: Locale;
  label: string; panelId: string; open: boolean; toggle: () => void; children: ReactNode;
} & ({ href: string } | { busy: boolean; practice?: () => void });

export function HistoryHeading(props: Props) {
  const { title, english, timestamp, locale, label, panelId, open, toggle, children } = props;
  const date = new Date(timestamp);
  const time = date.toDateString() === new Date().toDateString()
    ? `${messages('practiceCard_today')[locale]} ${date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`
    : date.toLocaleString(locale, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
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
