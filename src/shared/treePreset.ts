import { z } from 'zod';
import { containsCredential } from './assistant';
import { displaySchema, languageTag, theoryConflict, theorySchema } from './tree-theory';

export const languageChoice = z.union([z.literal('auto'), languageTag]);
export const treeConfiguration = z.strictObject({
  theory:theorySchema.refine(t=>!theoryConflict(t)), display:displaySchema, language:languageChoice,
});
export const presetName = z.string().trim().min(1).max(48).refine(name=>!containsCredential(name));
export const treePreset = treeConfiguration.extend({name:presetName});
// Existing local presets use a content digest. New presets keep a UUID across renames.
export const presetId = z.union([z.uuid(),z.string().regex(/^[a-f0-9]{64}$/)]);
const target = z.strictObject({id:presetId,mode:z.enum(['syntax','morphology'])});
export const treePresetChange = z.union([
  target.extend({preset:treePreset}).refine(change=>change.mode===change.preset.theory.mode),
  target.extend({remove:z.literal(true)}),
]);
export type SavedPreset = z.infer<typeof treePreset> & {id:string};
