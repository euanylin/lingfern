import { beforeEach, expect, it, vi } from 'vitest';
import Dexie from 'dexie';
import { addAttachments, providerAttachments } from '../src/app/writing/attachments';
import { db, profiles, settings, syncClocks } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { appendSyncEvent, nextSyncUpload, pendingSyncBatch, receiveSyncBatch, confirmSyncBatch } from '../src/data/sync';
import { allowSyncUpload, pauseSyncConfiguration, readSyncConsent, readSyncState, requestSyncNow, stopSyncUpload, synchronize } from '../src/data/syncClient';
import { pendingWriting, saveWritingEdits, exportWriting, restoreWriting, purgeWriting, readWriting, saveWriting, writingHistory, deleteWritingVersion } from '../src/data/writing';
import { prepareWritingUploads, applyWritingSync, queueWriting, resolveWritingBranches, saveWritingBranch, syncedWriting } from '../src/data/writingSync';
import { writingBranches } from '../src/data/writingBranches';
import { validateSyncBatch } from '../src/shared/sync';
import { writingFields, writingSyncFits, writingSyncLimit, type WritingRevision, type WritingSyncVersion } from '../src/shared/writing';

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

async function receiveBranches(id: string, count: number) {
  const deviceId = 'peer', occurredAt = new Date().toISOString();
  const remote = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: scope.profileId,
    deviceId, batchId: crypto.randomUUID(), events: Array.from({ length: count }, (_, i) => ({
      type: 'writing_version', id: crypto.randomUUID(), deviceId, counter: i + 1, occurredAt,
      payload: { ...content, id, updatedAt: occurredAt, revision: crypto.randomUUID(), markdown: 'Branch ' + i, parents: [] },
    })) });
  await receiveSyncBatch(profileId, remote.batch, remote.hash);
  return remote;
}

it('merges more than two groups of v4 heads and archives the alternatives once', async () => {
  const id = crypto.randomUUID();
  await receiveBranches(id, 61);
  const [{ heads }] = await writingBranches(profileId);
  const chosen = heads.at(-1)!;
  const merged = await resolveWritingBranches(profileId, id, undefined, heads, chosen.revision);
  const { batch } = (await pendingSyncBatch(profileId))!;
  const rows = batch.events.flatMap(event => event.type === 'writing_version' ? [event.payload] : []);
  expect(batch.formatVersion).toBe(4);
  expect(rows.map(row => row.parents.length)).toEqual([30, 30, 3]);
  expect(rows.every(row => row.markdown === chosen.markdown)).toBe(true);
  expect(rows.flatMap(row => row.parents).sort()).toEqual([...heads, ...rows.slice(0, -1)].map(row => row.revision).sort());
  expect((await writingHistory(profileId, id)).map(row => row.revision).sort()).toEqual(heads.slice(0, -1).map(row => row.revision).sort());
  expect(await syncedWriting(profileId)).toEqual([{ id, conflict: false, version: { ...merged, parents: rows.at(-1)!.parents } }]);
});

it('keeps the chosen document readable as large merge batches arrive in either order', async () => {
  const id = crypto.randomUUID();
  const body = { ...content, markdown: '文'.repeat(73_000), docx: 'QUJD', originalDocx: 'REVG' };
  const local = await saveWriting(profileId, id, undefined, body);
  const roots = await receiveBranches(id, 31);
  const [{ heads }] = await writingBranches(profileId);
  const merged = await resolveWritingBranches(profileId, id, local.revision, heads, 'local');
  const first = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, first.deviceId, first.batchId, first.hash);
  const last = (await pendingSyncBatch(profileId))!;
  for (const { batch } of [first, last]) {
    expect(batch.formatVersion).toBe(4);
    expect(batch.events).toHaveLength(1);
    expect(batch.events[0].payload).toMatchObject(body);
  }
  for (const [start, end] of [[first, last], [last, first]]) {
    const peer = start.batchId;
    await syncClocks.add({ profileId: peer, logicalProfileId: scope.profileId, deviceId: peer, counter: 0 });
    await receiveSyncBatch(peer, start.batch, start.hash);
    expect(await applyWritingSync(peer)).toEqual({ applied: 1, conflicts: 0 });
    expect((await readWriting(peer)).documents[0]).toMatchObject(body);
    await receiveSyncBatch(peer, roots.batch, roots.hash);
    expect((await applyWritingSync(peer)).conflicts).toBe(1);
    await receiveSyncBatch(peer, end.batch, end.hash);
    expect((await applyWritingSync(peer)).conflicts).toBe(0);
    expect((await syncedWriting(peer)).map(head => head.version.revision)).toEqual([merged.revision]);
    expect((await readWriting(peer)).documents[0]).toMatchObject(body);
  }
});

