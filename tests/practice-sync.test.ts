import { beforeEach, expect, it, vi } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import { prepareAnswerUploads } from '../src/data/answerSync';
import { advance, attempts, claimSession, createCombinedPractice, createSession, db, practiceFromHistory, recordDictionaryUse, recordPlayback, releaseSession, restoredDraftHeld, restoredEditKey, revealHint, saveDraft, saveReadingAnnotation, saveWorkspaceDraft, selectWorkspaceQuestion, sessions, settings, skipWorkspaceQuestion, submit, submitWorkspace, syncClocks, syncEvents, withSubmissionState } from '../src/data/db';
import { deleteLearningRecord, deleteLearningSession, purgeDeletedRecords } from '../src/data/deletion';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import * as backup from '../src/data/backup';
import { activeCombinedPractice, activeCorpusPractice, openPracticeTest, previewPracticeTest, selectPractice } from '../src/data/practice';
import { applyPracticeUpdates, preparePracticeUploads } from '../src/data/practiceSync';
import { disputedAnswers, fernActivity, indexCompletions, mergeLearningRecords, progressRecords } from '../src/data/progress';
import { appendSyncEvent, confirmSyncBatch, pendingSyncBatch, readLearningSnapshot, readSyncEvents, receiveSyncBatch, syncReference, type StoredBatch } from '../src/data/sync';
import { copyProfileForAccount } from '../src/data/syncAccount';
import { allowSyncUpload, readSyncConsent, stopSyncUpload } from '../src/data/syncClient';
import { validateSyncBatch, visibleSyncBatch } from '../src/shared/sync';
import { asTestLesson, lessonSchema, questions } from '../src/shared/content';
import { groupedListening } from './fixtures/workspace-lessons';
import { sha256Hex } from '../src/shared/digest';
import reading from './fixtures/content/a1-reading.json';
import listening from './fixtures/content/a1-listening.json';
import response from './fixtures/content/b1-summary-reading.json';
import check from './fixtures/content/a1-check-reading.json';
import { connectSyncProfile, local, publishPractice as seal, receivePractice as receive, resetSyncProfiles, scope, select, summary } from './fixtures/profile-sync';

beforeEach(() => resetSyncProfiles());

it.each([false, true])('round-trips maximum practice IDs through ZIP, progress and answer sync (workspace=%s)', async workspace => {
  const lesson = structuredClone(response), sessionId = 's'.repeat(80);
  const first = 'q'.repeat(80), second = 'r'.repeat(79);
  lesson.materials[0].questions[0].id = first;
  lesson.materials[1].questions[0].id = second;
  const source = await createSession(lesson, 'a');
  await sessions.update(source.id, { syncSessionId: sessionId });
  const profile = await importBackup(await inspectBackup(await exportBackup('a')), 1, 'a');
  const { id: consent } = await allowSyncUpload(profile, scope, summary);
  const [{ id }] = await local(profile);
  const raw = sessionId + ':' + first, reference = 'sha256:' + await sha256Hex(raw);
  await claimSession(id, 'writer');
  if (workspace) {
    await saveWorkspaceDraft(id, 'writer', first, 'First answer');
    await saveWorkspaceDraft(id, 'writer', second, 'Second answer');
    await submitWorkspace(id, 'writer');
  } else {
    await submit(id, 'writer', 'First answer');
    await advance(id, 'writer');
    await submit(id, 'writer', 'Second answer');
  }
  await releaseSession(id, 'writer');
  expect((await attempts.get(id + ':' + first))?.syncRecordId).toBe(reference);
  expect((await attempts.get(id + ':' + second))?.syncRecordId).toBe(sessionId + ':' + second);
  // A prior installation saved this raw alias and already scanned its outbox.
  await attempts.update(id + ':' + first, { syncRecordId: raw });
  await settings.put({ key: 'profile:' + profile + ':answerRevision', value: consent + ':' + (await syncClocks.get(profile))!.localRevision });
  await prepareAnswerUploads(profile, consent);
  const events = await readSyncEvents(profile);
  expect(events.filter(row => row.type === 'submitted_answer')).toHaveLength(2);
  const saved = await attempts.where('profileId').equals(profile).toArray();
  const merged = await mergeLearningRecords([], await local(profile), saved, events);
  expect(merged.records).toHaveLength(2);
  expect(merged.summaries).toEqual([]);
  const bytes = await exportBackup(profile);
  const backup = await inspectBackup(bytes);
  expect(backup.records.attempts.find(row => row.questionId === first)?.syncRecordId).toBe(reference);
  const updates = await seal(profile);
  await receive(updates.filter(row => row.batch.formatVersion === 9));
  expect(await local('b')).toEqual([]);
  await receive(updates.filter(row => row.batch.formatVersion !== 9));
  const [peer] = await local('b');
  expect(peer).toMatchObject({ status: 'completed', syncSessionId: sessionId });
  expect(await attempts.get(peer.id + ':' + first)).toMatchObject({ syncRecordId: reference, answer: 'First answer' });
  expect((await inspectBackup(await exportBackup('b'))).records.attempts).toHaveLength(2);

  const files = unzipSync(bytes);
  const legacy = async (syncRecordId: string) => {
    const rows = JSON.parse(new TextDecoder().decode(files['attempts.json']));
    rows.find((row: { questionId: string }) => row.questionId === first).syncRecordId = syncRecordId;
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    const data = new TextEncoder().encode(JSON.stringify(rows));
    manifest.files['attempts.json'] = { count: rows.length, bytes: data.length, sha256: await sha256Hex(data) };
    return inspectBackup(zipSync({ ...files, 'attempts.json': data, 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) }));
  };
  expect((await legacy(raw)).records.attempts.find(row => row.questionId === first)?.syncRecordId).toBe(reference);
  await expect(legacy('x'.repeat(161))).rejects.toThrow('BACKUP_REFERENCE');
});

it('deletes a long legacy answer by its displayed reference without a completion event', async () => {
  const lesson = structuredClone(response), sessionId = 's'.repeat(80), question = 'q'.repeat(80);
  lesson.materials[0].questions[0].id = question;
  const { id } = await createSession(lesson, 'a');
  await sessions.update(id, { syncSessionId: sessionId });
  await claimSession(id, 'writer');
  await saveWorkspaceDraft(id, 'writer', question, 'First answer');
  await saveWorkspaceDraft(id, 'writer', lesson.materials[1].questions[0].id, 'Second answer');
  await submitWorkspace(id, 'writer');
  await releaseSession(id, 'writer');
  await attempts.update(id + ':' + question, { syncRecordId: sessionId + ':' + question });
  await db.table('syncEvents').where('[profileId+type]').equals(['a', 'completion']).delete();
  const rows = await attempts.where('profileId').equals('a').toArray();
  const merged = await mergeLearningRecords([], await local('a'), rows, []);
  const answer = merged.historyRecords.find(row => row.questionId === question)!;
  expect(answer.syncRecordId).toMatch(/^sha256:/);
  await deleteLearningRecord('a', answer.syncRecordId!);
  expect(await attempts.get(answer.id)).toBeUndefined();
  expect(await attempts.where('profileId').equals('a').count()).toBe(1);
});

it('blocks late drafts and new uploads after a bounded deletion, even before local cleanup', async () => {
  const lesson = structuredClone(response), sessionId = 's'.repeat(80), question = 'q'.repeat(80);
  lesson.materials[0].questions[0].id = question;
  const session = await createSession(lesson, 'a');
  await sessions.update(session.id, { syncSessionId: sessionId });
  const original = await seal();
  const deletion = { type: 'deletion', payload: { target: 'record', targetId: sessionId + ':' + question } } as const;
  await appendSyncEvent('a', deletion);
  await claimSession(session.id, 'writer');
  await saveWorkspaceDraft(session.id, 'writer', question, 'Unpublished');
  await releaseSession(session.id, 'writer');
  expect((await seal()).flatMap(row => row.batch.events).some(row => row.type === 'practice_part')).toBe(false);
  await select('b');
  await appendSyncEvent('b', deletion);
  for (const row of original) await receiveSyncBatch('b', row.batch, row.hash);
  await applyPracticeUpdates('b');
  expect(await local('b')).toEqual([]);
});

it('keeps both local answers and rejects ambiguous legacy deletions atomically', async () => {
  for (const [sessionId, first] of [['one:branch', 'q'], ['one', 'branch:q']]) {
    const lesson = structuredClone(response);
    lesson.materials[0].questions[0].id = first;
    const { id } = await createSession(lesson, 'a');
    await sessions.update(id, { syncSessionId: sessionId });
    await claimSession(id, 'writer');
    await submit(id, 'writer', 'Answer for ' + first);
    await advance(id, 'writer');
    await submit(id, 'writer', 'Other answer');
    await releaseSession(id, 'writer');
  }
  const record = 'one:branch:q';
  await prepareAnswerUploads('a', (await readSyncConsent('a'))!.id);
  const before = await attempts.where('profileId').equals('a').toArray();
  const history = await local('a'), events = await readSyncEvents('a');
  const merged = await mergeLearningRecords([], history, before, events);
  expect(merged.historyRecords).toHaveLength(4);
  expect(merged.records).toHaveLength(2);
  expect(merged.conflicting).toEqual(new Set([record]));
  expect(events.some(row => row.type === 'submitted_answer' && row.payload.recordId === record)).toBe(false);
  await expect(deleteLearningRecord('a', record)).rejects.toThrow('CONFLICT');
  await expect(deleteLearningSession('a', history[0].id)).rejects.toThrow('CONFLICT');
  expect(await attempts.where('profileId').equals('a').toArray()).toEqual(before);
  expect(await readSyncEvents('a', db, ['deletion'])).toEqual([]);
});

async function restoredDraft(submitted = true) {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'writer');
  await saveWorkspaceDraft(source.id, 'writer', first, 'First draft');
  const initial = await seal();
  const backup = await inspectBackup(await exportBackup('a'));
  expect(backup.records.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
  expect(backup.records.syncBatches.some(row => row.batch.formatVersion === 9)).toBe(false);
  const profile = await importBackup(backup, 1, 'a');
  const [restored] = await local(profile);
  expect(restored.id).not.toBe(source.id);
  expect(restored.syncSessionId).toBe(source.id);
  expect(await readSyncConsent(profile)).toBeUndefined();
  const consent = await allowSyncUpload(profile, scope, summary);
  await select('a');
  await saveWorkspaceDraft(source.id, 'writer', first, 'Final draft');
  await saveWorkspaceDraft(source.id, 'writer', second, 'Other final answer');
  if (submitted) await submitWorkspace(source.id, 'writer');
  await releaseSession(source.id, 'writer');
  const updates = await seal();
  await select(profile);
  return { profile, restored, first, second, initial, updates, consent };
}

it.each([false, true])('advances an unchanged ZIP draft from verified shared history (submitted=%s)', async submitted => {
  const { profile, restored, first, second, initial, updates } = await restoredDraft(submitted);
  await receive([...updates, ...initial], profile);
  expect(await seal(profile)).toEqual([]);
  await applyPracticeUpdates(profile);
  const rows = await local(profile);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ id: restored.id, status: submitted ? 'completed' : 'active',
    workspace: { drafts: { [first]: 'Final draft', [second]: 'Other final answer' } } });
  expect(await attempts.where('sessionId').equals(restored.id).count()).toBe(submitted ? 2 : 0);
});

it('keeps genuine offline answers in an imported exercise when a peer submits', async () => {
  const { profile, restored, first, initial, updates } = await restoredDraft();
  await claimSession(restored.id, 'local');
  await saveWorkspaceDraft(restored.id, 'local', first, 'Private unsent edit');
  await releaseSession(restored.id, 'local');
  await receive([...initial, ...updates], profile);
  expect((await local(profile))[0]).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'Private unsent edit' } } });
  expect(await seal(profile)).toEqual([]);
});

async function divergingDraft() {
  const { profile, restored, first, second, initial, updates } = await restoredDraft();
  await claimSession(restored.id, 'local');
  await saveWorkspaceDraft(restored.id, 'local', first, 'Unsent first');
  await saveWorkspaceDraft(restored.id, 'local', second, 'Unsent second');
  await releaseSession(restored.id, 'local');
  await receive([...initial, ...updates], profile);
  const recordId = restored.syncSessionId + ':' + first;
  expect((await readSyncEvents(profile, db, ['completion'])).some(event =>
    event.type === 'completion' && event.payload.recordId === recordId)).toBe(true);
  expect(await attempts.where('sessionId').equals(restored.id).count()).toBe(0);
  return { profile, restored, first, second, recordId };
}

it.each(['edit', 'jump', 'skip', 'copied answer'])('recovers only unsent work after partial deletion in a sequential exercise (%s)', async action => {
  const lesson = structuredClone(response);
  lesson.materials[0].questions[0].id = 'q'.repeat(80);
  const { id, lesson: saved } = await createSession(lesson, 'a');
  const second = questions(saved)[1].question.id;
  await sessions.update(id, { syncSessionId: 's'.repeat(80) });
  await claimSession(id, 'owner');
  const answered = await submit(id, 'owner', 'Private submitted answer');
  if (action !== 'copied answer') {
    await advance(id, 'owner');
    await saveDraft(id, 'owner', 'Pending answer');
  }
  if (action === 'jump' || action === 'copied answer') await selectWorkspaceQuestion(id, 'owner', second);
  if (action === 'edit' || action === 'copied answer') await saveWorkspaceDraft(id, 'owner', second, 'New pending answer');
  if (action === 'skip') await skipWorkspaceQuestion(id, 'owner', second, true);
  await releaseSession(id, 'owner');
  await appendSyncEvent('a', { type: 'deletion', payload: { target: 'record', targetId: answered.syncRecordId! } });
  await purgeDeletedRecords('a');
  const archive = await inspectBackup(await exportBackup('a'));
  expect(JSON.stringify(archive.records)).not.toContain('Private submitted answer');
  const [row] = await withSubmissionState('a', archive.records.sessions);
  expect(row.submissionBlocked).toBe(true);
  expect(row.draft).toBeUndefined();
  expect(row.workspace?.drafts).toEqual({ [second]: action === 'edit' || action === 'copied answer' ? 'New pending answer' : 'Pending answer' });
  if (action === 'skip') expect(row.workspace?.skipped).toEqual([second]);
  expect((await seal()).flatMap(row => row.batch.events).some(event => event.type === 'practice_part')).toBe(false);
});

it.each(['legacy', 'jump', 'edit'])('honours a later deletion of a retained sequential draft (%s)', async action => {
  const { id, lesson } = await createSession(reading, 'a');
  await claimSession(id, 'owner');
  const submitted = await submit(id, 'owner', 1);
  await advance(id, 'owner');
  await saveDraft(id, 'owner', 2);
  const second = questions(lesson)[1].question.id;
  if (action === 'jump') await selectWorkspaceQuestion(id, 'owner', second);
  if (action === 'edit') await saveWorkspaceDraft(id, 'owner', second, 0);
  await releaseSession(id, 'owner');
  const erase = async (targetId: string) => {
    await appendSyncEvent('a', { type: 'deletion', payload: { target: 'record', targetId } });
    await purgeDeletedRecords('a');
    return (await sessions.get(id))!;
  };
  const retained = await erase(submitted.id);
  expect(retained.workspace?.drafts[second] ?? retained.draft).toBe(action === 'edit' ? 0 : 2);
  const cleared = await erase(id + ':' + second);
  expect(cleared.recordsDeleted).toBe(true);
  expect(cleared.draft).toBeUndefined();
  expect(cleared.workspace).toBeUndefined();
});

