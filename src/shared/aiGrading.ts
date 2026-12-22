import { z } from 'zod';
import { localeSchema } from './locale';

export const gradingBatchLimit = 6;
const id = z.string().min(1).max(160);
const feedback = z.string().trim().min(1).refine(text => !/<\/?[a-z!][^>]*>/i.test(text));
export const gradeContextSchema = z.object({
  externalToolResult: z.string().min(1).max(32_000).optional(),
  skill: z.enum(['reading', 'listening']), locale: localeSchema,
  sources: z.array(z.object({ id, text: z.string().min(1).max(24_000) }).strict()).min(1).max(gradingBatchLimit),
  items: z.array(z.object({
    id, source: id, question: z.string().min(1).max(4000), criteria: z.array(z.string().min(1).max(1800)).min(2).max(4),
    reference: z.string().max(4000).optional(), rationale: z.string().max(4000),
    answers: z.array(z.string().trim().min(1).max(4000)).min(1).max(12),
    parts: z.array(z.string().max(1000)).min(2).max(12).optional(),
  }).strict()).min(1).max(gradingBatchLimit),
}).strict().refine(context => {
  const sources = new Set(context.sources.map(source => source.id));
  return sources.size === context.sources.length && new Set(context.items.map(item => item.id)).size === context.items.length
    && context.items.every(item => sources.has(item.source) && item.answers.length === (item.parts?.length ?? 1));
});
export type GradeContext = z.infer<typeof gradeContextSchema>;

const result = z.object({
  id, criteria: z.array(z.object({ points: z.union([z.literal(0), z.literal(0.5), z.literal(1)]), reason: feedback }).strict()).min(2).max(4),
  advice: feedback.optional(),
}).strict();
const unable = z.object({ id, unable: feedback }).strict();
const reply = z.array(z.union([result, unable])).min(1).max(gradingBatchLimit);
export const savedGradeSchema = result.omit({ id: true }).extend({
  model: z.string().max(120).regex(/^(?:[a-zA-Z0-9._:/-]+|mcp\/(?:claude_code|codex|external)\/[a-zA-Z0-9._:/-]+\[1m\])$/), gradedAt: z.iso.datetime(),
}).strict();
export type SavedGrade = z.infer<typeof savedGradeSchema>;

export function gradeScore(grade: Pick<SavedGrade, 'criteria'>) {
  return { points: grade.criteria.reduce((sum, criterion) => sum + criterion.points, 0), total: grade.criteria.length };
}

export function parseGradeReply(text: string, context: GradeContext) {
  const decoded = JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i, '$1'));
  const results = reply.parse(Array.isArray(decoded) ? decoded : z.strictObject({results:reply}).parse(decoded).results);
  const expected = new Map(context.items.map(item => [item.id, item.criteria.length]));
  for (const item of results) {
    const count = expected.get(item.id);
    if (!count || ('criteria' in item && item.criteria.length !== count)) throw new Error('AI_GRADE_INVALID');
    expected.delete(item.id);
  }
  if (expected.size) throw new Error('AI_GRADE_INVALID');
  return results;
}
