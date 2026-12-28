import { expect, it, vi } from 'vitest';
import { db } from '../src/data/db';
import { prepareCorpusPractice } from '../src/app/prepareCorpusPractice';
import { lessonSchema } from '../src/shared/content';
import a1Listening from './fixtures/content/a1-listening.json';

vi.mock('../src/data/corpus', () => ({ loadReadingCorpus: vi.fn(async () => { throw new Error('Unexpected reading download'); }) }));
vi.mock('../src/data/spokenCorpora', () => ({ loadSpokenCorpora: vi.fn(async () => { throw new Error('Unexpected listening download'); }) }));
vi.mock('../src/data/sourcePacks', () => ({ installSourcePack: vi.fn(), sourcePacks: [], installedSourcePacks: vi.fn(async () => new Set()) }));
vi.mock('../src/data/communityInstall', () => ({ communityLessonReady: vi.fn(async () => true), communityPackageReady: vi.fn(async () => true) }));
vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(async () => true) }));

it('keeps explicitly selected A1 Listening community materials available by their own topic', async () => {
  const base = { locale: 'en' as const, profileId: 'isolated-a1-community', history: [], records: [], online: false };
  const hash = 'a'.repeat(64);
  const fixture = lessonSchema.parse(a1Listening);
  const imported = { ...fixture, themes: ['science' as const], materials: fixture.materials.map(material => ({ ...material, rootId: `community:${hash}:${material.rootId}` })) };
  await db.table('communityPacks').put({ profileId: base.profileId, id: 'a1-science', hash, state: 'ready', installedAt: '2026-01-01T00:00:00Z', lessons: [imported], sources: [] });
  const selection = { topics: ['science' as const], kinds: [], materials: imported.materials.map(material => material.rootId) };
  const preferences = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection });
  expect(result.lesson?.id).toBe(imported.id);
  expect(result.lesson?.materials.map(material => material.rootId)).toEqual(selection.materials);
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection: { ...selection, materials: ['ipa-word-cat', 'ipa-word-bed'] } })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection: { ...selection, topics: ['travel'] } })).lesson).toBeUndefined();
});