it('remembers a partial deletion across ZIP restore without dropping drafts from another material', async () => {
  const { id, lesson } = await createSession(reading, 'a');
  const [, second, , fourth] = questions(lesson).map(item => item.question.id);
  await claimSession(id, 'owner');
  const first = await submit(id, 'owner', 1);
  await selectWorkspaceQuestion(id, 'owner', second);
  await saveWorkspaceDraft(id, 'owner', second, 0);
  await saveWorkspaceDraft(id, 'owner', fourth, 1);
  await releaseSession(id, 'owner');
  await appendSyncEvent('a', { type: 'deletion', payload: { target: 'record', targetId: first.id } });
  const archive = await inspectBackup(await exportBackup('a'));
  expect(archive.records.sessions[0].workspace?.drafts).toEqual({ [second]: 0, [fourth]: 1 });
  const restored = await importBackup(archive);
  const erase = async (question: string) => {
    await appendSyncEvent(restored, { type: 'deletion', payload: { target: 'record', targetId: id + ':' + question } });
    return inspectBackup(await exportBackup(restored));
  };
  const retained = await erase(second);
  expect(retained.records.sessions[0].workspace?.drafts).toEqual({ [fourth]: 1 });
  const cleared = await erase(fourth);
  expect(cleared.records.sessions[0].recordsDeleted).toBe(true);
  expect(cleared.records.sessions[0].workspace).toBeUndefined();
  expect(cleared.partialDrafts).toBeUndefined();
});

it('protects an active ZIP draft when deleting a peer summary without a local attempt', async () => {
  const { profile, restored, first, recordId } = await divergingDraft();
  await expect(deleteLearningRecord(profile, recordId)).rejects.toThrow('BUSY');
  expect(await readSyncEvents(profile, db, ['deletion'])).toEqual([]);
  expect((await sessions.get(restored.id))?.workspace?.drafts[first]).toBe('Unsent first');
});

it.each([false, true])('rejects a submission deleted elsewhere without losing local drafts (purged=%s)', async purged => {
  const { profile, restored, first, second, recordId } = await divergingDraft();
  await select('a');
  await deleteLearningRecord('a', recordId);
  const changes = await seal();
  await select(profile);
  for (const row of changes) await receiveSyncBatch(profile, row.batch, row.hash);
  if (purged) await purgeDeletedRecords(profile);
  const history = await withSubmissionState(profile, await local(profile));
  expect(history.find(row => row.id === restored.id)?.submissionBlocked).toBe(true);
  expect(activeCorpusPractice(history, profile, 'reading')).toBeUndefined();
  expect(selectPractice([restored.lesson], history, [], 'reading')?.session).toBeUndefined();
  await claimSession(restored.id, 'local');
  const before = await readSyncEvents(profile, db, ['completion']);
  await expect(submitWorkspace(restored.id, 'local')).rejects.toThrow('RECORD_DELETED');
  expect(await attempts.where('sessionId').equals(restored.id).count()).toBe(0);
  expect(await readSyncEvents(profile, db, ['completion'])).toEqual(before);
  expect(await sessions.get(restored.id)).toMatchObject({ status: 'active',
    workspace: { drafts: { [first]: 'Unsent first', [second]: 'Unsent second' } } });
  await purgeDeletedRecords(profile);
  expect(await seal(profile)).toEqual([]);
});

it.each([false, true])('replays a surviving summary without reusing a blocked draft (purged=%s)', async purged => {
  const { profile, restored, first, second, recordId } = await divergingDraft();
  await select('a');
  await deleteLearningRecord('a', recordId);
  const changes = await seal();
  await select(profile);
  for (const row of changes) await receiveSyncBatch(profile, row.batch, row.hash);
  if (purged) await purgeDeletedRecords(profile);
  const merged = await mergeLearningRecords([], await local(profile), [], await readSyncEvents(profile));
  expect(merged.summaries.map(row => row.event.payload.questionId)).toEqual([second]);
  const lesson = merged.summaries[0].lesson;
  const repeat = await practiceFromHistory(lesson, profile);
  expect(repeat.id).not.toBe(restored.id);
  expect((await practiceFromHistory(lesson, profile)).id).toBe(repeat.id);
  await claimSession(repeat.id, 'writer');
  await saveWorkspaceDraft(repeat.id, 'writer', first, 'New first');
  await saveWorkspaceDraft(repeat.id, 'writer', second, 'New second');
  await submitWorkspace(repeat.id, 'writer');
  await releaseSession(repeat.id, 'writer');
  expect((await sessions.get(repeat.id))?.status).toBe('completed');
  expect(await sessions.get(restored.id)).toMatchObject({ status: 'active',
    workspace: { drafts: { [first]: 'Unsent first', [second]: 'Unsent second' } } });
});

it.each(['legacy:import', 'x'.repeat(80)])('only blocks exact questions and keeps paired drafts through restore (%s)', async alias => {
  const sample = structuredClone(response), first = 'q'.repeat(80);
  sample.materials[0].questions[0].id = first;
  const primary = lessonSchema.parse(sample), secondary = lessonSchema.parse(listening);
  const [readingPart, other] = await createCombinedPractice(asTestLesson(primary), asTestLesson(secondary), 'a');
  await sessions.update(readingPart.id, { syncSessionId: alias });
  await claimSession(readingPart.id, 'writer');
  await saveWorkspaceDraft(readingPart.id, 'writer', first, 'Local answer');
  await releaseSession(readingPart.id, 'writer');
  const unrelated = await createSession(sample, 'a');
  await sessions.update(unrelated.id, { syncSessionId: 'legacy' });
  const preview = previewPracticeTest(await local('a'), 'a', primary, secondary)!;
  expect(preview.resumeId).toBe(readingPart.practiceGroupId);
  await appendSyncEvent('a', { type: 'deletion', payload: { target: 'record', targetId: alias + ':' + first } });
  await appendSyncEvent('a', { type: 'deletion', payload: { target: 'record', targetId: 'legacy:not-a-question' } });
  expect(await openPracticeTest(preview)).toBeUndefined();
  await purgeDeletedRecords('a');
  const projected = await withSubmissionState('a', await local('a'));
  expect(projected.filter(row => row.submissionBlocked).map(row => row.id)).toEqual([readingPart.id]);
  expect(projected.find(row => row.id === other.id)?.submissionBlocked).toBeUndefined();
  expect(activeCombinedPractice(projected)).toBeUndefined();
  expect(activeCorpusPractice(projected, 'a', 'reading')?.id).toBe(unrelated.id);
  expect((await sessions.get(readingPart.id))?.submissionBlocked).toBeUndefined();
  const profile = await importBackup(await inspectBackup(await exportBackup('a')), 1, 'a');
  await purgeDeletedRecords(profile);
  const copied = await withSubmissionState(profile, await local(profile));
  expect(copied.find(row => row.syncSessionId === alias)).toMatchObject({
    submissionBlocked: true, workspace: { drafts: { [first]: 'Local answer' } },
  });
  expect(activeCombinedPractice(copied)).toBeUndefined();
});

it('continues syncing an unsent local edit made after importing an active draft', async () => {
  const { profile, restored, first, initial, updates } = await restoredDraft(false);
  await claimSession(restored.id, 'local');
  await saveWorkspaceDraft(restored.id, 'local', first, 'New local answer');
  await releaseSession(restored.id, 'local');
  await receive([...initial, ...updates], profile);
  const pending = await seal(profile);
  expect(JSON.stringify(pending)).toContain('New local answer');
  await receive(pending, 'a');
  expect((await local('a'))[0].workspace?.drafts[first]).toBe('New local answer');
});

it('finds the saved answers of an older import without an export clock before uploading', async () => {
  const { profile, restored, first, second, initial, updates } = await restoredDraft(false);
  await settings.delete(restoredEditKey(profile, restored.syncSessionId!));
  await claimSession(restored.id, 'local');
  await saveWorkspaceDraft(restored.id, 'local', first, 'Changed after import');
  await releaseSession(restored.id, 'local');
  await receive([...updates, ...initial], profile);
  expect((await local(profile))[0].workspace?.drafts).toEqual({
    [first]: 'Changed after import', [second]: 'Other final answer',
  });
});

it('requires a received batch for the matching old progress, even when its local bytes match', async () => {
  const { profile, initial, updates } = await restoredDraft();
  await syncEvents.bulkAdd(initial[0].batch.events.map(event => ({ ...event, profileId: profile })));
  await receive(updates, profile);
  expect((await local(profile))[0].status).toBe('active');
});

it.each([false, true])('does not publish the old ZIP draft while an editor delays the handoff (navigated=%s)', async navigated => {
  const { profile, restored, initial, updates, first, second } = await restoredDraft(false);
  await claimSession(restored.id, 'editing');
  if (navigated) await selectWorkspaceQuestion(restored.id, 'editing', second);
  await receive([...initial, ...updates], profile);
  expect((await local(profile))[0].workspace?.drafts[first]).toBe('First draft');
  expect(await seal(profile)).toEqual([]);
  await releaseSession(restored.id, 'editing');
  await applyPracticeUpdates(profile);
  expect((await local(profile))[0].workspace?.drafts[first]).toBe('Final draft');
});

it.each(['missing', 'partial', 'altered', 'invalid', 'course', 'session', 'conflict'])('keeps the ZIP draft without a verified base (%s)', async reason => {
  const { profile, restored, first, initial, updates } = await restoredDraft();
  const changed = structuredClone(initial[0].batch);
  const prior = changed.events.find(event => event.type === 'practice_part' && event.payload.kind === 'progress')!;
  if (prior.type !== 'practice_part') throw new Error('Expected a progress fragment');
  if (reason === 'missing') changed.events = changed.events.filter(row => row !== prior);
  if (reason === 'partial') Object.assign(prior.payload, { count: 2, index: 1 });
  if (reason === 'course') prior.payload.contentHash = 'f'.repeat(64);
  if (reason === 'invalid') {
    prior.payload.text = '{}';
    prior.payload.digest = await sha256Hex(prior.payload.text);
  }
  if (reason === 'session') prior.payload.sessionId = crypto.randomUUID();
  if (reason === 'altered' || reason === 'conflict') prior.payload.text = prior.payload.text.replace('First draft', 'Wrong draft');
  const { hash } = await validateSyncBatch(changed);
  if (reason === 'conflict') await receiveSyncBatch(profile, initial[0].batch, initial[0].hash);
  expect(await receiveSyncBatch(profile, changed, hash)).toBe(reason === 'conflict' ? 'conflict' : 'received');
  await receive(updates, profile);
  expect((await local(profile))[0]).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'First draft' } } });
  expect(await attempts.where('sessionId').equals(restored.id).count()).toBe(0);
});

