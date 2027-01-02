import { unzipSync, zipSync } from 'fflate';
import { beforeEach, expect, it } from 'vitest';
import { attempts, bootstrapSyncEvents, claimSession, createSession, db, practiceFromHistory, releaseSession, saveWorkspaceDraft,
  selectWorkspaceQuestion, sessions, settings, skipWorkspaceQuestion, submitWorkspace, syncClocks } from '../src/data/db';
import { copyProfileForAccount } from '../src/data/syncAccount';
import { validateSyncBatch } from '../src/shared/sync';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { deleteLearningSession } from '../src/data/deletion';
import { applyPracticeUpdates, preparePracticeUploads } from '../src/data/practiceSync';
import { fernActivity, mergeLearningRecords, progressRecords } from '../src/data/progress';
import { readLearningSnapshot, readSyncEvents, readSyncSnapshot, receiveSyncBatch, syncReference, type StoredBatch } from '../src/data/sync';
import { allowSyncUpload, readSyncConsent } from '../src/data/syncClient';
import { asTestLesson, lessonSchema, questions } from '../src/shared/content';
import response from './fixtures/content/b1-summary-reading.json';
import { local, publishPractice as publish, receivePractice, resetSyncProfiles, scope, select, summary } from './fixtures/profile-sync';

beforeEach(() => resetSyncProfiles(['cold', 'split', 'b', 'a']));

const receive = (profile: string, rows: StoredBatch[]) => receivePractice(rows, profile);

async function submit(profile: string, answers: number[]) {
  await select(profile);
  const session = (await local(profile)).find(row => row.status === 'active')!;
  await claimSession(session.id, 'owner');
  for (const [i, { question }] of questions(session.lesson).entries()) {
    if ('options' in question) await saveWorkspaceDraft(session.id, 'owner', question.id, Number(profile === 'b'));
    else if (answers.includes(i)) await saveWorkspaceDraft(session.id, 'owner', question.id, 'Original on ' + profile);
    else await skipWorkspaceQuestion(session.id, 'owner', question.id, true);
  }
  await submitWorkspace(session.id, 'owner');
  await releaseSession(session.id, 'owner');
}

async function results(profile: string) {
  await select(profile);
  const disputed = await applyPracticeUpdates(profile);
  const history = await local(profile);
  const saved = await attempts.where('profileId').equals(profile).toArray();
  const snapshot = await readLearningSnapshot(profile);
  const merged = await mergeLearningRecords([], history, saved, snapshot, disputed);
  const full = await mergeLearningRecords([], history, saved, await readSyncEvents(profile));
  expect(merged.conflicting).toEqual(full.conflicting);
  const activity = fernActivity([...progressRecords([], history, merged.records, merged.summaries).valid, ...merged.activity]);
  return { activity, history, merged };
}

it('detects contradictory skips for a bounded record on a restored draft', async () => {
  const lesson = asTestLesson(lessonSchema.parse(response)), sessionId = 's'.repeat(80), question = 'q'.repeat(80);
  lesson.materials[0].questions[0].id = question;
  const source = await createSession(lesson, 'a');
  await sessions.update(source.id, { syncSessionId: sessionId });
  const draft = await publish('a');
  await receive('b', draft);
  await submit('a', [0]);
  await submit('b', []);
  const early = await publish('a');
  await receive('b', early);
  const late = await publish('b');
  await receive('a', late);
  await receive('cold', [...late, ...early, ...draft]);
  for (const profile of ['a', 'b', 'cold']) {
    const { merged, activity } = await results(profile);
    expect(merged.conflicting).toEqual(new Set([await syncReference(sessionId + ':' + question)]));
    expect(merged.records).toEqual([]);
    expect(merged.summaries).toEqual([]);
    expect(activity.tests).toBe(0);
    expect(await publish(profile)).toEqual([]);
  }
  expect(await local('cold')).toEqual([]);
});