it('keeps every step of a wide local-only deletion body-free, including a shorter final step', async () => {
  const id = crypto.randomUUID();
  const body = { ...content, markdown: 'x'.repeat(219_000), docx: 'QUJD', originalDocx: 'REVG' };
  const draft = await saveWriting(profileId, id, undefined, body);
  const parents = Array.from({ length: 30 }, () => crypto.randomUUID());
  await db.table('writingSyncBase').put({ profileId, id, local: draft.revision, parents });
  const trash = await saveWriting(profileId, id, draft.revision, { ...body, deleted: true });
  await queueWriting(profileId, trash);
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  await receiveBranches(id, 30);
  const [{ heads }] = await writingBranches(profileId);
  const merged = await resolveWritingBranches(profileId, id, trash.revision, heads, 'local');
  expect(merged).toMatchObject({ ...body, deleted: true });
  const rows = (await pendingSyncBatch(profileId))!.batch.events.flatMap(event => event.type === 'writing_version' ? [event.payload] : []);
  expect(rows.map(row => row.parents.length)).toEqual([30, 2]);
  expect(writingSyncFits(merged, rows[1].parents)).toBe(true);
  expect(rows.every(row => row.deleted && !row.markdown && !row.docx && !row.originalDocx)).toBe(true);
});

it('removes all unsealed merge bodies on purge without losing the shared parents', async () => {
  const id = crypto.randomUUID();
  const local = await saveWriting(profileId, id, undefined, { ...content, markdown: 'Unsent draft' });
  await receiveBranches(id, 31);
  const [{ heads }] = await writingBranches(profileId);
  const merged = await resolveWritingBranches(profileId, id, local.revision, heads, 'local');
  const edited = await saveWriting(profileId, id, merged.revision, { ...content, markdown: 'Unsent edit' });
  await queueWriting(profileId, edited);
  const trash = await saveWriting(profileId, id, edited.revision, { ...writingFields(edited), deleted: true });
  await queueWriting(profileId, trash);
  await purgeWriting(profileId, [trash]);
  const rows = (await pendingSyncBatch(profileId))!.batch.events.flatMap(event => event.type === 'writing_version' ? [event.payload] : []);
  expect(rows.every(row => row.deleted && !row.markdown)).toBe(true);
  expect(rows.flatMap(row => row.parents)).toEqual(expect.arrayContaining(heads.map(row => row.revision)));
  expect((await syncedWriting(profileId)).map(head => head.version.revision)).toEqual([trash.revision]);
});

it('rolls back a merge when the selected body cannot carry even two parents', async () => {
  const id = crypto.randomUUID();
  const sample = { ...content, id, revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), markdown: '' };
  const bytes = new TextEncoder().encode(JSON.stringify({ ...sample, parents: [id] })).length;
  const local = await saveWriting(profileId, id, undefined, { ...content, markdown: 'x'.repeat(writingSyncLimit - bytes) });
  await receiveBranches(id, 31);
  const [{ heads }] = await writingBranches(profileId);
  expect(writingSyncFits(local, [heads[0].revision])).toBe(true);
  await expect(resolveWritingBranches(profileId, id, local.revision, heads, 'local')).rejects.toThrow('WRITING_SYNC_SIZE');
  expect((await readWriting(profileId)).documents).toEqual([local]);
  expect(await writingHistory(profileId, id)).toEqual([]);
  expect(await pendingSyncBatch(profileId)).toBeUndefined();
  expect((await writingBranches(profileId))[0].heads).toEqual(heads);
});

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

it('orders restored writing history by time without rounding the original values', async () => {
  const id = crypto.randomUUID();
  const times = ['2026-09-27T10:00:00Z', '2026-09-27T10:00:00.002Z', '2026-09-27T10:00:00.00203Z'];
  await db.table('writingVersions').bulkPut(times.map(updatedAt => ({
    ...content, profileId, id, updatedAt, revision: crypto.randomUUID(),
  })));
  expect((await writingHistory(profileId, id)).map(row => row.updatedAt)).toEqual(times.toReversed());
});

