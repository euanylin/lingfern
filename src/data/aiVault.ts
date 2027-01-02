import { compareTimestamps } from '../shared/timestamps';
import Dexie from 'dexie';
import { db, syncClocks } from './db';
import { vaultIterations as iterations, vaultKeyLimit, aiVaultBlob, aiVaultPayload, aiVaultRecord, type AiVaultBlob, type AiVaultPayload, type AiVaultRecord } from '../shared/aiVault';
import { agentLabel, cleanApiSettings, type ApiSettings } from '../shared/apiSettings';
import { providerKey, writingModelIdentity, type ProtocolOptions } from '../shared/writingAi';

const records = db.table('aiVaultRecords');
const secrets = db.table('aiVaultSecrets');
const device = db.table('aiVaultDevice');
const api = db.table<ApiSettings, string>('apiSettings');

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const additional = encoder.encode('lingfern:ai-vault');

function encode(bytes: Uint8Array) { let text = ''; for (const byte of bytes) text += String.fromCharCode(byte); return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
function decode(value: string) { const text = atob(value.replaceAll('-', '+').replaceAll('_', '/')); return Uint8Array.from(text, character => character.charCodeAt(0)); }

// A non-extractable device key keeps stored secrets unreadable outside this browser origin.
async function deviceKey() {
  const stored = await device.get('device');
  if (stored?.key) return stored.key as CryptoKey;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return db.transaction('rw', device, async () => {
    const current = await device.get('device');
    if (current?.key) return current.key as CryptoKey;
    await device.add({ id: 'device', key });
    return key;
  });
}

function binding(profileId:string,row:Pick<AiVaultRecord,'id'|'provider'|'baseUrl'|'disabled'> & ProtocolOptions) {
  // Keep enabled records readable with their existing authenticated data.
  return encoder.encode(JSON.stringify(['lingfern:ai-vault',profileId,row.id,row.provider,row.baseUrl?.replace(/\/+$/,''),
    row.apiMode,row.authHeader,...(row.disabled ? ['disabled'] : [])]));
}

async function sealValue(value: string, key: CryptoKey, additionalData:Uint8Array<ArrayBuffer>) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, encoder.encode(value));
  return { bound:true, iv: encode(iv), data: encode(new Uint8Array(data)) };
}

async function openValue(sealed: { bound?:boolean;iv: string; data: string } | undefined, key: CryptoKey | undefined, context:Uint8Array<ArrayBuffer>) {
  if (!sealed || !key) throw new Error('AI_KEY_MISSING');
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(sealed.iv), additionalData: sealed.bound?context:additional }, key, decode(sealed.data));
  return decoder.decode(data);
}

async function passphraseKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, rounds: number, usage: KeyUsage[]) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, usage);
}

async function metadata(profileId: string) {
  const rows = await records.where('profileId').equals(profileId).toArray();
  const parsed = rows.map(row => aiVaultRecord.safeParse({
    id: row.id, provider: row.provider, label: row.label,disabled:row.disabled,apiMode:row.apiMode,authHeader:row.authHeader, ...(row.baseUrl ? { baseUrl: row.baseUrl } : {}),
    ...(row.model ? { model: row.model } : {}), createdAt: row.createdAt, updatedAt: row.updatedAt,
  }));
  const valid=parsed.flatMap(item=>item.success?[item.data]:[]).sort((a,b)=>compareTimestamps(b.updatedAt, a.updatedAt));
  return { rows:valid, invalid:valid.length!==rows.length };
}

export async function listAiKeys(profileId: string): Promise<AiVaultRecord[]> {
  return (await metadata(profileId)).rows;
}

type KeyInput = ProtocolOptions & Pick<AiVaultRecord, 'id' | 'provider' | 'label' | 'baseUrl' | 'model' | 'disabled'> & { key: string };

// Replacements change the IV. A label-only edit keeps the sealed value intact.
function editRevision(row: Pick<AiVaultRecord, 'id' | 'label'>, iv: string) {
  return JSON.stringify([row.id, row.label, iv]);
}

function checkRevision(row: AiVaultRecord | undefined, sealed: { iv: string } | undefined, expected: string) {
  if (!row || !sealed || editRevision(row, sealed.iv) !== expected) throw new Error('API_CONFIG_CHANGED');
}

