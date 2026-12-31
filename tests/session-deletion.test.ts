import { beforeEach, expect, it, vi } from 'vitest';
import reading from './fixtures/content/a1-reading.json';
import listening from './fixtures/content/a1-listening.json';
import check from './fixtures/content/a1-check-reading.json';
import summary from './fixtures/content/b1-summary-reading.json';
import listeningChecks from './fixtures/retired-content/voa-listening-checks.json';
import { advance, attempts, beginCheck, claimSession, createCombinedCheck, createCombinedPractice, createSession, db, exposures, feedbackNotes, markExposure, releaseSession, saveDraft, saveFeedbackNote, saveReadingAnnotation, saveSelfAssessment, saveWorkspaceDraft, sessionLockName, sessions, settings, submit, type Attempt } from '../src/data/db';
import { deleteLearningSession, prepareSessionDeletion, purgeDeletedRecords, restartPractice, deleteLocalProfile } from '../src/data/deletion';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { appendSyncEvent, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { projectSyncEvents, validateSyncBatch } from '../src/shared/sync';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });
async function saved() {
  const session = await createSession(reading, 'p');
  await claimSession(session.id, 'reader'); await markExposure(session);
  const record = await submit(session.id, 'reader', 1);
  await feedbackNotes.put({ id: crypto.randomUUID(), profileId: 'p', attemptId: record.id, kind: 'text', content: 'Synthetic private feedback', unknownReferences: false, createdAt: new Date().toISOString() });
  await releaseSession(session.id, 'reader');
  return session;
}

it.each(['active', 'completed', 'ended'] as const)('deletes a %s session atomically, retaining exposure and preventing replay', async status => {
  const current = await saved();
  if (status === 'completed') {
    await claimSession(current.id, 'reader');
    for (const answer of [2, 1, 2]) { await advance(current.id, 'reader'); await submit(current.id, 'reader', answer); }
    await releaseSession(current.id, 'reader');
  }
  await sessions.update(current.id, { status });
  const other = await createSession(reading, 'other');
  const sealed = (await pendingSyncBatch('p'))!, contacts = await exposures.toArray();
  if (status === 'completed') expect(sealed.batch.events.some(event => event.type === 'completion')).toBe(true);
  await deleteLearningSession('p', current.id);
  expect(await sessions.get(current.id)).toBeUndefined();
  expect(await attempts.count()).toBe(0); expect(await feedbackNotes.count()).toBe(0);
  expect(await exposures.toArray()).toEqual(contacts.map(exposure => ({ ...exposure, contacts: [] }))); expect(await sessions.get(other.id)).toEqual(other);
  expect(await db.table('syncBatches').get(['p', sealed.deviceId, sealed.batchId])).toEqual(sealed);
  await receiveSyncBatch('p', sealed.batch, sealed.hash);
  expect(projectSyncEvents(await readSyncEvents('p')).completions).toEqual([]);
  const backup = await inspectBackup(await exportBackup('p'));
  expect(backup.records.sessions).toEqual([]); expect(backup.records.attempts).toEqual([]); expect(backup.records.feedbackNotes).toEqual([]);
  const restored = await importBackup(backup);
  expect((await exposures.where('profileId').equals(restored).toArray()).map(exposure => exposure.rootId)).toEqual(contacts.map(exposure => exposure.rootId));
});

it('deletes both combined parts, including an unanswered draft, and leaves another pair intact', async () => {
  const pair = await createCombinedPractice(reading, listening, 'p');
  const other = await createCombinedPractice(reading, listening, 'p');
  await claimSession(pair[0].id, 'reader'); await saveDraft(pair[0].id, 'reader', 1); await releaseSession(pair[0].id, 'reader');
  await sessions.update(pair[0].id, { status: 'completed' });
  await deleteLearningSession('p', pair[1].id);
  expect((await sessions.toArray()).map(session => session.id).sort()).toEqual(other.map(session => session.id).sort());
  await expect(claimSession(pair[0].id, 'reader')).rejects.toThrow('NOT_FOUND');
});

