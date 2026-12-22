import type { ReactNode } from 'react';
import type { Locale } from '../shared/locale';
import { copy } from './i18n';

// These destinations use the site's normal anchors, including browser Back,
// keyboard activation, modified clicks and the shared touch feedback.
type EntryProps = {
  href: '/settings/assistant' | '/settings/growth' | '/start';
  title: string;
  className: string;
  id?: string;
};
export function SettingsEntry({ href, title, className, id }: EntryProps) {
  return <a id={id} className={'settings-entry-link ' + className} href={href}>
    <span>{title}</span><span dir="ltr" aria-hidden="true">→</span>
  </a>;
}

export function SettingsHeading({ locale, title, api = false, children }: {
  locale: Locale; title: string; api?: boolean; children?: ReactNode;
}) {
  return <div className="settings-subheading">
    <a className="about-back back-button" href="/settings" aria-label={copy[locale].settings}><span dir="ltr" aria-hidden="true">←</span></a>
    <h1 dir={api ? 'ltr' : undefined}>{title}</h1>
    {children}
  </div>;
}

