import { sha256Hex } from '../shared/digest';
import Dexie from 'dexie';
import { compareSyncCounters, incrementSyncCounter, maxSyncCounter, type SyncCounter } from '../shared/syncCounter';
import { db, type Attempt } from './tables';
import { batchExtension, visibleSyncBatch, isolatedFormat, isMediaBatch, assertSyncObservation, canonicalJson, hasExtendedSyncCounter, hasTreeLookup, legacyKeyEvent, syncAcknowledgementSchema, syncDownloadFormat, syncDownloadScopeSchema, syncKnownFilesSchema, syncChangesSchema, compareSyncEvents, mergeSyncEvents, syncSnapshot, syncEventSchema, validateSyncBatch, syncByteLimit, syncReferenceLimit, type SyncBatch, type SyncEvent, type SyncDownloadScope } from '../shared/sync';
import { profileIdSchema } from '../shared/repository';

export type StoredEvent = SyncEvent & { profileId: string; batchId?: string };
export const receivedPurgeKey = (profile: string) => `profile:${profile}:receivedPurge`;
export const resealedPartKey = (profile: string, id: string) => `profile:${profile}:resealedPart:${id}`;
export const practiceGuardKey = (profile: string, session: string) => `profile:${profile}:practiceGuard:${session}`;
type ChatChange = Extract<SyncEvent, { type: 'assistant_chat' }>['payload'];
export const chatKey = ({ scope, id }: Pick<ChatChange, 'scope' | 'id'>) => JSON.stringify([scope.area, scope.target, id]);
export type StoredBatch = { profileId: string; deviceId: string; batchId: string; hash: string; batch: SyncBatch; state: 'pending' | 'confirmed' | 'received' | 'conflict' };
export type Clock = { profileId: string; deviceId: string; counter: SyncCounter; logicalProfileId?: string; localRevision?: number; deleted?: true };
export type NewEvent = SyncEvent extends infer Event ? Event extends Exclude<SyncEvent, { type: 'installation' }> ? Pick<Event, 'type' | 'payload'> : never : never;

export async function syncReference(reference: string) {
  if (reference.length <= syncReferenceLimit) return reference;
  return 'sha256:' + await sha256Hex(reference);
}

// Match immutable completion and deletion IDs, including 80 + 1 + 80 character pairs.
export function practiceRecordIds(sessionId: string, questionIds: readonly string[]) {
  const prefix = sessionId + ':';
  const long = questionIds.filter(id => prefix.length + id.length > syncReferenceLimit);
  // Keep long scans in the same transaction even when no hashing is needed.
  if (!long.length) return Dexie.Promise.resolve((id: string) => prefix + id);
  return Dexie.waitFor(Promise.all(long.map(id => syncReference(prefix + id)))).then(refs => {
    const aliases = new Map(long.map((id, index) => [id, refs[index]]));
    return (id: string) => aliases.get(id) ?? prefix + id;
  });
}

// Older restored sessions kept the raw composite in IndexedDB. Keep local keys intact.
export async function boundedAttempts(rows: Attempt[]) {
  const long = rows.filter(row => (row.syncRecordId ?? row.id).length > syncReferenceLimit);
  if (!long.length) return rows;
  const refs = await Dexie.waitFor(Promise.all(long.map(row => syncReference(row.syncRecordId ?? row.id))));
  const aliases = new Map(long.map((row, index) => [row, refs[index]]));
  return rows.map(row => aliases.has(row) ? { ...row, syncRecordId: aliases.get(row)! } : row);
}

export async function boundedReferences(value: NewEvent): Promise<NewEvent> {
  if (value.type === 'preferences' || value.type === 'setting') return value;
  const payload = { ...value.payload } as Record<string, unknown>;
  for (const key of ['recordId', 'questionId', 'rootId', 'goalId', 'materialId', 'variantGroup', 'memoryId', 'targetId']) {
    const reference = payload[key];
    if (typeof reference === 'string' && reference.length > syncReferenceLimit) payload[key] = await syncReference(reference);
  }
  return { ...value, payload } as NewEvent;
}

export async function appendSyncEvent(profileId: string, value: NewEvent, database: Dexie = db, identity: { id?: string; occurredAt?: string } = {}) {
  if (legacyKeyEvent(value)) throw new Error('API_KEYS_LOCAL');
  profileIdSchema.parse(profileId);
  return database.transaction('rw', database.table('syncEvents'), database.table('syncClocks'), async () => {
    const clock: Clock = await database.table('syncClocks').get(profileId) ?? { profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId };
    if (clock.deleted) throw new Error('PROFILE_DELETED');
    const bounded = await Dexie.waitFor(boundedReferences(value));
    const event = syncEventSchema.parse({ ...bounded, id: identity.id ?? crypto.randomUUID(), deviceId: clock.deviceId, counter: incrementSyncCounter(clock.counter), occurredAt: identity.occurredAt ?? new Date().toISOString() });
    assertSyncObservation(event);
    await database.table('syncEvents').add({ ...event, profileId });
    await database.table('syncClocks').put({ ...clock, counter: event.counter, localRevision: (clock.localRevision ?? 0) + 1 });
    return event;
  });
}

function eventFields({ profileId: _profile, batchId: _batch, ...event }: StoredEvent): SyncEvent {
  void _profile; void _batch;
  return event;
}
const unstored = (row: StoredEvent) => syncEventSchema.parse(eventFields(row));

