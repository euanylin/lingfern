import { afterEach, expect, it, vi } from 'vitest';
import Dexie from 'dexie';
import { syncConflictReport, appendSyncEvent, confirmSyncUpload, nextSyncUpload, confirmSyncBatch, pendingSyncBatch, readSyncEvents, readSyncDownload, knownSyncFiles, receiveSyncPage, receiveSyncBatch } from '../src/data/sync';
import { canonicalJson, projectSyncEvents, syncByteLimit, validateSyncBatch, type SyncEvent } from '../src/shared/sync';
import { initialDisplay, theoryPresets } from '../src/shared/tree-theory';

const databases: Dexie[] = [];
function device() {
  const database = new Dexie(`sync-test-${crypto.randomUUID()}`);
  database.version(1).stores({ syncEvents: '[profileId+id], profileId', syncBatches: '[profileId+deviceId+batchId], profileId, [profileId+state]', syncClocks: 'profileId', syncConflicts: '[profileId+hash], profileId', syncDownloads: '[profileId+accountId+bindingVersion], profileId', syncReceipts: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId', syncUploads: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId' });
  databases.push(database);
  return database;
}
afterEach(async () => { await Promise.all(databases.splice(0).map(database => database.delete())); });

it('packs interleaved offline activity by format while keeping every event and clock', async () => {
  const source = device(), peer = device();
  for (let i = 0; i < 20; i++) {
    await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'item-' + i, saved: true } }, source);
    await appendSyncEvent('p', { type: 'growth_activity', payload: {
      contentHash: 'a'.repeat(64), skill: 'reading', mode: 'practice',
      items: [{ rootId: 'root', questionId: 'question-' + i, slots: 1 }],
    } }, source);
  }
  const formats = [];
  for (let row; (row = await pendingSyncBatch('p', source));) {
    formats.push(row.batch.formatVersion);
    await receiveSyncBatch('p', row.batch, row.hash, peer);
    await confirmSyncBatch('p', row.deviceId, row.batchId, row.hash, source);
  }
  expect(await readSyncEvents('p', peer)).toEqual(await readSyncEvents('p', source));
  expect(formats).toHaveLength(2);
  expect(formats).toEqual([1, 6]);
});

it('persists one immutable batch across concurrent tabs, reopening and lost acknowledgement', async () => {
  const database = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database);
  const [a, b] = await Promise.all([pendingSyncBatch('p', database), pendingSyncBatch('p', database)]);
  expect(a).toEqual(b);
  database.close(); await database.open();
  expect(await pendingSyncBatch('p', database)).toEqual(a);
  await expect(confirmSyncBatch('p', a!.deviceId, a!.batchId, 'wrong', database)).rejects.toThrow('SYNC_ACK_INVALID');
  expect(await pendingSyncBatch('p', database)).toEqual(a);
  await confirmSyncBatch('p', a!.deviceId, a!.batchId, a!.hash, database);
  await confirmSyncBatch('p', a!.deviceId, a!.batchId, a!.hash, database);
  expect(await pendingSyncBatch('p', database)).toBeUndefined();
});

it('two separate databases converge and increment the largest merged counter', async () => {
  const a = device(), b = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, a);
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'other', saved: true } }, b);
  const ba = (await pendingSyncBatch('p', a))!, bb = (await pendingSyncBatch('p', b))!;
  expect(ba.deviceId).not.toBe(bb.deviceId);
  expect(await receiveSyncBatch('p', ba.batch, ba.hash, b)).toBe('received');
  expect(await receiveSyncBatch('p', bb.batch, bb.hash, a)).toBe('received');
  expect(await receiveSyncBatch('p', ba.batch, ba.hash, b)).toBe('duplicate');
  expect(await readSyncEvents('p', a)).toEqual(await readSyncEvents('p', b));
  await confirmSyncBatch('p', bb.deviceId, bb.batchId, bb.hash, b);
  const next = await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: false } }, b);
  expect(next.counter).toBe(2);
  const change = (await pendingSyncBatch('p', b))!;
  await receiveSyncBatch('p', change.batch, change.hash, a);
  expect(projectSyncEvents(await readSyncEvents('p', a)).savedItems.get('sense')?.payload.saved).toBe(false);
  expect(await readSyncEvents('p', a)).toEqual(await readSyncEvents('p', b));
});