it('backs up a pending live document and its next revision without creating a conflict or editing the workspace', async () => {
  const first = { ...content, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), parents: [] };
  const backups = async () => [
    (await exportWriting(profileId)).documents,
    (await inspectBackup(await exportBackup(profileId))).records.writingDocuments,
  ];
  await deliver(first);
  for (const docs of await backups()) {
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ id: first.id, markdown: first.markdown });
  }
  expect((await readWriting(profileId)).documents).toEqual([]);
  expect(await writingBranches(profileId)).toEqual([]);
  await applyWritingSync(profileId);

  const second = { ...first, revision: crypto.randomUUID(), markdown: 'New text', docx: 'UEsDBA==', parents: [first.revision] };
  await deliver(second);
  for (const docs of await backups()) {
    expect(docs).toHaveLength(2);
    expect(docs.find(row => row.id === first.id)?.markdown).toBe(first.markdown);
    expect(docs.find(row => row.id !== first.id)).toMatchObject({ markdown: second.markdown, docx: second.docx });
  }
  expect(await writingBranches(profileId)).toEqual([]);
  expect((await readWriting(profileId)).documents[0].markdown).toBe(first.markdown);
  await applyWritingSync(profileId);
  for (const docs of await backups()) expect(docs.map(row => row.markdown)).toEqual([second.markdown]);

  const trash = { ...second, revision: crypto.randomUUID(), markdown: 'Last edit', deleted: true, parents: [second.revision] };
  await deliver(trash);
  for (const docs of await backups()) {
    expect(docs).toHaveLength(2);
    expect(docs.find(row => row.id !== first.id)).toMatchObject({ deleted: true, markdown: trash.markdown, docx: trash.docx });
  }
  expect(await writingBranches(profileId)).toEqual([]);
  await applyWritingSync(profileId);
  for (const docs of await backups()) {
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ deleted: true, markdown: trash.markdown });
  }
});

it('keeps a deleted conflict recoverable without sending it as a live draft in a backup attachment', async () => {
  const local = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, markdown: 'Local only' });
  await queueWriting(profileId, local);
  const remote = { ...local, revision: crypto.randomUUID(), markdown: 'Deleted elsewhere', deleted: true, parents: [] };
  await deliver(remote);
  await applyWritingSync(profileId);
  const backup = await exportWriting(profileId);
  const copy = backup.documents.find(doc => doc.revision === remote.revision)!;
  expect(copy).toMatchObject({ deleted: false, markdown: remote.markdown });
  const send = async () => {
    const { items, failure } = await addAttachments([], [new File([JSON.stringify(backup)], 'drafts.json')]);
    expect(failure).toBeUndefined();
    return providerAttachments(items, false);
  };
  const visible = JSON.stringify({ title: local.title, markdown: local.markdown });
  expect(await send()).toMatchObject([{ text: visible }]);
  copy.revision = (copy.revision[0] === '0' ? '1' : '0') + copy.revision.slice(1);
  copy.markdown = 'Edited copy';
  expect(await send()).toMatchObject([{ text: visible + '\n' + JSON.stringify({ title: copy.title, markdown: copy.markdown }) }]);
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

it.each([false, true])('keeps the full trash checkpoint when a peer wins a conflict (restored=%s)', async restored => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original);
  await pendingSyncBatch(profileId);
  const large = { ...content, markdown: 'Local draft', docx: 'QUJD'.repeat(56_000), originalDocx: 'UEsDBA==' };
  const active = await saveWriting(profileId, original.id, original.revision, large);
  const trash = await saveWriting(profileId, original.id, active.revision, { ...large, deleted: true });
  await queueWriting(profileId, trash);
  const local = restored ? await saveWriting(profileId, original.id, trash.revision, large) : trash;
  const remote = { ...original, revision: crypto.randomUUID(), markdown: 'Peer draft', parents: [original.revision] };
  await deliver(remote);
  const merged = await resolveWritingBranches(profileId, original.id, local.revision, [trash.revision, remote.revision], remote.revision);
  expect(merged.markdown).toBe(remote.markdown);
  const history = await writingHistory(profileId, original.id);
  expect(history.find(row => row.revision === trash.revision)).toEqual(trash);
  expect(await writingBranches(profileId)).toEqual([]);
});

it.each([false, true])('recovers only the matching local deletion for conflict copies and merges (restored=%s)', async restored => {
  const large = { ...content, docx: 'QUJD'.repeat(56_000), originalDocx: 'UEsDBA==' };
  const draft = await saveWriting(profileId, crypto.randomUUID(), undefined, large);
  const trash = await saveWriting(profileId, draft.id, draft.revision, { ...large, deleted: true });
  await queueWriting(profileId, trash);
  const local = restored ? await saveWriting(profileId, draft.id, trash.revision, content) : trash;
  const remote = { ...content, id: draft.id, revision: crypto.randomUUID(), updatedAt: trash.updatedAt,
    markdown: '', deleted: true, parents: [] };
  await db.table('writingVersions').put({ ...trash, profileId: 'other', revision: remote.revision });
  await deliver(remote);
  const [branch] = await writingBranches(profileId);
  expect(branch.heads.find(head => head.revision === remote.revision)).toEqual(remote);
  const head = branch.heads.find(head => head.revision === trash.revision)!;
  const portable = await exportWriting(profileId);
  const full = await inspectBackup(await exportBackup(profileId));
  for (const documents of [portable.documents, full.records.writingDocuments]) {
    expect(documents.filter(row => row.docx === large.docx)).toHaveLength(restored ? 0 : 1);
  }
  const copied = await saveWritingBranch(profileId, head);
  expect(copied).toMatchObject({ deleted: false, docx: large.docx, originalDocx: large.originalDocx });
  const merged = await resolveWritingBranches(profileId, draft.id, local.revision, [trash.revision, remote.revision], trash.revision);
  expect(writingFields(merged)).toEqual({ ...large, deleted: true });
  const [wire] = await syncedWriting(profileId);
  expect(wire.version).toMatchObject({ revision: merged.revision, markdown: '', deleted: true });
  expect(wire.version.docx).toBeUndefined();
  expect(wire.version.originalDocx).toBeUndefined();
});

