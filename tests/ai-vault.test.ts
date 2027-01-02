import { beforeEach, expect, it } from 'vitest';
import { db, saveSetting } from '../src/data/db';
import { listAiKeys, mergeAiKeys, openAiKeys, renameAiKey, readAiCredentials, readAiCredentialState, readApiConnection, removeAiKey, saveAiKey, sealAiKeys } from '../src/data/aiVault';
import { aiVaultRecord } from '../src/shared/aiVault';
import { writingModel, writingModelIdentity } from '../src/shared/writingAi';
import { readApiSettings } from '../src/data/apiSettings';
import { chooseApiModel, saveApiModels } from '../src/app/api/useApiSettings';
import { credentialFor } from '../src/app/api/credentials';
import { syncSettingSchema, syncBatchSchema } from '../src/shared/sync';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

function keyBatch(start: number, count: number, prefix = 'fixture') {
  const ids = Array.from({ length: count }, (_, i) => String(start + i));
  const now = new Date().toISOString();
  return {
    records: ids.map(id => ({ id, provider: 'openai' as const, label: prefix, createdAt: now, updatedAt: now })),
    content: { ids, secrets: Object.fromEntries(ids.map(id => [id, `${prefix}-key-${id}`])) },
  };
}

it('allows 100 keys per profile, including disabled keys, and still accepts replacements at capacity', async () => {
  await mergeAiKeys('p', keyBatch(0, 99));
  const last = { id: '99', provider: 'openai' as const, label: 'Last', key: 'last-key', disabled: true as const };
  await saveAiKey('p', last);
  await expect(saveAiKey('p', { ...last, id: 'extra' })).rejects.toThrow('AI_KEY_LIMIT');
  expect(await db.table('aiVaultSecrets').get(['p', 'extra'])).toBeUndefined();
  await saveAiKey('p', { ...last, key: 'updated-key' });
  await saveAiKey('q', { ...last, id: 'extra' });
  const backup = await openAiKeys('fixture', await sealAiKeys('p', 'fixture'));
  expect(backup.records).toHaveLength(100);
  expect(backup.content.secrets['99']).toBe('updated-key');
  expect(await listAiKeys('q')).toHaveLength(1);
});

it('counts only new IDs when merging and rejects the whole restore if one key would overflow', async () => {
  await mergeAiKeys('p', keyBatch(0, 60));
  const before = await readAiCredentials('p');
  await expect(mergeAiKeys('p', keyBatch(41, 60, 'replacement'))).rejects.toThrow('AI_KEY_LIMIT');
  expect(await readAiCredentials('p')).toEqual(before);
  expect(await db.table('aiVaultSecrets').count()).toBe(60);
  await mergeAiKeys('p', keyBatch(40, 60, 'replacement'));
  const after = await readAiCredentials('p');
  expect(after).toHaveLength(100);
  expect(after.find(row => row.id === '40')?.key).toBe('replacement-key-40');
});

it('serializes a concurrent add and restore competing for the final key slot', async () => {
  await mergeAiKeys('p', keyBatch(0, 99));
  const [add, restore] = await Promise.allSettled([
    saveAiKey('p', { id: 'other', provider: 'google', label: 'Other', key: 'other-key' }),
    mergeAiKeys('p', keyBatch(98, 2, 'replacement')),
  ]);
  expect([add, restore].filter(result => result.status === 'fulfilled')).toHaveLength(1);
  const failed = add.status === 'rejected' ? add : restore;
  expect(failed).toMatchObject({ status: 'rejected', reason: { message: 'AI_KEY_LIMIT' } });
  const rows = await readAiCredentials('p');
  expect(rows).toHaveLength(100);
  expect(await db.table('aiVaultSecrets').count()).toBe(100);
  expect(rows.some(row => row.id === 'other')).toBe(add.status === 'fulfilled');
  expect(rows.find(row => row.id === '98')?.key).toBe(restore.status === 'fulfilled' ? 'replacement-key-98' : 'fixture-key-98');
});

