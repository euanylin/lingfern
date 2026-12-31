import type Dexie from 'dexie';
import { maxSyncCounter, type SyncCounter } from '../shared/syncCounter';
import { db } from './db';
import { profileIdSchema } from '../shared/repository';
import { lookupHistorySchema, lookupKey, lookupRecordSchema, availableTreeTerm, mayAliasTreeTerm, treeHistoryTerm, treeHistoryTitle, type LookupRecord as Lookup } from '../shared/lookupHistory';
import type { TreeDiagram } from '../shared/tree-diagram';
import { canonicalJson, countMergedLookups, lookupObservationLimit, mergedLookupHistory, type SyncEvent } from '../shared/sync';
import { appendSyncEvent, readSyncEvents } from './sync';

export type LookupRecord = ReturnType<typeof mergedLookupHistory>[number];
const types: SyncEvent['type'][] = ['lookup', 'lookup_remove', 'lookup_clear'];
const key = (profileId: string) => `profile:${profileIdSchema.parse(profileId)}:lookupHistory`;

// Backfill changed legacy arrays once without re-creating already deleted events.
export async function migrateLookupHistory(profileId: string, database: Dexie = db) {
  profileIdSchema.parse(profileId);
  await database.transaction('rw', ['settings', 'syncEvents', 'syncClocks'], async () => {
    const settings = database.table('settings'), row = await settings.get(key(profileId));
    if (!row) return;
    if (row.value.length > 65536) throw new Error('LOOKUP_HISTORY_INVALID');
    const history = lookupHistorySchema.parse(JSON.parse(row.value));
    const marker = `profile:${profileId}:lookupHistorySync`;
    if ((await settings.get(marker))?.value === row.value) return;
    const events = await readSyncEvents(profileId, database, types);
    const known = new Set(events.filter(event => event.type === 'lookup').map(event => canonicalJson(event.payload)));
    for (const record of history.reverse()) if (!known.has(canonicalJson(record))) {
      await appendSyncEvent(profileId, { type: 'lookup', payload: record }, database, { occurredAt: record.lookedUpAt });
      known.add(canonicalJson(record));
    }
    await settings.put({ key: marker, value: row.value });
  });
}

export async function readLookupHistory(profileId: string, database: Dexie = db, includeTreeCopies = false): Promise<LookupRecord[]> {
  profileIdSchema.parse(profileId);
  return mergedLookupHistory(await readSyncEvents(profileId, database, types), includeTreeCopies)
    .map(row => row.kind === 'tree' ? { ...row, term: treeHistoryTitle(row.term) } : row);
}

export async function readLookupCount(profileId: string, database: Dexie = db) {
  profileIdSchema.parse(profileId);
  return countMergedLookups(await readSyncEvents(profileId, database, types));
}

export async function recordLookup(profileId: string, kind: Exclude<Lookup['kind'], 'tree'>, term: string, database: Dexie = db) {
  // Compatibility folding turns pʰ into ph and tʲ into tj, breaking the chart link.
  const value = kind === 'ipa' ? term : term.normalize('NFKC');
  const record = lookupRecordSchema.parse({ kind, term: value.trim().replace(/\s+/g, ' '), lookedUpAt: new Date().toISOString() });
  await migrateLookupHistory(profileId, database);
  await appendSyncEvent(profileId, { type: 'lookup', payload: record }, database);
}

export async function recordTree(profileId: string, term: string, diagram: TreeDiagram, database: Dexie = db) {
  const record = lookupRecordSchema.parse({ kind: 'tree', term: treeHistoryTerm(term), lookedUpAt: new Date().toISOString(), diagram });
  await migrateLookupHistory(profileId, database);
  return database.transaction('rw', ['syncEvents', 'syncClocks'], async () => {
    // Avoid legacy key collisions in either insertion order.
    let storedTerm = record.term;
    if (mayAliasTreeTerm(storedTerm)) {
      const events = await readSyncEvents(profileId, database, ['lookup']);
      const existing = events.flatMap(event => event.type === 'lookup' ? [event.payload] : []);
      storedTerm = availableTreeTerm(term, existing);
    }
    return (await appendSyncEvent(profileId, { type: 'lookup', payload: { ...record, term: storedTerm } }, database)).id;
  });
}

export async function findSavedTree(profileId: string, term: string, database: Dexie = db) {
  const wanted = lookupKey({ kind: 'tree', term });
  const match = (await readLookupHistory(profileId, database)).find(row => row.kind === 'tree' && lookupKey(row) === wanted);
  return match?.kind === 'tree' ? match : undefined;
}

function* observedLookups(events: SyncEvent[]) {
  const seen = new Map<string, SyncCounter>();
  for (const event of events) if (event.type === 'lookup') seen.set(event.deviceId, maxSyncCounter(seen.get(event.deviceId) ?? 0, event.counter));
  // Restoring a profile adds a device. One deletion may need several events.
  if (seen.size <= lookupObservationLimit) {
    yield Object.fromEntries(seen);
    return;
  }
  const entries = [...seen];
  for (let i = 0; i < entries.length; i += lookupObservationLimit) {
    yield Object.fromEntries(entries.slice(i, i + lookupObservationLimit));
  }
}

export async function removeLookup(profileId: string, target: string | LookupRecord, database: Dexie = db) {
  await migrateLookupHistory(profileId, database);
  await database.transaction('rw', ['settings', 'syncEvents', 'syncClocks'], async () => {
    const active = await database.table('settings').get('activeProfile');
    if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const events = await readSyncEvents(profileId, database, types);
    const recordId = typeof target === 'string' ? target : target.id;
    const checkCopies = typeof target !== 'string' && target.kind === 'tree';
    const record = mergedLookupHistory(events, checkCopies).find(record => record.id === recordId);
    if (!record) return;
    if (checkCopies && record.copies) {
      const confirmed = new Set(target.copies?.map(item => item.id));
      if (record.copies.some(copy => !confirmed.has(copy.id))) throw new Error('CONFLICT');
    }
    for (const seen of observedLookups(events)) {
      await appendSyncEvent(profileId, { type: 'lookup_remove', payload: { kind: record.kind, term: record.term, seen } }, database);
    }
  });
}

export async function clearLookupHistory(profileId: string, database: Dexie = db) {
  await migrateLookupHistory(profileId, database);
  await database.transaction('rw', ['syncEvents', 'syncClocks'], async () => {
    const events = await readSyncEvents(profileId, database, types);
    if (!countMergedLookups(events)) return;
    for (const seen of observedLookups(events)) {
      await appendSyncEvent(profileId, { type: 'lookup_clear', payload: { seen } }, database);
    }
  });
}

export function lookupHistoryUrl(record: Lookup) {
  const { kind, term } = lookupRecordSchema.parse({ kind: record.kind, term: record.kind === 'tree' ? treeHistoryTerm(record.term) : record.term, lookedUpAt: record.lookedUpAt, ...(record.kind === 'tree' ? { diagram: record.diagram } : {}) });
  return `/library/${kind === 'tree' ? 'trees' : kind}?q=${encodeURIComponent(kind === 'tree' ? treeHistoryTitle(term) : term)}`;
}
