import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import retained from '../content/corpus/retained-listening-packs.json';
import { corpusBankKind, customCorpusLimit, maxInstalledCorpusBanks, type CorpusSkill } from '../src/core/corpusLimits';
import { communityCacheName, installCommunityPack } from '../src/data/communityInstall';
import { checkCorpusCapacity, customCorpusLimitError, isCustomCorpus } from '../src/data/communityInventory';
import type { CommunityPack } from '../src/data/communityPack';
import { runtimeResources } from '../src/data/runtimeResources';
import { communityPacks, db, type CommunityPackageRecord } from '../src/data/tables';
import { lessonSchema } from '../src/shared/content';
import lesson from './fixtures/content/a1-reading.json';

const profile = 'corpus-limit', peer = 'corpus-peer';
const files = new Map<string, Set<string>>();
const sources = runtimeResources.sources.packs;
const origin = 'https://lingfern.test';

beforeEach(() => {
  const storage = {
    has: async (name: string) => files.has(name),
    delete: async (name: string) => files.delete(name),
    open: async (name: string) => {
      const paths = files.get(name) ?? new Set<string>();
      files.set(name, paths);
      return {
        keys: async () => [...paths].map(path => new Request(new URL(path, origin))),
        put: async (path: string) => { paths.add(path); },
      };
    },
  };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('window', { caches: storage });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) }, locks: navigator.locks });
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_NETWORK'); }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  files.clear();
  await communityPacks.where('profileId').anyOf([profile, peer]).delete();
});

// The installer receives parsed metadata. The counters use the presence of
// each bank, independently of how many clips or texts it contains.
type Kind = CorpusSkill | 'mixed' | 'none';
function pack(index: number, kind: Kind = 'mixed'): CommunityPack {
  const hash = index.toString(16).padStart(64, '0');
  return { id: 'custom-' + index, hash, lessons: [], sources: [], dictionary: [], media: {},
    ...(kind === 'reading' || kind === 'mixed' ? { corpus: { version: 1, records: [], failures: [] } } : {}),
    ...(kind === 'listening' || kind === 'mixed' ? { spoken: { version: 1, records: [], communityPackageId: hash } } : {}) };
}
function owner(item: CommunityPack): CommunityPackageRecord {
  return { ...item, profileId: profile, state: 'ready', installedAt: new Date().toISOString() };
}
function existing(count: number, kind: Kind = 'mixed', offset = 0) {
  return Array.from({ length: count }, (_, i) => owner(pack(i + offset, kind)));
}

