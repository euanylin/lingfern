import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import wordSources from '../public/ipa/SOURCES.json';
import numericSources from '../public/audio/a1-sentences/NUMERIC.json';
import { sentenceNumericLesson } from '../src/core/beginnerListening';
import { corpusPracticeLimits } from '../src/core/corpusPractice';
import { materialChoices } from '../src/app/practiceMaterials';
import { practiceMaterials, prepareCorpusPractice } from '../src/app/prepareCorpusPractice';
import { wordListeningLesson } from '../src/core/wordListening';
import { shortSources } from '../src/core/spokenShort';
import { singlePointListening } from '../src/core/practiceAssembly';
import { organizePractice } from '../src/core/practiceOrganization';
import { communityPackageReady } from '../src/data/communityInstall';
import { inspectCommunityPack } from '../src/data/communityPack';
import { communityPacks, type Attempt, type Session } from '../src/data/db';
import { offlineGroupReady } from '../src/data/offline';
import { sourcePacks } from '../src/data/sourcePacks';
import { loadRuntimeResources } from '../src/data/runtimeResources';
import { lessonSchema } from '../src/shared/content';
import listening from './fixtures/content/a1-listening.json';

vi.mock('../src/data/communityInstall', () => ({ communityPackageReady: vi.fn(async () => true) }));
vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(async () => true) }));
const profileId = 'isolated-listening-picker';
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.mocked(communityPackageReady).mockResolvedValue(true);
  vi.mocked(offlineGroupReady).mockResolvedValue(true);
  await communityPacks.where('profileId').equals(profileId).delete();
});

it('reports no available lesson on a first offline visit with no catalogue or recordings', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  vi.mocked(offlineGroupReady).mockResolvedValue(false);
  const preferences = { listening: 'B1' as const, interests: [], step: 4, completed: true };
  await vi.mocked(loadRuntimeResources).withImplementation(async () => { throw new TypeError('Offline'); }, async () => {
    const result = await prepareCorpusPractice({ locale: 'en', profileId, skill: 'listening', preferences, history: [], records: [], online: false });
    expect(result.lesson).toBeUndefined();
    expect(result.downloadFailed).toBe(false);
  });
});

it('matches all six starting levels without a download and rechecks offline audio groups', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const onLine of [true, false]) {
    vi.stubGlobal('navigator', { onLine });
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', undefined] as const) {
      const prefs = { listening: level, interests: [], step: 4, completed: true };
      const choices = await materialChoices(profileId, 'listening', prefs, [], []);
      expect(choices, level).toEqual(await practiceMaterials(profileId, 'listening', prefs));
      if (level && ['A1', 'A2', 'B1'].includes(level)) expect(choices.length).toBeGreaterThan(0);
    }
  }
  vi.mocked(offlineGroupReady).mockResolvedValue(false);
  const prefs = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  expect(await materialChoices(profileId, 'listening', prefs, [], [])).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
}, 20_000);

it('keeps one-point short listening identical and defers longer recordings to the full organizer', async () => {
  const ready = new Set<string>();
  let longer = false;
  for (const level of ['A1', 'A2', 'B1'] as const) {
    for (const group of await shortSources(level)) {
      const lesson = group.generate(group.sources, new Set(), group.slot ?? 0);
      if (!lesson) continue;
      const selected = singlePointListening(lesson, [group.kind]);
      const full = organizePractice(lesson, [], [group.kind]);
      if (full.materials.some(m => m.quantity!.baseline > 1)) {
        expect(selected).toBeUndefined();
        longer = true;
      } else {
        expect(selected, lesson.id).toEqual(full);
        ready.add(level);
      }
      expect(singlePointListening(lesson, ['table'])).toBeUndefined();
    }
  }
  expect([...ready]).toEqual(['A1', 'A2', 'B1']);
  expect(longer).toBe(true);
});

function beginnerHistory(...sentences: Session['lesson'][]) {
  const first = wordListeningLesson(wordSources, new Set(), 0)!;
  const second = wordListeningLesson(wordSources, new Set(first.materials.map(material => material.audio!.sha256)), 0)!;
  const history: Session[] = [first, second, ...sentences].map((lesson, index) => ({ id: 'isolated-' + index, profileId, lesson,
    contentHash: 'a'.repeat(64), position: 1, status: 'completed', startedAt: new Date(Date.now() - 10000 + index * 1000).toISOString(), assistance: { hintLevel: 0 }, leaseUntil: 0 }));
  const answers: Attempt[] = history.flatMap(session => session.lesson.materials.flatMap(material => material.questions.map(question => ({
    id: session.id + question.id, profileId, sessionId: session.id, questionId: question.id, rootId: material.rootId,
    answer: 'kind' in question && question.kind === 'completion' ? question.answer : '', correct: true, rule: 'isolated-word-test',
    assistance: { hintLevel: 0, audioCompleted: true, playbackRequests: 1 }, submittedAt: session.startedAt,
  }))));
  return { history, answers };
}

