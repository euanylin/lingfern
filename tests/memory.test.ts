import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { db, maxBookmarkIdLength, memories } from '../src/data/db';
import { removeSense, saveSense, savedSenseIds, projectMemories } from '../src/data/memory';
import { compareSyncEvents, validateSyncBatch, type SyncEvent } from '../src/shared/sync';
import * as dictionary from '../src/shared/dictionary';
import { receiveSyncBatch, appendSyncEvent, readSyncEvents, syncReference } from '../src/data/sync';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });
afterEach(() => { vi.restoreAllMocks(); });

async function receive(events: SyncEvent[], batchId: string) {
  const value = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: events[0].deviceId, batchId, events });
  await receiveSyncBatch('p', value.batch, value.hash);
}
const savedEvent = (saved: boolean, counter = 1, deviceId = 'a'): Extract<SyncEvent, { type: 'saved_item' }> => ({ id: `saved-${deviceId}-${counter}`, deviceId, counter, occurredAt: '2026-09-01T10:00:00.000Z', type: 'saved_item', payload: { memoryId: 'apple%1:13:00::', saved } });

it('reads stars for the current search from legacy rows and synced changes without looking up definitions', async () => {
  const lookup = vi.spyOn(dictionary, 'lookupDictionarySense');
  const id = 'apple%1:13:00::';
  await memories.put({ profileId: 'p', memoryId: 'legacy', term: 'legacy', definition: 'Older row', savedAt: '2026-09-01T10:00:00.000Z' });
  await receive([savedEvent(true)], 'first');
  expect(await savedSenseIds('p', ['unrelated', id, 'legacy'])).toEqual([id, 'legacy']);
  expect(await savedSenseIds('other', [id, 'legacy'])).toEqual([]);
  await receive([savedEvent(false, 2)], 'remove');
  expect(await savedSenseIds('p', [id, 'legacy'])).toEqual(['legacy']);
  expect(lookup).not.toHaveBeenCalled();
});

it('restores long local IDs and applies remote bookmark removals to their original rows', async () => {
  const { unzipSync, zipSync } = await import('fflate');
  const id = 'imported-sense-'.repeat(17);
  await saveSense('p', id, 'word', 'meaning');
  const [event] = await readSyncEvents('p');
  if (event.type !== 'saved_item') throw new Error('Expected bookmark');
  expect(event.payload.memoryId).toMatch(/^sha256:/);
  expect((await projectMemories('p')).problems).toEqual([]);
  const zip = await exportBackup('p'), files = unzipSync(zip);
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  expect(manifest.version).toBe(11);
  const restored = await importBackup(await inspectBackup(zip));
  expect((await projectMemories(restored)).items.map(item => item.memoryId)).toEqual([id]);
  // A genuine legacy archive predates the writing files, so the downgrade drops them everywhere.
  for (const name of ['writingDocuments.json', 'writingVersions.json']) { delete files[name]; delete manifest.files[name]; }
  files['manifest.json'] = new TextEncoder().encode(JSON.stringify({ ...manifest, version: 6 }));
  expect((await inspectBackup(zipSync(files))).records.memories[0].memoryId).toBe(id);
  const removal = savedEvent(false, 2, 'other');
  removal.payload.memoryId = event.payload.memoryId;
  await receive([removal], 'remove-long');
  expect(await savedSenseIds('p', [id])).toEqual([]);
  expect((await projectMemories('p')).items).toEqual([]);
  expect(await memories.get(['p', id])).toBeUndefined();
});

it('saves each meaning once and records only bookmark changes', async () => {
  await saveSense('p', 'sense-1', 'take off', 'to leave the ground');
  const item = await memories.get(['p', 'sense-1']);
  await saveSense('p', 'sense-1', 'take off', 'to leave the ground');
  expect(await memories.get(['p', 'sense-1'])).toEqual(item);
  expect(await readSyncEvents('p')).toHaveLength(1);
  expect(Object.keys(item!).sort()).toEqual(['definition', 'memoryId', 'profileId', 'savedAt', 'term']);
  expect(db.tables.map(table => table.name)).not.toContain('memoryReviews');
});

