import { beforeEach, expect, it } from 'vitest';
import { advance, attempts, claimSession, createCombinedPractice, createSession, db, practiceFromHistory, profiles, recordPlayback, releaseSession, saveDraft, saveWorkspaceDraft, selectWorkspaceQuestion, sessions, settings, skipWorkspaceQuestion, submit, submitWorkspace, syncClocks, syncEvents } from '../src/data/db';
import { deleteLearningSession, purgeDeletedRecords } from '../src/data/deletion';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { activeCombinedPractice } from '../src/data/practice';
import { applyPracticeUpdates, preparePracticeUploads } from '../src/data/practiceSync';
import { confirmSyncBatch, pendingSyncBatch, readSyncEvents, receiveSyncBatch, type StoredBatch } from '../src/data/sync';
import { allowSyncUpload, readSyncConsent, stopSyncUpload } from '../src/data/syncClient';
import { visibleSyncBatch } from '../src/shared/sync';
import { questions } from '../src/shared/content';
import reading from './fixtures/content/a1-reading.json';
import listening from './fixtures/content/a1-listening.json';
import response from './fixtures/content/b1-summary-reading.json';
import check from './fixtures/content/a1-check-reading.json';

const scope = { accountId: 1, profileId: 'logical', bindingVersion: 'a'.repeat(43) };
const summary = { account: { id: 1, login: 'user' }, csrfToken: 't'.repeat(43), syncAvailable: true,
  bindings: [{ name: 'data', owner: 'user', profileId: scope.profileId, disabled: false, bindingVersion: scope.bindingVersion }] };
const select = (value: string) => settings.put({ key: 'activeProfile', value });
const local = (profileId: string) => sessions.where('profileId').equals(profileId).toArray();
beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  for (const profileId of ['b', 'a']) {
    await profiles.put({ id: profileId, name: 'Synthetic', createdAt: new Date().toISOString() });
    await syncClocks.add({ profileId, deviceId: profileId, counter: 0, logicalProfileId: scope.profileId });
    await settings.put({ key: `profile:${profileId}:syncAccount`, value: JSON.stringify({ accountId: 1, profileId: scope.profileId }) });
    await select(profileId);
    await allowSyncUpload(profileId, scope, summary);
  }
});
async function seal(profile = 'a') {
  await select(profile);
  await preparePracticeUploads(profile, (await readSyncConsent(profile))!.id);
  const out: StoredBatch[] = [];
  for (;;) {
    const row = await pendingSyncBatch(profile);
    if (!row) return out;
    out.push(row);
    await confirmSyncBatch(profile, row.deviceId, row.batchId, row.hash);
  }
}
async function receive(rows: StoredBatch[], profile = 'b') {
  await select(profile);
  for (const row of rows) await receiveSyncBatch(profile, row.batch, row.hash);
  await purgeDeletedRecords(profile);
  await applyPracticeUpdates(profile);
}

it('backfills paused practice, without transferring a strict check, session owner, notes or media bytes', async () => {
  const previous = (await readSyncConsent('a'))!;
  await stopSyncUpload('a', scope);
  const restricted = await createSession(check, 'a');
  const session = await createSession(reading, 'a');
  await claimSession(session.id, 'private-owner');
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
  expect(JSON.stringify(sealed)).not.toMatch(/private-owner|leaseUntil|readingAnnotations|checkDeviceId/);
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

it.each([false, true])('only a genuine unsent edit blocks the peer submission after a question jump (edited=%s)', async edited => {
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
  await selectWorkspaceQuestion(source.id, 'a', second);
  if (edited) await saveWorkspaceDraft(source.id, 'a', second, 'Still offline');
  await releaseSession(source.id, 'a');
  await receive(submitted, 'a');
  const restored = await sessions.get(source.id);
  expect(restored?.status).toBe(edited ? 'active' : 'completed');
  if (edited) expect(restored?.workspace?.drafts[second]).toBe('Still offline');
  else expect((await attempts.get(source.id + ':' + first))?.answer).toBe('Final answer');
  expect(await seal('a')).toEqual([]);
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
