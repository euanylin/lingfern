import { beforeEach, expect, it, vi } from 'vitest';
import { assertCurrentChat, chatHistory, chatPrefix, chatQueueKey, isChatRemoved, readChats, removeChat, saveChat, type ChatScope, type Conversation } from '../src/data/assistantChats';
import { prepareChatUploads } from '../src/data/assistantSync';
import { profiles, saveSetting, settings, syncClocks, syncEvents } from '../src/data/db';
import { allowSyncUpload, readSyncConsent, uploadSyncBatch, stopSyncUpload } from '../src/data/syncClient';
import { syncConflictReport, confirmSyncBatch, nextSyncUpload, pendingSyncBatch, receiveSyncBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { applyWritingSync, prepareWritingUploads, queueWriting } from '../src/data/writingSync';
import { writingSyncFits, writingSyncLimit } from '../src/shared/writing';
import { copyProfileForAccount } from '../src/data/syncAccount';
import { purgeWriting, readWritingDocument, saveWriting, saveWritingEdits, writingHistory } from '../src/data/writing';
import { findSavedTree, readLookupHistory, recordLookup, recordTree, removeLookup } from '../src/data/lookupHistory';
import { finishTreeChat, readTreeDraft, readTreeWorks, restoreTreeChats, saveTreeDraft } from '../src/data/treeDraft';
import { drawTree } from '../src/shared/tree';
import { commitGarden, readGarden } from '../src/data/garden';
import { cat } from '../src/growth/cat';
import { drainUploads, receiveBatches as receive, resetSyncProfiles, scope, select, summary } from './fixtures/profile-sync';

const writing: ChatScope = { profileId: 'a', area: 'writing' };
const sample = (): Conversation => ({ id: crypto.randomUUID(), updated: 1,
  messages: [{ role: 'user', content: 'Private synthetic question' }, { role: 'assistant', content: 'Synthetic reply' }] });

beforeEach(() => resetSyncProfiles());

async function stage(profile = 'a') {
  await prepareChatUploads(profile, (await readSyncConsent(profile))!.id);
}

async function seal(profile = 'a') {
  await stage(profile);
  return drainUploads(profile);
}

it('rejects delayed replies to cleared local threads without publishing the deletion or blocking another profile', async () => {
  await stopSyncUpload('a', scope);
  const chat = sample(), draft = sample(), fresh = sample();
  await saveChat(writing, chat);
  await removeChat(writing, chat.id);
  await removeChat(writing, draft.id);
  for (const prior of [chat, draft]) {
    await expect(saveChat(writing, { ...prior, updated: 2 }, prior)).rejects.toThrow('CHAT_REMOVED');
    expect(await isChatRemoved(writing, prior.id)).toBe(true);
    expect(await settings.get(chatPrefix(writing) + prior.id)).toBeUndefined();
  }
  expect((await chatHistory(writing)).removed).toEqual(new Set([chat.id, draft.id]));
  expect(await isChatRemoved({ ...writing, profileId: 'b' }, chat.id)).toBe(false);
  expect(JSON.stringify((await inspectBackup(await exportBackup('a'))).records)).not.toContain(chat.id);
  await saveChat(writing, fresh, fresh);
  await allowSyncUpload('a', scope, summary);
  const rows = await seal();
  expect(JSON.stringify(rows)).not.toContain(chat.id);
  await receive(rows);
  expect(await readChats({ ...writing, profileId: 'b' })).toEqual([fresh]);
});

it('checks the exact prior revision in the write transaction, including same-time concurrent replies', async () => {
  const chat = sample();
  await saveChat(writing, chat);
  const updates = [1, 2].map(proposalCount => ({ ...chat, messages: [chat.messages[0], { ...chat.messages[1], proposalCount }] }));
  const results = await Promise.allSettled(updates.map(next => saveChat(writing, next, chat)));
  expect(results.filter(item => item.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(item => item.status === 'rejected')?.reason).toEqual(new Error('CHAT_CHANGED'));
  const [saved] = await readChats(writing);
  expect(saved).toEqual(updates[results.findIndex(item => item.status === 'fulfilled')]);
  await saveChat(writing, { ...saved, updated: 2 }, saved);
});

it.each([1, 0])('rejects stale resets despite peer clock skew (updated %s)', async updated => {
  const chat = sample(), peer = { ...writing, profileId: 'b' };
  await saveChat(writing, chat);
  await receive(await seal());
  await select('b');
  const next = { ...chat, updated, messages: [chat.messages[0], { ...chat.messages[1], content: 'Regenerated' }] };
  await saveChat(peer, next, chat);
  await receive(await seal('b'), 'a');
  await expect(removeChat(writing, next.id, next)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await select('a');
  await expect(removeChat(writing, chat.id, chat)).rejects.toThrow('CHAT_CHANGED');
  await expect(assertCurrentChat(writing, chat)).rejects.toThrow('CHAT_CHANGED');
  await assertCurrentChat(writing, next);
  await removeChat(writing, next.id, next);
  await expect(assertCurrentChat(writing, next)).rejects.toThrow('CHAT_REMOVED');
});

it('protects the document and its undo history when an edit outlives the conversation', async () => {
  const content = { title: 'Original', folder: '', markdown: 'Keep', deleted: false };
  const doc = await saveWriting('a', crypto.randomUUID(), undefined, content);
  const target = { ...writing, target: doc.id }, chat = sample(), next = { ...chat, updated: 2 };
  const edits = [{ id: doc.id, expected: doc.revision, content: { ...content, markdown: 'Late change' } }];
  await saveChat(target, chat);
  await saveChat(target, next, chat);
  await expect(saveWritingEdits('a', edits, undefined, { target: doc.id, previous: chat })).rejects.toThrow('CHAT_CHANGED');
  await removeChat(target, chat.id);
  await expect(saveWritingEdits('a', edits, undefined, { target: doc.id, previous: next })).rejects.toThrow('CHAT_REMOVED');
  expect(await readWritingDocument('a', doc.id)).toEqual(doc);
  expect(await writingHistory('a', doc.id)).toEqual([]);
  const fresh = sample();
  await saveChat(target, fresh);
  await saveWritingEdits('a', edits, undefined, { target: doc.id, previous: fresh });
  expect(await writingHistory('a', doc.id)).toEqual([doc]);
});

it('checks the last complete peer revision and its deletion even with a queued local copy', async () => {
  const chat = sample(), peer = { ...writing, profileId: 'b' };
  await saveChat(writing, chat);
  await receive(await seal());
  await select('b');
  const next = { ...chat, messages: [...chat.messages, { role: 'assistant' as const, content: 'Peer'.repeat(100_000) }] };
  await saveChat(peer, next, chat);
  const pages = await seal('b');
  expect(pages.length).toBeGreaterThan(1);
  await receive(pages.slice(-1), 'a');
  await expect(saveChat(writing, { ...chat, updated: 2 }, next)).rejects.toThrow('CHAT_CHANGED');
  await receive(pages, 'a');
  await expect(saveChat(writing, { ...chat, updated: 2 }, chat)).rejects.toThrow('CHAT_CHANGED');
  expect(await readChats(writing)).toEqual([next]);
  await saveChat(writing, { ...next, updated: 2 }, next);
  await removeChat(peer, chat.id);
  await receive(await seal('b'), 'a');
  expect(await isChatRemoved(writing, chat.id)).toBe(true);
  await expect(saveChat(writing, chat)).rejects.toThrow('CHAT_REMOVED');
});

it('reads only the latest matching fragments for a complete follow-up', async () => {
  const chat = sample(), unrelated = sample();
  await saveChat(writing, chat);
  await saveChat(writing, unrelated);
  await seal();
  const next = { ...chat, messages: [{ role: 'assistant' as const, content: 'Replacement' }] };
  await saveChat(writing, next, chat);
  const pages = await seal();
  const parts = pages.flatMap(page => page.batch.events).filter(row => row.type === 'assistant_part');
  const read = vi.spyOn(syncEvents, 'bulkGet');
  try {
    expect(await isChatRemoved(writing, chat.id)).toBe(false);
    expect(read).not.toHaveBeenCalled();
    await assertCurrentChat(writing, next);
    expect(read.mock.calls.flatMap(([keys]) => keys)).toEqual(parts.map(row => ['a', row.id]));
  } finally { read.mockRestore(); }
});

it('drops cleared tree conversations from late board edits and checkpoints, including unnamed guest works', async () => {
  const profileId = 'guest';
  await profiles.add({ id: profileId, name: 'Guest', createdAt: new Date().toISOString() });
  await select(profileId);
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample();
  const draft = { workId: crypto.randomUUID(), source: 'Birds sing', diagram, form: 'constituency' as const, generated: false,
    chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  const other = { ...draft, workId: crypto.randomUUID(), chatId: undefined };
  await saveTreeDraft(profileId, draft, [other]);
  for (const work of [draft, other]) {
    const scope = { profileId, area: 'tree' as const, target: work.workId };
    await removeChat(scope, work.chatId ?? work.workId);
  }
  const stale = { ...draft };
  await restoreTreeChats(profileId, [stale]);
  expect(stale.chat).toBeUndefined();
  const snapshotId = await recordTree(profileId, 'Birds', diagram);
  await saveTreeDraft(profileId, { ...draft, snapshotId, title: 'Birds', source: 'Edited' }, [other]);
  const active = await readTreeDraft(profileId);
  expect(active?.source).toBe('Edited');
  expect(active?.chat).toBeUndefined();
  expect(active?.chatId).not.toBe(chat.id);
  expect((await readTreeWorks(profileId))[0].chat).toBeUndefined();
  const copied = await copyProfileForAccount(profileId, 1);
  expect(await readChats({ profileId: copied, area: 'tree', target: crypto.randomUUID(), snapshotId })).toEqual([]);
});

it('prevents a peer-cleared tree chat from being reattached when a local work is saved under a new name', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample(), archived = sample();
  const snapshotId = await recordTree('a', 'Birds', diagram), workId = crypto.randomUUID();
  const draft = { workId, snapshotId, title: 'Birds', source: 'Birds sing', diagram, form: 'constituency' as const,
    generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  const tree = { profileId: 'a', area: 'tree' as const, target: workId, snapshotId };
  await saveTreeDraft('a', draft);
  await saveChat(tree, archived);
  await receive(await seal());
  await saveChat(tree, { ...archived, updated: 2 });
  await select('b');
  const peer = { ...tree, profileId: 'b', target: crypto.randomUUID() };
  await removeChat(peer, chat.id);
  await removeChat(peer, archived.id);
  await receive(await seal('b'), 'a');
  await select('a');
  const renamed = { ...tree, snapshotId: await recordTree('a', 'New name', diagram) };
  await saveTreeDraft('a', { ...draft, title: 'New name', snapshotId: renamed.snapshotId });
  expect((await readTreeDraft('a'))?.chat).toBeUndefined();
  expect(await readChats(renamed)).toEqual([]);
  await expect(saveChat(renamed, archived)).rejects.toThrow('CHAT_REMOVED');
  expect(JSON.stringify(await seal())).not.toContain('Private synthetic question');
});

it('remembers the original snapshot when a restored tree is renamed before its first local upload', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample();
  const snapshotId = await recordTree('a', 'Birds', diagram);
  const original: ChatScope = { profileId: 'a', area: 'tree', target: snapshotId, snapshotId };
  await saveChat(original, chat);
  await receive(await seal());
  await select('b');
  const draft = { workId: crypto.randomUUID(), snapshotId, title: 'Birds', source: 'Birds sing',
    diagram, form: 'constituency' as const, generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  await saveTreeDraft('b', draft);
  await select('a');
  await removeChat(original, chat.id);
  await receive(await seal());
  await select('b');
  const renamed = { ...draft, title: 'New name', snapshotId: await recordTree('b', 'New name', diagram) };
  await saveTreeDraft('b', renamed);
  await saveTreeDraft('b', { ...renamed, source: 'Later edit' });
  expect((await readTreeDraft('b'))?.chat).toBeUndefined();
  expect(JSON.stringify(await seal('b'))).not.toContain('Private synthetic question');
});

it('keeps a fresh conversation when a delayed board edit still holds the deleted thread', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample(), fresh = sample();
  const draft = { workId: crypto.randomUUID(), source: 'Birds sing', diagram, form: 'constituency' as const, generated: false,
    chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  await saveTreeDraft('a', draft);
  await removeChat({ profileId: 'a', area: 'tree', target: draft.workId }, chat.id);
  await saveTreeDraft('a', { ...draft, chatId: fresh.id, chat: fresh.messages });
  await saveTreeDraft('a', { ...draft, source: 'Edited' });
  expect(await readTreeDraft('a')).toMatchObject({ source: 'Edited', chatId: fresh.id, chat: fresh.messages });
  const other = { ...draft, workId: crypto.randomUUID(), chat: undefined };
  await saveTreeDraft('a', other, [draft]);
  expect((await readTreeWorks('a'))[0]).toMatchObject({ chatId: fresh.id, chat: fresh.messages });
});

it.each([1, 0])('archives a tree without republishing a stale conversation (peer time %s)', async updated => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample();
  const snapshotId = await recordTree('a', 'Birds', diagram), workId = crypto.randomUUID();
  const local = { profileId: 'a', area: 'tree' as const, target: workId, snapshotId };
  const peer = { ...local, profileId: 'b', target: snapshotId };
  const draft = { workId, snapshotId, title: 'Birds', source: 'Birds sing', diagram, form: 'constituency' as const,
    generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  const cursor = {};
  await saveTreeDraft('a', draft, [], undefined, undefined, undefined, cursor);
  await receive(await seal());
  await select('b');
  const next = { ...chat, updated, messages: [chat.messages[0], { ...chat.messages[1], content: 'Peer revision' }] };
  await saveChat(peer, next, chat);
  await receive(await seal('b'), 'a');
  await select('a');
  expect((await chatHistory(local, chat)).current).toEqual(next);
  await expect(finishTreeChat(local, chat, cursor, 'clear')).rejects.toThrow('CHAT_CHANGED');
  await finishTreeChat(local, chat, cursor, 'archive');
  await saveTreeDraft('a', { ...draft, chat: [], chatId: crypto.randomUUID() }, [], undefined, undefined, undefined, cursor);
  expect(await readChats(local)).toEqual([next]);
  expect(await seal()).toEqual([]);
  await finishTreeChat(local, next, cursor, 'clear');
  expect(await readChats(local)).toEqual([]);
});

it('allows a reset of an unarchived reply but protects the newer board in another tab', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample(), workId = crypto.randomUUID();
  const local = { profileId: 'a', area: 'tree' as const, target: workId };
  const reply = { ...chat, messages: [...chat.messages, { role: 'user' as const, content: 'Unarchived reply' }] };
  await saveChat(local, chat);
  const cursor = {};
  await saveTreeDraft('a', { workId, source: 'Birds sing', diagram, form: 'constituency', generated: false,
    chatId: chat.id, chat: reply.messages, chatUpdated: chat.updated }, [], undefined, undefined, undefined, cursor);
  await expect(finishTreeChat(local, chat, cursor, 'clear')).rejects.toThrow('CHAT_CHANGED');
  expect((await chatHistory(local, reply)).current).toEqual(reply);
  await finishTreeChat(local, reply, cursor, 'clear');
  expect(await isChatRemoved(local, chat.id)).toBe(true);
});

it.each(['archive', 'clear'] as const)('protects an offline tree when another tab tries to %s an old reply', async action => {
  await stopSyncUpload('a', scope);
  const chat = sample(), workId = crypto.randomUUID(), diagram = drawTree('[S [NP Birds] [VP sing]]');
  const local = { profileId: 'a', area: 'tree' as const, target: workId };
  const draft = { workId, source: 'Birds sing', diagram, form: 'constituency' as const, generated: false,
    chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  const first = {}, second = {};
  await saveTreeDraft('a', draft, [], undefined, undefined, undefined, first);
  await readTreeDraft('a', undefined, second);
  const next = { ...chat, messages: [...chat.messages, { role: 'assistant' as const, content: 'Another tab' }] };
  await saveTreeDraft('a', { ...draft, chat: next.messages }, [], undefined, undefined, undefined, second);
  await finishTreeChat(local, next, second, 'archive');
  await saveTreeDraft('a', { ...draft, chat: [], chatId: crypto.randomUUID() }, [], undefined, undefined, undefined, second);
  await expect(finishTreeChat(local, chat, first, action, chat)).rejects.toThrow('TREE_DRAFT_CHANGED');
  expect(await readChats(local)).toEqual([next]);
  expect(await syncEvents.count()).toBe(0);
  await removeChat(local, next.id, next);
  expect(await readChats(local)).toEqual([]);
});

it('does not republish a previously received tree thread, even on its first local archive', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample();
  const snapshotId = await recordTree('a', 'Birds', diagram);
  const origin = { profileId: 'a', area: 'tree' as const, target: snapshotId, snapshotId };
  const peer = { ...origin, profileId: 'b', target: crypto.randomUUID() };
  await saveChat(origin, chat);
  await receive(await seal());
  const next = { ...chat, messages: [...chat.messages, { role: 'user' as const, content: 'Follow up' }] };
  await saveChat(origin, next, chat);
  await receive(await seal());
  await select('b');
  await saveTreeDraft('b', { workId: peer.target, snapshotId, title: 'Birds', source: 'Birds sing',
    diagram, form: 'constituency', generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated });
  expect(await seal('b')).toEqual([]);
  await saveChat(peer, chat);
  expect(await readChats(peer)).toEqual([next]);
  expect(await seal('b')).toEqual([]);
});

it('retains unpublished tree archives locally and queues them once for each new snapshot', async () => {
  await stopSyncUpload('a', scope);
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample(), workId = crypto.randomUUID();
  const local = { profileId: 'a', area: 'tree' as const, target: workId };
  await saveChat(local, chat);
  await saveChat(local, chat);
  expect(await readChats(local)).toEqual([chat]);
  await allowSyncUpload('a', scope, summary);
  for (const title of ['Birds', 'Renamed']) {
    const snapshotId = await recordTree('a', title, diagram);
    await saveTreeDraft('a', { workId, snapshotId, title, source: 'Birds sing', diagram, form: 'constituency', generated: false });
    const rows = await seal();
    expect(rows.flatMap(row => row.batch.events).filter(event => event.type === 'assistant_chat')).toHaveLength(1);
    await receive(rows);
    expect(await readChats({ ...local, profileId: 'b', snapshotId })).toEqual([chat]);
    expect(await seal()).toEqual([]);
  }
});

it.each([1, 0])('preserves and queues local tree edits across same-time peer updates (updated %s)', async updated => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]'), chat = sample();
  const snapshotId = await recordTree('a', 'Birds', diagram);
  const draft = { workId: crypto.randomUUID(), snapshotId, title: 'Birds', source: 'Birds sing',
    diagram, form: 'constituency' as const, generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  await saveTreeDraft('a', draft);
  await receive(await seal());
  const local = { ...draft, chatUpdated: updated, chat: [{ role: 'assistant' as const, content: 'New local reply' }] };
  await saveTreeDraft('a', local);
  const peer = { profileId: 'b', area: 'tree' as const, target: snapshotId, snapshotId };
  await select('b');
  await saveChat(peer, { ...chat, updated, messages: [{ role: 'assistant', content: 'Different peer reply' }] }, chat);
  const remote = await seal('b');
  expect(JSON.stringify(remote)).toContain('Different peer reply');
  await receive(remote, 'a');
  await select('a');
  const reopened = { ...local };
  await restoreTreeChats('a', [reopened]);
  expect(reopened.chat).toEqual(local.chat);
  const pages = await seal();
  expect(JSON.stringify(pages)).toContain('New local reply');
  await receive(pages);
  expect(await readChats(peer)).toEqual([{ id: chat.id, updated, messages: local.chat }]);
  expect(await seal()).toEqual([]);
});

it('applies artwork without reverting a conversation received after its separate artwork batch', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' }, chat = sample();
  const edit = { id: work.id, work, chat, apply: true, look: {} };
  const target = { profileId: 'a', area: 'growth' as const, target: work.id };
  await commitGarden('a', '', edit);
  await receive(await seal());
  await select('b');
  const next = { ...chat, updated: 0, messages: [chat.messages[0], { ...chat.messages[1], content: 'Peer revision' }] };
  await commitGarden('b', (await readGarden('b')).stamp, { ...edit, chat: next });
  const pages = await seal('b');
  await receive(pages.filter(page => page.batch.formatVersion === 5), 'a');
  await select('a');
  const { stamp } = await readGarden('a');
  const [previousChat] = await readChats(target);
  await receive(pages.filter(page => page.batch.formatVersion === 7), 'a');
  await expect(removeChat(target, chat.id, previousChat)).rejects.toThrow('CHAT_CHANGED');
  const unchanged = { ...edit, previousChat, chatTarget: work.id };
  await commitGarden('a', stamp, unchanged);
  expect(await readChats(target)).toEqual([next]);
  expect((await seal()).flatMap(page => page.batch.events).some(event => event.type === 'assistant_chat')).toBe(false);
  const copy = { ...work, id: 'miso-copy' };
  await commitGarden('a', (await readGarden('a')).stamp, { ...unchanged, id: copy.id, work: copy });
  expect(await readChats({ ...target, target: copy.id })).toEqual([chat]);
});

it('saves genuine companion replies against the selected revision, with rollback on a stale edit', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' }, chat = sample();
  const edit = { id: work.id, work, chat, apply: false, look: {} };
  const target = { profileId: 'a', area: 'growth' as const, target: work.id };
  await commitGarden('a', '', edit);
  const reply = { ...chat, messages: [chat.messages[0], { ...chat.messages[1], content: 'New answer' }] };
  const change = { ...edit, chat: reply, previousChat: chat, chatTarget: work.id };
  await commitGarden('a', (await readGarden('a')).stamp, change);
  expect(await readChats(target)).toEqual([reply]);
  const { stamp } = await readGarden('a');
  await expect(commitGarden('a', stamp, { ...change, chat: { ...reply, updated: 2 } })).rejects.toMatchObject({ code: 'conflict' });
  expect((await readGarden('a')).stamp).toBe(stamp);
  expect(await readChats(target)).toEqual([reply]);
});