it('applies the same local ID limit when saving and exporting bookmarks', async () => {
  const id = 'x'.repeat(maxBookmarkIdLength);
  await saveSense('p', id, 'word', 'meaning');
  expect((await inspectBackup(await exportBackup('p'))).records.memories[0].memoryId).toBe(id);
  const tooLong = id + 'x';
  await expect(saveSense('p', tooLong, 'word', 'meaning')).rejects.toThrow('MEMORY_INVALID');
  await memories.add({ profileId: 'p', memoryId: tooLong, term: 'word', definition: 'meaning', savedAt: new Date().toISOString() });
  await expect(exportBackup('p')).rejects.toThrow('BACKUP_SIZE');
  expect(await memories.count()).toBe(2);
});

it('removes a received bookmark by its full dictionary ID before a local definition exists', async () => {
  const id = 'imported-sense-'.repeat(17);
  const event = savedEvent(true);
  event.payload.memoryId = await syncReference(id);
  await receive([event], 'remote-save');
  expect(await savedSenseIds('p', [id])).toEqual([id]);
  await removeSense('p', id);
  expect(await savedSenseIds('p', [id])).toEqual([]);
  expect(await memories.count()).toBe(0);
});

it('removes one meaning without touching another meaning or profile', async () => {
  await saveSense('p', 'sense-1', 'apple', 'a fruit');
  await saveSense('p', 'sense-2', 'apple', 'a tree');
  await saveSense('other', 'sense-1', 'apple', 'a fruit');
  await removeSense('p', 'sense-1');
  await removeSense('p', 'sense-1');
  expect(await memories.get(['p', 'sense-1'])).toBeUndefined();
  expect(await memories.get(['p', 'sense-2'])).toBeDefined();
  expect(await memories.get(['other', 'sense-1'])).toBeDefined();
  expect((await readSyncEvents('p')).filter(event => event.type === 'saved_item').map(event => event.payload.saved)).toEqual([true, true, false]);
});

it('round-trips saved meanings and original bookmark IDs in the backup', async () => {
  await saveSense('p', 'sense-1', 'apple', 'a fruit');
  const original = await memories.get(['p', 'sense-1']);
  const inspection = await inspectBackup(await exportBackup('p'));
  expect(inspection.summary.memories).toBe(1);
  const restored = await importBackup(inspection);
  expect(await memories.get([restored, 'sense-1'])).toEqual({ ...original, profileId: restored });
  expect(await readSyncEvents(restored)).toEqual(await readSyncEvents('p'));
});

it('resolves public senses, keeps removals ahead of stale devices and permits re-saving', async () => {
  vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue({ term: 'apple', definition: 'fruit' });
  await receive([savedEvent(true)], 'first');
  expect((await projectMemories('p')).items[0]).toMatchObject({ term: 'apple', definition: 'fruit' });
  await receive([savedEvent(false, 9)], 'remove');
  await receive([savedEvent(true, 2, 'b')], 'old-device');
  expect((await projectMemories('p')).items).toEqual([]);
  const savedAgain = savedEvent(true, 10); savedAgain.occurredAt = '2026-09-04T10:00:00.000Z';
  await receive([savedAgain], 'new-cycle');
  expect((await projectMemories('p')).items[0].savedAt).toBe(savedAgain.occurredAt);
  expect((await inspectBackup(await exportBackup('p'))).records.syncEvents).toHaveLength(4);
});

