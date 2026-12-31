import { beforeEach, expect, it } from 'vitest';
import { attempts, claimSession, createSession, draftChoiceKey, practiceBaseKey, releaseSession, revealHint, saveWorkspaceDraft, sessions, settings, submitWorkspace, syncEvents, type Session } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { deleteLearningSession } from '../src/data/deletion';
import { applyPracticeUpdates, draftAlternatives } from '../src/data/practiceSync';
import { allowSyncUpload, pauseSyncConfiguration, stopSyncUpload } from '../src/data/syncClient';
import { replaceDraftSlots } from '../src/shared/practiceWorkspace';
import { canonicalJson, validateSyncBatch } from '../src/shared/sync';
import { sha256Hex } from '../src/shared/digest';
import { questions, type Answer } from '../src/shared/content';
import { connectSyncProfile, local, publishPractice as seal, receiveBatches, receivePractice as receive, resetSyncProfiles, scope, select, summary } from './fixtures/profile-sync';
import { groupedListening } from './fixtures/workspace-lessons';
import reading from './fixtures/content/a2-reading.json';

beforeEach(() => resetSyncProfiles());

async function edit(profile: string, changes: Record<string, Answer>, hint = false) {
  await select(profile);
  const [row] = await local(profile);
  await claimSession(row.id, profile);
  for (const [id, answer] of Object.entries(changes)) await saveWorkspaceDraft(row.id, profile, id, answer);
  if (hint) await revealHint(row.id, profile);
  await releaseSession(row.id, profile);
}

function answer(row: Session, key: string) {
  return row.workspace?.drafts[key];
}

async function alternatives(profile: string) {
  await select(profile);
  return draftAlternatives(profile, (await local(profile))[0].id);
}

it.each(['sealed', 'pending', 'zip'])('merges independent table entries across devices (%s)', async kind => {
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  let writer = 'b';
  if (kind === 'zip') {
    writer = await importBackup(await inspectBackup(await exportBackup('b')), 1, 'b');
    await allowSyncUpload(writer, scope, summary);
  }
  await edit('a', { [key]: ['11:00', ''] });
  await edit(writer, { [key]: ['', '09:00'] });
  const a = await seal();
  const b = kind === 'sealed' ? await seal(writer) : [];
  await receive([...initial, ...a], writer);
  b.push(...await seal(writer));
  await receive(b, 'a');
  await connectSyncProfile('cold');
  await receive([...b, ...a, ...initial], 'cold');
  for (const profile of ['a', writer, 'cold']) {
    const [row] = await local(profile);
    expect(answer(row, key)).toEqual(['11:00', '09:00']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
    expect(await attempts.where('profileId').equals(profile).count()).toBe(0);
  }
});

it.each(['sealed', 'pending', 'zip'])('offers another value only for the conflicting cell, and respects a manual recovery (%s)', async kind => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  const writer = kind === 'zip' ? await importBackup(await inspectBackup(await exportBackup('b')), 1, 'b') : 'b';
  if (writer !== 'b') await allowSyncUpload(writer, scope, summary);
  await edit('a', { [key]: ['11:00', ''] });
  const a = await seal();
  await edit(writer, { [key]: ['10:00', '09:00'] });
  const b = kind === 'sealed' ? await seal(writer) : [];
  await edit('a', {}, true);
  const hint = await seal();
  await receive([...initial, ...a, ...hint], writer);
  b.push(...await seal(writer));
  await receive([...initial, ...a, ...hint], writer);
  await receive(b, 'a');
  await connectSyncProfile('cold');
  await receive([...b, ...a, ...hint, ...initial], 'cold');
  const targets = [writer, 'a', 'cold'];
  for (const profile of targets) {
    const [row] = await local(profile);
    expect(answer(row, key)).toEqual(['10:00', '09:00']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['11:00', ''] }]);
    const marker = await settings.get(draftChoiceKey(profile, first.id));
    expect(marker?.value).not.toContain('11:00');
    expect(await seal(profile)).toEqual([]);
  }
  await edit(writer, { [key]: ['10:00', '09:15'] });
  const [{ slot, answer: other }] = (await alternatives(writer)).get(key)!;
  const selected = replaceDraftSlots(2, 1 << slot, answer((await local(writer))[0], key), other)!;
  await edit(writer, { [key]: selected });
  expect((await alternatives(writer)).size).toBe(0);
  const recovered = await seal(writer);
  await receive(recovered, 'a');
  await receive([...initial, ...a, ...hint], writer);
  for (const profile of ['a', writer]) {
    expect(answer((await local(profile))[0], key)).toEqual(['11:00', '09:15']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
    expect(await attempts.where('profileId').equals(profile).count()).toBe(0);
  }
});

