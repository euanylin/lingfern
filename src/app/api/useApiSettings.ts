import { liveQuery } from 'dexie';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { readApiConnection } from '../../data/aiVault';
import { writeApiSettings } from '../../data/apiSettings';
import { duplicateLabels, visibleName } from '../duplicateLabels';
import { useAgentDiscovery } from './agentDiscovery';
import { agentChoices, modelLabel, modelName, type AgentCredential } from './agent';
import { agentLabel, effectiveApiModel, hasAgentAssignment, type ApiFeature } from '../../shared/apiSettings';
import { writingModelIdentity, writingProviderLabel, type WritingModel } from '../../shared/writingAi';
import { credentialFor, type Credential } from './credentials';
export { credentialFor, type Credential } from './credentials';

export type StoredCredential = Credential & { revision: string };
const noCredentials: StoredCredential[] = [];
const noModels: WritingModel[] = [];
export const customLabel = (item: Credential) => item.label === item.key.slice(-4) || item.label==='••••' ? '' : item.label;
export const credentialSuffix = (item: Credential) => '····' + (item.key.length>4?item.key.slice(-4):'');
export const credentialName = (item: Credential|AgentCredential) => item.provider==='mcp' ? ['MCP',item.client].filter(Boolean).join(' · ') : [customLabel(item), credentialSuffix(item)].filter(Boolean).join(' ');

type Choice = { id: string; item: WritingModel; credential: Credential } | ReturnType<typeof agentChoices>[number];

function repeated(names: string[]) {
  const seen = new Set<string>(), duplicates = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return duplicates;
}

export function credentialLabels(credentials: Credential[]) {
  const collisions = repeated(credentials.map(item => visibleName(credentialName(item))));
  const options = credentials.map(item => {
    let label = credentialName(item);
    if (collisions.has(visibleName(label))) {
      // Only the host is needed to tell gateways apart.
      label += ' · ' + (item.baseUrl ? new URL(item.baseUrl).host : writingProviderLabel[item.provider]);
    }
    return { value: item.id, label };
  });
  return new Map(duplicateLabels(options, 'en').map(row => [row.value, { name: row.label + (row.detail ?? ''), suffix: row.detail }]));
}

// Number keys across the whole profile, even when only some offer this model.
export function modelOptions(choices: Choice[], credentials: Credential[]) {
  const keys = credentialLabels(credentials);
  const names = choices.map(({ item }) => modelName(item));
  const visible = names.map(visibleName);
  const shared = repeated(visible);
  const agents = repeated(visible.filter((_, index) => choices[index].item.provider === 'mcp'));
  const labels = choices.map(({ item, credential, id }, index) => {
    const key = credential.provider === 'mcp' ? credentialName(credential) : keys.get(credential.id)?.name ?? credentialName(credential);
    const label = item.provider === 'mcp' ? modelLabel(item, credential, agents.has(visible[index])) : item.model + ' · ' + key;
    return { value: id, label, key };
  });
  return duplicateLabels(labels, 'en').map(({ value, label, detail, key }, index) => {
    const choice = choices[index], name = names[index];
    const full = label + (detail ?? '');
    const compact = choice.item.provider !== 'mcp' && !shared.has(visible[index]) ? name : full;
    const displayName = choice.item.provider === 'mcp' && agents.has(visible[index]) ? full : name;
    const displayDetail = choice.item.provider === 'mcp' ? key : key + (detail ?? '');
    return { ...choice, option: { value, label: full }, compact, displayName, displayDetail };
  });
}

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
  const savedAgent = hasAgentAssignment(value);
  const discovery = useAgentDiscovery(profileId, current, savedAgent);
  const session = discovery.session;
  // A lone, already running client can serve an unconfigured profile without
  // changing saved preferences just because a settings page was opened.
  const automatic = !value && !credentials.length && session ? discovery.initialModel : undefined;
  const modelId = (feature ? effectiveApiModel(value, feature) : value?.defaultModel) ?? automatic;
  const available = useMemo(() => modelOptions([...models.flatMap(model => {
    const credential = credentialFor(credentials, model);
    return credential ? [{ item: model, credential, id: writingModelIdentity(model) }] : [];
  }), ...agentChoices(current ? session : undefined,discovery.group)], credentials), [models,credentials,current,session,discovery.group]);
  // Wait for a post-commit snapshot. Writes can beat live queries, and resets may retain the
  // same ID.
  const switching = saving || current && loaded.generation !== generation;
  async function persistModel(id: string | undefined, next?: WritingModel[], all=false) {
    if (writing.current || switching || !current) throw Error('API_CONFIG_CHANGED');
    writing.current = true;
    setSaving(true);
    try {
      if (next) await saveApiModels(profileId, models, next, id, feature);
      else await chooseApiModel(profileId, feature, id, all?'all':'picker', automatic);
      refresh(previous => previous + 1);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  const secrets = credentials.map(item=>item.key);
  if (session) secrets.push(session.id);
  if (discovery.group) secrets.push(discovery.group);
  // Fast requests can consume extra quota. Scope opt-in to this open assistant and recipient.
  const active=available.find(model=>model.id===modelId);
  const connection=active?.credential.provider==='mcp' ? discovery.clientToken
    : current && active ? loaded.keyRevisions.get(active.credential.id) : undefined;
  const [fast,setFast]=useState(false);
  useLayoutEffect(()=>setFast(false),[profileId,feature,active?.id,active?.credential.key,active?.credential.baseUrl,active?.credential.apiMode,active?.credential.authHeader,active?.item.fast]);
  const findingAgent=!!agentLabel(modelId) && !discovery.checked && !discovery.paused && !discovery.failed && navigator.onLine;
  return { session, discovery, feature, automatic, secrets, ready: error || current && !findingAgent, switching, persistModel, value, credentials, models, modelId, available, active,
    recipient:active && connection ? {model:active.id,connection} : undefined,
    fast:!!active?.item.fast && fast, setFast,
    error, unavailable: current && loaded.unavailable };
}

export function chooseApiModel(profileId: string, feature: ApiFeature | undefined, id: string | undefined,
  source:'assignment'|'picker'|'all'='assignment', automatic?:string) {
  return writeApiSettings(profileId, prior => {
    if (id !== undefined && !agentLabel(id) && !prior.models.some(item => writingModelIdentity(item) === id)) throw new Error('API_CONFIG_CHANGED');
    if (source==='all' && agentLabel(id)) return {...prior,defaultModel:id,choices:{}};
    // When the user first saves an override, retain the live default for
    // the other features. Discovery alone leaves the profile untouched.
    const defaultModel = prior.defaultModel ?? automatic;
    // The first external model chosen inside an assistant supplies the same
    // fallback as the first API model. Explicit feature assignments stay local.
    if (source==='picker' && feature && !defaultModel && agentLabel(id)) {
      const choices={...prior.choices};
      delete choices[feature];
      return {...prior,defaultModel:id,choices};
    }
    return feature
      ? { ...prior, defaultModel, choices: { ...prior.choices, [feature]: id } }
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
