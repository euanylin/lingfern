import { z } from 'zod';
import { db, settings, syncClocks, syncEvents } from './db';
import { profileIdSchema } from '../shared/repository';
import { identifier } from '../growth/appearance';
import { canonicalJson, chatFragmentLength, chatFragments, compareSyncEvents, type SyncEvent } from '../shared/sync';
import { appendSyncEvent, type StoredEvent } from './sync';
import { storedSyncConsent } from './syncClient';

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

// Work IDs are local. A named tree's immutable lookup ID travels with its
// snapshot, so two unrelated trees with the same name never share a chat.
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
    return { chat: schema(area).parse(raw), queued: raw.queued as unknown };
  } catch { return; }
}

type ChatEvent = Extract<StoredEvent, { type: 'assistant_chat' | 'assistant_part' }>;
const chatKey = ({ scope, id }: Pick<Change, 'scope' | 'id'>) => JSON.stringify([scope.area, scope.target, id]);
export async function chatEvents(profileId: string) {
  const rows: ChatEvent[] = await syncEvents.where('[profileId+type]')
    .anyOf([[profileId, 'assistant_chat'], [profileId, 'assistant_part']]).toArray();
  return rows.sort(compareSyncEvents);
}

// A clear is terminal for its UUID. A partial transfer falls back to the last
// complete revision, regardless of file order or the clocks on the devices.
export function projectChats(rows: ChatEvent[], target: Destination) {
  const parts = new Map<string, Part>(), chats = new Map<string, Conversation>(), removed = new Set<string>();
  for (const { type, payload } of rows) {
    if (payload.scope.area !== target.area || payload.scope.target !== target.target) continue;
    if (type === 'assistant_chat' && 'remove' in payload) removed.add(payload.id);
  }
  for (const row of rows) if (row.type === 'assistant_part') parts.set(row.id, row.payload);
  for (const row of rows.toReversed()) {
    if (row.type !== 'assistant_chat') continue;
    const change = row.payload;
    if ('remove' in change || removed.has(change.id) || chats.has(change.id)
      || change.scope.area !== target.area || change.scope.target !== target.target) continue;
    const messages: Conversation['messages'] = [];
    let content = '', changes: string | undefined, role:Part['role'] | undefined, complete = true;
    for (const id of change.parts) {
      const part = parts.get(id);
      if (!part || chatKey(part) !== chatKey(change) || role && role !== part.role) { complete = false; break; }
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
  return { chats, removed };
}

export async function chatHistory(scope: ChatScope) {
  const prefixes = localPrefixes(scope), target = destination(scope);
  const [rows, events] = await Promise.all([settings.where('key').startsWithAnyOf(prefixes).toArray(),
    target ? chatEvents(scope.profileId) : []]);
  const { chats, removed } = target ? projectChats(events, target) : { chats: new Map<string, Conversation>(), removed: new Set<string>() };
  for (const row of rows) {
    const item = parseLocal(scope.area, row.value);
    if (!item || !prefixes.some(prefix => row.key === prefix + item.chat.id) || removed.has(item.chat.id)) continue;
    if (!chats.has(item.chat.id) || item.queued !== target?.target) chats.set(item.chat.id, item.chat);
  }
  return { items: [...chats.values()].sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id)), removed };
}

export async function readChats(scope: ChatScope) {
  return (await chatHistory(scope)).items;
}

export const chatQueueKey = (profileId: string) => `profile:${profileId}:chatQueue`;
export async function chatSyncEnabled(profileId: string) {
  return !!storedSyncConsent((await settings.get(`profile:${profileId}:syncConsent`))?.value)?.chats;
}

// Saving remains local and atomic even when a repository is full. The next
// foreground sync takes a consistent snapshot after applying remote changes.
export async function markChatChanged(profileId: string) {
  const clock = await syncClocks.get(profileId);
  if (clock?.deleted) throw new Error('PROFILE_DELETED');
  await settings.delete(chatQueueKey(profileId));
  if (await chatSyncEnabled(profileId)) {
    await syncClocks.put({ profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId,
      ...clock, localRevision: (clock?.localRevision ?? 0) + 1 });
  }
}

export async function storeChat(scope: ChatScope, chat: Conversation) {
  const key = chatPrefix(scope) + chat.id;
  const value = JSON.stringify(schema(scope.area).parse(chat));
  await markChatChanged(scope.profileId);
  await settings.put({ key, value });
}

export function saveChat(scope: ChatScope, chat: Conversation) {
  return db.transaction('rw', settings, syncClocks, db.table('writingDocuments'), async () => {
    if (scope.area === 'writing' && scope.target && !await db.table('writingDocuments').get([scope.profileId, scope.target])) {
      throw new Error('WRITING_MISSING');
    }
    await storeChat(scope, chat);
  });
}

export function removeChat(scope: ChatScope, id: string) {
  const keys = localPrefixes(scope).map(prefix => prefix + z.uuid().parse(id));
  return db.transaction('rw', settings, syncEvents, syncClocks, async () => {
    await settings.bulkDelete(keys);
    const target = destination(scope);
    if (!target) return;
    const payload = { scope: target, id, remove: true as const };
    const prior = (await chatEvents(scope.profileId)).filter(row => chatKey(row.payload) === chatKey(payload));
    if (prior.some(row => 'remove' in row.payload)) return;
    // Never publish still-unsealed text after its owner clears a conversation.
    const pending = prior.filter(row => !row.batchId);
    if (pending.length) await syncEvents.bulkDelete(pending.map(row => [scope.profileId, row.id]));
    if (prior.length || await chatSyncEnabled(scope.profileId))
      await appendSyncEvent(scope.profileId, { type: 'assistant_chat', payload });
  });
}

export async function removeTargetChats(scope: ChatScope) {
  for (const chat of await readChats(scope)) await removeChat(scope, chat.id);
  await settings.where('key').startsWith(chatPrefix(scope)).delete();
}

// Reuse unchanged, immutable parts on follow-ups. Even the worst-case JSON
// escaping of a 32k fragment fits in a single 250 KiB batch.
export async function queueChat(scope: ChatScope, chat: Conversation, events: ChatEvent[]) {
  const target = destination(scope);
  if (!target) return;
  const key = chatPrefix(scope) + chat.id;
  const identity = { scope: target, id: chat.id };
  const relevant = events.filter(row => chatKey(row.payload) === chatKey(identity));
  if (relevant.some(row => 'remove' in row.payload)) return;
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
  if (!prior || canonicalJson(prior) !== canonicalJson(payload))
    await appendSyncEvent(scope.profileId, { type: 'assistant_chat', payload });
  await settings.put({ key, value: JSON.stringify({ ...chat, queued: target.target }) });
}