export function treeSnapshotFits(row: StoredEvent, logicalProfileId: string) {
  const single = { product: 'Lingfern', formatVersion: 3, profileId: logicalProfileId, deviceId: row.deviceId,
    batchId: '00000000-0000-4000-8000-000000000000', events: [unstored(row)] };
  return new TextEncoder().encode(canonicalJson(single)).byteLength <= syncByteLimit;
}

export const writingCheckpointInterval = 30_000;
type UploadOptions = { skipWriting?: boolean; skipMedia?: boolean; writingBefore?: number };

function eligibleBatch({ batch }: StoredBatch, options: UploadOptions) {
  return (!options.skipWriting || batch.formatVersion !== 4)
    && (!options.skipMedia || !isMediaBatch(batch.formatVersion))
    && !batch.events.some(legacyKeyEvent);
}

export async function nextWritingCheckpoint(profileId: string, database: Dexie = db) {
  const rows = await database.table('syncEvents').where('[profileId+type]').equals([profileId, 'writing_version'])
    .filter((row: StoredEvent) => !row.batchId).toArray() as StoredEvent[];
  const now = Date.now();
  return rows.reduce((earliest, row) => Math.min(earliest, Math.min(now, Date.parse(row.occurredAt)) + writingCheckpointInterval), Infinity);
}

type ChatIndexEvent = Extract<StoredEvent, { type: 'assistant_chat' }>;
type ArtworkEvent = Extract<StoredEvent, { type: 'growth_change' }>;
type GrowthBoundary = { deletion: string; restored?: ArtworkEvent; indexed: Set<string> };

// The existing v7 event ID is opaque to older readers. Tag new indexes
// with the last observed work deletion, never with message content.
const growthChatId = /^gc1-(0|[a-f0-9]{24})-[a-f0-9]{32}$/;
export const growthChatEventId = (deletion?: string) => `gc1-${deletion ?? '0'}-${crypto.randomUUID().replaceAll('-', '')}`;

// Artwork and conversation batches arrive independently. The work may have
// been deleted before another device knew which thread IDs to clear.
export async function growthChatBoundaries(database: Dexie, profileId: string, changes: ChatIndexEvent[], only?: string) {
  const events = database.table<StoredEvent>('syncEvents');
  const boundaries = new Map<string, GrowthBoundary>();
  const removed = new Map<string, ChatChange>();
  const artwork = (await events.where('[profileId+type]').equals([profileId, 'growth_change']).toArray())
    .filter((row): row is ArtworkEvent => row.type === 'growth_change' && !!row.payload && typeof row.payload === 'object'
      && (!only || row.payload.id === only)).sort(compareSyncEvents);
  for (const row of artwork) {
    const { id } = row.payload;
    if ('remove' in row.payload) boundaries.set(id, { deletion: row.id, indexed: new Set() });
    else {
      const boundary = boundaries.get(id);
      if (boundary) boundary.restored ??= row;
    }
  }
  if (boundaries.size) await Dexie.waitFor(Promise.all([...boundaries.values()].map(async boundary => {
    boundary.deletion = (await sha256Hex(boundary.deletion)).slice(0, 24);
  })));
  // Legacy indexes have no work marker. A late index can sort after both
  // deletion and recreation. Check its first fragment and the author's work.
  const first = new Map<string, { row: ChatIndexEvent; restored: ArtworkEvent; part: string }>();
  for (const row of changes) {
    const { scope, id } = row.payload;
    if (scope.area !== 'growth' || only && scope.target !== only || 'remove' in row.payload) continue;
    const boundary = boundaries.get(scope.target);
    const marker = growthChatId.exec(row.id)?.[1], key = chatKey(row.payload);
    boundary?.indexed.add(id);
    if ((marker && marker !== (boundary?.deletion ?? '0')) || (boundary && !boundary.restored)) removed.set(key, row.payload);
    if (!boundary?.restored || removed.has(key)) continue;
    const previous = first.get(key);
    if (!previous || compareSyncEvents(row, previous.row) < 0) first.set(key, { row, restored: boundary.restored, part: row.payload.parts[0] });
  }
  const check = [...first.values()].filter(({ row }) => !growthChatId.test(row.id) && !removed.has(chatKey(row.payload)));
  if (check.length) {
    const fragments = await events.bulkGet(check.map(({ part }) => [profileId, part]));
    const byWork = new Map<string, ArtworkEvent[]>();
    for (const save of artwork) if (!('remove' in save.payload)) {
      const key = save.deviceId + ':' + save.payload.id;
      if (!byWork.has(key)) byWork.set(key, []);
      byWork.get(key)!.push(save);
    }
    for (const [i, { row, restored }] of check.entries()) {
      const part = fragments[i];
      const prior = byWork.get(row.deviceId + ':' + row.payload.scope.target)?.findLast(save => compareSyncEvents(save, row) < 0);
      if ((prior && compareSyncEvents(prior, restored) < 0) ||
          compareSyncCounters(part?.counter ?? row.counter, restored.counter) <= 0) removed.set(chatKey(row.payload), row.payload);
    }
  }
  return { boundaries, removed };
}