it('rolls back projection writes and permits removing an unavailable meaning', async () => {
  vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue({ term: 'apple', definition: 'fruit' });
  await receive([savedEvent(true)], 'first');
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  memories.hook('creating', fail);
  try { await expect(projectMemories('p')).rejects.toThrow('STORAGE_FAILURE'); }
  finally { memories.hook('creating').unsubscribe(fail); }
  expect(await memories.count()).toBe(0);
  vi.mocked(dictionary.lookupDictionarySense).mockResolvedValue(undefined);
  expect((await projectMemories('p')).problems).toEqual([{ memoryId: 'apple%1:13:00::', code: 'DICTIONARY_UNAVAILABLE' }]);
  await removeSense('p', 'apple%1:13:00::');
  expect((await projectMemories('p')).problems).toEqual([]);
});

it('reads a failed dictionary bucket once per snapshot and restores all pending meanings on retry', async () => {
  const ids = ['zebra', 'zebrafish', 'zinc'];
  const events = ids.map((term, i) => ({ ...savedEvent(true, i + 1), payload: { saved: true, memoryId: term + '%1:05:00::' } }));
  await receive(events, 'unavailable');
  const fetchBucket = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', fetchBucket);
  try {
    expect((await projectMemories('p')).problems.map(row => row.memoryId)).toEqual(events.map(event => event.payload.memoryId));
    expect(fetchBucket).toHaveBeenCalledOnce();
    expect(await memories.count()).toBe(0);
    fetchBucket.mockResolvedValueOnce(Response.json(Object.fromEntries(ids.map((term, i) =>
      [term, [{ id: events[i].payload.memoryId, definition: 'example', pos: 'noun' }]]))));
    expect((await projectMemories('p')).items.map(item => item.term)).toEqual(ids);
    expect(fetchBucket).toHaveBeenCalledTimes(2);
    expect(await memories.count()).toBe(ids.length);
  } finally { vi.unstubAllGlobals(); }
});

it('a concurrent bookmark removal during public-sense resolution prevents stale projection writes', async () => {
  await receive([savedEvent(true)], 'new');
  vi.spyOn(dictionary, 'lookupDictionarySense').mockImplementation(async () => {
    await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'apple%1:13:00::', saved: false } });
    return { term: 'word', definition: 'meaning' };
  });
  await expect(projectMemories('p')).rejects.toThrow('SYNC_LOCAL_CHANGED');
  expect(await memories.count()).toBe(0);
  expect(await db.table('syncEvents').count()).toBe(2);
});

it('permits unrelated setting changes during public-sense resolution', async () => {
  await receive([savedEvent(true)], 'new');
  vi.spyOn(dictionary, 'lookupDictionarySense').mockImplementation(async () => {
    await appendSyncEvent('p', { type: 'setting', payload: { key: 'theme', value: 'dark' } });
    return { term: 'apple', definition: 'fruit' };
  });
  expect((await projectMemories('p')).items).toEqual([{ profileId: 'p', memoryId: 'apple%1:13:00::', term: 'apple', definition: 'fruit', savedAt: savedEvent(true).occurredAt }]);
  expect((await readSyncEvents('p')).map(event => event.type)).toEqual(['saved_item', 'setting']);
});

it('does not rewrite unchanged bookmarks or repeat persisted removals', async () => {
  await saveSense('p', 'sense-1', 'apple', 'fruit');
  await saveSense('p', 'sense-2', 'tree', 'plant');
  await removeSense('p', 'sense-2');
  const writes = vi.spyOn(memories, 'put');
  const removals = vi.spyOn(memories, 'delete');
  const transactions = vi.spyOn(db, 'transaction');
  expect((await projectMemories('p')).items.map(item => item.memoryId)).toEqual(['sense-1']);
  expect(writes).not.toHaveBeenCalled();
  expect(removals).not.toHaveBeenCalled();
  expect(transactions.mock.calls.every(([mode]) => mode === 'r')).toBe(true);
});

it('checks the profile even for a settled, read-only bookmark list', async () => {
  await saveSense('p', 'sense-1', 'apple', 'fruit');
  await db.table('syncClocks').update('p', { deleted: true });
  await expect(projectMemories('p')).rejects.toThrow('PROFILE_DELETED');
});

