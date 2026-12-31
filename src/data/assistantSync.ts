import { z } from 'zod';
import { chatPrefix, chatQueueKey, chatRemovals, indexChatEvents, parseLocal, queueChat, sameConversation, type ChatIndex, type ChatScope, type Conversation } from './assistantChats';
import { db, settings, syncClocks, syncEvents } from './db';
import { readLookupHistory } from './lookupHistory';
import { readTreeDraft, readTreeWorks, savedSnapshot, treeChat, type TreeDraft } from './treeDraft';
import { identifier } from '../growth/appearance';
import { readWritingDocument } from './writing';
import { queueWriting } from './writingSync';
import { writingSyncFits } from '../shared/writing';
import { readSyncConsent } from './syncClient';
import { treeSnapshotFits } from './sync';
import { chatFragments, chatPartLimit } from '../shared/sync';

async function pendingLocalChats(profileId: string) {
  const prefix = `profile:${profileId}:assistant:`;
  const [rows, active, works, history, removed] = await Promise.all([
    settings.where('key').startsWith(prefix).toArray(), readTreeDraft(profileId, () => {}), readTreeWorks(profileId),
    readLookupHistory(profileId), chatRemovals(profileId, true),
  ]);
  const pending = new Map<string, { scope: ChatScope; chat: Conversation }>();
  const snapshots = history.filter(row => row.kind === 'tree');
  const trees = new Map(snapshots.map(row => [row.id, row.id]));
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

export async function prepareChatUploads(profileId: string, consentId: string) {
  const marker = chatQueueKey(profileId);
  const complete = `complete:${consentId}`;
  const checkpoint = (await settings.get(marker))?.value;
  if (checkpoint === complete || checkpoint === `partial:${consentId}:${(await syncClocks.get(profileId))?.localRevision ?? 0}`) return;
  await db.transaction('rw', [settings, syncClocks, syncEvents, db.table('writingDocuments'), db.table('writingSyncBase')], async () => {
    const consent = await readSyncConsent(profileId);
    if (consent?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    if (!await syncClocks.get(profileId)) await syncClocks.add({
      profileId, deviceId: crypto.randomUUID(), logicalProfileId: consent.scope.profileId, counter: 0,
    });
    const { pending, changes } = await pendingLocalChats(profileId);
    let events: ChatIndex | undefined;
    // Seed missing documents for peers without overwriting conflicts or restoring trash.
    const documents = new Set<string>();
    let partial = false;
    for (const { scope, chat } of pending.values()) {
      const count = chat.messages.reduce((n, m) => n + chatFragments(m), 0);
      if (count > chatPartLimit) { partial = true; continue; }
      if (scope.area === 'tree') {
        const tree = await syncEvents.get([profileId, scope.snapshotId]);
        if (!tree || !treeSnapshotFits(tree, consent.scope.profileId)) { partial = true; continue; }
      }
      if (scope.area === 'writing' && scope.target && !documents.has(scope.target)) {
        const doc = await readWritingDocument(profileId, scope.target);
        if (!doc || doc.deleted) continue;
        if (!await db.table('writingSyncBase').get([profileId, doc.id])
          && !await syncEvents.where('[profileId+type]').equals([profileId, 'writing_version']).filter(row => row.payload.id === doc.id).first()) {
          if (!writingSyncFits(doc)) { partial = true; continue; }
          await queueWriting(profileId, doc);
        }
        documents.add(doc.id);
      }
      events ??= await indexChatEvents(profileId, changes, pending.values());
      await queueChat(scope, chat, events);
    }
    await settings.put({ key: marker, value: partial
      ? `partial:${consentId}:${(await syncClocks.get(profileId))?.localRevision ?? 0}` : complete });
  });
}
