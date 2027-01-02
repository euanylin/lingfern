import Dexie from 'dexie';
import { z } from 'zod';
import { db, requireActiveProfile, settings, syncClocks, syncEvents } from './db';
import { profileIdSchema } from '../shared/repository';
import { identifier } from '../growth/appearance';
import { canonicalJson, chatFragmentLength, chatFragments, compareSyncEvents, type SyncEvent } from '../shared/sync';
import { appendSyncEvent, chatBatchReady, chatKey, growthChatBoundaries, growthChatEventId, type StoredBatch, type StoredEvent } from './sync';
import { activeSyncLease, storedSyncConsent } from './syncClient';

export const chatLine = z.object({
  role: z.enum(['user','assistant']),
  content: z.string(),
  changes: z.string().optional(),
}).strict();

// Only completed, user-visible messages belong in history. No request
// payloads, credentials, attachments, document snapshots or executable edits.
const message = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  changes: z.string().optional(),
  proposalCount: z.number().int().nonnegative().optional(),
});
const conversation = z.object({
  id: z.uuid(),
  updated: z.number().int().min(0).max(8.64e15),
  messages: z.array(message).min(1),
});
const treeConversation = conversation.extend({ messages: z.array(chatLine).min(1) });
export type Conversation = z.infer<typeof conversation>;
// A thread ID survives edits and sync. Only an identical revision can
// regain local controls such as an unaccepted proposal or an undo button.
export function sameConversation(previous?: Conversation, current?: Conversation) {
  return !!previous && !!current && previous.id === current.id && previous.updated === current.updated &&
    previous.messages.length === current.messages.length && previous.messages.every((message,i) => {
      const row = current.messages[i];
      return row.role === message.role && row.content === message.content && row.changes === message.changes &&
        row.proposalCount === message.proposalCount;
    });
}

type Change = Extract<SyncEvent, { type: 'assistant_chat' }>['payload'];
type Part = Extract<SyncEvent, { type: 'assistant_part' }>['payload'];
type Destination = Change['scope'];
export type ChatScope = { profileId: string; area: Destination['area']; target?: string; snapshotId?: string };

export function chatPrefix({ profileId, area, target }: ChatScope) {
  const id = area === 'growth' ? identifier.parse(target) : target ? z.uuid().parse(target) : 'empty';
  return `profile:${profileIdSchema.parse(profileId)}:assistant:${area}:${id}:`;
}

// Tree work IDs are local. Only the snapshot ID is stable across devices.
function localPrefixes(scope: ChatScope) {
  const prefixes = [chatPrefix(scope)];
  if (scope.area === 'tree' && scope.snapshotId !== scope.target && z.uuid().safeParse(scope.snapshotId).success)
    prefixes.push(chatPrefix({ ...scope, target: scope.snapshotId }));
  return prefixes;
}

function destination({ area, target, snapshotId }: ChatScope): Destination | undefined {
  if (area === 'tree') return snapshotId ? { area, target: snapshotId } : undefined;
  if (area === 'growth') return { area, target: identifier.parse(target) };
  return { area, target: target ?? 'empty' };
}

const schema = (area: ChatScope['area']) => area === 'tree' ? treeConversation : conversation;
export function parseLocal(area: ChatScope['area'], value: string) {
  try {
    const raw = JSON.parse(value);
    return { chat: schema(area).parse(raw), queued: raw.queued as unknown, snapshotId: (raw.snapshotId ?? raw.queued) as unknown };
  } catch { return; }
}

type ChatEvent = Extract<StoredEvent, { type: 'assistant_chat' | 'assistant_part' }>;
type ChatChange = Extract<ChatEvent, { type: 'assistant_chat' }>;
export type ChatIndex = Map<string, ChatEvent[]>;

const removalPrefix = (profileId: string) => `profile:${profileIdSchema.parse(profileId)}:chatRemoved:`;
const removalTarget = ({ area, target }: ChatScope | Destination) => `${area}:${target ?? 'empty'}`;
const removalRow = (profileId: string, name: string, id: string) => ({
  key: removalPrefix(profileId) + name + ':' + id, value: '1',
});

