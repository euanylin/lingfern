import { db } from './db';
import { readSyncEvents } from './sync';
import { writingFields, writingHeads, writingTitleLimit, type WritingRevision, type WritingSyncVersion } from '../shared/writing';
import { graphemePrefix } from '../shared/graphemes';

export type WritingSyncBase = { profileId: string; id: string; local?: string; eventId?: string; parents: string[]; purged?: true };
export type WritingBranch = { id: string; heads: WritingSyncVersion[]; local?: WritingRevision };
export const writingBranchTables = () => ['writingDocuments', 'syncEvents', 'writingSyncBase'].map(name => db.table(name));

// A shallow read lets the UI observe changes without parsing all historical bodies on every autosave.
export function observeWritingBranches(profileId: string) {
  const [docs, events, bases] = writingBranchTables();
  return Promise.all([
    docs.where('profileId').equals(profileId).count(),
    events.where('[profileId+type]').equals([profileId, 'writing_version']).count(),
    bases.where('profileId').equals(profileId).count(),
  ]);
}

export function matchingWriting(a: WritingRevision, b: WritingRevision) {
  return a.title === b.title && a.folder === b.folder && a.markdown === b.markdown
    && a.deleted === b.deleted && a.docx === b.docx && a.originalDocx === b.originalDocx;
}

export async function writingHeadsByDocument(profileId: string) {
  const grouped = new Map<string, Map<string, WritingSyncVersion>>();
  for (const event of await readSyncEvents(profileId, db, ['writing_version'])) {
    if (event.type !== 'writing_version') continue;
    const row = event.payload;
    const group = grouped.get(row.id) ?? new Map<string, WritingSyncVersion>();
    group.set(row.revision, row);
    grouped.set(row.id, group);
  }
  return new Map([...grouped].map(([id, rows]) => [id, writingHeads([...rows.values()])]));
}

export async function writingBranches(profileId: string): Promise<WritingBranch[]> {
  const [docs, events, bases] = writingBranchTables();
  return db.transaction('r', docs, events, bases, async () => {
    const grouped = await writingHeadsByDocument(profileId);
    const branches: WritingBranch[] = [];
    const ids = [...grouped.keys()];
    const keys = ids.map(id => [profileId, id]);
    const [local, base] = await Promise.all([docs.bulkGet(keys), bases.bulkGet(keys)]) as [Array<(WritingRevision & { profileId: string }) | undefined>, Array<WritingSyncBase | undefined>];
    for (const [i, id] of ids.entries()) {
      const entry = local[i], link = base[i];
      if (!entry && link?.purged) continue;
      const heads = grouped.get(id)!;
      const one = heads[0];
      if (heads.length > 1 || (heads.length === 1 && entry && link?.local !== entry.revision && !matchingWriting(entry, one))) {
        const { profileId: localProfile, ...row } = entry ?? { profileId };
        void localProfile;
        branches.push({ id, heads, local: entry ? row as WritingRevision : undefined });
      }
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
  const branches = await writingBranches(profileId);
  return branches.flatMap(({ heads, local }) => heads
    .filter(head => !local || !matchingWriting(local, head))
    .map(head => ({ ...writingBranchCopy(head), profileId })));
}