it('saves the artwork and its copy without restoring a deleted source conversation', async () => {
  await stopSyncUpload('a', scope);
  const work = { ...cat(), id: 'miso', name: 'Miso' }, chat = sample();
  const edit = { id: work.id, work, chat, apply: true, look: {} };
  const target = { profileId: 'a', area: 'growth' as const, target: work.id };
  await commitGarden('a', '', edit);
  const stamp = (await readGarden('a')).stamp;
  await removeChat(target, chat.id);
  const updated = { ...edit, chat: { ...chat, updated: 2 }, previousChat: chat, work: { ...work, name: 'Edited', revision: work.revision + 1 } };
  await commitGarden('a', stamp, updated);
  const saved = await readGarden('a');
  expect(saved.works.get(work.id)?.work.name).toBe('Edited');
  expect(await readChats(target)).toEqual([]);
  const copy = { ...work, id: 'miso-copy' };
  await commitGarden('a', saved.stamp, { ...edit, id: copy.id, work: copy, chatTarget: work.id });
  expect((await readGarden('a')).works.has(copy.id)).toBe(true);
  expect(await readChats({ ...target, target: copy.id })).toEqual([]);
  await saveChat({ ...target, target: copy.id }, chat);
  expect(await readChats({ ...target, target: copy.id })).toEqual([chat]);
});

