import { liveQuery } from 'dexie';
import { useEffect, useMemo, useState } from 'react';
import { readAiCredentials } from '../../data/aiVault';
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
  const [preferences, setPreferences] = useState<ApiSettings | null>();
  const [loaded, setLoaded] = useState<{ profileId: string; credentials: Credential[] }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const failed = () => setError(true);
    const settings = liveQuery(() => readApiSettings(profileId)).subscribe({ next: value => setPreferences(value ?? null), error: failed });
    const credentials = liveQuery(() => readAiCredentials(profileId)).subscribe({
      next: credentials => setLoaded({ profileId, credentials }), error: failed,
    });
    return () => { settings.unsubscribe(); credentials.unsubscribe(); };
  }, [profileId, enabled]);
  const value = preferences?.profileId === profileId ? preferences : undefined;
  const credentials = loaded?.profileId === profileId ? loaded.credentials : noCredentials;
  const models = value?.models ?? noModels;
  const modelId = feature ? effectiveApiModel(value, feature) : value?.defaultModel;
  const available = useMemo(() => models.flatMap(model => {
    const credential = credentialFor(credentials, model);
    return credential ? [{ item: model, credential, id: writingModelIdentity(model) }] : [];
  }), [models, credentials]);
  const ready = error || (loaded?.profileId === profileId && (preferences === null || value !== undefined));
  return { ready, value, credentials, models, modelId, available, active: available.find(model => model.id === modelId), error };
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
