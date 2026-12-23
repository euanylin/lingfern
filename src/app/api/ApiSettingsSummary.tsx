import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { messages } from '../../locales';
import { agentLabel, effectiveApiModel, hasAgentAssignment } from '../../shared/apiSettings';
import { containsCredential } from '../../shared/assistant';
import type { Locale } from '../../shared/locale';
import { writingProviderLabel } from '../../shared/writingAi';
import { copy } from '../i18n';
import { McpSettings } from '../McpSettings';
import { SettingsEntry } from '../SettingsNavigation';
import { agentChoices, modelName } from './agent';
import { useAgentDiscovery } from './agentDiscovery';
import { apiCopy } from './copy';
import { AgentState } from './AgentState';
import { readSettingsSummary, type SettingsSummary } from './settingsSummary';
import './assistant-summary.css';

type Props = { profileId: string; locale: Locale; online: boolean; accountId?: number };
type Discovery = ReturnType<typeof useAgentDiscovery>;

function Overview({ summary, discovery, locale, online }: {
  summary: SettingsSummary; discovery: Discovery; locale: Locale; online: boolean;
}) {
  const labels = apiCopy[locale], words = labels.summary, t = messages('writing')[locale];
  const { providers, assignments, models } = summary;
  const agents = agentChoices(online && !discovery.failed ? discovery.session : undefined, discovery.group);
  const automatic = !assignments && !providers.length && discovery.session ? discovery.initialModel : undefined;
  const writing = effectiveApiModel(assignments, 'writing') ?? automatic;
  const reading = effectiveApiModel(assignments, 'reading') ?? automatic;
  const listening = effectiveApiModel(assignments, 'listening') ?? automatic;
  const override = reading !== writing && listening !== writing ? words.both
    : reading !== writing ? words.reading : listening !== writing ? words.listening : '';
  const model = models.find(item => item.id === writing);
  const source = providers.find(item => item.id === model?.keyId) ??
    (!writing && providers.length === 1 ? providers[0] : undefined);
  const provider = source && (source.name || (source.provider === 'custom' ? t.customProvider : writingProviderLabel[source.provider]));
  const agent = agents.find(item => item.id === writing);
  const name = agent ? modelName(agent.item) : agentLabel(writing) || model?.name;
  const checking = discovery.watching && !discovery.checked && !discovery.paused && !discovery.failed;
  function unavailable(id: string) {
    if (agentLabel(id)) return !checking && !agents.some(item => item.id === id);
    const saved = models.find(item => item.id === id);
    return !providers.some(item => item.id === saved?.keyId && !item.disabled);
  }
  const issue = summary.unavailable ? labels.unavailableKeys : source?.disabled ? t.keyDisabled
    : writing && unavailable(writing) ? (model && !source ? t.missingKey : words.unavailable)
    : [reading, listening].some(id => id && unavailable(id)) ? words.gradingUnavailable
    : writing && (!reading || !listening) ? words.gradingUnset : '';

  return <div className="assistant-overview">
    <div className="assistant-current">
      <span><bdi className="assistant-model">{!writing ? words.unassigned
        : name && !containsCredential(name) ? name : words.unavailable}</bdi>
        {provider && <bdi className="api-provider-list">{provider}</bdi>}
      </span>
      {discovery.watching && <AgentState discovery={discovery} online={online} locale={locale} compact/>}
    </div>
    {issue ? <p className="error" role="status">{issue}</p> : override && <p>{override}</p>}
  </div>;
}

export function ApiSettingsSummary({ profileId, locale, online, accountId }: Props) {
  const { assistant, error } = messages('writing')[locale];
  const [snapshot, setSummary] = useState<SettingsSummary>();
  const [failed, setFailed] = useState(false);
  const summary = !failed && snapshot?.profileId === profileId ? snapshot : undefined;
  const discovery = useAgentDiscovery(profileId, !!summary, hasAgentAssignment(summary?.assignments), true);

  useEffect(() => {
    const subscription = liveQuery(() => readSettingsSummary(profileId)).subscribe({
      next: value => { setSummary(value); setFailed(false); },
      error: () => setFailed(true),
    });
    return () => subscription.unsubscribe();
  }, [profileId]);

  const introduction = !!summary && !summary.unavailable && !summary.providers.length && !summary.models.length &&
    !discovery.watching;
  return <section className="api-settings-summary mcp-settings" id="mcp" aria-labelledby="api-settings-title">
    <h2 id="api-settings-title">
      <SettingsEntry className="settings-assistant-link" href="/settings/assistant" title={assistant}/>
    </h2>
    {introduction && <p className="muted">{messages('mcpSettings')[locale].description}</p>}
    {failed ? <p className="muted" role="status">{error}</p>
      : !summary ? <p className="sr-only" role="status">{copy[locale].loading}</p>
      : !introduction && <Overview summary={summary} discovery={discovery} online={online} locale={locale}/>}
    <McpSettings locale={locale} accountId={accountId}/>
  </section>;
}
