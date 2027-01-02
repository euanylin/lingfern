import { z } from 'zod';
import { questions, validateAnswer, validGapAnswer, type Lesson, type Question, type Answer } from './content';
import { answerPointCount, readingWordCount } from './practiceQuantity';
import { measuredSum, nearInteger } from './measurements';
export { questionSlots } from './practiceQuantity';
export const communityMaterialLimit = 100;
export const workspaceQuestionLimit = 10_000;
export const workspacePageSlots = 100;
export const workspaceMaterialIdSchema = z.string().min(1).max(160);
export const assistanceSchema = z.object({ hintLevel: z.number().int().min(0).max(3), playbackRequests: z.number().int().nonnegative().optional(), audioCompleted: z.boolean().optional(), dictionaryUsed: z.boolean().optional(), teachingProvided: z.boolean().optional() }).strict();
export const workspaceSchema = z.object({
  drafts: z.record(z.string().min(1).max(80), z.union([z.number(), z.string().max(4000), z.array(z.string().max(4000)).max(12)])),
  skipped: z.array(z.string().min(1).max(80)).max(workspaceQuestionLimit).refine(ids => new Set(ids).size === ids.length).optional(),
  assistance: z.record(workspaceMaterialIdSchema, assistanceSchema), selected: z.string().min(1).max(80).optional(),
}).strict();
export type Workspace = z.infer<typeof workspaceSchema>;

// Authored courses are not generated draws. Only a full set of quantity
// reports describes a prepared lesson. Keep saved sessions out of this path.
export function authoredCommunityLesson(lesson: Lesson): Lesson {
  const partial = lesson.materials.some(material => material.quantity)
    && lesson.materials.some(material => !material.quantity);
  if (!lesson.generation && !partial) return lesson;
  const authored = { ...lesson };
  delete authored.generation;
  if (partial) authored.materials = lesson.materials.map(material => {
    if (!material.quantity) return material;
    const copy = { ...material };
    delete copy.quantity;
    return copy;
  });
  return authored;
}

// A workspace edit takes precedence over the sequential draft it replaced.
export function draftsOf(lesson: Lesson, progress: { workspace?: Workspace; position: number; draft?: Answer }) {
  const drafts = { ...progress.workspace?.drafts };
  if (progress.draft !== undefined) drafts[questions(lesson)[progress.position].question.id] ??= progress.draft;
  return drafts;
}

export function indexedQuestions(lesson: Lesson) {
  const items = questions(lesson);
  return { items, byId: new Map(items.map(item => [item.question.id, item])) };
}

export function validateWorkspace(lesson: Lesson, raw: unknown, byId = indexedQuestions(lesson).byId) {
  const workspace = workspaceSchema.parse(raw);
  const materials = new Set(lesson.materials.map(material => material.id));
  if (workspace.selected && !byId.has(workspace.selected) || Object.keys(workspace.assistance).some(id => !materials.has(id))) throw new Error('INVALID_WORKSPACE');
  if (lesson.mode && Object.values(workspace.assistance).some(value => value.hintLevel || value.dictionaryUsed || value.teachingProvided)) throw new Error('INVALID_WORKSPACE');
  if (lesson.mode === 'check' && workspace.skipped?.length) throw new Error('INVALID_WORKSPACE');
  for (const id of workspace.skipped ?? []) {
    const item = byId.get(id);
    if (!item || !('criteria' in item.question)) throw new Error('INVALID_WORKSPACE');
  }
  for (const [id, answer] of Object.entries(workspace.drafts)) {
    const item = byId.get(id);
    if (!item) throw new Error('INVALID_WORKSPACE');
    validateAnswer(item.question, answer, true);
  }
  return workspace;
}

// A partial draft can be resumed before it counts as an answer.
export function hasDraftContent(answer: Answer | undefined) {
  return typeof answer === 'number' || (Array.isArray(answer) ? answer.some(part => part.trim()) : !!answer?.trim());
}

export function slotAnswered(question: Question, answer: Answer | undefined, slot: number) {
  if (answer === undefined) return false;
  if ('gaps' in question) return Array.isArray(answer) && !!question.gaps[slot] && validGapAnswer(answer[slot], question.gaps[slot].maxWords);
  if ('rows' in question || 'pairs' in question || 'criteria' in question && question.parts) return Array.isArray(answer) && !!answer[slot]?.trim();
  try { validateAnswer(question, answer); return true; } catch { return false; }
}

// Only fixed-position answers have independent edits. An ordering is one choice.
export function draftChanges(slots: number, before?: Answer, after?: Answer) {
  if (slots === 1) return Number(JSON.stringify(before) !== JSON.stringify(after));
  let changes = 0;
  for (let i = 0; i < slots; i++) {
    if ((Array.isArray(before) ? before[i] : '') !== (Array.isArray(after) ? after[i] : '')) changes |= 1 << i;
  }
  return changes;
}

export function replaceDraftSlots(slots: number, fields: number, current?: Answer, source?: Answer) {
  if (!fields) return current;
  if (slots === 1 || fields === (1 << slots) - 1) return source;
  return Array.from({ length: slots }, (_, i) => {
    const values = fields & (1 << i) ? source : current;
    return Array.isArray(values) ? values[i] : '';
  });
}

// Files identify the playback unit; material IDs identify question/attribution groups.
export function sameAudio(left: Lesson['materials'][number], right: Lesson['materials'][number]) {
  return !!left.audio && !!right.audio && left.audio.src === right.audio.src && left.audio.sha256 === right.audio.sha256;
}

export function workspaceMaterialOrder(lesson: Lesson) {
  if (lesson.skill !== 'listening') return lesson.materials;
  const order: Lesson['materials'] = [];
  for (const material of lesson.materials) {
    if (!order.some(previous => sameAudio(previous, material))) order.push(material);
  }
  return order;
}

// A recording can serve several question groups in one playback.
export function taskMinutes(lesson: Lesson) {
  if (lesson.expectedMinutes !== undefined) return lesson.expectedMinutes;
  const seconds = workspaceMaterialOrder(lesson).map(material => material.audio?.duration ?? readingWordCount(material) / 2);
  const points = lesson.materials.reduce((sum, material) => sum + answerPointCount(material.questions), 0);
  return Math.max(1, Math.ceil(nearInteger((measuredSum(seconds) + points * 30) / 60)));
}

export function workspaceAssistance(lesson: Lesson, workspace: Workspace, material: Lesson['materials'][number]) {
  const own = workspace.assistance[material.id] ?? { hintLevel: 0 };
  if (lesson.skill !== 'listening') return own;
  const heard = lesson.materials.filter(item => sameAudio(item, material)).map(item => workspace.assistance[item.id]);
  return { ...own, audioCompleted: heard.some(value => value?.audioCompleted), playbackRequests: Math.max(0, ...heard.map(value => value?.playbackRequests ?? 0)) };
}
