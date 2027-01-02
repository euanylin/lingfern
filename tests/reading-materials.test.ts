import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { materialChoices } from '../src/app/practiceMaterials';
import { practiceMaterials } from '../src/app/prepareCorpusPractice';
import type { Corpus } from '../src/core/corpus';
import { loadReadingCorpus } from '../src/data/corpus';
import { communityPacks } from '../src/data/db';
import { offlineCacheName, offlineMarker } from '../src/data/offline';
import { readingIndex, selectedReadingFiles } from '../src/data/readingIndex';
import { runtimeResources } from '../src/data/runtimeResources';
import { readingFiles } from '../src/shared/resourceCatalogue';

const profile = 'synthetic-reading-index';
const read = (path: string) => new Response(readFileSync('public' + path));
afterEach(() => vi.unstubAllGlobals());

it('draws from verified surviving shards only, without a network or warm memory fallback', async () => {
  const group = runtimeResources.offline.groups.find(item => item.id === 'corpus-open-reading')!;
  const previous = { ...group, version: 'previous' };
  const current = offlineCacheName(group), retained = offlineCacheName(previous);
  const valid = '/corpus/topic-expansion-bulk-4.json', damaged = '/corpus/topic-expansion-bulk-3.json';
  const paths = new Set([valid]);
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  const expected = await loadReadingCorpus(profile, 300, paths, true);
  fetch.mockClear();
  const entries = new Map([
    [current, new Map([[offlineMarker(group), group.version], [damaged, '{}']])],
    [retained, new Map([[offlineMarker(previous), previous.version], [valid, readFileSync('public' + valid, 'utf8')]])],
  ]);
  const match = vi.fn(async (path: string, { cacheName }: { cacheName: string }) => {
    const value = entries.get(cacheName)?.get(path);
    return value === undefined ? undefined : new Response(value);
  });
  vi.stubGlobal('caches', { keys: async () => [...entries.keys()], match });
  expect((await loadReadingCorpus(profile, 300, undefined, false)).records).toEqual(expected.records);
  match.mockClear();
  await expect(loadReadingCorpus(profile, 300, new Set([damaged]), false)).rejects.toThrow('MISSING_CORPUS');
  expect(match.mock.calls.some(([path]) => path === valid)).toBe(false);
  vi.stubGlobal('navigator', { onLine: false });
  entries.get(retained)!.delete(offlineMarker(previous));
  await expect(loadReadingCorpus(profile, 300, paths)).rejects.toThrow('MISSING_CORPUS');
  entries.get(current)!.set(valid, entries.get(retained)!.get(valid)!);
  expect((await loadReadingCorpus(profile, 300, paths)).records).toEqual(expected.records);
  expect(fetch).not.toHaveBeenCalled();
});

it('checks just the selected shard, retries corrupt bytes and never caches it as the full family', async () => {
  const index = (await readingIndex())!;
  const path = '/corpus/topic-expansion-bulk-2.json';
  const roots = index.rows.filter(row => index.files[row[3]].path === path).slice(0, 2).map(row => row[0]);
  expect(roots).toHaveLength(2);
  const paths = await selectedReadingFiles(roots);
  expect(paths).toEqual(new Set([path]));
  const fetch = vi.fn(read).mockReturnValueOnce(new Response('{}'));
  vi.stubGlobal('fetch', fetch);
  await expect(loadReadingCorpus(profile, 300, paths)).rejects.toThrow('CORPUS_INTEGRITY');
  const subset = await loadReadingCorpus(profile, 300, paths);
  expect(subset.records.map(record => record.rootId)).toEqual(expect.arrayContaining(roots));
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([path, path]);
  const full = await loadReadingCorpus(profile, 300);
  expect(fetch.mock.calls.map(([url]) => url)).toContain('/corpus/topic-expansion-bulk.json');
  expect(full.records.length).toBeGreaterThan(subset.records.length);
}, 30_000);

it('keeps the reviewed choices at every starting level without fetching passages for the picker', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  for (const reading of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const) {
    const preferences = { reading, interests: [], step: 4, completed: true };
    const actual = await materialChoices(profile, 'reading', preferences, [], []);
    expect(fetch).not.toHaveBeenCalled();
    const expected = await practiceMaterials(profile, 'reading', preferences);
    expect(actual.length, reading).toBe(expected.length);
    expect(actual, reading).toEqual(expected);
    fetch.mockClear();
  }
}, 30_000);

it('falls back to full resolution for unknown roots and different catalogue versions', async () => {
  const root = (await readingIndex())!.rows[0][0];
  expect(await selectedReadingFiles([root, 'community:unknown'])).toBeUndefined();
  const file = readingFiles(runtimeResources)[0], hash = file.sha256;
  try {
    file.sha256 = '0'.repeat(64);
    expect(await readingIndex()).toBeUndefined();
    expect(await selectedReadingFiles([root])).toBeUndefined();
  } finally { file.sha256 = hash; }
});

it('merges verified local choices only for the active profile and reflects removal', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  const bank: Corpus = JSON.parse(readFileSync('public/corpus/gutenberg-2.json', 'utf8'));
  const record = bank.records.find(item => item.passages.some(p => p.wordCount <= 300 && !p.startingPoints))!;
  const local = { ...record, id: 'gutenberg-9000000', originalUrl: 'https://www.gutenberg.org/ebooks/9000000',
    downloadUrl: 'https://www.gutenberg.org/cache/epub/9000000/pg9000000.txt', rootId: 'gutenberg-book-9000000', title: 'Synthetic local text' };
  const readLocal = async (id: string) => (await materialChoices(id, 'reading', undefined, [], [])).filter(item => item.value === local.rootId);
  const hash = 'f'.repeat(64);
  try {
    await communityPacks.put({ profileId: profile, hash, id: 'synthetic-materials', state: 'ready', installedAt: new Date().toISOString(),
      lessons: [], sources: [], corpus: { version: 1, failures: [], records: [local] } });
    expect(await readLocal(profile)).toEqual([{ value: local.rootId, label: local.title, group: 'general' }]);
    expect(await readLocal('another-profile')).toEqual([]);
  } finally { await communityPacks.delete([profile, hash]); }
  expect(await readLocal(profile)).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});

it.each(['A1', 'A2'] as const)('loads all reviewed %s passages without unrelated shards', async point => {
  vi.stubGlobal('fetch', vi.fn(read));
  const paths = await selectedReadingFiles([], point);
  expect(paths?.has('/corpus/voa.json')).toBe(true);
  expect(paths?.has('/corpus/wikiquote.json')).toBe(false);
  const ids = (corpus: Awaited<ReturnType<typeof loadReadingCorpus>>) => corpus.records.flatMap(record =>
    record.passages.filter(passage => passage.startingPoints?.includes(point)).map(passage => passage.id));
  const subset = await loadReadingCorpus(profile, 160, paths);
  expect(ids(subset)).toEqual(ids(await loadReadingCorpus(profile, 160)));
}, 30_000);