it('keeps a local deletion private across shorter merges and rechecks a preview before using it', async () => {
  const large = { ...content, markdown: 'x'.repeat(219_000) };
  const draft = await saveWriting(profileId, crypto.randomUUID(), undefined, large);
  const parents = Array.from({ length: 30 }, () => crypto.randomUUID());
  const id = draft.id;
  await db.table('writingSyncBase').put({ profileId, id, local: draft.revision, parents });
  const trash = await saveWriting(profileId, id, draft.revision, { ...large, deleted: true });
  expect(writingSyncFits(trash, parents)).toBe(false);
  await queueWriting(profileId, trash);
  const peer = { ...draft, revision: crypto.randomUUID(), markdown: 'Peer draft', parents: [] };
  await deliver(peer);
  const [first] = await writingBranches(profileId);
  const merged = await resolveWritingBranches(profileId, id, trash.revision, first.heads, 'local');
  expect(writingSyncFits(merged, [trash.revision, peer.revision])).toBe(true);
  expect((await syncedWriting(profileId))[0].version.markdown).toBe('');

  const active = await saveWriting(profileId, id, merged.revision, content);
  await appendSyncEvent(profileId, { type: 'writing_version', payload: { ...peer, revision: crypto.randomUUID(), parents: [peer.revision] } });
  const [next] = await writingBranches(profileId);
  const preview = next.heads.find(head => head.revision === merged.revision)!;
  expect(preview.markdown).toBe(large.markdown);
  await deleteWritingVersion(profileId, id, merged.revision);
  await expect(saveWritingBranch(profileId, preview)).rejects.toThrow('WRITING_CONFLICT');
  await expect(resolveWritingBranches(profileId, id, active.revision, next.heads, preview.revision)).rejects.toThrow('WRITING_CONFLICT');
  expect((await readWriting(profileId)).documents).toEqual([active]);
});

it.each(['local', 'adopted', 'full'])('respects a superseded trash marker when retaining the local version (%s)', async mode => {
  const id = crypto.randomUUID();
  const body = { ...content, deleted: true, markdown: '', docx: 'QUJD', originalDocx: 'REVG' };
  const sample = { ...body, id, revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), parents: [id, id] };
  body.markdown = mode === 'full' ? 'Shared text' : 'x'.repeat(writingSyncLimit - JSON.stringify(sample).length);
  const local = await saveWriting(profileId, id, undefined, body);
  await receiveBranches(id, 3);
  const [first] = await writingBranches(profileId);
  await resolveWritingBranches(profileId, id, local.revision, first.heads, 'local');
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  let [{ version }] = await syncedWriting(profileId);
  expect(version.markdown).toBe(mode === 'full' ? body.markdown : '');
  if (mode === 'adopted') {
    version = { ...version, revision: crypto.randomUUID(), parents: [version.revision] };
    await deliver(version);
    expect((await applyWritingSync(profileId)).applied).toBe(1);
  }
  for (const markdown of ['Peer A', 'Peer B']) {
    await deliver({ ...version, markdown, deleted: false, revision: crypto.randomUUID(), parents: [version.revision] });
  }
  expect((await applyWritingSync(profileId)).conflicts).toBe(1);
  const [next] = await writingBranches(profileId);
  expect(next.heads).toHaveLength(2);
  const merged = await resolveWritingBranches(profileId, id, next.local!.revision, next.heads, 'local');
  expect(merged).toMatchObject(body);
  expect(writingSyncFits(merged, next.heads.map(head => head.revision))).toBe(true);
  const [wire] = await syncedWriting(profileId);
  expect(wire.version.deleted).toBe(true);
  expect(wire.version.markdown).toBe(version.markdown);
  expect(wire.version.docx).toBe(version.docx);
  expect(wire.version.originalDocx).toBe(version.originalDocx);
});