it('retains local chats on first account setup without inheriting consent or crossing into another account', async () => {
  const guest = 'guest', chat = sample();
  await profiles.add({ id: guest, name: 'Guest', createdAt: new Date().toISOString() });
  await select(guest);
  await saveChat({ ...writing, profileId: guest }, chat);
  const diagram = drawTree('[S [NP Birds] [VP sing]]');
  const snapshotId = await recordTree(guest, 'Birds', diagram);
  await saveTreeDraft(guest, { workId: crypto.randomUUID(), snapshotId, title: 'Birds', source: 'Birds sing',
    diagram, form: 'constituency', generated: false, chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated });
  const first = await copyProfileForAccount(guest, 1);
  expect(await readSyncConsent(first)).toBeUndefined();
  expect(await readChats({ ...writing, profileId: first })).toEqual([chat]);
  expect(await readChats({ profileId: first, area: 'tree', target: crypto.randomUUID(), snapshotId })).toEqual([chat]);
  expect(JSON.stringify((await inspectBackup(await exportBackup(first))).records)).not.toContain('Private synthetic');
  const other = await copyProfileForAccount(first, 2);
  expect(await readChats({ ...writing, profileId: other })).toEqual([]);
});

it('keeps local chats through a pause, rejects stale uploads and excludes chats from ZIP', async () => {
  const prior = (await readSyncConsent('a'))!;
  await stopSyncUpload('a', scope);
  const chat = sample();
  await saveChat(writing, chat);
  await expect(prepareChatUploads('a', prior.id)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(await pendingSyncBatch('a')).toBeUndefined();
  const current = await allowSyncUpload('a', scope, summary);
  await stage();
  const row = (await nextSyncUpload('a', scope))!;
  expect(row.batch.formatVersion).toBe(7);
  await expect(validateSyncBatch({ ...row.batch, formatVersion: 1 })).rejects.toThrow();
  await stopSyncUpload('a', scope);
  await expect(uploadSyncBatch('a', current)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(await readChats(writing)).toEqual([chat]);
  await confirmSyncBatch('a', row.deviceId, row.batchId, row.hash);
  const replacement = { ...scope, bindingVersion: 'b'.repeat(43) };
  await allowSyncUpload('a', replacement, { ...summary, bindings: [{ ...summary.bindings[0], bindingVersion: replacement.bindingVersion }] });
  expect((await nextSyncUpload('a', replacement))?.batchId).toBe(row.batchId);
  const archive = (await inspectBackup(await exportBackup('a'))).records;
  expect(JSON.stringify(archive)).not.toContain('Private synthetic question');
  expect(archive.syncEvents).toHaveLength(0);
  expect(archive.syncBatches).toHaveLength(0);
});

it('keeps chat text out of conflict diagnostics for both versions', async () => {
  await saveChat(writing, sample());
  const [row] = await seal();
  await receive([row]);
  const changed = structuredClone(row.batch);
  const part = changed.events.find(event => event.type === 'assistant_part')!;
  part.payload.content = 'Incoming private text';
  const { hash } = await validateSyncBatch(changed);
  expect(await receiveSyncBatch('b', changed, hash)).toBe('conflict');
  const report = JSON.stringify(await syncConflictReport('b', hash));
  expect(report).toContain(part.id);
  expect(report).not.toMatch(/Private synthetic|Synthetic reply|Incoming private/);
});

it('assembles long Unicode conversations across reordered pages, reuses unchanged parts and propagates a clear', async () => {
  const chat = sample();
  await saveChat(writing, chat);
  const initial = await seal();
  await receive(initial);
  const peer = { ...writing, profileId: 'b' };
  expect(await readChats(peer)).toEqual([chat]);
  const long: Conversation = { ...chat, updated: 2, messages: [...chat.messages, { role: 'user', content: 'More' },
    { role: 'assistant', content: '长𠮷'.repeat(75000), proposalCount: 1 }] };
  await saveChat(writing, long);
  const extra = await seal();
  expect(extra.length).toBeGreaterThan(1);
  expect(JSON.stringify(extra)).not.toContain('Private synthetic question');
  await receive(extra.slice(-1));
  expect(await readChats(peer)).toEqual([chat]);
  await receive(extra.toReversed());
  expect(await readChats(peer)).toEqual([long]);
  expect(await seal()).toEqual([]);
  await select('b');
  await removeChat(peer, chat.id);
  await receive(await seal('b'), 'a');
  await receive(extra);
  expect(await readChats(peer)).toEqual([]);
  expect(await readChats(writing)).toEqual([]);
});

it('backfills only the linked Writing document, strips request fields and clears on permanent deletion', async () => {
  const body = { title: 'Original', folder: '', markdown: 'Private document', deleted: false };
  const doc = await saveWriting('a', crypto.randomUUID(), undefined, body);
  await saveWriting('a', crypto.randomUUID(), undefined, { ...body, markdown: 'Unrelated' });
  const local = { ...writing, target: doc.id }, peer = { ...local, profileId: 'b' };
  const chat = sample();
  await saveChat(local, { ...chat, messages: chat.messages.map(line => ({ ...line, key: 'secret-key', attachments: ['private attachment'] })) });
  const rows = await seal();
  expect(JSON.stringify(rows)).not.toMatch(/Unrelated|secret-key|private attachment/);
  await receive(rows);
  await applyWritingSync('b');
  expect((await readWritingDocument('b', doc.id))?.markdown).toBe(body.markdown);
  expect(await readChats(peer)).toEqual([chat]);
  expect(await readChats({ ...peer, target: undefined })).toEqual([]);
  const trash = await saveWriting('a', doc.id, doc.revision, { ...body, deleted: true });
  await purgeWriting('a', [trash]);
  await receive(await seal());
  expect(await readChats(peer)).toEqual([]);
});

it.each(['a', 'b'])('queues a deferred chat when device %s restores the document from trash', async device => {
  const content = { title: 'Return', folder: '', markdown: 'Keep this text', deleted: false };
  const doc = await saveWriting('a', crypto.randomUUID(), undefined, content);
  await queueWriting('a', doc);
  await receive(await seal());
  await applyWritingSync('b');
  const local = { ...writing, target: doc.id }, peer = { ...local, profileId: 'b' };
  const chat = sample();
  await saveChat(local, chat);
  await queueWriting('a', await saveWriting('a', doc.id, doc.revision, { ...content, deleted: true }));
  const trashed = await seal();
  expect(JSON.stringify(trashed)).not.toContain(chat.id);
  await receive(trashed);
  await applyWritingSync('b');
  expect((await readWritingDocument('b', doc.id))?.deleted).toBe(true);
  expect(await readChats(peer)).toEqual([]);
  expect(await seal()).toEqual([]);

  await select(device);
  const prior = await readWritingDocument(device, doc.id);
  await queueWriting(device, await saveWriting(device, doc.id, prior!.revision, content));
  if (device === 'b') {
    await receive(await seal('b'), 'a');
    await select('a');
    await applyWritingSync('a');
  }
  expect((await readWritingDocument('a', doc.id))?.deleted).toBe(false);
  await receive(await seal());
  await applyWritingSync('b');
  expect(await readChats(peer)).toEqual([chat]);
  expect(await seal()).toEqual([]);
});

it('rechecks a completed chat queue from a profile that could have skipped restored documents', async () => {
  const doc = await saveWriting('a', crypto.randomUUID(), undefined, { title: 'Restored', folder: '', markdown: '', deleted: false });
  const chat = sample();
  await saveChat({ ...writing, target: doc.id }, chat);
  await settings.put({ key: chatQueueKey('a'), value: (await readSyncConsent('a'))!.id });
  await receive(await seal());
  expect(await readChats({ ...writing, target: doc.id, profileId: 'b' })).toEqual([chat]);
  expect(await seal()).toEqual([]);
});

it('leaves an oversized unlinked document and its chat local without blocking another thread', async () => {
  const doc = await saveWriting('a', crypto.randomUUID(), undefined,
    { title: 'Large', folder: '', markdown: '学'.repeat(80000), deleted: false });
  const local = { ...writing, target: doc.id }, chat = sample(), other = sample();
  await saveChat(local, chat);
  await saveChat(writing, other);
  const rows = await seal();
  expect(JSON.stringify(rows)).not.toContain(chat.id);
  expect((await settings.get(chatQueueKey('a')))?.value).toMatch(/^partial:/);
  expect(await readChats(local)).toEqual([chat]);
  await receive(rows);
  expect(await readChats({ ...writing, profileId: 'b' })).toEqual([other]);
});

it.each(['body', 'parents'])('keeps an unlinked chat local after restoring a deletion marker over the limit (%s)', async reason => {
  const content = { title: 'Large', folder: '', markdown: '学'.repeat(80000), deleted: false };
  const doc = await saveWriting('a', crypto.randomUUID(), undefined, content);
  const local = { ...writing, target: doc.id }, peer = { ...local, profileId: 'b' }, chat = sample();
  const consent = (await readSyncConsent('a'))!.id;
  async function transfer() {
    await prepareChatUploads('a', consent);
    await prepareWritingUploads('a', consent);
    const rows = await drainUploads();
    await receive(rows);
    await applyWritingSync('b');
    return rows.flatMap(row => row.batch.events);
  }
  await saveChat(local, chat);
  expect(await transfer()).toEqual([]);
  const trash = await saveWriting('a', doc.id, doc.revision, { ...content, deleted: true });
  expect(await transfer()).toMatchObject([{ type: 'writing_version', payload: { deleted: true, markdown: '', parents: [] } }]);
  const bytes = JSON.stringify({ ...doc, markdown: '', parents: [] }).length;
  const markdown = reason === 'body' ? content.markdown : 'x'.repeat(writingSyncLimit - bytes);
  const restored = await saveWriting('a', doc.id, trash.revision, { ...content, markdown });
  expect(writingSyncFits(restored)).toBe(reason === 'parents');
  expect(writingSyncFits(restored, [trash.revision])).toBe(false);
  expect(await transfer()).toEqual([]);
  expect((await settings.get(chatQueueKey('a')))?.value).toMatch(/^partial:/);
  expect(await readChats(local)).toEqual([chat]);
  expect(await readWritingDocument('b', doc.id)).toBeUndefined();
  expect(await readChats(peer)).toEqual([]);
  await saveWriting('a', doc.id, restored.revision, { ...content, markdown: 'Now fits' });
  await transfer();
  expect((await readWritingDocument('b', doc.id))?.markdown).toBe('Now fits');
  expect(await readChats(peer)).toEqual([chat]);
  expect(await transfer()).toEqual([]);
});

it('does not restore trash through a chat after the local restore lost its upload grant', async () => {
  const content = { title: 'Return', folder: '', markdown: 'Local restore', deleted: false };
  const trash = await saveWriting('a', crypto.randomUUID(), undefined, { ...content, deleted: true, markdown: '学'.repeat(80000) });
  await queueWriting('a', trash);
  await receive(await seal());
  await stopSyncUpload('a', scope);
  const local = await saveWriting('a', trash.id, trash.revision, content);
  const chat = sample(), target = { ...writing, target: local.id };
  await saveChat(target, chat);
  await allowSyncUpload('a', scope, summary);
  expect(await seal()).toEqual([]);
  expect(await readChats(target)).toEqual([chat]);
  await saveWriting('a', local.id, local.revision, { ...content, markdown: 'Authorized save' });
  await receive(await seal());
  await applyWritingSync('b');
  expect((await readWritingDocument('b', local.id))?.markdown).toBe('Authorized save');
  expect(await readChats({ ...target, profileId: 'b' })).toEqual([chat]);
});

it.each(['local', 'peer', 'late peer'])('keeps chats linked to a %s revision despite an oversized local edit', async source => {
  const id = crypto.randomUUID(), content = { title: 'Linked', folder: '', markdown: 'Peer copy', deleted: false };
  const device = source === 'local' ? 'a' : 'b';
  await select(device);
  const linked = await saveWriting(device, id, undefined, content);
  await queueWriting(device, linked);
  const initial = await seal(device);
  if (source === 'local') { await receive(initial); await applyWritingSync('b'); }
  if (source === 'peer') await receive(initial, 'a');
  await select('a');
  await saveWriting('a', id, device === 'a' ? linked.revision : undefined, { ...content, markdown: '学'.repeat(80000) });
  const chat = sample();
  await saveChat({ ...writing, target: id }, chat);
  if (source === 'late peer') {
    expect(await seal()).toEqual([]);
    await receive(initial, 'a');
    expect((await applyWritingSync('a')).conflicts).toBe(1);
  }
  const rows = await seal();
  expect(rows.flatMap(row => row.batch.events).some(event => event.type === 'writing_version')).toBe(false);
  await receive(rows);
  expect((await readWritingDocument('b', id))?.markdown).toBe(content.markdown);
  expect(await readChats({ ...writing, profileId: 'b', target: id })).toEqual([chat]);
});

it('keeps long tree replies, change logs and whole threads through local saves and automatic sync',async()=>{
  const diagram = drawTree('[S [NP Birds] [VP sing]]');
  const snapshotId = await recordTree('a','Birds',diagram);
  const workId = crypto.randomUUID();
  const chat=sample();
  chat.messages=Array.from({length:12},()=>sample().messages).flat();
  chat.messages.push({role:'assistant',content:'x'.repeat(31999)+'📄'+ '说明'.repeat(22000),changes:'修改'.repeat(39000)});
  await saveTreeDraft('a',{workId,snapshotId,title:'Birds',source:'Birds sing',diagram,form:'constituency',generated:false,
    chatId:chat.id,chat:chat.messages,chatUpdated:chat.updated});
  expect((await readTreeDraft('a'))?.chat).toEqual(chat.messages);
  const rows=await seal();
  await receive(rows);
  expect(await readChats({profileId:'b',area:'tree',target:crypto.randomUUID(),snapshotId})).toEqual([chat]);
});

it('links active and archived tree chats to the named snapshot only, without shipping other drafts', async () => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]');
  const snapshotId = await recordTree('a', 'Birds', diagram);
  const workId = crypto.randomUUID(), chat = sample(), prior = sample();
  const draft = { workId, title: 'Birds', source: 'Birds sing', diagram, form: 'constituency' as const, generated: false,
    chatId: chat.id, chat: chat.messages, chatUpdated: chat.updated };
  await saveTreeDraft('a', draft, [{ ...draft, workId: crypto.randomUUID(), title: undefined,
    chat: [{ role: 'user', content: 'Unsaved tree' }] }]);
  await saveChat({ profileId: 'a', area: 'tree', target: workId }, prior);
  const rows = await seal();
  expect(JSON.stringify(rows)).not.toContain('Unsaved tree');
  await receive(rows);
  const peer: ChatScope = { area: 'tree', target: crypto.randomUUID(), snapshotId, profileId: 'b' };
  expect(await readChats(peer)).toEqual(expect.arrayContaining([chat, prior]));
  expect(await readChats({ ...peer, snapshotId: crypto.randomUUID() })).toEqual([]);
  expect(await readChats({ ...peer, snapshotId: undefined })).toEqual([]);
  await select('b');
  await removeChat(peer, chat.id);
  await receive(await seal('b'), 'a');
  await restoreTreeChats('a', [draft]);
  expect(draft.chat).toBeUndefined();
  expect(draft.chatId).not.toBe(chat.id);
});