it('defers an imported submission until consent, all learning records and a released editor are present', async () => {
  const { profile, initial, updates, restored, consent } = await restoredDraft();
  await receive([...initial, ...updates.filter(row => row.batch.formatVersion === 9)], profile);
  expect((await local(profile))[0].status).toBe('active');
  await stopSyncUpload(profile, scope);
  await receive(updates.filter(row => row.batch.formatVersion !== 9), profile);
  await expect(preparePracticeUploads(profile, consent.id)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect((await local(profile))[0].status).toBe('active');
  await allowSyncUpload(profile, scope, summary);
  await claimSession(restored.id, 'editing');
  await applyPracticeUpdates(profile);
  expect((await local(profile))[0].status).toBe('active');
  await releaseSession(restored.id, 'editing');
  await applyPracticeUpdates(profile);
  expect((await local(profile))[0].status).toBe('completed');
});

it('backfills paused practice, without transferring a strict check, session owner, notes or media bytes', async () => {
  const previous = (await readSyncConsent('a'))!;
  await stopSyncUpload('a', scope);
  const restricted = await createSession(check, 'a');
  const session = await createSession(reading, 'a');
  await claimSession(session.id, 'private-owner');
  await saveReadingAnnotation(session.id, 'private-owner', { materialId: session.lesson.materials[0].id, note: 'Local only', highlights: [] });
  await submit(session.id, 'private-owner', 1);
  await advance(session.id, 'private-owner');
  await saveDraft(session.id, 'private-owner', 0);
  await expect(preparePracticeUploads('a', previous.id)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(await pendingSyncBatch('a')).toBeUndefined();
  await allowSyncUpload('a', scope, summary);
  const sealed = await seal();
  expect(sealed).toHaveLength(1);
  expect(visibleSyncBatch(sealed[0].batchId, 9)).toBe(false);
  expect(visibleSyncBatch(sealed[0].batchId, 10)).toBe(true);
  expect(JSON.stringify(sealed)).not.toContain(restricted.id);
  expect(JSON.stringify(sealed)).not.toMatch(/private-owner|leaseUntil|readingAnnotations|Local only|checkDeviceId/);
  await receive(sealed);
  const [peer] = await local('b');
  expect(peer.id).not.toBe(session.id);
  expect(peer).toMatchObject({ position: 1, draft: 0, leaseUntil: 0, syncSessionId: session.id, contentHash: session.contentHash });
  expect(peer.owner).toBeUndefined();
  expect(await attempts.get(peer.id + ':' + questions(peer.lesson)[0].question.id)).toMatchObject({ answer: 1, sessionId: peer.id, profileId: 'b' });
  expect(await seal('b')).toEqual([]);
  const archive = (await inspectBackup(await exportBackup('b'))).records;
  expect(archive.sessions[0].draft).toBe(0);
  expect(archive.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
});

it('retains the last saved exercise while the peer edits, then applies changes without duplicating the lesson', async () => {
  const session = await createSession(response, 'a');
  const [first, second] = questions(session.lesson).map(item => item.question.id);
  await claimSession(session.id, 'a');
  await saveWorkspaceDraft(session.id, 'a', first, 'First draft');
  const initial = await seal();
  await receive(initial);
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  const note = { materialId: peer.lesson.materials[0].id, note: 'Local note on B', highlights: [] };
  await saveReadingAnnotation(peer.id, 'b', note);
  await select('a');
  await saveWorkspaceDraft(session.id, 'a', first, 'Updated');
  await skipWorkspaceQuestion(session.id, 'a', first, true);
  await selectWorkspaceQuestion(session.id, 'a', second);
  const updates = await seal();
  expect(updates.flatMap(row => row.batch.events).every(event => event.type === 'practice_part' && event.payload.kind === 'progress')).toBe(true);
  await receive(updates);
  expect((await sessions.get(peer.id))?.workspace?.drafts[first]).toBe('First draft');
  await releaseSession(peer.id, 'b');
  await applyPracticeUpdates('b');
  expect((await sessions.get(peer.id))?.workspace).toMatchObject({ drafts: { [first]: 'Updated' }, selected: second, skipped: [first] });
  expect((await sessions.get(peer.id))?.readingAnnotations).toEqual([note]);
  await deleteLearningSession('b', peer.id);
  await receive([...initial, ...updates]);
  expect(await local('b')).toHaveLength(0);
  expect(await readSyncEvents('b', db, ['practice_part'])).toEqual([]);
  expect(JSON.stringify((await inspectBackup(await exportBackup('b'))).records)).not.toContain('First draft');
});

it('keeps both combined sessions and the playback state, restoring only after all pieces arrive', async () => {
  const [a, b] = await createCombinedPractice(reading, listening, 'a');
  await claimSession(b.id, 'b');
  const first = questions(b.lesson)[0].question.id;
  await recordPlayback(b.id, 'b', first, false);
  await recordPlayback(b.id, 'b', first, true);
  const batches = await seal();
  const parts = batches.flatMap(row => row.batch.events).filter(event => event.type === 'practice_part');
  const rows = parts.map(event => ({ ...event, profileId: 'b' }));
  await syncEvents.bulkAdd(rows.slice(1));
  await applyPracticeUpdates('b');
  expect(await local('b')).toEqual([]);
  await syncEvents.add(rows[0]);
  await applyPracticeUpdates('b');
  const pair = activeCombinedPractice(await local('b'))!;
  expect(pair.peers).toHaveLength(2);
  expect(pair.session.syncSessionId).toBe(a.id);
  expect(pair.peers.find(s => s.syncSessionId === b.id)?.assistance).toMatchObject({ audioCompleted: true, playbackRequests: 1 });
});

it('rejects a corrupt practice snapshot before creating sessions or attempts', async () => {
  await createSession(reading, 'a');
  const rows = (await seal()).flatMap(row => row.batch.events).filter(event => event.type === 'practice_part');
  rows[0].payload.digest = '0'.repeat(64);
  await syncEvents.bulkAdd(rows.map(row => ({ ...row, profileId: 'b' })));
  await expect(applyPracticeUpdates('b')).rejects.toThrow('SYNC_REMOTE_INVALID');
  expect(await local('b')).toEqual([]);
  expect(await attempts.where('profileId').equals('b').count()).toBe(0);
});

it('joins a large exercise only after the missing earlier batch arrives', async () => {
  const lesson = structuredClone(reading);
  lesson.title.en = '大'.repeat(105000);
  const session = await createSession(lesson, 'a');
  const batches = await seal();
  expect(batches.length).toBeGreaterThan(1);
  await receive(batches.slice(1));
  expect(await local('b')).toEqual([]);
  await receive(batches.slice(0, 1));
  expect((await local('b'))[0].lesson).toEqual(session.lesson);
});

it('waits for matching learning records before restoring a finished section and resuming the other', async () => {
  const [first, second] = await createCombinedPractice(reading, listening, 'a');
  await claimSession(first.id, 'owner');
  for (const { question } of questions(first.lesson)) await saveWorkspaceDraft(first.id, 'owner', question.id, 0);
  await submitWorkspace(first.id, 'owner');
  const batches = await seal();
  await receive(batches.filter(row => row.batch.formatVersion === 9));
  expect(await local('b')).toEqual([]);
  expect(await attempts.where('profileId').equals('b').count()).toBe(0);
  await receive(batches.filter(row => row.batch.formatVersion !== 9));
  const pair = activeCombinedPractice(await local('b'))!;
  expect(pair.session.syncSessionId).toBe(second.id);
  expect(pair.peers.find(s => s.syncSessionId === first.id)?.status).toBe('completed');
  expect(await attempts.where('profileId').equals('b').count()).toBe(questions(first.lesson).length);
  expect(await seal('b')).toEqual([]);
});

it('does not overwrite an unsent offline edit while fetching the latest peer revision', async () => {
  const source = await createSession(response, 'a');
  const first = questions(source.lesson)[0].question.id;
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Initial');
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await saveWorkspaceDraft(peer.id, 'b', first, 'Offline change');
  await releaseSession(peer.id, 'b');
  await select('a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Other revision');
  await releaseSession(source.id, 'a');
  await receive(await seal());
  expect((await sessions.get(peer.id))?.workspace?.drafts[first]).toBe('Offline change');
  await receive(await seal('b'), 'a');
  expect((await sessions.get(source.id))?.workspace?.drafts[first]).toBe('Offline change');
});

it.each([false, true])('keeps newer unsubmitted answers when the other device only jumped questions (locked=%s)', async locked => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'First draft');
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await saveWorkspaceDraft(peer.id, 'b', first, 'Revised');
  await saveWorkspaceDraft(peer.id, 'b', second, 'New answer');
  await skipWorkspaceQuestion(peer.id, 'b', second, true);
  await releaseSession(peer.id, 'b');
  const updates = await seal('b');
  await select('a');
  await selectWorkspaceQuestion(source.id, 'a', second);
  if (!locked) await releaseSession(source.id, 'a');
  await receive(updates, 'a');
  const outgoing = await seal('a');
  if (locked) {
    expect((await sessions.get(source.id))?.workspace?.drafts[first]).toBe('First draft');
    await releaseSession(source.id, 'a');
    await applyPracticeUpdates('a');
  }
  await receive(outgoing, 'b');
  for (const id of [source.id, peer.id]) expect((await sessions.get(id))?.workspace).toMatchObject({
    drafts: { [first]: 'Revised', [second]: 'New answer' }, skipped: [second],
  });
  expect(outgoing).toEqual([]);
});

it.each(['hint', 'dictionary', 'locked', 'ZIP'])('merges local help with newer answers, skips and position (%s)', async kind => {
  const { profile, restored, first, second, initial, updates } = await restoredDraft(false);
  if (kind !== 'ZIP') await receive(initial, profile);
  await claimSession(restored.id, 'reader');
  if (kind === 'dictionary') await recordDictionaryUse(restored.id, 'reader', first);
  else await revealHint(restored.id, 'reader');
  if (kind !== 'locked') await releaseSession(restored.id, 'reader');
  await select('a');
  const [source] = await local('a');
  await claimSession(source.id, 'writer');
  await skipWorkspaceQuestion(source.id, 'writer', second, true);
  await selectWorkspaceQuestion(source.id, 'writer', second);
  await releaseSession(source.id, 'writer');
  const latest = await seal();
  await receive([...initial, ...updates, ...latest], profile);
  if (kind === 'locked') {
    expect(await seal(profile)).toEqual([]);
    expect((await sessions.get(restored.id))?.workspace?.drafts[first]).toBe('First draft');
    await releaseSession(restored.id, 'reader');
    await applyPracticeUpdates(profile);
  }
  const merged = await seal(profile);
  expect(merged).toHaveLength(1);
  await receive(merged, 'a');
  await receive([...initial, ...updates, ...latest, ...merged]);
  for (const device of ['a', profile, 'b']) {
    const [session] = await local(device);
    expect(session.workspace).toMatchObject({ selected: second, drafts: { [first]: 'Final draft', [second]: 'Other final answer' },
      skipped: [second], assistance: { [source.lesson.materials[0].id]: kind === 'dictionary' ? { dictionaryUsed: true } : { hintLevel: 1 } } });
    expect(session.position).toBe(1);
    expect(await seal(device)).toEqual([]);
  }
});

it.each(['a', 'b', 'legacy'])('keeps answers when both devices sealed snapshots before downloading (writer=%s)', async writer => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'writer');
  await saveWorkspaceDraft(source.id, 'writer', first, 'Shared draft');
  if (writer === 'legacy') await sessions.update(source.id, { draftSavedAt: undefined });
  await releaseSession(source.id, 'writer');
  const initial = await seal();
  await receive(initial);
  const [peer] = await local('b');
  for (const session of [source, peer]) {
    await select(session.profileId);
    await claimSession(session.id, 'writer');
    if (session.profileId === (writer === 'legacy' ? 'a' : writer)) {
      await saveWorkspaceDraft(session.id, 'writer', first, 'Updated draft');
      await saveWorkspaceDraft(session.id, 'writer', second, 'Additional draft');
    } else await revealHint(session.id, 'writer');
    await releaseSession(session.id, 'writer');
  }
  const a = await seal(), b = await seal('b');
  await receive(a, 'b');
  await receive(b, 'a');
  await syncClocks.add({ profileId: 'cold', deviceId: 'cold', counter: 0, logicalProfileId: scope.profileId });
  await receive([...b, ...a, ...initial], 'cold');
  const expected = { assistance: { hintLevel: 1 }, workspace: { drafts: { [first]: 'Updated draft', [second]: 'Additional draft' } } };
  for (const profile of ['a', 'b', 'cold']) expect((await local(profile))[0]).toMatchObject(expected);
  await receive(await seal(), 'b');
  await receive(await seal('b'), 'a');
  for (const profile of ['a', 'b']) {
    expect((await local(profile))[0]).toMatchObject(expected);
    expect(await seal(profile)).toEqual([]);
  }
});

it('retains answers when two independent readers both seal help before downloading', async () => {
  const source = await createSession(response, 'a');
  const first = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await connectSyncProfile('c');
  await receive(initial, 'c');
  const updates: StoredBatch[] = [];
  for (const device of ['a', 'b', 'c']) {
    await select(device);
    const [row] = await local(device);
    await claimSession(row.id, 'owner');
    if (device === 'a') await saveWorkspaceDraft(row.id, 'owner', first, 'New answer');
    if (device === 'b') await revealHint(row.id, 'owner');
    if (device === 'c') await recordDictionaryUse(row.id, 'owner', first);
    await releaseSession(row.id, 'owner');
    updates.push(...await seal(device));
  }
  for (const device of ['a', 'b', 'c']) {
    await receive(updates.filter(row => row.deviceId !== device), device);
    expect((await local(device))[0]).toMatchObject({ workspace: { drafts: { [first]: 'New answer' } },
      assistance: { hintLevel: 1, dictionaryUsed: true } });
  }
});

it.each([false, true])('keeps question hints through a peer edit and sends the submitted levels (extra help=%s)', async extraHelp => {
  const source = await createSession(reading, 'a');
  const [first, second] = source.lesson.materials[1].questions;
  await claimSession(source.id, 'writer');
  await selectWorkspaceQuestion(source.id, 'writer', second.id);
  await revealHint(source.id, 'writer', { questionId: second.id, level: 1 });
  await releaseSession(source.id, 'writer');
  const batch = await seal();
  expect(JSON.stringify(batch)).not.toContain('localHints');
  await receive(batch);
  const [peer] = await local('b');
  expect(peer.assistance.hintLevel).toBe(1);
  await claimSession(peer.id, 'reader');
  await saveWorkspaceDraft(peer.id, 'reader', first.id, 0);
  if (extraHelp) {
    for (const level of [1, 2]) await revealHint(peer.id, 'reader', { questionId: first.id, level });
  }
  await releaseSession(peer.id, 'reader');
  await receive(await seal('b'), 'a');
  const resumed = await claimSession(source.id, 'writer');
  expect(resumed.workspace?.drafts[first.id]).toBe(0);
  expect(resumed.localHints?.[source.lesson.materials[1].id].levels).toEqual({ [second.id]: 1 });
  for (const { question } of questions(source.lesson)) await saveWorkspaceDraft(source.id, 'writer', question.id, 0);
  await submitWorkspace(source.id, 'writer');
  await releaseSession(source.id, 'writer');
  await receive(await seal());
  for (const { id } of [source, peer]) {
    const rows = await attempts.where('sessionId').equals(id).toArray();
    expect(rows.find(row => row.questionId === first.id)?.assistance.hintLevel).toBe(extraHelp ? 2 : 0);
    expect(rows.find(row => row.questionId === second.id)?.assistance.hintLevel).toBe(extraHelp ? 2 : 1);
    expect((await sessions.get(id))?.localHints).toBeUndefined();
  }
});

it.each([false, true])('a sealed hint cannot reopen a submitted session (all skipped=%s)', async skipped => {
  const source = await createSession(response, 'a');
  const initial = await seal();
  await receive(initial);
  const [peer] = await local('b');
  await syncClocks.update('b', { counter: 200 });
  await claimSession(peer.id, 'reader');
  await revealHint(peer.id, 'reader');
  await releaseSession(peer.id, 'reader');
  const hint = await seal('b');
  await select('a');
  await claimSession(source.id, 'writer');
  for (const { question } of questions(source.lesson)) {
    if (skipped) await skipWorkspaceQuestion(source.id, 'writer', question.id, true);
    else await saveWorkspaceDraft(source.id, 'writer', question.id, 'Submitted');
  }
  await submitWorkspace(source.id, 'writer');
  await releaseSession(source.id, 'writer');
  const done = await seal();
  await receive(done);
  await syncClocks.add({ profileId: 'cold', deviceId: 'cold', counter: 0, logicalProfileId: scope.profileId });
  await receive([...hint, ...done, ...initial], 'cold');
  for (const device of ['b', 'cold']) {
    const [saved] = await local(device);
    expect(saved).toMatchObject({ status: 'completed', assistance: { hintLevel: 0 } });
    expect(await attempts.where('sessionId').equals(saved.id).count()).toBe(skipped ? 0 : 2);
  }
});

it('keeps a deliberate return to earlier text after a device clock correction', async () => {
  const source = await createSession(response, 'a');
  const first = questions(source.lesson)[0].question.id;
  await claimSession(source.id, 'writer');
  await saveWorkspaceDraft(source.id, 'writer', first, 'Original wording');
  await releaseSession(source.id, 'writer');
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'writer');
  await saveWorkspaceDraft(peer.id, 'writer', first, 'Different wording');
  await releaseSession(peer.id, 'writer');
  await receive(await seal('b'), 'a');
  await claimSession(source.id, 'writer');
  await revealHint(source.id, 'writer');
  await saveWorkspaceDraft(source.id, 'writer', first, 'Original wording');
  await sessions.update(source.id, { draftSavedAt: '2001-02-03T04:05:06.000Z' });
  await releaseSession(source.id, 'writer');
  await receive(await seal());
  expect(await sessions.get(peer.id)).toMatchObject({ draftSavedAt: '2001-02-03T04:05:06.000Z', assistance: { hintLevel: 1 },
    workspace: { drafts: { [first]: 'Original wording' } } });
  expect(await seal('b')).toEqual([]);
});

it('keeps a local answer and playback on another recording in a combined practice', async () => {
  const [, source] = await createCombinedPractice(reading, listening, 'a');
  const [first, second] = source.lesson.materials.map(item => item.questions[0].id);
  await receive(await seal());
  const peer = (await local('b')).find(session => session.syncSessionId === source.id)!;
  await claimSession(peer.id, 'b');
  await recordPlayback(peer.id, 'b', first, false);
  await selectWorkspaceQuestion(peer.id, 'b', second);
  await recordPlayback(peer.id, 'b', first, true);
  await releaseSession(peer.id, 'b');
  const updates = await seal('b');
  await select('a');
  await claimSession(source.id, 'a');
  await selectWorkspaceQuestion(source.id, 'a', second);
  await saveWorkspaceDraft(source.id, 'a', second, 0);
  await releaseSession(source.id, 'a');
  await receive(updates, 'a');
  await receive(await seal());
  for (const id of [source.id, peer.id]) {
    const session = (await sessions.get(id))!;
    expect(session.workspace).toMatchObject({ drafts: { [second]: 0 }, selected: second,
      assistance: { [source.lesson.materials[0].id]: { playbackRequests: 1, audioCompleted: true } } });
    expect(session.assistance.audioCompleted).toBeFalsy();
    expect(activeCombinedPractice(await local(session.profileId))?.peers).toHaveLength(2);
  }
});

it('shares only the recording state between test groups, keeping a skipped multipart response editable', async () => {
  const source = await createSession(asTestLesson(groupedListening()), 'a');
  const [first, second, other] = source.lesson.materials;
  const question = second.questions[0].id;
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await recordPlayback(peer.id, 'b', first.questions[0].id, false);
  await recordPlayback(peer.id, 'b', first.questions[0].id, true);
  await selectWorkspaceQuestion(peer.id, 'b', question);
  await skipWorkspaceQuestion(peer.id, 'b', question, true);
  await releaseSession(peer.id, 'b');
  await select('a');
  await claimSession(source.id, 'a');
  await selectWorkspaceQuestion(source.id, 'a', question);
  await saveWorkspaceDraft(source.id, 'a', question, ['One statement', '']);
  await releaseSession(source.id, 'a');
  await receive(await seal());
  await receive(await seal('b'), 'a');
  for (const session of [source, peer]) {
    const saved = (await sessions.get(session.id))!;
    expect(saved.lesson).toEqual(source.lesson);
    expect(saved.workspace).toMatchObject({ selected: question, drafts: { [question]: ['One statement', ''] }, skipped: [question] });
    expect(saved.assistance).toMatchObject({ audioCompleted: true, playbackRequests: 1, hintLevel: 0 });
    expect(saved.assistance.dictionaryUsed || saved.assistance.teachingProvided).toBeFalsy();
    expect(saved.workspace?.assistance[other.id]?.audioCompleted).toBeFalsy();
  }
  await claimSession(source.id, 'a');
  await skipWorkspaceQuestion(source.id, 'a', question, false);
  await releaseSession(source.id, 'a');
  await receive(await seal());
  expect((await sessions.get(peer.id))?.workspace?.skipped).toBeUndefined();
  expect((await sessions.get(peer.id))?.workspace?.drafts[question]).toEqual(['One statement', '']);
});

