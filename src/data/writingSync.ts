import { storedSyncConsent, writingGrant } from './syncClient';
import { readSyncAccount } from './syncAccount';
import { db, settings } from './db';
import { appendSyncEvent, type Clock, type StoredEvent } from './sync';
import { writingFields, writingSyncFits, writingSyncVersion, type WritingRevision, type WritingSyncVersion } from '../shared/writing';
import { pendingWriting, readWritingDocument, writingUploadKey, saveWriting, writingDeletion, writingParentLimit } from './writing';
import { deletionMarker, matchingWriting, writingBranches, writingBranchCopy, writingHistory, type WritingSyncBase } from './writingBranches';

const bases = db.table('writingSyncBase');
const docs = db.table('writingDocuments');
const versions = db.table<WritingRevision & { profileId: string }, [string, string, string]>('writingVersions');
const events = db.table('syncEvents');
const clocks = db.table('syncClocks');
type WritingEvent = Extract<StoredEvent, { type: 'writing_version' }>;

function syncPayload(row: WritingRevision, parents: string[]) {
  const parsed = writingSyncVersion.safeParse({ ...row, parents });
  if (parsed.success) return parsed.data;
  if (writingSyncFits(row, parents)) throw parsed.error;
  if (!row.deleted) throw new Error('WRITING_SYNC_SIZE');
  // A deletion can travel without uploading an oversized body.
  return writingDeletion(row, parents);
}

async function writingEvents(profileId: string) {
  return events.where('[profileId+type]').equals([profileId, 'writing_version']).toArray() as Promise<WritingEvent[]>;
}

export async function syncedWriting(profileId: string) {
  const grouped = await writingHistory(profileId);
  return [...grouped].flatMap(([id, { heads }]) => heads.map(version => ({ id, version, conflict: heads.length > 1 })));
}

async function boundClock(profileId: string) {
  const [clock, row, association] = await Promise.all([
    clocks.get(profileId) as Promise<Clock | undefined>,
    settings.get(`profile:${profileId}:syncConsent`),
    readSyncAccount(profileId),
  ]);
  const consent = storedSyncConsent(row?.value);
  if (!clock || !consent || consent.scope.profileId !== clock.logicalProfileId ||
    consent.scope.accountId !== association?.accountId || consent.scope.profileId !== association.profileId) {
    throw new Error('SYNC_NOT_BOUND');
  }
  return clock;
}

export async function queueWriting(profileId: string, document: Pick<WritingRevision, 'id' | 'revision'>, request?: { saved: true; consentId?: string }) {
  return db.transaction('rw', docs, events, clocks, bases, settings, async () => {
    const key = writingUploadKey(profileId, document.id);
    const grant = request && await writingGrant(profileId, request.consentId);
    if (request && (!grant || (await settings.get(key))?.value !== grant + document.revision)) return;
    const clock = await boundClock(profileId);
    const saved = await readWritingDocument(profileId, document.id);
    if (saved?.revision !== document.revision) {
      if (!request) throw new Error('WRITING_CONFLICT');
      await settings.delete(key);
      return;
    }
    // The marker and the event commit together. A failed enqueue keeps the marker.
    await settings.delete(key);
    const base: WritingSyncBase | undefined = await bases.get([profileId, document.id]);
    if (base?.local === document.revision) return;
    const canReplace = (row: WritingEvent | undefined): row is WritingEvent => row?.type === 'writing_version'
      && row.deviceId === clock.deviceId && !row.batchId && row.payload.id === document.id
      && row.payload.revision === base?.parents[0] && !row.payload.deleted;
    let replace: WritingEvent | undefined;
    if (base?.parents.length === 1 && base.eventId) {
      // Only this base references the event. A sealed event has a batch ID and may already be
      // shared.
      const candidate = await events.get([profileId, base.eventId]) as WritingEvent | undefined;
      if (canReplace(candidate)) replace = candidate;
    } else if (base?.parents.length === 1) {
      // Older databases do not record the event ID. Verify the prior leaf once.
      const rows = (await writingEvents(profileId)).filter(row => row.payload.id === document.id);
      replace = rows.find(row => canReplace(row)
        && !rows.some(other => other.payload.parents.includes(row.payload.revision)));
    }
    const parents = replace?.payload.parents ?? base?.parents ?? [];
    let payload: WritingSyncVersion;
    try { payload = syncPayload(saved, parents); }
    catch (error) {
      if (!grant || !(error instanceof Error && error.message === 'WRITING_SYNC_SIZE')) throw error;
      await settings.put({ key, value: grant + 'large:' + saved.revision });
      return;
    }
    const event = await appendSyncEvent(profileId, { type: 'writing_version', payload }, db, { occurredAt: replace?.occurredAt });
    if (replace) await events.delete([profileId, replace.id]);
    await bases.put({ profileId, id: document.id, local: document.revision, eventId: event.id, parents: [document.revision] });
    return true;
  });
}

