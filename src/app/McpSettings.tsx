import { useSyncExternalStore } from 'react';
import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { CopyField } from './CopyField';
import { SharingManagement } from './SharingManagement';
import { mcpEndpoint } from './api/mcpEndpoint';

const labels = messages('mcpSettings');
const subscribe = () => () => {};

export function McpSettings({ locale, accountId }: { locale: Locale; accountId?: number }) {
  const t = labels[locale];
  // The introduction is prerendered before the serving origin is known.
  const endpoint = useSyncExternalStore(subscribe, () => mcpEndpoint().href, () => '');
  return <>
    {endpoint && <CopyField text={endpoint} labels={t}/>}
    {accountId !== undefined && <SharingManagement key={accountId} locale={locale} accountId={accountId}/>}
  </>;
}
