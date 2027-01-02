import { beforeEach, expect, it } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import { attempts, claimSession, createSession, draftChoiceKey, practiceBaseKey, releaseSession, revealHint, saveWorkspaceDraft, sessions, settings, submitWorkspace, syncEvents, type Session } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { deleteLearningSession } from '../src/data/deletion';
import { applyPracticeUpdates, draftAlternatives } from '../src/data/practiceSync';
import { copyProfileForAccount } from '../src/data/syncAccount';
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

it.each(['submit', 'undo', 'conflict', 'edit', 'cached'])('keeps verified cells when a peer arrives before its parent (%s)', async mode => {
  const source = await createSession(reading, 'a');
  const [first, evidence, second, sequence] = questions(source.lesson).map(item => item.question);
  if (!('acceptedOrders' in sequence)) throw new Error('Expected a sequencing question');
  const key = first.id;
  await edit('a', { [key]: ['09:00', ''], [evidence.id]: 1, [second.id]: ['12:00', '10:00'],
    [sequence.id]: sequence.acceptedOrders[0] });
  const shared = await seal();
  await receive(shared);
  await edit('a', { [key]: ['10:00', ''] });
  const middle = await seal();
  const mine = mode === 'undo' ? '' : '11:00';
  await edit('a', { [key]: [mine, ''] });
  const current = await seal();
  const other = mode === 'conflict' ? '13:00' : '09:00';
  await edit('b', { [key]: [other, '08:00'] });
  const earlier = await seal('b');
  await edit('b', { [key]: [other, '9:00'] });
  const later = await seal('b');
  await receive(later, 'a');
  if (mode === 'cached') {
    // Version 2 could cache the peer's snapshot as the merged view.
    const base = (await settings.get(practiceBaseKey('a', source.id)))!;
    const [peer] = await local('b');
    const progress = later.flatMap(row => row.batch.events).find(event => event.type === 'practice_part')!;
    const cached = { ...base, choiceVersion: 2, value: progress.payload.digest + base.value.split('|')[0].slice(64) };
    await settings.put(cached);
    await sessions.update(source.id, { workspace: peer.workspace, draftSavedAt: peer.draftSavedAt });
    await receive([], 'a');
  }
  expect(answer((await local('a'))[0], key)).toEqual([mine, '9:00']);
  expect((await alternatives('a')).size).toBe(0);
  if (mode === 'submit') {
    await claimSession(source.id, 'a');
    await receive(earlier, 'a');
    const result = await submitWorkspace(source.id, 'a');
    expect(result.attempts.every(row => row.correct)).toBe(true);
    return;
  }
  if (mode === 'edit') await edit('a', { [key]: [mine, '09:15'] });
  await receive(earlier, 'a');
  const queued = await seal();
  await receive([...middle, ...current, ...queued], 'b');
  await connectSyncProfile('cold');
  await receive([...shared, ...later], 'cold');
  expect(answer((await local('cold'))[0], key)).toEqual([other, '9:00']);
  await receive([...middle, ...earlier, ...current, ...queued], 'cold');
  for (const profile of ['a', 'b', 'cold']) {
    expect(answer((await local(profile))[0], key)).toEqual([mine, mode === 'edit' ? '09:15' : '9:00']);
    expect((await alternatives(profile)).get(key)).toEqual(mode === 'conflict' ? [{ slot: 0, answer: [other, ''] }] : undefined);
    expect(await seal(profile)).toEqual([]);
  }
});

it('keeps both partial branches when a new device receives the lesson last', async () => {
  const source = await createSession(reading, 'a');
  const [first, , second] = questions(source.lesson).map(item => item.question.id);
  await edit('a', { [second]: ['12:00', '10:00'] });
  const initial = await seal();
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive(initial, profile);
  await edit('b', { [first]: ['10:00', ''] });
  const b = await seal('b');
  await edit('b', { [first]: ['11:00', ''] });
  const left = await seal('b');
  await edit('c', { [first]: ['', '08:00'] });
  const c = await seal('c');
  await edit('c', { [first]: ['', '9:00'] });
  const right = await seal('c');
  await connectSyncProfile('cold');
  await receive([...left, ...right], 'cold');
  expect(await local('cold')).toEqual([]);
  for (const rows of [initial, b, c]) {
    await receive(rows, 'cold');
    const [row] = await local('cold');
    expect(answer(row, first)).toEqual(['11:00', '9:00']);
    expect(answer(row, second)).toEqual(['12:00', '10:00']);
    expect((await alternatives('cold')).size).toBe(0);
    expect(await seal('cold')).toEqual([]);
  }
});

