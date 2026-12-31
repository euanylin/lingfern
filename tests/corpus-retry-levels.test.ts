import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import sentenceSources from '../public/audio/a1-sentences/SENTENCES.json';
import { sentenceListeningLesson, sentencePolarityLesson } from '../src/core/beginnerListening';
import { corpusOperation, corpusPracticeHistory, explicitContrastPrompt, qualificationPrompt, workPhonePrompt } from '../src/core/corpusPractice';
import { concessionPrompt } from '../src/core/corpusExercises';
import { comparisonPrompt, referencePrompt } from '../src/core/corpusPrompts';
import { corpusLesson, corpusSchema } from '../src/core/corpus';
import { organizePractice } from '../src/core/practiceOrganization';
import type { Attempt, Session } from '../src/data/db';
import { asTestLesson, questions, score, type Lesson } from '../src/shared/content';

function failedPractice(lesson: Lesson) {
  const profileId = 'synthetic-retry', at = '2026-01-11T17:05:00.000Z';
  const session: Session = { id: 'practice', profileId, lesson, contentHash: 'a'.repeat(64), status: 'completed',
    position: 1, startedAt: at, assistance: { hintLevel: 0 }, leaseUntil: 0 };
  const records: Attempt[] = lesson.materials.map(material => {
    const question = material.questions[0];
    if ('kind' in question && question.kind !== 'completion' && question.kind !== 'evidence') throw new Error('Unexpected question');
    const answer = 'spans' in question ? 1 : 'kind' in question ? 'missing' : 1 - question.answer;
    return { id: material.id, profileId, sessionId: session.id, questionId: question.id, rootId: material.rootId,
      answer, ...score(question, answer), submittedAt: at,
      assistance: { hintLevel: 0, ...(lesson.skill === 'listening' && { audioCompleted: true, playbackRequests: 1 }) } };
  });
  return (point?: Lesson['targetLevel']) => corpusPracticeHistory([session], records, profileId, lesson.skill, 'all', point);
}

it.each(['reading', 'listening'] as const)('releases A1-only %s retries when the starting point changes', skill => {
  const lesson = sentencePolarityLesson(sentenceSources, new Set(), 1, skill)!;
  for (const snapshot of [lesson, asTestLesson(lesson)]) {
    const route = failedPractice(snapshot);
    const before = route('A1');
    expect(before.focus).toMatchObject({ reason: 'reteach', operation: skill === 'reading' ? 'choice:stated-polarity' : 'choice:heard-polarity' });
    for (const level of ['A2', 'B1', 'B2', 'C1', 'C2', undefined] as const) {
      const after = route(level);
      expect(after.focus, String(level)).toBeUndefined();
      expect(after.seen).toEqual(before.seen);
    }
    expect(route('A1').focus).toEqual(before.focus);
  }
});

it.each(['reading', 'listening'] as const)('releases B2-only %s retries when the starting point is cleared', skill => {
  const lesson = sentencePolarityLesson(sentenceSources, new Set(), 1, skill)!;
  lesson.generation = { generator: 'corpus-v1', seed: 1, startingPoint: 'B2' };
  for (const prompt of skill === 'reading' ? [comparisonPrompt, explicitContrastPrompt] : [comparisonPrompt]) {
    lesson.materials.forEach(material => { material.questions[0].prompt = prompt; });
    for (const snapshot of [lesson, asTestLesson(lesson)]) {
      const route = failedPractice(snapshot);
      const selected = route('B2'), cleared = route();
      expect(selected.focus?.operation).toBe(corpusOperation(lesson.materials[0].questions[0]));
      expect(cleared.focus).toBeUndefined();
      expect(cleared.seen).toEqual(selected.seen);
      expect(cleared.maxWords).toBe(selected.maxWords);
      expect(cleared.maxSeconds).toBe(selected.maxSeconds);
      expect(route('B2').focus).toEqual(selected.focus);
    }
  }
});

it('releases A1 clock retries when the new reading level has no admitted time passages', async () => {
  const { reviewedReading } = await import('../src/data/corpus');
  const source = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/voa.json', 'utf8')));
  const bank = { ...source, records: await reviewedReading(source.records, 120) };
  const lesson = corpusLesson(bank, new Set(), 0, 120, 'A1', [], 'choice', 'choice:stated-time')!;
  expect(lesson.goalId).toBe('explicit-stated-time');
  for (const snapshot of [lesson, asTestLesson(lesson)]) {
    const route = failedPractice(snapshot);
    const before = route('A1'), after = route('A2');
    expect(before.focus?.operation).toBe('choice:stated-time');
    expect(after.focus).toBeUndefined();
    expect(after.seen).toEqual(before.seen);
    expect(corpusLesson(bank, after.seen, 0, after.maxWords, 'A2')).toBeDefined();
    expect(route('A1').focus).toEqual(before.focus);
  }
});

