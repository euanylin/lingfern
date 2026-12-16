import { contentText } from '../../locales';
import { savePracticeGrades, type Attempt, type Session } from '../../data/db';
import { gradeContextSchema, gradingBatchLimit, parseGradeReply, type GradeContext } from '../../shared/aiGrading';
import { questions, type Locale } from '../../shared/content';
import type { WritingModel } from '../../shared/writingAi';
import { validatedReply } from './provider';
import { containsCredential } from '../../shared/assistant';
import type { Credential } from './useApiSettings';

export function gradeBatches(session: Session, attempts: Attempt[], locale: Locale): GradeContext[] {
  const all = questions(session.lesson);
  const items: GradeContext['items'] = [];
  const sources = new Map<string, string>();
  for (const attempt of attempts) {
    const match = all.find(candidate => candidate.question.id === attempt.questionId);
    if (!match || !('criteria' in match.question)) continue;
    const { question, material } = match;
    const answers = Array.isArray(attempt.answer) ? attempt.answer : typeof attempt.answer === 'string' ? [attempt.answer] : [];
    if (!answers.length || answers.some(answer => !answer.trim())) continue;
    const full = material.blocks.map(block => block.text).join('\n\n');
    // Imported material IDs can repeat or coincide with a question ID.
    let source = 'material-' + session.lesson.materials.indexOf(material);
    let text = full;
    if (full.length > 9000) {
      source = 'excerpt-' + items.length;
      const spans = [{ ...question.evidence, blockId: question.blockId }, ...(question.additionalEvidence ?? [])];
      text = '[Source excerpts]\n' + spans.map(span => {
        const block = material.blocks.find(block => block.id === span.blockId);
        return block?.text.slice(Math.max(0, span.start - 500), Math.min(span.end + 500, span.start + 3600)) ?? '';
      }).join('\n…\n').slice(0, 8900);
    }
    sources.set(source, text);
    items.push({
      id: question.id, source, question: question.prompt, criteria: question.criteria.map(criterion => contentText(criterion, locale)),
      reference: question.modelAnswer, rationale: contentText(question.explanation, locale), answers, parts: question.parts,
    });
  }
  const context = (items: GradeContext['items']): GradeContext => ({
    skill: session.lesson.skill, locale, items, sources: [...new Set(items.map(item => item.source))].map(id => ({ id, text: sources.get(id)! })),
  });
  const size = (value: GradeContext) => new TextEncoder().encode(JSON.stringify(value)).length;
  const batches: GradeContext[] = [];
  let next: GradeContext['items'] = [];
  for (const item of items) {
    const group = [...next, item];
    if (next.length && (group.length > gradingBatchLimit || size(context(group)) > 80_000)) {
      batches.push(gradeContextSchema.parse(context(next)));
      next = [];
    }
    next.push(item);
    if (size(context(next)) > 80_000) throw new Error('AI_GRADE_SIZE');
  }
  if (next.length) batches.push(gradeContextSchema.parse(context(next)));
  return batches;
}

export async function requestPracticeGrades(session: Session, owner: string, attempts: Attempt[], locale: Locale,
  model: WritingModel, credential: Credential, signal: AbortSignal, onBatch: (records: Attempt[], unable: string[]) => void,
  keys:readonly string[] = [credential.key]) {
  const matches = new Map(attempts.map(attempt => [attempt.questionId, attempt]));
  for (const context of gradeBatches(session, attempts, locale)) {
    signal.throwIfAborted();
    if (containsCredential(JSON.stringify(context),keys)) throw Error('SECRET');
    const parsed = await validatedReply('/api/ai/grade', {
      provider: model.provider, model: model.model, anthropicMaxTokens:model.anthropicMaxTokens, baseUrl: model.baseUrl, key: credential.key, context,
    }, signal,text => {
      if (containsCredential(text,keys)) throw Error('SECRET');
      try { return parseGradeReply(text, context); } catch { throw Error('AI_GRADE_INVALID'); }
    },error => error instanceof Error && error.message === 'AI_GRADE_INVALID');
    signal.throwIfAborted();
    if (containsCredential(JSON.stringify(parsed),keys)) throw Error('SECRET');
    const stamped = new Date().toISOString();
    const grades = parsed.flatMap(item => {
      if (!('criteria' in item)) return [];
      const prior = matches.get(item.id)!;
      return [{ attemptId: prior.id, expected: prior.aiGrade?.gradedAt,
        grade: { criteria: item.criteria, advice: item.advice, model: model.model, gradedAt: stamped } }];
    });
    const saved = grades.length ? await savePracticeGrades(session.id, owner, grades, signal) : [];
    if (!signal.aborted) onBatch(saved, parsed.flatMap(item => 'unable' in item ? [item.unable] : []));
  }
}
