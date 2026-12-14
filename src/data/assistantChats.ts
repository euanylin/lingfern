import { z } from 'zod';
import { db, settings, syncClocks } from './db';
import { profileIdSchema } from '../shared/repository';
import { chatLine } from './treeDraft';

// Only completed, user-visible messages belong in local history. No request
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
const treeConversation = conversation.extend({ messages: z.array(chatLine).min(1).max(20) });
export type Conversation = z.infer<typeof conversation>;
export type ChatScope = { profileId: string; area: 'writing' | 'tree'; target?: string };

export function chatPrefix({ profileId, area, target }: ChatScope) {
  return `profile:${profileIdSchema.parse(profileId)}:assistant:${area}:${target ? z.uuid().parse(target) : 'empty'}:`;
}

export async function readChats(scope: ChatScope) {
  const prefix = chatPrefix(scope);
  const rows = await settings.where('key').startsWith(prefix).toArray();
  const chats: Conversation[] = [];
  for (const row of rows) {
    let raw: unknown;
    try { raw = JSON.parse(row.value); } catch { continue; }
    const item = (scope.area === 'tree' ? treeConversation : conversation).safeParse(raw);
    if (item.success && row.key === prefix + item.data.id) chats.push(item.data);
  }
  return chats.sort((a, b) => b.updated - a.updated);
}

export function saveChat(scope: ChatScope, chat: Conversation) {
  const key = chatPrefix(scope) + chat.id;
  const value = JSON.stringify((scope.area === 'tree' ? treeConversation : conversation).parse(chat));
  return db.transaction('rw', settings, syncClocks, db.table('writingDocuments'), async () => {
    if ((await syncClocks.get(scope.profileId))?.deleted) throw new Error('PROFILE_DELETED');
    if (scope.area === 'writing' && scope.target && !await db.table('writingDocuments').get([scope.profileId, scope.target])) {
      throw new Error('WRITING_MISSING');
    }
    await settings.put({ key, value });
  });
}

export function removeChat(scope: ChatScope, id: string) {
  return settings.delete(chatPrefix(scope) + z.uuid().parse(id));
}