it('retains both conflicting payloads and applies none of a conflicting batch', async () => {
  const a = device(), b = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, a);
  const original = (await pendingSyncBatch('p', a))!;
  await receiveSyncBatch('p', original.batch, original.hash, b);
  const altered = { ...original.batch, events: original.batch.events.map(event => ({ ...event, occurredAt: '2026-01-01T00:00:00.000Z' })) };
  const changed = await validateSyncBatch(altered);
  expect(await receiveSyncBatch('p', changed.batch, changed.hash, b)).toBe('conflict');
  expect(await b.table('syncConflicts').count()).toBe(1);
  const differentId = await validateSyncBatch({ ...altered, batchId: 'different' });
  expect(await receiveSyncBatch('p', differentId.batch, differentId.hash, b)).toBe('conflict');
  expect(await b.table('syncBatches').get(['p', altered.deviceId, 'different'])).toMatchObject({ state: 'conflict', batch: differentId.batch });
  expect(await readSyncEvents('p', b)).toEqual(original.batch.events);
  await expect(receiveSyncBatch('another-profile', original.batch, original.hash, b)).rejects.toThrow('SYNC_INTEGRITY');
});

it('transaction failure saves neither event nor logical counter', async () => {
  const database = device();
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  database.table('syncEvents').hook('creating', fail);
  await expect(appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database)).rejects.toThrow('STORAGE_FAILURE');
  expect(await database.table('syncClocks').count()).toBe(0);
  expect(await database.table('syncEvents').count()).toBe(0);
});

it('rolls back the complete downloaded batch and clock when an event write fails', async () => {
  const a = device(), b = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, a);
  const batch = (await pendingSyncBatch('p', a))!;
  b.table('syncEvents').hook('creating', () => { throw new Error('STORAGE_FAILURE'); });
  await expect(receiveSyncBatch('p', batch.batch, batch.hash, b)).rejects.toThrow('STORAGE_FAILURE');
  expect(await b.table('syncBatches').count()).toBe(0);
  expect(await b.table('syncClocks').count()).toBe(0);
  expect(await b.table('syncEvents').count()).toBe(0);
});


it('commits a complete page atomically, retries duplicates and quarantines conflicts', async () => {
  const a = device(), b = device(), destination = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'first', saved: true } }, a);
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'second', saved: true } }, b);
  const batches = [(await pendingSyncBatch('p', a))!, (await pendingSyncBatch('p', b))!];
  const page = { commit: 'a'.repeat(40), cursor: 'current', nextCursor: 'next', total: 2,
    files: batches.map(batch => ({ deviceId: batch.deviceId, batchId: batch.batchId, blobSha: 'b'.repeat(40), bytes: 2000 })),
    batches: batches.map(batch => ({ batch: batch.batch, hash: batch.hash, blobSha: 'b'.repeat(40) })) };
  let writes = 0;
  const fail = () => { if (++writes === 2) throw new Error('STORAGE_FAILURE'); };
  destination.table('syncEvents').hook('creating', fail);
  await expect(receiveSyncPage('p', page, destination)).rejects.toThrow('STORAGE_FAILURE');
  for (const name of ['syncEvents', 'syncBatches', 'syncClocks', 'syncConflicts']) expect(await destination.table(name).count()).toBe(0);
  destination.table('syncEvents').hook('creating').unsubscribe(fail);
  expect(await receiveSyncPage('p', page, destination)).toEqual({ results: ['received', 'received'], commit: page.commit, nextCursor: 'next' });
  expect((await receiveSyncPage('p', page, destination)).results).toEqual(['duplicate', 'duplicate']);
  expect(await destination.table('syncEvents').count()).toBe(2);
  const changed = await validateSyncBatch({ ...batches[1].batch, events: batches[1].batch.events.map(event => ({ ...event, occurredAt: '2026-01-01T00:00:00.000Z' })) });
  const conflict = { ...page, batches: [page.batches[0], { batch: changed.batch, hash: changed.hash, blobSha: page.batches[1].blobSha }] };
  expect((await receiveSyncPage('p', conflict, destination)).results).toEqual(['duplicate', 'conflict']);
  expect(await destination.table('syncConflicts').count()).toBe(1);
  expect(await destination.table('syncEvents').count()).toBe(2);
  await expect(receiveSyncPage('p', { ...page, batches: [page.batches[0]] }, destination)).rejects.toThrow('SYNC_PAGE_INVALID');
  await expect(receiveSyncPage('p', { ...page, batches: [page.batches[0], page.batches[0]] }, destination)).rejects.toThrow('SYNC_INTEGRITY');
  await expect(receiveSyncPage('wrong', page, destination)).rejects.toThrow('SYNC_INTEGRITY');
  const fresh = device();
  const foreign = await validateSyncBatch({ ...batches[1].batch, profileId: 'other' });
  await expect(receiveSyncPage('p', { ...page, batches: [page.batches[0], { batch: foreign.batch, hash: foreign.hash, blobSha: page.batches[1].blobSha }] }, fresh)).rejects.toThrow('SYNC_INTEGRITY');
  expect(await fresh.table('syncEvents').count()).toBe(0);
  expect(await fresh.table('syncBatches').count()).toBe(0);
  await expect(receiveSyncPage('p', { ...page, batches: [page.batches[0], { ...page.batches[1], hash: '0'.repeat(64) }] }, fresh)).rejects.toThrow('SYNC_INTEGRITY');
  expect(await fresh.table('syncClocks').count()).toBe(0);
});


