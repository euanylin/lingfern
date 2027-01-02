import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { chooseApiModel, credentialFor, modelOptions, saveApiModels } from '../src/app/api/useApiSettings';
import { agentChoices } from '../src/app/api/agent';
import { readAiCredentials, removeAiKey, renameAiKey, saveAiKey, sealAiKeys } from '../src/data/aiVault';
import { readApiSettings } from '../src/data/apiSettings';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { db } from '../src/data/db';
import { nextSyncUpload } from '../src/data/sync';
import { effectiveApiModel } from '../src/shared/apiSettings';
import { validateSyncBatch } from '../src/shared/sync';
import { writingModelIdentity, type WritingModel } from '../src/shared/writingAi';

it('distinguishes equal model and credential labels without revealing paths, keys or internal IDs', () => {
  const gateway = (id: string, host: string, label: string, suffix = '8888') => {
    const baseUrl = 'https://' + host + '/private/' + id;
    const item: WritingModel = { provider: 'custom', model: 'demo', credentialId: id, baseUrl };
    return { id: writingModelIdentity(item), item,
      credential: { id, provider: 'custom' as const, baseUrl, key: 'synthetic-' + id + suffix, label } };
  };
  const first = gateway('vault-a', 'school.example.com', 'Term One');
  expect(modelOptions([first], [first.credential])[0]).toMatchObject({ compact: 'demo', option: { label: 'demo · Term One ····8888' } });
  const choices = [first, gateway('vault-b', 'school.example.com', 'Term   One'),
    gateway('vault-c', 'personal.example.com', 'Term One'), gateway('vault-d', 'other.example.com', 'Term One', '9999')];
  const credentials = choices.map(choice => choice.credential);
  const options = modelOptions(choices, credentials);
  expect(options.map(row => row.id)).toEqual(choices.map(row => row.id));
  expect(modelOptions([...choices].reverse(), [...credentials].reverse()).reverse()).toEqual(options);
  expect(modelOptions(choices.slice(1), credentials)).toEqual(options.slice(1));
  expect(options.map(row => row.compact.replace(/\s+/g, ' '))).toEqual([
    'demo · Term One ····8888 · school.example.com (1)', 'demo · Term One ····8888 · school.example.com (2)',
    'demo · Term One ····8888 · personal.example.com', 'demo · Term One ····9999',
  ]);
  for (const { compact, option, displayName, displayDetail } of options) {
    expect(option.label).toBe(compact);
    expect(compact).toBe(displayName + ' · ' + displayDetail);
    expect(compact).not.toMatch(/vault-|private|synthetic-/);
  }
});

it('keeps same-named agent models distinct in compact and expanded menus', () => {
  const choices = agentChoices({ id: crypto.randomUUID(), name: 'Fixture', models: [
    { agent: 'codex', model: 'default' }, { agent: 'codex', model: 'Codex' },
    { agent: 'claude_code', model: 'Codex' }, { agent: 'external', model: 'other' },
  ] });
  const options = modelOptions(choices, []);
  expect(new Set(options.map(row => row.compact)).size).toBe(choices.length);
  expect(options.map(row => row.option.label)).toEqual(options.map(row => row.compact));
  expect(new Set(options.map(row => row.displayName)).size).toBe(choices.length);
  expect(options.at(-1)).toMatchObject({ displayName: 'other', compact: 'other · MCP · Fixture' });
});

