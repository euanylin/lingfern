import { z } from 'zod';
import { chatPrefix, chatQueueKey, chatRemovals, indexChatEvents, parseLocal, queueChat, sameConversation, type ChatIndex, type ChatScope, type Conversation } from './assistantChats';
import { db, settings, syncClocks, syncEvents } from './db';
import { readCurrentTreeSnapshots } from './lookupHistory';
import { readTreeDraft, readTreeWorks, savedSnapshot, treeChat, type TreeDraft } from './treeDraft';
import { identifier } from '../growth/appearance';
import { readWritingDocument } from './writing';
import { queueWriting } from './writingSync';
import type { WritingSyncBase } from './writingBranches';
import { writingSyncFits } from '../shared/writing';
import { readSyncConsent } from './syncClient';
import { treeSnapshotFits } from './sync';
import { chatFragments, chatPartLimit } from '../shared/sync';

async function pendingLocalChats(profileId: string) {
  const prefix = `profile:${profileId}:assistant:`;
  const [rows, active, works, snapshots, removed] = await Promise.all([
    settings.where('key').startsWith(prefix).toArray(), readTreeDraft(profileId, () => {}), readTreeWorks(profileId),
    readCurrentTreeSnapshots(profileId), chatRemovals(profileId, true),
  ]);
  const pending = new Map<string, { scope: ChatScope; chat: Conversation }>();
  const trees = new Map<string, string>();
  for (const id of snapshots.ids) trees.set(id, id);
  function collectTree(work: TreeDraft) {
    if (!work.workId || !work.title) return;
    const snapshot = savedSnapshot(work, snapshots);
    if (!snapshot) return;
    trees.set(work.workId, snapshot);
    const chat = treeChat(work);
    if (chat) {
      const scope: ChatScope = { profileId, area: 'tree', target: work.workId, snapshotId: snapshot };
      if (!removed.has(scope, chat.id)) pending.set(chatPrefix(scope) + chat.id, { scope, chat });
    }
  }
  works.forEach(collectTree);
  if (active) collectTree(active);
  for (const row of rows) {
    const [area, id] = row.key.slice(prefix.length).split(':');
    if (area !== 'tree' && area !== 'writing' && area !== 'growth') continue;
    if (area === 'growth' ? !identifier.safeParse(id).success : !(area === 'writing' && id === 'empty') && !z.uuid().safeParse(id).success) continue;
    const target = area === 'writing' && id === 'empty' ? undefined : id;
    const snapshotId = area === 'tree' ? trees.get(id) : area === 'growth' ? removed.growth?.get(id)?.deletion : undefined;
    if (area === 'tree' && !snapshotId) continue;
    const scope = { profileId, area, target, snapshotId } satisfies ChatScope;
    const item = parseLocal(area, row.value);
    if (!item || row.key !== chatPrefix(scope) + item.chat.id) continue;
    if (removed.clearedLocal(scope, item.chat.id, item.snapshotId)) {
      pending.delete(row.key);
      continue;
    }
    const current = pending.get(row.key);
    // A queued copy is the last sent revision. A changed board transcript
    // can have the same or an earlier timestamp after a clock correction.
    if (current && (current.chat.updated > item.chat.updated || item.queued && !sameConversation(current.chat, item.chat))) continue;
    if (item.queued === (area === 'tree' ? snapshotId : id)) pending.delete(row.key);
    else pending.set(row.key, { scope, chat: item.chat });
  }
  return { pending, changes: removed.changes };
}

// Copy only guest chats, never chats linked to another account.
export async function copyGuestChats(source: string, profileId: string) {
  if (await settings.get(`profile:${source}:syncAccount`)) return;
  for (const { scope, chat } of (await pendingLocalChats(source)).pending.values()) {
    const target = scope.area === 'tree' ? scope.snapshotId : scope.target;
    if (scope.area === 'tree' && !z.uuid().safeParse(target).success) continue;
    if (scope.area === 'writing' && target && !await readWritingDocument(profileId, target)) continue;
    const key = chatPrefix({ ...scope, profileId, target }) + chat.id;
    await settings.put({ key, value: JSON.stringify({ ...chat, ...(scope.area === 'growth' && { snapshotId: scope.snapshotId }) }) });
  }
}

