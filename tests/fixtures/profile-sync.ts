import { db, profiles, sessions, settings, syncClocks } from '../../src/data/db';
import { purgeDeletedRecords } from '../../src/data/deletion';
import { applyPracticeUpdates, preparePracticeUploads } from '../../src/data/practiceSync';
import { confirmSyncBatch, pendingSyncBatch, receiveSyncBatch, type StoredBatch } from '../../src/data/sync';
import { allowSyncUpload, readSyncConsent } from '../../src/data/syncClient';

export const scope = { accountId: 1, profileId: 'logical', bindingVersion: 'a'.repeat(43) };
export const summary = { account: { id: 1, login: 'user' }, csrfToken: 't'.repeat(43), syncAvailable: true,
  bindings: [{ name: 'data', owner: 'user', profileId: scope.profileId, disabled: false, bindingVersion: scope.bindingVersion }] };
export const select = (value: string) => settings.put({ key: 'activeProfile', value });
export const local = (profileId: string) => sessions.where('profileId').equals(profileId).toArray();

export async function connectSyncProfile(profileId: string) {
  await syncClocks.add({ profileId, deviceId: profileId, counter: 0, logicalProfileId: scope.profileId });
  await settings.put({ key: `profile:${profileId}:syncAccount`, value: JSON.stringify({ accountId: 1, profileId: scope.profileId }) });
  await select(profileId);
  await allowSyncUpload(profileId, scope, summary);
}

export async function resetSyncProfiles(ids = ['b', 'a']) {
  await Promise.all(db.tables.map(table => table.clear()));
  for (const profileId of ids) {
    await profiles.add({ id: profileId, name: 'Synthetic', createdAt: new Date().toISOString() });
    await connectSyncProfile(profileId);
  }
}

export async function drainUploads(profile = 'a') {
  const out: StoredBatch[] = [];
  for (;;) {
    const row = await pendingSyncBatch(profile);
    if (!row) return out;
    out.push(row);
    await confirmSyncBatch(profile, row.deviceId, row.batchId, row.hash);
  }
}

export async function receiveBatches(rows: StoredBatch[], profile = 'b') {
  for (const row of rows) await receiveSyncBatch(profile, row.batch, row.hash);
}

export async function publishPractice(profile = 'a') {
  await select(profile);
  await preparePracticeUploads(profile, (await readSyncConsent(profile))!.id);
  return drainUploads(profile);
}

export async function receivePractice(rows: StoredBatch[], profile = 'b') {
  await select(profile);
  await receiveBatches(rows, profile);
  await purgeDeletedRecords(profile);
  await applyPracticeUpdates(profile);
}
