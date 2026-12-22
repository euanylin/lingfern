import { legacyDeepSeekBaseUrl, normalizeBaseUrl, type ProtocolOptions, type WritingModel, type WritingProvider } from '../../shared/writingAi';

export type Credential = ProtocolOptions & { id: string; disabled?:true; provider: WritingProvider; baseUrl?: string; key: string; label: string };

export function boundCredential(credentials: readonly Credential[], model?: WritingModel) {
  if (!model) return;
  const provider = model.provider === 'deepseek' ? 'custom' : model.provider;
  const base = model.provider === 'deepseek' ? legacyDeepSeekBaseUrl : model.baseUrl && normalizeBaseUrl(model.baseUrl);
  if (provider === 'custom' && !base) return;
  const matches = credentials.filter(item => (!model.credentialId || item.id === model.credentialId) && item.provider === provider &&
    (provider !== 'custom' || (item.baseUrl && normalizeBaseUrl(item.baseUrl) === base)));
  return matches.length === 1 ? matches[0] : undefined;
}

// Resolve the identity before checking its state. Disabling one of two keys
// must never redirect an ambiguous legacy assignment to the remaining key.
export function credentialFor(credentials: readonly Credential[], model?: WritingModel) {
  const match = boundCredential(credentials,model);
  return match?.disabled ? undefined : match;
}