it.each(['fresh', 'complete', 'partial'])('syncs named tree chats outside recent history with a %s queue', async checkpoint => {
  const diagram = drawTree('[S [NP Birds] [VP sing]]');
  const snapshotId = await recordTree('a', 'Birds', diagram);
  const active = sample(), archived = sample(), workId = crypto.randomUUID();
  const draft = { workId, title: 'Birds', snapshotId, source: 'Birds sing', diagram, form: 'constituency' as const,
    generated: false, chatId: active.id, chat: active.messages, chatUpdated: active.updated };
  await saveTreeDraft('a', draft);
  await saveChat({ profileId: 'a', area: 'tree', target: workId, snapshotId }, archived);
  for (const title of ['Deleted', 'Replaced']) {
    const target = await recordTree('a', title, diagram);
    await saveChat({ profileId: 'a', area: 'tree', target, snapshotId: target },
      { ...sample(), messages: [{ role: 'user', content: 'Keep private' }] });
    if (title === 'Deleted') await removeLookup('a', target);
    else await recordTree('a', title, drawTree('[S [NP Cats] [VP sleep]]'));
  }
  for (let i = 0; i < 100; i++) await recordLookup('a', 'dictionary', 'word ' + i);
  await receive(await drainUploads());
  const recent = await readLookupHistory('a');
  expect(recent).toHaveLength(100);
  expect(recent.every(row => row.kind === 'dictionary')).toBe(true);
  const consent = (await readSyncConsent('a'))!.id;
  if (checkpoint !== 'fresh') await settings.put({ key: chatQueueKey('a'), value: checkpoint === 'complete'
    ? `complete:${consent}` : `partial:${consent}:${(await syncClocks.get('a'))!.localRevision}:0` });
  const rows = await seal();
  expect(JSON.stringify(rows)).not.toContain('Keep private');
  expect(rows.flatMap(row => row.batch.events).filter(event => event.type === 'assistant_chat')).toHaveLength(2);
  await receive(rows);
  const peer = { profileId: 'b', area: 'tree' as const, target: snapshotId, snapshotId };
  await select('b');
  const next = { ...active, updated: 2, messages: [...active.messages, { role: 'user' as const, content: 'Follow up' }] };
  await saveChat(peer, next, active);
  await receive(await seal('b'), 'a');
  await select('a');
  const reopened = { ...draft };
  await restoreTreeChats('a', [reopened]);
  expect(reopened.chat).toEqual(next.messages);
  await removeLookup('a', recent[0]);
  await removeLookup('a', recent[1]);
  await receive(await seal());
  expect((await findSavedTree('b', 'Birds'))?.id).toBe(snapshotId);
  expect(await readChats(peer)).toEqual(expect.arrayContaining([next, archived]));
  expect(await seal()).toEqual([]);
});

