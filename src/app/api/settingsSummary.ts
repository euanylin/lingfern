import { readApiConnection } from '../../data/aiVault';
import { containsCredential } from '../../shared/assistant';
import { writingModelIdentity } from '../../shared/writingAi';
import { boundCredential } from './credentials';
import { customLabel } from './useApiSettings';

// The overview needs a display name, never the key, its suffix or an endpoint path.
export async function readSettingsSummary(profileId: string) {
  const {value, credentials, unavailable} = await readApiConnection(profileId);
  const keys = credentials.map(item => item.key);
  const safe = (name: string) => containsCredential(name, keys) ? '' : name;
  const providers = credentials.map(item => ({
    id: item.id, provider: item.provider, disabled: item.disabled,
    name: safe(customLabel(item)) || (item.baseUrl ? safe(new URL(item.baseUrl).hostname) : ''),
  }));
  const models = (value?.models ?? []).map(model => ({
    id: writingModelIdentity(model), name: safe(model.model),
    keyId: boundCredential(credentials, model)?.id,
  }));
  return {
    profileId, providers, models, unavailable,
    assignments: value && { defaultModel: value.defaultModel, choices: value.choices },
  };
}

export type SettingsSummary = Awaited<ReturnType<typeof readSettingsSummary>>;