// Deletions are final for one thread on one work. Only a reused artwork
// needs to check the age of a message fragment.
export async function chatRemovals(profileId: string, growthTarget?: string | true) {
  const prefix = removalPrefix(profileId);
  const [markers, changes]: [string[], ChatChange[]] = await Promise.all([
    settings.where('key').startsWith(prefix).primaryKeys(),
    syncEvents.where('[profileId+type]').equals([profileId, 'assistant_chat']).toArray(),
  ]);
  const removed = new Map<string, Set<string>>();
  function add(key: string, id: string) {
    if (!removed.has(key)) removed.set(key, new Set());
    removed.get(key)!.add(id);
  }
  for (const key of markers) add(key.slice(prefix.length, key.lastIndexOf(':')), key.slice(key.lastIndexOf(':') + 1));
  for (const { payload } of changes) if ('remove' in payload) add(removalTarget(payload.scope), payload.id);
  const works = growthTarget ? await growthChatBoundaries(db, profileId, changes, growthTarget === true ? undefined : growthTarget) : undefined;
  const growth = works?.boundaries;
  if (works) for (const payload of works.removed.values()) add(removalTarget(payload.scope), payload.id);
  function has(scope: ChatScope, id: string, source?: unknown) {
    if (removed.get(removalTarget(scope))?.has(id)) return true;
    return scope.area === 'tree' && [scope.snapshotId, source].some(target =>
      typeof target === 'string' && removed.get('tree:' + target)?.has(id));
  }
  function clearedLocal(scope: ChatScope, id: string, source?: unknown) {
    const boundary = scope.area === 'growth' && scope.target && growth?.get(scope.target);
    return has(scope, id, source) || !!boundary && (!boundary.restored || source !== boundary.deletion && !boundary.indexed.has(id));
  }
  async function check(scope: ChatScope, id: string) {
    if (has(scope, id)) return true;
    if (scope.area === 'growth' && scope.target) {
      const boundary = growth?.get(scope.target);
      if (!boundary) return false;
      if (!boundary.restored) return true;
    } else if (scope.area !== 'tree' || !removed.size) return false;
    // A renamed board or reused work may still have a local copy of the old chat.
    const row = await settings.get(chatPrefix(scope) + id);
    return !!row && clearedLocal(scope, id, parseLocal(scope.area, row.value)?.snapshotId);
  }
  async function remember(scope: ChatScope, id: string) {
    const key = removalTarget(scope);
    if (removed.get(key)?.has(id)) return;
    await settings.put(removalRow(profileId, key, id));
    add(key, id);
  }
  return { changes, removed, has, check, remember, growth, clearedLocal };
}

export async function isChatRemoved(scope: ChatScope, id: string): Promise<boolean> {
  return db.transaction('r', settings, syncEvents, async () => (await chatRemovals(scope.profileId, scope.area === 'growth' ? scope.target : undefined)).check(scope, id));
}

async function referencedParts(profileId: string, changes: ChatChange[]): Promise<ChatEvent[]> {
  const ids = new Set(changes.flatMap(({ payload }) => 'parts' in payload ? payload.parts : []));
  if (!ids.size) return [];
  return (await syncEvents.bulkGet([...ids].map(id => [profileId, id]))).filter(row => row?.type === 'assistant_part');
}

export async function indexChatEvents(profileId: string, changes: ChatChange[], pending: Iterable<{ scope: ChatScope; chat: Conversation }>) {
  const groups: ChatIndex = new Map();
  const keys = new Set<string>();
  for (const { scope, chat } of pending) {
    const target = destination(scope);
    if (target) keys.add(chatKey({ scope: target, id: chat.id }));
  }
  const relevant = changes.filter(row => keys.has(chatKey(row.payload)));
  const parts = await referencedParts(profileId, relevant);
  for (const row of [...relevant, ...parts].sort(compareSyncEvents)) {
    const key = chatKey(row.payload);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

// A deletion wins over every revision. Skip incomplete transfers.
function projectChats(rows: ChatEvent[], target: Destination) {
  const parts = new Map<string, Part>(), chats = new Map<string, Conversation>(), removed = new Set<string>();
  for (const { type, payload, id } of rows) {
    if (payload.scope.area !== target.area || payload.scope.target !== target.target) continue;
    if (type === 'assistant_part') parts.set(id, payload);
    else if ('remove' in payload) removed.add(payload.id);
  }
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row.type !== 'assistant_chat') continue;
    const change = row.payload;
    if ('remove' in change || removed.has(change.id) || chats.has(change.id)
      || change.scope.area !== target.area || change.scope.target !== target.target) continue;
    const messages: Conversation['messages'] = [];
    let content = '', changes: string | undefined, role:Part['role'] | undefined, complete = true;
    for (const id of change.parts) {
      const part = parts.get(id);
      if (!part || part.id !== change.id || role && role !== part.role) { complete = false; break; }
      role = part.role;
      content += part.content;
      if (part.changes !== undefined) changes = (changes ?? '') + part.changes;
      if (part.more) { complete = false; continue; }
      messages.push({ role, content, ...(changes !== undefined && { changes }),
        ...(part.proposalCount !== undefined && { proposalCount: part.proposalCount }) });
      content = ''; changes = undefined; role = undefined; complete = true;
    }
    if (!complete) continue;
    const parsed = schema(target.area).safeParse({ id: change.id, updated: change.updated, messages });
    if (parsed.success) chats.set(change.id, parsed.data);
  }
  return chats;
}

