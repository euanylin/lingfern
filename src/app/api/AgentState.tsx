import { messages } from '../../locales';
import { containsCredential } from '../../shared/assistant';
import type { Locale } from '../../shared/locale';
import { copy } from '../i18n';
import type { useAgentDiscovery } from './agentDiscovery';
import { apiCopy } from './copy';
import './agent-state.css';

type Discovery = ReturnType<typeof useAgentDiscovery>;

export function AgentState({ discovery, locale, online, compact = false }: {
  discovery: Discovery; locale: Locale; online: boolean; compact?: boolean;
}) {
  const t = messages('writing')[locale], words = apiCopy[locale].summary;
  const { session, paused, failed, checked, waiting, channels, authorized } = discovery;
  const connected = !!session && online && !failed;
  const status = !online ? copy[locale].offline : paused ? words.paused : failed ? words.checkFailed
    : !checked ? words.checking : connected ? t.connected : waiting ? t.agentWaiting
    : channels.length ? words.pickAgent : authorized ? t.agentMissing : words.disconnected;
  const client = connected && !containsCredential(session.name) ? session.name : '';
  const count = session && words.modelCount.replace('{count}', new Intl.NumberFormat(locale).format(session.models.length));
  return <span className="assistant-agent-state" data-connected={connected} role="status">
    {compact && <bdi>{client || t.agentTitle} · </bdi>}
    {status}{!compact && connected && ' · ' + count}
  </span>;
}
