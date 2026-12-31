import { contentText } from '../../locales';
import { savePracticeGrades, type Attempt, type Session } from '../../data/db';
import { gradeContextSchema, gradingBatchLimit, parseGradeReply, type GradeContext } from '../../shared/aiGrading';
import type { Locale } from '../../shared/content';
import { indexedQuestions } from '../../shared/practiceWorkspace';
import { graphemePrefix, graphemeSlice } from '../../shared/graphemes';
import { writingMessageLimit, type WritingModel } from '../../shared/writingAi';
import { closeTools } from './toolLoop';
import { resolveMcp, validatedReply, type McpInput } from './provider';
import { containsCredential } from '../../shared/assistant';
import { modelConnection, type AgentModel, type AgentCredential } from './agent';
import type { Credential } from './useApiSettings';

export function gradeBatches(session: Session, attempts: Attempt[], locale: Locale, externalToolResult?: string): GradeContext[] {
  const { byId } = indexedQuestions(session.lesson);
  const materials = new Map<Session['lesson']['materials'][number], { id: string; text?: string }>();
  session.lesson.materials.forEach((material, index) => materials.set(material, { id: 'material-' + index }));
  const items: GradeContext['items'] = [];
  const sources = new Map<string, string>();
  for (const attempt of attempts) {
    const match = byId.get(attempt.questionId);
    if (!match || !('criteria' in match.question)) continue;
    const { question, material } = match;
    const answers = Array.isArray(attempt.answer) ? attempt.answer : typeof attempt.answer === 'string' ? [attempt.answer] : [];
    if (!answers.length || answers.some(answer => !answer.trim())) continue;
    // Imported material IDs can repeat or coincide with a question ID.
    const passage = materials.get(material)!;
    passage.text ??= material.blocks.map(block => block.text).join('\n\n');
    let source = passage.id;
    let text = passage.text;
    if (text.length > 9000) {
      source = 'excerpt-' + items.length;
      const spans = [{ ...question.evidence, blockId: question.blockId }, ...(question.additionalEvidence ?? [])];
      const excerpts = spans.map(span => {
        const block = material.blocks.find(block => block.id === span.blockId);
        return block ? graphemeSlice(block.text, span.start - 500, Math.min(span.end + 500, span.start + 3600)) : '';
      }).join('\n…\n');
      text = '[Source excerpts]\n' + graphemePrefix(excerpts, 8900);
    }
    sources.set(source, text);
    items.push({
      id: question.id, source, question: question.prompt, criteria: question.criteria.map(criterion => contentText(criterion, locale)),
      reference: question.modelAnswer, rationale: contentText(question.explanation, locale), answers, parts: question.parts,
    });
  }
  const context = (items: GradeContext['items']): GradeContext => ({
    skill: session.lesson.skill, locale, items, ...(externalToolResult && {externalToolResult}), sources: [...new Set(items.map(item => item.source))].map(id => ({ id, text: sources.get(id)! })),
  });
  const encoder = new TextEncoder();
  const tooLarge = (value: GradeContext) => {
    const text = JSON.stringify(value);
    return text.length > writingMessageLimit || encoder.encode(text).length > (externalToolResult ? 150_000 : 80_000);
  };
  const batches: GradeContext[] = [];
  let next: GradeContext['items'] = [];
  for (const item of items) {
    const group = [...next, item];
    if (next.length && (group.length > gradingBatchLimit || tooLarge(context(group)))) {
      batches.push(gradeContextSchema.parse(context(next)));
      next = [];
    }
    next.push(item);
    if (tooLarge(context(next))) throw new Error('AI_GRADE_SIZE');
  }
  if (next.length) batches.push(gradeContextSchema.parse(context(next)));
  return batches;
}

export async function requestPracticeGrades(session: Session, owner: string, attempts: Attempt[], locale: Locale,
  model: WritingModel|AgentModel, credential: Credential|AgentCredential, signal: AbortSignal, onBatch: (records: Attempt[], unable: string[]) => void,
  keys:readonly string[] = [credential.key], mcp?: McpInput, fast=false) {
  let batches:GradeContext[];
  try {
    if (attempts.some(row=>row.sessionId!==session.id || row.profileId!==session.profileId || row.correct!==null)
      || new Set(attempts.map(row=>row.questionId)).size!==attempts.length) throw Error('AI_GRADE_INVALID');
    batches=gradeBatches(session,attempts,locale);
  } catch (error) {closeTools(mcp);throw error;}
  const matches = new Map(attempts.map(attempt => [attempt.questionId, structuredClone(attempt)]));
  const body = (context: GradeContext) => {
    if (containsCredential(JSON.stringify(context),keys)) throw Error('SECRET');
    return {...modelConnection(model,credential,undefined,fast),context};
  };
  if (!batches.length) {closeTools(mcp);return;}
  const externalToolResult = await resolveMcp(mcp,'/api/ai/grade',() => body(batches[0]),signal);
  // Account for the same approved reference in every batch, including JSON escaping.
  const prepared = externalToolResult ? gradeBatches(session,attempts,locale,externalToolResult) : batches;
  for (const context of prepared) {
    signal.throwIfAborted();
    const parsed = await validatedReply('/api/ai/grade', body(context), signal,text => {
      if (containsCredential(text,keys)) throw Error('SECRET');
      try { return parseGradeReply(text, context); } catch { throw Error('AI_GRADE_INVALID'); }
    },error => error instanceof Error && error.message === 'AI_GRADE_INVALID');
    signal.throwIfAborted();
    if (containsCredential(JSON.stringify(parsed),keys)) throw Error('SECRET');
    const stamped = new Date().toISOString();
    const grades = parsed.flatMap(item => {
      if (!('criteria' in item)) return [];
      const prior = matches.get(item.id)!;
      return [{ attemptId: prior.id,source:{questionId:prior.questionId,answer:prior.answer}, expected: prior.aiGrade?.gradedAt,
        grade: { criteria: item.criteria, advice: item.advice, model: model.provider==='mcp' ? credential.id : model.model, gradedAt: stamped } }];
    });
    const saved = grades.length ? await savePracticeGrades(session.id, owner, grades, signal) : [];
    if (!signal.aborted) onBatch(saved, parsed.flatMap(item => 'unable' in item ? [item.unable] : []));
  }
}