// A local or peer clear can happen after queueing, sealing or selecting a batch.
async function clearedChatText(database: Dexie, profileId: string, rows?: SyncEvent[]) {
  const events = database.table<StoredEvent>('syncEvents');
  const cleared = new Set<string>();
  const changes = await events.where('[profileId+type]').equals([profileId, 'assistant_chat']).toArray() as ChatIndexEvent[];
  for (const { payload } of changes) if ('remove' in payload) cleared.add(chatKey(payload));
  if ((rows ?? changes).some(row => (row.type === 'assistant_part' || row.type === 'assistant_chat') && row.payload.scope.area === 'growth')) {
    const { removed } = await growthChatBoundaries(database, profileId, changes);
    for (const key of removed.keys()) cleared.add(key);
  }
  return (row: SyncEvent) => (row.type === 'assistant_part' || row.type === 'assistant_chat' && !('remove' in row.payload)) &&
    cleared.has(chatKey(row.payload));
}

async function discardClearedText(database: Dexie, profileId: string, rows: StoredEvent[]) {
  const events = database.table<StoredEvent>('syncEvents');
  const cleared = await clearedChatText(database, profileId, rows);
  const stale = (row: StoredEvent) => !row.batchId && cleared(row);
  if (!rows.some(stale)) return false;
  await events.where('[profileId+type]').anyOf([[profileId, 'assistant_chat'], [profileId, 'assistant_part']])
    .filter(stale).delete();
  return true;
}

// Never rewrite an immutable batch. Drop only an unconfirmed local copy and
// reseal surviving events with their original IDs. If a lost acknowledgement
// hid a successful upload, replaying the original still respects the removal.
export async function chatBatchReady(stored: StoredBatch, database: Dexie = db) {
  const { profileId, deviceId, batchId, batch } = stored;
  if (batch.formatVersion !== 7) return true;
  const events = database.table<StoredEvent>('syncEvents'), batches = database.table<StoredBatch>('syncBatches');
  return database.transaction('rw', events, batches, async () => {
    const key = [profileId, deviceId, batchId];
    const current = await batches.get(key);
    if (!current) return false;
    if (current.hash !== stored.hash || current.state === 'conflict') throw new Error('SYNC_LOCAL_CHANGED');
    if (current.state !== stored.state) return false;
    const cleared = await clearedChatText(database, profileId, batch.events);
    if (!batch.events.some(cleared)) return true;
    if (current.state !== 'pending') return false;
    await batches.delete(key);
    await events.where(':id').anyOf(batch.events.map(event => [profileId, event.id]))
      .filter(row => row.deviceId === deviceId && row.batchId === batchId)
      .modify(function (this: { value?: StoredEvent }, row: StoredEvent) {
        if (cleared(row)) delete this.value;
        else delete row.batchId;
      });
    return false;
  });
}

export async function pendingSyncBatch(profileId: string, database: Dexie = db, options: UploadOptions & { chatSurvivors?: Set<string> } = {}): Promise<StoredBatch | undefined> {
  profileIdSchema.parse(profileId);
  const eligiblePending = async () => {
    for (;;) {
      const row = await database.table<StoredBatch>('syncBatches').where('[profileId+state]').equals([profileId, 'pending'])
        .filter(item => eligibleBatch(item, options)).first();
      if (!row || await chatBatchReady(row, database)) return row;
    }
  };
  const pending = await eligiblePending();
  if (pending) return pending;
  // Reseal ordinary events from historical mixed batches without changing the original batch or uploading its keys.
  const mixed = new Set((await database.table('syncBatches').where('profileId').equals(profileId)
    .filter((row: StoredBatch) => row.state !== 'conflict' && row.batch.events.some(legacyKeyEvent)).toArray())
    .map(row => `${row.deviceId}/${row.batchId}`));
  // A local draft saved before the device clock was set back is already due.
  const now = Date.now();
  const writingReady = (timestamp: string) => {
    const saved = Date.parse(timestamp);
    return !options.skipWriting && (saved > now || saved <= (options.writingBefore ?? Infinity));
  };
  const queueable = (row: StoredEvent) => (!row.batchId || mixed.has(`${row.deviceId}/${row.batchId}`)
      || options.chatSurvivors?.has(`${row.deviceId}/${row.batchId}/${row.id}`) === true)
    && row.type !== 'installation' && !legacyKeyEvent(row)
    && (!options.skipMedia || !isMediaBatch(isolatedFormat(row)))
    && (row.type !== 'writing_version' || writingReady(row.occurredAt));
  // Hash outside IndexedDB; compare selected rows before sealing the transaction.
  const selected: StoredEvent[] = await database.table('syncEvents').where('profileId').equals(profileId).filter(queueable).toArray();
  selected.sort(compareSyncEvents);
  // Recheck for batches sealed concurrently after the initial lookup.
  if (!selected.length) return eligiblePending();
  const clock: Clock | undefined = await database.table('syncClocks').get(profileId);
  if (!clock) throw new Error('SYNC_CLOCK_MISSING');
  const batch: SyncBatch = { product: 'Lingfern', formatVersion: 1, profileId: clock.logicalProfileId ?? profileId, deviceId: selected[0].deviceId, batchId: crypto.randomUUID(), events: [] };
  const encoder = new TextEncoder();
  const queue: StoredEvent[] = [];
  for (const row of selected) {
    if (row.type === 'lookup' && row.payload.kind === 'tree') {
      // Oversize snapshots remain in local history and backups.
      if (!treeSnapshotFits(row, batch.profileId)) continue;
    }
    queue.push(row);
    if (queue.length === 500) break;
  }
  if (!queue.length) return eligiblePending();
  batch.deviceId = queue[0].deviceId;
  // Count canonical events and separators without re-encoding the growing batch.
  let byteLength = encoder.encode(canonicalJson(batch)).byteLength;
  let family: SyncBatch['formatVersion'] | undefined;
  for (const row of queue) {
    if (row.deviceId !== batch.deviceId) continue;
    const event = unstored(row);
    const nextFamily = isolatedFormat(event) ?? (hasTreeLookup(event) ? 3 : 1);
    // Interleaved learning and activity records share a logical clock, but
    // travel in distinct formats. Keep the order within each device/format.
    if (family !== undefined && nextFamily !== family) continue;
    if (!family && nextFamily >= 6) {
      batch.batchId = `lf${nextFamily}-${batch.batchId}`;
      // Include both the filename prefix and any extra digit in formatVersion.
      byteLength += 2 + 2 * String(nextFamily).length;
    }
    const addedBytes = encoder.encode(canonicalJson(event)).byteLength + (batch.events.length ? 1 : 0);
    if (byteLength + addedBytes > syncByteLimit) break;
    family = nextFamily;
    batch.events.push(event);
    if (family !== 1) batch.formatVersion = family;
    else if (hasExtendedSyncCounter(event)) batch.formatVersion = 2;
    byteLength += addedBytes;
  }
  if (!batch.events.length) throw new Error('SYNC_CAPACITY');
  const validated = await validateSyncBatch(batch);
  const sealed = await database.transaction('rw', database.table('syncEvents'), database.table('syncBatches'), async () => {
    const concurrent = await eligiblePending();
    if (concurrent) return concurrent;
    const events = database.table('syncEvents');
    const rows: StoredEvent[] = await events.bulkGet(batch.events.map(event => [profileId, event.id]));
    for (const [index, event] of batch.events.entries()) {
      const current = rows[index];
      if (!current || !queueable(current) || canonicalJson(unstored(current)) !== canonicalJson(event)) throw new Error('SYNC_LOCAL_CHANGED');
    }
    if (batch.formatVersion === 7 && await discardClearedText(database, profileId, rows)) return;
    const stored: StoredBatch = { profileId, deviceId: batch.deviceId, batchId: batch.batchId, batch, hash: validated.hash, state: 'pending' };
    await database.table('syncBatches').add(stored);
    await events.bulkPut(rows.map(row => ({ ...row, batchId: batch.batchId })));
    return stored;
  });
  return sealed ?? pendingSyncBatch(profileId, database, options);
}

