import { db, settings, syncClocks } from './db';
import { removeTargetChats } from './assistantChats';
import { writingBackup, writingContent, type WritingContent, type WritingRevision, type WritingExtension } from '../shared/writing';
import type { Table } from 'dexie';
import { recoverableWritingBranches, writingBranchTables } from './writingBranches';

type Row = WritingRevision & { profileId: string };
export type WritingRails = { documents: boolean; assistant: boolean; last?: 'documents' | 'assistant' };
export type WritingView = { removedSkills?: string[]; rails?: WritingRails; profileId: string; selected?: string; toolbarHidden?: boolean; left?: number; right?: number };

export const writingPositionKey = (profileId: string) => 'lingfern-writing-position-v1:' + profileId;
export const pendingViewKey = (profileId: string, field: 'rails' | 'selected') =>
  `lingfern-writing-pending-${field}:${profileId}`;
const documents = db.table('writingDocuments') as Table<Row, [string, string]>;
const versions = db.table('writingVersions') as Table<Row, [string, string, string]>;
const extensions = db.table('writingExtensions') as Table<WritingExtension & { profileId: string }, [string, string]>;
const state = db.table('writingState') as Table<WritingView, string>;
const publicRow = ({ profileId, ...value }: Row) => { void profileId; return value; };

export const readWritingView = (profileId: string) => state.get(profileId);
export async function hasWritingDocument(profileId: string) {
  return Boolean(await documents.where('profileId').equals(profileId).filter(row => !row.deleted).first());
}
export async function readWritingDocuments(profileId: string) {
  return (await documents.where('profileId').equals(profileId).toArray()).map(publicRow);
}

export async function readWriting(profileId: string) {
  const [documents, view] = await Promise.all([readWritingDocuments(profileId), readWritingView(profileId)]);
  return { documents, view };
}

export async function readWritingDocument(profileId: string, id: string) {
  const row = await documents.get([profileId, id]);
  return row && publicRow(row);
}

type ViewPatch = Partial<Omit<WritingView, 'profileId'>>;
export async function writeView(profileId: string, patch: ViewPatch | ((view: WritingView) => ViewPatch)) {
  await db.transaction('rw', state, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const view = await state.get(profileId) ?? { profileId };
    await state.put({ ...view, ...(typeof patch === 'function' ? patch(view) : patch), profileId });
  });
}

export async function saveWriting(profileId: string, id: string, expected: string | undefined, value: WritingContent, checkpoint = false) {
  const content = writingContent.parse(value);
  return db.transaction('rw', documents, versions, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const prior = await documents.get([profileId, id]);
    if (prior?.revision !== expected) throw new Error('WRITING_CONFLICT');
    if (prior && (checkpoint || prior.deleted !== content.deleted)) await versions.put(prior);
    const row = { ...content, id, profileId, revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    await documents.put(row);
    return publicRow(row);
  });
}

export async function writingHistory(profileId: string, id: string) {
  const rows = await versions.where('[profileId+id]').equals([profileId, id]).toArray();
  return rows.map(publicRow).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteWritingVersion(profileId: string, id: string, revision: string) {
  return versions.delete([profileId, id, revision]);
}

export async function exportWriting(profileId: string) {
  return db.transaction('r', [versions, extensions, ...writingBranchTables()], async () => writingBackup.parse({
    product: 'Lingfern', kind: 'writing', version: 1,
    documents: [...await readWritingDocuments(profileId), ...(await recoverableWritingBranches(profileId)).map(publicRow)],
    versions: (await versions.where('profileId').equals(profileId).toArray()).map(publicRow),
    extensions: (await extensions.where('profileId').equals(profileId).toArray()).map(({ profileId, ...item }) => { void profileId; return item; }),
  }));
}

export async function restoreWriting(profileId: string, raw: unknown) {
  const backup = writingBackup.parse(raw);
  const ids = new Map(backup.documents.map(row => [row.id, crypto.randomUUID()]));
  if (ids.size !== backup.documents.length || backup.versions.some(row => !ids.has(row.id))) throw new Error('WRITING_BACKUP');
  const row = (value: WritingRevision) => ({ ...value, id: ids.get(value.id)!, profileId });
  const restored = backup.documents.map(row);
  await db.transaction('rw', documents, versions, syncClocks, extensions, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    await documents.bulkAdd(restored);
    await versions.bulkAdd(backup.versions.map(row));
    if (backup.extensions?.length) {
      if (await extensions.where('profileId').equals(profileId).count() + backup.extensions.length > 128) throw new Error('WRITING_EXTENSIONS');
      const packs = new Map<string, string>();
      await extensions.bulkAdd(backup.extensions.map(item => {
        const pack = item.pack;
        if (pack && !packs.has(pack.id)) packs.set(pack.id, crypto.randomUUID());
        return { ...item, pack: pack && { ...pack, id: packs.get(pack.id)! }, id: crypto.randomUUID(), enabled: false, profileId };
      }));
    }
  });
  return restored.map(publicRow);
}

export async function saveWritingEdits(profileId: string, changes: { id: string; expected?: string; content: WritingContent }[], guard?: () => void) {
  return db.transaction('rw', documents, versions, syncClocks, async () => {
    const saved: WritingRevision[] = [];
    // Recheck ownership inside the transaction and after the last write so cancellation rolls
    // back history and documents together.
    guard?.();
    for (const change of changes) {
      saved.push(await saveWriting(profileId, change.id, change.expected, change.content, true));
      guard?.();
    }
    return saved;
  });
}

// A document can be restored, edited and trashed again while confirmation is open.
export async function purgeWriting(profileId: string, targets: readonly Pick<WritingRevision, 'id' | 'revision'>[]) {
  const bases = db.table('writingSyncBase');
  return db.transaction('rw', [documents, versions, bases, syncClocks, settings, db.table('syncEvents')], async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    let removed = 0;
    for (const { id, revision } of targets) {
      const row = await documents.get([profileId, id]);
      if (!row) continue;
      if (!row.deleted) throw new Error('WRITING_NOT_TRASHED');
      if (row.revision !== revision) throw new Error('WRITING_CONFLICT');
      await documents.delete([profileId, id]);
      await removeTargetChats({ profileId, area: 'writing', target: id });
      await versions.where('[profileId+id]').equals([profileId, id]).delete();
      const prior = await bases.get([profileId, id]);
      await bases.put({ profileId, id, local: row.revision, parents: prior?.parents ?? [], purged: true });
      removed++;
    }
    return removed;
  });
}