it('keeps older over-limit profiles readable and editable without silently truncating their backups', async () => {
  const old = { id: 'previous', provider: 'google' as const, label: 'Previous', key: 'old-key' };
  await saveAiKey('p', old);
  const tables = [db.table('aiVaultRecords'), db.table('aiVaultSecrets')];
  const previous = await Promise.all(tables.map(table => table.get(['p', old.id])));
  await removeAiKey('p', old.id);
  await mergeAiKeys('p', keyBatch(0, 100));
  // Reinsert the original encrypted pair as stored by a previous release.
  await Promise.all(tables.map((table, index) => table.put(previous[index])));
  await expect(sealAiKeys('p', 'fixture')).rejects.toThrow('AI_KEY_LIMIT');
  await expect(mergeAiKeys('p', keyBatch(100, 1))).rejects.toThrow('AI_KEY_LIMIT');
  await saveAiKey('p', { ...old, key: 'renewed-key' });
  await mergeAiKeys('p', keyBatch(0, 1, 'replacement'));
  const rows = await readAiCredentials('p');
  expect(rows).toHaveLength(101);
  expect(rows.find(row => row.id === old.id)?.key).toBe('renewed-key');
  expect(rows.find(row => row.id === '0')?.key).toBe('replacement-key-0');
  await removeAiKey('p', old.id);
  expect((await openAiKeys('fixture', await sealAiKeys('p', 'fixture'))).records).toHaveLength(100);
});

it('refuses to replace a portable backup with an empty key set', async () => {
  await expect(sealAiKeys('empty', 'test passphrase')).rejects.toThrow('AI_KEY_MISSING');
});

it('stores provider keys encrypted and reads them back only through the device key', async () => {
  const record = await saveAiKey('p', { id: 'first', provider: 'openai', label: 'OpenAI', key: 'sk-test-1234' });
  expect(await listAiKeys('p')).toEqual([record]);
  expect(await readAiCredentials('p')).toEqual([{ ...record, key: 'sk-test-1234' }]);

  const sealed = (await db.table('aiVaultSecrets').get(['p', 'first'])) as { iv: string; data: string };
  expect(JSON.stringify(sealed)).not.toContain('sk-test-1234');
  await db.table('aiVaultDevice').clear();
  expect(await readAiCredentials('p')).toEqual([]);
  expect(await readAiCredentialState('p')).toEqual({ credentials: [], unavailable: true });
  expect(await readAiCredentialState('other')).toEqual({ credentials: [], unavailable: false });
  await expect(sealAiKeys('p', 'test passphrase')).rejects.toThrow('AI_KEY_MISSING');
});

it('reports an unreadable record without discarding unrelated credentials', async () => {
  const record = await saveAiKey('p', { id: 'first', provider: 'openai', label: 'First', key: 'test-ok' });
  await saveAiKey('p', { id: 'second', provider: 'google', label: 'Second', key: 'test-missing' });
  await db.table('aiVaultSecrets').delete(['p', 'second']);
  expect(await readAiCredentialState('p')).toEqual({ credentials: [{ ...record, key: 'test-ok' }], unavailable: true });
  await expect(sealAiKeys('p', 'test passphrase')).rejects.toThrow('AI_KEY_MISSING');
});

it('isolates invalid public metadata and refuses incomplete exports or credentials in labels',async()=>{
  const record=await saveAiKey('p',{id:'one',provider:'openai',label:'OpenAI',key:'fixture-value'});
  await expect(renameAiKey('p','one','fixture-value')).rejects.toThrow('SECRET');
  await db.table('aiVaultRecords').put({...record,profileId:'p',id:'damaged',authHeader:'arbitrary'});
  expect(await readAiCredentialState('p')).toEqual({credentials:[{...record,key:'fixture-value'}],unavailable:true});
  await expect(sealAiKeys('p','valid test phrase')).rejects.toThrow('AI_KEY_MISSING');
  expect(await db.table('aiVaultRecords').get(['p','damaged'])).toBeDefined();
});

