import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import raw from './fixtures/content/a1-reading.json';
import matching from './fixtures/content/a1-matching-reading.json';
import museum from './fixtures/content/a2-reading.json';
import summary from './fixtures/content/b1-summary-reading.json';
import { groupedListening, signedNumberReading } from './fixtures/workspace-lessons';
import { loadUiLocale } from '../src/locales';
import { lessonSchema, type Lesson, type Locale } from '../src/shared/content';
import { type Attempt } from '../src/data/db';
import type { CompletionSummary } from '../src/data/progress';
import { AiHandoff, AiHandoffContent } from '../src/app/AiHandoff';
import { handoffSections } from '../src/app/practiceHandoff';
import { SummaryEntry } from '../src/app/ProgressRecords';

function handoffProps(lesson: Lesson, materialIndex = 0, questionIndex = 0) {
  const material = lesson.materials[materialIndex], question = material.questions[questionIndex];
  const attempt: Attempt = { id: 'test', sessionId: 'test', profileId: 'local-guest', questionId: question.id, rootId: material.rootId,
    answer: 0, correct: false, rule: 'test', assistance: { hintLevel: 0 }, submittedAt: '2026-10-13T00:00:00Z' };
  return { locale: 'en' as const, lesson, material, question, attempt };
}

it('previews the visible task with the choices in their original order and without marking the answer', () => {
  const props = handoffProps(lessonSchema.parse(raw));
  const preview = renderToStaticMarkup(createElement(AiHandoffContent, { ...props, open: true }));
  const task = preview.split('<h4>Task</h4>')[1].split('</section>')[0];
  expect(task).toMatch(/Where do we meet\?[\s\S]*At the café\.[\s\S]*At the library\.[\s\S]*At the park\./);
  expect(task).not.toMatch(/✓|×|Incorrect|The message does not say café/);
});

const taskOnly = { goal: false, material: false, task: true, response: false, feedback: false };
const responseOnly = { ...taskOnly, task: false, response: true };
const withMaterial = { ...taskOnly, material: true };

it('keeps task rows, choices, gaps and parts separate from answers and feedback', () => {
  const parts = groupedListening(), numbers = signedNumberReading(), tables = lessonSchema.parse(museum);
  const task = (lesson: Lesson, materialIndex = 0, questionIndex = 0) => {
    const props = handoffProps(lesson, materialIndex, questionIndex);
    return handoffSections(props, withMaterial, null).sections.find(item => item.label === 'Task')!.text;
  };
  expect(task(lessonSchema.parse(matching))).toBe('Match each message to a place.\n1. Mia\n2. Ben\n\n1. park\n2. café\n3. library');
  expect(task(tables, 1)).toBe(tables.materials[1].questions[0].prompt + '\n4. Thursday\n5. Tuesday');
  const gaps = parts.materials[0].questions[0], multi = parts.materials[1].questions[0];
  if (!('gaps' in gaps) || !('criteria' in multi && multi.parts)) throw Error('Expected numbered questions');
  expect(task(parts)).toBe(gaps.prompt + '\n' + gaps.passage);
  expect(task(parts, 1)).toBe(multi.prompt + '\n4. ' + multi.parts[0] + '\n5. ' + multi.parts[1]);
  expect(task(numbers)).toBe(numbers.materials[0].questions[0].prompt);
  expect(task(numbers, 1)).toBe(numbers.materials[1].questions[0].prompt + '\n{{g1}} and {{g2}}');
  expect(task(lessonSchema.parse(summary))).toBe(summary.materials[0].questions[0].prompt);
});

