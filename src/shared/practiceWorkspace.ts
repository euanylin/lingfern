import { z } from 'zod';
import { questions, validateAnswer, validGapAnswer, type Lesson, type Question, type Answer } from './content';
export { questionSlots } from './practiceQuantity';
export const assistanceSchema = z.object({ hintLevel: z.number().int().min(0).max(3), playbackRequests: z.number().int().nonnegative().optional(), audioCompleted: z.boolean().optional(), dictionaryUsed: z.boolean().optional(), teachingProvided: z.boolean().optional() }).strict();
export const workspaceSchema = z.object({
  drafts: z.record(z.string().min(1).max(80), z.union([z.number(), z.string().max(4000), z.array(z.string().max(4000)).max(12)])),
  skipped: z.array(z.string().min(1).max(80)).max(10000).refine(ids => new Set(ids).size === ids.length).optional(),
  assistance: z.record(z.string().min(1).max(160), assistanceSchema), selected: z.string().min(1).max(80).optional(),
}).strict();
export type Workspace = z.infer<typeof workspaceSchema>;
export function validateWorkspace(lesson: Lesson, raw: unknown) {
  const workspace = workspaceSchema.parse(raw), all = questions(lesson);
  if (workspace.selected && !all.some(item => item.question.id === workspace.selected) || Object.keys(workspace.assistance).some(id => !lesson.materials.some(material => material.id === id))) throw new Error('INVALID_WORKSPACE');
  if (lesson.mode && Object.values(workspace.assistance).some(value => value.hintLevel || value.dictionaryUsed || value.teachingProvided)) throw new Error('INVALID_WORKSPACE');
  if (workspace.skipped?.some(id => !all.some(item => item.question.id === id && 'criteria' in item.question)) || lesson.mode === 'check' && workspace.skipped?.length) throw new Error('INVALID_WORKSPACE');
  for (const [id, answer] of Object.entries(workspace.drafts)) {
    const item = all.find(item => item.question.id === id);
    if (!item) throw new Error('INVALID_WORKSPACE');
    validateAnswer(item.question, answer, true);
  }
  return workspace;
}
export function slotAnswered(question: Question, answer: Answer | undefined, slot: number) {
  if (answer === undefined) return false;
  if ('gaps' in question) return Array.isArray(answer) && !!question.gaps[slot] && validGapAnswer(answer[slot], question.gaps[slot].maxWords);
  if ('rows' in question || 'pairs' in question || 'criteria' in question && question.parts) return Array.isArray(answer) && !!answer[slot]?.trim();
  try { validateAnswer(question, answer); return true; } catch { return false; }
}

// Files identify the playback unit; material IDs identify question/attribution groups.
export function sameAudio(left: Lesson['materials'][number], right: Lesson['materials'][number]) {
  return !!left.audio && !!right.audio && left.audio.src === right.audio.src && left.audio.sha256 === right.audio.sha256;
}

export function workspaceAssistance(lesson: Lesson, workspace: Workspace, material: Lesson['materials'][number]) {
  const own = workspace.assistance[material.id] ?? { hintLevel: 0 };
  if (lesson.skill !== 'listening') return own;
  const heard = lesson.materials.filter(item => sameAudio(item, material)).map(item => workspace.assistance[item.id]);
  return { ...own, audioCompleted: heard.some(value => value?.audioCompleted), playbackRequests: Math.max(0, ...heard.map(value => value?.playbackRequests ?? 0)) };
}
