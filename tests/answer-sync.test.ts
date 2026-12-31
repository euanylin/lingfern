import { beforeEach, expect, it, vi } from 'vitest';
import { advance, beginCheck, claimSession, createSession, db, releaseSession, sessions, settings, submit, syncClocks } from '../src/data/db';
import { deleteLearningRecord, deleteLearningSession, purgeDeletedRecords } from '../src/data/deletion';
import * as sync from '../src/data/sync';
import { knownSyncFiles, receiveSyncPage, pendingSyncBatch, readSyncEvents, receiveSyncBatch, type StoredBatch } from '../src/data/sync';
import { allowSyncUpload, readSyncConsent, readSyncState, requestSyncNow, stopSyncUpload, synchronize, uploadSyncBatch } from '../src/data/syncClient';
import { prepareAnswerUploads } from '../src/data/answerSync';
import { preparePracticeUploads } from '../src/data/practiceSync';
import { mergeLearningRecords } from '../src/data/progress';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { validateSyncBatch } from '../src/shared/sync';
import lesson from './fixtures/content/b1-summary-reading.json';
import check from './fixtures/content/a1-check-reading.json';
import { drainUploads as seal, resetSyncProfiles, scope, summary } from './fixtures/profile-sync';

const original = 'Synthetic answer\n  with spaces.';

beforeEach(() => resetSyncProfiles());

it('syncs completed check answers without transferring the device-bound session', async () => {
  const consent = (await readSyncConsent('a'))!;
  const { id } = await createSession(check, 'a');
  await claimSession(id, 'owner');
  await beginCheck(id, 'owner');
  const items = check.materials[0].questions;
  for (const [index] of items.entries()) {
    if (index) await advance(id, 'owner');
    await submit(id, 'owner', 0);
    await preparePracticeUploads('a', consent.id);
    await prepareAnswerUploads('a', consent.id);
    if (index < items.length - 1) expect(await readSyncEvents('a', db, ['submitted_answer'])).toHaveLength(0);
  }
  for (const { batch, hash } of await seal()) await receiveSyncBatch('b', batch, hash);
  const result = await mergeLearningRecords([], [], [], await readSyncEvents('b'));
  const answers = [...result.answers.values()];
  expect(answers).toHaveLength(items.length);
  for (const item of items) expect(answers).toContainEqual(expect.objectContaining({
    prompt: item.prompt, answer: 0, selection: item.options[0],
  }));
  expect(await sessions.where('profileId').equals('b').count()).toBe(0);
});

it('keeps syncing other answers when the first selection grapheme exceeds the limit', async () => {
  const input = structuredClone(check);
  const items = input.materials[0].questions;
  items[0].options[0] = 'a' + '\u0301'.repeat(4000);
  const { id } = await createSession(input, 'a');
  await claimSession(id, 'owner');
  await beginCheck(id, 'owner');
  for (const [index] of items.entries()) {
    if (index) await advance(id, 'owner');
    await submit(id, 'owner', 0);
  }
  const consent = (await readSyncConsent('a'))!;
  await prepareAnswerUploads('a', consent.id);
  await prepareAnswerUploads('a', consent.id);
  expect(await readSyncEvents('a', db, ['submitted_answer'])).toHaveLength(items.length - 1);
  expect((await inspectBackup(await exportBackup('a'))).records.attempts).toHaveLength(items.length);
});

it('clips long sync metadata at grapheme boundaries without changing the submitted answer', async () => {
  const input = structuredClone(lesson);
  input.materials[0].title = 'a'.repeat(499) + '🌿';
  input.materials[0].questions[0].prompt = 'b'.repeat(3999) + 'e\u0301';
  const session = await createSession(input, 'a');
  await claimSession(session.id, 'owner');
  await submit(session.id, 'owner', original);
  await advance(session.id, 'owner');
  await submit(session.id, 'owner', 'Second answer');
  await prepareAnswerUploads('a', (await readSyncConsent('a'))!.id);
  const events = await readSyncEvents('a', db, ['submitted_answer']);
  expect(events).toHaveLength(2);
  expect(events).toContainEqual(expect.objectContaining({
    payload: expect.objectContaining({ title: 'a'.repeat(499), prompt: 'b'.repeat(3999), answer: original }),
  }));
});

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

