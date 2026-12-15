import { z } from 'zod';
import { displaySchema, languageTag, theoryConflict, theorySchema, type Mode } from '../shared/tree-theory';
import { db, settings } from './db';

const configuration = z.strictObject({theory:theorySchema.refine(t => !theoryConflict(t)),display:displaySchema,language:languageTag});
const preferences = z.strictObject({
  default:configuration.optional(),
  presets:z.array(configuration.extend({name:z.string().trim().min(1).max(48)})).max(36),
  disabled:z.array(z.string().min(1).max(80)).max(32),
  custom:z.string().max(3000).optional(),customEnabled:z.boolean().optional(),
});
export type TreePreferences = z.infer<typeof preferences>;
export const emptyPreferences: TreePreferences = {presets:[],disabled:[]};
const key = (profileId:string,mode:Mode) => 'profile:'+profileId+':treeTheory:'+mode;
export async function readPreferences(profileId:string,mode:Mode): Promise<TreePreferences> {
  const row = await settings.get(key(profileId,mode));
  if (!row) return emptyPreferences;
  const result = preferences.parse(JSON.parse(row.value));
  if (result.default && result.default.theory.mode !== mode || result.presets.some(p => p.theory.mode !== mode)) throw Error('TREE_MODE');
  return result;
}
export async function writePreferences(profileId:string,mode:Mode,before:TreePreferences,after:TreePreferences) {
  const safe = preferences.parse(after);
  if (safe.default && safe.default.theory.mode !== mode || safe.presets.some(p => p.theory.mode !== mode)) throw Error('TREE_MODE');
  await db.transaction('rw',['settings','profiles'],async () => {
    if (!await db.table('profiles').get(profileId)) throw Error('TREE_DRAFT_SCOPE_CHANGED');
    if (JSON.stringify(await readPreferences(profileId,mode)) !== JSON.stringify(before)) throw Error('TREE_DRAFT_CHANGED');
    await settings.put({key:key(profileId,mode),value:JSON.stringify(safe)});
  });
}