it('migrates the Writing catalogue, preserves the key and view, and reseals non-secret pending events', async () => {
  const date = new Date().toISOString();
  const baseUrl = 'https://api.example.com/v1';
  const credentialId = '11111111-1111-4111-8111-111111111111';
  const main: WritingModel = { provider: 'custom', credentialId, baseUrl, model: 'main' };
  const secondary = { ...main, model: 'secondary' };
  const id = writingModelIdentity(main), alternate = writingModelIdentity(secondary);
  await saveAiKey('p', { id: credentialId, provider: 'custom', baseUrl, label: 'Test gateway', key: 'synthetic-secret' });
  const sealed = await sealAiKeys('p', 'synthetic passphrase');
  const schema = Object.fromEntries(db.tables.filter(table => table.name !== 'apiSettings').map(table =>
    [table.name, [table.schema.primKey, ...table.schema.indexes].map(index => index.src).join(', ')]));
  const vault = await Promise.all(['aiVaultRecords', 'aiVaultSecrets', 'aiVaultDevice'].map(name => db.table(name).toArray()));
  await db.delete();
  const old = new Dexie(db.name);
  old.version(12).stores(schema);
  const { batch, hash } = await validateSyncBatch({ product: 'Lingfern', profileId: 'p', formatVersion: 1, batchId: 'mixed', deviceId: 'd', events: [
    { id: 'key', deviceId: 'd', counter: 1, occurredAt: date, type: 'setting', payload: { key: 'aiKeys', value: JSON.stringify(sealed) } },
    { id: 'locale', deviceId: 'd', counter: 2, occurredAt: date, type: 'setting', payload: { key: 'locale', value: 'es' } },
  ] });
  try {
    await old.table('profiles').put({ id: 'p', name: 'Fixture', createdAt: date });
    await old.table('writingState').put({ profileId: 'p', models: [main, secondary], activeModel: id, lastDocument: 'retained' });
    await old.table('syncClocks').put({ profileId: 'p', deviceId: 'd', counter: 2 });
    await old.table('syncEvents').bulkPut(batch.events.map(event => ({ ...event, profileId: 'p', batchId: 'mixed' })));
    await old.table('syncBatches').put({ profileId: 'p', deviceId: 'd', batchId: 'mixed', hash, batch, state: 'pending' });
    await Promise.all(['aiVaultRecords', 'aiVaultSecrets', 'aiVaultDevice'].map((name, index) => old.table(name).bulkPut(vault[index])));
  } finally { old.close(); }
  await db.open();
  expect(await db.table('writingState').get('p')).toEqual({ profileId: 'p', lastDocument: 'retained' });
  expect(await readApiSettings('p')).toMatchObject({ models: [main, secondary], defaultModel: id, choices: {} });
  for (const feature of ['writing', 'reading', 'listening'] as const) expect(effectiveApiModel(await readApiSettings('p'), feature)).toBe(id);
  expect(credentialFor(await readAiCredentials('p'), main)?.key).toBe('synthetic-secret');
  expect(await readAiCredentials('other')).toEqual([]);

  const next = await nextSyncUpload('p', { profileId: 'p', accountId: 1, bindingVersion: 'a'.repeat(43) });
  expect(next?.batch.events.map(event => event.id)).toEqual(['locale']);
  const archive = await exportBackup('p');
  const inspection = await inspectBackup(archive);
  expect(JSON.stringify(inspection)).not.toContain(sealed.data);
  expect(inspection.records.syncEvents.map(row => row.id)).toEqual(['locale']);

  await chooseApiModel('p', 'reading', alternate);
  expect(effectiveApiModel(await readApiSettings('p'), 'reading')).toBe(alternate);
  expect(effectiveApiModel(await readApiSettings('p'), 'listening')).toBe(id);
  await chooseApiModel('p', 'reading', undefined);
  expect(effectiveApiModel(await readApiSettings('p'), 'reading')).toBe(id);
  await chooseApiModel('p', 'listening', alternate);
  const revised = { ...main, baseUrl: 'https://second.example.com/v1' };
  await saveAiKey('p', { id: credentialId, provider: 'custom', baseUrl: revised.baseUrl, label: 'Test gateway', key: 'synthetic-replacement' });
  expect(effectiveApiModel(await readApiSettings('p'), 'listening')).toBe(writingModelIdentity({ ...revised, model: 'secondary' }));
  expect(credentialFor(await readAiCredentials('p'), revised)?.key).toBe('synthetic-replacement');
  await expect(saveApiModels('p', [main, secondary], [main], id)).rejects.toThrow('API_CONFIG_CHANGED');
  await removeAiKey('p', credentialId);
  expect(await readAiCredentials('p')).toEqual([]);
  expect((await readApiSettings('p'))?.models).toEqual([revised, { ...revised, model: 'secondary' }]);
});

it('rejects a Writing model removed after the picker opened', async () => {
  const profile = crypto.randomUUID();
  const first: WritingModel = { provider: 'openai', model: 'first' };
  const stale: WritingModel = { provider: 'openai', model: 'stale' };
  const active = writingModelIdentity(first);
  const snapshot = await saveApiModels(profile, [], [first, stale], active);
  await saveApiModels(profile, snapshot.models, [first], active);
  await expect(chooseApiModel(profile, 'writing', writingModelIdentity(stale))).rejects.toThrow('API_CONFIG_CHANGED');
  expect(effectiveApiModel(await readApiSettings(profile), 'writing')).toBe(active);
});

it('renames or clears a credential label without losing model choices or reasoning effort', async () => {
  const profileId = crypto.randomUUID(), credentialId = crypto.randomUUID();
  const input = { id: credentialId, provider: 'openai' as const, label: 'Original label', key: 'synthetic-key-1234' };
  await saveAiKey(profileId, input);
  const choice: WritingModel = { model: 'synthetic-model', provider: 'openai', credentialId, effort: { levels: ['low', 'high'], defaultLevel: 'low' } };
  const modelId = writingModelIdentity(choice);
  const config = { profileId, models: [choice], choices: { reading: modelId, listening: modelId }, defaultModel: modelId, writingEffort: { modelId, level: 'high' } };
  await db.table('apiSettings').put(config);
  const secret = await db.table('aiVaultSecrets').get([profileId, credentialId]);
  await renameAiKey(profileId, credentialId, 'Renamed');
  expect((await readAiCredentials(profileId))[0]?.label).toBe('Renamed');
  await renameAiKey(profileId, credentialId, '');
  expect((await readAiCredentials(profileId))[0]?.label).toBe('1234');
  expect(await readApiSettings(profileId)).toEqual(config);
  expect(await db.table('aiVaultSecrets').get([profileId, credentialId])).toEqual(secret);
  await saveAiKey(profileId, { ...input, key: 'rotated-key-4567' });
  expect((await readApiSettings(profileId))?.writingEffort).toBeUndefined();
  await removeAiKey(profileId, credentialId);
  await expect(renameAiKey(profileId, credentialId, 'Stale label')).rejects.toThrow('AI_KEY_MISSING');
});