export async function syncedChats(profileId: string, target: Destination, rows: ChatChange[], only?: string) {
  const changes = rows.filter(({ payload }) => payload.scope.area === target.area &&
    payload.scope.target === target.target && (!only || payload.id === only)).sort(compareSyncEvents);
  const revisions = new Map<string, ChatChange[]>(), chats = new Map<string, Conversation>();
  for (const row of changes) {
    const id = row.payload.id;
    if (!revisions.has(id)) revisions.set(id, []);
    revisions.get(id)!.push(row);
  }
  for (const { payload } of changes) if ('remove' in payload) revisions.delete(payload.id);
  // Read older fragments only if the latest revision is incomplete.
  while (revisions.size) {
    const latest: ChatChange[] = [];
    for (const [id, versions] of revisions) {
      latest.push(versions.pop()!);
      if (!versions.length) revisions.delete(id);
    }
    const parts = await referencedParts(profileId, latest);
    for (const [id, chat] of projectChats([...latest, ...parts], target)) {
      chats.set(id, chat);
      revisions.delete(id);
    }
  }
  return chats;
}

// A board can stay open after another device advances the thread. Compare
// complete revisions because equal timestamps do not imply equal replies.
async function publishedTreeChat(scope: ChatScope, chat: Conversation, rows: ChatEvent[], indexed = false) {
  const target = destination(scope);
  if (target?.area !== 'tree') return false;
  const changes = rows.filter((row): row is ChatChange => row.type === 'assistant_chat'
    && row.payload.scope.area === target.area && row.payload.scope.target === target.target
    && row.payload.id === chat.id && 'parts' in row.payload && row.payload.updated === chat.updated);
  if (!changes.length) return false;
  const parts = indexed ? rows.filter(row => row.type === 'assistant_part') : await referencedParts(scope.profileId, changes);
  return changes.some(change => sameConversation(chat, projectChats([change, ...parts], target).get(chat.id)));
}

type Removals = Awaited<ReturnType<typeof chatRemovals>>;
async function storedChats(scope: ChatScope, only?: string, current?: Conversation, removals?: Removals) {
  const prefixes = localPrefixes(scope), target = destination(scope);
  const [rows, index] = await Promise.all([
    only ? settings.bulkGet(prefixes.map(prefix => prefix + only)) : settings.where('key').startsWithAnyOf(prefixes).toArray(),
    removals ?? chatRemovals(scope.profileId, scope.area === 'growth' ? scope.target : undefined),
  ]);
  const removed = new Set(index.removed.get(removalTarget(scope)));
  if (target) for (const id of index.removed.get(removalTarget(target)) ?? []) removed.add(id);
  const chats = target ? await syncedChats(scope.profileId, target,
    index.changes.filter(({ payload }) => !removed.has(payload.id)), only) : new Map<string, Conversation>();
  for (const row of rows) {
    if (!row) continue;
    const item = parseLocal(scope.area, row.value);
    if (!item || !prefixes.some(prefix => row.key === prefix + item.chat.id) || removed.has(item.chat.id)) continue;
    if (index.clearedLocal(scope, item.chat.id, item.snapshotId)) {
      removed.add(item.chat.id);
      chats.delete(item.chat.id);
      continue;
    }
    if (!chats.has(item.chat.id) || item.queued !== target?.target) chats.set(item.chat.id, item.chat);
  }
  const latest = current && chats.get(current.id);
  if (current && latest && (scope.area !== 'tree' || sameConversation(current, latest)
    || await publishedTreeChat(scope, current, index.changes))) current = latest;
  return { items: [...chats.values()].sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id)), removed, current };
}

