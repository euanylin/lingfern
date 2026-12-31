import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { readingMaterials } from '../scripts/reading-materials';
import { corpusLesson, filterCorpusRoots } from '../src/core/corpus';
import { startingBounds } from '../src/core/corpusPractice';
import { loadReadingCorpus } from '../src/data/corpus';
import { communityPacks } from '../src/data/db';
import { installedPack } from './fixtures/installedPack';
import { materialTopic, readingTopic } from '../src/data/materialTopics';
import { selectableReading } from '../src/core/corpusBounds';
import { materialChoices } from '../src/app/practiceMaterials';
import { indexedReading, selectedBooks } from '../src/data/readingDraw';
import { withReadingDraw } from '../src/data/readingIndex';
import type { ReadingManifest, ReadingQuote, ReadingSupplements, ReadingTable } from '../src/shared/readingDraw';

const profileId = 'isolated-reading-draw';
const assets = new Map<string, string>();
let manifest: ReadingManifest;
let picker: typeof import('virtual:reading-materials').default;
beforeAll(async () => {
  const compiled = await readingMaterials('public', __LINGFERN_SOURCE_TOPICS__, (path, content) => assets.set('/' + path, content));
  manifest = compiled.draw!;
  picker = compiled.picker;
}, 90_000);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('virtual:reading-draw');
  vi.doUnmock('virtual:reading-materials');
});