it('erases the archived part of a pair without removing its surviving peer or rewriting the whole session per answer', async () => {
  const [first, peer] = await createCombinedPractice(reading, listening, 'p');
  await claimSession(first.id, 'owner');
  for (const answer of [1, 2, 1, 2]) {
    await submit(first.id, 'owner', answer);
    await advance(first.id, 'owner');
  }
  await releaseSession(first.id, 'owner');
  const records = await attempts.where('sessionId').equals(first.id).toArray();
  for (const record of records) {
    await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: record.id } });
    await feedbackNotes.put({ id: record.id, profileId: 'p', attemptId: record.id, kind: 'text', content: 'Remove', unknownReferences: false, createdAt: record.submittedAt });
  }
  const other = { ...(await feedbackNotes.toArray())[0], id: 'foreign-note', profileId: 'other' };
  await feedbackNotes.put(other);
  const read = vi.spyOn(sessions, 'get'), update = vi.spyOn(sessions, 'update');
  try {
    await purgeDeletedRecords('p');
    expect(read.mock.calls.length).toBeLessThanOrEqual(1);
    expect(update).toHaveBeenCalledTimes(1);
  } finally { read.mockRestore(); update.mockRestore(); }
  expect(await attempts.count()).toBe(0);
  expect(await feedbackNotes.toArray()).toEqual([other]);
  expect(await sessions.get(peer.id)).toEqual(peer);
  const archived = (await sessions.get(first.id))!;
  expect(archived.recordsDeleted).toBe(true);
  expect(archived.draft).toBeUndefined();
  expect(archived.workspace).toBeUndefined();
});

it('rejects a restart if a peer changed after the confirmation was opened', async () => {
  const pair = await createCombinedPractice(reading, listening, 'p');
  const other = pair[1].id;
  await claimSession(other, 'editor');
  await saveDraft(other, 'editor', 1);
  await releaseSession(other, 'editor');
  const shown = await sessions.toArray();
  await claimSession(other, 'editor');
  await saveDraft(other, 'editor', 2);
  await releaseSession(other, 'editor');
  await sessions.update(other, { draftSavedAt: shown.find(item => item.id === other)!.draftSavedAt });
  await expect(restartPractice('p', pair[0].id, shown)).rejects.toThrow('CONFLICT');
  expect(await sessions.count()).toBe(2);
  expect((await sessions.get(other))?.draft).toBe(2);
  const current = await sessions.toArray();
  await claimSession(other, 'editor');
  await releaseSession(other, 'editor');
  await restartPractice('p', pair[0].id, current);
  expect(await sessions.count()).toBe(0);
});

it('invalidates a history confirmation when a draft changes on the same page, even at the same time', async () => {
  const current = await createSession(reading, 'p');
  const question = current.lesson.materials[0].questions[0].id;
  await claimSession(current.id, 'writer');
  await saveWorkspaceDraft(current.id, 'writer', question, 1);
  await releaseSession(current.id, 'writer');
  const shown = await sessions.toArray();
  const remove = prepareSessionDeletion('p', shown[0], shown);
  await claimSession(current.id, 'writer');
  await saveWorkspaceDraft(current.id, 'writer', question, 2);
  await releaseSession(current.id, 'writer');
  await sessions.update(current.id, { draftSavedAt: shown[0].draftSavedAt });
  await expect(remove()).rejects.toThrow('CONFLICT');
  expect((await sessions.get(current.id))?.workspace?.drafts[question]).toBe(2);
  expect((await readSyncEvents('p')).some(event => event.type === 'deletion')).toBe(false);
  const latest = await sessions.toArray();
  await prepareSessionDeletion('p', latest[0], latest)();
  expect(await sessions.count()).toBe(0);
});

it('protects the other part of a combined practice or check, including a newly started check', async () => {
  const practice = await createCombinedPractice(reading, listening, 'p');
  const strict = await createCombinedCheck(check, listeningChecks[0], 'p');
  const history = await sessions.toArray();
  const removePractice = prepareSessionDeletion('p', practice[0], history);
  const removeCheck = prepareSessionDeletion('p', strict[1], history);
  await claimSession(practice[1].id, 'writer');
  await saveDraft(practice[1].id, 'writer', 1);
  await releaseSession(practice[1].id, 'writer');
  await claimSession(strict[0].id, 'writer');
  await beginCheck(strict[0].id, 'writer');
  await releaseSession(strict[0].id, 'writer');
  await expect(removePractice()).rejects.toThrow('CONFLICT');
  await expect(removeCheck()).rejects.toThrow('CONFLICT');
  expect(await sessions.count()).toBe(4);
  const latest = await sessions.toArray();
  await prepareSessionDeletion('p', strict[1], latest)();
  expect(await sessions.count()).toBe(2);
  expect((await sessions.get(practice[1].id))?.draft).toBe(1);
});