export async function saveAiKey(profileId: string, input: KeyInput, expected?: string) {
  const [record] = await writeKeys(profileId, [{ ...input, key: providerKey.parse(input.key) }], expected);
  return record;
}

// Encrypt first, then check the unique incoming IDs and write in one transaction.
async function writeKeys(profileId: string, inputs: KeyInput[], expected?: string) {
  const key = await deviceKey();
  const sealed = await Promise.all(inputs.map(input => sealValue(input.key, key, binding(profileId, input))));
  return db.transaction('rw', records, secrets, api, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const existing = await records.bulkGet(inputs.map(input => [profileId, input.id]));
    if (expected !== undefined) checkRevision(existing[0], await secrets.get([profileId, inputs[0].id]), expected);
    const additions = existing.filter(row => !row).length;
    // Older profiles above the limit can still replace their existing keys.
    if (additions && (await records.where('profileId').equals(profileId).count()) + additions > vaultKeyLimit) throw new Error('AI_KEY_LIMIT');
    const saved: AiVaultRecord[] = [];
    for (const [i, input] of inputs.entries()) saved.push(await putKey(profileId, input, sealed[i], existing[i]));
    return saved;
  });
}

async function putKey(profileId: string, input: KeyInput, sealed: { iv: string; data: string }, existing: AiVaultRecord | undefined) {
  const now = new Date().toISOString();
  const name = input.label.trim() || (input.key.length>4?input.key.slice(-4):'••••');
  if (input.key.length>=4 && (name.includes(input.key) || input.baseUrl?.includes(input.key))) throw Error('SECRET');
  const model = input.model ?? existing?.model;
  const record = aiVaultRecord.parse({
    id: input.id, provider: input.provider, label: name,disabled:input.disabled,apiMode:input.apiMode,authHeader:input.authHeader,
    ...(input.baseUrl ? { baseUrl: input.baseUrl.replace(/\/+$/, '') } : {}), ...(model ? { model } : {}),
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  });
  await records.put({ ...record, profileId });
  await secrets.put({ profileId, id: record.id, ...sealed });
  const config = await api.get(profileId);
  if (!config || !existing) return record;
  if (existing.baseUrl === record.baseUrl && existing.provider === record.provider &&
    !config.models.some(model => model.credentialId === record.id && (model.effort || model.fast || model.anthropicMaxTokens))) return record;
  const models = config.models.map(model => model.credentialId !== record.id ? model
    : { ...model, provider: record.provider, baseUrl: record.baseUrl, effort: undefined, fast:undefined, anthropicMaxTokens:undefined });
  const remap = (id: string | undefined) => {
    if (agentLabel(id)) return id;
    const position = config.models.findIndex(model => writingModelIdentity(model) === id);
    return position < 0 ? undefined : writingModelIdentity(models[position]);
  };
  await api.put(cleanApiSettings({ ...config, models, defaultModel: remap(config.defaultModel),
    choices: Object.fromEntries(Object.entries(config.choices).map(([feature, id]) => [feature, remap(id)])) }));
  return record;
}

async function encryptedKeys(profileId: string) {
  const {rows,invalid}=await metadata(profileId);
  return { profileId, rows, invalid, sealed: await secrets.bulkGet(rows.map(row => [profileId, row.id])), key: (await device.get('device'))?.key as CryptoKey | undefined };
}

function credentialSnapshot(profileId: string) {
  return db.transaction('r', records, secrets, device, () => encryptedKeys(profileId));
}

async function decodeKeys({ profileId,rows, invalid, sealed, key }: Awaited<ReturnType<typeof encryptedKeys>>) {
  if (!key) return { credentials: [], unavailable: invalid || rows.length > 0 };
  const decoded = await Promise.allSettled(rows.map(async (row, index) => ({
    ...row, key: await openValue(sealed[index], key,binding(profileId,row)),
  })));
  const credentials = decoded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  return { credentials, unavailable: invalid || credentials.length !== rows.length };
}

export async function readAiCredentialState(profileId: string) {
  return decodeKeys(await credentialSnapshot(profileId));
}

