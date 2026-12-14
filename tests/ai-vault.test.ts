import { beforeEach, expect, it } from 'vitest';
import { db, saveSetting } from '../src/data/db';
import { listAiKeys, mergeAiKeys, openAiKeys, readAiCredentials, readAiCredentialState, removeAiKey, saveAiKey, sealAiKeys } from '../src/data/aiVault';
import { aiVaultRecord } from '../src/shared/aiVault';
import { syncSettingSchema, syncBatchSchema } from '../src/shared/sync';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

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

it('restores exported keys locally without touching the original profile', async () => {
  await saveAiKey('p', { id: 'shared', provider: 'openai', label: 'Team key', key: 'sk-shared' });
  const blob = await sealAiKeys('p', 'passphrase for sync');
  await mergeAiKeys('q', await openAiKeys('passphrase for sync', blob));
  expect(await readAiCredentials('q')).toMatchObject([{ id: 'shared', key: 'sk-shared' }]);
  expect((await listAiKeys('p')).map(row => row.id)).toEqual(['shared']);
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
