import { expect, it } from 'vitest';
import { completionExample } from '../src/core/corpusExercises';
import { organizePractice } from '../src/core/practiceOrganization';
import { asTestLesson, lessonSchema } from '../src/shared/content';

const local = (en: string) => ({ en, 'zh-Hans': en, 'zh-Hant': en });

it('reserves the worked example before supplementing a generated completion lesson', () => {
  const first = 'The library was open all day. ';
  const text = first + 'I had a book in my bag. '.repeat(15) + 'We saw the station on our way out.';
  const other = text.replace('station', 'harbour');
  const example = completionExample(text, 'library', 0, false, false, start => start < first.length)!;
  expect(example.en).toContain('“station”');
  const lesson = lessonSchema.parse({
    id: 'demo', skill: 'reading', targetLevel: 'B2', sourceId: 'sample', reviewStatus: 'draft', goalId: 'completion',
    generation: { generator: 'corpus-v1', seed: 0, startingPoint: 'B2' },
    title: local('Demo'), goal: local('Complete the passage.'), teaching: local('Read.'), workedExample: example,
    materials: [text, other].map((text, index) => ({
      id: 'corpus-' + index, rootId: 'book-' + index, title: 'Example', blocks: [{ id: 'source', text }],
      questions: [{ kind: 'completion', id: 'q' + index, blockId: 'source', prompt: 'The ________ was open all day.',
        answer: 'library', accepted: ['library'], evidence: { start: 4, end: 11 },
        hints: [local('Read.'), local('Find.'), local('Check.')], explanation: local('The passage says library.') }],
    })),
  });
  const ready = organizePractice(lesson, [], ['completion']);
  expect(ready.materials[0].questions).toEqual(lesson.materials[0].questions);
  expect(ready.materials[1].questions).toHaveLength(2);
  expect(ready.materials[1].questions[1]).toMatchObject({ answer: 'harbour' });
  expect(asTestLesson(ready).workedExample).toBeUndefined();
  expect(organizePractice(ready)).toEqual(ready);
});
