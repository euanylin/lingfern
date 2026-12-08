import { storedSyncConsent } from './syncClient';
import { readSyncAccount } from './syncAccount';
import { db, settings } from './db';
import { appendSyncEvent, readSyncEvents, type Clock } from './sync';
import { writingFields, writingHeads, writingSyncVersion, type WritingRevision, type WritingSyncVersion } from '../shared/writing';
import { saveWriting } from './writing';

const bases = db.table('writingSyncBase');
const docs = db.table('writingDocuments');
const versions = db.table('writingVersions');
const events = db.table('syncEvents');
const clocks = db.table('syncClocks');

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
    const base = await bases.get([profileId, document.id]);
    if (base?.local === document.revision) return;
    const payload = writingSyncVersion.parse({ ...document, parents: base?.parents ?? [] });
    await appendSyncEvent(profileId, { type: 'writing_version', payload });
    await bases.put({ profileId, id: document.id, local: document.revision, parents: [document.revision] });
  });
}

export async function adoptWriting(profileId: string, incoming: WritingSyncVersion, expected?: string, automatic = false) {
  await db.transaction('rw', docs, versions, bases, clocks, async () => {
    const { id, revision } = incoming;
    const prior = await bases.get([profileId, id]);
    // Never replay a synced head over an unqueued local edit.
    if (automatic && prior?.local !== expected) throw new Error('WRITING_CONFLICT');
    const saved = await saveWriting(profileId, id, expected, writingFields(incoming), true);
    const parents = automatic ? [revision] : [...new Set([...(prior?.parents ?? []), revision])];
    if (parents.length > 30) throw new Error('SYNC_CAPACITY');
    await bases.put({ profileId, id, local: parents.length === 1 ? saved.revision : undefined, parents });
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
    if (conflict) { conflicts++; continue; }
    const current = rows[index];
    // Do not recreate a locally purged tombstone.
    if (!current && version.deleted) continue;
    if (current && prior[index]?.local === current.revision && prior[index].parents[0] === version.revision) continue;
    // Link matching restored documents without adding a checkpoint.
    if (current && current.title === version.title && current.folder === version.folder
      && current.markdown === version.markdown && current.deleted === version.deleted && current.docx === version.docx && current.originalDocx === version.originalDocx) {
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
