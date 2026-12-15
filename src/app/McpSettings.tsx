import { messages } from '../locales';
import type { Locale } from '../shared/content';
import { CopyField } from './CopyField';
import { SharingManagement } from './SharingManagement';

const labels = messages('mcpSettings');
export function McpSettings({ locale, accountId }: { locale: Locale; accountId?: number }) {
  const t = labels[locale];
  return <section className="mcp-settings" id="mcp">
    <h2>MCP</h2>
    <p className="muted">{t.description}</p>
    <CopyField text="https://lingfern.com/mcp" labels={t}/>
    {accountId !== undefined && <SharingManagement key={accountId} locale={locale} accountId={accountId}/>}
  </section>;
}