it('preserves independent offline drafts and skips when both peers edit', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await saveWorkspaceDraft(peer.id, 'b', first, 'Edited on B');
  await skipWorkspaceQuestion(peer.id, 'b', first, true);
  await releaseSession(peer.id, 'b');
  await select('a');
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', second, 'Edited on A');
  await releaseSession(source.id, 'a');
  await receive(await seal());
  await receive(await seal('b'), 'a');
  for (const id of [source.id, peer.id]) expect((await sessions.get(id))?.workspace).toMatchObject({
    drafts: { [first]: 'Edited on B', [second]: 'Edited on A' }, skipped: [first],
  });
});

it('retains completed playback when a peer only navigated', async () => {
  const source = await createSession(listening, 'a');
  const first = source.lesson.materials[0].questions[0].id;
  const second = source.lesson.materials[1].questions[0].id;
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await selectWorkspaceQuestion(peer.id, 'b', second);
  await releaseSession(peer.id, 'b');
  const updates = await seal('b');
  await select('a');
  await claimSession(source.id, 'a');
  await recordPlayback(source.id, 'a', first, false);
  await recordPlayback(source.id, 'a', first, true);
  await releaseSession(source.id, 'a');
  await receive(updates, 'a');
  await receive(await seal('a'), 'b');
  for (const id of [source.id, peer.id]) expect((await sessions.get(id))?.assistance.audioCompleted).toBe(true);
});

it.each(['jump', 'same', 'conflict', 'hint'])('only a conflicting unsent edit blocks the peer submission (%s)', async mode => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'First draft');
  await receive(await seal());
  const [peer] = await local('b');
  await claimSession(peer.id, 'b');
  await saveWorkspaceDraft(peer.id, 'b', first, 'Final answer');
  await saveWorkspaceDraft(peer.id, 'b', second, 'Second answer');
  await submitWorkspace(peer.id, 'b');
  const submitted = await seal('b');
  await select('a');
  if (mode === 'hint') {
    for (let index = 0; index < 8; index++) {
      await selectWorkspaceQuestion(source.id, 'a', index % 2 ? first : second);
      await seal('a');
    }
    await revealHint(source.id, 'a');
  }
  await selectWorkspaceQuestion(source.id, 'a', second);
  if (mode === 'same') await saveWorkspaceDraft(source.id, 'a', second, 'Second answer');
  if (mode === 'conflict') await saveWorkspaceDraft(source.id, 'a', second, 'Still offline');
  await releaseSession(source.id, 'a');
  await receive(submitted, 'a');
  const restored = await sessions.get(source.id);
  expect(restored?.status).toBe(mode === 'conflict' ? 'active' : 'completed');
  if (mode === 'conflict') expect(restored?.workspace?.drafts[second]).toBe('Still offline');
  else expect((await attempts.get(source.id + ':' + first))?.answer).toBe('Final answer');
  expect(await seal('a')).toEqual([]);
});

it.each(['queued', 'sealed', 'locked', 'delayed', 'partial', 'hint-after', 'confirmed', 'same', 'notes', 'skipped', 'records-first', 'snapshot-first'])(
  'distinguishes an unacknowledged answer from shared work when a peer submits (%s)', async mode => {
    const lesson = structuredClone(response);
    if (mode === 'partial') {
      const material = lesson.materials[1];
      for (let index = 0; index < 23; index++) material.questions.push({ ...material.questions[0], id: 'extra-' + index });
    }
    const source = await createSession(lesson, 'a');
    const [first, second, ...extra] = questions(source.lesson).map(item => item.question.id);
    const initial = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'Shared'); });
    await receive(initial);
    await select('a');
    const prepare = async () => preparePracticeUploads('a', (await readSyncConsent('a'))!.id);
    await claimSession(source.id, 'a');
    const note = { materialId: source.lesson.materials[0].id, note: 'Private', highlights: [] };
    await saveReadingAnnotation(source.id, 'a', note);
    if (mode !== 'notes') await saveWorkspaceDraft(source.id, 'a', first, 'Still local');
    for (const id of extra) await saveWorkspaceDraft(source.id, 'a', id, '文'.repeat(4000));
    if (mode === 'hint-after') await prepare();
    if (mode === 'notes' || mode === 'hint-after') {
      await revealHint(source.id, 'a');
      await selectWorkspaceQuestion(source.id, 'a', second);
    }
    if (mode !== 'locked') await releaseSession(source.id, 'a');
    let before = await sessions.get(source.id);
    await prepare();
    const sent: StoredBatch[] = [];
    if (mode !== 'queued') {
      const batch = (await pendingSyncBatch('a'))!;
      expect(batch.batch.formatVersion).toBe(9);
      if (mode === 'partial' || mode === 'confirmed') {
        await confirmSyncBatch('a', batch.deviceId, batch.batchId, batch.hash);
        sent.push(batch);
        expect(Boolean(await pendingSyncBatch('a'))).toBe(mode === 'partial');
      }
    }
    const intermediate = mode === 'delayed' ? await editAndSeal('b', async row => {
      await saveWorkspaceDraft(row.id, 'b', second, 'Intermediate');
    }) : [];
    const done = await editAndSeal('b', async row => {
      if (mode === 'same') await saveWorkspaceDraft(row.id, 'b', first, 'Still local');
      else await skipWorkspaceQuestion(row.id, 'b', first, true);
      if (mode === 'skipped') await skipWorkspaceQuestion(row.id, 'b', second, true);
      else await saveWorkspaceDraft(row.id, 'b', second, 'From B');
      for (const id of extra) await skipWorkspaceQuestion(row.id, 'b', id, true);
      await submitWorkspace(row.id, 'b');
    });
    if (mode === 'records-first' || mode === 'snapshot-first' || mode === 'same') {
      const early = done.filter(row => (row.batch.formatVersion === 9) === (mode === 'snapshot-first'));
      expect(early.length).toBeGreaterThan(0);
      await receive(early, 'a');
      expect(await sessions.get(source.id)).toEqual(before);
      sent.push(...await seal('a'));
    }
    await receive([...intermediate, ...done], 'a');
    if (['confirmed', 'same', 'notes'].includes(mode)) {
      expect(await sessions.get(source.id)).toMatchObject({ status: 'completed', readingAnnotations: [note],
        workspace: { drafts: { [second]: 'From B' } } });
      return;
    }
    expect(await sessions.get(source.id)).toEqual(before);
    sent.push(...await seal('a'));
    if (mode === 'locked') {
      await releaseSession(source.id, 'a');
      before = await sessions.get(source.id);
    }
    await receive([...done, ...sent], 'a');
    await applyPracticeUpdates('a');
    expect(await sessions.get(source.id)).toEqual(before);
    expect(await attempts.where('sessionId').equals(source.id).count()).toBe(0);
    expect(await seal('a')).toEqual([]);
    const backup = await inspectBackup(await exportBackup('a'));
    const restored = await importBackup(backup, 1, 'a');
    await allowSyncUpload(restored, scope, summary);
    await receive([...initial, ...sent, ...done], restored);
    expect((await local(restored))[0]).toMatchObject({ status: 'active', draftSavedAt: before?.draftSavedAt,
      workspace: { drafts: { [first]: 'Still local' } } });
    await receive(intermediate, restored);
    expect((await local(restored))[0].status).toBe('active');
    await select('b');
    await deleteLearningSession('b', (await local('b'))[0].id);
    const removal = await seal('b');
    for (const profile of ['a', restored]) {
      await receive(removal, profile);
      expect(await local(profile)).toEqual([]);
      expect(await readSyncEvents(profile, db, ['practice_part'])).toEqual([]);
    }
  });

it.each(['queued', 'first upload', 'jump'])('protects answers while a skipped submission arrives in parts (%s)', async mode => {
  const lesson = structuredClone(response);
  const material = lesson.materials[1];
  for (let i = 0; i < 22; i++) material.questions.push({ ...material.questions[0], id: 'large-' + i });
  const source = await createSession(lesson, 'a');
  const [first, second] = questions(source.lesson).map(row => row.question.id);
  await receive(await seal());
  await select('a');
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Offline');
  await releaseSession(source.id, 'a');
  if (mode !== 'first upload') {
    await preparePracticeUploads('a', (await readSyncConsent('a'))!.id);
    expect((await pendingSyncBatch('a'))?.state).toBe('pending');
  }
  const done = await editAndSeal('b', async row => {
    for (const { question } of questions(row.lesson)) {
      await saveWorkspaceDraft(row.id, 'b', question.id, '文'.repeat(4000));
      await skipWorkspaceQuestion(row.id, 'b', question.id, true);
    }
    await submitWorkspace(row.id, 'b');
  });
  const parts = done.filter(row => row.batch.formatVersion !== 11);
  const confirmations = done.filter(row => row.batch.formatVersion === 11);
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.every(row => row.batch.formatVersion === 9)).toBe(true);
  expect(confirmations).toHaveLength(1);
  await receive(parts.slice(0, 1), 'a');
  await seal('a');
  if (mode === 'jump') await editAndSeal('a', async row => { await selectWorkspaceQuestion(row.id, 'a', second); });
  await receive(parts.slice(1), 'a');
  expect(await sessions.get(source.id)).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'Offline' } } });
  await receive(confirmations, 'a');
  expect(await sessions.get(source.id)).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'Offline' } } });
});

it('still recognizes a confirmed draft after deleting a different exercise from its batch', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(row => row.question.id);
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Shared');
  await releaseSession(source.id, 'a');
  const other = await createSession(reading, 'a');
  const initial = await seal('a');
  expect(initial).toHaveLength(1);
  await receive(initial);
  const peer = (await local('b')).find(row => row.syncSessionId === source.id)!;
  await claimSession(peer.id, 'b');
  await saveWorkspaceDraft(peer.id, 'b', first, 'Final');
  await saveWorkspaceDraft(peer.id, 'b', second, 'Second');
  await submitWorkspace(peer.id, 'b');
  const done = await seal('b');
  await select('a');
  await deleteLearningSession('a', other.id);
  await receive(done, 'a');
  expect(await sessions.get(source.id)).toMatchObject({ status: 'completed', workspace: { drafts: { [first]: 'Final' } } });
  expect(await sessions.get(other.id)).toBeUndefined();
});

it('preserves a received ZIP ancestor when a different exercise is purged during editing', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', second, 'Old');
  const other = await createSession(reading, 'a');
  const initial = await seal();
  expect(initial).toHaveLength(1);
  const archive = await inspectBackup(await exportBackup('a'));
  await saveWorkspaceDraft(source.id, 'a', second, 'Updated');
  await releaseSession(source.id, 'a');
  const updates = await seal();
  await deleteLearningSession('a', other.id);
  const deletion = await seal();
  const profile = await importBackup(archive, 1, 'a');
  await allowSyncUpload(profile, scope, summary);
  const restored = (await local(profile)).find(row => row.syncSessionId === source.id)!;
  await claimSession(restored.id, 'editor');
  await saveWorkspaceDraft(restored.id, 'editor', first, 'Local');
  await receive([...initial, ...updates, ...deletion], profile);
  await seal(profile);
  await releaseSession(restored.id, 'editor');
  await seal(profile);
  expect(await restoredDraftHeld(profile)).toBe(false);
  expect((await local(profile)).map(row => row.workspace?.drafts)).toEqual([{ [first]: 'Local', [second]: 'Updated' }]);
});

it('distinguishes a merged submission from a late draft when a ZIP reconnects', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  const a = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'First'));
  const b = await editAndSeal('b', row => saveWorkspaceDraft(row.id, 'b', second, 'Second'));
  await receive(a, 'b');
  await receive(b, 'a');
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Unsent');
  await releaseSession(source.id, 'a');
  await preparePracticeUploads('a', (await readSyncConsent('a'))!.id);
  expect((await pendingSyncBatch('a'))?.state).toBe('pending');
  const done = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', first, 'Submitted');
    await submitWorkspace(row.id, 'b');
  });
  await receive(done, 'a');
  const late = await seal('a');
  const restored = await importBackup(await inspectBackup(await exportBackup('a')), 1, 'a');
  await allowSyncUpload(restored, scope, summary);
  await receive([...initial, ...a, ...b, ...done, ...late], restored);
  expect((await local(restored))[0]).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'Unsent', [second]: 'Second' } } });
});

it.each(['queued', 'received', 'answers first', 'replayed'])('checks only proven answer differences at the same submission time (%s)', async mode => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-02T00:00:00.000Z') });
  try {
    const source = await createSession(asTestLesson(lessonSchema.parse(response)), 'a');
    const [first, second] = questions(source.lesson).map(item => item.question.id);
    const initial = await seal();
    await receive(initial);
    for (const profile of ['a', 'b']) {
      await select(profile);
      const [{ id }] = await local(profile);
      await claimSession(id, profile);
      await saveWorkspaceDraft(id, profile, first, mode === 'replayed' ? 'a' : profile);
      await saveWorkspaceDraft(id, profile, second, 'Same answer');
      await submitWorkspace(id, profile);
      await releaseSession(id, profile);
    }
    async function publish(profile: string) {
      await select(profile);
      const { id } = (await readSyncConsent(profile))!;
      await preparePracticeUploads(profile, id);
      await prepareAnswerUploads(profile, id);
      return seal(profile);
    }
    const a = await publish('a');
    if (mode === 'answers first') {
      await receive(a.filter(row => row.batch.formatVersion === 8), 'b');
      await prepareAnswerUploads('b', (await readSyncConsent('b'))!.id);
    }
    if (mode !== 'queued') await receive(a, 'b');
    const b = await publish('b');
    await receive(a, 'b');
    await receive(b, 'a');
    expect(await publish('b')).toEqual([]);
    const conflict = mode !== 'replayed';
    for (const profileId of ['cold', 'split']) {
      await syncClocks.add({ profileId, deviceId: profileId, counter: 0, logicalProfileId: scope.profileId });
    }
    await receive([...b, ...a, ...initial], 'cold');
    expect(await local('cold')).toHaveLength(conflict ? 0 : 1);
    await receive([...initial, ...a], 'split');
    const prior = await local('split');
    await receive(b.filter(row => row.batch.formatVersion !== 8), 'split');
    await receive(b.filter(row => row.batch.formatVersion === 8), 'split');
    expect(await local('split')).toEqual(prior);
    await select('b');
    const restored = await importBackup(await inspectBackup(await exportBackup('b')), 1, 'b');
    db.close();
    await db.open();
    for (const profile of ['a', 'b', 'cold', 'split', restored]) {
      await select(profile);
      const disputed = await applyPracticeUpdates(profile);
      const history = await local(profile);
      const saved = await attempts.where('profileId').equals(profile).toArray();
      const merged = await mergeLearningRecords([], history, saved, await readLearningSnapshot(profile), disputed);
      expect(merged.conflicting.size).toBe(conflict ? 1 : 0);
      expect(merged.historyRecords).toEqual(saved);
      if (history.length) expect(saved.find(row => row.questionId === first)?.answer).toBe(
        conflict && (profile === 'b' || profile === restored) ? 'b' : 'a');
      const progress = progressRecords([], history, merged.records, merged.summaries);
      expect(fernActivity([...progress.valid, ...merged.activity]).reading).toBe(conflict ? 0.5 : 3);
    }
    const events = await readSyncEvents('b');
    const legacy = events.filter(e => e.type !== 'practice_part' && (e.type !== 'submitted_answer' || e.deviceId !== 'b'));
    expect((await mergeLearningRecords([], [], [], legacy)).conflicting.size).toBe(0);
    const other = events.find(e => e.type === 'submitted_answer' && e.deviceId === 'b' && e.payload.questionId === first);
    if (conflict) {
      if (other?.type !== 'submitted_answer') throw new Error('Missing independent submission');
      for (const copy of [
        { ...other, deviceId: 'third' },
        { ...other, occurredAt: '2026-01-02T00:00:01.000Z' },
        { ...other, payload: { ...other.payload, rootId: 'unrelated' } },
        { ...other, payload: { ...other.payload, answer: 'a', title: 'Updated title' } },
      ]) expect((await mergeLearningRecords([], [], [], [...legacy, copy])).conflicting.size).toBe(0);
      const firstAnswer = legacy.find(row => row.type === 'submitted_answer' && row.payload.recordId === other.payload.recordId);
      if (firstAnswer?.type !== 'submitted_answer') throw new Error('Missing first submission');
      const duplicate = { ...firstAnswer, id: 'replay', payload: { ...firstAnswer.payload, answer: 'b' } };
      const summaries = legacy.filter(row => row.type === 'completion');
      const index = indexCompletions(summaries);
      expect(disputedAnswers(index, [duplicate, firstAnswer]).size).toBe(0);
      for (const rows of [[duplicate, other, firstAnswer], [firstAnswer, duplicate, other]]) {
        expect(disputedAnswers(index, rows)).toEqual(new Set([other.payload.recordId]));
      }
    }
  } finally {
    vi.useRealTimers();
  }
});