for (const phase of ['lookup', 'commit']) it(`waits for out-of-order receipt checks during ${phase}`, async () => {
  const database = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  const batches = await Promise.all([1, 2].map(async counter => {
    const { batch, hash } = await validateSyncBatch({
      product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'peer', batchId: 'batch-' + counter,
      events: [{ id: 'event-' + counter, deviceId: 'peer', counter, occurredAt: '2026-01-01T00:00:00.000Z',
        type: 'saved_item', payload: { memoryId: 'sense-' + counter, saved: true } }],
    });
    return { batch, hash, blobSha: String(counter).repeat(40) };
  }));
  const known = batches.map(({ batch: { deviceId, batchId }, blobSha }) => ({ deviceId, batchId, blobSha }));
  const page = { scope, commit: 'c'.repeat(40), cursor: 'first', total: 2, files: known.map(file => ({ ...file, bytes: 2000 })) };
  await receiveSyncPage('p', { ...page, batches }, database, scope);
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  const first = vi.spyOn(crypto.subtle, 'digest').mockImplementationOnce(async (...args) => {
    const result = await digest(...args);
    await new Promise(resolve => setTimeout(resolve, 30));
    return result;
  });
  try {
    if (phase === 'lookup') expect(await knownSyncFiles('p', scope, known, database)).toEqual(known);
    else {
      await receiveSyncPage('p', { ...page, cursor: 'second', batches: [] }, database, { ...scope, previousCursor: 'first' });
      expect(await readSyncDownload('p', scope, database)).toMatchObject({ cursor: 'second', processed: 2 });
    }
    expect(first).toHaveBeenCalledTimes(2);
  } finally { first.mockRestore(); }
});

it('persists account-bound receipts and progress with page data, rejects stale tabs and missing cached batches', async () => {
  const source = device(), destination = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, source);
  const stored = (await pendingSyncBatch('p', source))!;
  const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  const file = { deviceId: stored.deviceId, batchId: stored.batchId, blobSha: 'b'.repeat(40), bytes: 2000 };
  const page = { scope, commit: 'a'.repeat(40), cursor: 'first', nextCursor: 'second', total: 2, files: [file], batches: [{ batch: stored.batch, hash: stored.hash, blobSha: file.blobSha }] };
  const known = [{ deviceId: file.deviceId, batchId: file.batchId, blobSha: file.blobSha }];
  expect(await knownSyncFiles('p', scope, known, destination)).toEqual([]);
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  destination.table('syncDownloads').hook('creating', fail);
  await expect(receiveSyncPage('p', page, destination, scope)).rejects.toThrow('STORAGE_FAILURE');
  for (const name of ['syncEvents', 'syncBatches', 'syncClocks', 'syncReceipts', 'syncDownloads']) expect(await destination.table(name).count()).toBe(0);
  destination.table('syncDownloads').hook('creating').unsubscribe(fail);
  await receiveSyncPage('p', page, destination, scope);
  destination.close(); await destination.open();
  expect(await readSyncDownload('p', scope, destination)).toMatchObject({ cursor: 'first', nextCursor: 'second', commit: page.commit });
  expect(await knownSyncFiles('p', scope, known, destination)).toEqual(known);
  const otherAccount = { ...scope, accountId: 2 }, rebound = { ...scope, bindingVersion: 'c'.repeat(43) };
  expect(await readSyncDownload('p', otherAccount, destination)).toBeUndefined();
  expect(await knownSyncFiles('p', otherAccount, known, destination)).toEqual([]);
  expect(await knownSyncFiles('p', rebound, known, destination)).toEqual([]);
  await expect(receiveSyncPage('p', page, destination, otherAccount)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  const second = { ...page, cursor: 'second', nextCursor: undefined, batches: [] };
  await expect(receiveSyncPage('p', second, destination, scope)).rejects.toThrow('SYNC_DOWNLOAD_CHANGED');
  await receiveSyncPage('p', second, destination, { ...scope, expectedCursor: 'second' });
  expect(await readSyncDownload('p', scope, destination)).toMatchObject({ cursor: 'second' });
  expect((await readSyncDownload('p', scope, destination))?.nextCursor).toBeUndefined();
  await expect(receiveSyncPage('p', page, destination, { ...scope, expectedCursor: 'second' })).rejects.toThrow('SYNC_DOWNLOAD_CHANGED');
  await destination.table('syncBatches').delete(['p', file.deviceId, file.batchId]);
  expect(await knownSyncFiles('p', scope, known, destination)).toEqual([]);
  await expect(receiveSyncPage('p', { ...page, cursor: 'new-round', batches: [] }, destination, { ...scope, previousCursor: 'second' })).rejects.toThrow('SYNC_RECEIPT_MISSING');
  expect((await readSyncDownload('p', scope, destination))?.cursor).toBe('second');
  await destination.table('syncDownloads').clear();
  await expect(receiveSyncPage('p', page, destination, { ...scope, previousCursor: 'second' })).rejects.toThrow('SYNC_DOWNLOAD_CHANGED');
  expect(await readSyncDownload('p', scope, destination)).toBeUndefined();
});