for (const first of ['a', 'b']) for (const all of [false, true]) {
  it('separates contradictory skip decisions when ' + first + ' uploads first, all skipped=' + all, async () => {
    const source = await createSession(asTestLesson(lessonSchema.parse(response)), 'a');
    const draft = await publish('a');
    await receive('b', draft);
    await submit('a', all ? [0, 1] : [0]);
    await submit('b', all ? [] : [1]);
    const second = first === 'a' ? 'b' : 'a';
    const early = await publish(first);
    await receive(second, early);
    const late = await publish(second);
    await receive(first, late);
    await receive('cold', [...late, ...early, ...draft]);
    await receive('split', [...draft, ...early]);
    const old = await local('split');
    await receive('split', late);
    db.close();
    await db.open();
    expect(await local('cold')).toHaveLength(0);
    expect(await local('split')).toEqual(old);
    for (const profile of ['a', 'b', 'cold', 'split']) {
      const { merged, activity } = await results(profile);
      expect(merged.conflicting.size).toBe(2);
      expect(merged.records).toHaveLength(0);
      expect(merged.summaries).toHaveLength(0);
      expect(merged.historyRecords).toHaveLength(profile === 'cold' ? 0 : !all ? 1 : (profile === 'split' ? first : profile) === 'a' ? 2 : 0);
      expect(activity).toEqual({ reading: 0, listening: 0, tests: 0 });
      expect(await publish(profile)).toEqual([]);
    }
    if (!all) {
      // A fresh peer has no terminal local copy in its ZIP. Complementary
      // partial answers must not receive the bonus for a complete test.
      await select('cold');
      const restored = await importBackup(await inspectBackup(await exportBackup('cold')), undefined, 'cold');
      const isolated = await results(restored);
      expect(isolated.history).toEqual([]);
      expect(isolated.activity).toEqual({ reading: 0, listening: 0, tests: 0 });
      expect(isolated.merged.conflicting.size).toBe(2);
      // A summary-only reader has no omission references.
      const snapshot = await readSyncSnapshot(restored, db, ['completion', 'growth_activity']);
      const matched = await mergeLearningRecords([source.lesson], [], [], snapshot);
      const activity = fernActivity(progressRecords([], [], [], matched.summaries).valid);
      expect(activity).toEqual(isolated.activity);
      expect(matched.summaries).toHaveLength(2);
      const replays = snapshot.events.flatMap(row => row.type === 'completion' ? [{ ...row, deviceId: 'covered', id: crypto.randomUUID() }] : []);
      const covered = await mergeLearningRecords([], [], [], [...snapshot.events, ...replays]);
      expect(fernActivity(covered.activity).tests).toBe(1);
    }
    await select('b');
    const [reader] = await local('b');
    await claimSession(reader.id, 'reader');
    await selectWorkspaceQuestion(reader.id, 'reader', questions(reader.lesson)[1].question.id);
    await releaseSession(reader.id, 'reader');
    await settings.delete('profile:b:practiceRevision');
    expect(await publish('b')).toEqual([]);
    await select('a');
    const zip = await exportBackup('a');
    // Repacking strips optional evidence. Local omissions still apply.
    const legacy = await importBackup(await inspectBackup(zipSync(unzipSync(zip))), undefined, 'a');
    expect((await results(legacy)).merged.conflicting.size).toBe(all ? 0 : 1);
    await select('a');
    const recovery = await exportBackup('a', undefined, { recovery: true });
    const offline = await importBackup(await inspectBackup(zipSync(unzipSync(recovery))), undefined, 'a');
    expect((await results(offline)).merged.conflicting.size).toBe(2);
    await select('a');
    const copy = await importBackup(await inspectBackup(zip), 1, 'a');
    const restored = await results(copy);
    expect(restored.merged.historyRecords).toHaveLength(all ? 2 : 1);
    expect(restored.merged.conflicting.size).toBe(2);
    await allowSyncUpload(copy, scope, summary);
    await receive(copy, [...draft, ...early, ...late]);
    expect((await results(copy)).merged.conflicting.size).toBe(2);
    await select('a');
    await deleteLearningSession('a', source.id);
    await receive('b', await publish('a'));
    const cleared = await results('b');
    expect(cleared.history).toEqual([]);
    expect(cleared.merged.conflicting.size).toBe(0);
    expect(cleared.activity.tests).toBe(0);
  });
}