it('preserves compatible retries using the starting point rather than the curriculum label', () => {
  const lesson = sentencePolarityLesson(sentenceSources, new Set(), 1, 'reading')!;
  lesson.targetLevel = 'B2';
  lesson.materials.forEach(material => { material.questions[0].prompt = workPhonePrompt; });
  const phone = failedPractice(lesson);
  expect(phone('A2').focus?.operation).toBe('choice:work-phone');
  expect(phone('B2').focus).toBeUndefined();

  lesson.generation = { generator: 'corpus-v1', seed: 1, startingPoint: 'B1' };
  lesson.materials.forEach(material => { material.questions[0].prompt = referencePrompt + '\n“these”'; });
  const reference = failedPractice(lesson);
  expect(reference('A1').focus).toBeUndefined();
  expect(reference().focus?.operation).toBe('choice:reference');
  expect(reference('B2').focus?.operation).toBe('choice:reference');

  const completion = failedPractice(sentenceListeningLesson(sentenceSources, new Set(), 1)!);
  expect(completion('B2').focus?.operation).toBe('completion');
});

it('can generate another pair after an error in a supplementary year table', () => {
  const at = '2026-01-11T17:05:00.000Z', profileId = 'synthetic-dates';
  const records = ['city', 'town', 'village', 'county'].map((place, index) => {
    const id = 'lingfern-dialogue-' + place, url = 'https://lingfern.com/corpus/' + id;
    const text = (`The ${place} is particularly beautiful at sunset. The boats were in the bay as the sun set on the day. ` +
      'The new library opened in 1994. A local museum closed in 2010. ' +
      'We took a trip to the old port, but it was too late to see the new site. '.repeat(9)).trim();
    return { id, rootId: id, title: place, authors: ['Synthetic'], originalUrl: url, downloadUrl: url,
      acquiredAt: at, language: 'en', licence: 'Synthetic', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      attribution: 'Synthetic', sourceHash: String(index + 1).repeat(64), reviewStatus: 'draft', permissionReview: 'test',
      editorialReview: 'pending', processing: 'synthetic', passages: [{ id: String(index + 1).repeat(64), text, wordCount: text.split(/\s+/).length }] };
  });
  const bank = corpusSchema.parse({ version: 1, records, failures: [] });
  const raw = corpusLesson(bank, new Set(), 6, 220, 'B2', [], 'completion', undefined, undefined, false)!;
  const lesson = organizePractice(raw, [], ['completion', 'sequence', 'table']);
  const session: Session = { id: 'dates', profileId, lesson, contentHash: 'a'.repeat(64), status: 'completed',
    position: 1, startedAt: at, assistance: { hintLevel: 0 }, leaseUntil: 0 };
  const attempts: Attempt[] = questions(lesson).map(({ material, question }) => {
    const answer = 'rows' in question ? question.rows.map(() => '1999') : 'steps' in question ? question.acceptedOrders[0] : 'answer' in question ? question.answer : '';
    return { id: question.id, sessionId: session.id, profileId, rootId: material.rootId, questionId: question.id, answer,
      ...score(question, answer), submittedAt: at, assistance: { hintLevel: 0 } };
  });
  const { focus, seen, maxWords } = corpusPracticeHistory([session], attempts, profileId, 'reading', 'all', 'B2');
  expect(focus?.kind).toBe('table');
  const next = corpusLesson(bank, seen, 0, maxWords, 'B2', [], focus!.kind, focus!.operation)!;
  expect(next.materials.map(material => corpusOperation(material.questions[0]))).toEqual([focus!.operation, focus!.operation]);
});

it('does not request a reading-only evidence generator for a listening supplement', () => {
  const lesson = sentencePolarityLesson(sentenceSources, new Set(), 1)!;
  lesson.generation = { generator: 'corpus-v1', seed: 1, startingPoint: 'B2' };
  for (const material of lesson.materials) {
    const { id, blockId, evidence } = material.questions[0];
    material.questions[0] = { kind: 'evidence', id: id.slice(0, 40) + '-meaning-0-0-1', blockId, evidence,
      prompt: concessionPrompt, accepted: [0], explanation: lesson.goal,
      spans: ['First', 'Second', 'Third'].map(text => ({ blockId, ...evidence, text })) };
  }
  expect(failedPractice(lesson)('B2').focus).toBeUndefined();
  lesson.materials.forEach(material => { material.questions[0].prompt = qualificationPrompt; });
  expect(failedPractice(lesson)('B2').focus?.operation).toBe('evidence:' + qualificationPrompt);
});
