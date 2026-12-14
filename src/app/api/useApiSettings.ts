import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { readAiCredentialState } from '../../data/aiVault';
import { readApiSettings, writeApiSettings } from '../../data/apiSettings';
import { effectiveApiModel, type ApiFeature, type ApiSettings } from '../../shared/apiSettings';
import { legacyDeepSeekBaseUrl, normalizeBaseUrl, writingModelIdentity, type WritingModel, type WritingProvider } from '../../shared/writingAi';

export type Credential = { id: string; provider: WritingProvider; baseUrl?: string; key: string; label: string };

export function credentialFor(credentials: readonly Credential[], model?: WritingModel) {
  if (!model) return;
  const provider = model.provider === 'deepseek' ? 'custom' : model.provider;
  const base = model.provider === 'deepseek' ? legacyDeepSeekBaseUrl : model.baseUrl;
  const matches = credentials.filter(item => (!model.credentialId || item.id === model.credentialId) && item.provider === provider &&
    (provider !== 'custom' || (item.baseUrl && base && normalizeBaseUrl(item.baseUrl) === normalizeBaseUrl(base))));
  return matches.length === 1 ? matches[0] : undefined;
}

const noCredentials: Credential[] = [];
const noModels: WritingModel[] = [];
export const customLabel = (item: Credential) => item.label === item.key.slice(-4) ? '' : item.label;
export const credentialName = (item: Credential) => [customLabel(item), '····' + item.key.slice(-4)].filter(Boolean).join(' ');

export function useApiSettings(profileId: string, feature?: ApiFeature, enabled = true) {
  const [preferences, setPreferences] = useState<{ profileId: string; value?: ApiSettings }>();
  const [loaded, setLoaded] = useState<{ profileId: string; credentials: Credential[]; unavailable: boolean }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    setPreferences(undefined);
    setLoaded(undefined);
    setError(false);
    if (!enabled) return;
    const failed = () => setError(true);
    const settings = liveQuery(() => readApiSettings(profileId)).subscribe({ next: value => setPreferences({ profileId, value }), error: failed });
    const credentials = liveQuery(() => readAiCredentialState(profileId)).subscribe({
      next: state => setLoaded({ profileId, ...state }), error: failed,
    });
    return () => { settings.unsubscribe(); credentials.unsubscribe(); };
  }, [profileId, enabled]);
  // Never send a request with a stale key after a failed or incomplete subscription.
  const current = enabled && !error && loaded?.profileId === profileId && preferences?.profileId === profileId;
  const value = current ? preferences.value : undefined;
  const credentials = current ? loaded.credentials : noCredentials;
  const models = value?.models ?? noModels;
  const modelId = feature ? effectiveApiModel(value, feature) : value?.defaultModel;
  const available = useMemo(() => models.flatMap(model => {
    const credential = credentialFor(credentials, model);
    return credential ? [{ item: model, credential, id: writingModelIdentity(model) }] : [];
  }), [models, credentials]);
  return { ready: error || current, value, credentials, models, modelId, available, active: available.find(model => model.id === modelId),
    error, unavailable: current && loaded.unavailable };
}

export function chooseApiModel(profileId: string, feature: ApiFeature | undefined, id: string | undefined) {
  return writeApiSettings(profileId, prior => {
    if (id !== undefined && !prior.models.some(item => writingModelIdentity(item) === id)) throw new Error('API_CONFIG_CHANGED');
    return feature
      ? { ...prior, choices: { ...prior.choices, [feature]: id } }
      : { ...prior, defaultModel: id };
  });
}

export function saveApiModels(profileId: string, expected: WritingModel[], models: WritingModel[], id: string | undefined, feature?: ApiFeature) {
  return writeApiSettings(profileId, prior => {
    if (JSON.stringify(prior.models) !== JSON.stringify(expected)) throw new Error('API_CONFIG_CHANGED');
    return feature
      ? { ...prior, models, defaultModel: prior.defaultModel ?? id, choices: { ...prior.choices, [feature]: id } }
      : { ...prior, models, defaultModel: id };
  });
}