export async function confirmSyncBatch(profileId: string, deviceId: string, batchId: string, hash: string, database: Dexie = db) {
  await database.transaction('rw', database.table('syncBatches'), async () => {
    const key = [profileId, deviceId, batchId];
    const prior: StoredBatch | undefined = await database.table('syncBatches').get(key);
    if (!prior || prior.hash !== hash || !['pending', 'confirmed'].includes(prior.state)) throw new Error('SYNC_ACK_INVALID');
    await database.table('syncBatches').update(key, { state: 'confirmed' });
  });
}

// Exclude binding-specific upload receipts from backups, like download receipts.
export async function confirmSyncUpload(profileId: string, expected: { scope: SyncDownloadScope; deviceId: string; batchId: string; hash: string }, raw: unknown, database: Dexie = db) {
  profileIdSchema.parse(profileId);
  const scope = syncDownloadScopeSchema.parse(expected.scope);
  const ack = syncAcknowledgementSchema.safeParse(raw).data;
  if (!ack) throw new Error('SYNC_RESPONSE_INVALID');
  if (canonicalJson(ack.scope) !== canonicalJson(scope) || ack.batchId !== expected.batchId || ack.hash !== expected.hash) throw new Error('SYNC_ACK_INVALID');
  return database.transaction('rw', database.table('syncBatches'), database.table('syncUploads'), database.table('syncReceipts'), database.table('syncDownloads'), database.table('syncClocks'), async () => {
    const clock: Clock | undefined = await database.table('syncClocks').get(profileId);
    const key = [profileId, expected.deviceId, expected.batchId];
    const stored: StoredBatch | undefined = await database.table('syncBatches').get(key);
    if ((clock?.logicalProfileId ?? profileId) !== scope.profileId || !stored || stored.state === 'conflict' || stored.batch.profileId !== scope.profileId || stored.hash !== ack.hash) throw new Error('SYNC_ACK_INVALID');
    const validated = await Dexie.waitFor(validateSyncBatch(stored.batch));
    if (validated.hash !== ack.hash || validated.batch.deviceId !== expected.deviceId || validated.batch.batchId !== ack.batchId) throw new Error('SYNC_ACK_INVALID');
    const receipt = { ...scope, profileId, deviceId: expected.deviceId, batchId: ack.batchId, hash: ack.hash };
    // Only extend a complete scan of this exact parent. The normal final
    // sinceCommit check still detects any peer writes after our own.
    const append = ack.append;
    if (append && ack.blobSha && !ack.previouslyWritten && append.commit !== append.parent) {
      const prior = await readSyncDownload(profileId, scope, database);
      const prefix = scopeKey(profileId, scope);
      if (prior?.format === syncDownloadFormat && !prior.nextCursor && prior.commit === append.parent
        && prior.total === append.total - 1 && prior.processed === prior.total
        && !await database.table('syncReceipts').get([...prefix, stored.deviceId, stored.batchId])) {
        // Completed cursors are local compare-and-swap tokens. Only a
        // server-issued nextCursor can be sent as a continuation.
        await database.table('syncDownloads').put({ ...prior, commit: append.commit,
          cursor: 'upload:' + append.commit, processed: append.total, total: append.total });
      }
    }
    await database.table('syncUploads').put(receipt);
    if (ack.blobSha) await database.table('syncReceipts').put({ ...receipt, blobSha: ack.blobSha });
    if (stored.state === 'pending') await database.table('syncBatches').update(key, { state: 'confirmed' });
  });
}

