import { beforeEach, expect, it } from 'vitest';
import { advance, claimSession, createSession, db, profiles, settings, submit, syncClocks } from '../src/data/db';
import { deleteLearningRecord, purgeDeletedRecords } from '../src/data/deletion';
import { confirmSyncBatch, knownSyncFiles, receiveSyncPage, pendingSyncBatch, readSyncEvents, receiveSyncBatch, type StoredBatch } from '../src/data/sync';
import { allowSyncUpload, readSyncConsent, stopSyncUpload, uploadSyncBatch } from '../src/data/syncClient';
import { prepareAnswerUploads } from '../src/data/answerSync';
import { mergeLearningRecords } from '../src/data/progress';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { validateSyncBatch } from '../src/shared/sync';
import lesson from './fixtures/content/b1-summary-reading.json';

const scope = { accountId: 1, profileId: 'logical', bindingVersion: 'a'.repeat(43) };
const summary = { account: { id: 1, login: 'user' }, csrfToken: 't'.repeat(43), syncAvailable: true,
  bindings: [{ name: 'data', owner: 'user', profileId: scope.profileId, disabled: false, bindingVersion: scope.bindingVersion }] };
const original = 'Synthetic answer\n  with spaces.';
beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  for (const profileId of ['b', 'a']) {
    await profiles.put({ id: profileId, name: 'Synthetic', createdAt: new Date().toISOString() });
    await syncClocks.add({ profileId, deviceId: profileId, counter: 0, logicalProfileId: scope.profileId });
    await settings.put({ key: `profile:${profileId}:syncAccount`, value: JSON.stringify({ accountId: 1, profileId: scope.profileId }) });
    await settings.put({ key: 'activeProfile', value: profileId });
    await allowSyncUpload(profileId, scope, summary);
  }
});
async function seal() {
  const batches: StoredBatch[] = [];
  for (;;) {
    const row = await pendingSyncBatch('a');
    if (!row) return batches;
    batches.push(row);
    await confirmSyncBatch('a', row.deviceId, row.batchId, row.hash);
  }
}
it('backfills completed answers separately, preserves newlines and respects consent, deletion and replay', async () => {
  const session = await createSession(lesson, 'a');
  await claimSession(session.id, 'owner');
  await submit(session.id, 'owner', original);
  const first = (await readSyncConsent('a'))!;
  await prepareAnswerUploads('a', first.id);
  expect(await seal()).toHaveLength(0);
  await stopSyncUpload('a', scope);
  await advance(session.id, 'owner');
  await submit(session.id, 'owner', 'Another synthetic response');
  const ordinary = await seal();
  expect(JSON.stringify(ordinary)).not.toContain(original.split('\n')[0]);
  await expect(prepareAnswerUploads('a', first.id)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  const consent = await allowSyncUpload('a', scope, summary);
  await prepareAnswerUploads('a', consent.id);
  await prepareAnswerUploads('a', consent.id);
  const [privateBatch] = await seal();
  expect(privateBatch.batch.formatVersion).toBe(8);
  expect(privateBatch.batch.events).toHaveLength(2);
  await expect(validateSyncBatch({ ...privateBatch.batch, formatVersion: 1, batchId: 'legacy' })).rejects.toThrow();
  const peer = async () => mergeLearningRecords([], [], [], await readSyncEvents('b'));
  const { batch, hash } = privateBatch;
  const file = { deviceId: batch.deviceId, batchId: batch.batchId, blobSha: 'f'.repeat(40) };
  const page = { scope, commit: 'c'.repeat(40), cursor: 'first', total: 1,
    files: [{ ...file, bytes: 4096 }], batches: [{ batch, hash, blobSha: file.blobSha }] };
  await receiveSyncPage('b', page, db, scope);
  expect((await peer()).answers.size).toBe(0);
  for (const batch of ordinary) await receiveSyncBatch('b', batch.batch, batch.hash);
  const result = await peer();
  expect(result.answers.size).toBe(2);
  const answer = [...result.answers.values()].find(row => row.answer === original)!;
  expect(answer.prompt).toBe(lesson.materials[0].questions[0].prompt);
  expect(result.unavailable).toHaveLength(2);
  expect(result.records).toHaveLength(0);
  expect((await inspectBackup(await exportBackup('b'))).records.syncEvents.filter(event => event.type === 'submitted_answer')).toHaveLength(2);
  await settings.put({ key: 'activeProfile', value: 'b' });
  await deleteLearningRecord('b', answer.recordId);
  expect(await knownSyncFiles('b', scope, [file])).toEqual([file]);
  expect(await knownSyncFiles('b', scope, [{ ...file, blobSha: 'e'.repeat(40) }])).toEqual([]);
  expect(await knownSyncFiles('b', { ...scope, bindingVersion: 'b'.repeat(43) }, [file])).toEqual([]);
  await receiveSyncPage('b', { ...page, batches: [] }, db, scope);
  expect([...(await peer()).answers.values()].map(item => item.answer)).toEqual(['Another synthetic response']);
  await receiveSyncBatch('b', privateBatch.batch, privateBatch.hash);
  await purgeDeletedRecords('b');
  expect((await peer()).answers.size).toBe(1);
  expect(JSON.stringify(await inspectBackup(await exportBackup('b')))).not.toContain('Synthetic answer');
});

it('captures new choice labels and multi-part answers without leaking them when paused', async () => {
  const consent = (await readSyncConsent('a'))!;
  await prepareAnswerUploads('a', consent.id);
  const { default: choice } = await import('./fixtures/content/a1-reading.json');
  const { default: matching } = await import('./fixtures/content/a1-matching-reading.json');
  for (const raw of [choice, matching]) {
    const session = await createSession(raw, 'a');
    await claimSession(session.id, 'owner');
    const tasks = session.lesson.materials.flatMap(material => material.questions);
    for (const [index, task] of tasks.entries()) {
      await submit(session.id, 'owner', 'pairs' in task ? task.pairs.map(pair => pair.answer) : 0);
      if (index < tasks.length - 1) await advance(session.id, 'owner');
    }
  }
  await prepareAnswerUploads('a', consent.id);
  const pending = (await seal()).find(row => row.batch.formatVersion === 8)!;
  expect(pending.batch.events).toHaveLength(8);
  const responses = pending.batch.events.filter(event => event.type === 'submitted_answer').map(event => event.payload);
  expect(responses).toContainEqual(expect.objectContaining({ answer: 0, selection: choice.materials[0].questions[0].options[0] }));
  expect(responses).toContainEqual(expect.objectContaining({ answer: matching.materials[0].questions[0].pairs.map(pair => pair.answer) }));
  await stopSyncUpload('a', scope);
  await expect(uploadSyncBatch('a', consent)).rejects.toThrow('SYNC_CONSENT_CHANGED');
});