for (const all of [false, true]) {
  it('rechecks skipped submissions when a terminal batch precedes completions, all skipped=' + all, async () => {
    const source = await createSession(asTestLesson(lessonSchema.parse(response)), 'a');
    const draft = await publish('a');
    await receive('b', draft);
    await submit('b', all ? [] : [1]);
    await select('a');
    await claimSession(source.id, 'owner');
    await saveWorkspaceDraft(source.id, 'owner', questions(source.lesson)[0].question.id, 'Original on a');
    await releaseSession(source.id, 'owner');
    // A prepared draft can share the first outgoing batch with the terminal revision.
    await preparePracticeUploads('a', (await readSyncConsent('a'))!.id);
    await submit('a', all ? [0, 1] : [0]);
    const [progress, ...records] = await publish('a');
    expect(progress.batch.formatVersion).toBe(9);
    await receive('b', [progress]);
    const early = await publish('b');
    expect(early.some(row => row.batch.formatVersion === 9)).toBe(false);
    db.close();
    await db.open();
    await receive('b', records);
    const late = await publish('b');
    expect(late.map(row => row.batch.formatVersion)).toEqual([9]);
    expect(late[0].batch.events.map(event => event.type)).toEqual(['practice_part']);
    expect(await publish('b')).toEqual([]);
    await receive('a', [...early, ...late]);
    await receive('cold', [...late, ...early, ...records, progress, ...draft]);
    for (const profile of ['a', 'b', 'cold']) {
      const { activity, merged } = await results(profile);
      expect(merged.conflicting.size).toBe(2);
      expect(activity).toEqual({ reading: 0, listening: 0, tests: 0 });
    }
  });
}

for (const answers of [[], [0], [0, 1]]) {
  it('keeps an ordinary submission with ' + answers.length + ' answers and ignores earlier draft skips', async () => {
    const source = await createSession(asTestLesson(lessonSchema.parse(response)), 'a');
    await claimSession(source.id, 'owner');
    for (const { question } of questions(source.lesson)) await skipWorkspaceQuestion(source.id, 'owner', question.id, true);
    await releaseSession(source.id, 'owner');
    const draft = await publish('a');
    await receive('b', draft);
    const [peer] = await local('b');
    await claimSession(peer.id, 'owner');
    for (const { question } of questions(peer.lesson)) await skipWorkspaceQuestion(peer.id, 'owner', question.id, false);
    await releaseSession(peer.id, 'owner');
    await submit('b', answers);
    const done = await publish('b');
    await receive('cold', [...draft, ...done]);
    const { activity, merged } = await results('cold');
    expect(merged.conflicting.size).toBe(0);
    expect(merged.records).toHaveLength(answers.length);
    expect(activity.reading).toBe(answers.length === 2 ? 3 : answers.length / 2);
    expect(activity.tests).toBe(answers.length === 2 ? 1 : 0);
    const legacy = await readSyncSnapshot('cold', db, ['completion', 'growth_activity']);
    const old = await mergeLearningRecords([], [], [], legacy);
    expect(old.conflicting.size).toBe(0);
    expect(fernActivity(old.activity)).toEqual(activity);
  });
}

it('rejects a corrupted skip snapshot as evidence and credits an unrelated complete test', async () => {
  await createSession(asTestLesson(lessonSchema.parse(response)), 'a');
  const draft = await publish('a');
  await receive('b', draft);
  await submit('a', [0, 1]);
  await submit('b', []);
  const first = await publish('a'), other = await publish('b');
  const all = [...draft, ...first, ...other].flatMap(row => row.batch.events);
  const corrupted = all.map(row => row.type === 'practice_part' && row.deviceId === 'b' && row.payload.kind === 'progress'
    ? { ...row, payload: { ...row.payload, digest: '0'.repeat(64) } } : row);
  const old = await mergeLearningRecords([], [], [], corrupted);
  expect(old.conflicting.size).toBe(0);
  expect(fernActivity(old.activity).tests).toBe(1);
  await createSession(asTestLesson(lessonSchema.parse(response)), 'cold');
  await submit('cold', [0, 1]);
  await receive('cold', [...draft, ...first, ...other]);
  const { merged, activity } = await results('cold');
  expect(merged.conflicting.size).toBe(2);
  expect(activity).toEqual({ reading: 3, listening: 0, tests: 1 });
});