export async function nextSyncUpload(profileId: string, scope: SyncDownloadScope, database: Dexie = db, options: UploadOptions = {}): Promise<StoredBatch | undefined> {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope);
  const chatSurvivors = new Set<string>();
  const outstanding = await database.transaction('r', ['syncEvents', 'syncBatches', 'syncUploads', 'syncReceipts', 'syncClocks', 'syncConflicts'].map(name => database.table(name)), async () => {
    const clock: Clock | undefined = await database.table('syncClocks').get(profileId);
    if (clock?.deleted || (clock?.logicalProfileId ?? profileId) !== scope.profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const batches = database.table<StoredBatch, [string, string, string]>('syncBatches');
    // Quarantine applies to the whole profile, regardless of batch sort order.
    if (await database.table('syncConflicts').where('profileId').equals(profileId).count()
      || await batches.where('[profileId+state]').equals([profileId, 'conflict']).count()) throw new Error('SYNC_BATCH_CONFLICT');
    // Keep large writing and practice snapshots out of memory until their turn.
    const ids = await batches.where('profileId').equals(profileId).primaryKeys();
    const pageSize = 16;
    let cleared: Awaited<ReturnType<typeof clearedChatText>> | undefined;
    const identity = (row: Pick<StoredBatch, 'deviceId' | 'batchId' | 'hash'>) => JSON.stringify([row.deviceId, row.batchId, row.hash]);
    const receiptKey = ([, device, batch]: typeof ids[number]) => [...scopeKey(profileId, scope), device, batch];
    for (let start = 0; start < ids.length; start += pageSize) {
      const first = ids[start], last = ids[Math.min(start + pageSize, ids.length) - 1];
      const receipts = (table: string) => database.table(table).where(':id')
        .between(receiptKey(first), receiptKey(last), true, true).toArray();
      const [rows, downloads, uploads] = await Promise.all([
        batches.where(':id').between(first, last, true, true).toArray(), receipts('syncReceipts'), receipts('syncUploads'),
      ]);
      const acknowledged = new Set([...downloads, ...uploads].map(identity));
      for (const stored of rows) {
        if (!eligibleBatch(stored, options)) continue;
        if (stored.batch.profileId !== scope.profileId || stored.deviceId !== stored.batch.deviceId || stored.batchId !== stored.batch.batchId) throw new Error('SYNC_INTEGRITY');
        if (acknowledged.has(identity(stored))) continue;
        const validated = await Dexie.waitFor(validateSyncBatch(stored.batch));
        if (validated.hash !== stored.hash) throw new Error('SYNC_INTEGRITY');
        // A different binding may still need surviving chats. Keep verified
        // batches and receipts intact, and only requeue their live events.
        if (stored.batch.formatVersion === 7 && stored.state !== 'pending') {
          cleared ??= await clearedChatText(database, profileId);
          if (stored.batch.events.some(cleared)) {
            for (const event of stored.batch.events) if (!cleared(event))
              chatSurvivors.add(`${stored.deviceId}/${stored.batchId}/${event.id}`);
            continue;
          }
        }
        return stored;
      }
    }
  });
  if (outstanding?.state === 'pending' && !await chatBatchReady(outstanding, database)) return nextSyncUpload(profileId, scope, database, options);
  const next = outstanding ?? await pendingSyncBatch(profileId, database, chatSurvivors.size ? { ...options, chatSurvivors } : options);
  if (next && next.batch.profileId !== scope.profileId) throw new Error('SYNC_SCOPE_CHANGED');
  return next;
}

export async function receiveSyncBatch(profileId: string, raw: unknown, expectedHash: string, database: Dexie = db) {
  const { batch, hash } = await validateSyncBatch(raw);
  if (hash !== expectedHash) throw new Error('SYNC_INTEGRITY');
  return database.transaction('rw', database.table('syncEvents'), database.table('syncBatches'), database.table('syncClocks'), database.table('syncConflicts'), () => receiveValidatedBatch(profileId, batch, hash, database));
}