it('syncs saved companion conversations after resuming and propagates deletions', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' }, chat = sample();
  const edit = { id: work.id, work, chat, apply: true, look: {} };
  const target: ChatScope = { profileId: 'a', area: 'growth', target: work.id };
  await stopSyncUpload('a', scope);
  await commitGarden('a', '', edit);
  expect(await readChats(target)).toEqual([chat]);
  await allowSyncUpload('a', scope, summary);
  await receive(await seal());
  const peer = { ...target, profileId: 'b' };
  expect((await readGarden('b')).selected).toBe(work.id);
  expect(await readChats(peer)).toEqual([chat]);
  await commitGarden('a', (await readGarden('a')).stamp, { id: work.id, remove: true });
  await receive(await seal());
  expect(await readChats(peer)).toEqual([]);
  expect(await syncEvents.where('[profileId+type]').equals(['a', 'assistant_chat']).count()).toBe(2);
});

it.each(['before', 'after'] as const)('keeps delayed companion chats out of a reused work when they arrive %s recreation', async arrival => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const old = { ...sample(), updated: 8.64e15 };
  const local: ChatScope = { profileId: 'a', area: 'growth', target: work.id };
  const peer = { ...local, profileId: 'b' };
  await commitGarden('a', '', { ...edit, chat: old });
  const original = await seal();
  const delayed = original.filter(row => row.batch.formatVersion === 7);
  await receive(original.filter(row => row.batch.formatVersion === 5));
  await select('b');
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  if (arrival === 'before') await receive(delayed);
  expect(await readChats(peer)).toEqual([]);
  const fresh = { ...sample(), updated: 0 };
  await commitGarden('b', (await readGarden('b')).stamp, { ...edit, chat: fresh });
  if (arrival === 'after') await receive(delayed);
  expect(await readChats(peer)).toEqual([fresh]);
  expect(await isChatRemoved(peer, old.id)).toBe(true);
  await receive((await seal('b')).reverse(), 'a');
  expect(await readChats(local)).toEqual([fresh]);
  await expect(saveChat(local, { ...old, updated: 1 }, old)).rejects.toThrow('CHAT_REMOVED');
  await select('a');
  const other = sample();
  await saveChat(local, other);
  await receive(await seal());
  for (const target of [local, peer]) expect(await readChats(target)).toEqual([other, fresh]);
  expect(await syncEvents.get(['a', delayed[0].batch.events[0].id])).toBeDefined();
});

