import { z } from 'zod';
import { db, settings } from './db';
import { requireTreeProfile } from './treePreferences';
import { chatHistory, chatLine, chatPrefix, chatRemovals, markChatChanged, parseLocal, removeChat, sameConversation, storeChat, syncedChats, type ChatScope, type Conversation } from './assistantChats';
import { readCurrentTreeSnapshots } from './lookupHistory';
import { canonicalJson } from '../shared/sync';
import { profileIdSchema } from '../shared/repository';
import { isClearedTree, maxTreeSourceLength, treeDiagramSchema, treeForms } from '../shared/tree-diagram';
import { treeStyleSchema, type TreeStyle } from '../shared/tree-theory';

const sourceStateSchema = z.enum(['input', 'phrase', 'edited-phrase']);
export type TreeSourceState = z.infer<typeof sourceStateSchema>;
const stepSchema = z.object({
  diagram: treeDiagramSchema,
  source: z.string().max(maxTreeSourceLength),
  sourceState: sourceStateSchema.optional(),
  form: z.enum(treeForms),
  generated: z.boolean(),
  selected: z.string().max(10).optional(),
}).strict();
const historyStep = stepSchema.required({ selected: true, sourceState: true }).extend({group:z.uuid().optional()});
export type TreeStep = z.infer<typeof historyStep>;
export type TreeChatLine = z.infer<typeof chatLine>;
const treeDraftSchema = stepSchema.extend({
  workId: z.uuid().optional(),
  snapshotId: z.string().regex(/^[\w-]{1,64}$/).optional(),
  updated: z.number().int().nonnegative().optional(),
  past: z.array(historyStep).max(10).optional(),
  future: z.array(historyStep).max(10).optional(),
  group: z.uuid().optional(),
  title: z.string().max(80).optional(),
  detailed: z.boolean().optional(),
  flipped: z.boolean().optional(),
  chatId: z.uuid().optional(),
  chatUpdated: z.number().int().min(0).max(8.64e15).optional(),
  chat: z.array(chatLine).optional(),
}).strict();
export type TreeDraft = z.infer<typeof treeDraftSchema>;
export type TreeWork = TreeDraft & { workId: string };

export function savedSnapshot(work: TreeDraft, snapshots?: Awaited<ReturnType<typeof readCurrentTreeSnapshots>>) {
  if (!work.title || !snapshots) return;
  if (work.snapshotId) return snapshots.ids.has(work.snapshotId) ? work.snapshotId : undefined;
  const row = snapshots.titles.get(work.title);
  if (row && canonicalJson(row.diagram) === canonicalJson(work.diagram)) return row.id;
}

const chatState = treeDraftSchema.pick({ workId: true, snapshotId: true, chatId: true, chatUpdated: true, chat: true, updated: true }).strip();
type ChatState = z.infer<typeof chatState>;
const chatScope = (profileId: string, work: ChatState) =>
  ({ profileId, area: 'tree' as const, target: work.workId, snapshotId: work.snapshotId });
const freshChat = () => ({ chatId: crypto.randomUUID(), chat: undefined, chatUpdated: undefined });
export function treeChat(work?: ChatState) {
  const id = work?.chatId ?? work?.workId;
  if (id && work?.chat?.length) return { id, messages: work.chat, updated: work.chatUpdated ?? work.updated ?? 0 };
}