async function checkChoices(owner: string, online: boolean, point: 'A2' | 'B2' | 'C1', full: Awaited<ReturnType<typeof loadReadingCorpus>>) {
  vi.stubGlobal('navigator', { onLine: online });
  vi.doMock('virtual:reading-draw', () => ({ default: manifest }));
  vi.doMock('virtual:reading-materials', () => ({ default: picker }));
  const actual = await materialChoices(owner, 'reading', { reading: point, interests: [], step: 4, completed: true }, [], []);
  const expected = full.records.filter(source => selectableReading(source, startingBounds[point].words[1], point))
    .map(source => ({ value: source.rootId, label: source.title, group: materialTopic(source.rootId, source.sourceHash) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'en'));
  expect(actual.length).toBe(expected.length);
  expect(actual).toEqual(expected);
}

const read = (path: string) => new Response(assets.get(path) ?? readFileSync('public' + path));
const empty = new Set<string>();

it('uses the full resolver when an optional index is unavailable, without hiding integrity errors', async () => {
  const resolve = vi.fn(async () => 'ready');
  vi.doMock('virtual:reading-draw', () => { throw new TypeError('missing chunk'); });
  await expect(withReadingDraw(resolve)).resolves.toBeUndefined();
  expect(resolve).not.toHaveBeenCalled();
  vi.doMock('virtual:reading-draw', () => ({ default: manifest }));
  await expect(withReadingDraw(resolve)).resolves.toBe('ready');
  await expect(withReadingDraw(async () => { throw new Error('MISSING_CORPUS'); })).resolves.toBeUndefined();
  await expect(withReadingDraw(async () => { throw new DOMException('CORPUS_DOWNLOAD_TIMEOUT', 'TimeoutError'); })).resolves.toBeUndefined();
  for (const error of [new DOMException('Cancelled', 'AbortError'), new DOMException('OTHER_TIMEOUT', 'TimeoutError')]) {
    await expect(withReadingDraw(async () => { throw error; })).rejects.toBe(error);
  }
  await expect(withReadingDraw(async () => { throw new Error('CORPUS_INTEGRITY'); })).rejects.toThrow('CORPUS_INTEGRITY');
});

it('keeps every ordinary passage in the same order at each configured word limit', async () => {
  vi.stubGlobal('fetch', vi.fn(read));
  const table: ReadingTable = JSON.parse(assets.get(manifest.table.path)!);
  const rows = table.sources.flatMap(([, , , passages]) => passages);
  const suffixes: string[] = manifest.ids.flatMap(file => JSON.parse(assets.get(file.path)!));
  const ids = rows.map(([prefix], i) => prefix + suffixes[i]);
  for (const limit of manifest.limits) {
    const bank = await loadReadingCorpus(profileId, limit);
    const expected = bank.records.flatMap(record => record.passages
      .filter(p => !p.quoteProvenance && !p.startingPoints && p.wordCount <= limit).map(p => p.id));
    const actual = ids.filter((_, i) => rows[i][1] <= limit && (!rows[i][4] || rows[i][4]!.includes(limit)));
    expect(actual.length, String(limit)).toBe(expected.length);
    expect(actual.findIndex((id, i) => id !== expected[i]), String(limit)).toBe(-1);
  }
}, 90_000);

it('rejects changed indexes and falls back for a different release without fetching text', async () => {
  const request = { profileId, point: 'B2' as const, maxWords: 300, seed: 17, packSeed: 5, excluded: empty, seen: empty };
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  await expect(indexedReading({ ...manifest, originals: [] }, request)).resolves.toBeUndefined();
  await expect(indexedReading({ ...manifest, limits: [] }, request)).resolves.toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(new Response('invalid'));
  await expect(indexedReading(manifest, request)).rejects.toThrow('CORPUS_INTEGRITY');
  const retry = await indexedReading(manifest, request);
  expect(retry?.materials).toHaveLength(2);
  expect(fetch.mock.calls.length).toBeLessThanOrEqual(4);
  expect(fetch.mock.calls.map(([path]) => path)).not.toContain('/corpus/gutenberg.json');
});

it('rejects an altered selected source and retries only the failed read', async () => {
  const paths: string[] = [];
  let damaged: string | undefined;
  vi.stubGlobal('fetch', (path: string) => {
    paths.push(path);
    if (!damaged && path !== manifest.table.path && !manifest.ids.some(file => file.path === path) && path !== manifest.ranking.path) {
      damaged = path;
      return new Response('invalid');
    }
    return read(path);
  });
  const request = { profileId, point: 'C2' as const, maxWords: 1200, seed: 3537891, packSeed: 23, excluded: empty, seen: empty };
  await expect(indexedReading(manifest, request)).rejects.toThrow('CORPUS_INTEGRITY');
  expect((await indexedReading(manifest, request))?.materials).toHaveLength(2);
  expect(paths.filter(path => path === damaged)).toHaveLength(2);
  expect(paths.filter(path => path !== damaged)).toEqual([...new Set(paths.filter(path => path !== damaged))]);
});

it('preserves the quote rotation and its exact evidence without opening unrelated books', async () => {
  const index = manifest.quotationIndex!;
  const files = new Set(manifest.quotes.map(i => manifest.files[i].path));
  let damaged = true;
  const fetch = vi.fn((path: string) => path === index.path && damaged ? new Response('invalid') : read(path));
  vi.stubGlobal('fetch', fetch);
  const request = { profileId, point: 'B2' as const, seed: 0, packSeed: 17, maxWords: 300, seen: empty, excluded: empty };
  const full = await loadReadingCorpus(profileId, 300);
  fetch.mockClear();
  await expect(indexedReading(manifest, request)).rejects.toThrow('CORPUS_INTEGRITY');
  damaged = false;
  for (const seed of [0, 1, 1234560, 70362160, 817213120]) {
    const expected = corpusLesson(full, empty, seed, 300, 'B2', [], undefined, undefined, undefined, true, { seed: 17, group: readingTopic });
    expect(expected).toBeDefined();
    const result = await indexedReading(manifest, { ...request, seed });
    expect(result, String(seed)).toEqual(expected);
    const opened = fetch.mock.calls.filter(([path]) => files.has(path));
    expect(opened.length).toBeLessThanOrEqual(expected!.sourceId === 'wikiquote-corpus' ? 1 : 0);
    if (seed === 0) {
      expect(opened).toHaveLength(1);
      expect(fetch.mock.calls.filter(([path]) => path === index.path)).toHaveLength(2);
    }
    fetch.mockClear();
    if (result?.sourceId === 'wikiquote-corpus') {
      const quote = result.materials[1];
      const seen = new Set([quote.id.slice('corpus-'.length)]);
      const next = corpusLesson(full, seen, seed, 300, 'B2', [], undefined, undefined, undefined, true, { seed: 17, group: readingTopic });
      expect(await indexedReading(manifest, { ...request, seed, seen })).toEqual(next);
      fetch.mockClear();
    }
  }
}, 60_000);

it('matches the full generator including repeat exclusions, questions, evidence, credits and quota', async () => {
  vi.stubGlobal('fetch', vi.fn(read));
  for (const [point, seed, packSeed] of [
    ['A1', 2, 24], ['A2', 5, 25], ['B1', 19123278, 21], ['B2', 1, 17], ['B2', 123456789, 18],
    ['B2', 987654321, 19], [undefined, 4012345678, 20], ['C1', 113467, 22], ['C2', 3537891, 23], ['B2', 0, 81],
  ] as const) {
    const maxWords = startingBounds[point ?? 'B2'].words[1];
    const full = await loadReadingCorpus(profileId, maxWords);
    const draw = point === 'A1' || point === 'A2' ? undefined : { seed: packSeed, group: readingTopic };
    let seen = empty, excluded = empty;
    for (let repeat = 0; repeat < 2; repeat++) {
      const indexed = await indexedReading(manifest, { profileId, point, seed, packSeed, maxWords, excluded, seen });
      const expected = corpusLesson(filterCorpusRoots(full, excluded), seen, seed, maxWords, point, [], undefined, undefined, undefined, true, draw);
      const sample = [point, seed, repeat].join('/');
      expect(indexed?.id, sample).toBe(expected?.id);
      expect(indexed, sample).toEqual(expected);
      if (!expected) break;
      excluded = new Set(expected.materials.map(item => item.rootId));
      seen = new Set(expected.materials.map(item => item.id.slice('corpus-'.length)));
    }
  }
}, 120_000);

it('reads only the matching ID page, retries invalid bytes and checks every suffix before excluding a passage', async () => {
  const table: ReadingTable = JSON.parse(assets.get(manifest.table.path)!);
  const rows = table.sources.flatMap(([, , , passages]) => passages);
  const firstPage = manifest.ids[0], suffixes: string[] = JSON.parse(assets.get(firstPage.path)!);
  const ids = suffixes.slice(0, 2).map((suffix, i) => rows[i][0] + suffix);
  const { readingTable, seenReadings } = await import('../src/data/readingArchive');
  vi.stubGlobal('fetch', vi.fn(read));
  const index = await readingTable(manifest.table);
  const fetch = vi.fn(read).mockReturnValueOnce(new Response('invalid'));
  vi.stubGlobal('fetch', fetch);
  await expect(seenReadings(index, manifest.ids, new Set(ids), empty)).rejects.toThrow('CORPUS_INTEGRITY');
  const collision = ids[0].slice(0, -1) + (ids[0].endsWith('0') ? '1' : '0');
  expect(await seenReadings(index, manifest.ids, new Set([collision, ids[1]]), empty)).toEqual(new Set([1]));
  expect(await seenReadings(index, manifest.ids, new Set(ids), empty)).toEqual(new Set([0, 1]));
  expect(fetch.mock.calls).toEqual([[firstPage.path, expect.anything()], [firstPage.path, expect.anything()]]);
});

it('uses the installed C1 pair only for its owner and rechecks availability on every draw', async () => {
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  const pack = await installedPack(readFileSync('tests/fixtures/c1-implicit-reading-contexts.zip'));
  const owner = profileId + '-owner';
  const request = { profileId: owner, point: 'C1' as const, maxWords: 900, seen: empty, excluded: empty, seed: 78, packSeed: 0,
    focus: 'choice' as const, operation: 'choice:implicit-intention' };
  try {
    await communityPacks.put({ ...pack, profileId: owner, state: 'ready', installedAt: '2026-10-02T00:00:00.000Z' });
    const full = await loadReadingCorpus(owner, 900);
    const expected = corpusLesson(full, empty, 78, 900, 'C1', [], request.focus, request.operation);
    expect(expected?.goalId).toBe('implicit-intention-in-context');
    fetch.mockClear();
    expect(await indexedReading(manifest, request)).toEqual(expected);
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(10);
    expect(fetch.mock.calls.map(([path]) => path)).not.toContain('/corpus/gutenberg.json');
    const seen = new Set(expected!.materials.map(item => item.id.slice('corpus-'.length)));
    const automatic = { ...request, focus: undefined, operation: undefined, seen };
    const next = corpusLesson(full, seen, request.seed, 900, 'C1', [], undefined, undefined, undefined, true, { seed: 0, group: readingTopic });
    expect(next).toBeDefined();
    expect(await indexedReading(manifest, automatic)).toEqual(next);
    expect(await indexedReading(manifest, { ...request, profileId })).toBeUndefined();
  } finally { await communityPacks.delete([owner, pack.hash]); }
  expect(await indexedReading(manifest, request)).toBeUndefined();
}, 40_000);

it('merges private and public copies in primary key order and rechecks removed books', async () => {
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  const owner = profileId + '-mixed';
  const checkPicker = async (point: 'A2' | 'C1', full: Awaited<ReturnType<typeof loadReadingCorpus>>) => {
    fetch.mockClear();
    await checkChoices(owner, true, point, full);
    expect(fetch.mock.calls.map(([path]) => path).filter(path => path.startsWith('/corpus/') || path.includes('/reading-source-'))).toEqual([]);
  };
  const custom = await installedPack(readFileSync('tests/fixtures/c1-implicit-reading-contexts.zip'));
  const roots = custom.corpus!.records.map(record => record.rootId);
  const index: ReadingSupplements = JSON.parse(assets.get(manifest.supplements!.path)!);
  const catalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8')) as import('../src/shared/resourceCatalogue').ResourceCatalogue;
  const overlap = index.banks.filter(bank => bank.copies.some(([root]) => roots.includes(root)));
  expect(overlap.length).toBeGreaterThan(0);
  const extra = index.banks.find(bank => bank.records.some(([, , , , rows]) => rows.some(([, words]) => words >= 120 && words <= 900)))!;
  const packs = [custom];
  for (const bank of new Set([...overlap, extra])) {
    const path = catalogue.sources.packs.find(entry => entry.sha256 === bank.hash)!.path;
    packs.push(await installedPack(readFileSync('public' + path)));
  }
  const wanted = [...roots, extra.records[0][0]];
  try {
    for (const pack of packs.sort((a, b) => b.hash.localeCompare(a.hash))) {
      await communityPacks.put({ ...pack, profileId: owner, state: 'ready', installedAt: '2026-12-01T00:00:00.000Z' });
    }
    for (const point of ['A1', 'A2'] as const) {
      const maxWords = startingBounds[point].words[1];
      const full = await loadReadingCorpus(owner, maxWords);
      if (point === 'A2') await checkPicker(point, full);
      const expected = corpusLesson(full, empty, 35, maxWords, point);
      expect(expected).toBeDefined();
      expect(await indexedReading(manifest, { profileId: owner, point, maxWords, seen: empty, excluded: empty, seed: 35, packSeed: 0 })).toEqual(expected);
      const materials = expected!.materials.map(material => material.rootId);
      const selected = await selectedBooks(manifest, owner, maxWords, materials, true, { point });
      const original = { ...full, records: full.records.filter(source => materials.includes(source.rootId)) };
      expect(corpusLesson(selected!, empty, 35, maxWords, point)).toEqual(corpusLesson(original, empty, 35, maxWords, point));
    }
    const request = { profileId: owner, point: 'C1' as const, maxWords: 900, seen: empty, excluded: empty, seed: 78, packSeed: 0 };
    for (const staged of [false, true]) {
      if (staged) await communityPacks.update([owner, custom.hash], { state: 'staged' });
      const full = await loadReadingCorpus(owner, 900);
      await checkPicker('C1', full);
      const selected = await selectedBooks(manifest, owner, 900, wanted.toReversed(), true);
      expect(selected?.records).toEqual(full.records.filter(record => wanted.includes(record.rootId)));
      const focus = 'choice', operation = 'choice:implicit-intention';
      expect(await indexedReading(manifest, { ...request, focus, operation })).toEqual(corpusLesson(full, empty, 78, 900, 'C1', [], focus, operation));
      for (const seed of [17, 65]) {
        const expected = corpusLesson(full, empty, seed, 900, 'C1', [], undefined, undefined, undefined, true, { seed: 0, group: readingTopic });
        expect(expected).toBeDefined();
        expect(await indexedReading(manifest, { ...request, seed })).toEqual(expected);
      }
    }
  } finally { await communityPacks.where('profileId').equals(owner).delete(); }
}, 60_000);

it('keeps preference ranking, explicit topics, complete IDs and source exclusions independent', async () => {
  vi.stubGlobal('fetch', vi.fn(read));
  const point = 'B2', maxWords = 300, packSeed = 13;
  const full = await loadReadingCorpus(profileId, maxWords);
  const { corpusInterestMatch } = await import('../src/core/corpusPractice');
  for (const [seed, filter] of [[3, false], [123456789, true], [16, true]] as const) {
    const interests = ['science', 'travel'] as ('science' | 'travel')[];
    const topics = filter ? interests : [];
    const selected = filter ? { ...full, records: full.records.map(source => ({ ...source, passages: source.passages.filter(passage =>
      corpusInterestMatch(source.title + '\n' + passage.text, topics)) })).filter(source => source.passages.length) } : full;
    const expected = corpusLesson(selected, empty, seed, maxWords, point, interests);
    const request = { profileId, point: 'B2' as const, maxWords, seed, packSeed, seen: empty, excluded: empty, interests, topics };
    const actual = await indexedReading(manifest, request);
    expect(actual?.id, String(seed)).toBe(expected?.id);
    expect(actual).toEqual(expected);
    if (!expected || filter) continue;
    const ids = expected.materials.map(item => item.id.slice('corpus-'.length));
    const collision = new Set(ids.map(id => id.slice(0, -1) + (id.endsWith('0') ? '1' : '0')));
    expect(await indexedReading(manifest, { ...request, seen: collision })).toEqual(expected);
    const seen = new Set(ids);
    expect(await indexedReading(manifest, { ...request, seen })).toEqual(corpusLesson(selected, seen, seed, maxWords, point, interests));
  }
}, 40_000);

it('preserves selected question kinds and replaces the application only when its exact operation requires it', async () => {
  vi.stubGlobal('fetch', vi.fn(read));
  const full = await loadReadingCorpus(profileId, 300);
  for (const [point, maxWords, focus, seed, packSeed] of [
    ['B2', 300, undefined, 3898230097, 3314269820], ['B2', 300, 'matching', 2879531251, 2411125174],
    ['B2', 300, 'evidence', 470199329, 546559756], ['B1', 220, 'choice', 237505409, 145092332],
    ['B1', 220, 'matching', 873490061, 1843746440], ['B1', 220, undefined, 152017885, 585690008],
    ['B2', 300, 'table', 3, 0], ['B2', 300, 'sequence', 709, 0], ['B2', 300, 'completion', 31, 0],
  ] as const) {
    const bank = maxWords === 300 ? full : await loadReadingCorpus(profileId, maxWords);
    const request = { profileId, point, seed, packSeed, maxWords, focus, seen: empty, excluded: empty, includeResponse: !focus };
    const expected = corpusLesson(bank, empty, seed, maxWords, point, [], focus, undefined, undefined, !focus, focus ? undefined : { seed: packSeed, group: readingTopic });
    expect(expected).toBeDefined();
    const actual = await indexedReading(manifest, request);
    expect(actual?.id, String(seed)).toBe(expected?.id);
    expect(actual).toEqual(expected);
  }
}, 60_000);

it('loads only the requested public books and preserves the original passage order', async () => {
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  const roots = ['gutenberg-book-11', 'gutenberg-book-84'];
  const full = await loadReadingCorpus(profileId, 300);
  // Manual selection uses the chosen books, not third-party quotations credited to those works.
  const expected = { ...full, records: full.records.filter(record => roots.includes(record.rootId)) };
  fetch.mockClear();
  const actual = await selectedBooks(manifest, profileId, 300, roots.toReversed(), true);
  expect(actual?.records.map(source => source.passages.map(p => p.id))).toEqual(expected.records.map(source => source.passages.map(p => p.id)));
  expect(corpusLesson(actual!, empty, 17, 300, 'B2')).toEqual(corpusLesson(expected, empty, 17, 300, 'B2'));
  expect(fetch.mock.calls.map(([path]) => path)).not.toContain('/corpus/gutenberg.json');
});

it('verifies public additions against the installed owner, even after a cached pick', async () => {
  vi.stubGlobal('fetch', vi.fn(read));
  const table: ReadingTable = JSON.parse(assets.get(manifest.table.path)!);
  const index: ReadingSupplements = JSON.parse(assets.get(manifest.supplements!.path)!);
  const bundled = new Set([...table.sources.map(([root]) => root), ...table.quotes]);
  const bank = index.banks.find(bank => bank.records.filter(([root, , , , rows]) =>
    !bundled.has(root) && rows.some(([, words]) => words <= 300)).length >= 3)!;
  const entry = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8')).sources.packs
    .find((pack: { sha256: string }) => pack.sha256 === bank.hash);
  const pack = await installedPack(readFileSync('public' + entry.path));
  const owner = profileId + '-public', key: [string, string] = [owner, bank.hash];
  const row = { ...pack, profileId: owner, state: 'ready' as const, installedAt: '2026-12-01T00:00:00.000Z' };
  const roots = bank.records.map(([root]) => root).filter(root => !bundled.has(root));
  try {
    await communityPacks.put(row);
    for (const maxWords of [300, 900, 1200]) {
      const original = await loadReadingCorpus(owner, maxWords, empty);
      const expected = filterCorpusRoots(original, bundled);
      const selected = await selectedBooks(manifest, owner, maxWords, roots, true);
      expect(selected?.records).toEqual(expected.records);
      const point = maxWords === 300 ? 'B2' : 'C1';
      const seen = new Set<string>();
      for (const seed of [17, 65]) {
        const lesson = corpusLesson(expected, seen, seed, maxWords, point, [], undefined, undefined, undefined, true, { seed: 7, group: readingTopic });
        expect(lesson).toBeDefined();
        const actual = await indexedReading(manifest, { profileId: owner, maxWords, point, seed, packSeed: 7, excluded: bundled, seen });
        expect(actual).toEqual(lesson);
        for (const material of lesson!.materials) seen.add(material.id.slice('corpus-'.length));
      }
    }
    expect((await selectedBooks(manifest, profileId, 300, roots, true))?.records).toEqual([]);
    await communityPacks.update(key, { state: 'staged' });
    expect((await selectedBooks(manifest, owner, 300, roots, true))?.records).toEqual([]);
    await communityPacks.put({ ...row, corpus: { ...pack.corpus!, records: [] } });
    await expect(selectedBooks(manifest, owner, 300, roots, true)).rejects.toThrow('MISSING_CORPUS');
  } finally { await communityPacks.delete(key); }
}, 40_000);

it('resolves partially installed offline groups and independent archives in the same order as a full read', async () => {
  const scope = await import('../src/data/readingIndex');
  const offline = vi.spyOn(scope, 'offlineReadingFiles');
  const owner = profileId + '-partial';
  const index: ReadingSupplements = JSON.parse(assets.get(manifest.supplements!.path)!);
  const catalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8')) as import('../src/shared/resourceCatalogue').ResourceCatalogue;
  const banks = [
    index.banks.find(item => item.quotes.length)!,
    index.banks.find(item => item.copies.some(([, , subset]) => subset?.length))!,
    index.banks.find(item => item.records.length > 15)!,
    index.banks.find(item => item.copies.some(([root]) => root === 'gutenberg-book-84'))!,
  ];
  const fetch = vi.fn(read);
  vi.stubGlobal('fetch', fetch);
  try {
    for (const bank of banks) {
      const path = catalogue.sources.packs.find(entry => entry.sha256 === bank.hash)!.path;
      const pack = await installedPack(readFileSync('public' + path));
      await communityPacks.put({ ...pack, profileId: owner, state: 'ready', installedAt: '2026-12-01T00:00:00.000Z' });
    }
    for (const group of [undefined, 'corpus', 'corpus-open-reading']) {
      const available = new Set(catalogue.offline.groups.find(item => item.id === group)?.files.map(file => file.path));
      offline.mockImplementation((files, paths) => {
        if (group) for (const path of available) paths?.set(path, [group]);
        return Promise.resolve(new Set(files.flatMap((file, i) => available.has(file.path) ? [i] : [])));
      });
      vi.stubGlobal('caches', { match: async (path: string, options: MultiCacheQueryOptions) =>
        options.cacheName === group && available.has(path) ? read(path) : undefined });
      // Build the reference from the fixture files even after checkChoices went offline.
      const full = await loadReadingCorpus(owner, 300, available, true);
      fetch.mockClear();
      const quotes: ReadingQuote[] = JSON.parse(assets.get(manifest.quotationIndex!.path)!);
      for (const i of banks[0].quotes.slice(0, 2)) {
        const [root, id] = quotes[i];
        const excerpts = new Map([[root, id]]);
        const saved = await selectedBooks(manifest, owner, 700, [root], false, { point: 'B2', excerpts });
        // A quotation may repeat an entire paragraph from the installed book.
        const matches = saved?.records.flatMap(row => row.passages.filter(p => p.id === id));
        expect(matches).toHaveLength(1);
        if (!group) {
          expect(matches![0].quoteProvenance).toBeDefined();
          const missing = await selectedBooks(manifest, profileId, 700, [root], false, { point: 'B2', excerpts });
          expect(missing?.records).toEqual([]);
        }
      }
      await checkChoices(owner, false, 'B2', full);
      expect(fetch.mock.calls.some(([path]) => path.startsWith('/corpus/'))).toBe(false);
      const seen = new Set<string>();
      for (const seed of [17, 35, 16, 238]) {
        const expected = corpusLesson(full, seen, seed, 300, 'B2', [], undefined, undefined, undefined, true, { seed: 214, group: readingTopic });
        expect(expected).toBeDefined();
        fetch.mockClear();
        const actual = await indexedReading(manifest, { profileId: owner, point: 'B2', maxWords: 300, seed, packSeed: 214, seen, excluded: empty, offline: true });
        expect(actual?.id, String(group) + '/' + seed).toBe(expected?.id);
        expect(actual).toEqual(expected);
        expect(fetch.mock.calls.some(([path]) => path.startsWith('/corpus/'))).toBe(false);
        for (const material of expected!.materials) seen.add(material.id.slice('corpus-'.length));
      }
      if (group === 'corpus') {
        const resolve = () => selectedBooks(manifest, profileId, 300, ['gutenberg-book-84'], false);
        expect((await resolve())?.records.map(record => record.rootId)).toEqual(['gutenberg-book-84']);
        vi.stubGlobal('caches', { match: async () => new Response('invalid') });
        await expect(resolve()).rejects.toThrow('MISSING_CORPUS');
        expect(fetch.mock.calls.some(([path]) => path.startsWith('/corpus/'))).toBe(false);
      }
    }
  } finally {
    offline.mockRestore();
    await communityPacks.where('profileId').equals(owner).delete();
  }
}, 60_000);