export async function prepareWritingUploads(profileId: string, consentId: string) {
  let failed = false;
  for (const [id, issue] of await pendingWriting(profileId, consentId)) {
    if (issue.reason === 'tooLarge') continue;
    try { await queueWriting(profileId, { id, revision: issue.revision }, { saved: true, consentId }); }
    catch (error) {
      if (error instanceof Error && /^SYNC_/.test(error.message)) throw error;
      failed = true;
    }
  }
  return failed;
}

export async function adoptWriting(profileId: string, incoming: WritingSyncVersion, expected?: string, automatic = false) {
  await db.transaction('rw', docs, versions, bases, clocks, settings, async () => {
    const { id, revision } = incoming;
    const prior = await bases.get([profileId, id]);
    // Never replay a synced head over an unqueued local edit.
    if (automatic && (prior?.purged || prior?.local !== expected)) throw new Error('WRITING_CONFLICT');
    const local = deletionMarker(incoming)
      ? await docs.get([profileId, id]) as WritingRevision | undefined : undefined;
    // A lightweight tombstone changes visibility without erasing the recipient's existing trash body.
    const content = local
      ? { ...writingFields(local), title: incoming.title, folder: incoming.folder, deleted: true }
      : writingFields(incoming);
    const saved = await saveWriting(profileId, id, expected, content, true, 'sync');
    const parents = automatic ? [revision] : [...new Set([...(prior?.parents ?? []), revision])];
    if (parents.length > writingParentLimit) throw new Error('SYNC_CAPACITY');
    await bases.put({ profileId, id, local: parents.length === 1 ? saved.revision : undefined, parents });
  });
}

function sameHead(head: WritingSyncVersion, expected: string | WritingSyncVersion) {
  return typeof expected === 'string' ? expected === head.revision
    : head.revision === expected.revision && matchingWriting(head, expected);
}

export async function saveWritingBranch(profileId: string, version: WritingSyncVersion) {
  return db.transaction('rw', [events, docs, versions, bases, clocks, settings], async () => {
    const conflict = (await writingBranches(profileId)).find(item => item.id === version.id);
    const current = conflict?.heads.find(head => sameHead(head, version));
    if (!current) throw new Error('WRITING_CONFLICT');
    const copy = writingBranchCopy(current);
    return saveWriting(profileId, copy.id, undefined, writingFields(copy));
  });
}

// Intermediate merges can arrive alone. Give each the same body or deletion marker.
async function appendWritingMerge(profileId: string, merged: WritingRevision, heads: string[], localOnly = false) {
  let width = Math.min(writingParentLimit, heads.length);
  if (width > 2 && !merged.deleted && !writingSyncFits(merged, heads.slice(0, width))) {
    // All parent IDs are UUIDs. Keep as many as fit in the UTF-8 budget.
    let low = 2;
    while (low < width) {
      const count = Math.ceil((low + width) / 2);
      if (writingSyncFits(merged, heads.slice(0, count))) low = count;
      else width = count - 1;
    }
  }
  const parents = heads.slice(0, width);
  const payload = localOnly ? writingDeletion(merged, parents) : syncPayload(merged, parents);
  for (let offset = width; offset < heads.length; offset += width - 1) {
    const revision = crypto.randomUUID();
    await appendSyncEvent(profileId, { type: 'writing_version', payload: { ...payload, revision } });
    payload.parents = [revision, ...heads.slice(offset, offset + width - 1)];
  }
  return appendSyncEvent(profileId, { type: 'writing_version', payload });
}