it('keeps a sequence atomic, deduplicates equal choices and protects other profiles and deleted records', async () => {
  const row = await createSession(reading, 'a');
  const sequence = questions(row.lesson)[3].question;
  if (!('steps' in sequence)) throw new Error('Missing ordering question');
  const { id, steps } = sequence;
  const initial = await seal();
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive(initial, profile);
  await edit('a', { [id]: steps });
  const a = await seal();
  await edit('b', { [id]: steps });
  const b = await seal('b');
  await edit('c', { [id]: [...steps].reverse() });
  const c = await seal('c');
  await receive([...b, ...c], 'a');
  await receive([...a, ...c], 'b');
  expect(answer((await local('a'))[0], id)).toEqual([...steps].reverse());
  expect((await alternatives('a')).get(id)).toEqual([{ slot: 0, answer: steps }]);
  await select('b');
  expect((await draftAlternatives('a', row.id)).size).toBe(0);
  expect((await draftAlternatives('b', row.id)).size).toBe(0);
  expect((await alternatives('b')).size).toBe(1);
  await select('a');
  await deleteLearningSession('a', row.id);
  await receive([...await seal(), ...a, ...b, ...c], 'b');
  for (const profile of ['a', 'b']) {
    expect(await local(profile)).toEqual([]);
    expect(await settings.get(draftChoiceKey(profile, row.id))).toBeUndefined();
  }
});

it('does not offer an earlier answer after an intentional rewrite and submission', async () => {
  const row = await createSession(reading, 'a');
  const [table, evidence, other, sequence] = questions(row.lesson).map(item => item.question);
  if (!('steps' in sequence)) throw new Error('Missing ordering question');
  await edit('a', { [table.id]: ['one', 'two'], [evidence.id]: 0, [other.id]: ['one', 'two'], [sequence.id]: sequence.steps });
  const initial = await seal();
  await receive(initial);
  await edit('a', { [evidence.id]: 1 });
  const changed = await seal();
  await receive(changed, 'b');
  await edit('b', { [evidence.id]: 0 });
  await receive(await seal('b'), 'a');
  expect((await alternatives('a')).size).toBe(0);
  await edit('a', { [table.id]: ['A', 'two'] });
  const a = await seal();
  await edit('b', { [table.id]: ['B', 'two'] });
  const b = await seal('b');
  await receive(b, 'a');
  await receive(a, 'b');
  expect((await alternatives('a')).size).toBe(1);
  await claimSession(row.id, 'a');
  const done = await submitWorkspace(row.id, 'a');
  expect(done.attempts).toHaveLength(4);
  expect((await alternatives('a')).size).toBe(0);
  await receive(await seal(), 'b');
  expect((await local('b'))[0].status).toBe('completed');
  expect(await attempts.where('profileId').equals('b').count()).toBe(4);
  expect((await alternatives('b')).size).toBe(0);
  expect(await settings.get(draftChoiceKey('b', row.id))).toBeUndefined();
});