it('protects a later annotation and new feedback without treating lease renewals as edits', async () => {
  const current = await saved();
  const history = await sessions.toArray();
  const remove = prepareSessionDeletion('p', history[0], history);
  await claimSession(current.id, 'writer');
  await saveReadingAnnotation(current.id, 'writer', { materialId: reading.materials[0].id, note: 'New note', highlights: [] });
  await releaseSession(current.id, 'writer');
  await expect(remove()).rejects.toThrow('CONFLICT');
  const latest = await sessions.toArray();
  const beforeFeedback = prepareSessionDeletion('p', latest[0], latest);
  const note = (await feedbackNotes.toArray())[0];
  await saveFeedbackNote({ ...note, id: crypto.randomUUID(), content: 'Additional feedback' });
  await expect(beforeFeedback()).rejects.toThrow('CONFLICT');
  expect(await feedbackNotes.count()).toBe(2);
  const fresh = prepareSessionDeletion('p', latest[0], latest);
  await claimSession(current.id, 'reader');
  await expect(fresh()).rejects.toThrow('BUSY');
  await releaseSession(current.id, 'reader');
  await fresh();
  expect(await sessions.count()).toBe(0);
  expect(await feedbackNotes.count()).toBe(0);
});

it('protects a self-assessment saved without changing the session or creating a new answer', async () => {
  const current = await createSession(summary, 'p');
  await claimSession(current.id, 'reader');
  const record = await submit(current.id, 'reader', 'The workshop might move online.');
  await releaseSession(current.id, 'reader');
  const shown = await sessions.toArray();
  const remove = prepareSessionDeletion('p', shown[0], shown);
  await claimSession(current.id, 'reader');
  const updated = await saveSelfAssessment(current.id, 'reader', record.questionId, ['met', 'met', 'revise']);
  await releaseSession(current.id, 'reader');
  await expect(remove()).rejects.toThrow('CONFLICT');
  expect(await attempts.get(record.id)).toEqual(updated);
});

it('refuses deletion after a failed snapshot and allows a retry within the same profile', async () => {
  const current = await saved();
  const shown = await sessions.toArray();
  let failed = false;
  const fail = (row: Attempt) => {
    if (!failed) { failed = true; throw new Error('DISK_FAILED'); }
    return row;
  };
  attempts.hook('reading', fail);
  try {
    const remove = prepareSessionDeletion('p', shown[0], shown);
    await expect(remove()).rejects.toThrow('DISK_FAILED');
    expect(await sessions.get(current.id)).toBeDefined();
    await settings.put({ key: 'activeProfile', value: 'other' });
    await expect(remove()).rejects.toThrow('SYNC_SCOPE_CHANGED');
    await settings.put({ key: 'activeProfile', value: 'p' });
    await remove();
  } finally { attempts.hook('reading').unsubscribe(fail); }
  expect(await sessions.count()).toBe(0);
});

it('protects a suspended editor across deletion, restart and profile removal until its Web Lock releases', async () => {
  const pair = await createCombinedPractice(reading, listening, 'p');
  await db.table('profiles').put({ id: 'p', name: 'Profile', createdAt: new Date().toISOString() });
  await settings.put({ key: 'activeProfile', value: 'p' });
  await claimSession(pair[1].id, 'editor', Date.now() - 60_000, 'p', true);
  const held = [{ name: sessionLockName(pair[1].id) }];
  vi.stubGlobal('navigator', { locks: { query: async () => ({ held }), request: async (_name: string, _options: unknown, fn: (lock: object) => unknown) => fn({}) } });
  try {
    await expect(deleteLearningSession('p', pair[0].id)).rejects.toThrow('BUSY');
    await expect(restartPractice('p', pair[0].id)).rejects.toThrow('BUSY');
    await expect(deleteLocalProfile('p', 'Profile')).rejects.toThrow('BUSY');
    expect(await sessions.count()).toBe(2);
    held.pop();
    await deleteLearningSession('p', pair[0].id);
    expect(await sessions.count()).toBe(0);
  } finally { vi.unstubAllGlobals(); }
});

