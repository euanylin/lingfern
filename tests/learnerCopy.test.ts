import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import raw from './fixtures/content/a1-reading.json';
import { lessonSchema, type Locale } from '../src/shared/content';
import { type Attempt } from '../src/data/db';
import type { CompletionSummary } from '../src/data/progress';
import { AiHandoff, AiHandoffContent } from '../src/app/AiHandoff';
import { SummaryEntry } from '../src/app/ProgressRecords';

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