it('applies new trash metadata while preserving local text and Word files', async () => {
  const id = crypto.randomUUID(), revision = crypto.randomUUID(), updatedAt = new Date().toISOString();
  const original = { ...content, folder: 'Projects', docx: 'QUJD', originalDocx: 'REVG' };
  await deliver({ ...original, id, revision, updatedAt, parents: [] });
  await applyWritingSync(profileId);
  const moved = { title: 'Final', folder: 'Completed', deleted: true };
  await deliver({ ...moved, id, revision: crypto.randomUUID(), updatedAt, parents: [revision], markdown: '' });
  expect(await applyWritingSync(profileId)).toEqual({ applied: 1, conflicts: 0 });
  expect(await applyWritingSync(profileId)).toEqual({ applied: 0, conflicts: 0 });
  expect((await readWriting(profileId)).documents).toMatchObject([{ ...original, ...moved }]);
  expect(await writingHistory(profileId, id)).toMatchObject([original]);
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
  await purgeWriting(profileId, [trash]);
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
  await purgeWriting(profileId, [trash]);
  expect(await applyWritingSync(profileId)).toEqual({ applied: 0, conflicts: 0 });
  expect((await readWriting(profileId)).documents).toEqual([]);
  expect(await pendingSyncBatch(profileId)).toBeUndefined();
});

it.each(['current', 'paused', 'replaced'])('honours the %s grant when purging before a trash enqueue can retry', async state => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original, { saved: true });
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  await syncClocks.put({ profileId: 'peer', logicalProfileId: scope.profileId, deviceId: 'peer', counter: 0 });
  await receiveSyncBatch('peer', sealed.batch, sealed.hash);
  await applyWritingSync('peer');

  const draft = await saveWriting(profileId, original.id, original.revision, { ...content, markdown: 'Private edit' });
  await queueWriting(profileId, draft, { saved: true });
  const trash = await saveWriting(profileId, draft.id, draft.revision, { ...writingFields(draft), deleted: true });
  const events = db.table('syncEvents');
  const fail = () => { throw new Error('SYNTHETIC_QUEUE_FAILURE'); };
  events.hook('creating', fail);
  try {
    await expect(queueWriting(profileId, trash, { saved: true })).rejects.toThrow('SYNTHETIC_QUEUE_FAILURE');
  } finally { events.hook('creating').unsubscribe(fail); }
  expect((await pendingWriting(profileId)).get(trash.id)?.revision).toBe(trash.revision);
  if (state !== 'current') await stopSyncUpload(profileId, scope);
  if (state === 'replaced') await allowSyncUpload(profileId, scope, summary);
  await purgeWriting(profileId, [trash]);
  expect((await readWriting(profileId)).documents).toEqual([]);
  expect(await pendingWriting(profileId)).toEqual(new Map());
  const next = await pendingSyncBatch(profileId);
  if (state !== 'current') {
    expect(next).toBeUndefined();
    return;
  }
  expect(next?.batch.events).toHaveLength(1);
  expect(next?.batch.events[0].payload).toMatchObject({ id: original.id, revision: trash.revision, deleted: true,
    parents: [original.revision], markdown: '' });
  expect(JSON.stringify(next)).not.toContain('Private edit');
  await receiveSyncBatch('peer', next!.batch, next!.hash);
  await applyWritingSync('peer');
  expect((await readWriting('peer')).documents).toMatchObject([{ deleted: true, markdown: content.markdown }]);
});

it('keeps sealed work and only sends the queued deletion after purging a later draft', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original);
  const sealed = (await pendingSyncBatch(profileId))!;
  const trash = await saveWriting(profileId, original.id, original.revision, {
    ...content, deleted: true, markdown: 'Unshared text', docx: 'UEsDBA==', originalDocx: 'UEsDBAE=',
  });
  await queueWriting(profileId, trash);
  await purgeWriting(profileId, [trash]);
  expect(await pendingSyncBatch(profileId)).toEqual(sealed);
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  const next = (await pendingSyncBatch(profileId))!;
  expect(next.batch.events).toHaveLength(1);
  const deletion = next.batch.events[0].payload;
  expect(deletion).toMatchObject({ id: original.id, deleted: true, markdown: '', parents: [original.revision] });
  expect(deletion).not.toHaveProperty('docx');
  expect(deletion).not.toHaveProperty('originalDocx');
  expect((await validateSyncBatch(next.batch)).hash).toBe(next.hash);
  await syncClocks.put({ profileId: 'peer', logicalProfileId: scope.profileId, deviceId: 'peer', counter: 0 });
  for (const batch of [sealed, next]) {
    await receiveSyncBatch('peer', batch.batch, batch.hash);
    expect(await applyWritingSync('peer')).toEqual({ applied: 1, conflicts: 0 });
  }
  expect((await readWriting('peer')).documents).toMatchObject([{ deleted: true, markdown: original.markdown }]);
});

