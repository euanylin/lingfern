import { beforeEach, expect, it, vi } from 'vitest';
import raw from './fixtures/content/a1-reading.json';
import { advance, attempts, claimSession, createSession, db, exposures, feedbackNotes, markExposure, readWorkspaceDeletion, saveDraft, saveReadingAnnotation, releaseSession, sessionLockName, sessions, settings, submit } from '../src/data/db';
import { deleteLearningRecord, deleteLearningSession, purgeDeletedRecords } from '../src/data/deletion';
import { appendSyncEvent, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { projectSyncEvents, validateSyncBatch } from '../src/shared/sync';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { bootstrapSyncEvents } from '../src/data/db';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });
async function completed() {
  const session = await createSession(raw, 'p'); await claimSession(session.id, 'owner'); await markExposure(session);
  for (const answer of [1, 2, 1]) { await submit(session.id, 'owner', answer); await advance(session.id, 'owner'); }
  await submit(session.id, 'owner', 2);
  await releaseSession(session.id, 'owner');
  const record = (await attempts.where('sessionId').equals(session.id).toArray()).find(item => item.questionId === session.lesson.materials[0].questions[0].id)!;
  await feedbackNotes.put({ id: 'note', profileId: 'p', attemptId: record.id, kind: 'text', content: 'private feedback', unknownReferences: false, createdAt: new Date().toISOString() });
  return { session, record };
}

it('leaves an archive without tombstones intact without scanning its answers or exposures', async () => {
  await completed();
  const answers = await attempts.toArray(), contacts = await exposures.toArray();
  const answerRead = vi.spyOn(attempts, 'where'), exposureRead = vi.spyOn(exposures, 'where');
  try {
    await purgeDeletedRecords('p');
    expect(answerRead).not.toHaveBeenCalled(); expect(exposureRead).not.toHaveBeenCalled();
    expect(await attempts.toArray()).toEqual(answers); expect(await exposures.toArray()).toEqual(contacts);
  } finally { answerRead.mockRestore(); exposureRead.mockRestore(); }
});

it.each([undefined, 'prior:lesson', 's'.repeat(80)])('rolls back a failed deletion across a long history (%s)', async alias => {
  const lesson = structuredClone(raw);
  if (alias) lesson.materials[0].questions[0].id = 'q'.repeat(80);
  const session = await createSession(lesson, 'p');
  const history = Array.from({ length: 160 }, (_, i) => ({ ...session, id: 'history-' + i }));
  await sessions.bulkAdd(history);
  if (alias) await sessions.update(session.id, { syncSessionId: alias });

  const fail = vi.spyOn(sessions, 'bulkDelete').mockRejectedValueOnce(new Error('DISK_FULL'));
  try {
    await expect(deleteLearningSession('p', session.id)).rejects.toThrow('DISK_FULL');
  } finally { fail.mockRestore(); }
  expect(await sessions.count()).toBe(161);
  expect(await readSyncEvents('p', db, ['deletion'])).toEqual([]);

  await deleteLearningSession('p', session.id);
  await purgeDeletedRecords('p');
  expect(await sessions.count()).toBe(160);
  expect(await sessions.get(session.id)).toBeUndefined();
  expect(await sessions.get(history[0].id)).toEqual(history[0]);
  expect(await readSyncEvents('p', db, ['deletion'])).toHaveLength(4);
});

it('deletes private answer/feedback atomically, keeps exposure and immutable batches, and prevents old replay', async () => {
  const { session, record } = await completed();
  await claimSession(session.id, 'owner');
  await saveReadingAnnotation(session.id, 'owner', { materialId: session.lesson.materials[0].id, note: 'private reading note', highlights: [] });
  await releaseSession(session.id, 'owner');
  const sealed = (await pendingSyncBatch('p'))!;
  await deleteLearningRecord('p', record.id);
  expect(await attempts.get(record.id)).toBeUndefined(); expect(await feedbackNotes.get('note')).toBeUndefined();
  expect(await exposures.count()).toBe(1); expect(await attempts.count()).toBe(3);
  expect((await sessions.get(session.id))?.draft).toBeUndefined();
  expect((await sessions.get(session.id))?.readingAnnotations).toBeUndefined();
  expect((await sessions.get(session.id))?.recordsDeleted).toBe(true);
  expect(await db.table('syncBatches').get(['p', sealed.deviceId, sealed.batchId])).toEqual(sealed);
  await receiveSyncBatch('p', sealed.batch, sealed.hash);
  expect(projectSyncEvents(await readSyncEvents('p')).completions.some(event => event.payload.recordId === record.id)).toBe(false);
  await deleteLearningRecord('p', record.id);
  expect((await readSyncEvents('p')).filter(event => event.type === 'deletion')).toHaveLength(1);
  await claimSession(session.id, 'other');
  await expect(submit(session.id, 'other', 2)).rejects.toThrow('RECORD_DELETED');
});