it.each(['a', 'b'])('keeps conflicting offline submissions out of new devices and statistics (%s syncs first)', async first => {
  const source = await createSession(reading, 'a');
  const draft = await seal();
  await receive(draft);
  const [peer] = await local('b');
  const items = questions(source.lesson);
  for (const session of [source, peer]) {
    await select(session.profileId);
    await claimSession(session.id, 'owner');
    for (const { question } of items) {
      if (!('options' in question)) throw new Error('Expected choice fixture');
      const answer = session === source ? question.answer : (question.answer + 1) % question.options.length;
      await saveWorkspaceDraft(session.id, 'owner', question.id, answer);
    }
    await submitWorkspace(session.id, 'owner');
    await releaseSession(session.id, 'owner');
  }
  const second = first === 'a' ? 'b' : 'a';
  const original = await seal(first);
  await receive(original, second);
  const later = await seal(second);
  await receive(later, first);
  // One new device sees both submissions together. Another has already restored the first.
  for (const profileId of ['together', 'split']) {
    await syncClocks.add({ profileId, deviceId: profileId, counter: 0, logicalProfileId: scope.profileId });
  }
  await receive([...draft, ...original, ...later], 'together');
  expect(await local('together')).toHaveLength(0);
  await receive([...draft, ...original], 'split');
  const restored = await local('split');
  expect(restored[0]?.status).toBe('completed');
  await receive(later, 'split');
  expect(await local('split')).toEqual(restored);
  for (const profile of ['a', 'b', 'together', 'split']) {
    const history = await local(profile);
    const saved = await attempts.where('profileId').equals(profile).toArray();
    const merged = await mergeLearningRecords([], history, saved, await readSyncEvents(profile));
    expect(merged.conflicting.size).toBe(items.length);
    expect(merged.records).toHaveLength(0);
    expect(merged.historyRecords).toEqual(saved);
    expect(saved).toHaveLength(profile === 'together' ? 0 : items.length);
    const correct = (profile === 'split' ? first : profile) === 'a';
    expect(saved.every(row => row.correct === correct)).toBe(true);
    const progress = progressRecords([], history, merged.records, merged.summaries);
    expect(fernActivity([...progress.valid, ...merged.activity]).reading).toBe(0);
  }
});

it('backfills pre-upgrade submissions once, waits for their records and keeps replay drafts separate', async () => {
  const session = await createSession(response, 'a');
  const [first, second] = questions(session.lesson).map(item => item.question.id);
  await claimSession(session.id, 'original');
  await saveWorkspaceDraft(session.id, 'original', first, 'Original answer');
  await saveWorkspaceDraft(session.id, 'original', second, 'Another answer');
  await submitWorkspace(session.id, 'original');
  await releaseSession(session.id, 'original');
  // A client with the previous marker already sent the summaries.
  const consent = (await readSyncConsent('a'))!;
  const revision = (await syncClocks.get('a'))!.localRevision;
  await settings.put({ key: 'profile:a:practiceRevision', value: consent.id + ':' + revision });
  const batches = await seal();
  await receive(batches.filter(row => row.batch.formatVersion === 9));
  expect(await local('b')).toEqual([]);
  await receive(batches.filter(row => row.batch.formatVersion !== 9));
  const [peer] = await local('b');
  expect(peer).toMatchObject({ status: 'completed', syncSessionId: session.id, contentHash: session.contentHash });
  expect(await seal()).toEqual([]);
  expect(await seal('b')).toEqual([]);
  const repeat = await practiceFromHistory(peer.lesson, 'b');
  expect(repeat.id).not.toBe(peer.id);
  await claimSession(repeat.id, 'retry');
  await saveWorkspaceDraft(repeat.id, 'retry', first, 'Different answer');
  expect((await practiceFromHistory(peer.lesson, 'b')).workspace?.drafts[first]).toBe('Different answer');
  expect(await local('b')).toHaveLength(2);
  expect(await attempts.get(peer.id + ':' + first)).toMatchObject({ answer: 'Original answer' });
  await receive(await seal('b'), 'a');
  expect((await local('a')).find(row => row.syncSessionId === repeat.id)?.workspace?.drafts[first]).toBe('Different answer');
  expect(await attempts.where('profileId').equals('a').count()).toBe(2);
  await expect(practiceFromHistory(peer.lesson, 'b')).rejects.toThrow('PROFILE_CHANGED');
});

it('backfills both halves of an already submitted combined practice without requiring a prior draft', async () => {
  const pair = await createCombinedPractice(reading, listening, 'a');
  for (const session of pair) {
    await claimSession(session.id, 'owner');
    for (const { question } of questions(session.lesson)) {
      await selectWorkspaceQuestion(session.id, 'owner', question.id);
      if (session.lesson.skill === 'listening') {
        await recordPlayback(session.id, 'owner', question.id, false);
        await recordPlayback(session.id, 'owner', question.id, true);
      }
      await saveWorkspaceDraft(session.id, 'owner', question.id, 0);
    }
    await submitWorkspace(session.id, 'owner');
  }
  await receive(await seal());
  const restored = await local('b');
  expect(restored).toHaveLength(2);
  expect(restored.every(s => s.status === 'completed' && s.practiceGroupId === pair[0].practiceGroupId)).toBe(true);
  expect(activeCombinedPractice(restored)).toBeUndefined();
  expect(await seal('b')).toEqual([]);
});

// Older v9 clients supplied opaque IDs without a reference to a base.
async function asLegacy(rows: StoredBatch[]) {
  for (const row of rows) {
    for (const event of row.batch.events) event.id = 'opaque_' + crypto.randomUUID();
    row.hash = (await validateSyncBatch(row.batch)).hash;
  }
}

async function editAndSeal(profile: string, edit: (row: (Awaited<ReturnType<typeof local>>)[number]) => Promise<void>) {
  await select(profile);
  const [session] = await local(profile);
  await claimSession(session.id, profile);
  await edit(session);
  await releaseSession(session.id, profile);
  return seal(profile);
}

it.each(['new', 'legacy'])('keeps independent sealed answers and skips from a shared exercise (%s)', async format => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  const a = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', second, 'Edited on A');
    await skipWorkspaceQuestion(row.id, 'a', second, true);
  });
  const b = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', first, 'Edited on B');
  });
  if (format === 'legacy') await asLegacy([...a, ...b]);
  await connectSyncProfile('cold');
  await receive([...b, ...a, ...initial], 'cold');
  const expected = { drafts: { [first]: 'Edited on B', [second]: 'Edited on A' }, skipped: [second] };
  expect((await local('cold'))[0].workspace).toMatchObject(expected);
  if (format === 'legacy') return;
  await receive(a, 'b');
  await receive(b, 'a');
  for (const profile of ['a', 'b']) expect((await local(profile))[0].workspace).toMatchObject(expected);
  const merged = [...await seal('a'), ...await seal('b'), ...await seal('cold')];
  for (const profile of ['a', 'b', 'cold']) {
    await receive([...merged, ...initial, ...b, ...a], profile);
    expect((await local(profile))[0].workspace).toMatchObject(expected);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['repeat', 'navigate', 'edit', 'skip'])('applies late answers over the latest local revision after a pending %s', async change => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await receive(await seal());
  const remote = await editAndSeal('b', row => saveWorkspaceDraft(row.id, 'b', second, 'Peer answer'));
  const saved = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'Saved answer'));
  const moved = await editAndSeal('a', async row => { await selectWorkspaceQuestion(row.id, 'a', second); });
  await claimSession(source.id, 'a');
  if (change === 'edit') await saveWorkspaceDraft(source.id, 'a', first, 'Local edit');
  else if (change === 'skip') await skipWorkspaceQuestion(source.id, 'a', first, true);
  else await selectWorkspaceQuestion(source.id, 'a', change === 'repeat' ? second : first);
  await releaseSession(source.id, 'a');
  await receive(remote, 'a');
  const drafts = { [first]: change === 'edit' ? 'Local edit' : 'Saved answer', [second]: 'Peer answer' };
  const [localCopy] = await local('a');
  expect(localCopy.workspace?.drafts).toEqual(drafts);
  expect(localCopy.workspace?.skipped ?? []).toEqual(change === 'skip' ? [first] : []);
  const outgoing = await seal('a');
  if (change === 'repeat') expect(outgoing).toEqual([]);
  await receive([...saved, ...moved, ...outgoing], 'b');
  expect((await local('b'))[0].workspace?.drafts).toEqual(drafts);
  expect(await seal('b')).toEqual([]);
});

it.each([
  { shared: false, conflict: false },
  { shared: true, conflict: false },
  { shared: false, conflict: true },
])('uploads offline changes after a late parent revises a merge ($shared, $conflict)', async ({ shared, conflict }) => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  const own = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', conflict ? first : second, 'Original');
    await skipWorkspaceQuestion(row.id, 'b', second, true);
  });
  const peer = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'First'));
  await receive(peer, 'b');
  if (shared) await receive(own, 'a');
  const middle = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'Intermediate'));
  const latest = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'First'));
  await select('b');
  const [localCopy] = await local('b');
  await claimSession(localCopy.id, 'b');
  await saveWorkspaceDraft(localCopy.id, 'b', second, 'Offline edit');
  await skipWorkspaceQuestion(localCopy.id, 'b', second, false);
  await releaseSession(localCopy.id, 'b');
  await receive(latest, 'b');
  await receive(middle, 'b');
  const posted = await seal('b');
  expect(posted.length).toBeGreaterThan(0);
  await connectSyncProfile('cold');
  await receive([...posted, ...initial, ...own, ...peer, ...latest, ...middle], 'cold');
  await receive([...own, ...posted], 'a');
  for (const profile of ['a', 'b', 'cold']) {
    const [row] = await local(profile);
    expect(row.workspace?.drafts).toEqual({ [first]: 'First', [second]: 'Offline edit' });
    expect(row.workspace?.skipped ?? []).toEqual([]);
    expect(await seal(profile)).toEqual([]);
  }
});

it('distinguishes a deliberate undo and unskip from stale values across three sealed branches', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Original');
    await saveWorkspaceDraft(row.id, 'a', second, 'Initial');
  });
  const shared = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Intermediate');
    await skipWorkspaceQuestion(row.id, 'a', first, true);
  });
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive([...initial, ...shared], profile);
  const a = await editAndSeal('a', async row => {
    await skipWorkspaceQuestion(row.id, 'a', first, false);
    await saveWorkspaceDraft(row.id, 'a', first, 'Original');
    await sessions.update(row.id, { draftSavedAt: '2000-01-01T00:00:00.000Z' });
  });
  const b = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', second, 'On B');
    await revealHint(row.id, 'b');
  });
  const c = await editAndSeal('c', async row => {
    await skipWorkspaceQuestion(row.id, 'c', second, true);
    await recordDictionaryUse(row.id, 'c', first);
  });
  await connectSyncProfile('cold');
  await receive([...c, ...b, ...a, ...shared, ...initial], 'cold');
  await receive(c, 'a'); await receive(b, 'a');
  await receive(a, 'b'); await receive(c, 'b');
  await receive([...b, ...a], 'c');
  const devices = ['a', 'b', 'c', 'cold'];
  const check = async () => {
    for (const profile of devices) {
      const [row] = await local(profile);
      expect(row.workspace?.drafts).toEqual({ [first]: 'Original', [second]: 'On B' });
      expect(row.workspace?.skipped).toEqual([second]);
      expect(row.assistance).toMatchObject({ hintLevel: 1, dictionaryUsed: true });
    }
  };
  await check();
  const merged = [];
  for (const profile of devices) merged.push(...await seal(profile));
  for (const profile of devices) {
    await receive(merged, profile);
    expect(await seal(profile)).toEqual([]);
  }
  await check();
});

it('orders concurrent same-question edits by the edit, not a later hint, and accepts a final submission and deletion', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  const a = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Alternative');
    await saveWorkspaceDraft(row.id, 'a', second, 'Second');
  });
  const b = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', first, 'Winning edit');
  });
  const hint = await editAndSeal('a', async row => { await revealHint(row.id, 'a'); });
  await receive([...a, ...hint], 'b');
  await receive(b, 'a');
  for (const profile of ['a', 'b']) {
    const [row] = await local(profile);
    expect(row.workspace?.drafts).toEqual({ [first]: 'Winning edit', [second]: 'Second' });
    expect(row.assistance.hintLevel).toBe(1);
  }
  const done = await editAndSeal('a', async row => { await submitWorkspace(row.id, 'a'); });
  await receive(done, 'b');
  expect((await local('b'))[0].status).toBe('completed');
  expect(await attempts.where('profileId').equals('b').count()).toBe(2);
  expect(await seal('b')).toEqual([]);
  await select('a');
  await deleteLearningSession('a', source.id);
  await receive([...await seal(), ...hint, ...b, ...a, ...initial], 'b');
  expect(await local('b')).toEqual([]);
  expect(await attempts.where('profileId').equals('b').count()).toBe(0);
  expect(await readSyncEvents('b', db, ['practice_part'])).toEqual([]);
  expect(await seal('b')).toEqual([]);
});

it.each(['no-edit', 'hint', 'undo'])('does not promote an inherited value while another branch arrives late (%s)', async action => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Original');
  });
  await connectSyncProfile('c');
  for (const device of ['b', 'c']) await receive(initial, device);
  const a = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'On A');
  });
  const b = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', first, '');
  });
  const c = await editAndSeal('c', async row => {
    await saveWorkspaceDraft(row.id, 'c', second, 'On C');
  });
  await receive(c, 'a');
  expect((await local('a'))[0].workspace?.drafts).toEqual({ [first]: 'On A', [second]: 'On C' });
  const next = action === 'no-edit' ? await seal('a') : await editAndSeal('a', async row => {
    if (action === 'hint') await revealHint(row.id, 'a');
    else await saveWorkspaceDraft(row.id, 'a', first, 'Original');
  });
  if (action === 'no-edit') expect(next).toEqual([]);
  await receive(b, 'a');
  await receive([...next, ...c, ...a], 'b');
  await receive([...b, ...a, ...next], 'c');
  await connectSyncProfile('cold');
  await receive([...next, ...c, ...b, ...a, ...initial], 'cold');
  for (const device of ['a', 'b', 'c', 'cold']) {
    const [row] = await local(device);
    expect(row.workspace?.drafts).toEqual({ [first]: action === 'undo' ? 'Original' : '', [second]: 'On C' });
    if (action === 'hint') expect(row.assistance.hintLevel).toBe(1);
    expect(await seal(device)).toEqual([]);
  }
});

it('tracks additional contributing revisions even if their merged text is identical', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await connectSyncProfile('c');
  for (const device of ['b', 'c']) await receive(initial, device);
  await syncClocks.update('b', { counter: 100 });
  const a = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'Same'); });
  const b = await editAndSeal('b', async row => { await saveWorkspaceDraft(row.id, 'b', second, 'On B'); });
  const c = await editAndSeal('c', async row => { await saveWorkspaceDraft(row.id, 'c', first, 'Same'); });
  await receive(b, 'a');
  await receive(c, 'a');
  const next = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'After'); });
  await receive([...a, ...c, ...next], 'b');
  expect((await local('b'))[0].workspace?.drafts).toEqual({ [first]: 'After', [second]: 'On B' });
});

