import { db } from './db';
import { readSyncEvents } from './sync';
import { writingFields, writingHeads, writingTitleLimit, type WritingRevision, type WritingSyncVersion } from '../shared/writing';
import { graphemePrefix } from '../shared/graphemes';

export type WritingSyncBase = { profileId: string; id: string; local?: string; eventId?: string; parents: string[]; purged?: true };
type BranchHead = WritingSyncVersion & { localOnly?: true };
export type WritingBranch = { id: string; heads: BranchHead[]; local?: WritingRevision; localOnly?: boolean };
const versions = db.table<WritingRevision, [string, string, string]>('writingVersions');
export const writingBranchTables = () => ['writingDocuments', 'syncEvents', 'writingSyncBase'].map(name => db.table(name));

// A shallow read lets the UI observe changes without parsing all historical bodies on every autosave.
export function observeWritingBranches(profileId: string) {
  const [docs, events, bases] = writingBranchTables();
  return Promise.all([
    docs.where('profileId').equals(profileId).count(),
    events.where('[profileId+type]').equals([profileId, 'writing_version']).count(),
    bases.where('profileId').equals(profileId).count(),
    versions.where('profileId').equals(profileId).count(),
  ]);
}

export function matchingWriting(a: WritingRevision, b: WritingRevision) {
  return a.title === b.title && a.folder === b.folder && a.markdown === b.markdown
    && a.deleted === b.deleted && a.docx === b.docx && a.originalDocx === b.originalDocx;
}

export function deletionMarker(row: WritingRevision) {
  return row.deleted && !row.markdown && !row.docx && !row.originalDocx;
}

export async function writingHistory(profileId: string) {
  const grouped = new Map<string, Map<string, WritingSyncVersion>>();
  for (const event of await readSyncEvents(profileId, db, ['writing_version'])) {
    if (event.type !== 'writing_version') continue;
    const row = event.payload;
    const group = grouped.get(row.id) ?? new Map<string, WritingSyncVersion>();
    group.set(row.revision, row);
    grouped.set(row.id, group);
  }
  return new Map([...grouped].map(([id, rows]) => {
    const revisions = [...rows.values()];
    return [id, { heads: writingHeads(revisions), markers: revisions.filter(deletionMarker).map(row => row.revision) }];
  }));
}

export function writingBranches(profileId: string): Promise<WritingBranch[]> {
  return collectBranches(profileId, false);
}

async function collectBranches(profileId: string, forBackup: boolean) {
  const [docs, events, bases] = writingBranchTables();
  return db.transaction('r', [docs, events, bases, versions], async () => {
    const grouped = await writingHistory(profileId);
    const branches: (WritingBranch & { pending?: true })[] = [];
    const ids = [...grouped.keys()];
    const keys = ids.map(id => [profileId, id]);
    const [local, base] = await Promise.all([docs.bulkGet(keys), bases.bulkGet(keys)]) as [Array<(WritingRevision & { profileId: string }) | undefined>, Array<WritingSyncBase | undefined>];
    for (const [i, id] of ids.entries()) {
      const entry = local[i], link = base[i];
      if (!entry && link?.purged) continue;
      const { heads, markers } = grouped.get(id)!;
      if (!heads.length) continue;
      if (heads.length === 1) {
        const [head] = heads;
        const pending = !entry || link?.local === entry.revision;
        // Downloads can finish before the editor applies them. Keep trash private and skip empty deletion markers.
        if (pending && (!forBackup || head.deleted && (!entry || deletionMarker(head)))) continue;
        if (entry && matchingWriting(entry, head)) continue;
        if (pending) {
          branches.push({ id, heads, pending: true, local: entry });
          continue;
        }
      }
      const { profileId: localProfile, ...row } = entry ?? { profileId };
      void localProfile;
      // A marker can outlive a merge that reduced the number of parents.
      const copies = await Promise.all(heads.map(async head => {
        if (!deletionMarker(head)) return head;
        const saved = entry?.revision === head.revision ? entry : await versions.get([profileId, id, head.revision]);
        if (!saved?.deleted || saved.updatedAt !== head.updatedAt || saved.title !== head.title || saved.folder !== head.folder
          || !(saved.markdown || saved.docx || saved.originalDocx)) return head;
        return { ...head, ...writingFields(saved), localOnly: true as const };
      }));
      // Adopting a marker gives the retained body a new revision linked through the base.
      const localOnly = entry?.deleted && markers.some(revision => revision === entry.revision
        || link?.local === entry.revision && link.parents.includes(revision));
      branches.push({ id, heads: copies, local: entry ? row as WritingRevision : undefined, localOnly });
    }
    return branches;
  });
}

export function writingBranchCopy(version: WritingSyncVersion): WritingRevision {
  const original = writingFields(version);
  const label = ` [${version.deleted ? 'deleted sync version' : 'sync version'} ${version.revision.slice(0, 8)}]`;
  return { ...original, title: graphemePrefix(original.title, writingTitleLimit - label.length) + label,
    id: crypto.randomUUID(), revision: version.revision, updatedAt: version.updatedAt, deleted: false };
}

// Portable backups store independent recoverable copies, not active sync state or credentials.
export async function recoverableWritingBranches(profileId: string) {
  const branches = await collectBranches(profileId, true);
  return branches.flatMap(({ heads, local, pending }) => {
    if (pending) {
      const [head] = heads;
      const copy = local ? writingBranchCopy(head)
        : { ...writingFields(head), id: head.id, revision: head.revision, updatedAt: head.updatedAt };
      return [{ ...copy, deleted: head.deleted, profileId }];
    }
    return heads.filter(head => !head.localOnly && (!local || !matchingWriting(local, head)))
      .map(head => ({ ...writingBranchCopy(head), profileId }));
  });
}
