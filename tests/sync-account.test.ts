import { beforeEach, expect, it, vi } from 'vitest';
import { db, profiles, settings, syncClocks } from '../src/data/db';
import { saveSense } from '../src/data/memory';
import { deleteLocalProfile } from '../src/data/deletion';
import { accountProfiles, copyProfileForAccount, readSyncAccount, switchAccountProfile } from '../src/data/syncAccount';
import { confirmSyncBatch, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import * as backup from '../src/data/backup';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

it('allows an explicit copy of an inactive source when the active profile stays unchanged', async () => {
  await profiles.bulkPut(['source', 'active'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
  await settings.put({ key: 'activeProfile', value: 'active' });
  await saveSense('source', 'sense', 'word', 'definition');
  const copied = await copyProfileForAccount('source', 2);
  expect((await settings.get('activeProfile'))?.value).toBe(copied);
  expect(await readSyncAccount(copied)).toEqual({ accountId: 2, profileId: 'source' });
  expect(await db.table('memories').get([copied, 'sense'])).toBeDefined();
  expect(await profiles.get('active')).toBeDefined();
});

it('rejects an inactive account copy if the source was deleted after export', async () => {
  await profiles.bulkPut(['source', 'active'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
  await settings.put({ key: 'activeProfile', value: 'active' });
  await saveSense('source', 'sense', 'word', 'definition');
  const originalExport = backup.exportBackup;
  const exporting = vi.spyOn(backup, 'exportBackup').mockImplementation(async (...args) => {
    const bytes = await originalExport(...args);
    await settings.put({ key: 'activeProfile', value: 'source' });
    await deleteLocalProfile('source', 'source');
    return bytes;
  });
  try { await expect(copyProfileForAccount('source', 2)).rejects.toThrow('SYNC_SCOPE_CHANGED'); }
  finally { exporting.mockRestore(); }
  expect((await settings.get('activeProfile'))?.value).toBe('active');
  expect(await profiles.count()).toBe(1);
  expect(await accountProfiles(2)).toEqual([]);
  expect(await db.table('memories').count()).toBe(0);
});

it.each([
  { initial: 'source', next: 'other' },
  { initial: null, next: 'other' },
  { initial: 'source', next: null },
])('does not replace active profile changes during export: $initial -> $next', async ({ initial, next }) => {
  await profiles.bulkPut(['source', 'other'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
  if (initial) await settings.put({ key: 'activeProfile', value: initial });
  await saveSense('source', 'sense', 'word', 'definition');
  const originalExport = backup.exportBackup;
  const exporting = vi.spyOn(backup, 'exportBackup').mockImplementation(async profileId => {
    const bytes = await originalExport(profileId);
    if (next) await settings.put({ key: 'activeProfile', value: next });
    else await settings.delete('activeProfile');
    return bytes;
  });
  try { await expect(copyProfileForAccount('source', 2)).rejects.toThrow('SYNC_SCOPE_CHANGED'); }
  finally { exporting.mockRestore(); }
  expect((await settings.get('activeProfile'))?.value ?? null).toBe(next);
  expect(await profiles.count()).toBe(2);
  expect(await accountProfiles(2)).toEqual([]);
  expect(await db.table('memories').get(['source', 'sense'])).toBeDefined();
});

it.each(['学'.repeat(80), '𝒜'.repeat(40)])('keeps repeated restores and account copies exportable at the profile-name boundary', async name => {
  await profiles.put({ id: 'p', name, createdAt: new Date().toISOString() });
  await saveSense('p', 'sense', 'word', 'definition');
  const original = (await pendingSyncBatch('p'))!;
  const events = await readSyncEvents('p');
  let current = 'p';
  for (let round = 0; round < 8; round++) {
    current = round % 2 ? await copyProfileForAccount(current, 2) : await importBackup(await inspectBackup(await exportBackup(current)));
    const exported = await inspectBackup(await exportBackup(current));
    expect(exported.summary.profileName.length).toBeLessThanOrEqual(80);
    expect(new TextDecoder().decode(new TextEncoder().encode(exported.summary.profileName))).toBe(exported.summary.profileName);
    expect(exported.records.memories).toEqual([expect.objectContaining({ memoryId: 'sense', term: 'word', definition: 'definition' })]);
    expect(await readSyncEvents(current)).toEqual(events);
    expect(await pendingSyncBatch(current)).toMatchObject({ batch: original.batch, hash: original.hash });
  }
  expect((await profiles.get('p'))?.name).toBe(name);
});

it('copies originals explicitly without transferring another account acknowledgement or changing the source', async () => {
  await profiles.put({ id: 'p', name: 'Original'.padEnd(80, 'x'), createdAt: new Date().toISOString() });
  await settings.put({ key: 'activeProfile', value: 'p' });
  await settings.put({ key: 'profile:p:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'p' }) });
  await saveSense('p', 'sense', 'private term', 'private definition');
  const batch = (await pendingSyncBatch('p'))!;
  await confirmSyncBatch('p', batch.deviceId, batch.batchId, batch.hash);
  const incoming = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: 'remote-batch', events: [{ type: 'saved_item', id: 'received', deviceId: 'remote', counter: 2, occurredAt: '2020-01-01T00:00:00.000Z', payload: { memoryId: 'remote-sense', saved: true } }] });
  await receiveSyncBatch('p', incoming.batch, incoming.hash);
  const originals = await readSyncEvents('p');
  expect(await accountProfiles(2)).toEqual([]);
  const copied = await copyProfileForAccount('p', 2);
  expect(copied).not.toBe('p');
  expect(await readSyncEvents(copied)).toEqual(originals);
  expect(await readSyncAccount(copied)).toEqual({ accountId: 2, profileId: 'p' });
  expect(await readSyncAccount('p')).toEqual({ accountId: 1, profileId: 'p' });
  const batches = await db.table('syncBatches').where('profileId').equals(copied).toArray();
  expect(batches).toHaveLength(2);
  expect(batches.every(row => row.state === 'pending')).toBe(true);
  expect(batches.find(row => row.deviceId === batch.deviceId)).toMatchObject({ batch: batch.batch, hash: batch.hash });
  expect((await db.table('syncBatches').get(['p', batch.deviceId, batch.batchId])).state).toBe('confirmed');
  expect((await db.table('syncBatches').get(['p', 'remote', 'remote-batch'])).state).toBe('received');
  expect((await syncClocks.get(copied)).deviceId).not.toBe((await syncClocks.get('p')).deviceId);
  const restored = await importBackup(await inspectBackup(await exportBackup(copied)));
  expect(await readSyncAccount(restored)).toBeUndefined();
  expect(await accountProfiles(2)).toHaveLength(1);
});

it('switches only to an explicitly selected account profile and creates an empty profile when needed', async () => {
  const account = { id: 2, login: 'learner' };
  const first = await switchAccountProfile(account, 'remote-profile');
  expect(await readSyncEvents(first)).toEqual([]);
  expect(await readSyncAccount(first)).toEqual({ accountId: 2, profileId: 'remote-profile' });
  expect(await switchAccountProfile(account, 'remote-profile')).toBe(first);
  const second = await copyProfileForAccount(first, 2);
  expect(await switchAccountProfile(account, 'remote-profile', second)).toBe(second);
  await expect(switchAccountProfile({ id: 3, login: 'other' }, 'remote-profile', second)).rejects.toThrow('NOT_FOUND');
  expect((await settings.get('activeProfile'))?.value).toBe(second);
  await expect(switchAccountProfile(account, '../escape')).rejects.toThrow();
  await expect(copyProfileForAccount(first, -1)).rejects.toThrow();
  await expect(copyProfileForAccount('missing', 2)).rejects.toThrow('NOT_FOUND');
  await settings.put({ key: `profile:${first}:syncAccount`, value: JSON.stringify({ accountId: 2, profileId: 'forged-other-profile' }) });
  expect((await accountProfiles(2)).map(profile => profile.id)).toEqual([second]);
  await settings.put({ key: `profile:${first}:syncAccount`, value: 'corrupt' });
  expect(await readSyncAccount(first)).toBeUndefined();
});

it('rolls back account switch and copy completely when metadata cannot be stored', async () => {
  await profiles.put({ id: 'p', name: 'Original', createdAt: new Date().toISOString() });
  await settings.put({ key: 'activeProfile', value: 'p' });
  await saveSense('p', 'sense', 'word', 'definition');
  await exportBackup('p');
  const originals = await readSyncEvents('p');
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  settings.hook('updating', fail);
  try { await expect(switchAccountProfile({ id: 2, login: 'learner' }, 'remote-profile')).rejects.toThrow('STORAGE_FAILURE'); }
  finally { settings.hook('updating').unsubscribe(fail); }
  settings.hook('creating', fail);
  try { await expect(copyProfileForAccount('p', 2)).rejects.toThrow('STORAGE_FAILURE'); }
  finally { settings.hook('creating').unsubscribe(fail); }
  expect(await profiles.count()).toBe(1);
  expect((await settings.get('activeProfile'))?.value).toBe('p');
  expect(await readSyncEvents('p')).toEqual(originals);
  expect(await readSyncAccount('p')).toBeUndefined();
});

it('cancels an account copy after export without changing the active profile or creating an association', async () => {
  await profiles.put({ id: 'p', name: 'Original', createdAt: new Date().toISOString() });
  await settings.put({ key: 'activeProfile', value: 'p' });
  await saveSense('p', 'sense', 'word', 'definition');
  const abort = new AbortController(), originalExport = backup.exportBackup;
  const exporting = vi.spyOn(backup, 'exportBackup').mockImplementation(async profileId => {
    const bytes = await originalExport(profileId); abort.abort(); return bytes;
  });
  try { await expect(copyProfileForAccount('p', 2, abort.signal)).rejects.toMatchObject({ name: 'AbortError' }); }
  finally { exporting.mockRestore(); }
  expect((await settings.get('activeProfile'))?.value).toBe('p');
  expect(await profiles.count()).toBe(1);
  expect(await accountProfiles(2)).toEqual([]);
  expect(await db.table('memories').get(['p', 'sense'])).toBeDefined();
});

it.each(['copy', 'switch'] as const)('rolls back a cancelled account %s even during its final active-profile write', async action => {
  await profiles.put({ id: 'p', name: 'Original', createdAt: new Date().toISOString() });
  await settings.put({ key: 'activeProfile', value: 'p' });
  await saveSense('p', 'sense', 'word', 'definition');
  await exportBackup('p');
  const original = await Promise.all(db.tables.map(table => table.toArray()));
  const abort = new AbortController(), cancel = () => { abort.abort(); };
  settings.hook('updating', cancel);
  try {
    const pending = action === 'copy' ? copyProfileForAccount('p', 2, abort.signal) : switchAccountProfile({ id: 2, login: 'learner' }, undefined, undefined, abort.signal);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  } finally { settings.hook('updating').unsubscribe(cancel); }
  expect(abort.signal.aborted).toBe(true);
  expect(await Promise.all(db.tables.map(table => table.toArray()))).toEqual(original);
});