it.each(['earlier', 'later', 'both'])('handles older writers without claiming an uncertain answer is a concurrent edit (%s)', async legacy => {
  const row = await createSession(reading, 'a');
  const [table, other] = questions(row.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  await edit('a', { [table]: ['A', ''], [other]: 0 });
  const a = await seal();
  await edit('b', { [table]: ['', 'B'], [other]: 1 });
  const b = await seal('b');
  for (const batch of legacy === 'earlier' ? a : legacy === 'later' ? b : [...a, ...b]) {
    for (const event of batch.batch.events) event.id = crypto.randomUUID();
    batch.hash = (await validateSyncBatch(batch.batch)).hash;
  }
  await connectSyncProfile('cold');
  await receive([...b, ...a, ...initial], 'cold');
  expect(answer((await local('cold'))[0], table)).toEqual(['A', 'B']);
  expect((await alternatives('cold')).size).toBe(0);
});

it.each(['rewrite', 'undo', 'choose'])('does not revive superseded answers across three devices and a fresh download (%s)', async action => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  await edit('a', { [key]: ['initial', 'old'] });
  const initial = await seal();
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive(initial, profile);
  await edit('a', { [key]: ['A', 'new'] });
  const a = await seal();
  await edit('b', { [key]: ['B', 'old'] });
  const b = await seal('b');
  await edit('c', { [key]: ['C', 'old'] });
  const c = await seal('c');
  await receive([...c, ...b], 'a');
  await receive([...a, ...c], 'b');
  await receive([...b, ...a], 'c');
  for (const profile of ['a', 'b', 'c']) {
    expect(answer((await local(profile))[0], key)).toEqual(['C', 'new']);
    expect((await alternatives(profile)).get(key)?.map(row => row.answer).sort()).toEqual([['A', ''], ['B', '']]);
  }
  const value = action === 'choose' ? 'B' : action === 'undo' ? 'initial' : 'rewritten';
  await edit('c', { [key]: [value, 'new'] });
  const chosen = await seal('c');
  await connectSyncProfile('cold');
  for (const profile of ['cold', 'c', 'a', 'b']) {
    const original = profile === 'a' ? b : a;
    const hidden = profile === 'c' ? [] : chosen;
    await receive(profile === 'cold' ? [...chosen, ...b, ...c, ...a, ...initial] : [...hidden, ...original], profile);
    expect(answer((await local(profile))[0], key)).toEqual([value, 'new']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it('does not reopen a submission that already includes the local edit in a different cell', async () => {
  const row = await createSession(reading, 'a');
  const [table, evidence, other, sequence] = questions(row.lesson).map(item => item.question);
  if (!('steps' in sequence)) throw new Error('Missing ordering question');
  await edit('a', { [table.id]: ['old', 'old'], [evidence.id]: 0, [other.id]: ['one', 'two'], [sequence.id]: sequence.steps });
  const initial = await seal();
  await receive(initial);
  await edit('b', { [table.id]: ['new', 'old'] });
  await edit('a', { [table.id]: ['new', 'second'] });
  await claimSession(row.id, 'a');
  await submitWorkspace(row.id, 'a');
  await receive(await seal(), 'b');
  expect((await local('b'))[0].status).toBe('completed');
  expect(await attempts.where('profileId').equals('b').count()).toBe(4);
});

it('retains a competing edit and an unrelated cell during an offline merge', async () => {
  const row = await createSession(reading, 'a');
  const key = questions(row.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['peer', 'also peer'] });
  const peer = await seal();
  await edit('b', { [key]: ['mine', ''] });
  await receive(peer, 'b');
  const queued = await seal('b');
  await receive(queued, 'a');
  await receive(peer, 'b');
  await connectSyncProfile('cold');
  await receive([...queued, ...peer, ...initial], 'cold');
  for (const profile of ['a', 'b', 'cold']) {
    expect(answer((await local(profile))[0], key)).toEqual(['mine', 'also peer']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['peer', ''] }]);
    expect(await seal(profile)).toEqual([]);
  }
});

it('keeps the disputed cell available when its author changes only a different cell', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['A', ''] });
  const a = await seal();
  await edit('b', { [key]: ['B', ''] });
  const b = await seal('b');
  await receive(b, 'a');
  await receive(a, 'b');
  await edit('a', { [key]: ['B', 'different'] });
  const modified = await seal();
  await receive(modified, 'b');
  await receive(b, 'a');
  await connectSyncProfile('cold');
  await receive([...modified, ...b, ...a, ...initial], 'cold');
  for (const profile of ['a', 'b', 'cold']) {
    expect(answer((await local(profile))[0], key)).toEqual(['B', 'different']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['A', ''] }]);
  }
  await edit('a', { [key]: ['final', 'different'] });
  const final = await seal();
  for (const profile of ['b', 'cold']) {
    await receive(final, profile);
    expect((await alternatives(profile)).size).toBe(0);
  }
});

it.each(['off', 'inactive', 'reconfiguring', 'write error'])('guards pending work when sync is unavailable (%s)', async reason => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['peer', 'peer second'] });
  const peer = await seal();
  await edit('b', { [key]: ['mine', ''] });
  await receiveBatches(peer, 'b');
  if (reason === 'off') await stopSyncUpload('b', scope);
  if (reason === 'inactive') await select('a');
  const resume = reason === 'reconfiguring' ? await pauseSyncConfiguration('b') : undefined;
  const localEvents = () => syncEvents.where('profileId').equals('b').filter(event => event.deviceId === 'b' && event.type === 'practice_part').count();
  if (reason === 'write error') {
    const fail = () => { throw new Error('STORAGE_FAILURE'); };
    syncEvents.hook('creating', fail);
    try { await expect(applyPracticeUpdates('b')).rejects.toThrow('STORAGE_FAILURE'); }
    finally { syncEvents.hook('creating').unsubscribe(fail); }
    expect(answer((await local('b'))[0], key)).toEqual(['mine', '']);
    expect(await settings.get(draftChoiceKey('b', first.id))).toBeUndefined();
    expect(await localEvents()).toBe(0);
    await applyPracticeUpdates('b');
  } else await applyPracticeUpdates('b');
  expect(await localEvents()).toBe(reason === 'write error' ? 1 : 0);
  expect(answer((await local('b'))[0], key)).toEqual(['mine', 'peer second']);
  await resume?.();
});