// Refresh the active board so a reload cannot revive a chat cleared on another device.
export async function restoreTreeChats(profileId: string, works: TreeWork[]) {
  const [snapshots, index] = await Promise.all([
    works.some(work => work.title) ? readCurrentTreeSnapshots(profileId) : undefined,
    works.some(work => work.chat?.length) ? chatRemovals(profileId) : undefined,
  ]);
  for (const work of works) {
    const target = savedSnapshot(work, snapshots);
    if (target) work.snapshotId = target;
    if (!work.chat?.length || !index) continue;
    const id = work.chatId ?? work.workId;
    const scope = chatScope(profileId, work);
    if (await index.check(scope, id)) {
      Object.assign(work, freshChat());
      continue;
    }
    if (!target) continue;
    const row = await settings.get(chatPrefix(scope) + id);
    const saved = row && parseLocal('tree', row.value);
    if (saved?.queued === target && sameConversation(saved.chat, treeChat(work))) {
      const synced = (await syncedChats(profileId, { area: 'tree', target }, index.changes, id)).get(id);
      if (!synced) continue;
      work.chat = synced.messages;
      work.chatUpdated = synced.updated;
    }
  }
}
// A history cache must never crowd the current board out of its storage limit.
export function recentTreeSteps(steps: TreeStep[]) {
  const result: TreeStep[] = [];
  let budget = 400_000;
  for (const step of steps.slice(-10).reverse()) {
    if ((budget -= JSON.stringify(step).length) < 0) break;
    result.unshift(step);
  }
  return result.length ? result : undefined;
}

// Save the board and chat atomically. Exclude replies from the board and undo size limit.
function fitsBoard(value:string, draft:TreeDraft) {
  return value.length <= 4_000_000 ||
    !!draft.chat?.length && JSON.stringify({...draft,chat:undefined}).length <= 4_000_000;
}

function encode(draft: TreeDraft) {
  const parsed = treeDraftSchema.parse(draft);
  const value = JSON.stringify(parsed);
  if (fitsBoard(value,parsed)) return value;
  const current = { ...parsed, past: undefined, future: undefined };
  const essential = JSON.stringify(current);
  if (!fitsBoard(essential,current)) throw new Error('TREE_DRAFT_TOO_BIG');
  return essential;
}

const key = (profileId: string) => `profile:${profileIdSchema.parse(profileId)}:treeDraft`;

// Selection and chat-only saves are independent of an in-flight analysis.
export function treeIdentity(id:string|undefined,diagram:TreeDraft['diagram']) {
  return canonicalJson([id ?? null,JSON.parse(JSON.stringify(diagram))]);
}
export async function treeDraftState(profileId:string) {
  const row = await settings.get(key(profileId));
  if (!row) return;
  try {
    const draft = JSON.parse(row.value);
    return {id:draft.workId as string | undefined,identity:treeIdentity(draft.workId,draft.diagram)};
  } catch { return; }
}

// Older undo stacks and chat entries can be incompatible even when the
// actual board is intact. Never relax validation of the tree itself.
const recoverableDraft = treeDraftSchema.strip().extend({
  past: treeDraftSchema.shape.past.catch(undefined),
  future: treeDraftSchema.shape.future.catch(undefined),
  chat: treeDraftSchema.shape.chat.catch(undefined),
});
export type DraftRecovery = { id: string; value: string };
// Per editor, never persisted. An absent row and a cleared board both open
// the example but must not authorize the same subsequent write.
export type TreeDraftCursor = { value?: string };

// A blank canvas can already be a saved work or have its own conversation.
// A fresh thread ID alone is not evidence of an archived conversation.
export async function clearedSyntaxDraft(profileId: string, draft: TreeDraft) {
  if (!isClearedTree(draft.diagram, draft.source, draft.form) || draft.title || draft.snapshotId || draft.group || draft.chat?.length) return false;
  return !draft.chatId || !draft.workId || !(await chatHistory(chatScope(profileId,draft))).items.length;
}

export async function readTreeDraft(profileId: string, onRecovery?: (original: DraftRecovery) => void, cursor?: TreeDraftCursor): Promise<TreeDraft | undefined> {
  const row = await settings.get(key(profileId));
  if (cursor) cursor.value = row?.value;
  if (!row) return;
  let raw: unknown;
  let draft: TreeDraft;
  try {
    const data = JSON.parse(row.value);
    if (!data || !fitsBoard(row.value,data)) throw new Error('TREE_DRAFT_TOO_BIG');
    raw = data;
    draft = treeDraftSchema.parse(raw);
  } catch (error) {
    if (!onRecovery) throw error;
    onRecovery({ id: crypto.randomUUID(), value: row.value });
    const recovered = recoverableDraft.safeParse(raw);
    if (!recovered.success) return;
    draft = recovered.data;
  }
  // Restore the worked example after a clear.
  if (await clearedSyntaxDraft(profileId,draft)) return;
  return draft;
}