it('backfills a submission when only an answer from a different time arrived', async () => {
  const { id } = await createSession(lesson, 'a');
  await claimSession(id, 'owner');
  await submit(id, 'owner', original);
  await advance(id, 'owner');
  await submit(id, 'owner', 'Second answer');
  const [source] = await readSyncEvents('a', db, ['completion']);
  if (source.type !== 'completion') throw new Error('Missing fixture completion');
  const { recordId, sessionId, rootId, questionId, contentHash } = source.payload;
  await sync.appendSyncEvent('b', { type: 'submitted_answer', payload: {
    recordId, sessionId, rootId, questionId, contentHash, title: 'Title', prompt: 'Prompt', answer: 'Peer',
  } }, db, { occurredAt: new Date(Date.parse(source.occurredAt) + 1000).toISOString() });
  const pending = (await pendingSyncBatch('b'))!;
  await receiveSyncBatch('a', pending.batch, pending.hash);
  const consent = (await readSyncConsent('a'))!;
  await settings.put({ key: 'profile:a:answerRevision', value: [3, consent.id, 2, (await syncClocks.get('a'))!.localRevision].join(':') });
  await prepareAnswerUploads('a', consent.id);
  await settings.delete('profile:a:answerRevision');
  await prepareAnswerUploads('a', consent.id);
  const answers = await readSyncEvents('a', db, ['submitted_answer']);
  expect(answers.filter(event => event.deviceId === 'a')).toHaveLength(2);
  expect(answers.filter(event => event.deviceId === 'b')).toHaveLength(1);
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

it.each([[8, false], [9, false], [8, true], [9, true]] as const)('respects deletion of a selected v%s batch (in flight: %s)', async (version, inFlight) => {
  const consent = (await readSyncConsent('a'))!;
  const { id } = await createSession(lesson, 'a');
  await claimSession(id, 'owner');
  await submit(id, 'owner', original);
  await advance(id, 'owner');
  await submit(id, 'owner', 'Synthetic second answer');
  await releaseSession(id, 'owner');
  const select = sync.nextSyncUpload;
  let selected = '', marker = false;
  const posted: string[] = [];
  const spy = vi.spyOn(sync, 'nextSyncUpload').mockImplementation(async (...args) => {
    const pending = await select(...args);
    if (!selected && pending?.batch.formatVersion === version) {
      selected = pending.batchId;
      if (!inFlight) await deleteLearningSession('a', id);
    }
    return pending;
  });
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.includes('sinceCommit')) return Response.json({ scope, commit: 'c'.repeat(40), unchanged: true });
    if (path.includes('changes?')) return Response.json({ scope, commit: 'c'.repeat(40), cursor: 'first', total: 0, files: [], batches: [] });
    const { batch, hash } = JSON.parse(init.body as string) as StoredBatch;
    posted.push(batch.batchId);
    if (inFlight && batch.batchId === selected) await deleteLearningSession('a', id);
    marker ||= batch.events.some(event => event.type === 'deletion');
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  const run = () => synchronize('a', consent, async () => {}, new AbortController().signal);
  try {
    await run();
    if ((await readSyncState('a', scope))?.phase === 'pending') {
      await requestSyncNow('a', scope);
      await run();
    }
    expect((await readSyncState('a', scope))?.phase).toBe('synced');
  } finally { spy.mockRestore(); vi.unstubAllGlobals(); }
  expect(selected).toBeTruthy();
  expect(posted.includes(selected)).toBe(inFlight);
  expect(marker).toBe(true);
  expect(await db.table('syncUploads').where('profileId').equals('a').filter(row => row.batchId === selected).count()).toBe(0);
});

it('previews distinct materials and readable submitted answers without a device-bound task', async () => {
  const { importBackup } = await import('../src/data/backup');
  const { id } = await createSession(check, 'a');
  await claimSession(id, 'owner');
  await beginCheck(id, 'owner');
  const items = check.materials[0].questions;
  for (const [index] of items.entries()) {
    if (index) await advance(id, 'owner');
    await submit(id, 'owner', 0);
  }
  await releaseSession(id, 'owner');
  for (const { batch, hash } of await seal()) await receiveSyncBatch('b', batch, hash);
  // A completion alone carries no answer. Four questions share one material.
  const partial = await inspectBackup(await exportBackup('b'));
  expect(partial.summary).toMatchObject({ sessions: 0, attempts: 0, exposures: 1 });
  await prepareAnswerUploads('a', (await readSyncConsent('a'))!.id);
  for (const { batch, hash } of await seal()) await receiveSyncBatch('b', batch, hash);
  const complete = await inspectBackup(await exportBackup('b'));
  expect(complete.records.attempts).toHaveLength(0);
  expect(complete.summary).toMatchObject({ sessions: 0, attempts: items.length, exposures: 1 });
  expect((await inspectBackup(await exportBackup('a'))).summary).toMatchObject({ sessions: 1, attempts: items.length, exposures: 1 });
  const restored = await importBackup(complete);
  expect((await mergeLearningRecords([], [], [], await readSyncEvents(restored))).answers.size).toBe(items.length);
  await deleteLearningRecord(restored, id + ':' + items[0].id);
  expect((await inspectBackup(await exportBackup(restored))).summary.attempts).toBe(items.length - 1);
});