async function receiveValidatedBatch(profileId: string, batch: SyncBatch, hash: string, database: Dexie) {
    const key = [profileId, batch.deviceId, batch.batchId];
    const [currentClock, prior] = await Promise.all([
      database.table<Clock>('syncClocks').get(profileId),
      database.table<StoredBatch>('syncBatches').get(key),
    ]);
    if (currentClock?.deleted) throw new Error('PROFILE_DELETED');
    if (batch.profileId !== (currentClock?.logicalProfileId ?? profileId)) throw new Error('SYNC_INTEGRITY');
    if (prior && prior.hash !== hash) {
      await database.table('syncConflicts').put({ profileId, hash, batch, reason: 'SYNC_BATCH_CONFLICT' });
      return 'conflict';
    }
    if (prior) return prior.state === 'conflict' ? 'conflict' : 'duplicate';
    const old: StoredEvent[] = await database.table('syncEvents').bulkGet(batch.events.map(event => [profileId, event.id]));
    let conflict = false;
    try { mergeSyncEvents(old.filter(Boolean).map(unstored), batch.events); }
    catch (error) { if (!(error instanceof Error) || error.message !== 'SYNC_EVENT_CONFLICT') throw error; conflict = true; }
    const stored: StoredBatch = { profileId, deviceId: batch.deviceId, batchId: batch.batchId, batch, hash, state: conflict ? 'conflict' : 'received' };
    await database.table('syncBatches').add(stored);
    if (conflict) return 'conflict'; // Retain conflicting input without applying any part of its batch.
    // A backup can predate the original device sealing these same events.
    const unsealed = batch.events.filter((_, i) => !old[i]?.batchId);
    await database.table('syncEvents').bulkPut(unsealed.map(event => ({ ...event, profileId, batchId: batch.batchId })));
    const clock: Clock = currentClock ?? { profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId };
    await database.table('syncClocks').put({ ...clock, counter: batch.events.reduce((counter, event) => maxSyncCounter(counter, event.counter), clock.counter) });
    return 'received';
}

async function readLocalEvents(profileId: string, database: Dexie, types?: SyncEvent['type'][]) {
  const table = database.table<StoredEvent>('syncEvents');
  // Exact ranges use bulk reads instead of a cursor callback for every event.
  const rows = types ? await database.transaction('r', table, async () => {
    const pages = await Promise.all([...new Set(types)].map(type =>
      table.where('[profileId+type]').equals([profileId, type]).toArray()));
    return pages.flat();
  }) : await table.where('profileId').equals(profileId).toArray();
  return rows.map(eventFields);
}

export async function readSyncEvent(profileId: string, id: string, database: Dexie = db) {
  const row = await database.table<StoredEvent>('syncEvents').get([profileId, id]);
  return row && unstored(row);
}

export async function readSyncEvents(profileId: string, database: Dexie = db, types?: SyncEvent['type'][]) {
  return mergeSyncEvents([], await readLocalEvents(profileId, database, types));
}

export async function readSyncSnapshot(profileId: string, database: Dexie = db, types?: SyncEvent['type'][]) {
  return syncSnapshot(await readLocalEvents(profileId, database, types));
}

export const learningEventTypes: SyncEvent['type'][] = [
  'completion', 'completion_timing', 'deletion', 'growth_activity', 'submitted_answer', 'practice_skip',
];

export function readLearningSnapshot(profileId: string) {
  return readSyncSnapshot(profileId, db, learningEventTypes);
}

// References can contain free text. Only expose selected fields with constrained values.
function conflictPayload(event: SyncEvent) {
  switch (event.type) {
    case 'saved_item': return { saved: event.payload.saved, ...(event.payload.reviewEnabled !== undefined ? { reviewEnabled: event.payload.reviewEnabled } : {}) };
    case 'setting': return { key: event.payload.key };
    case 'lookup':
    case 'lookup_remove': return { kind: event.payload.kind };
    case 'tree_preset': return { id: event.payload.id, mode: event.payload.mode, remove: 'remove' in event.payload };
    case 'writing_version': return { id: event.payload.id, revision: event.payload.revision, deleted: event.payload.deleted };
    case 'growth_change': return { remove: 'remove' in event.payload };
    case 'growth_piece': return { hash: event.payload.hash };
    case 'assistant_chat': return { id: event.payload.id, remove: 'remove' in event.payload };
    case 'assistant_part': return { id: event.payload.id };
    case 'practice_skip': return 'sourceHash' in event.payload ? { sourceHash: event.payload.sourceHash } : { contentHash: event.payload.contentHash };
    case 'practice_part': return { revision: event.payload.revision, kind: event.payload.kind, digest: event.payload.digest, index: event.payload.index, count: event.payload.count };
    case 'submitted_answer': return { contentHash: event.payload.contentHash };
    case 'completion':
    case 'growth_activity': return { contentHash: event.payload.contentHash, skill: event.payload.skill, mode: event.payload.mode };
    case 'deletion': return { target: event.payload.target };
    case 'installation': return { contentHash: event.payload.contentHash, wanted: event.payload.wanted };
    case 'completion_timing':
    case 'review_timing': return { sourceHash: event.payload.sourceHash };
    default: return {};
  }
}