it('serializes distinct hashes at the last mixed slot and preserves other profiles and repairs', async () => {
  expect(customCorpusLimit).toBe(100);
  await communityPacks.bulkPut(existing(99));
  const staged = pack(99);
  await communityPacks.put({ ...owner(staged), state: 'staged', preview: { token: 'preview', recordings: {} } });
  const candidates = [pack(100), pack(101)];
  const outcomes = await Promise.allSettled(candidates.map(item => installCommunityPack(item, profile)));
  expect(outcomes.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  expect(outcomes.find(result => result.status === 'rejected')?.reason.message).toBe(customCorpusLimitError);
  const winner = candidates[outcomes.findIndex(result => result.status === 'fulfilled')];
  const rejected = candidates[outcomes.findIndex(result => result.status === 'rejected')];
  expect(await communityPacks.get([profile, rejected.hash])).toBeUndefined();
  expect(files.has(communityCacheName(rejected.hash))).toBe(false);
  await installCommunityPack(rejected, peer);
  await expect(installCommunityPack(rejected, profile)).rejects.toThrow(customCorpusLimitError);
  expect(files.has(communityCacheName(rejected.hash))).toBe(true);
  await expect(installCommunityPack(staged, profile, undefined, { previewToken: 'preview' })).rejects.toThrow(customCorpusLimitError);
  expect((await communityPacks.get([profile, staged.hash]))?.state).toBe('staged');
  expect(files.has(communityCacheName(staged.hash))).toBe(false);
  await installCommunityPack(winner, profile);
  // A previously oversized profile can still recover a missing cache.
  await communityPacks.put(owner(pack(102)));
  files.delete(communityCacheName(winner.hash));
  await installCommunityPack(winner, profile);
  expect(files.has(communityCacheName(winner.hash))).toBe(true);
  await expect(installCommunityPack(pack(103), profile)).rejects.toThrow(customCorpusLimitError);
  expect(await communityPacks.where('profileId').equals(profile).count()).toBe(102);
  expect(fetch).not.toHaveBeenCalled();
});

it('limits the skills separately, rejects a whole mixed package and admits lessons and dictionaries', async () => {
  await communityPacks.bulkPut([...existing(100, 'reading'), ...existing(99, 'listening', 100)]);
  await expect(installCommunityPack(pack(200), profile)).rejects.toThrow(customCorpusLimitError);
  expect(await communityPacks.get([profile, pack(200).hash])).toBeUndefined();
  await installCommunityPack(pack(201, 'listening'), profile);
  for (const skill of ['reading', 'listening'] as const) {
    await expect(installCommunityPack(pack(202, skill), profile)).rejects.toThrow(customCorpusLimitError);
  }
  await installCommunityPack({ ...pack(203, 'none'), lessons: [lessonSchema.parse(lesson)] }, profile);
  await installCommunityPack({ ...pack(204, 'none'), dictionary: [
    { term: 'term', definition: 'a word', example: 'a new term', sourceId: 'example' },
  ] }, profile);
  expect(await communityPacks.where('profileId').equals(profile).count()).toBe(202);
});

it('stops a cancelled capacity scan without publishing the package or its marker', async () => {
  await communityPacks.bulkPut(existing(100, 'reading'));
  const controller = new AbortController(), item = pack(101, 'listening');
  const read = communityPacks.bulkGet.bind(communityPacks);
  const pages = vi.spyOn(communityPacks, 'bulkGet').mockImplementationOnce(keys => {
    controller.abort();
    return read(keys);
  });
  await expect(installCommunityPack(item, profile, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(pages).toHaveBeenCalledOnce();
  expect(await communityPacks.get([profile, item.hash])).toBeUndefined();
  expect(files.has(communityCacheName(item.hash))).toBe(false);
});

it('matches catalogue IDs and editions, excludes superseded listening and recognizes retained recordings', async () => {
  const reading = sources.find(source => source.skill === 'reading')!;
  const listening = sources.find(source => source.skill === 'listening')!;
  const old = retained.records.find(entry => !sources.some(source => source.id === entry.id))!;
  const publicText = { ...pack(500, 'reading'), id: reading.id, hash: reading.sha256 };
  const publicAudio = { ...pack(501, 'listening'), id: listening.id, hash: listening.sha256 };
  const savedAudio = { ...pack(502, 'listening'), id: old.id, hash: old.sha256 };
  const previous = { ...pack(503, 'listening'), id: listening.id };
  for (const item of [publicText, publicAudio, savedAudio, previous]) expect(isCustomCorpus(item)).toBe(false);
  expect(corpusBankKind(savedAudio, 'listening', sources)).toBe('site');
  expect(corpusBankKind(previous, 'listening', sources)).toBeUndefined();
  expect(isCustomCorpus({ ...publicText, hash: pack(504).hash }, 'reading')).toBe(true);
  expect(isCustomCorpus({ ...publicAudio, id: 'other' })).toBe(true);
  expect(isCustomCorpus({ ...savedAudio, hash: pack(505).hash })).toBe(true);
  await communityPacks.bulkPut(existing(99));
  for (const item of [publicText, publicAudio, savedAudio, previous, pack(100)]) await installCommunityPack(item, profile);
  await expect(installCommunityPack(pack(101), profile)).rejects.toThrow(customCorpusLimitError);
  await installCommunityPack({ ...pack(506, 'listening'), id: listening.id }, profile);
  expect(fetch).not.toHaveBeenCalled();
});

it('counts indexed site-only hashes against the per-skill total without opening their banks', async () => {
  expect(maxInstalledCorpusBanks).toBe(512);
  const catalogue = existing(512, 'reading');
  const template = sources.find(source => source.skill === 'reading')!;
  const known = Object.fromEntries(catalogue.map(row => [row.hash, 'reading' as const]));
  const start = sources.length;
  sources.push(...catalogue.map(row => ({ ...template, id: row.id, sha256: row.hash })));
  try {
    await communityPacks.bulkPut(catalogue);
    const read = vi.spyOn(communityPacks, 'bulkGet');
    const check = (item: CommunityPack) => db.transaction('rw', communityPacks, () => checkCorpusCapacity(profile, item, known));
    const local = pack(550, 'listening');
    await communityPacks.put(owner(local));
    await check(pack(600, 'listening'));
    expect(read).not.toHaveBeenCalled();
    await communityPacks.delete([profile, local.hash]);
    await expect(check(pack(601, 'reading'))).rejects.toThrow('CORPUS_LIMIT');
    expect(read).not.toHaveBeenCalled();
    const removed = sources.splice(start, 100);
    await expect(check(pack(602, 'reading'))).rejects.toThrow(customCorpusLimitError);
    expect(read.mock.calls.flatMap(([keys]) => keys.map(([, hash]) => hash))).toEqual(removed.map(row => row.sha256));
    expect(read.mock.calls.every(([keys]) => keys.length <= 24)).toBe(true);
  } finally { sources.splice(start); }
});