it('checks restored logical profiles and retained conflict payloads before skipping immutable files', async () => {
  const source = device(), destination = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, source);
  const original = (await pendingSyncBatch('p', source))!;
  const changed = await validateSyncBatch({ ...original.batch, events: original.batch.events.map(event => ({ ...event, occurredAt: '2026-01-01T00:00:00.000Z' })) });
  await destination.table('syncClocks').put({ profileId: 'restored', logicalProfileId: 'p', deviceId: 'restored-device', counter: 0 });
  await receiveSyncBatch('restored', original.batch, original.hash, destination);
  const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  const file = { deviceId: original.deviceId, batchId: original.batchId, blobSha: 'b'.repeat(40), bytes: 2000 };
  const page = { scope, commit: 'a'.repeat(40), cursor: 'first', total: 1, files: [file], batches: [{ batch: changed.batch, hash: changed.hash, blobSha: file.blobSha }] };
  expect((await receiveSyncPage('restored', page, destination, scope)).results).toEqual(['conflict']);
  const known = [{ deviceId: file.deviceId, batchId: file.batchId, blobSha: file.blobSha }];
  expect(await knownSyncFiles('restored', scope, known, destination)).toEqual(known);
  await destination.table('syncConflicts').update(['restored', changed.hash], { batch: original.batch });
  expect(await knownSyncFiles('restored', scope, known, destination)).toEqual([]);
  await expect(receiveSyncPage('wrong-profile', { ...page, files: [], batches: [] }, destination, scope)).rejects.toThrow('SYNC_INTEGRITY');
  expect(await destination.table('syncDownloads').get(['wrong-profile', 1, scope.bindingVersion])).toBeUndefined();
});


it.each(['complete', 'peer', 'partial', 'old format', 'wrong count', 'replay', 'no blob', 'storage failure'])(
  'advances only an uninterrupted append together with its receipt (%s)', async scenario => {
    const database = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
    const parent = 'b'.repeat(40), commit = 'c'.repeat(40);
    const prior = { ...scope, format: scenario === 'old format' ? 11 : 12, commit: parent, cursor: 'page',
      total: 1, processed: scenario === 'partial' ? 0 : 1, ...(scenario === 'partial' && { nextCursor: 'continue' }) };
    await database.table('syncDownloads').put(prior);
    await database.table('syncReceipts').put({ ...scope, deviceId: 'peer', batchId: 'history' });
    await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database);
    const stored = (await nextSyncUpload('p', scope, database))!;
    const expected = { scope, deviceId: stored.deviceId, batchId: stored.batchId, hash: stored.hash };
    const ack = { scope, batchId: stored.batchId, hash: stored.hash, previouslyWritten: scenario === 'replay',
      blobSha: scenario === 'no blob' ? undefined : 'e'.repeat(40),
      append: { parent: scenario === 'peer' ? 'f'.repeat(40) : parent, commit, total: scenario === 'wrong count' ? 3 : 2 } };
    const confirm = () => confirmSyncUpload('p', expected, ack, database);
    if (scenario === 'storage failure') {
      database.table('syncReceipts').hook('creating', () => { throw new Error('STORAGE_FAILURE'); });
      await expect(confirm()).rejects.toThrow('STORAGE_FAILURE');
      expect(await nextSyncUpload('p', scope, database)).toEqual(stored);
    } else await confirm();
    const after = await readSyncDownload('p', scope, database);
    if (scenario === 'complete') {
      expect(after).toMatchObject({ commit, total: 2, processed: 2 });
      expect(after?.cursor).not.toBe(prior.cursor);
    } else expect(after).toEqual(prior);
  });