// A deletion marker can be a document's only event. Keep just the IDs and
// check all branches once, including revisions received before adoption.
async function writingLinks(profileId: string) {
  const links = new Map<string, 'trash' | 'linked'>();
  await syncEvents.where('[profileId+type]').equals([profileId, 'writing_version']).each(({ payload }) => {
    if (!payload.deleted) links.set(payload.id, 'linked');
    else if (!links.has(payload.id)) links.set(payload.id, 'trash');
  });
  return links;
}

export async function prepareChatUploads(profileId: string, consentId: string) {
  const marker = chatQueueKey(profileId);
  // Rescan older checkpoints once. They only covered the recent history page.
  const version = 2;
  const complete = `complete:${consentId}:${version}`;
  const checkpoint = (await settings.get(marker))?.value;
  // Receiving a peer's first usable document does not advance localRevision.
  async function partialCheckpoint() {
    const revision = (await syncClocks.get(profileId))?.localRevision ?? 0;
    const count = await syncEvents.where('[profileId+type]').equals([profileId, 'writing_version']).count();
    return `partial:${consentId}:${revision}:${count}:${version}`;
  }
  if (checkpoint === complete || checkpoint?.startsWith(`partial:${consentId}:`) && checkpoint === await partialCheckpoint()) return;
  await db.transaction('rw', [settings, syncClocks, syncEvents, db.table('writingDocuments'), db.table('writingSyncBase')], async () => {
    const consent = await readSyncConsent(profileId);
    if (consent?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    if (!await syncClocks.get(profileId)) await syncClocks.add({
      profileId, deviceId: crypto.randomUUID(), logicalProfileId: consent.scope.profileId, counter: 0,
    });
    const { pending, changes } = await pendingLocalChats(profileId);
    let events: ChatIndex | undefined;
    const documents = new Map<string, boolean>();
    let links: Awaited<ReturnType<typeof writingLinks>> | undefined;
    let partial = false, waitingForSave = false;
    async function readyDocument(id: string) {
      const doc = await readWritingDocument(profileId, id);
      if (!doc || doc.deleted) return false;
      const base: WritingSyncBase | undefined = await db.table('writingSyncBase').get([profileId, id]);
      if (base?.eventId && (await syncEvents.get([profileId, base.eventId]))?.payload.deleted === false) return true;
      links ??= await writingLinks(profileId);
      if (links.get(id) === 'linked') return true;
      if (!writingSyncFits(doc, base?.parents)) { partial = true; return false; }
      // Only seed a new document. Restoring trash requires an actual save
      // under this grant, even when a chat is ready before Writing retries.
      if (!base && !links.has(id)) await queueWriting(profileId, doc);
      else if (!await queueWriting(profileId, doc, { saved: true, consentId })) {
        waitingForSave = true;
        return false;
      }
      return true;
    }
    for (const { scope, chat } of pending.values()) {
      const count = chat.messages.reduce((n, m) => n + chatFragments(m), 0);
      if (count > chatPartLimit) { partial = true; continue; }
      if (scope.area === 'tree') {
        const tree = await syncEvents.get([profileId, scope.snapshotId]);
        if (!tree || !treeSnapshotFits(tree, consent.scope.profileId)) { partial = true; continue; }
      }
      if (scope.area === 'writing' && scope.target) {
        if (!documents.has(scope.target)) documents.set(scope.target, await readyDocument(scope.target));
        if (!documents.get(scope.target)) continue;
      }
      events ??= await indexChatEvents(profileId, changes, pending.values());
      await queueChat(scope, chat, events);
    }
    if (waitingForSave && !partial) return settings.delete(marker);
    await settings.put({ key: marker, value: partial ? await partialCheckpoint() : complete });
  });
}