it.each([false, true])('recovers independent cells from a cached older whole-question merge (pending edit = %s)', async pending => {
  const first = await createSession(reading, 'a');
  const [key, other] = questions(first.lesson).map(item => item.question.id);
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['A', ''], [other]: 1 });
  const a = await seal();
  await edit('b', { [key]: ['', 'B'] });
  const b = await seal('b');
  const [base, left, right] = [...initial, ...a, ...b].flatMap(batch => batch.batch.events.flatMap(event =>
    event.type === 'practice_part' && event.payload.kind === 'progress' ? [event.payload] : []));
  const older = JSON.parse(right.text);
  older.workspace.drafts[other] = 1;
  const digest = await sha256Hex(canonicalJson(older));
  const [origin, l, r] = [base, left, right].map(item => item.revision.replaceAll('-', ''));
  const value = digest + ':3:' + [l, r].sort().join(':') + '|' + r + origin + ',' + l + origin;
  await settings.put({ key: practiceBaseKey('b', first.id), value });
  await sessions.update((await local('b'))[0].id, { workspace: older.workspace });
  if (pending) await edit('b', { [key]: ['', 'updated'] });
  await receive(a, 'b');
  expect(answer((await local('b'))[0], key)).toEqual(['A', pending ? 'updated' : 'B']);
  expect((await alternatives('b')).size).toBe(0);
  expect((await seal('b')).length).toBe(pending ? 1 : 0);
  expect(await seal('b')).toEqual([]);
});

it('preserves an explicit reversal through a second ZIP without freezing another cell', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  await edit('a', { [key]: ['old', 'old'] });
  const initial = await seal();
  await edit('a', { [key]: ['middle', 'old'] });
  const archive = await inspectBackup(await exportBackup('a'));
  const published = await seal();
  await edit('a', { [key]: ['middle', 'new'] });
  const updated = await seal();
  const guest = await importBackup(archive);
  await edit(guest, { [key]: ['old', 'old'] });
  const portable = await inspectBackup(await exportBackup(guest));
  expect(portable.practiceEdits?.get((await local(guest))[0].id)?.slots).toEqual({ [key]: 1 });
  const restored = await importBackup(portable, 1, guest);
  await allowSyncUpload(restored, scope, summary);
  await receive([...initial, ...published, ...updated], restored);
  await receive(await seal(restored), 'a');
  for (const profile of ['a', restored]) expect(answer((await local(profile))[0], key)).toEqual(['old', 'new']);
});

it('keeps independent gaps, matching pairs and response parts, including deliberate clears', async () => {
  const first = await createSession(groupedListening(), 'a');
  const [gap, , parts, pairs] = questions(first.lesson).map(row => row.question);
  if (!('pairs' in pairs)) throw new Error('Missing matching pairs');
  const [left, right] = pairs.choices;
  await edit('a', { [gap.id]: ['old', 'old'], [parts.id]: ['old', 'old'], [pairs.id]: [left, ''] });
  const initial = await seal();
  await receive(initial);
  await edit('a', { [gap.id]: ['', 'old'], [parts.id]: ['A', 'old'], [pairs.id]: ['', ''] });
  const a = await seal();
  await edit('b', { [gap.id]: ['old', 'new'], [parts.id]: ['old', 'B'], [pairs.id]: [left, right] });
  const b = await seal('b');
  await edit('a', {}, true);
  const hint = await seal();
  await receive(b, 'a');
  await receive([...a, ...hint], 'b');
  for (const profile of ['a', 'b']) {
    const [row] = await local(profile);
    expect(answer(row, gap.id)).toEqual(['', 'new']);
    expect(answer(row, parts.id)).toEqual(['A', 'B']);
    expect(answer(row, pairs.id)).toEqual(['', right]);
    expect(row.assistance.hintLevel).toBe(1);
    expect(await sessions.where('profileId').equals(profile).count()).toBe(1);
  }
});