it.each([false, true])('keeps a repeated split test out of growth across ZIP and account copies (seen=%s)', async seen => {
  const lesson = asTestLesson(lessonSchema.parse(response));
  const first = await createSession(lesson, 'a');
  await submit('a', [0, 1]);
  const original = await publish('a');
  const second = await practiceFromHistory(lesson, 'a');
  expect(second.id).not.toBe(first.id);
  expect(second.contentHash).toBe(first.contentHash);
  if (seen) {
    await claimSession(second.id, 'owner');
    for (const { question } of questions(lesson)) await selectWorkspaceQuestion(second.id, 'owner', question.id, true);
    await releaseSession(second.id, 'owner');
  }
  const draft = await publish('a');
  await receive('b', [...original, ...draft]);
  await receive('split', [...original, ...draft]);
  const active = (await local('split')).find(row => row.status === 'active')!;
  await claimSession(active.id, 'owner');
  await saveWorkspaceDraft(active.id, 'owner', questions(lesson)[0].question.id, 'Private draft');
  await releaseSession(active.id, 'owner');
  await submit('a', [0]);
  await submit('b', [1]);
  const early = await publish('a');
  await receive('b', early);
  const late = await publish('b');
  await receive('cold', [...late, ...early, ...draft, ...original]);
  await receive('split', [...early, ...late]);
  const expected = { reading: 3, listening: 0, tests: 1 };
  for (const profile of ['cold', 'split']) {
    const source = await results(profile);
    expect(source.activity).toEqual(expected);
    expect(source.merged.conflicting.size).toBe(2);
    const archive = await inspectBackup(await exportBackup(profile));
    expect(archive.records.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
    expect(archive.records.syncBatches.some(row => row.batch.formatVersion === 9)).toBe(false);
    const copy = await importBackup(archive, undefined, profile);
    const recovered = await results(copy);
    expect(recovered.activity).toEqual(expected);
    expect(recovered.merged.conflicting.size).toBe(2);
    expect(recovered.merged.summaries).toHaveLength(0);
    if (profile === 'split') expect(recovered.history.some(row => row.status === 'active'
      && row.workspace?.drafts[questions(lesson)[0].question.id] === 'Private draft')).toBe(true);
    const repeated = await importBackup(await inspectBackup(await exportBackup(copy)), undefined, copy);
    expect((await results(repeated)).activity).toEqual(expected);
    const account = await copyProfileForAccount(repeated, 1);
    expect((await results(account)).activity).toEqual(expected);
    const snapshot = await readSyncSnapshot(account, db, ['completion', 'growth_activity']);
    const repeatedRecords = snapshot.events.filter(row => row.type === 'completion' && row.payload.sessionId === second.id);
    const replay = repeatedRecords.map(row => ({ ...row, id: crypto.randomUUID(), deviceId: 'covered' }));
    const covered = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: scope.profileId,
      deviceId: 'covered', batchId: 'recover', events: replay });
    await receiveSyncBatch(account, covered.batch, covered.hash);
    expect((await results(account)).activity).toEqual(expected);
    expect((await results(account)).merged.conflicting.size).toBe(2);
    await select('a');
    if (profile === 'split') {
      await deleteLearningSession('a', second.id);
      await receive(repeated, await publish('a'));
      expect((await results(repeated)).activity).toEqual(expected);
      expect((await results(repeated)).merged.summaries).toHaveLength(0);
    }
  }
});