it('blocks deleting a submitted answer while its review tab still holds the session lock', async () => {
  const { session, record } = await completed();
  vi.stubGlobal('navigator', { locks: { query: async () => ({ held: [{ name: sessionLockName(session.id) }] }) } });
  try {
    await expect(deleteLearningRecord('p', record.id)).rejects.toThrow('BUSY');
    expect(await attempts.get(record.id)).toEqual(record);
  } finally { vi.unstubAllGlobals(); }
});

it('keeps a sequential draft after remote deletion and allows a fresh session with the same questions', async () => {
  const session = await createSession(raw, 'p');
  const questionId = session.lesson.materials[0].questions[0].id;
  await claimSession(session.id, 'owner');
  await saveDraft(session.id, 'owner', 1);
  await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: session.id + ':' + questionId } });
  await purgeDeletedRecords('p');
  await expect(submit(session.id, 'owner', 1)).rejects.toThrow('RECORD_DELETED');
  expect(await attempts.count()).toBe(0);
  expect(await sessions.get(session.id)).toMatchObject({ status: 'active', draft: 1 });
  await releaseSession(session.id, 'owner');
  const fresh = await completed();
  expect(fresh.record.questionId).toBe(questionId);
  await purgeDeletedRecords('p');
  expect(await attempts.get(fresh.record.id)).toEqual(fresh.record);
});

it.each([undefined, 'legacy:import', 's'.repeat(80)])('only hides erased submissions in an open sequential draft (%s)', async alias => {
  const lesson = structuredClone(raw);
  if (alias) lesson.materials[0].questions[0].id = 'q'.repeat(80);
  const { id } = await createSession(lesson, 'p');
  if (alias) await sessions.update(id, { syncSessionId: alias });
  await claimSession(id, 'owner');
  const first = await submit(id, 'owner', 1);
  await advance(id, 'owner');
  const second = await submit(id, 'owner', 2);
  await advance(id, 'owner');
  await saveDraft(id, 'owner', 1);
  const opened = (await sessions.get(id))!, original = [first, second];
  const marker = (targetId: string) => appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId } });
  await marker('unrelated:' + first.questionId);
  expect((await readWorkspaceDeletion(opened, undefined, original)).erasedAnswers.size).toBe(0);
  await marker(first.syncRecordId ?? first.id);
  for (const purged of [false, true]) {
    if (purged) await purgeDeletedRecords('p');
    const result = await readWorkspaceDeletion(opened, undefined, original);
    expect(result.blocked.has(id)).toBe(true);
    expect([...result.erasedAnswers]).toEqual([first.questionId]);
    expect((await readWorkspaceDeletion(opened, undefined, [])).erasedAnswers.size).toBe(0);
  }
  expect(await attempts.get(first.id)).toBeUndefined();
  expect(await attempts.get(second.id)).toEqual(second);
  expect((await sessions.get(id))?.draft).toBe(1);
  await marker(second.syncRecordId ?? second.id);
  expect((await readWorkspaceDeletion(opened, undefined, original)).erasedAnswers).toEqual(new Set([first.questionId, second.questionId]));
});