it('keeps the word prerequisite and independent sentence recording availability', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  const prefs = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  const { history, answers } = beginnerHistory();
  const initial = await materialChoices(profileId, 'listening', prefs, [], []);
  const next = await materialChoices(profileId, 'listening', prefs, history, answers);
  expect(next).toEqual(await practiceMaterials(profileId, 'listening', prefs, history, answers));
  expect(next.length).toBeGreaterThan(initial.length);
  vi.mocked(offlineGroupReady).mockImplementation(async group => group === 'ipa');
  expect(await materialChoices(profileId, 'listening', prefs, history, answers)).toEqual(initial);
});

it('keeps automatic A1 sentences within the same duration limit as the material picker', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  const preferences = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  const { history, answers: records } = beginnerHistory(sentenceNumericLesson(numericSources.time, new Set(), 7, 'time')!);
  const { maxSeconds } = corpusPracticeLimits(history, records, profileId, 'listening', 'A1');
  expect(maxSeconds).toBe(8);
  const choices = new Set((await materialChoices(profileId, 'listening', preferences, history, records)).map(choice => choice.value));
  const random = vi.spyOn(crypto, 'getRandomValues');
  try {
    for (const seed of [1, 2, 6, 7, 11, 12]) {
      random.mockReturnValue(new Uint32Array([0, seed]));
      const { lesson } = await prepareCorpusPractice({ locale: 'en', skill: 'listening', profileId, preferences, history, records, online: false });
      expect(lesson?.materials.length).toBeGreaterThanOrEqual(2);
      for (const material of lesson!.materials) {
        expect(material.audio?.duration, lesson!.goalId).toBeLessThanOrEqual(maxSeconds);
        expect(choices.has(material.rootId), material.rootId).toBe(true);
      }
    }
  } finally {
    random.mockRestore();
  }
});

it('reviews due A1 words before sentences and only labels a matching goal as a review', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  const { history, answers: records } = beginnerHistory();
  for (const [index, session] of history.entries()) {
    session.startedAt = new Date(Date.now() - 35 * 86400000 + index * 1000).toISOString();
    for (const row of records) if (row.sessionId === session.id) row.submittedAt = session.startedAt;
  }
  const preferences = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  const input = { locale: 'en' as const, skill: 'listening' as const, profileId, preferences, history, records, online: false };
  const review = await prepareCorpusPractice(input);
  expect(review.reason).toBe('review');
  expect(review.lesson?.goalId).toBe('heard-word-recognition');
  vi.mocked(offlineGroupReady).mockImplementation(async group => group === 'audio-beginner');
  const fallback = await prepareCorpusPractice(input);
  expect(fallback.lesson?.goalId).toBe('heard-sentence-completion');
  expect(fallback.reason).toBeUndefined();
});

it('shows only ready, current, profile-owned material, including imported lessons and removed recordings', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const entry = sourcePacks.find(item => item.skill === 'listening' && item.topic === 'business')!;
  const pack = await inspectCommunityPack(readFileSync('public' + entry.path));
  const record = { id: pack.id, hash: pack.hash, profileId, state: 'ready' as const, installedAt: new Date().toISOString(), lessons: [], sources: pack.sources, spoken: pack.spoken };
  await communityPacks.put(record);
  const prefs = { listening: 'B2' as const, interests: [], step: 4, completed: true };
  const choices = () => materialChoices(profileId, 'listening', prefs, [], []);
  expect((await choices()).length).toBeGreaterThan(0);
  expect(await choices()).toEqual(await practiceMaterials(profileId, 'listening', prefs));
  expect(await materialChoices('another-reader', 'listening', prefs, [], [])).toEqual([]);
  vi.mocked(communityPackageReady).mockResolvedValue(false);
  expect(await choices()).toEqual([]);
  vi.mocked(communityPackageReady).mockResolvedValue(true);
  await communityPacks.delete([profileId, pack.hash]);
  await communityPacks.put({ ...record, hash: 'a'.repeat(64) });
  expect(await choices()).toEqual([]);
  await communityPacks.put({ ...record, id: 'custom', hash: 'b'.repeat(64), spoken: undefined, lessons: [lessonSchema.parse(listening)] });
  const custom = await choices();
  expect(custom).toEqual(await practiceMaterials(profileId, 'listening', prefs));
  expect(custom[0]?.group).toBe('community');
});
