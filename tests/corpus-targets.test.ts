import { expect, it } from 'vitest';
import rules from '../content/corpus/text-review-rules.json';
import { corpusWorkedExample } from '../src/core/corpus';
import { corpusRestoration, excludedRestorationTargets } from '../src/core/corpusExercises';
import { organizePractice } from '../src/core/practiceOrganization';
import { lessonSchema } from '../src/shared/content';

const local = (en: string) => ({ en, 'zh-Hans': en, 'zh-Hant': en });
const root = 'wikipedia-article-712580';

it('keeps exactly the excluded target words from each reviewed source', () => {
  const expected = new Map<string, Set<string>>();
  for (const record of rules.records) if ('excludedTargets' in record && record.excludedTargets?.length) {
    expected.set(record.rootId, new Set(record.excludedTargets.map(word => word.toLowerCase())));
  }
  expect(excludedRestorationTargets).toEqual(expected);
});

it('respects source-specific holds when examples and extra questions re-tokenize the text', () => {
  const passage = 'The library was open all day. ' + 'I had a book in my bag. '.repeat(15);
  const lesson = lessonSchema.parse({
    id: 'holds', skill: 'reading', targetLevel: 'B2', sourceId: 'sample', reviewStatus: 'draft', goalId: 'completion',
    generation: { generator: 'corpus-v1', seed: 0, startingPoint: 'B2' },
    title: local('Demo'), goal: local('Complete the passage.'), teaching: local('Read.'), workedExample: local('Read the source.'),
    materials: [root, 'unrelated'].map((rootId, index) => ({
      id: 'corpus-' + index, rootId, title: 'Example',
      blocks: [{ id: 'source', text: passage + (index ? 'He was of tall stature.' : 'I saw a stature in my art book.') }],
      questions: [{ kind: 'completion', id: 'q' + index, blockId: 'source', prompt: 'The ________ was open all day.',
        answer: 'library', accepted: ['library'], evidence: { start: 4, end: 11 },
        hints: [local('Read.'), local('Find.'), local('Check.')], explanation: local('The passage says library.') }],
    })),
  });
  expect(corpusWorkedExample(lesson.materials[0], 0, 'B2')).toBeUndefined();
  expect(corpusWorkedExample(lesson.materials[1], 0, 'B2')?.en).toContain('“stature”');
  const ready = organizePractice(lesson, [], ['completion']);
  expect(ready.materials[0].questions).toEqual(lesson.materials[0].questions);
  expect(ready.materials[1].questions[1]).toMatchObject({ answer: 'stature' });
  expect(ready.materials[0].blocks).toEqual(lesson.materials[0].blocks);
  expect(corpusRestoration('He saw a stature in the garden.', 0, undefined, false, root)?.answer).toBe('garden');
});