it.each(['same answer', 'adjacent draft', 'both deleted'])('keeps only an adjacent, undeleted sequential draft (%s)', async scenario => {
  const session = await createSession(raw, 'p');
  await claimSession(session.id, 'owner');
  const first = await submit(session.id, 'owner', 1);
  await feedbackNotes.put({ id: 'private', profileId: 'p', attemptId: first.id, kind: 'text',
    content: 'Deleted feedback', unknownReferences: false, createdAt: new Date().toISOString() });
  if (scenario !== 'same answer') {
    await advance(session.id, 'owner');
    await saveDraft(session.id, 'owner', 2);
  }
  await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: first.id } });
  if (scenario === 'both deleted') {
    const second = session.lesson.materials[0].questions[1].id;
    await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: session.id + ':' + second } });
  }
  await purgeDeletedRecords('p');
  expect(await attempts.get(first.id)).toBeUndefined();
  expect(await feedbackNotes.get('private')).toBeUndefined();
  const current = await sessions.get(session.id);
  const retained = scenario === 'adjacent draft';
  expect(current?.draft).toBe(retained ? 2 : undefined);
  expect(current?.recordsDeleted).toBe(retained ? undefined : true);
  await expect(submit(session.id, 'owner', 2)).rejects.toThrow('RECORD_DELETED');
  const backup = (await inspectBackup(await exportBackup('p'))).records;
  expect(backup.attempts).toEqual([]);
  expect(backup.feedbackNotes).toEqual([]);
  expect(backup.sessions[0].draft).toBe(retained ? 2 : undefined);
});

it.each(['unanswered', 'submitted', 'erased', 'marked'])('resolves a sequential draft once when several previous answers are erased (%s)', async scenario => {
  const session = await createSession(raw, 'p');
  await claimSession(session.id, 'owner');
  const targets: string[] = [];
  for (const answer of [1, 2]) {
    targets.push((await submit(session.id, 'owner', answer)).id);
    await advance(session.id, 'owner');
  }
  await saveDraft(session.id, 'owner', 1);
  await saveReadingAnnotation(session.id, 'owner', { materialId: session.lesson.materials[1].id, note: 'Remove this note', highlights: [] });
  if (scenario === 'submitted' || scenario === 'erased') {
    const current = await submit(session.id, 'owner', 1);
    if (scenario === 'erased') {
      const syncRecordId = 'restored-' + 'x'.repeat(180);
      await attempts.update(current.id, { syncRecordId });
      targets.push(syncRecordId);
    }
  }
  if (scenario === 'marked') targets.push(session.id + ':' + session.lesson.materials[1].questions[0].id);
  for (const targetId of targets) await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId } });
  const update = vi.spyOn(sessions, 'update');
  try {
    await purgeDeletedRecords('p');
    expect(update).toHaveBeenCalledTimes(1);
  } finally { update.mockRestore(); }
  const saved = (await sessions.get(session.id))!;
  expect(saved.readingAnnotations).toBeUndefined();
  const retained = scenario === 'unanswered';
  expect(saved.draft).toBe(retained ? 1 : undefined);
  expect(saved.owner).toBe(retained ? 'owner' : undefined);
  expect(saved.recordsDeleted).toBe(retained ? undefined : true);
  expect(await attempts.count()).toBe(scenario === 'submitted' ? 1 : 0);
});

it('failed deletion rolls back the marker and private text; active or foreign profiles cannot be deleted', async () => {
  const { record } = await completed();
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  db.table('feedbackNotes').hook('deleting', fail);
  try { await expect(deleteLearningRecord('p', record.id)).rejects.toThrow('STORAGE_FAILURE'); }
  finally { db.table('feedbackNotes').hook('deleting').unsubscribe(fail); }
  expect(await attempts.get(record.id)).toEqual(record); expect(await feedbackNotes.get('note')).toBeDefined();
  expect((await readSyncEvents('p')).some(event => event.type === 'deletion')).toBe(false);
  await settings.put({ key: 'activeProfile', value: 'other' });
  await expect(deleteLearningRecord('p', record.id)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await settings.delete('activeProfile');
  const active = await createSession(raw, 'p'); await claimSession(active.id, 'reader');
  const answer = await submit(active.id, 'reader', 1);
  await expect(deleteLearningRecord('p', answer.id)).rejects.toThrow('BUSY');
});

it('incoming tombstones erase restored private answers and keep unrelated profiles intact', async () => {
  const { record } = await completed();
  await attempts.put({ ...record, id: 'foreign', profileId: 'other' });
  const event = { id: 'remote-delete', deviceId: 'remote', counter: 50, occurredAt: '2026-09-30T00:00:00.000Z', type: 'deletion', payload: { target: 'record', targetId: record.id } };
  const batch = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: 'remote-batch', events: [event] });
  await receiveSyncBatch('p', batch.batch, batch.hash);
  const backup = await inspectBackup(await exportBackup('p'));
  expect(backup.records.attempts.some(item => item.id === record.id)).toBe(false);
  expect(backup.records.feedbackNotes).toEqual([]);
  await purgeDeletedRecords('p');
  expect(await attempts.get(record.id)).toBeUndefined(); expect(await feedbackNotes.count()).toBe(0);
  expect(await attempts.get('foreign')).toBeDefined();
  await expect(deleteLearningRecord('other', record.id)).rejects.toThrow('NOT_FOUND');
  await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: 'unknown-summary' } });
  await purgeDeletedRecords('p'); expect(await attempts.count()).toBe(4);
});