// The active draft key stays readable by legacy recovery paths. Inactive
// boards are checkpointed on switch, never on every keystroke.
export async function readTreeWorks(profileId: string) {
  const prefix = key(profileId) + ':work:';
  const rows = await settings.where('key').startsWith(prefix).toArray();
  const schema = treeDraftSchema.required({ workId: true });
  const works: TreeWork[] = [];
  for (const row of rows) {
    // Isolate bad checkpoints without deleting them or swallowing database failures.
    if (typeof row.value !== 'string') continue;
    let raw: unknown;
    try { raw = JSON.parse(row.value); } catch { continue; }
    const parsed = schema.safeParse(raw);
    if (parsed.success && fitsBoard(row.value,parsed.data) && row.key === prefix + parsed.data.workId) works.push(parsed.data);
  }
  return works.sort((a,b) => (b.updated ?? 0) - (a.updated ?? 0));
}

const arrowKey = (profileId: string) => 'profile:' + profileId + ':treeArrows';
export async function readTreeArrows(profileId: string) {
  const value = (await settings.get(arrowKey(profileId)))?.value;
  return value === 'true' ? true : value === 'false' ? false : undefined;
}

const styleKey = (profileId:string) => 'profile:' + profileId + ':treeStyle';
export async function readTreeStyle(profileId:string) {
  const value = (await settings.get(styleKey(profileId)))?.value;
  if (!value) return;
  // A damaged preference must not prevent the draft itself from opening.
  try { return treeStyleSchema.safeParse(JSON.parse(value)).data; } catch { return; }
}

function previousDraft(value?: string): ChatState | undefined {
  if (!value) return;
  try { return chatState.safeParse(JSON.parse(value)).data; }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; }
}

// Archive or clear before switching threads. The next autosave is too late to
// protect a local history entry replaced by another tab.
export function finishTreeChat(scope: ChatScope, chat: Conversation, cursor: TreeDraftCursor, action: 'archive' | 'clear', opened?: Conversation) {
  const { profileId } = scope;
  return db.transaction('rw', ['settings', 'profiles', 'syncClocks', 'syncEvents', 'syncBatches'], async () => {
    const stored = await checkedDraft(profileId, cursor);
    if (action === 'archive') {
      if (!await storeChat(scope, chat)) throw new Error('CHAT_REMOVED');
      return;
    }
    const draft = previousDraft(stored);
    const board = draft?.workId === scope.target ? treeChat(draft) : undefined;
    const { items: [latest], current } = await chatHistory(scope, board?.id === chat.id ? board : chat, chat.id);
    if (!sameConversation(current, chat)) throw new Error('CHAT_CHANGED');
    // Unarchived edits may still sit on the selected or last queued revision.
    if (latest && !sameConversation(latest, chat) && !sameConversation(latest, opened)) {
      const row = await settings.get(chatPrefix(scope) + chat.id);
      if (!row || !sameConversation(latest, parseLocal('tree', row.value)?.chat)) throw new Error('CHAT_CHANGED');
    }
    await removeChat(scope, chat.id);
  });
}

function sameDraft(expected?: string, stored?: string) {
  if (expected === stored) return true;
  if (!expected || !stored) return false;
  // Moving focus on an otherwise unchanged board does not invalidate edits.
  try {
    const before = JSON.parse(expected), after = JSON.parse(stored);
    delete before.selected;
    delete after.selected;
    return JSON.stringify(before) === JSON.stringify(after);
  } catch { return false; }
}

async function checkedDraft(profileId: string, cursor?: TreeDraftCursor) {
  await requireTreeProfile(profileId);
  const stored = (await settings.get(key(profileId)))?.value;
  if (cursor && !sameDraft(cursor.value, stored)) throw new Error('TREE_DRAFT_CHANGED');
  return stored;
}