it('restores a large local export without expanding the historical sync envelope',async()=>{
  const key='x'.repeat(4096);
  for (let i=0;i<40;i++) await saveAiKey('p',{id:String(i),provider:'google',label:'Gemini',key});
  const blob=await sealAiKeys('p','test passphrase');
  expect(blob.data.length).toBeGreaterThan(200000);
  expect((await openAiKeys('test passphrase',blob)).records).toHaveLength(40);
  expect(syncSettingSchema.safeParse({key:'aiKeys',value:JSON.stringify(blob)}).success).toBe(false);
});

it('limits custom endpoints to a single HTTPS base URL', () => {
  const base = { id: 'custom', label: 'Custom', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  expect(aiVaultRecord.safeParse({ ...base, provider: 'custom' }).success).toBe(false);
  expect(aiVaultRecord.safeParse({ ...base, provider: 'openai', baseUrl: 'https://example.com/v1' }).success).toBe(false);
  expect(aiVaultRecord.safeParse({ ...base, provider: 'custom', baseUrl: 'http://example.com/v1' }).success).toBe(false);
  expect(aiVaultRecord.safeParse({ ...base, provider: 'custom', baseUrl: 'https://user:pw@example.com/v1' }).success).toBe(false);
  expect(aiVaultRecord.safeParse({ ...base, provider: 'custom', baseUrl: 'https://example.com/v1' }).success).toBe(true);
});

it('removes a deleted key from both the listing and the sealed store', async () => {
  await saveAiKey('p', { id: 'gone', provider: 'anthropic', label: 'Claude', key: 'sk-ant-1' });
  await removeAiKey('p', 'gone');
  expect(await listAiKeys('p')).toEqual([]);
  expect(await db.table('aiVaultSecrets').get(['p', 'gone'])).toBeUndefined();
});

it('seals explicitly exported keys so the file contains ciphertext', async () => {
  await saveAiKey('p', { id: 'synced', provider: 'google', label: 'Gemini', key: 'AIza-secret' });
  const blob = await sealAiKeys('p', 'correct horse battery staple');
  expect(JSON.stringify(blob)).not.toContain('AIza-secret');
  await expect(openAiKeys('wrong passphrase', blob)).rejects.toThrow('AI_VAULT_PASSPHRASE');
  const opened = await openAiKeys('correct horse battery staple', blob);
  expect(opened.records.map(row => row.id)).toEqual(['synced']);
  expect(opened.content.secrets.synced).toBe('AIza-secret');
});

it('binds restored legacy keys to distinct model choices without touching the original profile or sync', async () => {
  await saveAiKey('p', { id: 'shared', provider: 'openai', label: 'Team key', key: 'sk-shared' });
  const blob = await sealAiKeys('p', 'passphrase for sync');
  await mergeAiKeys('q', await openAiKeys('passphrase for sync', blob));
  const [restored] = await readAiCredentials('q');
  expect(restored).toMatchObject({ id: 'shared', key: 'sk-shared' });
  const other = await saveAiKey('q', { id: 'Alt-key_'.padEnd(64, '0'), provider: 'openai', label: 'Other', key: 'sk-other' });
  const models = [restored, other].map(row => writingModel.parse({ provider: row.provider, model: 'same', credentialId: row.id }));
  const [primary, reading] = models.map(writingModelIdentity);
  expect(primary).not.toBe(reading);
  await saveApiModels('q', [], models, primary);
  await chooseApiModel('q', 'reading', reading);
  const settings = await readApiSettings('q');
  expect(settings).toMatchObject({ defaultModel: primary, choices: { reading }, models });
  const keys = await readAiCredentials('q');
  expect(settings?.models.map(model => credentialFor(keys, model)?.key)).toEqual(['sk-shared', 'sk-other']);
  expect(await db.table('syncEvents').count()).toBe(0);
  expect((await listAiKeys('p')).map(row => row.id)).toEqual(['shared']);
});

it('rejects invalid credential IDs consistently in the vault and model catalogue', () => {
  const now = new Date().toISOString();
  for (const id of ['', 'x'.repeat(65), 'bad#id', 'bad/id', ' bad']) {
    expect(aiVaultRecord.safeParse({ id, provider: 'openai', label: 'Key', createdAt: now, updatedAt: now }).success).toBe(false);
    expect(writingModel.safeParse({ provider: 'openai', model: 'same', credentialId: id }).success).toBe(false);
  }
});

it('rejects new key sync events while keeping historical batches readable', async () => {
  await db.table('profiles').put({ id: 'p', name: 'Local profile', createdAt: new Date().toISOString() });
  await saveAiKey('p', { id: 'queued', provider: 'openai', label: 'Queued', key: 'sk-queued' });
  const stored = { value: JSON.stringify(await sealAiKeys('p', 'another passphrase')) };
  await expect(saveSetting('p', 'aiKeys', stored.value)).rejects.toThrow('API_KEYS_LOCAL');
  expect(await db.table('settings').get('profile:p:aiKeys')).toBeUndefined();
  expect(await db.table('syncEvents').count()).toBe(0);
  expect(syncSettingSchema.safeParse({ key: 'aiKeys', value: stored.value }).success).toBe(true);
  expect(stored.value).not.toContain('sk-queued');
  expect(syncBatchSchema.safeParse({ product: 'Lingfern', formatVersion: 3, profileId: 'p', deviceId: 'd', batchId: 'b',
    events: [{ type: 'setting', id: 'e', deviceId: 'd', counter: 1, occurredAt: new Date().toISOString(), payload: { key: 'aiKeys', value: stored.value } }] }).success).toBe(true);
});

it('rejects stale key edits even if another tab commits before the form refreshes', async () => {
  const input = { id: 'one', provider: 'custom', label: 'School', key: 'fixture-shared', baseUrl: 'https://school.example.com' } as const;
  const revision = async () => (await readApiConnection('p')).credentials[0].revision;
  await saveAiKey('p', input);
  const original = await revision();
  await renameAiKey('p', input.id, 'College', true, original);
  await expect(removeAiKey('p', input.id, original)).rejects.toThrow('API_CONFIG_CHANGED');
  const renamed = await revision();
  const replacement = { ...input, label: 'College', key: 'another-shared' };
  await saveAiKey('p', replacement, renamed);
  await expect(renameAiKey('p', input.id, 'Old', false, renamed)).rejects.toThrow('API_CONFIG_CHANGED');
  await expect(saveAiKey('p', { ...input, baseUrl: 'https://other.example.com' }, renamed)).rejects.toThrow('API_CONFIG_CHANGED');
  expect(await readAiCredentials('p')).toEqual([expect.objectContaining(replacement)]);
  const current = await revision();
  await removeAiKey('p', input.id, current);
  await expect(saveAiKey('p', input, current)).rejects.toThrow('API_CONFIG_CHANGED');
  expect(await readAiCredentials('p')).toEqual([]);
});

it('replaces a key in place without resetting the credential creation time or its model', async () => {
  const first = await saveAiKey('p', { id: 'edited', provider: 'openai', label: 'Editor', model: 'gpt-editor', key: 'sk-old-1111' });
  await new Promise(resolve => setTimeout(resolve, 5));
  const second = await saveAiKey('p', { id: 'edited', provider: 'openai', label: 'Editor', key: 'sk-new-2222' });
  expect(second.createdAt).toBe(first.createdAt);
  expect(second.updatedAt > first.updatedAt).toBe(true);
  // The stored model belongs to the credential, so replacing the secret keeps it.
  expect(second.model).toBe('gpt-editor');
  expect(await readAiCredentials('p')).toEqual([{ ...second, key: 'sk-new-2222' }]);
  expect(await listAiKeys('p')).toEqual([second]);
});

it('rejects missing secrets and rolls back a failed multi-key restore', async () => {
  const first = await saveAiKey('p', { id: 'first', provider: 'openai', label: 'First', key: 'old' });
  const second = { ...first, id: 'second' };
  const payload = { records: [first, second], content: { ids: ['first', 'second'], secrets: { first: 'replacement', second: 'another' } } };
  await expect(mergeAiKeys('p', { ...payload, content: { ...payload.content, secrets: { first: 'replacement' } } })).rejects.toThrow();
  const store = db.table('aiVaultSecrets');
  const fail = () => { throw new Error('disk full'); };
  store.hook('creating', fail);
  try { await expect(mergeAiKeys('p', payload)).rejects.toThrow('disk full'); }
  finally { store.hook('creating').unsubscribe(fail); }
  expect(await listAiKeys('p')).toEqual([first]);
  expect(await readAiCredentials('p')).toEqual([{ ...first, key: 'old' }]);
});

it('does not silently omit a missing device secret from an encrypted export', async () => {
  await saveAiKey('p', { id: 'first', provider: 'openai', label: 'First', key: 'synthetic' });
  await db.table('aiVaultSecrets').delete(['p', 'first']);
  await expect(sealAiKeys('p', 'test passphrase')).rejects.toThrow('AI_KEY_MISSING');
});

it('binds new ciphertext to profile, key identity, endpoint and protocol while recovering the original export',async()=>{
  const input={id:'scoped',key:'private-synthetic',provider:'custom' as const,label:'Custom',
    baseUrl:'https://gateway.example/v1',authHeader:'x-api-key' as const,apiMode:'responses' as const};
  await saveAiKey('source',input);
  const blob=await sealAiKeys('source','local fixture');
  const table=db.table('aiVaultRecords');
  await table.update(['source',input.id],{baseUrl:'https://another.example/v1'});
  expect((await readAiCredentialState('source')).unavailable).toBe(true);
  await mergeAiKeys('other',await openAiKeys('local fixture',blob));
  expect(await readAiCredentials('other')).toMatchObject([input]);
  await table.update(['other',input.id],{authHeader:'api-key'});
  expect(await readAiCredentials('other')).toEqual([]);
});

it('still opens legacy encrypted rows without a binding flag',async()=>{
  await saveAiKey('legacy',{id:'prior',provider:'openai',label:'Prior',key:'initial-secret'});
  const {key}=await db.table('aiVaultDevice').get('device');
  const iv=crypto.getRandomValues(new Uint8Array(12)),encoder=new TextEncoder();
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('lingfern:ai-vault')},
    key,encoder.encode('legacy-secret'));
  await db.table('aiVaultSecrets').put({profileId:'legacy',id:'prior',iv:btoa(String.fromCharCode(...iv)),
    data:btoa(String.fromCharCode(...new Uint8Array(data)))});
  expect((await readAiCredentials('legacy'))[0].key).toBe('legacy-secret');
});