async function markLegacyContactDeleted(record: Awaited<ReturnType<typeof completed>>['record']) {
  await appendSyncEvent('p', { type: 'deletion', payload: {
    target: 'exposure_contact', targetId: record.rootId, sessionId: record.sessionId, questionId: record.questionId,
  } });
}

it('a legacy contact deletion defeats old replay and bootstrap while allowing a genuine new session', async () => {
  const { session, record } = await completed();
  const sealed = (await pendingSyncBatch('p'))!;
  await markLegacyContactDeleted(record);
  await deleteLearningRecord('p', record.id);
  expect(await exposures.get(['p', record.rootId])).toBeUndefined();
  await receiveSyncBatch('p', sealed.batch, sealed.hash);
  await bootstrapSyncEvents('p');
  const effective = projectSyncEvents(await readSyncEvents('p'));
  expect(effective.exposures.some(event => event.payload.sessionId === session.id && event.payload.questionId === record.questionId)).toBe(false);
  expect(effective.exposures.length).toBeGreaterThan(0);
  await deleteLearningRecord('p', record.id);
  expect((await readSyncEvents('p')).filter(event => event.type === 'deletion')).toHaveLength(2);
  const fresh = await createSession(raw, 'p'); await markExposure(fresh);
  await purgeDeletedRecords('p');
  expect((await exposures.get(['p', record.rootId]))?.contacts?.[0].sessionId).toBe(fresh.id);
  expect(projectSyncEvents(await readSyncEvents('p')).exposures.some(event => event.payload.sessionId === fresh.id)).toBe(true);
  expect((await inspectBackup(await exportBackup('p'))).records.exposures[0].contacts?.[0].sessionId).toBe(fresh.id);
});

it('contact purge failure rolls back answer deletion and retains the existing contact marker', async () => {
  const { record } = await completed();
  await markLegacyContactDeleted(record);
  const fail = () => { throw new Error('EXPOSURE_FAILURE'); };
  db.table('exposures').hook('deleting', fail);
  try { await expect(deleteLearningRecord('p', record.id)).rejects.toThrow('EXPOSURE_FAILURE'); }
  finally { db.table('exposures').hook('deleting').unsubscribe(fail); }
  expect(await attempts.get(record.id)).toEqual(record);
  expect(await feedbackNotes.get('note')).toBeDefined(); expect(await exposures.count()).toBe(1);
  expect((await readSyncEvents('p')).filter(event => event.type === 'deletion')).toMatchObject([{ payload: { target: 'exposure_contact' } }]);
});

it('contact removal preserves sibling contacts and recomputes their exposure time range', async () => {
  const { session, record } = await completed();
  const exposure = (await exposures.get(['p', record.rootId]))!;
  const contact = exposure.contacts![0];
  const time = new Date(Date.parse(contact.lastSeenAt) + 1000).toISOString();
  const sibling = { ...contact, questionId: session.lesson.materials[0].questions[1].id, variantGroup: session.lesson.materials[0].questions[1].id, firstSeenAt: time, lastSeenAt: time };
  await exposures.put({ ...exposure, lastSeenAt: time, contacts: [contact, sibling] });
  await markLegacyContactDeleted(record);
  await purgeDeletedRecords('p');
  expect(await exposures.get(['p', record.rootId])).toEqual({ ...exposure, firstSeenAt: time, lastSeenAt: time, contacts: [sibling] });
});
