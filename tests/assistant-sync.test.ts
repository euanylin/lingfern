import { beforeEach, expect, it } from 'vitest';
import { chatQueueKey, readChats, removeChat, saveChat, type ChatScope, type Conversation } from '../src/data/assistantChats';
import { prepareChatUploads } from '../src/data/assistantSync';
import { db, profiles, settings, syncClocks, syncEvents } from '../src/data/db';
import { allowSyncUpload, readSyncConsent, uploadSyncBatch, stopSyncUpload } from '../src/data/syncClient';
import { syncConflictReport, confirmSyncBatch, nextSyncUpload, pendingSyncBatch, receiveSyncBatch, type StoredBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { applyWritingSync } from '../src/data/writingSync';
import { copyProfileForAccount } from '../src/data/syncAccount';
import { purgeWriting, readWritingDocument, saveWriting } from '../src/data/writing';
import { recordTree } from '../src/data/lookupHistory';
import { readTreeDraft, restoreTreeChats, saveTreeDraft } from '../src/data/treeDraft';
import { drawTree } from '../src/shared/tree';
import { commitGarden, readGarden } from '../src/data/garden';
import { cat } from '../src/growth/cat';

const scope = { accountId: 1, profileId: 'logical', bindingVersion: 'a'.repeat(43) };
const summary = { account: { id: 1, login: 'user' }, csrfToken: 't'.repeat(43), syncAvailable: true,
  bindings: [{ name: 'data', owner: 'user', profileId: scope.profileId, disabled: false, bindingVersion: scope.bindingVersion }] };
const writing: ChatScope = { profileId: 'a', area: 'writing' };
const sample = (): Conversation => ({ id: crypto.randomUUID(), updated: 1,
  messages: [{ role: 'user', content: 'Private synthetic question' }, { role: 'assistant', content: 'Synthetic reply' }] });
const select = (value: string) => settings.put({ key: 'activeProfile', value });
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
async function stage(profile = 'a') {
  await prepareChatUploads(profile, (await readSyncConsent(profile))!.id);
}
async function seal(profile = 'a') {
  await stage(profile);
  const out: StoredBatch[] = [];
  for (;;) {
    const row = await pendingSyncBatch(profile);
    if (!row) return out;
    out.push(row);
    await confirmSyncBatch(profile, row.deviceId, row.batchId, row.hash);
  }
}
async function receive(rows: StoredBatch[], profile = 'b') {
  for (const row of rows) await receiveSyncBatch(profile, row.batch, row.hash);
}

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