it.each([false, true])('separates a late companion index from a faster offline clock (legacy: %s)', async legacy => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const old = sample(), fresh = sample();
  const target: ChatScope = { profileId: 'b', area: 'growth', target: work.id };
  await commitGarden('a', '', { ...edit, chat: old });
  for (let i = 0; i < 8; i++) await saveSetting('a', 'theme', i % 2 ? 'dark' : 'light');
  const pages = await seal();
  const chatPage = pages.find(row => row.batch.formatVersion === 7)!;
  const delayed = legacy ? { ...chatPage, ...await validateSyncBatch({ ...chatPage.batch,
    events: chatPage.batch.events.map(event => event.type === 'assistant_chat' ? { ...event, id: crypto.randomUUID() } : event) }) } : chatPage;
  await receive(pages.filter(row => row.batch.formatVersion === 5));
  await select('b');
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  await commitGarden('b', (await readGarden('b')).stamp, { ...edit, chat: fresh });
  expect(delayed.batch.events[0].counter).toBeGreaterThan((await syncClocks.get('b')).counter);
  await receive([delayed]);
  expect(await readChats(target)).toEqual([fresh]);
  expect(await syncEvents.get(['b', delayed.batch.events.at(-1)!.id])).toMatchObject({ batchId: delayed.batchId });
});