// A key replacement can also rewrite the model catalogue. Read both from
// the same IndexedDB transaction, then decrypt outside the transaction.
export async function readApiConnection(profileId: string) {
  const [value, snapshot] = await db.transaction('r', api, records, secrets, device, () =>
    Promise.all([api.get(profileId), encryptedKeys(profileId)]));
  // The IV changes on replacement but survives a label edit. Keep keys out of chat state.
  const keyRevisions = new Map(snapshot.rows.map((row, i) => [row.id, snapshot.sealed[i]?.iv]));
  const { credentials, unavailable } = await decodeKeys(snapshot);
  return { profileId, value, keyRevisions, unavailable,
    credentials: credentials.map(row => ({ ...row, revision: editRevision(row, keyRevisions.get(row.id)) })) };
}

export async function readAiCredentials(profileId: string) {
  return (await readAiCredentialState(profileId)).credentials;
}

export async function renameAiKey(profileId: string, id: string, label: string, enabled?: boolean, expected?: string) {
  return db.transaction('rw', records, secrets, device, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const current = await records.get([profileId, id]);
    if (!current) throw new Error('AI_KEY_MISSING');
    // Reset to the current key's suffix, not a stale form value.
    const sealed = await secrets.get([profileId, id]);
    if (expected !== undefined) checkRevision(current, sealed, expected);
    const key = (await device.get('device'))?.key as CryptoKey | undefined;
    const secret=await Dexie.waitFor(openValue(sealed,key,binding(profileId,current)));
    const name=label.trim() || (secret.length>4?secret.slice(-4):'••••');
    if (secret.length>=4 && name.includes(secret)) throw Error('SECRET');
    const disabled = enabled === undefined ? current.disabled : enabled ? undefined : true;
    if (disabled !== current.disabled) {
      if (!key) throw new Error('AI_KEY_MISSING');
      const sealed = await Dexie.waitFor(sealValue(secret,key,binding(profileId,{ ...current, disabled })));
      await secrets.put({ profileId, id, ...sealed });
    }
    await records.update([profileId, id], { disabled, label: aiVaultRecord.shape.label.parse(name), updatedAt: new Date().toISOString() });
  });
}

export async function removeAiKey(profileId: string, id: string, expected?: string) {
  await db.transaction('rw', records, secrets, async () => {
    if (expected !== undefined) checkRevision(await records.get([profileId, id]), await secrets.get([profileId, id]), expected);
    await records.delete([profileId, id]);
    await secrets.delete([profileId, id]);
  });
}

// Local exports and manual GitHub backups use the same portable encrypted file.
export async function sealAiKeys(profileId: string, passphrase: string): Promise<AiVaultBlob> {
  const { rows, invalid, sealed, key: deviceSecret } = await credentialSnapshot(profileId);
  if (!rows.length || invalid) throw Error('AI_KEY_MISSING');
  if (rows.length > vaultKeyLimit) throw new Error('AI_KEY_LIMIT');
  const entries = await Promise.all(rows.map(async (row, i) => [row.id, await openValue(sealed[i], deviceSecret,binding(profileId,row))]));
  const content = { ids: rows.map(row => row.id), secrets: Object.fromEntries(entries) };
  const payload = aiVaultPayload.parse({ records: rows, content });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await passphraseKey(passphrase, salt, iterations, ['encrypt']);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: additional }, key, encoder.encode(JSON.stringify(payload)));
  return aiVaultBlob.parse({ v: 1, kdf: 'PBKDF2-SHA256', iterations, salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(data)) });
}

export async function openAiKeys(passphrase: string, blob: AiVaultBlob): Promise<AiVaultPayload> {
  const sealed = aiVaultBlob.parse(blob);
  const key = await passphraseKey(passphrase, decode(sealed.salt), sealed.iterations, ['decrypt']);
  try {
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(sealed.iv), additionalData: additional }, key, decode(sealed.data));
    return aiVaultPayload.parse(JSON.parse(decoder.decode(data)));
  } catch { throw new Error('AI_VAULT_PASSPHRASE'); }
}

export async function mergeAiKeys(profileId: string, payload: AiVaultPayload) {
  const { records: rows, content } = aiVaultPayload.parse(payload);
  if (!rows.length) return;
  await writeKeys(profileId, rows.map(row => ({ ...row, key: content.secrets[row.id] })));
}