it('does not revive an unsent draft on reconnect or discard unrelated outbox entries', async () => {
  const draft = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const other = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, draft);
  await queueWriting(profileId, other);
  const peer = { ...draft, revision: crypto.randomUUID(), parents: [] };
  const event = { type: 'writing_version' as const, payload: peer };
  await appendSyncEvent('other-profile', event);
  const imported = await appendSyncEvent(profileId, event);
  await db.table('syncEvents').update([profileId, imported.id], { deviceId: 'other-device' });
  const consent = (await settings.get('profile:local:syncConsent'))!;
  await settings.delete(consent.key);
  const trash = await saveWriting(profileId, draft.id, draft.revision, { ...content, deleted: true });
  await purgeWriting(profileId, [trash]);
  await settings.put(consent);
  const next = (await nextSyncUpload(profileId, scope))!;
  expect(next.batch.events.map(row => row.payload)).toEqual([{ ...other, parents: [] }]);
  expect(await db.table('syncEvents').get([profileId, imported.id])).toMatchObject({ deviceId: 'other-device', payload: peer });
  expect((await pendingSyncBatch('other-profile'))?.batch.events[0].payload).toEqual(peer);
});

it('retains the sealed parents of an unsent conflict resolution when purging', async () => {
  const initial = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, initial);
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  const draft = await saveWriting(profileId, initial.id, initial.revision, { ...content, markdown: 'Private change' });
  await queueWriting(profileId, draft);
  const peer = { ...initial, revision: crypto.randomUUID(), markdown: 'Other branch', parents: [] };
  await deliver(peer);
  const merged = await resolveWritingBranches(profileId, initial.id, draft.revision, [draft.revision, peer.revision], 'local');
  const trash = await saveWriting(profileId, initial.id, merged.revision, { ...writingFields(merged), deleted: true });
  await queueWriting(profileId, trash);
  await purgeWriting(profileId, [trash]);
  const next = (await pendingSyncBatch(profileId))!;
  expect(JSON.stringify(next.batch)).not.toContain('Private change');
  expect(await syncedWriting(profileId)).toEqual([
    expect.objectContaining({ conflict: false, version: expect.objectContaining({ deleted: true, markdown: '' }) }),
  ]);
});

it('ignores a superseded trash event when the final purge is local only', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original);
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  const first = await saveWriting(profileId, original.id, original.revision, { ...content, deleted: true });
  await queueWriting(profileId, first);
  const restored = await saveWriting(profileId, original.id, first.revision, content);
  await queueWriting(profileId, restored);
  await settings.delete('profile:local:syncConsent');
  const trash = await saveWriting(profileId, original.id, restored.revision, { ...content, deleted: true });
  await purgeWriting(profileId, [trash]);
  expect(await pendingSyncBatch(profileId)).toBeUndefined();
  expect(await syncedWriting(profileId)).toEqual([{ id: original.id, version: { ...original, parents: [] }, conflict: false }]);
});

it('rejects a pre-purge candidate if deletion completes while the batch is being sealed', async () => {
  const trash = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, deleted: true });
  await queueWriting(profileId, trash);
  const transaction = db.transaction.bind(db);
  const seal = vi.spyOn(db, 'transaction').mockImplementation((...args) => {
    seal.mockRestore();
    expect(args[0]).toBe('rw');
    return Dexie.Promise.resolve(purgeWriting(profileId, [trash])).then(() => transaction(...args));
  });
  try { await expect(pendingSyncBatch(profileId)).rejects.toThrow('SYNC_LOCAL_CHANGED'); }
  finally { seal.mockRestore(); }
  expect(await db.table('syncBatches').count()).toBe(0);
  expect((await pendingSyncBatch(profileId))?.batch.events[0].payload).toMatchObject({ deleted: true, markdown: '' });
});

it('rolls back the document, versions and queue together when removing an unsent body fails', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const trash = await saveWriting(profileId, original.id, original.revision, { ...content, deleted: true });
  await queueWriting(profileId, trash);
  const events = db.table('syncEvents');
  const fail = () => { throw new Error('storage failure'); };
  events.hook('updating', fail);
  try { await expect(purgeWriting(profileId, [trash])).rejects.toThrow('storage failure'); }
  finally { events.hook('updating').unsubscribe(fail); }
  expect((await readWriting(profileId)).documents).toEqual([trash]);
  expect(await writingHistory(profileId, trash.id)).toEqual([original]);
  expect((await syncedWriting(profileId))[0].version).toMatchObject(trash);
  expect(await db.table('writingSyncBase').get([profileId, trash.id])).not.toHaveProperty('purged');
});