it('keeps unsent edits to a merged draft when another device submits', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await receive(await seal());
  const a = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'On A'); });
  const b = await editAndSeal('b', async row => { await saveWorkspaceDraft(row.id, 'b', second, 'On B'); });
  await receive(a, 'b');
  await receive(b, 'a');
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Still offline');
  await releaseSession(source.id, 'a');
  const done = await editAndSeal('b', async row => { await submitWorkspace(row.id, 'b'); });
  await receive(done, 'a');
  expect((await local('a'))[0]).toMatchObject({ status: 'active', workspace: { drafts: { [first]: 'Still offline', [second]: 'On B' } } });
  expect(await seal('a')).toEqual([]);
});

it('preserves authorship when both contributors advance after a merged edit', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  await connectSyncProfile('c');
  for (const device of ['b', 'c']) await receive(initial, device);
  const a = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'Earlier'); });
  const b = await editAndSeal('b', async row => { await saveWorkspaceDraft(row.id, 'b', second, 'On B'); });
  const c = await editAndSeal('c', async row => { await saveWorkspaceDraft(row.id, 'c', first, 'On C'); });
  await receive(c, 'b');
  const hint = await editAndSeal('b', async row => { await revealHint(row.id, 'b'); });
  await receive([...b, ...hint], 'c');
  const lookup = await editAndSeal('c', async row => { await recordDictionaryUse(row.id, 'c', first); });
  await receive(a, 'c');
  await receive([...lookup, ...a], 'b');
  await receive([...lookup, ...hint, ...c, ...b], 'a');
  for (const device of ['a', 'b', 'c']) {
    const [row] = await local(device);
    expect(row.workspace?.drafts).toEqual({ [first]: 'On C', [second]: 'On B' });
    expect(row.assistance).toMatchObject({ hintLevel: 1, dictionaryUsed: true });
    expect(await seal(device)).toEqual([]);
  }
});

it.each(['current', 'legacy'])('keeps a cleared answer and unskip against a late non-edit (%s)', async writer => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Old answer');
    await skipWorkspaceQuestion(row.id, 'a', first, true);
  });
  await receive(initial);
  await syncClocks.update('b', { counter: 100 });
  const next = await editAndSeal('a', async row => { await saveWorkspaceDraft(row.id, 'a', first, 'Replacement'); });
  const clear = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, '');
    await skipWorkspaceQuestion(row.id, 'a', first, false);
  });
  const other = await editAndSeal('b', async row => { await saveWorkspaceDraft(row.id, 'b', second, 'On B'); });
  if (writer === 'legacy') await asLegacy(other);
  await connectSyncProfile('cold');
  await receive([...initial, ...clear, ...other], 'cold');
  await receive(next, 'cold');
  await receive(other, 'a');
  for (const device of ['a', 'cold']) {
    const [row] = await local(device);
    expect(row.workspace?.drafts).toEqual({ [first]: '', [second]: 'On B' });
    expect(row.workspace?.skipped).toBeUndefined();
    expect(await seal(device)).toEqual([]);
  }
});

it.each(['legacy:import', 'x'.repeat(80)])('erases late exercise fragments without losing a shared prefix (%s)', async id => {
  const sibling = id.includes(':') ? 'legacy' : 'sha256';
  const lesson = structuredClone(reading);
  lesson.materials.flatMap(material => material.questions).forEach((question, index) => { question.id = String(index).padEnd(80, 'q'); });
  const target = await createSession(lesson, 'a'), keep = await createSession(reading, 'a');
  await sessions.update(target.id, { syncSessionId: id });
  await sessions.update(keep.id, { syncSessionId: sibling });
  await claimSession(target.id, 'writer');
  await saveWorkspaceDraft(target.id, 'writer', questions(target.lesson)[0].question.id, 1);
  await releaseSession(target.id, 'writer');
  const initial = (await seal()).flatMap(row => row.batch.events).filter(event => event.type === 'practice_part');
  expect(initial).toHaveLength(4);
  await deleteLearningSession('a', target.id);
  const removed = await seal();
  const check = async (profile: string) => {
    const parts = await readSyncEvents(profile, db, ['practice_part']);
    expect(parts).toHaveLength(2);
    expect(parts.every(row => row.type === 'practice_part' && row.payload.sessionId === sibling)).toBe(true);
    expect((await local(profile)).map(session => session.syncSessionId)).toEqual([sibling]);
  };
  await applyPracticeUpdates('a');
  await check('a');
  const restored = await importBackup(await inspectBackup(await exportBackup('a')));
  const pages = await Promise.all(['lesson', 'progress'].map(kind => validateSyncBatch({
    product: 'Lingfern', formatVersion: 9, profileId: scope.profileId, deviceId: initial[0].deviceId,
    batchId: 'lf9-' + crypto.randomUUID(), events: initial.filter(event => event.payload.kind === kind),
  })));
  for (const profile of ['b', restored]) {
    await receive(removed, profile);
    for (const { batch, hash } of profile === 'b' ? pages : [...pages].reverse()) {
      await receiveSyncBatch(profile, batch, hash);
      await purgeDeletedRecords(profile);
      await applyPracticeUpdates(profile);
    }
    await check(profile);
  }
});

it.each(['legacy:import', 's'.repeat(80)])('erases deleted progress before the lesson arrives using an exact completion (%s)', async id => {
  const lesson = structuredClone(response), question = 'q'.repeat(80);
  lesson.materials[0].questions[0].id = question;
  const source = await createSession(lesson, 'a');
  await sessions.update(source.id, { syncSessionId: id });
  await claimSession(source.id, 'writer');
  await submit(source.id, 'writer', 'Original');
  await advance(source.id, 'writer');
  await submit(source.id, 'writer', 'Other');
  await releaseSession(source.id, 'writer');
  const batches = await seal();
  const events = batches.flatMap(row => row.batch.events);
  const fragments = events.filter(row => row.type === 'practice_part' && row.payload.kind === 'progress');
  const page = await validateSyncBatch({ product: 'Lingfern', formatVersion: 9, profileId: scope.profileId,
    deviceId: 'a', batchId: 'lf9-' + crypto.randomUUID(), events: fragments });
  await deleteLearningRecord('a', id + ':' + question);
  await receive(await seal());
  await receiveSyncBatch('b', page.batch, page.hash);
  await purgeDeletedRecords('b');
  expect(await readSyncEvents('b', db, ['practice_part'])).toHaveLength(1);
  await receive(batches.filter(row => row.batch.formatVersion === 1));
  expect(await readSyncEvents('b', db, ['practice_part'])).toEqual([]);
  expect(await local('b')).toEqual([]);
});

it('checks imported answer aliases before erasing an otherwise unambiguous ID', async () => {
  const first = response.materials[0].questions[0].id;
  const target = 'source:' + first;
  for (const key of ['source', 'other']) {
    const lesson = structuredClone(response);
    if (key === 'other') lesson.materials[0].questions[0].id = 'other-question';
    const { id } = await createSession(lesson, 'a');
    await sessions.update(id, { syncSessionId: key });
    await claimSession(id, 'writer');
    const answer = await submit(id, 'writer', 'Answer on ' + key);
    await advance(id, 'writer');
    await submit(id, 'writer', 'Another answer');
    await releaseSession(id, 'writer');
    if (key === 'other') await attempts.update(answer.id, { syncRecordId: target });
  }
  const restored = await importBackup(await inspectBackup(await exportBackup('a')), 1, 'a');
  const rows = await attempts.where('profileId').equals(restored).toArray();
  expect(rows.filter(row => row.syncRecordId === target)).toHaveLength(2);
  await expect(deleteLearningRecord(restored, target)).rejects.toThrow('CONFLICT');
  for (const session of await local(restored)) await expect(deleteLearningSession(restored, session.id)).rejects.toThrow('CONFLICT');
  expect(await attempts.where('profileId').equals(restored).toArray()).toEqual(rows);
  expect(await readSyncEvents(restored, db, ['deletion'])).toEqual([]);
});

it.each(['inherited', 'undo', 'skipped', 'unskip', 'legacy', 'damaged', 'missing', 'invalid', 'malformed'])('checks the original save behind unrelated events in a ZIP (%s)', async mode => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const original = [...await seal(), ...await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', second, 'Original'))];
  await receive(original);
  await connectSyncProfile('peer');
  await receive(original, 'peer');
  const skip = mode === 'skipped' || mode === 'unskip';
  const peer = await editAndSeal('peer', row => skip ? skipWorkspaceQuestion(row.id, 'peer', second, true)
    : saveWorkspaceDraft(row.id, 'peer', second, 'New'));
  await select('b');
  for (const memoryId of ['one', 'two']) await appendSyncEvent('b', { type: 'saved_item', payload: { memoryId, saved: true } });
  if (mode === 'undo' || mode === 'unskip') await receive(peer);
  const [copy] = await local('b');
  await claimSession(copy.id, 'b');
  if (mode === 'undo') await saveWorkspaceDraft(copy.id, 'b', second, 'Original');
  if (mode === 'unskip') await skipWorkspaceQuestion(copy.id, 'b', second, false);
  await saveWorkspaceDraft(copy.id, 'b', first, 'Before export');
  await releaseSession(copy.id, 'b');
  const uncertain = !['inherited', 'undo', 'skipped', 'unskip'].includes(mode);
  if (uncertain) await sessions.update(copy.id, { draftSavedAt: '2026-02-01T00:00:00.000Z' });
  const temp = await importBackup(await inspectBackup(await exportBackup('b')));
  const bytes = await exportBackup(temp);
  if (mode === 'damaged') {
    const start = Buffer.from(bytes).indexOf('Lingfern practice ');
    expect(start).toBeGreaterThan(0);
    bytes[start + 'Lingfern practice '.length] ^= 1;
  }
  const archive = await inspectBackup(mode === 'legacy' ? zipSync(unzipSync(bytes)) : bytes);
  expect(archive.practiceBases?.size ?? 0).toBe(mode === 'legacy' || mode === 'damaged' ? 0 : 1);
  const profile = await importBackup(archive, 1);
  await allowSyncUpload(profile, scope, summary);
  const [restored] = await local(profile);
  const marker = restoredEditKey(profile, source.id);
  if (mode === 'invalid' || mode === 'malformed') {
    await settings.put({ key: marker, value: mode === 'invalid' ? '{}' : '{' });
    expect(await restoredDraftHeld(profile)).toBe(false);
    expect((await inspectBackup(await exportBackup(profile))).records.sessions).toHaveLength(1);
  }
  await claimSession(restored.id, 'writer');
  await saveWorkspaceDraft(restored.id, 'writer', first, 'After import');
  await releaseSession(restored.id, 'writer');
  if (mode === 'missing') await settings.delete(marker);
  const rows = [...original, ...peer];
  await receive(rows, profile);
  if (uncertain) {
    expect((await seal(profile)).flatMap(row => row.batch.events).some(event => event.type === 'practice_part')).toBe(false);
    expect(await restoredDraftHeld(profile, source.id)).toBe(true);
    expect((await local(profile))[0].workspace?.drafts[second]).toBe('Original');
    expect((await local('peer'))[0].workspace?.drafts[second]).toBe('New');
    await claimSession(restored.id, 'writer');
    if (mode === 'missing') {
      await saveWorkspaceDraft(restored.id, 'writer', first, 'Rechecked');
      await saveWorkspaceDraft(restored.id, 'writer', first, 'After import');
    }
    await saveWorkspaceDraft(restored.id, 'writer', second, 'Resolved');
    await releaseSession(restored.id, 'writer');
  }
  const edits = await seal(profile);
  expect(await restoredDraftHeld(profile)).toBe(false);
  await connectSyncProfile('cold');
  await receive([...rows, ...edits], 'cold');
  await receive(edits, 'peer');
  for (const target of [profile, 'cold', 'peer']) {
    const [current] = await local(target);
    expect(current.workspace?.drafts).toEqual({ [first]: 'After import', [second]: uncertain ? 'Resolved' : mode === 'inherited' ? 'New' : 'Original' });
    expect(current.workspace?.skipped ?? []).toEqual(mode === 'skipped' ? [second] : []);
  }
});

it.each(['edit', 'revert', 'locked', 'preparation', 'guest', 'concurrent', 'late', 'legacy'])('restores only edited fields over a verified ZIP ancestor (%s)', async mode => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const blank = await seal();
  const saved = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Original');
    await saveWorkspaceDraft(row.id, 'a', second, 'Old');
    await skipWorkspaceQuestion(row.id, 'a', second, true);
  });
  const archive = await inspectBackup(await exportBackup('a'));
  await receive([...blank, ...saved]);
  const peer = await editAndSeal('b', async row => {
    await saveWorkspaceDraft(row.id, 'b', first, 'Other');
    await saveWorkspaceDraft(row.id, 'b', second, 'Updated');
    await skipWorkspaceQuestion(row.id, 'b', first, true);
    if (mode === 'revert') await skipWorkspaceQuestion(row.id, 'b', second, false);
  });
  if (mode === 'legacy') await asLegacy([...blank, ...saved, ...peer]);
  const guest = mode === 'guest' || mode === 'concurrent';
  let profile = await importBackup(archive, guest ? undefined : 1);
  const [{ id }] = await local(profile);
  await claimSession(id, 'writer');
  await saveWorkspaceDraft(id, 'writer', first, 'Local');
  await skipWorkspaceQuestion(id, 'writer', second, false);
  if (mode === 'revert') {
    await saveWorkspaceDraft(id, 'writer', first, 'Original');
    await skipWorkspaceQuestion(id, 'writer', second, true);
  }
  if (mode !== 'locked') await releaseSession(id, 'writer');
  if (mode === 'concurrent') {
    const capture = backup.exportBackup;
    const exporting = vi.spyOn(backup, 'exportBackup').mockImplementation(async (...args) => {
      const bytes = await capture(...args);
      await claimSession(id, 'other-tab');
      await saveWorkspaceDraft(id, 'other-tab', second, 'After export');
      await releaseSession(id, 'other-tab');
      return bytes;
    });
    try { profile = await copyProfileForAccount(profile, 1); }
    finally { exporting.mockRestore(); }
    expect((await sessions.get(id))?.workspace?.drafts[second]).toBe('After export');
  } else if (guest) profile = await copyProfileForAccount(profile, 1);
  await allowSyncUpload(profile, scope, summary);
  db.close();
  await db.open();
  const rows = [...peer, ...saved, ...blank];
  if (mode === 'preparation') {
    for (const row of rows) await receiveSyncBatch(profile, row.batch, row.hash);
    await preparePracticeUploads(profile, (await readSyncConsent(profile))!.id);
    await applyPracticeUpdates(profile);
  } else if (mode === 'late') {
    await receive([...blank, ...peer], profile);
    expect(await seal(profile)).toEqual([]);
    await receive(saved, profile);
  } else await receive(rows, profile);
  if (mode === 'locked') {
    expect(await seal(profile)).toEqual([]);
    await releaseSession(id, 'writer');
    await applyPracticeUpdates(profile);
  }
  const fresh = await seal(profile);
  expect(fresh.length).toBeGreaterThan(0);
  expect(await seal(profile)).toEqual([]);
  expect(await settings.get(restoredEditKey(profile, source.id))).toBeUndefined();
  await connectSyncProfile('cold');
  await receive([...rows, ...fresh], 'cold');
  if (mode !== 'legacy') await receive(fresh, 'b');
  await receive([], profile);
  for (const target of [profile, 'cold', ...(mode === 'legacy' ? [] : ['b'])]) {
    const [copy] = await local(target);
    expect(copy.workspace?.drafts).toEqual({ [first]: mode === 'revert' ? 'Original' : 'Local', [second]: 'Updated' });
    expect(new Set(copy.workspace?.skipped)).toEqual(new Set(mode === 'revert' ? [first, second] : [first]));
  }
});