it('protects source excerpts in task-only and excerpt previews without changing option order or disclosing the key', () => {
  const tables = lessonSchema.parse(museum);
  const cases = [handoffProps(tables, 0, 1), handoffProps(tables, 1, 1), handoffProps(groupedListening())];
  for (const props of cases) {
    const q = props.question;
    const options = 'steps' in q ? q.steps : 'spans' in q ? q.spans.map(span => span.text) : undefined;
    const task = (material: boolean, excerpt: string | null) => handoffSections(props, { ...taskOnly, material }, excerpt).sections;
    const full = task(true, null).find(item => item.label === 'Task')!.text;
    const restricted = task(false, null);
    const excerpt = props.material.blocks[0].text.slice(0, 10);
    expect(task(true, excerpt).find(item => item.label === 'Task')).toEqual(restricted[0]);
    expect(task(false, excerpt)).toEqual(restricted);
    expect(restricted.map(item => item.label)).toEqual(['Task']);
    if (options) {
      expect(full.split('\n').slice(1)).toEqual(options.map((text, i) => `${i + 1}. ${text}`));
      expect(restricted[0].text.split('\n').slice(1)).toEqual(options.map((_, i) => `${i + 1}. …`));
    } else if ('gaps' in q) {
      expect(full).toContain(q.passage);
      expect(restricted[0].text).toBe(q.prompt + '\n{{g1}} … {{g2}}');
    }
  }
  const ordinary = handoffProps(lessonSchema.parse(raw));
  expect(handoffSections(ordinary, taskOnly, null).sections[0].text).toContain('At the café.');
  const q = ordinary.question;
  if (!('options' in q)) throw Error('Expected choices');
  const passage = ordinary.material.blocks[0].text;
  for (const copied of [passage, 'See: ' + passage, 'Bring your\nstudent card.', "He said 'Bring your student card.'"]) {
    q.options[1] = copied;
    for (const excerpt of [null, 'Meet at the library']) {
      const sections = handoffSections(ordinary, { ...taskOnly, material: excerpt !== null }, excerpt).sections;
      expect(sections.find(item => item.label === 'Task')!.text).toBe(q.prompt + '\n1. …\n2. …\n3. …');
    }
  }
});

it('keeps attribution with source-bearing answers but allows a free response on its own', () => {
  const lesson = lessonSchema.parse(museum);
  for (const props of [handoffProps(lesson, 0, 1), handoffProps(lesson, 1, 1)]) {
    props.material.credit = { attribution: 'Sample author', license: 'Sample licence', sourceUrl: 'https://www.gutenberg.org/ebooks/1' };
    const q = props.question;
    if ('steps' in q) props.attempt.answer = [...q.steps].reverse();
    const { sections } = handoffSections(props, responseOnly, null);
    expect(sections.map(item => item.label)).toEqual(['Response', 'Source']);
    expect(sections[0].text).toBe('steps' in q ? [...q.steps].reverse().join(' → ') : 'spans' in q && q.spans[0].text);
    expect(sections[1].text).toContain('Sample author\nSample licence');
    expect(sections[1].text).toContain('Project Gutenberg License');
    expect(handoffSections(props, { ...responseOnly, response: false }, null).sections).toEqual([]);
  }
  const props = handoffProps(lessonSchema.parse(summary));
  props.material.credit = { attribution: 'Sample author', license: 'Sample licence' };
  props.attempt.answer = 'My own response.';
  expect(handoffSections(props, responseOnly, null).sections).toEqual([{ label: 'Response', text: 'My own response.' }]);
});

it.each<Locale>(['zh-Hans', 'zh-Hant', 'en'])('keeps real source and audio credits without draft or limitation banners: %s', locale => {
  const lesson = lessonSchema.parse(raw), material = lesson.materials[0], question = material.questions[0];
  material.credit = { attribution: 'Source Author', license: 'CC BY 4.0', sourceUrl: 'https://example.org/source' };
  material.audio = { src: '/audio/example.mp3', duration: 10, sha256: 'a'.repeat(64), author: 'Recording Author', license: 'CC BY 3.0', sourceUrl: 'https://example.org/audio' };
  const attempt: Attempt = { id: 'test', sessionId: 'test', profileId: 'local-guest', questionId: question.id, rootId: material.rootId, answer: '', correct: null, rule: 'test', assistance: { hintLevel: 0 }, submittedAt: '2026-10-13T00:00:00Z' };
  const props = { locale, lesson, material, question, attempt };
  const collapsed = renderToStaticMarkup(createElement(AiHandoff, props));
  expect(collapsed).toContain('<summary>');
  expect(collapsed).not.toMatch(/textarea|ai-preview|sharing-upload|Source Author/);
  const html = renderToStaticMarkup(createElement(AiHandoffContent, { ...props, open: true }));
  expect(html).not.toMatch(/开发草稿|開發草稿|人工审阅|人工審閱|development draft|editorial review pending|使用限制|Limitations|formal language level/i);
  for (const credit of ['Source Author', 'CC BY 4.0', 'Recording Author', 'CC BY 3.0']) expect(html).toContain(credit);
});