it('accepts an older client reply that reuses fragments from the new work without a local artwork edit', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const local: ChatScope = { profileId: 'a', area: 'growth', target: work.id };
  await commitGarden('a', '', edit);
  await receive(await seal());
  await select('b');
  const chat = sample();
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  await commitGarden('b', (await readGarden('b')).stamp, { ...edit, chat });
  await receive(await seal('b'), 'a');
  const reply = { ...chat, updated: 0, messages: [...chat.messages, { role: 'assistant' as const, content: 'Legacy reply' }] };
  await select('a');
  await saveChat(local, reply, chat);
  const [page] = await seal();
  expect(page.batch.events.map(row => row.type)).toEqual(['assistant_part', 'assistant_chat']);
  const legacy = await validateSyncBatch({ ...page.batch, events: page.batch.events.map(event =>
    event.type === 'assistant_chat' ? { ...event, id: crypto.randomUUID() } : event) });
  await receiveSyncBatch('b', legacy.batch, legacy.hash);
  expect(await readChats({ ...local, profileId: 'b' })).toEqual([reply]);
});

it('associates chats with the right deletion even when indexes arrive two works ahead', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const target: ChatScope = { profileId: 'b', area: 'growth', target: work.id };
  await commitGarden('a', '', edit);
  await receive(await seal());
  const versions = [];
  for (const chat of [sample(), sample()]) {
    await commitGarden('a', (await readGarden('a')).stamp, { id: work.id, remove: true });
    const deletion = await seal();
    await commitGarden('a', (await readGarden('a')).stamp, { ...edit, chat });
    const pages = await seal();
    versions.push({ chat, deletion, artwork: pages.filter(row => row.batch.formatVersion === 5) });
    await receive(pages.filter(row => row.batch.formatVersion === 7));
    expect(await readChats(target)).toEqual([]);
  }
  await receive(versions[0].artwork);
  expect(await readChats(target)).toEqual([]);
  await receive(versions[0].deletion);
  expect(await readChats(target)).toEqual([versions[0].chat]);
  await receive(versions[1].deletion.filter(row => row.batch.formatVersion === 5));
  expect(await readChats(target)).toEqual([]);
  await receive(versions[1].artwork);
  await receive(versions[0].deletion);
  expect(await readChats(target)).toEqual([versions[1].chat]);
});

