import { expect, it, vi } from 'vitest';
import { claimSession, createSession, db, releaseSession, saveWorkspaceDraft, sessions } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { communityPackageReady } from '../src/data/communityInstall';
import { activeCorpusPractice } from '../src/data/practice';
import { prepareCorpusPractice } from '../src/app/prepareCorpusPractice';
import { asTestLesson, corpusQuestionKindSchema, lessonSchema, type Lesson } from '../src/shared/content';
import { practiceSelectionMatches } from '../src/shared/practiceSelection';
import a1Listening from './fixtures/content/a1-listening.json';
import a1Reading from './fixtures/content/a1-reading.json';

vi.mock('../src/data/corpus', () => ({ loadReadingCorpus: vi.fn(async () => { throw new Error('Unexpected reading download'); }) }));
vi.mock('../src/data/spokenCorpora', () => ({ loadSpokenCorpora: vi.fn(async () => { throw new Error('Unexpected listening download'); }) }));
vi.mock('../src/data/sourcePacks', () => ({ installSourcePack: vi.fn(), sourcePacks: [], installedSourcePacks: vi.fn(async () => new Set()) }));
vi.mock('../src/data/communityInstall', () => ({ communityLessonReady: vi.fn(async () => true), communityPackageReady: vi.fn(async () => true) }));
vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(async () => true) }));

async function installLesson(profileId: string, raw: typeof a1Reading | typeof a1Listening | Lesson) {
  const hash = 'a'.repeat(64);
  const fixture = lessonSchema.parse(raw);
  const imported = lessonSchema.parse({ ...fixture, id: `community:${hash}:${fixture.id}`, sourceId: `community:${hash}:${fixture.sourceId}`,
    communityPackageId: hash, themes: ['science'],
    materials: fixture.materials.map((material, index) => ({ ...material, rootId: `community:${hash}:${material.rootId}`,
      ...(material.audio && { audio: { ...material.audio, src: `/audio/community-${hash}/track-${index}.mp3` } }) })) });
  await db.table('communityPacks').put({ profileId, id: 'a1-science', hash, state: 'ready', installedAt: '2026-01-01T00:00:00Z', lessons: [imported], sources: [] });
  return imported;
}

it('keeps explicitly selected A1 Listening community materials available by their own topic', async () => {
  const base = { locale: 'en' as const, profileId: 'isolated-a1-community', history: [], records: [], online: false };
  const imported = await installLesson(base.profileId, a1Listening);
  const selection = { topics: ['science' as const], kinds: [], materials: imported.materials.map(material => material.rootId) };
  const preferences = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection });
  expect(result.lesson?.id).toBe(imported.id);
  expect(result.lesson?.materials.map(material => material.rootId)).toEqual(selection.materials);
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection: { ...selection, materials: ['ipa-word-cat', 'ipa-word-bed'] } })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection: { ...selection, topics: ['travel'] } })).lesson).toBeUndefined();
});

it('needs Automatic for an imported lesson that includes a short response', async () => {
  const profileId = 'community-short-response';
  const lesson = lessonSchema.parse(a1Reading);
  const { id, blockId, prompt, evidence, hints } = lesson.materials[0].questions[0];
  lesson.materials[0].questions = [{ kind: 'response', id, blockId, prompt, evidence, hints,
    criteria: [lesson.teaching!, lesson.workedExample!], explanation: lesson.goal }];
  const imported = await installLesson(profileId, lesson);
  const selection = { topics: [], materials: imported.materials.map(item => item.rootId) };
  const input = { profileId, skill: 'reading' as const, locale: 'en' as const, history: [], records: [], online: false };
  const automatic = await prepareCorpusPractice({ ...input, selection: { ...selection, kinds: [] } });
  expect(automatic.lesson?.id).toBe(imported.id);
  const manual = await prepareCorpusPractice({ ...input, selection: { ...selection, kinds: corpusQuestionKindSchema.options } });
  expect(manual.lesson).toBeUndefined();
});

it.each(['reading', 'listening'] as const)('resumes a selected community %s draft before and after backup restore', async skill => {
  const profileId = 'community-draft-' + skill;
  const raw = skill === 'reading' ? a1Reading : a1Listening;
  const imported = await installLesson(profileId, raw);
  const selection = { topics: ['science' as const], kinds: ['choice' as const], materials: imported.materials.map(material => material.rootId) };
  const request = { profileId, skill, selection, locale: 'en' as const, history: [], records: [], online: false };
  const { lesson } = await prepareCorpusPractice(request);
  const session = await createSession(skill === 'listening' ? asTestLesson(lesson!) : lesson, profileId);
  const question = session.lesson.materials[0].questions[0].id;
  await claimSession(session.id, 'local');
  await saveWorkspaceDraft(session.id, 'local', question, 0);
  await releaseSession(session.id, 'local');
  const matches = (lesson: Lesson) => practiceSelectionMatches(lesson, selection);
  const saved = (await sessions.get(session.id))!;
  const excluded = [{ ...saved, lesson: lessonSchema.parse(raw) }, { ...saved, practiceGroupId: 'pair' }, { ...saved, recordsDeleted: true as const }];
  expect(activeCorpusPractice(excluded, profileId, skill)).toBeUndefined();
  expect(activeCorpusPractice([...excluded, saved], profileId, skill, matches)).toBe(saved);
  expect(activeCorpusPractice([saved], profileId, skill, () => false)).toBeUndefined();
  if (skill === 'listening') {
    vi.mocked(communityPackageReady).mockResolvedValueOnce(false);
    expect((await prepareCorpusPractice(request)).lesson).toBeUndefined();
  }
  const restored = await importBackup(await inspectBackup(await exportBackup(profileId)));
  const history = await sessions.where('profileId').equals(restored).toArray();
  const resumed = activeCorpusPractice([saved, ...history], restored, skill, matches);
  expect(resumed).toMatchObject({ syncSessionId: session.id, workspace: { drafts: { [question]: 0 } } });
  expect(resumed?.lesson).toEqual(saved.lesson);
  expect((await prepareCorpusPractice({ ...request, profileId: restored })).lesson).toBeUndefined();
});
