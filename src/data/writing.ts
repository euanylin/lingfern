import { compareTimestamps } from '../shared/timestamps';
import { writingGrant } from './syncClient';
import { db, requireActiveProfile, settings, syncClocks, syncEvents } from './db';
import { assertCurrentChat, chatQueueKey, removeTargetChats, type Conversation } from './assistantChats';
import { writingBackup, writingContent, writingSyncVersion, type WritingContent, type WritingRevision, type WritingExtension } from '../shared/writing';
import { appendSyncEvent, type StoredEvent } from './sync';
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
export async function readWritingRevisions(profileId: string) {
  // Include trash without retaining document bodies.
  const revisions = new Map<string, string>();
  await documents.where('profileId').equals(profileId).each(({ id, revision }) => { revisions.set(id, revision); });
  return revisions;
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

// Only local edits made under the current grant may be retried. Markers
// contain no document bodies and are excluded from both backup formats.
export const writingUploadKey = (profileId: string, id = '') => `profile:${profileId}:writingUpload:${id}`;

async function trackWriting(profileId: string, rows: WritingRevision[]) {
  if (!rows.length) return;
  const grant = await writingGrant(profileId);
  if (!grant) return;
  await settings.bulkPut(rows.map(row => ({ key: writingUploadKey(profileId, row.id), value: grant + row.revision })));
  const clock = await syncClocks.get(profileId);
  if (clock) await syncClocks.update(profileId, { localRevision: (clock.localRevision ?? 0) + 1 });
}

export async function pendingWriting(profileId: string, consentId?: string) {
  const pending = new Map<string, { revision: string; reason: 'tooLarge' | 'queueFailed' }>();
  const grant = await writingGrant(profileId, consentId);
  if (!grant) return pending;
  const prefix = writingUploadKey(profileId);
  for (const { key, value } of await settings.where('key').startsWith(prefix).toArray()) {
    if (!value.startsWith(grant)) continue;
    const revision = value.slice(grant.length);
    const large = revision.startsWith('large:');
    pending.set(key.slice(prefix.length), { revision: large ? revision.slice(6) : revision, reason: large ? 'tooLarge' : 'queueFailed' });
  }
  return pending;
}

export async function saveWriting(profileId: string, id: string, expected: string | undefined, value: WritingContent, checkpoint = false, source: 'local' | 'sync' = 'local') {
  const content = writingContent.parse(value);
  return db.transaction('rw', documents, versions, syncClocks, settings, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const prior = await documents.get([profileId, id]);
    if (prior?.revision !== expected) throw new Error('WRITING_CONFLICT');
    if (prior && (checkpoint || prior.deleted !== content.deleted)) await versions.put(prior);
    // A chat deferred in the trash becomes eligible again on either device.
    if (prior && prior.deleted !== content.deleted) await settings.delete(chatQueueKey(profileId));
    const row = { ...content, id, profileId, revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    await documents.put(row);
    if (source === 'local') await trackWriting(profileId, [row]);
    else await settings.delete(writingUploadKey(profileId, id));
    return publicRow(row);
  });
}

export async function writingHistory(profileId: string, id: string) {
  const rows = await versions.where('[profileId+id]').equals([profileId, id]).toArray();
  return rows.map(publicRow).sort((a, b) => compareTimestamps(b.updatedAt, a.updatedAt));
}

export function deleteWritingVersion(profileId: string, id: string, revision: string) {
  return db.transaction('rw', settings, versions, async () => {
    await requireActiveProfile(profileId);
    await versions.delete([profileId, id, revision]);
  });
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
  await db.transaction('rw', documents, versions, syncClocks, extensions, settings, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    await documents.bulkAdd(restored);
    await trackWriting(profileId, restored);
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

export async function saveWritingEdits(profileId: string, changes: { id: string; expected?: string; content: WritingContent }[],
  guard?: () => void, chat?: { target?: string; previous: Conversation }) {
  return db.transaction('rw', [documents, versions, syncClocks, settings, ...(chat ? [syncEvents] : [])], async () => {
    const saved: WritingRevision[] = [];
    // Recheck ownership inside the transaction and after the last write so cancellation rolls
    // back history and documents together.
    guard?.();
    if (chat) await assertCurrentChat({ profileId, area: 'writing', target: chat.target }, chat.previous);
    for (const change of changes) {
      saved.push(await saveWriting(profileId, change.id, change.expected, change.content, true));
      guard?.();
    }
    return saved;
  });
}

export const writingParentLimit = 30;
export function writingDeletion(row: WritingRevision, parents: string[]) {
  return writingSyncVersion.parse({ ...row, parents, markdown: '', docx: undefined, originalDocx: undefined });
}

// Preserve sealed batches even when their acknowledgement has not arrived.
async function discardPurgedDrafts(profileId: string, deviceId: string, purged: Map<string, string>) {
  type WritingEvent = Extract<StoredEvent, { type: 'writing_version' }>;
  const pending: WritingEvent[] = await syncEvents.where('[profileId+type]').equals([profileId, 'writing_version'])
    .filter((row: WritingEvent) => row.deviceId === deviceId && !row.batchId && purged.has(row.payload.id)).toArray();
  const byRevision = new Map(pending.map(row => [row.payload.id + '/' + row.payload.revision, row]));
  const deletions = new Map<string, WritingEvent['payload']>();
  for (const event of pending) {
    const { payload } = event;
    // A local purge during a sync pause must not queue a new remote deletion.
    if (!payload.deleted || payload.revision !== purged.get(payload.id)) continue;
    // A pending merge can refer to earlier unsent drafts. Keep its shared ancestors.
    const shared: string[] = [], branch = [event];
    const revisions = new Set(payload.parents);
    for (const revision of revisions) {
      const earlier = byRevision.get(payload.id + '/' + revision);
      if (!earlier) { shared.push(revision); continue; }
      branch.push(earlier);
      for (const parent of earlier.payload.parents) revisions.add(parent);
    }
    if (shared.length <= writingParentLimit) deletions.set(event.id, writingDeletion(payload, shared));
    // Retain the original merge structure if one marker cannot name all its parents.
    else for (const row of branch) deletions.set(row.id, writingDeletion({
      ...payload, revision: row.payload.revision, updatedAt: row.payload.updatedAt,
    }, row.payload.parents));
  }
  for (const event of pending) {
    const payload = deletions.get(event.id);
    if (payload) await syncEvents.update([profileId, event.id], { payload });
    else await syncEvents.delete([profileId, event.id]);
  }
}

// A document can be restored, edited and trashed again while confirmation is open.
export async function purgeWriting(profileId: string, targets: readonly Pick<WritingRevision, 'id' | 'revision'>[]) {
  const bases = db.table('writingSyncBase');
  return db.transaction('rw', [documents, versions, bases, syncClocks, settings, syncEvents, db.table('syncBatches')], async () => {
    const clock = await syncClocks.get(profileId);
    if (clock?.deleted) throw new Error('PROFILE_DELETED');
    await requireActiveProfile(profileId);
    const removed = new Map<string, string>();
    for (const { id, revision } of targets) {
      const row = await documents.get([profileId, id]);
      if (!row) continue;
      if (!row.deleted) throw new Error('WRITING_NOT_TRASHED');
      if (row.revision !== revision) throw new Error('WRITING_CONFLICT');
      const prior = await bases.get([profileId, id]);
      const key = writingUploadKey(profileId, id);
      // A tab can close after trashing a linked document but before enqueueing it.
      // Keep only the deletion authorized for this exact revision and binding.
      if (prior?.parents.length && prior.local !== revision) {
        const pending = await settings.get(key);
        const grant = pending && await writingGrant(profileId);
        if (grant && pending?.value === grant + revision)
          await appendSyncEvent(profileId, { type: 'writing_version', payload: writingDeletion(publicRow(row), prior.parents) });
      }
      await documents.delete([profileId, id]);
      await settings.delete(key);
      await removeTargetChats({ profileId, area: 'writing', target: id });
      await versions.where('[profileId+id]').equals([profileId, id]).delete();
      await bases.put({ profileId, id, local: row.revision, parents: prior?.parents ?? [], purged: true });
      removed.set(id, revision);
    }
    if (removed.size && clock?.deviceId) await discardPurgedDrafts(profileId, clock.deviceId, removed);
    return removed.size;
  });
}