it('persists scoped upload receipts without trusting another account or binding generation', async () => {
  const database = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database);
  const stored = (await nextSyncUpload('p', scope, database))!;
  const expected = { scope, deviceId: stored.deviceId, batchId: stored.batchId, hash: stored.hash };
  const ack = { scope, batchId: stored.batchId, hash: stored.hash, previouslyWritten: false, blobSha: 'e'.repeat(40) };
  const file = { deviceId: stored.deviceId, batchId: stored.batchId, blobSha: ack.blobSha };
  for (const invalid of [{ ...ack, hash: '0'.repeat(64) }, { ...ack, batchId: 'other' }, { ...ack, scope: { ...scope, accountId: 2 } }, { ...ack, scope: { ...scope, bindingVersion: 'b'.repeat(43) } }]) {
    await expect(confirmSyncUpload('p', expected, invalid, database)).rejects.toThrow('SYNC_ACK_INVALID');
  }
  expect(await database.table('syncUploads').count()).toBe(0);
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  database.table('syncBatches').hook('updating', fail);
  await expect(confirmSyncUpload('p', expected, ack, database)).rejects.toThrow('STORAGE_FAILURE');
  expect(await database.table('syncUploads').count()).toBe(0);
  expect(await database.table('syncReceipts').count()).toBe(0);
  expect(await nextSyncUpload('p', scope, database)).toEqual(stored);
  database.table('syncBatches').hook('updating').unsubscribe(fail);
  await confirmSyncUpload('p', expected, ack, database);
  await confirmSyncUpload('p', expected, { ...ack, previouslyWritten: true }, database);
  database.close(); await database.open();
  expect(await nextSyncUpload('p', scope, database)).toBeUndefined();
  expect(await knownSyncFiles('p', scope, [file], database)).toEqual([file]);
  expect(await knownSyncFiles('p', scope, [{ ...file, blobSha: '1'.repeat(40) }], database)).toEqual([]);
  for (const changed of [{ ...scope, accountId: 2 }, { ...scope, bindingVersion: 'b'.repeat(43) }]) {
    expect(await knownSyncFiles('p', changed, [file], database)).toEqual([]);
    expect((await nextSyncUpload('p', changed, database))?.batch).toEqual(stored.batch);
  }
  await expect(nextSyncUpload('p', { ...scope, profileId: 'foreign' }, database)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  await database.table('syncBatches').update(['p', stored.deviceId, stored.batchId], { hash: '0'.repeat(64) });
  await expect(nextSyncUpload('p', scope, database)).rejects.toThrow('SYNC_INTEGRITY');
});


it('does not upload quarantined profiles and does not inherit another destination receipt for received batches', async () => {
  const source = device(), destination = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, source);
  const stored = (await nextSyncUpload('p', scope, source))!;
  await receiveSyncBatch('p', stored.batch, stored.hash, destination);
  expect((await nextSyncUpload('p', scope, destination))?.batch).toEqual(stored.batch);
  const changed = await validateSyncBatch({ ...stored.batch, events: stored.batch.events.map(event => ({ ...event, occurredAt: '2025-01-01T00:00:00.000Z' })) });
  expect(await receiveSyncBatch('p', changed.batch, changed.hash, destination)).toBe('conflict');
  await expect(nextSyncUpload('p', scope, destination)).rejects.toThrow('SYNC_BATCH_CONFLICT');
});


it('exports both validated conflict copies without mutations or foreign-profile access', async () => {
  const database = device();
  const event = { id: 'conflicting-event', deviceId: 'remote', counter: 1, occurredAt: '2026-09-30T00:00:00.000Z', type: 'saved_item', payload: { memoryId: 'sense', saved: true } };
  const original = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: 'fixed', events: [event] });
  await receiveSyncBatch('p', original.batch, original.hash, database);
  for (const batchId of ['fixed', 'different']) {
    const incoming = await validateSyncBatch({ ...original.batch, batchId, events: [{ ...event, payload: { ...event.payload, saved: false } }] });
    expect(await receiveSyncBatch('p', incoming.batch, incoming.hash, database)).toBe('conflict');
    const before = await Promise.all(database.tables.map(table => table.toArray()));
    const report = await syncConflictReport('p', incoming.hash, database);
    const prior = { ...event, payload: { saved: true } };
    expect(report.incoming).toEqual({ batch: { ...incoming.batch, events: [{ ...event, payload: { saved: false } }] }, hash: incoming.hash });
    expect(report.originalEvents).toEqual([prior]);
    expect(report.originalBatch).toEqual(batchId === 'fixed' ? { batch: { ...original.batch, events: [prior] }, hash: original.hash } : undefined);
    expect(report.conflictingEventIds).toEqual([event.id]);
    expect(await Promise.all(database.tables.map(table => table.toArray()))).toEqual(before);
    await expect(syncConflictReport('other', incoming.hash, database)).rejects.toThrow('NOT_FOUND');
    await expect(syncConflictReport('p', '../invalid', database)).rejects.toThrow('SYNC_INTEGRITY');
  }
  await expect(nextSyncUpload('p', { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) }, database)).rejects.toThrow('SYNC_BATCH_CONFLICT');
});


