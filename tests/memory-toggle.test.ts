import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db, memories, syncClocks } from '../src/data/db';
import { projectMemories, removeSense, saveSense, savedSenseIds } from '../src/data/memory';
import { appendSyncEvent, readSyncEvents, syncReference } from '../src/data/sync';
import * as dictionary from '../src/shared/dictionary';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });
afterEach(() => { vi.restoreAllMocks(); });

const missing = 'zebra%1:05:00::';
const record = (memoryId: string, saved: boolean) =>
  appendSyncEvent('p', { type: 'saved_item', payload: { memoryId, saved } });
const changes = async () => (await readSyncEvents('p')).filter(event => event.type === 'saved_item').map(event => event.payload);

it('commits individual changes without resolving any missing definitions', async () => {
  const lookup = vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue(undefined);
  await record(missing, true);
  await saveSense('other', 'apple', 'apple', 'another profile');
  await Promise.all([1, 2].map(() => saveSense('p', 'apple', 'apple', 'fruit')));
  expect(await savedSenseIds('p', [missing, 'apple'])).toEqual([missing, 'apple']);
  await Promise.all([1, 2].map(() => removeSense('p', 'apple')));
  expect(await savedSenseIds('p', [missing, 'apple'])).toEqual([missing]);
  await removeSense('p', missing);
  expect(lookup).not.toHaveBeenCalled();
  expect(await memories.toArray()).toMatchObject([{ profileId: 'other', definition: 'another profile' }]);
  expect(await changes()).toEqual([
    { memoryId: missing, saved: true }, { memoryId: 'apple', saved: true },
    { memoryId: 'apple', saved: false }, { memoryId: missing, saved: false },
  ]);
});

it('fills a long synced ID locally and respects removals before the list is rebuilt', async () => {
  const id = 'imported-sense-'.repeat(17), reference = await syncReference(id);
  const first = await record(reference, true);
  await saveSense('p', id, 'apple', 'first');
  expect(await memories.get(['p', id])).toMatchObject({ savedAt: first.occurredAt, definition: 'first' });
  await record(reference, false);
  await saveSense('p', id, 'apple', 'second');
  expect(await memories.get(['p', id])).toMatchObject({ definition: 'second' });
  await record(reference, false);
  await removeSense('p', id);
  expect(await memories.count()).toBe(0);
  expect(await changes()).toEqual([true, false, true, false].map(saved => ({ memoryId: reference, saved })));
});

it('rejects no-op changes on a deleted profile', async () => {
  await saveSense('p', 'apple', 'apple', 'fruit');
  await syncClocks.update('p', { deleted: true });
  await expect(saveSense('p', 'apple', 'apple', 'fruit')).rejects.toThrow('PROFILE_DELETED');
  await expect(removeSense('p', 'unrelated')).rejects.toThrow('PROFILE_DELETED');
  expect(await memories.count()).toBe(1);
  expect(await changes()).toHaveLength(1);
});

it('can remove a bookmark during its lookup and rejects the stale rebuild', async () => {
  await record(missing, true);
  let start!: () => void, finish!: () => void;
  const started = new Promise<void>(resolve => { start = resolve; });
  const release = new Promise<void>(resolve => { finish = resolve; });
  const lookup = vi.spyOn(dictionary, 'lookupDictionarySense').mockResolvedValue(undefined).mockImplementationOnce(async () => {
    start(); await release;
    return { term: 'zebra', definition: 'synthetic' };
  });
  const rebuild = projectMemories('p');
  await started;
  try { await removeSense('p', missing); } finally { finish(); }
  await expect(rebuild).rejects.toThrow('SYNC_LOCAL_CHANGED');
  expect(lookup).toHaveBeenCalledOnce();
  expect(await memories.count()).toBe(0);
  expect(await savedSenseIds('p', [missing])).toEqual([]);
});
