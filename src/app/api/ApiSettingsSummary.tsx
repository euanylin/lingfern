import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { readAiCredentialState } from '../../data/aiVault';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { type WritingProvider, writingProviderLabel } from '../../shared/writingAi';
import { copy } from '../i18n';
import { SettingsEntry } from '../SettingsNavigation';
import { apiCopy } from './copy';
import { customLabel } from './useApiSettings';

type ProviderSummary = { id: string; name: string; provider: WritingProvider };

export function ApiSettingsSummary({ profileId, locale }: { profileId: string; locale: Locale }) {
  const labels = apiCopy[locale];
  const { customProvider, error } = messages('writing')[locale];
  const [summary, setSummary] = useState<{ providers: ProviderSummary[]; unavailable: boolean }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const subscription = liveQuery(async () => {
      const { credentials, unavailable } = await readAiCredentialState(profileId);
      const providers = credentials.map(item => ({
        id: item.id, provider: item.provider, name: customLabel(item) || (item.baseUrl ? new URL(item.baseUrl).hostname : ''),
      }));
      return { providers, unavailable };
    }).subscribe({
      next: setSummary,
      error: () => setFailed(true),
    });
    return () => subscription.unsubscribe();
  }, [profileId]);

  return <section className="api-settings-summary" aria-labelledby="api-settings-title">
    <h2 id="api-settings-title">
      <SettingsEntry className="settings-api-link" href="/settings/api" title="API"/>
    </h2>
    {failed ? <p className="muted" role="status">{error}</p>
      : !summary ? <p className="sr-only" role="status">{copy[locale].loading}</p>
      : summary.providers.length === 0 ? !summary.unavailable && <p className="muted">{labels.noProviders}</p>
      : <ul className="api-provider-list" aria-label={labels.credentials}>
        {summary.providers.map(({ id, name, provider }) => {
          const protocol = provider === 'custom' ? customProvider : writingProviderLabel[provider];
          return <li key={id}>
            <bdi>{name || protocol}</bdi>
            {name && <small>{protocol}</small>}
          </li>;
        })}
      </ul>}
    {!failed && summary?.unavailable && <p role="status" className="muted">{labels.unavailableKeys}</p>}
  </section>;
}