export async function saveTreeSelection(profileId: string, cursor: TreeDraftCursor, workId: string, selected: string) {
  const draftKey = key(profileId);
  const committed = await db.transaction('rw', ['settings', 'profiles'], async () => {
    await requireTreeProfile(profileId);
    const stored = (await settings.get(draftKey))?.value;
    if (!stored || !sameDraft(cursor.value, stored)) return;
    const draft: TreeDraft = JSON.parse(stored);
    if (draft.workId !== workId || draft.selected === selected || !draft.diagram.nodes.some(node => node.id === selected)) return;
    draft.selected = selected;
    const value = JSON.stringify(draft);
    if (!fitsBoard(value, draft)) return;
    await settings.put({ key: draftKey, value });
    return value;
  });
  if (committed) cursor.value = committed;
}

export async function saveTreeDraft(profileId: string, draft: TreeDraft, others: TreeWork[] = [], recovery?: DraftRecovery, arrows?: boolean, style?:TreeStyle, cursor?: TreeDraftCursor) {
  const draftKey = key(profileId);
  const checkpoint = (workId: string) => draftKey + ':work:' + workId;
  const value = encode(draft);
  const pending = others.filter(item => item.workId !== draft.workId)
    .map(work => ({ work, key: checkpoint(work.workId), value: encode(work) }));
  const committed = await db.transaction('rw', ['settings', 'profiles', 'syncClocks', 'syncEvents'], async () => {
    const stored = await checkedDraft(profileId, cursor);
    // Keep the original byte-for-byte on the first edit, in the same transaction.
    // Multiple keystrokes can queue saves before the first one has committed.
    if (recovery) {
      const recoveryKey = draftKey + ':recovery:' + recovery.id;
      if (!await settings.get(recoveryKey)) {
        if (stored !== recovery.value) throw new Error('TREE_DRAFT_CHANGED');
        await settings.add({ key: recoveryKey, value: recovery.value });
      }
    }
    // A stale tab may still edit or checkpoint the board after another tab
    // has cleared the thread and started a new one.
    const index = draft.chat?.length || pending.some(item => item.work.chat?.length) ? await chatRemovals(profileId) : undefined;
    const before = draft.snapshotId || index?.removed.size ? previousDraft(stored) : undefined;
    async function protectedDraft(work: TreeDraft) {
      const id = work.chatId ?? work.workId;
      if (!work.chat?.length || !id || !index?.removed.size) return work;
      const scope = chatScope(profileId, work);
      const prior = work.workId && (before?.workId === work.workId ? before : previousDraft((await settings.get(checkpoint(work.workId)))?.value));
      if (!index.has(scope, id, prior && prior.workId === work.workId && prior.snapshotId) && !await index.check(scope, id)) return work;
      // Later autosaves see only the new snapshot, so keep the local work binding.
      if (work.workId) await index.remember(scope, id);
      const saved = prior && prior.workId === work.workId && treeChat(prior);
      if (prior && saved && saved.id !== id && !await index.check(chatScope(profileId, prior), saved.id))
        return { ...work, chatId: saved.id, chat: saved.messages, chatUpdated: saved.updated };
      return { ...work, ...freshChat() };
    }
    const current = await protectedDraft(draft);
    if (current.snapshotId) {
      if (before?.snapshotId !== current.snapshotId || before?.chatId !== current.chatId || before?.chatUpdated !== current.chatUpdated ||
        (current.chat?.length || before.chat?.length) && !sameConversation(treeChat(current), treeChat(before)))
        await markChatChanged(profileId);
    }
    if (pending.length) await settings.bulkPut(await Promise.all(pending.map(async ({ work, key, value }) => {
      const saved = await protectedDraft(work);
      return { key, value: work === saved ? value : encode(saved) };
    })));
    // A work has exactly one current copy. Its old checkpoint cannot come
    // back after clearing or reopening the active work.
    if (draft.workId && others.length) await settings.delete(checkpoint(draft.workId));
    const saved = current === draft ? value : encode(current);
    await settings.put({ key: draftKey, value: saved });
    if (arrows !== undefined) await settings.put({ key: arrowKey(profileId), value: String(arrows) });
    if (style) await settings.put({ key: styleKey(profileId), value: JSON.stringify(treeStyleSchema.parse(style)) });
    return saved;
  });
  if (cursor) cursor.value = committed;
}