// Diagnose without overwriting immutable batches or original events.
export async function syncConflictReport(profileId: string, hash: string, database: Dexie = db) {
  profileIdSchema.parse(profileId);
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('SYNC_INTEGRITY');
  return database.transaction('r', ['syncConflicts', 'syncBatches', 'syncEvents', 'syncClocks'].map(name => database.table(name)), async () => {
    const incoming = await database.table('syncConflicts').get([profileId, hash]) ?? await database.table('syncBatches').where('profileId').equals(profileId).filter(row => row.hash === hash && row.state === 'conflict').first();
    if (!incoming) throw new Error('NOT_FOUND');
    const validated = await Dexie.waitFor(validateSyncBatch(incoming.batch));
    const clock: Clock | undefined = await database.table('syncClocks').get(profileId);
    if (validated.hash !== hash || validated.batch.profileId !== (clock?.logicalProfileId ?? profileId)) throw new Error('SYNC_INTEGRITY');
    const stored: StoredBatch | undefined = await database.table('syncBatches').get([profileId, validated.batch.deviceId, validated.batch.batchId]);
    const prior = stored && stored.hash !== hash ? await Dexie.waitFor(validateSyncBatch(stored.batch)) : undefined;
    if (prior && (prior.hash !== stored!.hash || prior.batch.profileId !== validated.batch.profileId || prior.batch.deviceId !== validated.batch.deviceId || prior.batch.batchId !== validated.batch.batchId)) throw new Error('SYNC_INTEGRITY');
    const rows = await database.table<StoredEvent>('syncEvents').bulkGet(validated.batch.events.map(event => [profileId, event.id]));
    const originals = rows.flatMap(row => row ? [unstored(row)] : []);
    const received = new Map(validated.batch.events.map(event => [event.id, event]));
    const conflicts = new Set<string>();
    // Compare before redaction, including collisions where only private content differs.
    for (const previous of [...(prior?.batch.events ?? []), ...originals]) {
      const next = received.get(previous.id);
      if (next && canonicalJson(previous) !== canonicalJson(next)) conflicts.add(previous.id);
    }
    const diagnostic = (event: SyncEvent) => ({ id: event.id, deviceId: event.deviceId, counter: event.counter,
      occurredAt: event.occurredAt, type: event.type, payload: conflictPayload(event) });
    const describe = ({ product, formatVersion, profileId, deviceId, batchId, events }: SyncBatch) =>
      ({ product, formatVersion, profileId, deviceId, batchId, events: events.map(diagnostic) });
    return { product: 'Lingfern', formatVersion: 1, kind: 'sync-conflict-diagnosis', incoming: { batch: describe(validated.batch), hash },
      ...(prior ? { originalBatch: { batch: describe(prior.batch), hash: prior.hash } } : {}),
      originalEvents: originals.map(diagnostic), conflictingEventIds: [...conflicts] };
  });
}


type DownloadContext = SyncDownloadScope & { format?: number; expectedCursor?: string; previousCursor?: string };
type DownloadProgress = SyncDownloadScope & { format?: number; commit: string; cursor: string; nextCursor?: string; processed?: number; total?: number };
type Receipt = SyncDownloadScope & { deviceId: string; batchId: string; blobSha: string; hash: string; answersPurged?: true };
const scopeKey = (profileId: string, scope: SyncDownloadScope) => [profileId, scope.accountId, scope.bindingVersion];

// Exclude account/binding cursor caches from backups; restore by redownloading.
export async function readSyncDownload(profileId: string, scope: SyncDownloadScope, database: Dexie = db): Promise<DownloadProgress | undefined> {
  profileIdSchema.parse(profileId); syncDownloadScopeSchema.parse(scope);
  return database.table('syncDownloads').get(scopeKey(profileId, scope));
}

type FileIdentity = { deviceId: string; batchId: string; blobSha: string };
// One bounded page at a time. Read the receipts together, then verify only
// matching local blobs. Repeat inside the cursor transaction to catch races.
async function verifiedFiles(profileId: string, scope: SyncDownloadScope, files: FileIdentity[], database: Dexie) {
  if (!files.length) return [];
  const keys = files.map(file => [...scopeKey(profileId, scope), file.deviceId, file.batchId]);
  const receipts = await database.table<Receipt>('syncReceipts').bulkGet(keys);
  const matching = files.flatMap((file, index) => {
    const receipt = receipts[index];
    return receipt?.blobSha === file.blobSha ? [{ file, receipt }] : [];
  });
  if (!matching.length) return [];
  const stored = await database.table<StoredBatch>('syncBatches').bulkGet(matching.map(({ file }) => [profileId, file.deviceId, file.batchId]));
  // Keep one transaction wait alive until every check finishes, in any order.
  const checks = await Dexie.waitFor(Promise.all(matching.map(async ({ file, receipt }, i) => {
    if (receipt.answersPurged && [8, 9].includes(batchExtension(file.batchId))) return true;
    const row = stored[i]?.hash === receipt.hash ? stored[i] : await database.table('syncConflicts').get([profileId, receipt.hash]);
    if (!row || row.batch.profileId !== scope.profileId || row.batch.deviceId !== file.deviceId || row.batch.batchId !== file.batchId) return false;
    return (await validateSyncBatch(row.batch)).hash === receipt.hash;
  })));
  return matching.filter((_, index) => checks[index]).map(({ file }) => file);
}

export async function knownSyncFiles(profileId: string, scope: SyncDownloadScope, raw: unknown, database: Dexie = db) {
  profileIdSchema.parse(profileId); syncDownloadScopeSchema.parse(scope);
  const files = syncKnownFilesSchema.parse(raw);
  return database.transaction('r', database.table('syncReceipts'), database.table('syncBatches'), database.table('syncConflicts'),
    () => verifiedFiles(profileId, scope, files, database));
}