export function chatHistory(scope: ChatScope, current?: Conversation, only?: string) {
  return db.transaction('r', settings, syncEvents, async () => storedChats(scope, only, current));
}

export async function readChats(scope: ChatScope) {
  return (await chatHistory(scope)).items;
}

async function checkChatRevision(scope: ChatScope, previous: Conversation, removals?: Removals) {
  const { items, removed } = await storedChats(scope, previous.id, undefined, removals);
  if (removed.has(previous.id)) return false;
  // The first save may have failed. Only a stored revision can conflict.
  if (items.length && !sameConversation(items[0], previous)) throw new Error('CHAT_CHANGED');
  return true;
}

export async function assertCurrentChat(scope: ChatScope, previous: Conversation): Promise<void> {
  await db.transaction('r', settings, syncEvents, async () => {
    if (!await checkChatRevision(scope, previous)) throw new Error('CHAT_REMOVED');
  });
}

export const chatQueueKey = (profileId: string) => `profile:${profileId}:chatQueue`;
async function syncEnabled(profileId: string) {
  return !!storedSyncConsent((await settings.get(`profile:${profileId}:syncConsent`))?.value);
}

// Saving remains local and atomic even when a repository is full. The next
// foreground sync takes a consistent snapshot after applying remote changes.
export async function markChatChanged(profileId: string) {
  const clock = await syncClocks.get(profileId);
  if (clock?.deleted) throw new Error('PROFILE_DELETED');
  await settings.delete(chatQueueKey(profileId));
  if (await syncEnabled(profileId)) {
    await syncClocks.put({ profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId,
      ...clock, localRevision: (clock?.localRevision ?? 0) + 1 });
  }
}

export async function storeChat(scope: ChatScope, chat: Conversation, previous?: Conversation) {
  const key = chatPrefix(scope) + chat.id;
  const index = await chatRemovals(scope.profileId, scope.area === 'growth' ? scope.target : undefined);
  // Keep the deletion boundary on offline drafts until they have a sync index.
  const snapshotId = scope.area === 'growth' && scope.target ? index.growth?.get(scope.target)?.deletion : scope.snapshotId;
  const value = JSON.stringify({ ...schema(scope.area).parse(chat), ...(snapshotId && { snapshotId }) });
  if (previous?.id === chat.id) {
    if (!await checkChatRevision(scope, previous, index)) return false;
  } else {
    if (await index.check(scope, chat.id)) return false;
    if (scope.area === 'tree' && await publishedTreeChat(scope, chat, index.changes)) return true;
  }
  await markChatChanged(scope.profileId);
  await settings.put({ key, value });
  return true;
}

export function saveChat(scope: ChatScope, chat: Conversation, previous?: Conversation) {
  return db.transaction('rw', settings, syncClocks, syncEvents, db.table('writingDocuments'), async () => {
    if (scope.area === 'writing' && scope.target && !await db.table('writingDocuments').get([scope.profileId, scope.target])) {
      throw new Error('WRITING_MISSING');
    }
    if (!await storeChat(scope, chat, previous)) throw new Error('CHAT_REMOVED');
  });
}

export function removeChat(scope: ChatScope, id: string, previous?: Conversation) {
  return clearChats(scope, z.uuid().parse(id), previous);
}

export function removeTargetChats(scope: ChatScope) {
  return clearChats(scope);
}

