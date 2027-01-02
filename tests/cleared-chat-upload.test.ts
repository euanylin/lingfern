import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readChats, removeChat, saveChat, type ChatScope, type Conversation } from '../src/data/assistantChats';
import { prepareChatUploads } from '../src/data/assistantSync';
import { db, syncEvents } from '../src/data/db';
import { commitGarden, readGarden } from '../src/data/garden';
import { cat } from '../src/growth/cat';
import { appendSyncEvent, confirmSyncUpload, knownSyncFiles, nextSyncUpload, pendingSyncBatch, receiveSyncPage, type StoredBatch } from '../src/data/sync';
import { allowSyncUpload, readSyncConsent, stopSyncUpload, synchronize, uploadSyncBatch } from '../src/data/syncClient';
import { validateSyncBatch } from '../src/shared/sync';
import { drainUploads, receiveBatches, resetSyncProfiles, scope, select, summary } from './fixtures/profile-sync';

const writing: ChatScope = { profileId: 'a', area: 'writing' };
const peer = { ...writing, profileId: 'b' };
const secret = 'Cleared before the first POST';
const thread = (content: string): Conversation => ({ id: crypto.randomUUID(), updated: 1,
  messages: [{ role: 'user', content }, { role: 'assistant', content: 'Synthetic reply' }] });
const stage = async () => prepareChatUploads('a', (await readSyncConsent('a'))!.id);

beforeEach(async () => { await resetSyncProfiles(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('clears a batch sealed just before the foreground budget ran out', async () => {
  const chat = thread(secret), consent = (await readSyncConsent('a'))!;
  await appendSyncEvent('a', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } });
  await saveChat(writing, chat);
  const sent: string[] = [], clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const commit = 'c'.repeat(40);
      return Response.json(path.includes('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    sent.push(init.body as string);
    const { batch, hash } = JSON.parse(init.body as string);
    if (sent.length === 1) clock.mockReturnValue(Date.now() + 21_000);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: true });
  });
  const run = () => synchronize('a', consent, async () => {}, new AbortController().signal);
  await run();
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toContain(secret);
  await removeChat(writing, chat.id);
  clock.mockReturnValue(Date.now() + 2_000);
  await run();
  expect(sent.join()).not.toContain(secret);
  expect(sent.join()).toContain('"remove":true');
});

it('rechecks a selected chat under the final send lock', async () => {
  const chat = thread(secret), consent = (await readSyncConsent('a'))!;
  await saveChat(writing, chat);
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') {
      await removeChat(writing, chat.id);
      return Response.json(summary);
    }
    sent.push(init.body as string);
    const { batch, hash } = JSON.parse(init.body as string);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: true });
  });
  await uploadSyncBatch('a', consent);
  expect(sent.join()).not.toContain(secret);
  expect(JSON.stringify(await nextSyncUpload('a', scope))).not.toContain(secret);
});

it.each(['local', 'peer', 'paused'])('only requeues survivors after a %s clear of a mixed pending chat batch', async mode => {
  const chat = thread('Shared first question'), kept = thread('Keep this conversation');
  await saveChat(writing, chat);
  await stage();
  await receiveBatches(await drainUploads());
  await saveChat(writing, { ...chat, updated: 2, messages: [...chat.messages, { role: 'user', content: secret }] });
  await saveChat(writing, kept);
  await stage();
  const pending = (await pendingSyncBatch('a'))!;
  const original = JSON.stringify(pending.batch);
  expect(original).toContain(secret);
  expect(original).toContain(kept.id);
  if (mode === 'peer') {
    await select('b');
    await removeChat(peer, chat.id);
    await receiveBatches(await drainUploads('b'), 'a');
    await select('a');
  } else {
    const consent = (await readSyncConsent('a'))!;
    if (mode === 'paused') await stopSyncUpload('a', scope);
    await removeChat(writing, chat.id);
    expect(await db.table('syncBatches').get(['a', pending.deviceId, pending.batchId])).toBeUndefined();
    expect(JSON.stringify(await syncEvents.where('profileId').equals('a').toArray())).not.toContain(secret);
    if (mode === 'paused') {
      expect(await readSyncConsent('a')).toBeUndefined();
      await expect(uploadSyncBatch('a', consent)).rejects.toThrow('SYNC_CONSENT_CHANGED');
      await allowSyncUpload('a', scope, summary);
    }
  }
  const pages = await drainUploads();
  expect(JSON.stringify(pages)).not.toContain(secret);
  const surviving = pending.batch.events.filter(event => 'id' in event.payload && event.payload.id === kept.id);
  expect(pages.flatMap(row => row.batch.events)).toEqual(expect.arrayContaining(surviving));
  expect(pages.every(row => row.batchId !== pending.batchId)).toBe(true);
  expect(JSON.stringify(await syncEvents.where('profileId').equals('a').toArray())).not.toContain(secret);
  await receiveBatches(pages);
  expect(await readChats(peer)).toEqual([kept]);
});

