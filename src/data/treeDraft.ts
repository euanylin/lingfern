import { z } from 'zod';
import { db, settings } from './db';
import { profileIdSchema } from '../shared/repository';
import { isClearedTree, maxTreeSourceLength, treeDiagramSchema, treeForms } from '../shared/tree-diagram';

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
const historyStep = stepSchema.required({ selected: true, sourceState: true });
export type TreeStep = z.infer<typeof historyStep>;
export const chatLine = z.object({
  role: z.enum(['user','assistant']),
  content: z.string().max(20000),
  changes: z.string().max(20000).optional(),
}).strict();
export type TreeChatLine = z.infer<typeof chatLine>;
const treeDraftSchema = stepSchema.extend({
  workId: z.uuid().optional(),
  updated: z.number().int().nonnegative().optional(),
  past: z.array(historyStep).max(10).optional(),
  future: z.array(historyStep).max(10).optional(),
  group: z.uuid().optional(),
  title: z.string().max(80).optional(),
  detailed: z.boolean().optional(),
  flipped: z.boolean().optional(),
  chatId: z.uuid().optional(),
  chatUpdated: z.number().int().min(0).max(8.64e15).optional(),
  chat: z.array(chatLine).max(20).optional(),
}).strict();
export type TreeDraft = z.infer<typeof treeDraftSchema>;
export type TreeWork = TreeDraft & { workId: string };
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

function encode(draft: TreeDraft) {
  const parsed = treeDraftSchema.parse(draft);
  const value = JSON.stringify(parsed);
  if (value.length <= 4_000_000) return value;
  const essential = JSON.stringify({ ...parsed, past: undefined, future: undefined });
  if (essential.length > 4_000_000) throw new Error('TREE_DRAFT_TOO_BIG');
  return essential;
}

const key = (profileId: string) => `profile:${profileIdSchema.parse(profileId)}:treeDraft`;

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
    if (row.value.length > 4_000_000) throw new Error('TREE_DRAFT_TOO_BIG');
    raw = JSON.parse(row.value);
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
    if (typeof row.value !== 'string' || row.value.length > 4_000_000) continue;
    let raw: unknown;
    try { raw = JSON.parse(row.value); } catch { continue; }
    const parsed = schema.safeParse(raw);
    if (parsed.success && row.key === prefix + parsed.data.workId) works.push(parsed.data);
  }
  return works.sort((a,b) => (b.updated ?? 0) - (a.updated ?? 0));
}

export async function saveTreeDraft(profileId: string, draft: TreeDraft, others: TreeWork[] = [], recovery?: DraftRecovery) {
  const draftKey = key(profileId);
  const value = encode(draft);
  const checkpoints = others.filter(item => item.workId !== draft.workId)
    .map(work => ({ key: draftKey + ':work:' + work.workId, value: encode(work) }));
  await db.transaction('rw', ['settings', 'profiles'], async () => {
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
    if (checkpoints.length) await db.table('settings').bulkPut(checkpoints);
    // A work has exactly one current copy. Its old checkpoint cannot come
    // back after clearing or reopening the active work.
    if (draft.workId && others.length) await db.table('settings').delete(draftKey + ':work:' + draft.workId);
    await db.table('settings').put({ key: draftKey, value });
  });
}
