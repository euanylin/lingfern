import { beforeEach, expect, it } from 'vitest';
import { db, profiles, settings, syncClocks } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { appendSyncEvent, nextSyncUpload, pendingSyncBatch, receiveSyncBatch, confirmSyncBatch } from '../src/data/sync';
import { exportWriting, restoreWriting, purgeWriting, readWriting, saveWriting, writingHistory } from '../src/data/writing';
import { applyWritingSync, queueWriting, resolveWritingBranches, syncedWriting } from '../src/data/writingSync';
import { writingBranches } from '../src/data/writingBranches';
import { validateSyncBatch } from '../src/shared/sync';
import { writingFields, type WritingRevision, type WritingSyncVersion } from '../src/shared/writing';

const profileId = 'local';
const scope = { accountId: 1, profileId: 'shared', bindingVersion: 's'.repeat(43) };
const content = { title: 'Draft', folder: '', markdown: 'Draft', deleted: false };
beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  await profiles.put({ id: profileId, name: 'Synthetic', createdAt: new Date().toISOString() });
  await syncClocks.put({ profileId, logicalProfileId: scope.profileId, deviceId: 'browser1', counter: 0 });
  await settings.bulkPut([
    { key: 'profile:local:syncAccount', value: JSON.stringify({ accountId: 1, profileId: scope.profileId }) },
    { key: 'profile:local:syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope }) },
  ]);
});

async function deliver(version: WritingSyncVersion) {
  const remote = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: scope.profileId,
    deviceId: 'browser2', batchId: crypto.randomUUID(), events: [{ type: 'writing_version', id: crypto.randomUUID(),
      deviceId: 'browser2', occurredAt: version.updatedAt, counter: 1, payload: version }] });
  await receiveSyncBatch(profileId, remote.batch, remote.hash);
}

it('coalesces unsealed saves without discarding an immutable parent and can bypass a deferred Writing batch', async () => {
  let row = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, row);
  const immutable = (await pendingSyncBatch(profileId))!;
  const first = row.revision;
  await confirmSyncBatch(profileId, immutable.deviceId, immutable.batchId, immutable.hash);
  for (let i = 0; i < 180; i++) {
    row = await saveWriting(profileId, row.id, row.revision, { ...content, markdown: 'New draft ' + i });
    await queueWriting(profileId, row);
  }
  expect(await db.table('syncEvents').where('[profileId+type]').equals([profileId, 'writing_version']).count()).toBe(2);
  expect((await syncedWriting(profileId))[0].version).toMatchObject({ revision: row.revision, parents: [first], markdown: 'New draft 179' });
  expect(await pendingSyncBatch(profileId, db, { writingBefore: 0 })).toBeUndefined();
  const next = (await pendingSyncBatch(profileId))!;
  expect(next.batch.events[0].payload).toMatchObject({ revision: row.revision, parents: [first] });
  await appendSyncEvent(profileId, { type: 'setting', payload: { key: 'locale', value: 'en' } });
  expect((await nextSyncUpload(profileId, scope, db, { skipWriting: true }))?.batch.formatVersion).toBe(1);
  expect((await db.table('syncBatches').get([profileId, next.deviceId, next.batchId])).hash).toBe(next.hash);
});

it('preserves branch text and DOCX in both backup round trips, then merges without losing alternatives', async () => {
  const local = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, markdown: 'Local only' });
  await queueWriting(profileId, local);
  const remote = { ...local, revision: crypto.randomUUID(), markdown: 'Other device only', docx: 'UEsDBA==', deleted: true, parents: [] };
  await deliver(remote);
  expect(await applyWritingSync(profileId)).toEqual({ applied: 0, conflicts: 1 });
  const portable = await restoreWriting('writing-import', await exportWriting(profileId));
  const full = (await readWriting(await importBackup(await inspectBackup(await exportBackup(profileId))))).documents;
  for (const docs of [portable, full]) {
    expect(docs).toHaveLength(2);
    expect(docs.map(row => row.markdown)).toEqual(expect.arrayContaining(['Local only', 'Other device only']));
    expect(docs.find(row => row.markdown === 'Other device only')).toMatchObject({ docx: remote.docx, deleted: false });
  }
  const [conflict] = await writingBranches(profileId);
  await expect(resolveWritingBranches(profileId, local.id, local.revision, [local.revision], 'local')).rejects.toThrow('WRITING_CONFLICT');
  const parents = conflict.heads.map(head => head.revision);
  const resolved = await resolveWritingBranches(profileId, local.id, local.revision, parents, 'local');
  expect(await writingBranches(profileId)).toEqual([]);
  expect((await syncedWriting(profileId))[0].version).toMatchObject({ revision: resolved.revision, parents, markdown: 'Local only' });
  expect(await writingHistory(profileId, local.id)).toContainEqual(expect.objectContaining({ revision: remote.revision, docx: remote.docx }));
});

it('keeps oversized trash recoverable until purge and does not replay an older active copy locally', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, markdown: 'Earlier version' });
  await queueWriting(profileId, original);
  await pendingSyncBatch(profileId);
  const body = 'x'.repeat(221_000);
  const active = await saveWriting(profileId, original.id, original.revision, { ...content, markdown: body });
  const trash = await saveWriting(profileId, active.id, active.revision, { ...writingFields(active), deleted: true });
  await queueWriting(profileId, trash);
  expect((await syncedWriting(profileId))[0].version).toMatchObject({ markdown: '', deleted: true, parents: [original.revision] });
  expect((await readWriting(profileId)).documents[0].markdown).toBe(body);
  await purgeWriting(profileId, [trash.id]);
  const prior: WritingRevision = { ...original, revision: crypto.randomUUID() };
  await deliver({ ...prior, parents: [original.revision] });
  const fresh = { ...original, id: crypto.randomUUID(), revision: crypto.randomUUID() };
  await deliver({ ...fresh, parents: [] });
  db.close(); await db.open();
  await applyWritingSync(profileId);
  expect((await readWriting(profileId)).documents.map(row => row.id)).toEqual([fresh.id]);
});

it('retains the local purge marker when no tombstone could be queued', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original);
  await settings.delete('profile:local:syncConsent');
  const trash = await saveWriting(profileId, original.id, original.revision, { ...content, deleted: true });
  await expect(queueWriting(profileId, trash)).rejects.toThrow('SYNC_NOT_BOUND');
  await purgeWriting(profileId, [trash.id]);
  expect(await applyWritingSync(profileId)).toEqual({ applied: 0, conflicts: 0 });
  expect((await readWriting(profileId)).documents).toEqual([]);
});