async function replay(row: StoredBatch) {
  const { deviceId, batchId, hash, batch } = row;
  const blobSha = 'b'.repeat(40);
  const file = { deviceId, batchId, blobSha, bytes: (await validateSyncBatch(batch)).bytes.length };
  const page = { scope, commit: 'c'.repeat(40), cursor: 'replay', total: 1, files: [file], batches: [{ batch, blobSha, hash }] };
  const result = await receiveSyncPage('a', page, db, scope);
  expect(result.results).not.toContain('conflict');
  expect(await knownSyncFiles('a', scope, [{ deviceId, batchId, blobSha }])).toHaveLength(1);
}

it.each(['before', 'after'])('accepts an immutable remote copy with a lost receipt found %s local retry', async timing => {
  const chat = thread(secret), kept = thread('Keep me');
  await saveChat(writing, chat);
  await saveChat(writing, kept);
  await stage();
  const pending = (await pendingSyncBatch('a'))!;
  if (timing === 'before') await replay(pending);
  await removeChat(writing, chat.id);
  const next = await nextSyncUpload('a', scope);
  expect(JSON.stringify(next)).not.toContain(secret);
  if (timing === 'after') await replay(pending);
  expect(await readChats(writing)).toEqual([kept]);
  const original = await db.table('syncBatches').get(['a', pending.deviceId, pending.batchId]);
  expect(original.batch).toEqual(pending.batch);
  expect(original.hash).toBe(pending.hash);
  const binding = { ...scope, bindingVersion: 'x'.repeat(43) }, rebound: StoredBatch[] = [];
  for (let i = 0; i < 3; i++) {
    const row = await nextSyncUpload('a', binding);
    if (!row) break;
    rebound.push(row);
    const { batchId, hash, deviceId } = row;
    await confirmSyncUpload('a', { scope: binding, deviceId, batchId, hash }, { scope: binding, batchId, hash, previouslyWritten: true });
  }
  expect(JSON.stringify(rebound)).not.toContain(secret);
  expect(JSON.stringify(rebound)).toContain(kept.id);
  expect(await nextSyncUpload('a', binding)).toBeUndefined();
});

it.each([false, true])('acknowledges an in-flight POST then only sends the deletion (Web Locks: %s)', async webLocks => {
  if (webLocks) {
    let held = false;
    const request = async (_name: string, _options: object, work: (lock: object | null) => Promise<unknown>) => {
      if (held) return work(null);
      held = true;
      try { return await work({}); } finally { held = false; }
    };
    vi.stubGlobal('navigator', { locks: { request } });
  }
  const chat = thread(secret), consent = (await readSyncConsent('a'))!;
  await saveChat(writing, chat);
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    sent.push(init.body as string);
    const { batch, hash } = JSON.parse(init.body as string);
    if (sent.length === 1) await removeChat(writing, chat.id);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: true });
  });
  expect(await uploadSyncBatch('a', consent)).toBe('uploaded');
  expect(await uploadSyncBatch('a', consent)).toBe('uploaded');
  expect(sent[0]).toContain(secret);
  expect(sent[1]).not.toContain(secret);
  expect(sent[1]).toContain('"remove":true');
  expect(await nextSyncUpload('a', scope)).toBeUndefined();
});

it('drops sealed fragments after a peer replaces the companion without seeing the conversation', async () => {
  const work = { ...cat(), id: 'miso', name: 'Miso' };
  const edit = { id: work.id, work, apply: true, look: {} };
  await commitGarden('a', '', edit);
  await receiveBatches(await drainUploads());
  const chat = thread(secret);
  chat.messages.push({ role: 'assistant', content: '长'.repeat(120000) });
  await saveChat({ profileId: 'a', area: 'growth', target: work.id }, chat);
  await stage();
  const first = (await pendingSyncBatch('a'))!;
  expect(JSON.stringify(first)).toContain(secret);
  expect(first.batch.events.every(event => event.type === 'assistant_part')).toBe(true);
  await select('b');
  await commitGarden('b', (await readGarden('b')).stamp, { id: work.id, remove: true });
  await commitGarden('b', (await readGarden('b')).stamp, edit);
  await receiveBatches(await drainUploads('b'), 'a');
  await select('a');
  expect(JSON.stringify(await drainUploads())).not.toContain(chat.id);
});