it('preserves ordinary cross-device completion of a repeated test and bootstrap idempotence', async () => {
  const lesson = asTestLesson(lessonSchema.parse(response));
  await createSession(lesson, 'a');
  await submit('a', [0, 1]);
  const original = await publish('a');
  const next = await practiceFromHistory(lesson, 'a');
  await claimSession(next.id, 'owner');
  await saveWorkspaceDraft(next.id, 'owner', questions(lesson)[0].question.id, 'Started here');
  await releaseSession(next.id, 'owner');
  const draft = await publish('a');
  await receive('b', [...original, ...draft]);
  const active = (await local('b')).find(row => row.status === 'active')!;
  await claimSession(active.id, 'owner');
  await saveWorkspaceDraft(active.id, 'owner', questions(lesson)[1].question.id, 'Finished here');
  await submitWorkspace(active.id, 'owner');
  await releaseSession(active.id, 'owner');
  const submitted = await publish('b');
  expect(submitted.flatMap(row => row.batch.events).some(row => row.type === 'growth_activity')).toBe(false);
  await receive('cold', [...original, ...draft, ...submitted]);
  await settings.put({ key: 'profile:cold:syncBootstrap', value: '1' });
  await bootstrapSyncEvents('cold');
  await bootstrapSyncEvents('cold');
  expect((await readSyncEvents('cold')).filter(row => row.type === 'growth_activity')).toHaveLength(1);
  const copy = await importBackup(await inspectBackup(await exportBackup('cold')), undefined, 'cold');
  expect((await results(copy)).activity).toEqual({ reading: 6, listening: 0, tests: 2 });
});

it('adds just the first activity page for a skipped retest, including after restoring a draft', async () => {
  const lesson = asTestLesson(lessonSchema.parse(response));
  const material = lesson.materials[0];
  material.questions = Array.from({ length: 100 }, (_, i) => ({ ...material.questions[0], id: 'large-' + i }));
  const ids = questions(lesson).map(({ question }) => question.id);
  async function finish(id: string) {
    await sessions.update(id, { workspace: { drafts: { [ids[0]]: 'Written' }, skipped: ids.slice(1), assistance: {} } });
    await claimSession(id, 'owner');
    await submitWorkspace(id, 'owner');
    await releaseSession(id, 'owner');
  }
  await finish((await createSession(lesson, 'a')).id);
  await practiceFromHistory(lesson, 'a');
  const restored = await importBackup(await inspectBackup(await exportBackup('a')), undefined, 'a');
  const active = (await local(restored)).find(row => row.status === 'active')!;
  await syncClocks.update(restored, { counter: Number.MAX_SAFE_INTEGER });
  await finish(active.id);
  await bootstrapSyncEvents(restored);
  await settings.put({ key: 'profile:' + restored + ':syncBootstrap', value: '1' });
  await bootstrapSyncEvents(restored);
  const events = await readSyncEvents(restored);
  const pages = events.filter(row => row.type === 'growth_activity').map(row => row.payload);
  expect(pages.map(row => row.page?.index)).toEqual([0, 1, 0]);
  expect(pages[0]).toEqual(pages[2]);
  expect((await results(restored)).activity.tests).toBe(0);
});

it.each([false, true])('finds the submission boundary after a scored question (repeat=%s)', async repeat => {
  const lesson = asTestLesson(lessonSchema.parse(response));
  const last = lesson.materials[1].questions[0];
  if (!('criteria' in last)) throw new Error('Expected open response');
  lesson.materials[1].questions.push({
    id: 'choice', blockId: last.blockId, prompt: 'When does collection start?', options: ['Ten', 'Twelve'],
    answer: 0, explanations: [last.explanation, last.explanation], evidence: last.evidence,
  });
  await createSession(lesson, 'a');
  if (repeat) {
    await submit('a', [0, 1]);
    await practiceFromHistory(lesson, 'a');
  }
  const draft = await publish('a');
  await receive('b', draft);
  await submit('a', [0]);
  await submit('b', [1]);
  await receive('cold', [...draft, ...await publish('a'), ...await publish('b')]);
  const before = await results('cold');
  expect(before.merged.conflicting.size).toBe(3);
  const copy = await importBackup(await inspectBackup(await exportBackup('cold')), undefined, 'cold');
  expect((await results(copy)).activity).toEqual(before.activity);
});