it('restores a late fourth writer and both tables in one transaction', async () => {
  const source = await createSession(reading, 'a');
  const [first, , second] = questions(source.lesson).map(item => item.question.id);
  const initial = await seal();
  for (const profile of ['c', 'd']) await connectSyncProfile(profile);
  for (const profile of ['b', 'c', 'd']) await receive(initial, profile);
  await edit('a', { [first]: ['11:00', ''] });
  const a = await seal();
  await receive(a, 'b');
  await edit('b', { [first]: ['11:00', '09:00'] });
  const b = await seal('b');
  await receive([...a, ...b], 'd');
  await edit('d', { [second]: ['', '15:00'] });
  const d = await seal('d');
  await receive([...b, ...d], 'a');
  await edit('a', { [first]: ['12:00', '09:00'] });
  await seal();
  await edit('c', { [second]: ['13:00', ''] });
  const late = await seal('c');
  const fail = (_changes: unknown, key: string) => {
    if (key === practiceBaseKey('a', source.id)) throw new Error('STORAGE_FAILURE');
  };
  settings.hook('updating', fail);
  try {
    await expect(receive(late, 'a')).rejects.toThrow('STORAGE_FAILURE');
  } finally { settings.hook('updating').unsubscribe(fail); }
  expect(answer((await local('a'))[0], second)).toEqual(['', '15:00']);
  await applyPracticeUpdates('a');
  const [row] = await local('a');
  expect(answer(row, first)).toEqual(['12:00', '09:00']);
  expect(answer(row, second)).toEqual(['13:00', '15:00']);
  expect((await alternatives('a')).size).toBe(0);
  expect(await seal()).toEqual([]);
});

it.each(['sealed', 'paused'])('restores only visible draft choices offline from a recovery ZIP (%s)', async kind => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['11:00', ''] });
  const peer = await seal();
  await edit('b', { [key]: ['10:00', '09:00'] });
  if (kind === 'paused') await stopSyncUpload('b', scope);
  else await seal('b');
  await receive(peer, 'b');
  const expected = [{ slot: 0, answer: ['11:00', ''] }];
  expect((await alternatives('b')).get(key)).toEqual(expected);
  const standard = unzipSync(await exportBackup('b'));
  expect(standard['recovery.json']).toBeUndefined();
  const files = unzipSync(await exportBackup('b', undefined, { recovery: true }));
  expect(files['recovery.json']).toBeDefined();
  const checked = await inspectBackup(zipSync(files));
  expect(checked.records.syncEvents.some(row => row.type === 'practice_part')).toBe(false);
  const offline = await importBackup(checked);
  expect((await alternatives(offline)).get(key)).toEqual(expected);
  const [draft] = await local(offline);
  const account = await copyProfileForAccount(offline, 1);
  expect((await alternatives(account)).get(key)).toEqual(expected);
  await deleteLearningSession(account, (await local(account))[0].id);
  expect(await settings.get(draftChoiceKey(account, first.id))).toBeUndefined();
  await select('b');
  expect((await draftAlternatives(offline, draft.id)).size).toBe(0);
  await edit(offline, { [key]: ['10:00', '09:15'] });
  const copy = await importBackup(await inspectBackup(await exportBackup(offline, undefined, { recovery: true })));
  expect((await alternatives(copy)).get(key)).toEqual(expected);
  await edit(copy, { [key]: ['11:00', '09:15'] });
  expect((await alternatives(copy)).size).toBe(0);
  expect(answer((await local(copy))[0], key)).toEqual(['11:00', '09:15']);
  const entry = 'recovery.json';
  const decoder = new TextDecoder();
  const manifest = JSON.parse(decoder.decode(files['manifest.json']));
  const recovery = JSON.parse(decoder.decode(files[entry]));
  const record = recovery.drafts[0];
  const altered = async (changes: object) => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...recovery, ...changes }));
    manifest.files[entry] = { ...manifest.files[entry], bytes: bytes.length, sha256: await sha256Hex(bytes) };
    return inspectBackup(zipSync({ ...files, [entry]: bytes, 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) }));
  };
  await expect(altered({ sessions: '0'.repeat(64) })).rejects.toThrow('BACKUP_INTEGRITY');
  await expect(altered({ skips: '111' })).rejects.toThrow('BACKUP_REFERENCE');
  for (const changes of [{ id: 'unrelated' }, { partial: true }, { choices: [[key, 2, ['11:00', '']]] },
    { choices: [[key, 0, ['11:00', '12:00']]] }, { choices: [...record.choices, ...record.choices] },
    { hints: { other: { shared: 1, levels: {} } } }]) {
    await expect(altered({ drafts: [{ ...record, ...changes }] })).rejects.toThrow('BACKUP_REFERENCE');
  }
  files['recovery.json'][0] ^= 1;
  await expect(inspectBackup(zipSync(files))).rejects.toThrow('BACKUP_INTEGRITY');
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
  const portable = await exportBackup('a', undefined, { recovery: true });
  const copy = await importBackup(await inspectBackup(portable));
  expect(await alternatives(copy)).toEqual(await alternatives('a'));
  await select(copy);
  const [restored] = await local(copy);
  await claimSession(restored.id, 'owner');
  expect((await submitWorkspace(restored.id, 'owner')).attempts).toHaveLength(4);
  expect(await settings.get(draftChoiceKey(copy, row.id))).toBeUndefined();
  expect((await alternatives(copy)).size).toBe(0);
  await select('a');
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