it('keeps a wide merge within the wire format when removing its unsent ancestors', async () => {
  const trash = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, deleted: true });
  const branches = Array.from({ length: 2 }, () => ({
    ...trash, revision: crypto.randomUUID(), deleted: false, parents: Array.from({ length: 16 }, () => crypto.randomUUID()),
  }));
  for (const payload of branches) await appendSyncEvent(profileId, { type: 'writing_version', payload });
  await appendSyncEvent(profileId, { type: 'writing_version', payload: { ...trash, parents: branches.map(row => row.revision) } });
  await purgeWriting(profileId, [trash]);
  const next = (await pendingSyncBatch(profileId))!;
  const { batch } = await validateSyncBatch(next.batch);
  const versions = batch.events.flatMap(row => row.type === 'writing_version' ? [row.payload] : []);
  expect(versions.every(row => row.deleted && !row.markdown)).toBe(true);
  expect(versions.flatMap(row => row.parents)).toEqual(expect.arrayContaining(branches.flatMap(row => row.parents)));
  expect(await syncedWriting(profileId)).toEqual([
    expect.objectContaining({ conflict: false, version: expect.objectContaining({ revision: trash.revision, deleted: true }) }),
  ]);
});

const summary = { account: { id: 1, login: 'synthetic' }, csrfToken: 't'.repeat(43), syncAvailable: true,
  bindings: [{ owner: 'synthetic', name: 'data', profileId: scope.profileId, disabled: false, bindingVersion: scope.bindingVersion }] };
const consent = async () => (await readSyncConsent(profileId))!;
const prepare = async () => prepareWritingUploads(profileId, (await consent()).id);

it('retains a failed enqueue through reload, reports repeated failure and retries only the saved revision', async () => {
  const row = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const events = db.table('syncEvents');
  const fail = () => { throw new Error('SYNTHETIC_QUEUE_FAILURE'); };
  const posted: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) return Response.json({ scope, commit: 'c'.repeat(40), cursor: 'initial', total: 0, files: [], batches: [] });
    if (path !== '/api/sync/batches') throw new Error('Unexpected request');
    const { batch, hash } = JSON.parse(init.body as string);
    posted.push(batch.events[0].payload.revision);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  const manual = async () => {
    await requestSyncNow(profileId, scope);
    await synchronize(profileId, await consent(), async () => {}, new AbortController().signal);
  };
  try {
    events.hook('creating', fail);
    await expect(queueWriting(profileId, row, { saved: true })).rejects.toThrow('SYNTHETIC_QUEUE_FAILURE');
    db.close();
    await db.open();
    expect((await pendingWriting(profileId)).get(row.id)).toEqual({ revision: row.revision, reason: 'queueFailed' });
    await expect(manual()).rejects.toThrow('WRITING_QUEUE_FAILED');
    expect(await readSyncState(profileId, scope)).toMatchObject({ phase: 'error', error: 'WRITING_QUEUE_FAILED' });
    expect(posted).toEqual([]);
    expect((await readWriting(profileId)).documents).toEqual([row]);
    events.hook('creating').unsubscribe(fail);
    await manual();
    await manual();
    expect(posted).toEqual([row.revision]);
    expect(await readSyncState(profileId, scope)).toMatchObject({ phase: 'synced' });
    expect(await pendingWriting(profileId)).toEqual(new Map());
    expect(await writingHistory(profileId, row.id)).toEqual([]);
  } finally {
    events.hook('creating').unsubscribe(fail);
    vi.unstubAllGlobals();
  }
});

it('does not requeue earlier local work or old grants through account and binding changes', async () => {
  const original = await consent();
  const first = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await settings.put({ key: 'activeProfile', value: 'other' });
  await expect(prepareWritingUploads(profileId, original.id)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await queueWriting(profileId, first, { saved: true });
  expect(await syncedWriting(profileId)).toEqual([]);
  await settings.put({ key: 'activeProfile', value: profileId });
  await stopSyncUpload(profileId, scope);
  const before = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const current = await allowSyncUpload(profileId, scope, summary);
  await expect(prepareWritingUploads(profileId, original.id)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  await queueWriting(profileId, first, { saved: true });
  await queueWriting(profileId, before, { saved: true });
  await prepare();
  expect(await syncedWriting(profileId)).toEqual([]);
  const edited = await saveWriting(profileId, first.id, first.revision, { ...content, markdown: 'Now eligible' });
  const rebound = { ...current, scope: { ...scope, bindingVersion: 'b'.repeat(43) } };
  await settings.put({ key: 'profile:local:syncConsent', value: JSON.stringify(rebound) });
  await prepare();
  expect(await syncedWriting(profileId)).toEqual([]);
  await settings.put({ key: 'profile:local:syncConsent', value: JSON.stringify({ ...current, answers: true, chats: true }) });
  await prepare();
  expect((await syncedWriting(profileId)).map(row => row.version.revision)).toEqual([edited.revision]);
});

it('ignores superseded, purged, already linked and restored ZIP rows while recovering explicit imports', async () => {
  const stale = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const [edited] = await saveWritingEdits(profileId, [{ id: stale.id, expected: stale.revision, content: { ...content, markdown: 'Current' } }]);
  await queueWriting(profileId, stale, { saved: true });
  expect((await pendingWriting(profileId)).get(edited.id)?.revision).toBe(edited.revision);
  const trash = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...content, deleted: true });
  await purgeWriting(profileId, [trash]);
  const [copy] = await restoreWriting(profileId, await exportWriting(profileId));
  const linked = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await deliver({ ...linked, revision: crypto.randomUUID(), parents: [] });
  const adopted = { ...linked, id: crypto.randomUUID(), revision: crypto.randomUUID(), parents: [] };
  await deliver(adopted);
  await applyWritingSync(profileId);
  const profile = await importBackup(await inspectBackup(await exportBackup(profileId)), 1);
  const fresh = await allowSyncUpload(profile, scope, summary);
  await prepareWritingUploads(profile, fresh.id);
  expect(await syncedWriting(profile)).toEqual([]);
  await settings.put({ key: 'activeProfile', value: profileId });
  await prepare();
  const events = await db.table('syncEvents').where('[profileId+type]').equals([profileId, 'writing_version']).toArray();
  expect(events.filter(event => event.deviceId === 'browser1').map(row => row.payload.id).sort()).toEqual([copy.id, edited.id].sort());
  expect(await pendingWriting(profileId)).toEqual(new Map());
});