it('keeps profile and live-editor guards and rolls back all changes on storage failure', async () => {
  const current = await saved();
  await expect(deleteLearningSession('other', current.id)).rejects.toThrow('NOT_FOUND');
  await settings.put({ key: 'activeProfile', value: 'other' });
  await expect(deleteLearningSession('p', current.id)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await settings.delete('activeProfile'); await claimSession(current.id, 'other-tab');
  await expect(deleteLearningSession('p', current.id)).rejects.toThrow('BUSY');
  await releaseSession(current.id, 'other-tab');
  const before = await Promise.all(db.tables.map(table => table.toArray()));
  const fail = () => { throw new Error('DISK_FAILED'); };
  sessions.hook('deleting', fail);
  try { await expect(deleteLearningSession('p', current.id)).rejects.toThrow('DISK_FAILED'); }
  finally { sessions.hook('deleting').unsubscribe(fail); }
  expect(await Promise.all(db.tables.map(table => table.toArray()))).toEqual(before);
});

it('uses original identities after backup restore and removes unowned strict-check groups', async () => {
  const current = await saved();
  const restored = await importBackup(await inspectBackup(await exportBackup('p')));
  const copy = (await sessions.where('profileId').equals(restored).toArray())[0];
  await deleteLearningSession(restored, copy.id);
  expect(await sessions.get(current.id)).toBeDefined();
  expect(projectSyncEvents(await readSyncEvents(restored)).completions).toEqual([]);
  const strict = await createSession(check, restored), sibling = await createSession(check, restored);
  await sessions.update(strict.id, { checkGroupId: 'synthetic-group' });
  await sessions.update(sibling.id, { checkGroupId: 'synthetic-group' });
  await deleteLearningSession(restored, strict.id);
  expect(await sessions.where('profileId').equals(restored).count()).toBe(0);
});

it('incoming deletion removes a restored snapshot without reviving it from an old device', async () => {
  const current = await saved();
  const restored = await importBackup(await inspectBackup(await exportBackup('p')));
  const copy = (await sessions.where('profileId').equals(restored).toArray())[0];
  await settings.put({ key: 'activeProfile', value: 'p' });
  await deleteLearningSession('p', current.id);
  const events = (await readSyncEvents('p')).filter(event => event.type === 'deletion');
  const batch = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: events[0].deviceId, batchId: crypto.randomUUID(), events });
  await receiveSyncBatch(restored, batch.batch, batch.hash); await purgeDeletedRecords(restored);
  expect(await sessions.get(copy.id)).toBeUndefined();
  expect(await attempts.where('profileId').equals(restored).count()).toBe(0);
  expect((await inspectBackup(await exportBackup(restored))).records.sessions).toEqual([]);
});

it('omits answers and feedback deleted by a peer just before the backup snapshot', async () => {
  await saved();
  const [answer] = await attempts.toArray();
  const event = { id: crypto.randomUUID(), deviceId: 'peer', counter: 50, occurredAt: new Date().toISOString(),
    type: 'deletion', payload: { target: 'record', targetId: answer.id } };
  const { batch, hash } = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'peer', batchId: crypto.randomUUID(), events: [event] });
  const transaction = db.transaction.bind(db);
  const intercept = vi.spyOn(db, 'transaction');
  intercept.mockImplementation(((...args: Parameters<typeof db.transaction>) => {
    if (args[0] === 'r' && Array.isArray(args[1]) && args[1].includes(feedbackNotes)) {
      intercept.mockRestore();
      return receiveSyncBatch('p', batch, hash).then(() => Reflect.apply(transaction, db, args));
    }
    return Reflect.apply(transaction, db, args);
  }) as typeof db.transaction);
  try {
    const inspection = await inspectBackup(await exportBackup('p'));
    expect(inspection.records.syncEvents.some(row => row.id === event.id)).toBe(true);
    expect(inspection.records.attempts).toEqual([]);
    expect(inspection.records.feedbackNotes).toEqual([]);
    const restored = await importBackup(inspection);
    expect(await attempts.where('profileId').equals(restored).count()).toBe(0);
    expect(await feedbackNotes.where('profileId').equals(restored).count()).toBe(0);
  } finally { intercept.mockRestore(); }
});

it('rolls back cleanup on a failed snapshot read and retries without the deleted answer', async () => {
  await saved();
  await exportBackup('p');
  const [answer] = await attempts.toArray();
  await appendSyncEvent('p', { type: 'deletion', payload: { target: 'record', targetId: answer.id } });
  const before = await Promise.all(db.tables.map(table => table.toArray()));
  const read = vi.spyOn(db.table('writingDocuments'), 'where').mockImplementationOnce(() => { throw new Error('DISK_FAILED'); });
  try { await expect(exportBackup('p')).rejects.toThrow('DISK_FAILED'); }
  finally { read.mockRestore(); }
  expect(await Promise.all(db.tables.map(table => table.toArray()))).toEqual(before);
  const { records } = await inspectBackup(await exportBackup('p'));
  expect(records.attempts).toEqual([]);
  expect(records.feedbackNotes).toEqual([]);
});
