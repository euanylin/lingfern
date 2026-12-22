import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { CopyField } from './CopyField';
import { SharingManagement } from './SharingManagement';
import { mcpEndpoint } from './api/mcpEndpoint';

const labels = messages('mcpSettings');
export function McpSettings({ locale, accountId }: { locale: Locale; accountId?: number }) {
  const t = labels[locale];
  return <>
    <CopyField text={mcpEndpoint().href} labels={t}/>
    {accountId !== undefined && <SharingManagement key={accountId} locale={locale} accountId={accountId}/>}
  </>;
}