it('keeps oversized edits local and resumes from a sealed parent without producing duplicates', async () => {
  const original = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, original, { saved: true });
  const sealed = (await pendingSyncBatch(profileId))!;
  const large = await saveWriting(profileId, original.id, original.revision, { ...content, markdown: '文'.repeat(80_000) });
  await prepare();
  await prepare();
  expect((await pendingWriting(profileId)).get(large.id)?.reason).toBe('tooLarge');
  expect((await pendingSyncBatch(profileId))?.hash).toBe(sealed.hash);
  const next = await saveWriting(profileId, large.id, large.revision, { ...content, markdown: 'Revised' });
  await Promise.all([prepare(), queueWriting(profileId, next, { saved: true })]);
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  const batch = (await pendingSyncBatch(profileId))!;
  expect(batch.batch.events).toHaveLength(1);
  expect(batch.batch.events[0].payload).toMatchObject({ revision: next.revision, parents: [original.revision] });
  expect(await pendingWriting(profileId)).toEqual(new Map());
});

it.each([null, { id: 2, login: 'other' }])('does not recover a pending edit into another session (%j)', async account => {
  const row = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  const transport = vi.fn(async () => Response.json({ ...summary, account }));
  vi.stubGlobal('fetch', transport);
  try {
    await requestSyncNow(profileId, scope);
    await expect(synchronize(profileId, await consent(), async () => {}, new AbortController().signal)).rejects.toThrow('SYNC_SCOPE_CHANGED');
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport).toHaveBeenCalledWith('/api/session', expect.anything());
    expect((await pendingWriting(profileId)).get(row.id)?.revision).toBe(row.revision);
    expect(await syncedWriting(profileId)).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});

it.each(['history', 'trash'])('blocks stale %s deletion without losing pending sync or local history', async target => {
  await settings.put({ key: 'activeProfile', value: profileId });
  const draft = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await queueWriting(profileId, draft, { saved: true });
  const sealed = (await pendingSyncBatch(profileId))!;
  await confirmSyncBatch(profileId, sealed.deviceId, sealed.batchId, sealed.hash);
  const trash = await saveWriting(profileId, draft.id, draft.revision, { ...content, deleted: true });
  await settings.put({ key: 'activeProfile', value: 'other' });
  const deletion = target === 'history' ? deleteWritingVersion(profileId, draft.id, draft.revision) : purgeWriting(profileId, [trash]);
  await expect(deletion).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await settings.put({ key: 'activeProfile', value: profileId });
  expect((await readWriting(profileId)).documents).toEqual([trash]);
  expect(await writingHistory(profileId, draft.id)).toEqual([draft]);
  expect((await pendingWriting(profileId)).get(draft.id)?.revision).toBe(trash.revision);
  await prepare();
  expect((await pendingSyncBatch(profileId))?.batch.events[0].payload).toMatchObject({ deleted: true, parents: [draft.revision] });
});

it('commits local saves during a configuration pause or profile change without scheduling them on resume', async () => {
  await settings.put({ key: 'activeProfile', value: profileId });
  const resume = await pauseSyncConfiguration(profileId);
  const paused = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await resume();
  await settings.put({ key: 'activeProfile', value: 'other' });
  const inactive = await saveWriting(profileId, crypto.randomUUID(), undefined, content);
  await settings.put({ key: 'activeProfile', value: profileId });
  await prepare();
  expect((await readWriting(profileId)).documents).toEqual(expect.arrayContaining([paused, inactive]));
  expect(await syncedWriting(profileId)).toEqual([]);
  expect(await pendingWriting(profileId)).toEqual(new Map());
});