// Validate first; atomically commit events, quarantine, receipts, and page progress.
export async function receiveSyncPage(profileId: string, raw: unknown, database: Dexie = db, context?: DownloadContext, beforeCommit?: (received: boolean) => Promise<void>) {
  profileIdSchema.parse(profileId);
  const page = syncChangesSchema.parse(raw);
  const scope = context ? syncDownloadScopeSchema.parse({ accountId: context.accountId, profileId: context.profileId, bindingVersion: context.bindingVersion }) : undefined;
  if (context?.expectedCursor && page.cursor !== context.expectedCursor) throw new Error('SYNC_DOWNLOAD_CHANGED');
  if (scope && (!page.scope || canonicalJson(scope) !== canonicalJson(page.scope))) throw new Error('SYNC_SCOPE_CHANGED');
  if (page.total < page.files.length || (!scope && page.files.length !== page.batches.length)) throw new Error('SYNC_PAGE_INVALID');
  const files = new Map(page.files.map(file => [`${file.deviceId}/${file.batchId}`, file]));
  if (files.size !== page.files.length || page.files.reduce((sum, file) => sum + file.bytes, 0) > 2 * 1024 * 1024) throw new Error('SYNC_PAGE_INVALID');
  // Hash the bounded page together, but apply in wire order so conflicts and
  // the logical clock still see every earlier batch in this transaction.
  const validated = await Promise.all(page.batches.map(async entry => {
    const value = await validateSyncBatch(entry.batch);
    const key = `${value.batch.deviceId}/${value.batch.batchId}`;
    const file = files.get(key);
    if (!file || file.blobSha !== entry.blobSha || value.hash !== entry.hash || value.bytes.length > file.bytes || (scope && value.batch.profileId !== scope.profileId)) throw new Error('SYNC_INTEGRITY');
    files.delete(key);
    return { ...value, blobSha: entry.blobSha };
  }));
  const tables = ['syncEvents', 'syncBatches', 'syncClocks', 'syncConflicts', ...(scope ? ['syncDownloads', 'syncReceipts'] : []), ...(beforeCommit ? ['settings'] : [])].map(name => database.table(name));
  return database.transaction('rw', tables, async () => {
    let processed: number | undefined;
    if (scope) {
      const clock: Clock | undefined = await database.table('syncClocks').get(profileId);
      if (clock?.deleted) throw new Error('PROFILE_DELETED');
      if ((clock?.logicalProfileId ?? profileId) !== scope.profileId) throw new Error('SYNC_INTEGRITY');
      const prior: DownloadProgress | undefined = await database.table('syncDownloads').get(scopeKey(profileId, scope));
      const replay = prior?.cursor === page.cursor && prior.commit === page.commit;
      if (!replay && (prior?.nextCursor !== context?.expectedCursor
        || (context?.expectedCursor ? prior?.commit !== page.commit : context?.previousCursor !== prior?.cursor))) throw new Error('SYNC_DOWNLOAD_CHANGED');
      // Older snapshots have no counts. Keep their cursor usable until the next full scan.
      const continuing = replay || context?.expectedCursor !== undefined;
      if (continuing && prior?.total !== undefined && prior.total !== page.total) throw new Error('SYNC_DOWNLOAD_CHANGED');
      processed = !continuing ? page.files.length : replay ? prior?.processed
        : prior?.processed === undefined ? undefined : prior.processed + page.files.length;
      if (page.nextCursor && (!page.files.length || page.nextCursor === page.cursor)
        || processed !== undefined && (page.nextCursor ? processed >= page.total : processed !== page.total)) throw new Error('SYNC_DOWNLOAD_CHANGED');
      if (files.size && (await verifiedFiles(profileId, scope, [...files.values()], database)).length !== files.size) throw new Error('SYNC_RECEIPT_MISSING');
    }
    const results = [];
    for (const value of validated) {
      const result = await receiveValidatedBatch(profileId, value.batch, value.hash, database);
      results.push(result);
      if (scope && result === 'duplicate') {
        const key = [profileId, value.batch.deviceId, value.batch.batchId];
        // A verified remote copy confirms an unacknowledged write.
        if ((await database.table('syncBatches').get(key))?.state === 'pending') await database.table('syncBatches').update(key, { state: 'confirmed' });
      }
    }
    if (scope && validated.length) await database.table('syncReceipts').bulkPut(validated.map(({ batch, blobSha, hash }) =>
      ({ ...scope, profileId, deviceId: batch.deviceId, batchId: batch.batchId, blobSha, hash })));
    const format = context?.format;
    if (scope && format && !page.nextCursor) {
      // Count distinct visible paths. Duplicate pages or missing records can mask divergence in
      // an append-only binding.
      const prefix = scopeKey(profileId, scope);
      const keys = await database.table<Receipt, [string, number, string, string, string]>('syncReceipts').where(':id')
        .between([...prefix, Dexie.minKey], [...prefix, Dexie.maxKey]).primaryKeys();
      const count = keys.filter(key => visibleSyncBatch(key[4], format)).length;
      if (count < page.total) throw new Error('SYNC_DOWNLOAD_CHANGED');
      if (count > page.total) throw new Error('SYNC_REMOTE_MISSING');
    }
    await beforeCommit?.(results.includes('received'));
    if (scope) await database.table('syncDownloads').put({ ...scope, profileId, ...(context?.format && { format: context.format }), commit: page.commit, cursor: page.cursor, processed, total: page.total, ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}) });
    return { results, commit: page.commit, nextCursor: page.nextCursor };
  });
}