it.each(['delete', 'upload', 'submit'])('keeps restored edits local until the first upload without a cloud copy (%s)', async mode => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Inherited');
  await releaseSession(source.id, 'a');
  const profile = await importBackup(await inspectBackup(await exportBackup('a')), 1);
  const [{ id }] = await local(profile);
  const marker = restoredEditKey(profile, source.id);
  await claimSession(id, 'local');
  await saveWorkspaceDraft(id, 'local', first, 'Inherited');
  expect(JSON.parse((await settings.get(marker))!.value)).toMatchObject({ drafts: [], skipped: [] });
  await saveWorkspaceDraft(id, 'local', second, 'Offline');
  expect(JSON.parse((await settings.get(marker))!.value)).toMatchObject({ drafts: [second], skipped: [] });
  if (mode === 'submit') await submitWorkspace(id, 'local');
  await releaseSession(id, 'local');
  if (mode === 'delete') await deleteLearningSession(profile, id);
  if (mode === 'upload') {
    await allowSyncUpload(profile, scope, summary);
    await receive(await seal(profile));
    expect((await local('b'))[0].workspace?.drafts).toEqual({ [first]: 'Inherited', [second]: 'Offline' });
  }
  expect(await settings.get(marker)).toBeUndefined();
});

it.each(['revert', 'unskip', 'unsent', 'counter', 'parallel', 'late', 'extended'])(
  'keeps edits already in the ZIP without treating older matching values as a shared base (%s)', async mode => {
    if (mode === 'extended') await syncClocks.update('a', { counter: '9007199254740997' });
    const source = await createSession(response, 'a');
    const [first, second] = questions(source.lesson).map(item => item.question.id);
    const initial = await seal();
    const before = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', second, 'Before'));
    const originalTime = (await sessions.get(source.id))!.draftSavedAt;
    const saved = await editAndSeal('a', async row => {
      await saveWorkspaceDraft(row.id, 'a', second, 'Old');
      if (mode === 'unskip') await skipWorkspaceQuestion(row.id, 'a', second, true);
    });
    await receive(mode === 'parallel' ? [...initial, ...before] : [...initial, ...before, ...saved]);
    await select('a');
    await claimSession(source.id, 'a');
    if (mode === 'revert') {
      await saveWorkspaceDraft(source.id, 'a', second, 'Before');
      // Two real saves can share a millisecond.
      await sessions.update(source.id, { draftSavedAt: originalTime });
    } else if (mode === 'unskip') await skipWorkspaceQuestion(source.id, 'a', second, false);
    else await skipWorkspaceQuestion(source.id, 'a', first, true);
    await releaseSession(source.id, 'a');
    if (mode === 'counter') await appendSyncEvent('a', { type: 'saved_item', payload: { memoryId: 'unrelated', saved: true } });
    const backup = await inspectBackup(await exportBackup('a'));
    const newer = await editAndSeal('b', row => saveWorkspaceDraft(row.id, 'b', second, 'New'));
    const profile = await importBackup(backup, 1);
    await allowSyncUpload(profile, scope, summary);
    const [{ id }] = await local(profile);
    await claimSession(id, 'local');
    await saveWorkspaceDraft(id, 'local', first, 'Edited after restore');
    await releaseSession(id, 'local');
    if (mode === 'late') await receive([...initial, ...before], profile);
    const rows = [...initial, ...before, ...saved, ...newer];
    await receive(rows, profile);
    const updates = await seal(profile);
    await connectSyncProfile('cold');
    await receive([...rows, ...updates], 'cold');
    await receive([...saved, ...updates], 'b');
    await receive([], profile);
    for (const target of [profile, 'cold', 'b']) {
      const [copy] = await local(target);
      expect(copy.workspace?.drafts).toEqual({ [first]: 'Edited after restore', [second]: mode === 'revert' ? 'Before' : 'New' });
      expect(copy.workspace?.skipped ?? []).toEqual(['revert', 'unskip'].includes(mode) ? [] : [first]);
    }
  });

it.each(['direct', 'repeat', 'split', 'reverse', 'edit', 'damaged', 'blank', 'extended'])(
  'never reuploads a ZIP save that its writer published after export (%s)', async mode => {
    if (mode === 'extended') await syncClocks.update('a', { counter: '9007199254740997' });
    const source = await createSession(response, 'a');
    const [first, second] = questions(source.lesson).map(item => item.question.id);
    await claimSession(source.id, 'a');
    await saveWorkspaceDraft(source.id, 'a', first, 'Original');
    await skipWorkspaceQuestion(source.id, 'a', second, true);
    await releaseSession(source.id, 'a');
    const initial = mode === 'blank' ? [] : await seal();
    await claimSession(source.id, 'a');
    await saveWorkspaceDraft(source.id, 'a', first, 'Intermediate');
    await skipWorkspaceQuestion(source.id, 'a', second, false);
    await releaseSession(source.id, 'a');
    const archive = await inspectBackup(await exportBackup('a'));
    const published = await seal();
    const latest = await editAndSeal('a', async row => {
      await saveWorkspaceDraft(row.id, 'a', first, 'Latest');
      await skipWorkspaceQuestion(row.id, 'a', second, true);
    });
    let guest = await importBackup(archive);
    if (mode === 'edit') {
      const [row] = await local(guest);
      await claimSession(row.id, 'writer');
      await saveWorkspaceDraft(row.id, 'writer', second, 'New answer');
      await releaseSession(row.id, 'writer');
    }
    if (['repeat', 'edit', 'damaged'].includes(mode)) {
      const bytes = await exportBackup(guest);
      if (mode === 'damaged') {
        const start = Buffer.from(bytes).indexOf('Lingfern edits ');
        expect(start).toBeGreaterThan(0);
        bytes[start + 'Lingfern edits '.length] ^= 1;
      }
      const again = await inspectBackup(bytes);
      expect(again.practiceBases?.size).toBe(1);
      guest = await importBackup(again);
    }
    const profile = await copyProfileForAccount(guest, 1);
    await allowSyncUpload(profile, scope, summary);
    if (mode === 'split') await receive(initial, profile);
    if (mode === 'reverse') await receive([...initial, ...latest], profile);
    await receive([...initial, ...published, ...latest], profile);
    const outgoing = await seal(profile);
    if (mode !== 'edit') expect(outgoing).toEqual([]);
    await receive(outgoing, 'a');
    for (const target of ['a', profile]) {
      const [copy] = await local(target);
      expect(copy.workspace?.drafts).toEqual({ [first]: 'Latest', ...(mode === 'edit' && { [second]: 'New answer' }) });
      expect(copy.workspace?.skipped).toEqual([second]);
    }
  });

it.each(['pending', 'repacked', 'unqueued', 'resolved', 'same time'])('protects a restored undo before the ZIP writer uploads its save (%s)', async mode => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'Original'));
  await receive(initial);
  const [writer] = await local('b');
  await claimSession(writer.id, 'b');
  await saveWorkspaceDraft(writer.id, 'b', first, 'Intermediate');
  if (mode !== 'resolved') await skipWorkspaceQuestion(writer.id, 'b', first, true);
  await releaseSession(writer.id, 'b');
  const early = mode === 'unqueued' || mode === 'same time' ? await exportBackup('b') : undefined;
  await preparePracticeUploads('b', (await readSyncConsent('b'))!.id);
  const pending = (await pendingSyncBatch('b'))!;
  expect(pending.state).toBe('pending');
  const bytes = early ?? await exportBackup('b');
  const profile = await importBackup(await inspectBackup(mode === 'repacked' ? zipSync(unzipSync(bytes)) : bytes), 1);
  await allowSyncUpload(profile, scope, summary);
  const [{ id }] = await local(profile);
  await claimSession(id, 'local');
  await saveWorkspaceDraft(id, 'local', first, 'Original');
  if (mode !== 'resolved') await skipWorkspaceQuestion(id, 'local', first, false);
  if (mode !== 'same time') await saveWorkspaceDraft(id, 'local', second, 'After restore');
  await releaseSession(id, 'local');
  if (mode === 'same time') await sessions.update(id, { draftSavedAt: (await sessions.get(source.id))!.draftSavedAt });
  if (mode === 'repacked' || mode === 'unqueued') {
    await connectSyncProfile('peer');
    await receive(initial, 'peer');
    initial.push(...await editAndSeal('peer', async row => {
      if (mode === 'unqueued') await saveWorkspaceDraft(row.id, 'peer', second, 'Peer answer');
      else await selectWorkspaceQuestion(row.id, 'peer', second);
    }));
  }
  await receive(initial, profile);
  expect(await seal(profile)).toEqual([]);
  expect(await restoredDraftHeld(profile, source.id)).toBe(true);
  await claimSession(id, 'local');
  await saveWorkspaceDraft(id, 'local', second, 'Final');
  if (mode === 'unqueued') {
    await skipWorkspaceQuestion(id, 'local', second, true);
    await skipWorkspaceQuestion(id, 'local', second, false);
  }
  if (mode === 'resolved') await saveWorkspaceDraft(id, 'local', first, 'Rechecked');
  await releaseSession(id, 'local');
  if (mode !== 'resolved') {
    expect(await seal(profile)).toEqual([]);
    await receive([pending], profile);
  }
  const updates = await seal(profile);
  expect(updates).toHaveLength(1);
  expect(await restoredDraftHeld(profile, source.id)).toBe(false);
  await connectSyncProfile('cold');
  await receive([...updates, ...(mode === 'resolved' ? [] : [pending]), ...initial], 'cold');
  for (const target of [profile, 'cold']) {
    const [copy] = await local(target);
    expect(copy.workspace?.drafts).toEqual({ [first]: mode === 'resolved' ? 'Rechecked' : 'Original', [second]: 'Final' });
    expect(copy.workspace?.skipped ?? []).toEqual([]);
    expect(await seal(target)).toEqual([]);
  }
});

it.each(['answer', 'last slot', 'first upload'])('keeps a restored undo through repeated ZIP transfers when saves share a timestamp (%s)', async mode => {
  const lesson = structuredClone(response);
  const multipart = mode === 'last slot';
  if (multipart) Object.assign(lesson.materials[0].questions[0], { parts: Array.from({ length: 12 }, (_, i) => 'Part ' + i) });
  const source = await createSession(lesson, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const answer = (value: string) => multipart ? [...Array<string>(11).fill(''), value] : value;
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, answer('Original'));
  await releaseSession(source.id, 'a');
  const initial = mode === 'first upload' ? [] : await seal();
  const stamp = (await sessions.get(source.id))!.draftSavedAt;
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, answer('Intermediate'));
  await releaseSession(source.id, 'a');
  await sessions.update(source.id, { draftSavedAt: stamp });
  let copy = await importBackup(await inspectBackup(await exportBackup('a')));
  const [row] = await local(copy);
  await claimSession(row.id, 'writer');
  await saveWorkspaceDraft(row.id, 'writer', first, answer('Original'));
  await releaseSession(row.id, 'writer');
  for (const account of [undefined, 1]) {
    const bytes = await exportBackup(copy);
    const archive = await inspectBackup(bytes);
    const id = (await local(copy))[0].id;
    const edits = archive.practiceEdits!.get(id)!;
    expect(edits.original).toMatch(/^[a-f0-9]{64}$/);
    if (multipart) expect(edits.slots).toEqual({ [first]: 2048 });
    const prefix = 'Lingfern originals ';
    const start = Buffer.from(bytes).indexOf(prefix);
    expect(start).toBeGreaterThan(0);
    bytes[start + prefix.length] ^= 1;
    const damaged = await inspectBackup(bytes);
    expect(damaged.practiceEdits!.get(id)).toEqual({ ...edits, original: undefined });
    copy = await importBackup(archive, account, copy);
  }
  await allowSyncUpload(copy, scope, summary);
  if (initial.length) {
    await receive(initial, copy);
    expect(await seal(copy)).toEqual([]);
    expect(await restoredDraftHeld(copy, source.id)).toBe(true);
  }
  const published = await seal();
  const latest = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', second, 'Independent'));
  await receive([...published, ...latest], copy);
  await receive(await seal(copy), 'a');
  for (const profile of [copy, 'a']) {
    expect((await local(profile))[0].workspace?.drafts).toEqual({ [first]: answer('Original'), [second]: 'Independent' });
  }
});

it('ignores orphaned answer digests and masks without blocking the practice backup', async () => {
  const source = await createSession(reading, 'a');
  const first = questions(source.lesson)[0].question.id;
  const copy = await importBackup(await inspectBackup(await exportBackup('a')));
  await settings.put({ key: restoredEditKey(copy, source.id), value: JSON.stringify({
    drafts: ['unknown'], skipped: [first], slots: { [first]: 1 }, original: 'a'.repeat(64),
  }) });
  const bytes = await exportBackup(copy);
  expect(Buffer.from(bytes).includes('Lingfern originals ')).toBe(false);
  expect(Buffer.from(bytes).includes('Lingfern slots ')).toBe(false);
  const restored = await inspectBackup(bytes);
  expect(restored.records.sessions).toHaveLength(1);
  expect(restored.practiceEdits?.get(restored.records.sessions[0].id)).toMatchObject({ drafts: [], skipped: [] });
});

it('holds a repacked reversal when an earlier device sends matching text without the matching save', async () => {
  const source = await createSession(response, 'a');
  const first = questions(source.lesson)[0].question.id;
  const initial = await editAndSeal('a', row => saveWorkspaceDraft(row.id, 'a', first, 'Original'));
  const stamp = (await sessions.get(source.id))!.draftSavedAt!;
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Intermediate');
  await releaseSession(source.id, 'a');
  const guest = await importBackup(await inspectBackup(await exportBackup('a')));
  const [row] = await local(guest);
  await claimSession(row.id, 'writer');
  await saveWorkspaceDraft(row.id, 'writer', first, 'Original');
  await releaseSession(row.id, 'writer');
  await sessions.update(row.id, { draftSavedAt: new Date(Date.parse(stamp) + 1000).toISOString() });
  const repacked = zipSync(unzipSync(await exportBackup(guest)));
  const copy = await importBackup(await inspectBackup(repacked), 1);
  await allowSyncUpload(copy, scope, summary);
  await receive(initial, copy);
  expect(await seal(copy)).toEqual([]);
  expect(await restoredDraftHeld(copy, source.id)).toBe(true);
  await receive(await seal('a'), copy);
  expect(await seal(copy)).toEqual([]);
  expect((await local(copy))[0].workspace?.drafts[first]).toBe('Original');
  expect((await local('a'))[0].workspace?.drafts[first]).toBe('Intermediate');
  const reviewed = await editAndSeal(copy, row => saveWorkspaceDraft(row.id, copy, first, 'Reviewed'));
  await receive(reviewed, 'a');
  expect((await local('a'))[0].workspace?.drafts[first]).toBe('Reviewed');
});

it('carries explicit reversals through a second ZIP without freezing untouched fields', async () => {
  const source = await createSession(response, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const initial = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'Original');
    await skipWorkspaceQuestion(row.id, 'a', second, true);
  });
  await claimSession(source.id, 'a');
  await saveWorkspaceDraft(source.id, 'a', first, 'Intermediate');
  await skipWorkspaceQuestion(source.id, 'a', second, false);
  await releaseSession(source.id, 'a');
  const archive = await inspectBackup(await exportBackup('a'));
  const published = await seal();
  const latest = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', second, 'Independent');
    await skipWorkspaceQuestion(row.id, 'a', first, true);
  });
  const guest = await importBackup(archive);
  const [row] = await local(guest);
  await claimSession(row.id, 'writer');
  await saveWorkspaceDraft(row.id, 'writer', first, 'Original');
  await skipWorkspaceQuestion(row.id, 'writer', second, true);
  await releaseSession(row.id, 'writer');
  const next = await importBackup(await inspectBackup(await exportBackup(guest)));
  const profile = await copyProfileForAccount(next, 1);
  await allowSyncUpload(profile, scope, summary);
  await receive([...initial, ...published, ...latest], profile);
  await receive(await seal(profile), 'a');
  for (const target of ['a', profile]) {
    const [copy] = await local(target);
    expect(copy.workspace?.drafts).toEqual({ [first]: 'Original', [second]: 'Independent' });
    expect(new Set(copy.workspace?.skipped)).toEqual(new Set([first, second]));
  }
});

