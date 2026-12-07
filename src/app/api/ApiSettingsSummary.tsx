import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { readAiCredentials } from '../../data/aiVault';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { type WritingProvider, writingProviderLabel } from '../../shared/writingAi';
import { copy } from '../i18n';
import { apiCopy } from './copy';
import { customLabel } from './useApiSettings';

type ProviderSummary = { id: string; name: string; provider: WritingProvider };

export function ApiSettingsSummary({ profileId, locale }: { profileId: string; locale: Locale }) {
  const labels = apiCopy[locale];
  const { customProvider, error } = messages('writing')[locale];
  const [providers, setProviders] = useState<ProviderSummary[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const subscription = liveQuery(async () => (await readAiCredentials(profileId)).map(item => ({
      id: item.id, provider: item.provider, name: customLabel(item) || (item.baseUrl ? new URL(item.baseUrl).hostname : ''),
    }))).subscribe({
      next: setProviders,
      error: () => setFailed(true),
    });
    return () => subscription.unsubscribe();
  }, [profileId]);

  return <section className="api-settings-summary" aria-labelledby="api-settings-title">
    <h2 id="api-settings-title">
      <a className="settings-api-link" href="/settings/api"><span>API</span><span dir="ltr" aria-hidden="true">→</span></a>
    </h2>
    {failed ? <p className="muted" role="status">{error}</p>
      : !providers ? <p className="sr-only" role="status">{copy[locale].loading}</p>
      : providers.length === 0 ? <p className="muted">{labels.noProviders}</p>
      : <ul className="api-provider-list" aria-label={labels.credentials}>
        {providers.map(({ id, name, provider }) => {
          const protocol = provider === 'custom' ? customProvider : writingProviderLabel[provider];
          return <li key={id}>
            <bdi>{name || protocol}</bdi>
            {name && <small>{protocol}</small>}
          </li>;
        })}
      </ul>}
  </section>;
}