it('keeps private payloads out of conflict reports while identifying changes hidden by redaction', async () => {
  const at = '2026-09-30T00:00:00.000Z', id = crypto.randomUUID(), hash = 'a'.repeat(64);
  const privateText = 'privatea', scope = { area: 'tree', target: privateText };
  const examples = [
    { formatVersion: 3, events: [
      { type: 'setting', payload: { key: 'aiKeys', value: JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iterations: 210000, salt: privateText.repeat(3), iv: privateText.repeat(2), data: privateText.repeat(5) }) } },
      { type: 'lookup', payload: { kind: 'tree', term: privateText, lookedUpAt: at, diagram: { root: 'n', nodes: [{ id: 'n', children: [], label: privateText }] } } },
      { type: 'lookup_remove', payload: { kind: 'dictionary', term: privateText, seen: {} } },
      { type: 'lookup_clear', payload: { seen: { [privateText]: 1 } } },
      { type: 'saved_item', payload: { memoryId: privateText, saved: true } },
      { type: 'exposure', payload: { sessionId: privateText, rootId: privateText, questionId: privateText, materialId: privateText, variantGroup: privateText } },
      { type: 'completion', payload: { recordId: privateText, sessionId: privateText, rootId: privateText, questionId: privateText, goalId: privateText, contentHash: hash, skill: 'reading', level: 'B1', mode: 'practice', correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 } } },
      { type: 'deletion', payload: { target: 'record', targetId: privateText } },
      { type: 'installation', payload: { contentId: privateText, contentHash: hash, wanted: true } },
      { type: 'completion_timing', payload: { sourceId: privateText, sourceHash: hash, time: at } },
      { type: 'review_timing', payload: { memoryId: privateText, sourceId: privateText, sourceHash: hash, time: at } },
      { type: 'memory_review', payload: { memoryId: privateText, rating: 1, configId: privateText, assistance: { answerRevealed: false, hintUsed: false } } },
    ] },
    { formatVersion: 4, events: [
      { type: 'writing_version', payload: { id, revision: crypto.randomUUID(), parents: [], updatedAt: at, deleted: false, title: privateText, folder: privateText, markdown: privateText, docx: privateText, originalDocx: privateText } },
    ] },
    { formatVersion: 5, events: [
      { type: 'growth_piece', payload: { hash, data: privateText.repeat(1000) } },
      { type: 'growth_change', payload: { id: privateText, apply: true, look: {}, art: { body: [hash], assets: { [privateText]: [hash] } } } },
    ] },
    { formatVersion: 6, events: [{ type: 'growth_activity', payload: { contentHash: hash, skill: 'reading', mode: 'practice', items: [{ rootId: privateText, questionId: privateText, slots: 1 }] } }] },
    { formatVersion: 7, events: [
      { type: 'assistant_part', payload: { id, scope, role: 'assistant', content: privateText, changes: privateText } },
      { type: 'assistant_chat', payload: { id, scope, updated: 1, parts: [id] } },
    ] },
    { formatVersion: 8, events: [{ type: 'submitted_answer', payload: { recordId: privateText, sessionId: privateText, questionId: privateText, rootId: privateText, contentHash: hash, title: privateText, prompt: privateText, answer: privateText } }] },
    { formatVersion: 9, events: [{ type: 'practice_part', payload: { sessionId: privateText, contentHash: hash, kind: 'progress', revision: id, digest: hash, index: 0, count: 1, text: privateText } }] },
    { formatVersion: 10, events: [{ type: 'tree_preset', payload: { id, mode: 'syntax', preset: { name: privateText, theory: theoryPresets.bare, display: initialDisplay, language: 'en' } } }] },
  ];
  for (const { formatVersion, events } of examples) {
    const database = device(), batchId = formatVersion >= 6 ? `lf${formatVersion}-${crypto.randomUUID()}` : 'fixed';
    const original = await validateSyncBatch({ product: 'Lingfern', formatVersion, profileId: 'p', deviceId: 'remote', batchId,
      events: events.map((item, index) => ({ ...item, id: `event-${index}`, deviceId: 'remote', counter: index + 1, occurredAt: at })) });
    const incoming = await validateSyncBatch(JSON.parse(JSON.stringify(original.batch).replaceAll(privateText, 'privateb')));
    await receiveSyncBatch('p', original.batch, original.hash, database);
    expect(await receiveSyncBatch('p', incoming.batch, incoming.hash, database)).toBe('conflict');
    const before = await Promise.all(database.tables.map(table => table.toArray()));
    const report = await syncConflictReport('p', incoming.hash, database);
    expect(JSON.stringify(report), `format ${formatVersion}`).not.toMatch(/private[ab]/);
    expect(report).toMatchObject({ incoming: { hash: incoming.hash }, originalBatch: { hash: original.hash },
      conflictingEventIds: original.batch.events.map(event => event.id) });
    expect(await Promise.all(database.tables.map(table => table.toArray()))).toEqual(before);
  }
});

