import { zipSync } from 'fflate';
import { expect, it, vi } from 'vitest';
import { prepareCorpusPractice } from '../src/app/prepareCorpusPractice';
import { organizePractice } from '../src/core/practiceOrganization';
import { inspectCommunityPack } from '../src/data/communityPack';
import { claimSession, communityPacks, createSession, db, practiceFromHistory, saveWorkspaceDraft, settings, submitWorkspace } from '../src/data/db';
import { asTestLesson, lessonSchema } from '../src/shared/content';
import { sha256Hex } from '../src/shared/digest';

vi.mock('../src/data/communityInstall', () => ({ communityLessonReady: vi.fn(), communityPackageReady: vi.fn(async () => true) }));

const label = { en: 'Read.', 'zh-Hans': '阅读。', 'zh-Hant': '閱讀。' };
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

async function readingPack() {
  const materials = ['We', 'They'].map(id => ({
    id, rootId: id, title: id, blocks: [{ id: 'text', text: (id + ' go to the hall. ').repeat(60) }],
    questions: [{ kind: 'table', id: 'table-' + id, blockId: 'text', prompt: 'Complete the overall summary.',
      rows: [id, 'go', 'hall'].map((answer, i) => ({ label: ['Who', 'Action', 'Where'][i], answer, accepted: [answer] })),
      evidence: { start: 0, end: 20 }, hints: [label, label, label], explanation: label }],
  }));
  const lesson = { id: 'lesson', sourceId: 'source', goalId: 'goal', targetLevel: 'A1', title: label, goal: label,
    teaching: label, workedExample: label, skill: 'reading', materials };
  const data = { 'lessons.json': encode([lesson]), 'sources.json': encode([
    { id: 'source', title: 'Sample', author: 'Author', license: 'Original', attribution: 'Author' },
  ]) };
  const files = Object.fromEntries(await Promise.all(Object.entries(data).map(async ([name, bytes]) =>
    [name, { bytes: bytes.length, sha256: await sha256Hex(bytes) }])));
  const manifest = { format: 'lingfern-community-content', version: 1, id: 'sample', language: 'en', levels: ['A1'], materialCount: 2, files };
  return inspectCommunityPack(zipSync({ ...data, 'manifest.json': encode(manifest) }));
}

it('opens a fully matched imported course when automatic grouping selects no questions and replays the exact lesson', async () => {
  const pack = await readingPack(), [lesson] = pack.lessons, profileId = 'authored-table';
  const expected = { ...structuredClone(lesson), organization: 'material-v1' as const };
  expect(organizePractice(lesson)).toEqual(expected);
  expect(organizePractice(asTestLesson(lesson))).toEqual(asTestLesson(expected));
  expect(() => organizePractice(lesson, [], ['matching'])).toThrow('NO_USABLE_QUESTIONS');
  expect(() => organizePractice({ ...lesson, communityPackageId: undefined })).toThrow('NO_USABLE_QUESTIONS');
  const ordinary = structuredClone(lesson);
  for (const material of ordinary.materials) material.questions[0].prompt = 'Complete the details.';
  expect(organizePractice(ordinary).materials.every(material => material.quantity?.actual === 3)).toBe(true);
  try {
    await settings.put({ key: 'activeProfile', value: profileId });
    await communityPacks.put({ ...pack, profileId, state: 'ready', installedAt: new Date().toISOString() });
    const selection = { topics: [], kinds: ['table' as const], materials: lesson.materials.map(m => m.rootId) };
    const input = { locale: 'en' as const, skill: lesson.skill, profileId, history: [], records: [], online: false, selection };
    expect((await prepareCorpusPractice({ ...input, selection: { ...selection, kinds: ['matching'] } })).lesson).toBeUndefined();
    const selected = (await prepareCorpusPractice(input)).lesson;
    expect(selected).toEqual(expected);
    const session = await createSession(selected, profileId);
    await claimSession(session.id, 'owner');
    for (const { id, questions } of session.lesson.materials) await saveWorkspaceDraft(session.id, 'owner', questions[0].id, [id, 'go', 'hall']);
    const result = await submitWorkspace(session.id, 'owner');
    expect(result.attempts.map(item => item.correct)).toEqual([true, true]);
    const replay = await practiceFromHistory(session.lesson, profileId);
    expect(replay.id).not.toBe(session.id);
    expect(replay.lesson).toEqual(expected);
    expect((await practiceFromHistory(replay.lesson, profileId)).id).toBe(replay.id);
  } finally { await Promise.all(db.tables.map(table => table.clear())); }
});

it('keeps shared audio evidence only for authored groups and leaves generated pacing and checks alone', async () => {
  const { hash, lessons: [lesson] } = await readingPack();
  const listening = lessonSchema.parse({ ...lesson, skill: 'listening', materials: lesson.materials.map(material => ({
    ...material, audio: { src: '/audio/community-' + hash + '/clip.mp3', sha256: 'a'.repeat(64), duration: 60,
      sourceUrl: 'local:original', author: 'Author', license: 'Original' },
    questions: material.questions.map(q => ({ ...q, prompt: 'Complete the details.', evidence: { ...q.evidence, audioStart: 1, audioEnd: 9 } })),
  })) });
  expect(organizePractice(listening, [], ['table'])).toEqual({ ...listening, organization: 'material-v1' });
  expect(() => organizePractice({ ...listening, generation: { generator: 'corpus-v1', seed: 1 } }, [], ['table'])).toThrow('NO_USABLE_QUESTIONS');
  const first = lesson.materials[0];
  const check = lessonSchema.parse({ ...lesson, mode: 'check', expectedMinutes: 5, communityPackageId: undefined, teaching: undefined,
    workedExample: undefined, materials: [{ ...first, questions: Array.from({ length: 4 }, (_, i) => ({
      ...first.questions[0], id: 'check-' + i, hints: undefined,
    })) }] });
  expect(organizePractice(check)).toEqual(check);
  expect(() => asTestLesson(check)).toThrow('INVALID_TEST');
});