it('does not recreate a profile deleted while resolving a public sense', async () => {
  await receive([savedEvent(true)], 'new');
  vi.spyOn(dictionary, 'lookupDictionarySense').mockImplementation(async () => {
    await db.table('syncClocks').update('p', { deleted: true });
    return { term: 'apple', definition: 'fruit' };
  });
  await expect(projectMemories('p')).rejects.toThrow('PROFILE_DELETED');
  expect(await memories.count()).toBe(0);
});

it('preserves valid legacy wire fields and archives review events without restoring review state', async () => {
  vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue({ term: 'apple', definition: 'fruit' });
  const saved = savedEvent(true);
  const events: SyncEvent[] = [{ ...saved, payload: { ...saved.payload, reviewEnabled: true } }, { id: 'legacy-review', deviceId: 'a', counter: 2, occurredAt: saved.occurredAt, type: 'memory_review', payload: { memoryId: 'apple%1:13:00::', rating: 3, configId: 'legacy-config', assistance: { answerRevealed: true, hintUsed: false } } }, { id: 'legacy-time', deviceId: 'a', counter: 3, occurredAt: saved.occurredAt, type: 'review_timing', payload: { memoryId: 'apple%1:13:00::', sourceId: 'legacy-review', sourceHash: 'a'.repeat(64), time: saved.occurredAt } }];
  const raw = { product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'a', batchId: 'legacy', events };
  const validated = await validateSyncBatch(raw); expect(validated.batch).toEqual(raw);
  await receiveSyncBatch('p', validated.batch, validated.hash);
  expect(await readSyncEvents('p')).toEqual(events);
  expect((await projectMemories('p')).items[0]).toEqual({ profileId: 'p', memoryId: 'apple%1:13:00::', term: 'apple', definition: 'fruit', savedAt: saved.occurredAt });
  expect((await inspectBackup(await exportBackup('p'))).records.syncEvents.map(({ profileId: _profile, batchId: _batch, ...event }) => { void _profile; void _batch; return event; }).sort(compareSyncEvents)).toEqual(events);
  await expect(validateSyncBatch({ ...raw, events: [{ ...events[1], payload: {} }] })).rejects.toThrow();
  await expect(validateSyncBatch({ ...raw, events: [{ ...events[2], payload: {} }] })).rejects.toThrow();
});

it('permits concurrent readers to persist the same projection while retaining event race guards', async () => {
  vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue({ term: 'apple', definition: 'fruit' });
  await receive([savedEvent(true)], 'parallel');
  const results = await Promise.all([projectMemories('p'), projectMemories('p')]);
  expect(results[0]).toEqual(results[1]); expect(await memories.count()).toBe(1);
  await receive([savedEvent(false, 2)], 'parallel-remove');
  expect(await Promise.all([projectMemories('p'), projectMemories('p')])).toEqual([{ items: [], problems: [] }, { items: [], problems: [] }]);
});

it('previews remote bookmark changes before the bookmarks page projects them', async () => {
  const id = 'apple%1:13:00::', long = 'legacy-'.repeat(40);
  await saveSense('p', long, 'word', 'meaning');
  const add = savedEvent(true, 2, 'peer');
  await receive([add], 'add');
  const first = await inspectBackup(await exportBackup('p'));
  expect(first.records.memories).toHaveLength(1);
  expect(first.summary.memories).toBe(2);
  expect(await savedSenseIds(await importBackup(first), [id, long])).toEqual([id, long]);
  const remove = savedEvent(false, 4, 'peer');
  remove.payload.memoryId = await syncReference(long);
  // Deliver a prior event last to exercise logical ordering and long aliases.
  await receive([remove, savedEvent(false, 5, 'peer')], 'remove-both');
  await receive([savedEvent(true, 3, 'peer')], 'older');
  const last = await inspectBackup(await exportBackup('p'));
  expect(last.records.memories).toHaveLength(1);
  expect(last.summary.memories).toBe(0);
  expect(await savedSenseIds(await importBackup(last), [id, long])).toEqual([]);
});