it('compares colliding event IDs across batches and types without flagging equal or new events', async () => {
  const database = device();
  const common = { deviceId: 'remote', occurredAt: '2026-09-30T00:00:00.000Z', counter: '9007199254740992' };
  const same = { ...common, id: 'same', type: 'preferences', payload: { interests: [], purpose: 'pleasure', completed: true, step: 4 } };
  const original = await validateSyncBatch({ product: 'Lingfern', formatVersion: 2, profileId: 'p', deviceId: 'remote', batchId: 'before',
    events: [same, { ...common, id: 'changed', type: 'lookup', payload: { kind: 'grammar', term: 'private query', lookedUpAt: common.occurredAt } }] });
  const incoming = await validateSyncBatch({ ...original.batch, batchId: 'after', events: [same,
    { ...common, id: 'changed', type: 'saved_item', payload: { memoryId: 'private bookmark', saved: true } },
    { ...common, id: 'new', type: 'setting', payload: { key: 'theme', value: 'dark' } }] });
  await receiveSyncBatch('p', original.batch, original.hash, database);
  expect(await receiveSyncBatch('p', incoming.batch, incoming.hash, database)).toBe('conflict');
  const report = await syncConflictReport('p', incoming.hash, database);
  expect(report.conflictingEventIds).toEqual(['changed']);
  expect(report.originalBatch).toBeUndefined();
  expect(report.originalEvents.map(event => event.payload)).toEqual([{}, { kind: 'grammar' }]);
  expect(report.incoming.batch.events.map(event => event.payload)).toEqual([{}, { saved: true }, { key: 'theme' }]);
  expect(report.originalEvents[0].counter).toBe(common.counter);
  expect(JSON.stringify(report)).not.toMatch(/private|pleasure|dark/);
});

it('returns the immutable batch another reader seals between the pending and event queries', async () => {
  const database = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database);
  const first = database.Collection.prototype.first;
  let interleaved = false, concurrent: Awaited<ReturnType<typeof pendingSyncBatch>>;
  const query = vi.spyOn(database.Collection.prototype, 'first').mockImplementation(function (this: Dexie.Collection) {
    return first.call(this, value => value).then(async value => {
      if (!interleaved && value === undefined) {
        interleaved = true;
        concurrent = await pendingSyncBatch('p', database);
      }
      return value;
    });
  });
  try {
    const selected = await pendingSyncBatch('p', database);
    expect(interleaved).toBe(true); expect(concurrent).toBeDefined();
    expect(selected).toEqual(concurrent);
  } finally { query.mockRestore(); }
});

it.each([
  { boundary: 'UTF-8 bytes', memoryId: '词'.repeat(140) + '😀"\\'.repeat(5) },
  { boundary: '500 events', memoryId: 'sense' },
])('seals the same ordered prefix at the $boundary boundary and retains the remainder', async ({ boundary, memoryId }) => {
  const database = device();
  const events: SyncEvent[] = Array.from({ length: 501 }, (_, index) => ({ id: `event-${String(index).padStart(4, '0')}`, deviceId: 'source-device', counter: index + 1, occurredAt: '2026-01-01T00:00:00.000Z', type: 'saved_item', payload: { memoryId, saved: index % 2 === 0 } }));
  await database.table('syncClocks').put({ profileId: 'p', deviceId: 'source-device', counter: events.length });
  await database.table('syncEvents').bulkAdd(events.map(event => ({ ...event, profileId: 'p' })));
  const first = (await pendingSyncBatch('p', database))!;
  expect(first.batch.events).toEqual(events.slice(0, first.batch.events.length));
  const validated = await validateSyncBatch(first.batch);
  expect(validated.hash).toBe(first.hash);
  expect(validated.bytes.length).toBeLessThanOrEqual(syncByteLimit);
  if (boundary === 'UTF-8 bytes') {
    expect(first.batch.events.length).toBeGreaterThan(0);
    expect(first.batch.events.length).toBeLessThan(500);
    const extended = { ...first.batch, events: events.slice(0, first.batch.events.length + 1) };
    expect(new TextEncoder().encode(canonicalJson(extended)).byteLength).toBeGreaterThan(syncByteLimit);
  } else expect(first.batch.events).toHaveLength(500);
  expect(await pendingSyncBatch('p', database)).toEqual(first);
  await confirmSyncBatch('p', first.deviceId, first.batchId, first.hash, database);
  const second = (await pendingSyncBatch('p', database))!;
  expect(second.batch.events).toEqual(events.slice(first.batch.events.length));
  expect(await database.table('syncEvents').where('profileId').equals('p').filter(event => !event.batchId).count()).toBe(0);
  await confirmSyncBatch('p', second.deviceId, second.batchId, second.hash, database);
  expect(await pendingSyncBatch('p', database)).toBeUndefined();
});