async function offlineSkippedConflict(logicalId?: string) {
  const lesson = structuredClone(response);
  if (logicalId) lesson.materials[0].questions[0].id = 'q'.repeat(80);
  const source = await createSession(lesson, 'a');
  if (logicalId) await sessions.update(source.id, { syncSessionId: logicalId });
  const items = questions(source.lesson).map(item => item.question.id);
  const draft = await seal();
  await receive(draft);
  const answered = await editAndSeal('a', async row => {
    for (const id of items) await saveWorkspaceDraft(row.id, 'a', id, 'Answer ' + id);
    await submitWorkspace(row.id, 'a');
  });
  await prepareAnswerUploads('a', (await readSyncConsent('a'))!.id);
  answered.push(...await seal('a'));
  const skipped = await editAndSeal('b', async row => {
    for (const id of items) await skipWorkspaceQuestion(row.id, 'b', id, true);
    await submitWorkspace(row.id, 'b');
  });
  await receive(skipped, 'a');
  await receive(answered, 'b');
  const keys = await Promise.all(items.map(id => syncReference((logicalId ?? source.id) + ':' + id)));
  return { draft, answered, skipped, keys };
}

async function expectSkippedRecords(profile: string, keys: string[], saved: number) {
  await select(profile);
  const skipped = await applyPracticeUpdates(profile);
  const history = await local(profile);
  const rows = await attempts.where('profileId').equals(profile).toArray();
  const merged = await mergeLearningRecords([], history, rows, await readSyncEvents(profile), skipped);
  expect(merged.conflicting).toEqual(new Set(keys));
  expect(merged.records).toHaveLength(0);
  expect(merged.historyRecords).toHaveLength(saved);
  expect(merged.summaries).toHaveLength(0);
  expect(merged.unavailable).toHaveLength(0);
  expect(merged.answers.size).toBe(0);
  expect(fernActivity(merged.activity).reading).toBe(0);
}

it.each(['answered', 'skipped', 'together', 'split'])('keeps disputed skipped answers out of statistics across two ZIP restores (%s)', async mode => {
  const { draft, answered, skipped, keys } = await offlineSkippedConflict();
  const profile = mode === 'answered' ? 'a' : mode === 'skipped' ? 'b' : mode;
  if (mode === 'together' || mode === 'split') {
    await connectSyncProfile(profile);
    if (mode === 'split') await receive([...draft, ...answered], profile);
    await receive([...skipped, ...answered, ...draft], profile);
  }
  const count = mode === 'answered' || mode === 'split' ? keys.length : 0;
  await expectSkippedRecords(profile, keys, count);
  const first = await inspectBackup(await exportBackup(profile));
  expect(first.records.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
  expect(first.summary.attempts).toBe(count);
  const restored = await importBackup(first);
  await expectSkippedRecords(restored, keys, count);
  const second = await importBackup(await inspectBackup(await exportBackup(restored)), 1, restored);
  await expectSkippedRecords(second, keys, count);
  await allowSyncUpload(second, scope, summary);
  await receive([...draft, ...answered], second);
  await expectSkippedRecords(second, keys, count);
  await receive(skipped, second);
  await expectSkippedRecords(second, keys, count);
});

it('retains the other skipped conflict when a summary-only peer deletes one answer', async () => {
  const { draft, answered, skipped, keys } = await offlineSkippedConflict();
  await connectSyncProfile('partial');
  await receive(answered.filter(row => row.batch.formatVersion !== 9), 'partial');
  await deleteLearningRecord('partial', keys[0]);
  const removal = await seal('partial');
  await receive(removal, 'a');
  await expectSkippedRecords('a', keys.slice(1), 1);
  await receive([...skipped, ...draft, ...answered], 'a');
  const saved = await inspectBackup(await exportBackup('a'));
  expect(saved.records.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
  const restored = await importBackup(saved);
  await expectSkippedRecords(restored, keys.slice(1), 1);
  await deleteLearningRecord(restored, keys[1]);
  await expectSkippedRecords(await importBackup(await inspectBackup(await exportBackup(restored))), [], 0);
});

it.each([
  ['lesson', 'skips', 'answers'], ['answers', 'lesson', 'skips'], ['skips', 'answers', 'lesson'],
  ['skips', 'lesson', 'answers'], ['answers', 'skips', 'lesson'], ['lesson', 'answers', 'skips'],
] as const)('keeps the surviving conflict when deletion precedes %s, %s and %s on separate pages', async (...order) => {
  const { draft, answered, skipped, keys } = await offlineSkippedConflict();
  await connectSyncProfile('partial');
  await receive(answered.filter(row => row.batch.formatVersion !== 9), 'partial');
  await deleteLearningRecord('partial', keys[0]);
  const removal = await seal('partial');
  await connectSyncProfile('fresh');
  await receive(removal, 'fresh');
  const pages = { lesson: draft, answers: answered, skips: skipped };
  for (const page of order) {
    await receive(pages[page], 'fresh');
    expect((await readSyncEvents('fresh')).some(row => row.type === 'practice_part')).toBe(false);
    db.close();
    await db.open();
  }
  await expectSkippedRecords('fresh', keys.slice(1), 0);
  const archive = await inspectBackup(await exportBackup('fresh'));
  expect(archive.summary.attempts).toBe(0);
  await expectSkippedRecords(await importBackup(archive), keys.slice(1), 0);
});

it.each(['legacy:import', 's'.repeat(80)])('matches late answers after a bounded deletion of %s', async id => {
  const { draft, answered, skipped, keys } = await offlineSkippedConflict(id);
  await connectSyncProfile('partial');
  await receive(answered.filter(row => row.batch.formatVersion !== 9), 'partial');
  await deleteLearningRecord('partial', keys[0]);
  const removal = await seal('partial');
  await connectSyncProfile('fresh');
  await receive([...removal, ...draft], 'fresh');
  await receive(skipped, 'fresh');
  await receive(answered.filter(row => row.batch.formatVersion !== 9), 'fresh');
  await expectSkippedRecords('fresh', keys.slice(1), 0);
  expect(await settings.get('profile:fresh:practiceOmissions')).toBeUndefined();
});

it('ignores missing or inconsistent skip hints without losing the original answers', async () => {
  await offlineSkippedConflict();
  const zip = await exportBackup('a');
  expect((await inspectBackup(zip)).practiceSkips).toHaveLength(2);
  const files = unzipSync(zip);
  const old = await inspectBackup(zipSync(files));
  expect(old.practiceSkips).toBeUndefined();
  expect(old.summary.attempts).toBe(2);
  const events = old.records.syncEvents;
  const flags = events.map(row => row.type === 'completion' ? '1' : '0').join('');
  const digest = await sha256Hex(files['syncEvents.json']);
  const prefix = 'Lingfern skips ';
  for (const invalid of [flags + '1', flags.replace('0', '1'), flags.replace('1', '2')]) {
    const comment = prefix + await sha256Hex(digest + invalid) + '\n' + invalid;
    const archive = await inspectBackup(zipSync({ ...files, 'syncEvents.json': [files['syncEvents.json'], { comment }] }));
    expect(archive.practiceSkips).toBeUndefined();
    expect(archive.summary.attempts).toBe(2);
  }
  const stale = prefix + '0'.repeat(64) + '\n' + flags;
  expect((await inspectBackup(zipSync({ ...files, 'syncEvents.json': [files['syncEvents.json'], { comment: stale }] }))).practiceSkips).toBeUndefined();
});

it('keeps independent draft metadata beside skipped conflicts during ZIP and account migration', async () => {
  await syncClocks.update('a', { counter: '9007199254740997' });
  const { keys } = await offlineSkippedConflict();
  await select('a');
  const active = await createSession(response, 'a');
  const [first, second] = questions(active.lesson).map(item => item.question.id);
  const edit = async (profile: string, question: string, text: string) => {
    await select(profile);
    const task = (await local(profile)).find(row => (row.syncSessionId ?? row.id) === active.id)!;
    await claimSession(task.id, 'writer');
    await saveWorkspaceDraft(task.id, 'writer', question, text);
    await releaseSession(task.id, 'writer');
  };
  await edit('a', first, 'One');
  await edit('a', second, 'Two');
  const base = await seal();
  await receive(base);
  await edit('b', second, 'Updated remotely');
  const updated = await seal('b');
  const guest = await importBackup(await inspectBackup(await exportBackup('a')));
  await edit(guest, first, 'Edited after restore');
  const again = await inspectBackup(await exportBackup(guest));
  expect(again.practiceBases?.size).toBe(1);
  expect(again.practiceEdits?.size).toBe(1);
  expect([...(again.practiceEdits?.values() ?? [])][0].drafts).toEqual([first]);
  const account = await copyProfileForAccount(await importBackup(again), 1);
  await allowSyncUpload(account, scope, summary);
  await receive([...updated, ...base], account);
  const draft = (await local(account)).find(row => row.syncSessionId === active.id)!;
  expect(draft.workspace?.drafts).toEqual({ [first]: 'Edited after restore', [second]: 'Updated remotely' });
  await expectSkippedRecords(account, keys, 2);
});

it.each(['delete', 'restart'])('counts distinct material contacts after a remote %s and reversed delivery', async operation => {
  const { restartPractice } = await import('../src/data/deletion');
  const { markExposure } = await import('../src/data/db');
  const { id, lesson } = await createSession(response, 'a');
  const items = questions(lesson);
  await claimSession(id, 'writer');
  for (const { question } of items) await selectWorkspaceQuestion(id, 'writer', question.id, true);
  await saveWorkspaceDraft(id, 'writer', items[0].question.id, 'Former draft');
  await releaseSession(id, 'writer');
  const initial = await seal();
  await receive(initial);
  const [peer] = await local('b');
  await markExposure(peer);
  if (operation === 'restart') await restartPractice('b', peer.id);
  else await deleteLearningSession('b', peer.id);
  const removal = await seal('b');
  await receive(removal, 'a');
  await connectSyncProfile('cold');
  await receive(removal, 'cold');
  await receive(initial, 'cold');
  const contacts = operation === 'restart' ? 0 : new Set(items.map(item => item.material.rootId)).size;
  for (const profile of ['a', 'b', 'cold']) {
    const archive = await inspectBackup(await exportBackup(profile));
    expect(archive.summary).toMatchObject({ sessions: 0, attempts: 0, exposures: contacts });
    expect(JSON.stringify(archive.records).includes('Former draft')).toBe(false);
    const restored = await importBackup(archive);
    await receive([...initial, ...removal], restored);
    const merged = await mergeLearningRecords([], [], [], await readSyncEvents(restored));
    expect(merged.exposedRoots.size).toBe(contacts);
  }
});

it('sends only the verified conflict reference when a ZIP starts a new repository', async () => {
  const { keys } = await offlineSkippedConflict();
  const source = await inspectBackup(await exportBackup('a'));
  const account = await importBackup(source, 1);
  await allowSyncUpload(account, scope, summary);
  const published = await seal(account);
  const proof = published.filter(row => row.batch.formatVersion === 11);
  expect(proof).toHaveLength(1);
  expect(visibleSyncBatch(proof[0].batchId, 11)).toBe(false);
  expect(visibleSyncBatch(proof[0].batchId, 12)).toBe(true);
  expect(proof[0].batch.events).toHaveLength(keys.length);
  for (const item of proof[0].batch.events) {
    expect(item.type).toBe('practice_skip');
    expect(Object.keys(item.payload).sort()).toEqual(['sourceHash', 'sourceId']);
  }
  await connectSyncProfile('fresh');
  await receive([...published].reverse(), 'fresh');
  await expectSkippedRecords('fresh', keys, 0);
  await receive(published, 'fresh');
  await expectSkippedRecords('fresh', keys, 0);
});

it.each(['progress', 'lesson'])('retains a skipped conflict when a deleted %s spans batches and a restart', async split => {
  const lesson = structuredClone(response);
  const parts = Array.from({ length: 12 }, (_, n) => 'Explain point ' + (n + 1));
  if (split === 'lesson') lesson.materials[0].blocks[0].text += '阅读材料。'.repeat(17_000);
  else Object.assign(lesson.materials[0].questions[0], { parts });
  const source = await createSession(lesson, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const draft = await seal();
  await receive(draft);
  const answered = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, split === 'lesson' ? 'First' : parts.map(() => 'First'));
    await saveWorkspaceDraft(row.id, 'a', second, 'Disputed answer');
    await submitWorkspace(row.id, 'a');
  });
  await prepareAnswerUploads('a', (await readSyncConsent('a'))!.id);
  answered.push(...await seal('a'));
  const skipped = await editAndSeal('b', async row => {
    const answer = split === 'lesson' ? 'Short' : parts.map(() => '合成回答'.repeat(900));
    await saveWorkspaceDraft(row.id, 'b', first, answer);
    await skipWorkspaceQuestion(row.id, 'b', second, true);
    await submitWorkspace(row.id, 'b');
  });
  const chunks = (split === 'lesson' ? draft : skipped).filter(row =>
    row.batch.events.some(event => event.type === 'practice_part' && event.payload.kind === split));
  expect(chunks.length).toBeGreaterThan(1);
  const proof = skipped.filter(row => row.batch.formatVersion === 11);
  expect(proof).toHaveLength(1);
  expect(JSON.stringify(proof)).not.toContain('合成回答');
  expect(JSON.stringify(proof)).not.toContain('阅读材料');

  await connectSyncProfile('partial');
  await receive(answered.filter(row => row.batch.formatVersion === 1), 'partial');
  await deleteLearningRecord('partial', source.id + ':' + first);
  await connectSyncProfile('fresh');
  await receive(await seal('partial'), 'fresh');
  const rest = [...draft, ...answered, ...skipped.filter(row => row.batch.formatVersion !== 11)];
  for (const row of split === 'lesson' ? [...proof, ...rest] : [...rest, ...proof]) {
    await receive([row], 'fresh');
    expect((await readSyncEvents('fresh')).some(event => event.type === 'practice_part')).toBe(false);
    db.close();
    await db.open();
  }
  const keys = [source.id + ':' + second];
  await expectSkippedRecords('fresh', keys, 0);
  const archive = await inspectBackup(await exportBackup('fresh'));
  expect(archive.practiceSkips).toHaveLength(1);
  expect(archive.summary.attempts).toBe(0);
  await expectSkippedRecords(await importBackup(archive), keys, 0);
});

it('shares a confirmed omission once when a complete multi-part submission is already stored', async () => {
  const lesson = structuredClone(response);
  lesson.materials[0].blocks[0].text += 'A long reading passage. '.repeat(1600);
  const source = await createSession(lesson, 'a');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  const sealed = await editAndSeal('a', async row => {
    await saveWorkspaceDraft(row.id, 'a', first, 'An answer');
    await skipWorkspaceQuestion(row.id, 'a', second, true);
    await submitWorkspace(row.id, 'a');
  });
  const prior = sealed.find(row => row.batch.formatVersion === 11)!;
  expect(prior.batch.events).toHaveLength(1);
  await syncEvents.where('[profileId+type]').equals(['a', 'practice_skip']).delete();
  await db.table('syncBatches').delete(['a', prior.deviceId, prior.batchId]);
  const key = 'profile:a:practiceRevision';
  const saved = (await settings.get(key))!.value;
  await settings.put({ key, value: saved.replace(/^\d+:/, '2:') });
  db.close();
  await db.open();
  const recovered = await seal('a');
  expect(recovered).toHaveLength(1);
  expect(recovered[0].batch.events.map(item => item.payload)).toEqual(prior.batch.events.map(item => item.payload));
  await settings.delete(key);
  expect(await seal('a')).toHaveLength(0);
});
