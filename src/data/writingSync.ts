import { storedSyncConsent } from './syncClient';
import { readSyncAccount } from './syncAccount';
import { db, settings } from './db';
import { appendSyncEvent, readSyncEvents, type Clock, type StoredEvent } from './sync';
import { writingFields, writingHeads, writingSyncFits, writingSyncVersion, type WritingRevision, type WritingSyncVersion } from '../shared/writing';
import { saveWriting } from './writing';
import { matchingWriting, writingBranches, writingBranchCopy, type WritingSyncBase } from './writingBranches';

const bases = db.table('writingSyncBase');
const docs = db.table('writingDocuments');
const versions = db.table('writingVersions');
const events = db.table('syncEvents');
const clocks = db.table('syncClocks');
type WritingEvent = Extract<StoredEvent, { type: 'writing_version' }>;
const syncContent = (row: WritingRevision, parents: string[]) => row.deleted && !writingSyncFits(row, parents)
  ? { ...row, markdown: '', docx: undefined, originalDocx: undefined } : row;

async function writingEvents(profileId: string) {
  return events.where('[profileId+type]').equals([profileId, 'writing_version']).toArray() as Promise<WritingEvent[]>;
}

export async function syncedWriting(profileId: string) {
  const grouped = new Map<string, Map<string, WritingSyncVersion>>();
  for (const event of await readSyncEvents(profileId, db, ['writing_version'])) {
    if (event.type !== 'writing_version') continue;
    const row = event.payload;
    const group = grouped.get(row.id) ?? new Map<string, WritingSyncVersion>();
    group.set(row.revision, row);
    grouped.set(row.id, group);
  }
  return [...grouped].flatMap(([id, entries]) => {
    const heads = writingHeads([...entries.values()]);
    return heads.map(version => ({ id, version, conflict: heads.length > 1 }));
  });
}

export async function queueWriting(profileId: string, document: WritingRevision) {
  await db.transaction('rw', docs, events, clocks, bases, settings, async () => {
    const clock: Clock | undefined = await clocks.get(profileId);
    const consent = storedSyncConsent((await settings.get(`profile:${profileId}:syncConsent`))?.value);
    const association = await readSyncAccount(profileId);
    if (!consent || consent.scope.profileId !== clock?.logicalProfileId || consent.scope.accountId !== association?.accountId || consent.scope.profileId !== association.profileId) throw new Error('SYNC_NOT_BOUND');
    const saved = await docs.get([profileId, document.id]);
    if (saved?.revision !== document.revision) throw new Error('WRITING_CONFLICT');
    const base: WritingSyncBase | undefined = await bases.get([profileId, document.id]);
    if (base?.local === document.revision) return;
    const canReplace = (row: WritingEvent | undefined): row is WritingEvent => row?.type === 'writing_version'
      && row.deviceId === clock?.deviceId && !row.batchId && row.payload.id === document.id
      && row.payload.revision === base?.parents[0] && !row.payload.deleted;
    let replace: WritingEvent | undefined;
    if (base?.parents.length === 1 && base.eventId) {
      // This event is only referenced by the current base; it cannot have been
      // shared unless it has been sealed, in which case its batch ID is set.
      const candidate = await events.get([profileId, base.eventId]) as WritingEvent | undefined;
      if (canReplace(candidate)) replace = candidate;
    } else if (base?.parents.length === 1) {
      // Older databases do not record the event ID. Verify the prior leaf once.
      const rows = (await writingEvents(profileId)).filter(row => row.payload.id === document.id);
      replace = rows.find(row => canReplace(row)
        && !rows.some(other => other.payload.parents.includes(row.payload.revision)));
    }
    const parents = replace?.payload.parents ?? base?.parents ?? [];
    const payload = writingSyncVersion.parse({ ...syncContent(document, parents), parents });
    const event = await appendSyncEvent(profileId, { type: 'writing_version', payload }, db, { occurredAt: replace?.occurredAt });
    if (replace) await events.delete([profileId, replace.id]);
    await bases.put({ profileId, id: document.id, local: document.revision, eventId: event.id, parents: [document.revision] });
  });
}

export async function adoptWriting(profileId: string, incoming: WritingSyncVersion, expected?: string, automatic = false) {
  await db.transaction('rw', docs, versions, bases, clocks, async () => {
    const { id, revision } = incoming;
    const prior = await bases.get([profileId, id]);
    // Never replay a synced head over an unqueued local edit.
    if (automatic && (prior?.purged || prior?.local !== expected)) throw new Error('WRITING_CONFLICT');
    const local = incoming.deleted && !incoming.markdown && !incoming.docx && !incoming.originalDocx
      ? await docs.get([profileId, id]) as WritingRevision | undefined : undefined;
    // A lightweight tombstone changes visibility without erasing the recipient's existing trash body.
    const content = local ? { ...writingFields(local), deleted: true } : writingFields(incoming);
    const saved = await saveWriting(profileId, id, expected, content, true);
    const parents = automatic ? [revision] : [...new Set([...(prior?.parents ?? []), revision])];
    if (parents.length > 30) throw new Error('SYNC_CAPACITY');
    await bases.put({ profileId, id, local: parents.length === 1 ? saved.revision : undefined, parents });
  });
}

export async function saveWritingBranch(profileId: string, version: WritingSyncVersion) {
  const copy = writingBranchCopy(version);
  return saveWriting(profileId, copy.id, undefined, writingFields(copy));
}

export async function resolveWritingBranches(profileId: string, id: string, expectedLocal: string | undefined, expectedHeads: string[], choice: string | 'local') {
  return db.transaction('rw', [events, docs, versions, bases, clocks, settings], async () => {
    const conflict = (await writingBranches(profileId)).find(item => item.id === id);
    if (!conflict || conflict.local?.revision !== expectedLocal
      || conflict.heads.length !== expectedHeads.length
      || !conflict.heads.every(head => expectedHeads.includes(head.revision))) throw new Error('WRITING_CONFLICT');
    const chosen = choice === 'local' ? conflict.local : conflict.heads.find(head => head.revision === choice);
    if (!chosen) throw new Error('WRITING_CONFLICT');
    const parents = conflict.heads.map(head => head.revision);
    const merged = await saveWriting(profileId, id, expectedLocal, writingFields(chosen), true);
    await versions.bulkPut(conflict.heads.filter(head => head.revision !== chosen.revision).map(head => ({
      ...writingFields(head), id, revision: head.revision, updatedAt: head.updatedAt, profileId,
    })));
    const payload = writingSyncVersion.parse({ ...syncContent(merged, parents), parents });
    const clock: Clock | undefined = await clocks.get(profileId);
    const consent = storedSyncConsent((await settings.get(`profile:${profileId}:syncConsent`))?.value);
    const association = await readSyncAccount(profileId);
    if (!consent || consent.scope.profileId !== clock?.logicalProfileId || consent.scope.accountId !== association?.accountId || consent.scope.profileId !== association.profileId) throw new Error('SYNC_NOT_BOUND');
    const event = await appendSyncEvent(profileId, { type: 'writing_version', payload });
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