it.each([false, true])('prevents offline companion text from uploading after a peer replaces the work (queued: %s)', async queued => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const local: ChatScope = { profileId: 'a', area: 'growth', target: work.id };
  await commitGarden('a', '', edit);
  await receive(await seal());
  const old = { ...sample(), messages: [{ role: 'user' as const, content: 'Old offline text' }] };
  await saveChat(local, old);
  if (queued) await stage();
  await select('b');
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  await commitGarden('b', (await readGarden('b')).stamp, edit);
  await receive(await seal('b'), 'a');
  await select('a');
  const fresh = sample();
  await saveChat(local, fresh);
  expect(await readChats(local)).toEqual([fresh]);
  const uploads = await seal();
  expect(JSON.stringify(uploads)).not.toContain('Old offline text');
  await receive(uploads);
  for (const profileId of ['a', 'b']) expect(await readChats({ ...local, profileId })).toEqual([fresh]);
});

it('retains a new conversation through offline artwork compaction and account setup', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  const chat = sample(), guest = 'guest';
  await profiles.add({ id: guest, name: 'Guest', createdAt: new Date().toISOString() });
  for (const profileId of ['a', guest]) {
    await select(profileId);
    const target: ChatScope = { profileId, area: 'growth', target: work.id };
    await commitGarden(profileId, '', { ...edit, chat: sample() });
    await commitGarden(profileId, (await readGarden(profileId)).stamp, { id: work.id, remove: true });
    await commitGarden(profileId, (await readGarden(profileId)).stamp, { ...edit, chat });
    if (profileId === 'a') await stage();
    for (const effects of [0.25, 0.5, 0.75]) {
      await commitGarden(profileId, (await readGarden(profileId)).stamp, { ...edit, look: { effects } });
    }
    expect(await readChats(target)).toEqual([chat]);
    if (profileId === 'a') {
      await receive(await seal());
      expect(await readChats({ ...target, profileId: 'b' })).toEqual([chat]);
    } else {
      const copied = await copyProfileForAccount(profileId, 1);
      expect(await readChats({ ...target, profileId: copied })).toEqual([chat]);
    }
  }
});

it.each(['first', 'last'])('clears a partially received conversation when only its %s batch has arrived', async part => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const local: ChatScope = { profileId: 'a', area: 'growth', target: work.id };
  const peer = { ...local, profileId: 'b' };
  await commitGarden('a', '', { id: work.id, work, apply: true, look: {} });
  await receive(await seal());
  const chat = sample();
  chat.messages.push({ role: 'assistant', content: '长'.repeat(120000) });
  await saveChat(local, chat);
  const pages = await seal();
  expect(pages.length).toBeGreaterThan(1);
  await receive([part === 'first' ? pages[0] : pages.at(-1)!]);
  expect(await readChats(peer)).toHaveLength(0);
  await select('b');
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  await receive(pages);
  expect((await readChats(peer)).map(item => item.id)).toEqual([]);
  await receive(await seal('b'), 'a');
  expect((await readChats(local)).map(item => item.id)).toEqual([]);
});

it('excludes unsent text after a peer clears a conversation, even beside other pending chats', async () => {
  const chat = sample();
  await saveChat(writing, chat);
  await receive(await seal());
  const draft = 'Unsent synthetic follow-up';
  await saveChat(writing, { ...chat, updated: 2, messages: [...chat.messages, { role: 'user', content: draft }] });
  const kept = sample();
  await saveChat(writing, kept);
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const separate = { ...sample(), id: chat.id };
  await commitGarden('a', '', { id: work.id, work, chat: separate, apply: true, look: {} });
  await stage();
  await select('b');
  const peer = { ...writing, profileId: 'b' };
  await removeChat(peer, chat.id);
  await receive(await seal('b'), 'a');
  await select('a');
  const uploads = await seal();
  expect(JSON.stringify(uploads)).not.toContain(draft);
  await receive(uploads);
  expect(await readChats(peer)).toEqual([kept]);
  expect(await readChats({ profileId: 'b', area: 'growth', target: work.id })).toEqual([separate]);
});

it('reuses repeated parts only within the same area, target and thread', async () => {
  const chat = sample();
  const contexts: ChatScope[] = [writing, { profileId: 'a', area: 'growth', target: 'empty' },
    { profileId: 'a', area: 'growth', target: 'miso' }];
  const original = { ...chat, messages: [...chat.messages, ...chat.messages] };
  for (const context of contexts) await saveChat(context, original);
  await receive(await seal());
  for (const [index, context] of contexts.entries()) {
    const messages = [...original.messages, { role: 'user' as const, content: 'More ' + index }];
    await saveChat(context, { ...original, messages, updated: 2 });
  }
  const pages = await seal();
  const extra = pages.flatMap(page => page.batch.events).filter(row => row.type === 'assistant_part');
  expect(extra.map(row => row.payload.content).sort()).toEqual(['More 0', 'More 1', 'More 2']);
  await receive(pages);
  for (const [index, context] of contexts.entries()) {
    const messages = [...original.messages, { role: 'user', content: 'More ' + index }];
    expect(await readChats({ ...context, profileId: 'b' })).toEqual([{ ...original, messages, updated: 2 }]);
  }
});

it('clears only the removed work when two companions share a thread ID', async () => {
  const chat = sample();
  const retained = { ...chat, messages: [{ role: 'user' as const, content: 'Other companion' }] };
  for (const [id, thread] of [['miso', chat], ['miso-two', retained]] as const) {
    const work = { ...cat(), id, name: id };
    await commitGarden('a', (await readGarden('a')).stamp, { id, work, chat: thread, apply: true, look: {} });
  }
  await stage();
  await commitGarden('a', (await readGarden('a')).stamp, { id: 'miso', remove: true });
  const pages = await seal();
  expect(JSON.stringify(pages)).not.toContain('Private synthetic question');
  await receive(pages);
  for (const profileId of ['a', 'b']) {
    expect(await readChats({ profileId, area: 'growth', target: 'miso' })).toEqual([]);
    expect(await readChats({ profileId, area: 'growth', target: 'miso-two' })).toEqual([retained]);
  }
});
