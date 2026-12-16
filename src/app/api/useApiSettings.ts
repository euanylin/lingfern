import { liveQuery } from 'dexie';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readApiConnection } from '../../data/aiVault';
import { writeApiSettings } from '../../data/apiSettings';
import { effectiveApiModel, type ApiFeature } from '../../shared/apiSettings';
import { legacyDeepSeekBaseUrl, normalizeBaseUrl, writingModelIdentity, type WritingModel, type WritingProvider } from '../../shared/writingAi';

export type Credential = { id: string; provider: WritingProvider; baseUrl?: string; key: string; label: string };

export function credentialFor(credentials: readonly Credential[], model?: WritingModel) {
  if (!model) return;
  const provider = model.provider === 'deepseek' ? 'custom' : model.provider;
  const base = model.provider === 'deepseek' ? legacyDeepSeekBaseUrl : model.baseUrl && normalizeBaseUrl(model.baseUrl);
  if (provider === 'custom' && !base) return;
  const matches = credentials.filter(item => (!model.credentialId || item.id === model.credentialId) && item.provider === provider &&
    (provider !== 'custom' || (item.baseUrl && normalizeBaseUrl(item.baseUrl) === base)));
  return matches.length === 1 ? matches[0] : undefined;
}

const noCredentials: Credential[] = [];
const noModels: WritingModel[] = [];
export const customLabel = (item: Credential) => item.label === item.key.slice(-4) ? '' : item.label;
export const credentialName = (item: Credential) => [customLabel(item), '····' + item.key.slice(-4)].filter(Boolean).join(' ');

export function useApiSettings(profileId: string, feature?: ApiFeature, enabled = true) {
  type Connection = Awaited<ReturnType<typeof readApiConnection>>;
  const [loaded, setLoaded] = useState<Connection & { generation: number }>();
  const [generation, refresh] = useState(0);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled) { setLoaded(undefined); return; }
    let live = true;
    const subscription = liveQuery(() => readApiConnection(profileId)).subscribe({
      next: state => { if (live) { setLoaded({ ...state, generation }); setError(false); } },
      error: () => { if (live) { setLoaded(undefined); setError(true); } },
    });
    return () => { live = false; subscription.unsubscribe(); };
  }, [profileId, enabled, generation]);
  const current = enabled && !error && loaded?.profileId === profileId;
  const value = current ? loaded.value : undefined;
  const credentials = current ? loaded.credentials : noCredentials;
  const models = value?.models ?? noModels;
  const modelId = feature ? effectiveApiModel(value, feature) : value?.defaultModel;
  const available = useMemo(() => models.flatMap(model => {
    const credential = credentialFor(credentials, model);
    return credential ? [{ item: model, credential, id: writingModelIdentity(model) }] : [];
  }), [models, credentials]);
  // A write can resolve before its live query and a reset can leave the
  // effective ID unchanged. Wait for a snapshot started after the commit.
  const switching = saving || current && loaded.generation !== generation;
  async function persistModel(id: string | undefined, next?: WritingModel[]) {
    if (writing.current || switching || !current) throw Error('API_CONFIG_CHANGED');
    writing.current = true;
    setSaving(true);
    try {
      if (next) await saveApiModels(profileId, models, next, id, feature);
      else await chooseApiModel(profileId, feature, id);
      refresh(previous => previous + 1);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  return { ready: error || current, switching, persistModel, value, credentials, models, modelId, available, active: available.find(model => model.id === modelId),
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