it('rolls back fresh events in a mixed duplicate batch when a later bulk write fails', async () => {
  const source = device(), destination = device();
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'original', saved: true } }, source);
  const original = (await pendingSyncBatch('p', source))!;
  await receiveSyncBatch('p', original.batch, original.hash, destination);
  const fresh = [2, 3].map(counter => ({ ...original.batch.events[0], id: `fresh-${counter}`, counter, payload: { memoryId: `sense-${counter}`, saved: true } }));
  const incoming = await validateSyncBatch({ ...original.batch, batchId: 'mixed-batch', events: [...original.batch.events, ...fresh] });
  const before = await Promise.all(['syncEvents', 'syncBatches', 'syncClocks'].map(name => destination.table(name).toArray()));
  const fail = (_key: unknown, value: { id: string }) => { if (value.id === 'fresh-3') throw new Error('STORAGE_FAILURE'); };
  destination.table('syncEvents').hook('creating', fail);
  await expect(receiveSyncBatch('p', incoming.batch, incoming.hash, destination)).rejects.toThrow('STORAGE_FAILURE');
  expect(await Promise.all(['syncEvents', 'syncBatches', 'syncClocks'].map(name => destination.table(name).toArray()))).toEqual(before);
  destination.table('syncEvents').hook('creating').unsubscribe(fail);
  expect(await receiveSyncBatch('p', incoming.batch, incoming.hash, destination)).toBe('received');
  expect(await readSyncEvents('p', destination)).toEqual(incoming.batch.events);
  expect(await destination.table('syncClocks').get('p')).toMatchObject({ counter: 3 });
});

it('checks quarantine before offering an earlier pending batch', async () => {
  const database = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } }, database);
  const pending = (await pendingSyncBatch('p', database))!;
  const incoming = await validateSyncBatch({ ...pending.batch, deviceId: 'zzz',
    events: pending.batch.events.map(event => ({ ...event, deviceId: 'zzz' })) });
  expect(await receiveSyncBatch('p', incoming.batch, incoming.hash, database)).toBe('conflict');
  await expect(nextSyncUpload('p', scope, database)).rejects.toThrow('SYNC_BATCH_CONFLICT');
});

it('stops reading batch bodies after finding an upload across receipt pages', async () => {
  const database = device(), scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  const deviceId = 'source', batches = database.table('syncBatches');
  const rows = await Promise.all(Array.from({ length: 64 }, async (_, i) => {
    const batchId = 'batch-' + String(i).padStart(2, '0');
    const { batch, hash } = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId, batchId,
      events: [{ id: 'event-' + i, deviceId, counter: i + 1, occurredAt: '2026-04-01T00:00:00.000Z',
        type: 'saved_item', payload: { memoryId: 'word-' + i, saved: true } }] });
    return { profileId: 'p', deviceId, batchId, batch, hash, state: 'confirmed' };
  }));
  await batches.bulkAdd([...rows].reverse());
  const receipts = rows.slice(0, 21).map(({ batchId, hash }) => ({ ...scope, deviceId, batchId, hash }));
  await database.table('syncUploads').bulkAdd(receipts.slice(0, 10));
  await database.table('syncReceipts').bulkAdd(receipts.slice(10).map(row => ({ ...row, blobSha: 'c'.repeat(40) })));
  let reads = 0;
  const observe = (row: unknown) => { reads++; return row; };
  batches.hook('reading', observe);
  try { expect(await nextSyncUpload('p', scope, database)).toEqual(rows[21]); }
  finally { batches.hook('reading').unsubscribe(observe); }
  expect(reads).toBeLessThan(rows.length);
  expect(await nextSyncUpload('p', { ...scope, bindingVersion: 'b'.repeat(43) }, database)).toEqual(rows[0]);
  await database.table('syncUploads').put({ ...receipts[16], hash: rows[15].hash });
  await database.table('syncReceipts').put({ ...receipts[16], hash: rows[17].hash });
  await expect(nextSyncUpload('p', scope, database)).resolves.toEqual(rows[16]);
  await batches.put({ ...rows.at(-1)!, state: 'conflict' });
  await expect(nextSyncUpload('p', scope, database)).rejects.toThrow('SYNC_BATCH_CONFLICT');
});