it('shares only available reference answers and describes ratings in the language of the criteria', async () => {
  await loadUiLocale('zh-Hans');
  const lesson = lessonSchema.parse(summary), material = lesson.materials[0], question = material.questions[0];
  if (!('criteria' in question) || !question.modelAnswer) throw Error('Expected an open response with a sample answer');
  const attempt: Attempt = { id: 'test', sessionId: 'test', profileId: 'local-guest', questionId: question.id, rootId: material.rootId, answer: 'Wait for the Friday email.', correct: null, rule: 'test', assistance: { hintLevel: 0 }, submittedAt: '2026-10-13T00:00:00Z' };
  const preview = (targetLevel: 'A2' | 'B1', modelAnswer?: string, selfAssessment?: Attempt['selfAssessment']) =>
    renderToStaticMarkup(createElement(AiHandoffContent, {
      locale: 'zh-Hans', lesson: { ...lesson, targetLevel }, material, question: { ...question, modelAnswer },
      attempt: { ...attempt, selfAssessment }, open: true,
    }));

  const unrated = preview('A2');
  expect(unrated).not.toMatch(/一种参考回答|not self-assessed/);
  expect(unrated).toContain('Wait for the Friday email.');
  expect(unrated).toContain(question.explanation['zh-Hans']);
  for (const criterion of question.criteria) expect(unrated).toContain(criterion['zh-Hans']);
  const partial = preview('A2', '  ', ['met', 'revise']);
  expect(partial).not.toMatch(/一种参考回答|not self-assessed|\b(met|revise)\b/);
  ['已包含', '需要修改', '—'].forEach((rating, index) => expect(partial).toContain(`${question.criteria[index]['zh-Hans']} · ${rating}`));
  const advanced = preview('B1', question.modelAnswer, ['met', 'revise', 'unsure']);
  expect(advanced).toContain(`一种参考回答：${question.modelAnswer}`);
  ['Included', 'Needs revision', 'Unsure'].forEach((rating, index) => expect(advanced).toContain(`${question.criteria[index].en} · ${rating}`));
  expect(advanced).not.toMatch(/已包含|需要修改|不确定/);
});

it('looks up a synced prompt only on expansion and preserves answers or version details without a lesson', () => {
  const lesson = lessonSchema.parse(raw), material = lesson.materials[0], questions = material.questions;
  const reference = { recordId: 'remote', sessionId: 'peer', questionId: questions[1].id, rootId: material.rootId, contentHash: 'a'.repeat(64) };
  const event: CompletionSummary = { id: 'completion', deviceId: 'device', counter: 1, occurredAt: '2026-10-13T00:00:00Z', type: 'completion',
    payload: { ...reference, goalId: lesson.goalId, skill: lesson.skill, level: lesson.targetLevel, mode: 'practice', correct: true,
      assistance: { hintLevel: 0, audioCompleted: false, dictionaryUsed: false, playbackRequests: 0 } } };
  const props = { locale: 'en' as const, profileId: 'local-guest', event, related: [], answers: new Map(), expanded: new Set<string>(), onChange: async () => undefined };
  let reads = 0;
  Object.defineProperty(material, 'questions', { get() { reads++; return questions; } });
  const collapsed = renderToStaticMarkup(createElement(SummaryEntry, { ...props, lesson }));
  expect(collapsed).toContain(lesson.title.en);
  const panels = ['remote task', 'remote%20task'].map(recordId => {
    const row = renderToStaticMarkup(createElement(SummaryEntry, { ...props, event: { ...event, payload: { ...event.payload, recordId } } }));
    const id = row.match(/aria-controls="([^"]+)"/)?.[1];
    expect(id).toMatch(/^\S+$/);
    expect(row).toContain('id="' + id + '"');
    return id;
  });
  expect(new Set(panels).size).toBe(2);
  expect(reads).toBe(0);
  props.expanded.add('summary-' + reference.recordId);
  expect(renderToStaticMarkup(createElement(SummaryEntry, { ...props, lesson }))).toContain(questions[1].prompt);
  const answer = { ...reference, title: 'Saved title', prompt: 'Saved prompt', selection: 'Saved choice', answer: 1 };
  const supplied = renderToStaticMarkup(createElement(SummaryEntry, { ...props, answers: new Map([[reference.recordId, answer]]) }));
  for (const value of [answer.title, answer.prompt, answer.selection]) expect(supplied).toContain(value);
  expect(supplied).not.toContain(reference.contentHash);
  const missing = renderToStaticMarkup(createElement(SummaryEntry, props));
  expect(missing).toContain('Required material version is not installed');
  expect(missing).toContain(reference.contentHash);
});