it.each(['a', 'b', 'earlier sync', 'later cell'])('keeps an unseen sibling through an offline revision (%s)', async mode => {
  const writer = mode === 'a' ? 'a' : 'b';
  const peer = writer === 'a' ? 'b' : 'a';
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit(writer, { [key]: ['first', ''] });
  const first = await seal(writer);
  if (mode === 'earlier sync') await receive(initial, writer);
  await edit(writer, { [key]: ['revised', ''] });
  await edit(peer, { [key]: ['other', ''] });
  const other = await seal(peer);
  const second = mode === 'later cell' ? 'independent' : '';
  if (second) {
    await edit(peer, { [key]: ['other', second] });
    other.push(...await seal(peer));
  }
  await receive(other, writer);
  const expected = [{ slot: 0, answer: ['other', ''] }];
  expect((await alternatives(writer)).get(key)).toEqual(expected);
  const revision = await seal(writer);
  const parts = revision.flatMap(({ batch }) => batch.events.filter(event => event.type === 'practice_part'));
  expect(parts.map(part => part.id.slice(0, 3))).toEqual(['p1-']);
  const history = [...revision, ...other, ...first, ...initial];
  await connectSyncProfile('cold');
  for (const profile of [writer, peer, 'cold']) {
    await receive(history, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['revised', second]);
    expect((await alternatives(profile)).get(key)).toEqual(expected);
    expect(await seal(profile)).toEqual([]);
  }
  const chosen = writer === 'a' ? 'other' : 'explicit rewrite';
  await edit(writer, { [key]: [chosen, second] });
  const resolution = await seal(writer);
  await connectSyncProfile('fresh');
  for (const profile of [writer, peer, 'cold', 'fresh']) {
    await receive([...resolution, ...history], profile);
    expect(answer((await local(profile))[0], key)).toEqual([chosen, second]);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['a', 'b'])('preserves a rival through multiple offline saves by %s before either device downloads', async writer => {
  const peer = writer === 'a' ? 'b' : 'a';
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit(peer, { [key]: ['other', ''] });
  const other = await seal(peer);
  const revisions = [];
  for (const value of ['first', 'second', 'revised']) {
    await edit(writer, { [key]: [value, 'independent'] });
    revisions.push(...await seal(writer));
  }
  await edit(peer, {}, true);
  other.push(...await seal(peer));
  const history = [...revisions.reverse(), ...other, ...initial];
  await connectSyncProfile('cold');
  for (const profile of [writer, peer, 'cold']) {
    await receive(history, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['revised', 'independent']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['other', ''] }]);
    expect(await seal(profile)).toEqual([]);
  }
  await edit(writer, { [key]: ['resolved', 'independent'] });
  const resolved = await seal(writer);
  await connectSyncProfile('fresh');
  for (const profile of [writer, peer, 'fresh']) {
    await receive([...resolved, ...history], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['resolved', 'independent']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each([['a', ''], ['b', ''], ['a', 'red'], ['b', 'red']])('keeps an undelivered edit from %s when a peer rewrites one cell (second=%s)', async (writer, second) => {
  const peer = writer === 'a' ? 'b' : 'a';
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  const other = second ? 'blue' : '';
  const pending = second ? [{ slot: 1, answer: ['', second] }] : [];
  await edit(peer, { [key]: ['offline', other] });
  await edit(writer, { [key]: ['visible', second] });
  const seen = await seal(writer);
  await edit(writer, { [key]: ['in transit', second] });
  const delayed = await seal(writer);
  await receive(seen, peer);
  const changes = await seal(peer);
  expect((await alternatives(peer)).get(key)).toHaveLength(1 + pending.length);
  for (const value of ['resolved', 'revised', 'final']) {
    await edit(peer, { [key]: [value, other] });
    changes.push(...await seal(peer));
    expect((await alternatives(peer)).get(key) ?? []).toEqual(pending);
  }
  await connectSyncProfile('cold');
  for (const profile of [writer, peer, 'cold']) {
    await receive([...changes, ...delayed, ...seen, ...initial], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['final', other]);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['in transit', ''] }, ...pending]);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each([
  ['pending', 'b', 'a'], ['picked', 'a', 'b'], ['separate', 'b', 'c'], ['hint', 'a', 'b'],
])('resolves only the observed cells when both devices revise a table (%s)', async (mode, writer, editor) => {
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  if (editor === 'c') {
    await connectSyncProfile(editor);
    await receive(initial, editor);
  }
  await edit(editor, { [key]: ['offline', 'blue'] });
  const changes = await seal(editor);
  await edit(writer, { [key]: ['visible', 'red'] });
  const seen = await seal(writer);
  if (mode === 'hint') {
    await edit(writer, {}, true);
    seen.push(...await seal(writer));
  }
  await edit(writer, { [key]: ['in transit', 'green'] });
  const delayed = await seal(writer);
  await receive(seen, editor);
  expect((await alternatives(editor)).get(key)).toHaveLength(2);
  if (mode === 'separate') {
    await edit(editor, { [key]: ['offline', 'red'] });
    changes.push(...await seal(editor));
  }
  await edit(editor, { [key]: ['revised', 'red'] });
  const update = await seal(editor);
  if (mode === 'picked') {
    const parts = update.flatMap(row => row.batch.events.filter(event => event.type === 'practice_part'));
    expect(parts.map(part => part.id.slice(0, 3))).toEqual(['p0-', 'p1-']);
  }
  changes.push(...update);
  if (mode === 'picked' || mode === 'separate') {
    await edit(editor, { [key]: ['final', 'red'] });
    changes.push(...await seal(editor));
  }
  await connectSyncProfile('cold');
  for (const profile of [writer, editor, 'cold']) {
    await receive([...changes, ...delayed, ...seen, ...initial], profile);
    const displayed = answer((await local(profile))[0], key);
    if (!Array.isArray(displayed)) throw new Error('Expected two table entries');
    const other = (await alternatives(profile)).get(key) ?? [];
    const values = (slot: number) => [displayed[slot], ...other.flatMap(option =>
      option.slot === slot && Array.isArray(option.answer) ? [option.answer[slot]] : [])].sort();
    expect(values(0)).toEqual(mode === 'picked' || mode === 'separate' ? ['final', 'in transit'] : ['in transit', 'revised']);
    expect(values(1)).toEqual(mode === 'pending' ? ['blue', 'green'] : ['green', 'red']);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['a', 'b'])('keeps a peer edit when %s returns to a previous value offline', async writer => {
  const peer = writer === 'a' ? 'b' : 'a';
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit(peer, { [key]: ['offline', ''] });
  const changes = await seal(peer);
  await edit(writer, { [key]: ['visible', ''] });
  const seen = await seal(writer);
  const delayed = [];
  for (const value of ['first', 'second', 'visible']) {
    await edit(writer, { [key]: [value, ''] });
    delayed.push(...await seal(writer));
  }
  await receive(seen, peer);
  await edit(peer, {}, true);
  changes.push(...await seal(peer));
  await edit(peer, { [key]: ['resolved', ''] });
  changes.push(...await seal(peer));
  await connectSyncProfile('cold');
  for (const profile of [writer, peer, 'cold']) {
    await receive([...changes, ...delayed, ...seen, ...initial], profile);
    const displayed = answer((await local(profile))[0], key);
    const options = (await alternatives(profile)).get(key) ?? [];
    const values = [displayed, ...options.map(choice => choice.answer)];
    expect(values).toContainEqual(['resolved', '']);
    expect(values).not.toContainEqual(['first', '']);
    expect(values).not.toContainEqual(['second', '']);
    expect(values).not.toContainEqual(['offline', '']);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['direct', 'after another cell'])('respects an explicit rewrite of a known conflict in v9 history (%s)', async mode => {
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['other', ''] });
  const other = await seal();
  await edit('b', { [key]: ['first', ''] });
  const first = await seal('b');
  await receive(other);
  expect((await alternatives('b')).size).toBe(1);
  const second = mode === 'direct' ? '' : 'independent';
  if (second) {
    await edit('b', { [key]: ['first', second] });
    first.push(...await seal('b'));
  }
  await edit('b', { [key]: ['revised', second] });
  await receive(other);
  expect((await alternatives('b')).size).toBe(0);
  const resolution = await seal('b');
  const parts = resolution.flatMap(({ batch }) => batch.events.filter(event => event.type === 'practice_part'));
  expect(parts.map(part => part.id.slice(0, 3))).toEqual(['p1-']);
  expect(parts[0].payload.revision[14]).toBe('4');
  await connectSyncProfile('cold');
  for (const profile of ['cold', 'a', 'b']) {
    await receive([...resolution, ...other, ...first, ...initial], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['revised', second]);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it('reindexes all three writers when another offline answer follows a revised sibling', async () => {
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive(initial, profile);
  await edit('a', { [key]: ['first', ''] });
  const first = await seal();
  await edit('a', { [key]: ['revised', ''] });
  await edit('b', { [key]: ['offline', ''] });
  await edit('c', { [key]: ['other', 'independent'] });
  const other = await seal('c');
  await receive(other, 'a');
  const revision = await seal();
  await receive([...first, ...revision, ...other], 'b');
  const offline = await seal('b');
  const history = [...offline, ...revision, ...other, ...first, ...initial];
  await connectSyncProfile('cold');
  for (const profile of ['b', 'a', 'c', 'cold']) {
    await receive(history, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['offline', 'independent']);
    expect((await alternatives(profile)).get(key)?.map(row => row.answer).sort()).toEqual([['other', ''], ['revised', '']]);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each([
  ...['cab', 'cba', 'acb', 'abc', 'bac', 'bca'].map(order => [order, 'live']),
  ['cab', 'paused'], ['cab', 'zip'],
])('keeps only the unseen third answer during resolution (%s, %s)', async (order, mode) => {
  const [writer, known, late] = order;
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const initial = await seal();
  await connectSyncProfile('c');
  for (const profile of ['b', 'c']) await receive(initial, profile);
  const history = [...initial];
  for (const profile of [writer, known, late]) {
    await edit(profile, { [key]: [profile, ''] });
    const update = await seal(profile);
    history.push(...update);
    if (profile === writer) continue;
    await receive(update, writer);
    if (profile === known) {
      const other = writer > known ? known : writer;
      expect((await alternatives(writer)).get(key)).toEqual([{ slot: 0, answer: [other, ''] }]);
      await edit(writer, { [key]: ['resolved', ''] });
      if (mode !== 'live') await stopSyncUpload(writer, scope);
    }
  }
  const expected = [{ slot: 0, answer: [late, ''] }];
  expect((await alternatives(writer)).get(key)).toEqual(expected);
  const publisher = mode === 'zip' ? await importBackup(await inspectBackup(await exportBackup(writer)), 1) : writer;
  if (mode !== 'live') await allowSyncUpload(publisher, scope, summary);
  if (mode === 'zip') await receive(history, publisher);
  const resolution = await seal(publisher);
  expect(resolution.flatMap(row => row.batch.events).map(event => event.id.slice(0, 3))).toEqual(mode === 'zip' ? ['p0-', 'p1-'] : ['p1-']);
  history.push(...resolution);
  await connectSyncProfile('cold');
  const profiles = [publisher, known, late, 'cold'];
  for (const profile of profiles) {
    await receive([...history].reverse(), profile);
    await receive(history, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['resolved', '']);
    expect((await alternatives(profile)).get(key)).toEqual(expected);
    expect(await seal(profile)).toEqual([]);
  }
  await edit(publisher, { [key]: ['final', ''] });
  const final = await seal(publisher);
  await connectSyncProfile('fresh');
  for (const profile of [...profiles, 'fresh']) {
    await receive([...final, ...history], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['final', '']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['together', 'separate'])('compares late edits cell by cell when two more devices arrive %s', async mode => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  for (const profile of ['c', 'd']) await connectSyncProfile(profile);
  for (const profile of ['b', 'c', 'd']) await receive(initial, profile);
  await edit('c', { [key]: ['c', 'c'] });
  const c = await seal('c');
  await edit('a', { [key]: ['a', 'a'] });
  const a = await seal();
  await receive(a, 'c');
  await edit('c', { [key]: ['resolved', 'fixed'] });
  await edit('b', { [key]: ['a', 'b'] });
  const b = await seal('b');
  await edit('d', { [key]: ['d', 'd'] });
  const d = await seal('d');
  if (mode === 'separate') {
    await receive(b, 'c');
    expect((await alternatives('c')).get(key)).toEqual([{ slot: 1, answer: ['', 'b'] }]);
    await receive(d, 'c');
  } else await receive([...d, ...b], 'c');
  const history = [...await seal('c'), ...d, ...b, ...a, ...c, ...initial];
  await connectSyncProfile('cold');
  for (const profile of ['c', 'a', 'b', 'd', 'cold']) {
    await receive(history, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['resolved', 'fixed']);
    const choices = (await alternatives(profile)).get(key);
    expect(choices).toHaveLength(3);
    expect(choices).toEqual(expect.arrayContaining([
      { slot: 0, answer: ['d', ''] }, { slot: 1, answer: ['', 'b'] }, { slot: 1, answer: ['', 'd'] },
    ]));
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['agreed', 'reverted'])('does not resurrect an earlier answer when offline siblings %s', async mode => {
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  await edit('a', { [key]: ['start', ''] });
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['first', ''] });
  const first = await seal();
  await edit('a', { [key]: ['revised', ''] });
  await edit('b', { [key]: ['revised', ''] });
  const other = await seal('b');
  if (mode === 'reverted') {
    await edit('b', { [key]: ['start', ''] });
    other.push(...await seal('b'));
  }
  await receive(other, 'a');
  expect((await alternatives('a')).size).toBe(0);
  const revision = await seal();
  await connectSyncProfile('cold');
  for (const profile of ['a', 'b', 'cold']) {
    await receive([...revision, ...other, ...first, ...initial], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['revised', '']);
    expect((await alternatives(profile)).size).toBe(0);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['together', 'late parent', 'cached'])('keeps only the last competing draft before an offline merge (%s)', async mode => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('b', { [key]: ['offline', ''] });
  await edit('a', { [key]: ['first', ''] });
  const earlier = await seal();
  await edit('a', { [key]: ['revised', 'independent'] });
  const later = await seal();
  if (mode === 'late parent') {
    await receive(later, 'b');
    await receive(earlier, 'b');
  } else await receive([...earlier, ...later], 'b');
  const queued = await seal('b');
  await receive(queued, 'a');
  await connectSyncProfile('cold');
  await receive([...queued, ...later, ...earlier, ...initial], 'cold');
  if (mode === 'cached') {
    // An older client cached a complete view with no alternatives.
    for (const profile of ['a', 'cold']) {
      const base = practiceBaseKey(profile, first.id);
      await settings.put({ key: base, value: (await settings.get(base))!.value });
      await settings.put({ key: draftChoiceKey(profile, first.id), value: '[]' });
    }
    await edit('a', { [key]: ['resolved', 'independent'] });
    await receive([], 'a');
    expect((await alternatives('a')).size).toBe(0);
    await receive([], 'cold');
  }
  for (const profile of ['b', 'a', 'cold']) {
    if (mode === 'cached' && profile === 'a') continue;
    expect(answer((await local(profile))[0], key)).toEqual(['offline', 'independent']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['revised', ''] }]);
    expect(await seal(profile)).toEqual([]);
  }
});

it('keeps an offline fork when its peer was still revising the cell on a different parent', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('b', { [key]: ['offline', ''] });
  const updates = [];
  for (const value of ['first', 'second', 'last']) {
    await edit('a', { [key]: [value, ''] });
    const page = await seal();
    updates.push(...page);
    await receive(page, 'b');
  }
  const queued = await seal('b');
  await receive(queued, 'a');
  await connectSyncProfile('cold');
  await receive([...initial, ...updates, ...queued], 'cold');
  for (const profile of ['a', 'b', 'cold']) {
    expect(answer((await local(profile))[0], key)).toEqual(['last', '']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['offline', ''] }]);
  }
  for (const author of ['a', 'b']) {
    await edit(author, {}, true);
    const hint = await seal(author);
    await receive(hint, author === 'a' ? 'b' : 'a');
    await receive(hint, 'cold');
    expect((await alternatives('cold')).get(key)).toEqual([{ slot: 0, answer: ['offline', ''] }]);
  }
});

it('does not offer a rival draft that was reverted to the shared starting value', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  await edit('a', { [key]: ['start', ''] });
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['temporary', ''] });
  const earlier = await seal();
  await edit('a', { [key]: ['start', ''] });
  const later = await seal();
  await edit('b', {}, true);
  const hint = await seal('b');
  await edit('b', { [key]: ['B', ''] });
  const b = await seal('b');
  await connectSyncProfile('cold');
  await receive([...initial, ...earlier, ...later, ...hint, ...b], 'cold');
  expect(answer((await local('cold'))[0], key)).toEqual(['B', '']);
  expect((await alternatives('cold')).size).toBe(0);
});

it.each(['successive', 'concurrent'])('keeps a disputed cell through %s hints, then respects a rewrite and reversal', async mode => {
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
  const history = [...initial, ...a, ...b];
  for (const authors of mode === 'concurrent' ? ['ab', 'a'] : ['a', 'b', 'a']) {
    const update = [];
    for (const author of authors) {
      await edit(author, {}, true);
      update.push(...await seal(author));
    }
    history.push(...update);
    await receive(update, 'a');
    await receive(update, 'b');
  }
  await connectSyncProfile('cold');
  await receive(history, 'cold');
  for (const profile of ['a', 'b', 'cold']) {
    expect(answer((await local(profile))[0], key)).toEqual(['B', '']);
    expect((await alternatives(profile)).get(key)).toEqual([{ slot: 0, answer: ['A', ''] }]);
  }
  for (const value of ['replaced', 'B']) {
    await edit('b', { [key]: [value, ''] });
    const update = await seal('b');
    history.push(...update);
    await receive(update, 'a');
    expect((await alternatives('a')).size).toBe(0);
  }
  await connectSyncProfile('fresh');
  await receive(history, 'fresh');
  expect((await alternatives('fresh')).size).toBe(0);
});

it.each(['hint', 'other cell', 'same cell'])('respects an unsealed resolution when a peer sends a change (%s)', async change => {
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
  expect((await alternatives('a')).size).toBe(1);
  await edit('a', { [key]: ['resolved', ''] });
  expect((await alternatives('a')).size).toBe(0);
  if (change === 'hint') await edit('b', {}, true);
  else await edit('b', { [key]: change === 'other cell' ? ['B', 'other'] : ['new', ''] });
  const update = await seal('b');
  await receive(update, 'a');
  const expected = change === 'same cell' ? [{ slot: 0, answer: ['new', ''] }] : [];
  expect((await alternatives('a')).get(key) ?? []).toEqual(expected);
  const resolved = await seal('a');
  await connectSyncProfile('cold');
  await receive([...initial, ...a, ...b, ...update, ...resolved], 'cold');
  expect(answer((await local('cold'))[0], key)).toEqual(['resolved', change === 'other cell' ? 'other' : '']);
  expect((await alternatives('cold')).get(key) ?? []).toEqual(expected);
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
  await select('b');
  await resume?.();
  if (reason === 'off') await allowSyncUpload('b', scope, summary);
  const expected = [{ slot: 0, answer: ['peer', ''] }];
  expect((await alternatives('b')).get(key)).toEqual(expected);
  if (reason !== 'inactive') await receive([...initial, ...peer], 'b');
  const update = await seal('b');
  await connectSyncProfile('cold');
  for (const profile of ['a', 'b', 'cold']) {
    await receive([...initial, ...peer, ...update], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['mine', 'peer second']);
    expect((await alternatives(profile)).get(key)).toEqual(expected);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['keep', 'take', 'rewrite'])('preserves only unresolved choices over two sync pauses (%s)', async action => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['peer', 'first'] });
  const peer = await seal();
  await edit('b', { [key]: ['mine', ''] });
  await stopSyncUpload('b', scope);
  await receive(peer, 'b');
  await allowSyncUpload('b', scope, summary);
  await edit('a', { [key]: ['peer', 'second'] });
  const second = await seal();
  await select('b');
  await stopSyncUpload('b', scope);
  await receive(second, 'b');
  await receive(peer, 'b');
  expect(answer((await local('b'))[0], key)).toEqual(['mine', 'second']);
  const expected = [{ slot: 0, answer: ['peer', ''] }];
  expect((await alternatives('b')).get(key)).toEqual(expected);
  const selected = action === 'keep' ? 'mine' : action === 'take' ? 'peer' : 'new';
  await edit('b', { [key]: [selected, 'local second'] });
  expect((await alternatives('b')).get(key)).toEqual(action === 'keep' ? expected : undefined);
  expect(await syncEvents.where('profileId').equals('b').filter(event => event.deviceId === 'b' && event.type === 'practice_part').count()).toBe(0);
  await allowSyncUpload('b', scope, summary);
  const update = await seal('b');
  await connectSyncProfile('cold');
  for (const profile of ['a', 'b', 'cold']) {
    await receive([...update, ...second, ...peer, ...initial], profile);
    expect(answer((await local(profile))[0], key)).toEqual([selected, 'local second']);
    expect((await alternatives(profile)).get(key)).toEqual(action === 'keep' ? expected : undefined);
    expect(await seal(profile)).toEqual([]);
  }
});

it('does not publish a downloaded third-party choice as an offline edit', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await connectSyncProfile('c');
  await receive(initial, 'c');
  await edit('a', { [key]: ['peer', 'second'] });
  const peer = await seal();
  await edit('c', { [key]: ['', 'third'] });
  const third = await seal('c');
  await edit('b', { [key]: ['mine', ''] });
  await stopSyncUpload('b', scope);
  await receive(peer, 'b');
  await receive(third, 'b');
  await allowSyncUpload('b', scope, summary);
  const update = await seal('b');
  const drafts = update.flatMap(row => row.batch.events.flatMap(event =>
    event.type === 'practice_part' && event.payload.kind === 'progress' ? [JSON.parse(event.payload.text).workspace.drafts[key]] : []));
  expect(drafts).toEqual([['mine', '']]);
  await connectSyncProfile('cold');
  for (const profile of ['a', 'b', 'c', 'cold']) {
    await receive([...update, ...initial, ...peer, ...third], profile);
    expect(answer((await local(profile))[0], key)).toEqual(['mine', 'third']);
    expect((await alternatives(profile)).get(key)).toEqual(expect.arrayContaining([
      { slot: 0, answer: ['peer', ''] }, { slot: 1, answer: ['', 'second'] },
    ]));
    expect(await seal(profile)).toEqual([]);
  }
});

it.each(['split', 'reverse', 'twice', 'resolve one', 'rewrite', 'damaged', 'legacy', 'recovery'])('recovers a paused fork from a ZIP (%s)', async mode => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['peer', 'second'] });
  const peer = await seal();
  await edit('b', { [key]: ['mine', mode === 'resolve one' ? 'local' : ''] });
  await stopSyncUpload('b', scope);
  await receive(peer, 'b');
  const recovery = mode === 'recovery';
  const bytes = await exportBackup('b', undefined, { recovery });
  const start = Buffer.from(bytes).indexOf('Lingfern forks ');
  if (recovery) expect(start).toBe(-1);
  else expect(start).toBeGreaterThan(0);
  if (mode === 'damaged') bytes[start + 'Lingfern forks '.length] ^= 1;
  let archive = await inspectBackup(mode === 'legacy' || recovery ? zipSync(unzipSync(bytes)) : bytes);
  const supported = mode !== 'legacy' && mode !== 'damaged';
  expect(archive.practiceForks?.size ?? 0).toBe(Number(supported));
  expect(JSON.stringify([...(archive.practiceForks?.values() ?? [])])).not.toMatch(/mine|peer|second/);
  if (mode === 'twice') {
    const guest = await importBackup(archive);
    await edit(guest, { [key]: ['mine', 'modified'] });
    archive = await inspectBackup(await exportBackup(guest));
  }
  const writer = await importBackup(archive, 1);
  await allowSyncUpload(writer, scope, summary);
  expect((await alternatives(writer)).size).toBe(Number(recovery));
  if (mode === 'split' || mode === 'reverse') {
    await receive(mode === 'split' ? initial : peer, writer);
    expect(await seal(writer)).toEqual([]);
  }
  if (mode === 'resolve one') await edit(writer, { [key]: ['peer', 'local'] });
  if (mode === 'rewrite') await edit(writer, { [key]: ['new', 'second'] });
  await receive([...initial, ...peer], writer);
  const update = await seal(writer);
  if (mode === 'legacy') {
    // With all references stripped, hold this draft until a new edit confirms it.
    expect(update).toEqual([]);
    expect(answer((await local(writer))[0], key)).toEqual(['mine', 'second']);
    expect(answer((await local('a'))[0], key)).toEqual(['peer', 'second']);
    await edit(writer, { [key]: ['new', 'second'] });
    update.push(...await seal(writer));
  }
  const expected = mode === 'resolve one' ? ['peer', 'local']
    : [mode === 'rewrite' || mode === 'legacy' ? 'new' : 'mine', mode === 'twice' ? 'modified' : 'second'];
  const choices = mode === 'resolve one' ? [{ slot: 1, answer: ['', 'second'] }]
    : supported && mode !== 'rewrite' ? [{ slot: 0, answer: ['peer', ''] }] : undefined;
  await connectSyncProfile('cold');
  for (const profile of [writer, 'a', 'cold']) {
    await receive([...initial, ...peer, ...update], profile);
    expect(answer((await local(profile))[0], key)).toEqual(expected);
    expect((await alternatives(profile)).get(key)).toEqual(choices);
    expect(await seal(profile)).toEqual([]);
  }
});

it.each([
  ['pending', 'b'], ['merged', 'c'], ['delayed', 'c'],
])('keeps a resolved three-device draft settled after a %s handoff', async (mode, writer) => {
  await connectSyncProfile('c');
  const source = await createSession(reading, 'a');
  const key = questions(source.lesson)[0].question.id;
  const batches = await seal();
  await receive(batches);
  await receive(batches, 'c');
  async function change(profile: string, first: string, second: string, publish = true) {
    await edit(profile, { [key]: [first, second] });
    if (publish) batches.push(...await seal(profile));
  }
  if (mode === 'pending') {
    await change('b', 'A', '');
    await change('b', 'A', 'B');
    await change('b', 'C', 'B', false);
    await change('a', '', 'D');
    await change('b', 'E', 'B', false);
    await change('c', '', 'F', false);
    await change('a', 'G', 'D');
  } else if (mode === 'merged') {
    await change('c', 'A', '');
    await change('a', 'B', '');
    await receive(batches, 'c');
    await change('c', 'A', 'C');
    await change('b', '', 'D', false);
    await change('c', 'E', 'C', false);
    await receive(batches, 'a');
    await change('a', 'A', 'F');
    await change('b', '', 'G', false);
  } else {
    await change('b', '', 'A');
    await change('a', 'B', '');
    await receive(batches, 'a');
    await change('a', 'B', 'C');
    await change('b', 'D', 'A');
    await change('c', 'G', '', false);
    await receive(batches, 'a');
    await change('a', 'D', 'H');
  }
  for (const profile of ['a', 'b', 'c']) {
    await receive(batches, profile);
    batches.push(...await seal(profile));
  }
  await receive(batches, writer);
  expect((await alternatives(writer)).has(key)).toBe(true);
  await change(writer, 'explicit', 'choice');
  await connectSyncProfile('cold');
  for (const profile of [writer, 'cold']) {
    await receive(batches, profile);
    expect(answer((await local(profile))[0], key)).toEqual(['explicit', 'choice']);
    expect((await alternatives(profile)).size).toBe(0);
  }
});

it('does not block later saves if a deferred parent is no longer available', async () => {
  const first = await createSession(reading, 'a');
  const key = questions(first.lesson)[0].question.id;
  const initial = await seal();
  await receive(initial);
  await edit('a', { [key]: ['peer', ''] });
  const peer = await seal();
  await edit('b', { [key]: ['mine', ''] });
  await stopSyncUpload('b', scope);
  await receive(peer, 'b');
  const cached = (await settings.get(practiceBaseKey('b', first.id)))!;
  const migrated = { ...cached, deferred: { parent: '0'.repeat(32), unseen: false } };
  await settings.put(migrated);
  await allowSyncUpload('b', scope, summary);
  await edit('b', { [key]: ['mine', 'new'] });
  const update = await seal('b');
  await receive(update, 'a');
  expect(answer((await local('a'))[0], key)).toEqual(['mine', 'new']);
  expect(await seal('b')).toEqual([]);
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
