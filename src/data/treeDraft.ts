import { z } from 'zod';
import { db } from './db';
import { profileIdSchema } from '../shared/repository';
import { isClearedTree, maxTreeSourceLength, treeDiagramSchema, treeForms } from '../shared/tree-diagram';

const sourceStateSchema = z.enum(['input', 'phrase', 'edited-phrase']);
export type TreeSourceState = z.infer<typeof sourceStateSchema>;
const treeDraftSchema = z.object({
  diagram: treeDiagramSchema,
  source: z.string().max(maxTreeSourceLength),
  sourceState: sourceStateSchema.optional(),
  form: z.enum(treeForms),
  generated: z.boolean(),
}).strict();
type TreeDraft = z.infer<typeof treeDraftSchema>;
const key = (profileId: string) => `profile:${profileIdSchema.parse(profileId)}:treeDraft`;

export async function readTreeDraft(profileId: string): Promise<TreeDraft | undefined> {
  const row = await db.table('settings').get(key(profileId));
  if (!row) return;
  if (row.value.length > 4_000_000) throw new Error('TREE_DRAFT_TOO_BIG');
  const draft = treeDraftSchema.parse(JSON.parse(row.value));
  // Restore the worked example after a clear.
  if (isClearedTree(draft.diagram, draft.source, draft.form)) return;
  return draft;
}

export async function saveTreeDraft(profileId: string, draft: TreeDraft) {
  const draftKey = key(profileId);
  const value = JSON.stringify(treeDraftSchema.parse(draft));
  await db.transaction('rw', ['settings', 'profiles'], async () => {
    const active = await db.table('settings').get('activeProfile');
    if (!await db.table('profiles').get(profileId) || active && active.value !== profileId) throw new Error('TREE_DRAFT_SCOPE_CHANGED');
    await db.table('settings').put({ key: draftKey, value });
  });
}
