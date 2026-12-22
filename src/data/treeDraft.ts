import { z } from 'zod';
import { db, settings } from './db';
import { chatEvents, chatLine, chatPrefix, markChatChanged, parseLocal, projectChats } from './assistantChats';
import { readLookupHistory, type LookupRecord } from './lookupHistory';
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

export function savedSnapshot(work: TreeDraft, history: LookupRecord[]) {
  if (!work.title) return;
  return history.find(row => row.kind === 'tree' && (work.snapshotId ? row.id === work.snapshotId :
    row.term === work.title && canonicalJson(row.diagram) === canonicalJson(work.diagram)))?.id;
}

// Refresh the active slot of a named work too. A clear on another device
// must not repopulate the conversation from a stale local board on reload.
export async function restoreTreeChats(profileId: string, works: TreeWork[]) {
  if (!works.some(work => work.title)) return;
  const [history, events] = await Promise.all([readLookupHistory(profileId), chatEvents(profileId)]);
  for (const work of works) {
    const target = savedSnapshot(work, history);
    if (!target) continue;
    work.snapshotId = target;
    if (!work.chat?.length) continue;
    const id = work.chatId ?? work.workId;
    const { chats, removed } = projectChats(events, { area: 'tree', target });
    if (removed.has(id)) {
      work.chatId = crypto.randomUUID();
      delete work.chat;
      delete work.chatUpdated;
      continue;
    }
    const synced = chats.get(id);
    if (!synced) continue;
    const row = await settings.get(chatPrefix({ profileId, area: 'tree', target: work.workId }) + id);
    const saved = row && parseLocal('tree', row.value);
    if (saved?.queued === target && saved.chat.updated === (work.chatUpdated ?? work.updated)) {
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

// Chat is stored with a board for atomic recovery, but does not consume
// the board and undo budget. Large replies must survive the next reload.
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

export async function readTreeDraft(profileId: string, onRecovery?: (original: DraftRecovery) => void): Promise<TreeDraft | undefined> {
  const row = await settings.get(key(profileId));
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
  if (isClearedTree(draft.diagram, draft.source, draft.form)) return;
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

export async function saveTreeDraft(profileId: string, draft: TreeDraft, others: TreeWork[] = [], recovery?: DraftRecovery, arrows?: boolean, style?:TreeStyle) {
  const draftKey = key(profileId);
  const value = encode(draft);
  const checkpoints = others.filter(item => item.workId !== draft.workId)
    .map(work => ({ key: draftKey + ':work:' + work.workId, value: encode(work) }));
  await db.transaction('rw', ['settings', 'profiles', 'syncClocks'], async () => {
    const active = await db.table('settings').get('activeProfile');
    if (!await db.table('profiles').get(profileId) || active && active.value !== profileId) throw new Error('TREE_DRAFT_SCOPE_CHANGED');
    // Keep the original byte-for-byte on the first edit, in the same transaction.
    // Multiple keystrokes can queue saves before the first one has committed.
    if (recovery) {
      const recoveryKey = draftKey + ':recovery:' + recovery.id;
      if (!await settings.get(recoveryKey)) {
        if ((await settings.get(draftKey))?.value !== recovery.value) throw new Error('TREE_DRAFT_CHANGED');
        await settings.add({ key: recoveryKey, value: recovery.value });
      }
    }
    if (draft.snapshotId) {
      const previous = (await settings.get(draftKey))?.value;
      let before: TreeDraft | undefined;
      try { if (previous) before = JSON.parse(previous); } catch { /* Preserved above. */ }
      if (before?.snapshotId !== draft.snapshotId || before?.chatId !== draft.chatId || before?.chatUpdated !== draft.chatUpdated)
        await markChatChanged(profileId);
    }
    if (checkpoints.length) await db.table('settings').bulkPut(checkpoints);
    // A work has exactly one current copy. Its old checkpoint cannot come
    // back after clearing or reopening the active work.
    if (draft.workId && others.length) await db.table('settings').delete(draftKey + ':work:' + draft.workId);
    await db.table('settings').put({ key: draftKey, value });
    if (arrows !== undefined) await settings.put({ key: arrowKey(profileId), value: String(arrows) });
    if (style) await settings.put({ key: styleKey(profileId), value: JSON.stringify(treeStyleSchema.parse(style)) });
  });
}