export async function resolveWritingBranches(profileId: string, id: string, expectedLocal: string | undefined,
  expectedHeads: readonly (string | WritingSyncVersion)[], choice: string) {
  return db.transaction('rw', [events, docs, versions, bases, clocks, settings], async () => {
    const conflict = (await writingBranches(profileId)).find(item => item.id === id);
    if (!conflict || conflict.local?.revision !== expectedLocal
      || conflict.heads.length !== expectedHeads.length
      || !conflict.heads.every(head => expectedHeads.some(expected => sameHead(head, expected)))) throw new Error('WRITING_CONFLICT');
    const chosen = choice === 'local' ? conflict.local : conflict.heads.find(head => head.revision === choice);
    if (!chosen) throw new Error('WRITING_CONFLICT');
    const parents = conflict.heads.map(head => head.revision);
    const merged = await saveWriting(profileId, id, expectedLocal, writingFields(chosen), true, 'sync');
    // A lightweight deletion must not replace a full local checkpoint.
    const keys = await versions.where(':id').anyOf(parents.map(revision => [profileId, id, revision])).primaryKeys();
    const archived = new Set(keys.map(key => key[2]));
    await versions.bulkAdd(conflict.heads.filter(head => head.revision !== chosen.revision && !archived.has(head.revision)).map(head => ({
      ...writingFields(head), id, revision: head.revision, updatedAt: head.updatedAt, profileId,
    })));
    // Fewer merge parents must not expose a locally recovered body.
    const head = conflict.heads.find(head => head.revision === chosen.revision);
    await boundClock(profileId);
    const localOnly = choice === 'local' ? conflict.localOnly : head?.localOnly;
    const event = await appendWritingMerge(profileId, merged, parents, localOnly);
    await bases.put({ profileId, id, local: merged.revision, eventId: event.id, parents: [merged.revision] });
    return merged;
  });
}

// Only a single agreed head can advance the local copy.
export async function applyWritingSync(profileId: string) {
  // Read remote heads and local bases in the same snapshot.
  const { byId, keys, rows, prior } = await db.transaction('r', events, docs, bases, async () => {
    const heads = await syncedWriting(profileId);
    const byId = new Map(heads.map(head => [head.id, head]));
    const keys = [...byId.keys()].map(id => [profileId, id]);
    const [rows, prior] = await Promise.all([docs.bulkGet(keys), bases.bulkGet(keys)]);
    return { byId, keys, rows, prior };
  });
  let applied = 0, conflicts = 0;
  for (const [index, { version, conflict }] of [...byId.values()].entries()) {
    const current = rows[index];
    // Do not recreate a locally purged document even if older branches disagree.
    if (!current && prior[index]?.purged) continue;
    if (conflict) { conflicts++; continue; }
    if (!current && version.deleted) continue;
    if (current && prior[index]?.local === current.revision && prior[index].parents[0] === version.revision) continue;
    // Link matching restored documents without adding a checkpoint.
    if (current && matchingWriting(current, version)) {
      await db.transaction('rw', docs, bases, async () => {
        const previous = prior[index];
        const base = await bases.get(keys[index]);
        if (base?.local === previous?.local && JSON.stringify(base?.parents) === JSON.stringify(previous?.parents)
          && (await docs.get(keys[index]))?.revision === current.revision)
          await bases.put({ profileId, id: version.id, local: current.revision, parents: [version.revision] });
      });
      continue;
    }
    if (current && prior[index]?.local !== current.revision) { conflicts++; continue; }
    try {
      await adoptWriting(profileId, version, current?.revision, true);
      applied++;
    } catch (error) {
      if (!(error instanceof Error) || !/WRITING_CONFLICT|SYNC_CAPACITY/.test(error.message)) throw error;
      conflicts++;
    }
  }
  return { applied, conflicts };
}