it('preserves a suspended key through an encrypted restore without rebinding legacy models',async()=>{
  const id=crypto.randomUUID(), provider='openai' as const, model={provider,model:'shared',credentialId:id};
  const input={id,key:'fixture-never-printed',provider,label:'Primary'};
  await saveAiKey('p',input);
  await renameAiKey('p',id,'Primary',false);
  const [disabled]=await readAiCredentials('p');
  expect(disabled).toMatchObject({...input,disabled:true});
  const alternate={...input,id:crypto.randomUUID(),key:'alternate-key'};
  expect(credentialFor([disabled,alternate],model)).toBeUndefined();
  expect(credentialFor([disabled,alternate],{provider,model:'shared'})).toBeUndefined();
  const payload=await openAiKeys('test only',await sealAiKeys('p','test only'));
  await mergeAiKeys('other',payload);
  expect(credentialFor(await readAiCredentials('other'),model)).toBeUndefined();
  await renameAiKey('other',id,'Renamed');
  expect((await readAiCredentials('other'))[0].disabled).toBe(true);
  await renameAiKey('other',id,'Renamed',true);
  expect(credentialFor(await readAiCredentials('other'),model)).toMatchObject({...input,label:'Renamed'});
  await db.table('aiVaultRecords').update(['p',id],{disabled:undefined});
  expect(await readAiCredentialState('p')).toEqual({credentials:[],unavailable:true});
});