function clearChats(scope: ChatScope, only?: string, previous?: Conversation) {
  const { profileId } = scope;
  const prefix = chatPrefix(scope);
  const batches = db.table<StoredBatch, [string, string, string]>('syncBatches');
  return db.transaction('rw', settings, syncEvents, syncClocks, batches, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    await requireActiveProfile(profileId);
    if (previous) {
      if (previous.id !== only) throw new Error('CHAT_CHANGED');
      await assertCurrentChat(scope, previous);
    }
    const keys = only ? localPrefixes(scope).map(key => key + only)
      : await settings.where('key').startsWith(prefix).primaryKeys();
    await settings.bulkDelete(keys);
    const target = destination(scope);
    // Keep a text-free guard even for an unarchived guest conversation.
    // It is local to this profile and does not opt the thread into sync.
    const local = only ? [only] : keys.map(key => key.slice(prefix.length)).filter(id => conversation.shape.id.safeParse(id).success);
    const targets = new Set([removalTarget(scope)]);
    if (target) targets.add(removalTarget(target));
    if (local.length) await settings.bulkPut([...targets].flatMap(name => local.map(id => removalRow(profileId, name, id))));
    if (!target) return;
    const ids = new Set<string>(), removed = new Set<string>();
    if (local.length && await syncEnabled(profileId)) for (const id of local) ids.add(id);
    // A partial transfer can contain just fragments or just the message index.
    const pending: string[][] = [], sealed = new Set<string>();
    const rows = syncEvents.where('[profileId+type]').anyOf([[profileId, 'assistant_chat'], [profileId, 'assistant_part']]);
    await rows.each(({ id, deviceId, batchId, payload }: ChatEvent) => {
      if (payload.scope.area !== target.area || payload.scope.target !== target.target || only && payload.id !== only) return;
      if ('remove' in payload) removed.add(payload.id);
      else {
        ids.add(payload.id);
        if (!batchId) pending.push([profileId, id]);
        else sealed.add(deviceId + '/' + batchId);
      }
    });
    if (pending.length) await syncEvents.bulkDelete(pending);
    for (const id of ids) if (!removed.has(id))
      await appendSyncEvent(profileId, { type: 'assistant_chat', payload: { scope: target, id, remove: true } });
    // Clear local pending copies even while sync is paused. Leave an in-flight
    // request to its send/receipt checks. Settings stay locked until this commits.
    if (!sealed.size) return;
    const waiting = (await batches.where('[profileId+state]').equals([profileId, 'pending']).primaryKeys())
      .filter(([, deviceId, batchId]) => sealed.has(deviceId + '/' + batchId));
    if (!waiting.length) return;
    const lease = await settings.get(`profile:${profileId}:syncLease`);
    if (lease && activeSyncLease(lease.value)) return;
    if (typeof navigator !== 'undefined' && navigator.locks && !await Dexie.waitFor(
      navigator.locks.request(`lingfern-sync:${profileId}`, { ifAvailable: true }, lock => !!lock).catch(() => false))) return;
    for (const row of await batches.bulkGet(waiting)) if (row) await chatBatchReady(row);
  });
}

// Reuse unchanged, immutable parts on follow-ups. Even the worst-case JSON
// escaping of a 32k fragment fits in a single 250 KiB batch.
export async function queueChat(scope: ChatScope, chat: Conversation, events: ChatIndex) {
  const target = destination(scope);
  if (!target) return;
  const key = chatPrefix(scope) + chat.id;
  const identity = { scope: target, id: chat.id };
  const relevant = events.get(chatKey(identity)) ?? [];
  if (relevant.some(row => 'remove' in row.payload)) return;
  if (scope.area === 'tree' && await publishedTreeChat(scope, chat, relevant, true)) {
    await settings.put({ key, value: JSON.stringify({ ...chat, queued: target.target }) });
    return;
  }
  const prior = relevant.findLast(row => row.type === 'assistant_chat')?.payload;
  const parts = new Map<string, string[]>();
  for (const row of relevant) if (row.type === 'assistant_part') {
    const key = canonicalJson(row.payload);
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key)!.push(row.id);
  }
  const ids: string[] = [];
  for (const message of chat.messages) {
    // Keep one fragment budget for both the reply and its change log.
    const count = chatFragments(message);
    for (let i = 0; i < count; i++) {
      const offset = i * chatFragmentLength;
      const end = offset + chatFragmentLength;
      const changeOffset = offset - message.content.length;
      const payload: Part = { ...identity, role: message.role, content: message.content.slice(offset,end),
        ...(i + 1 < count && { more: true }),
        ...(scope.area === 'tree' && message.changes !== undefined && end >= message.content.length &&
          { changes:message.changes.slice(Math.max(0,changeOffset),end - message.content.length) }),
        ...(scope.area === 'writing' && message.proposalCount !== undefined && { proposalCount: message.proposalCount }) };
      const existing = parts.get(canonicalJson(payload))?.shift();
      ids.push(existing ?? (await appendSyncEvent(scope.profileId, { type: 'assistant_part', payload })).id);
    }
  }
  const payload = { ...identity, updated: chat.updated, parts: ids };
  if (!prior || canonicalJson(prior) !== canonicalJson(payload)) {
    const eventIdentity = target.area === 'growth' ? { id: growthChatEventId(scope.snapshotId) } : undefined;
    await appendSyncEvent(scope.profileId, { type: 'assistant_chat', payload }, db, eventIdentity);
  }
  await settings.put({ key, value: JSON.stringify({ ...chat, queued: target.target }) });
}
