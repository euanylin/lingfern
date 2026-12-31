import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { spokenIndex, spokenPages } from '../scripts/spoken-draw';
import { prepareCorpusPractice, practiceMaterials } from '../src/app/prepareCorpusPractice';
import { organizePractice } from '../src/core/practiceOrganization';
import { startingBounds } from '../src/core/corpusBounds';
import type { SpokenIndex } from '../src/core/spokenIndex';
import { communityPacks, type CommunityPackageRecord } from '../src/data/db';
import * as install from '../src/data/communityInstall';
import { inspectCommunityPack } from '../src/data/communityPack';
import { stagedRecording } from '../src/data/exerciseRecording';
import { indexedChoices, type ListeningPicker } from '../src/data/listeningPicker';
import { installedIndex } from '../src/data/listeningPlan';
import { listeningStart } from '../src/data/listeningStart';
import { cataloguePacks, listeningSources, practiceInventory, publicListeningHashes } from '../src/data/practicePacks';
import { installedSourcePacks, sourcePackInventory, pendingListening, sourcePacks } from '../src/data/sourcePacks';
import { indexedListening } from '../src/data/spokenDraw';
import * as corpora from '../src/data/spokenCorpora';
import { spokenCorpusLesson } from '../src/core/spokenCorpus';
import { automaticQuestionKinds } from '../src/shared/practiceSelection';
import { lessonPackageIds } from '../src/shared/content';
import { listeningRanges, priorityHeader, type ListeningManifest } from '../src/shared/listeningRanges';

const profileId = 'isolated-indexed-draw', origin = 'https://fixture.local';
const entries = sourcePacks.filter(entry => entry.skill === 'listening');
const manifest: ListeningManifest = {}, picker: ListeningPicker = {};
const assets = new Map<string, Uint8Array>();
const rows = new Map<string, CommunityPackageRecord>();
const stores = new Map<string, { url: string }[]>();
const empty = new Set<string>();
let index: SpokenIndex;

beforeAll(async () => {
  const server = await createServer({ configFile: false, publicDir: false, logLevel: 'error',
    server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    index = await spokenIndex('public', server, { manifest, picker, topics: new Map(__LINGFERN_SOURCE_TOPICS__.map(row => [row.rootId, row])),
      publish: (path, bytes) => assets.set('/' + path, bytes) });
  } finally { await server.close(); }
  for (const entry of entries.filter((entry, i) => i < 10 || picker[entry.sha256]?.long)) {
    const { hash, id, spoken, sources, lessons } = await inspectCommunityPack(readFileSync('public' + entry.path));
    rows.set(hash, { profileId, id, hash, state: 'ready', installedAt: '2026-12-26T01:00:00Z', spoken, sources, lessons });
  }
}, 90_000);
beforeEach(() => {
  const storage = { keys: async () => [...stores.keys()], has: async (key: string) => stores.has(key),
    open: async (key: string) => ({ keys: async () => stores.get(key) ?? [] }) };
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('window', { caches: storage, dispatchEvent: vi.fn() });
  vi.stubGlobal('navigator', { onLine: true, serviceWorker: {}, locks: { request: (_name: string, _options: unknown, work: () => unknown) => work() } });
});
afterEach(async () => {
  await pendingListening(profileId);
  await communityPacks.where('profileId').equals(profileId).delete();
  stores.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function populate(long: boolean) {
  const selected = [...rows.values()].filter(row => picker[row.hash]!.long === long);
  for (const row of selected) {
    const paths = [install.communityMarker(row.hash), ...row.spoken!.records.flatMap(record => record.clips.map(clip => clip.audio.src))];
    stores.set(install.communityCacheName(row.hash), paths.map(path => ({ url: origin + path })));
  }
  await communityPacks.bulkPut(selected);
  return (await practiceInventory(profileId)).hashes;
}

const input = { profileId, point: 'B2' as const, maxSeconds: 60, packSeed: 17, seed: 123456789,
  topics: [], seen: empty, seenRoots: empty, previewRoots: empty, preferNew: false, unfamiliar: empty };

it('includes every public bank, with early media only for eligible downloads', () => {
  expect(index.banks.map(row => row[0])).toEqual(entries.map(entry => entry.sha256));
  expect(Object.keys(manifest)).toEqual(entries.filter(row => row.minSeconds !== null).map(row => row.sha256));
  expect(Object.keys(picker)).toHaveLength(entries.length);
  expect(assets.size).toBe(Object.keys(manifest).length);
  expect(JSON.stringify(index)).not.toContain(rows.values().next().value!.spoken!.records[0].clips[0].text);
});

it('loads only the installed index pages and preserves all bank and trait positions', async () => {
  const pages = spokenPages(index.banks).map(banks => ({
    hashes: banks.map(([hash]) => hash), load: vi.fn(async () => ({ default: banks })),
  }));
  const directory = { traits: index.traits, pages };
  expect(await installedIndex(undefined, [])).toBeUndefined();
  expect((await installedIndex(directory, ['local-only']))?.banks).toHaveLength(0);
  expect(pages.every(page => !page.load.mock.calls.length)).toBe(true);
  const long = index.banks.filter(row => row[2]);
  const subset = await installedIndex(directory, long.map(row => row[0]));
  expect(subset?.banks).toEqual(long);
  expect(pages.some(page => !page.load.mock.calls.length)).toBe(true);
  expect(await installedIndex(directory, index.banks.map(row => row[0]).reverse())).toEqual(index);
});

it('reuses exact reviewed long banks but still checks owners, recordings and changed sources', async () => {
  const hashes = await populate(true);
  const fullReview = vi.spyOn(corpora, 'verifiedSpokenCorpora');
  const request = { ...input, point: 'C1' as const, maxSeconds: 75, packSeed: 2, seed: 1 };
  const result = await indexedListening(index, hashes, request);
  expect(result?.lesson).toBeDefined();
  const directory = await indexedChoices(picker, profileId, hashes, 'C1', 75, { selected: [], pageSize: 80 });
  expect(directory?.has(result!.lesson.materials[0].rootId)).toBe(true);
  expect(fullReview).not.toHaveBeenCalled();
  const hash = lessonPackageIds(result!.lesson)[0];
  const name = install.communityCacheName(hash);
  const files = stores.get(name)!;
  stores.set(name, files.slice(0, -1));
  expect(await indexedListening(index, hashes, request)).toBeUndefined();
  stores.set(name, files);
  const changed = structuredClone(rows.get(hash)!);
  changed.spoken!.records[0].title += ' (modified)';
  await communityPacks.put(changed);
  await expect(indexedChoices(picker, profileId, hashes, 'C1', 75, { selected: [], pageSize: 80 })).rejects.toThrow('NONSTANDARD_BANK');
  expect(await indexedListening(index, hashes, request)).toBeUndefined();
  expect(fullReview).toHaveBeenCalled();
});

it('defers only unselected directory entries, checking each opened package once per snapshot', async () => {
  const hashes = await populate(false);
  for (const entry of entries.slice(10, 24)) {
    const pack = await inspectCommunityPack(readFileSync('public' + entry.path));
    const paths = [install.communityMarker(pack.hash), ...pack.spoken!.records.flatMap(record => record.clips.map(clip => clip.audio.src))];
    stores.set(install.communityCacheName(pack.hash), paths.map(path => ({ url: origin + path })));
    hashes.push(pack.hash);
  }
  const lookup = vi.fn(async (url: string, options: { cacheName: string }) => stores.get(options.cacheName)?.find(item => item.url === origin + url));
  Object.assign(caches, { match: lookup });
  const full = await indexedChoices(picker, profileId, hashes, 'B2', 60);
  const open = vi.spyOn(caches, 'open');
  const panel = { selected: [], pageSize: 0 };
  const directory = await indexedChoices(picker, profileId, hashes, 'B2', 60, panel);
  expect([...directory!.values()].map(({ value, label, group }) => ({ value, label, group }))).toEqual([...full!.values()]);
  expect(lookup).toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
  const owners = (value: string) => hashes.filter(hash => picker[hash]!.rows.some(([root, , , seconds]) => root === value && seconds <= 60));
  const item = [...directory!.values()].find(row => owners(row.value).length === 1 && rows.has(owners(row.value)[0]))!;
  expect(await Promise.all([item.verify!(), item.verify!()])).toEqual([true, true]);
  expect(open).toHaveBeenCalledTimes(1);
  const name = String(open.mock.calls[0][0]);
  const pinned = await indexedChoices(picker, profileId, hashes, 'B2', 60, { selected: [item.value], pageSize: 1 });
  expect(pinned?.get(item.value)).toEqual(full?.get(item.value));
  const first = await indexedChoices(picker, profileId, hashes, 'B2', 60, { selected: [], pageSize: 8 });
  const general = [...first!.values()].filter(row => row.group === 'general').sort((a, b) => a.label.localeCompare(b.label, 'en'));
  expect(general.slice(0, 8).every(row => !row.verify)).toBe(true);
  expect(general.slice(8).some(row => row.verify)).toBe(true);
  const later = await indexedChoices(picker, profileId, hashes, 'B2', 60, panel);
  const media = stores.get(name)!;
  stores.set(name, media.slice(0, -1));
  expect(await later!.get(item.value)!.verify!()).toBe(false);
  const repaired = await indexedChoices(picker, profileId, hashes, 'B2', 60);
  expect(repaired?.has(item.value)).toBe(false);
  stores.set(name, [...media, { url: origin + '/extra-file' }]);
  await expect(indexedChoices(picker, profileId, hashes, 'B2', 60)).rejects.toThrow('NONSTANDARD_CACHE');
  stores.set(name, media.slice(1));
  const omitted = await indexedChoices(picker, profileId, hashes, 'B2', 60, panel);
  expect(omitted?.has(item.value)).toBe(false);
  stores.set(name, media);
  const removed = await indexedChoices(picker, profileId, hashes, 'B2', 60, panel);
  stores.delete(name);
  open.mockClear();
  expect(await removed!.get(item.value)!.verify!()).toBe(false);
  expect(open).not.toHaveBeenCalled();
  stores.set(name, media);
  const shared = [...directory!.values()].find(row => owners(row.value).length > 1)!;
  const sharedName = install.communityCacheName(owners(shared.value).at(-1)!);
  stores.set(sharedName, stores.get(sharedName)!.slice(1));
  const remaining = await indexedChoices(picker, profileId, hashes, 'B2', 60, panel);
  expect(await remaining!.get(shared.value)!.verify!()).toBe(true);
});

it.each([
  ['B2', 17, 123456789, false], ['B2', 17, 99, true], ['C1', 2, 1, false], ['C2', 1, 123456789, false],
] as const)('matches the full %s draw including both recordings, answers and credits', async (point, packSeed, seed, ranked) => {
  const long = point !== 'B2';
  const hashes = await populate(long);
  const interests = ranked ? ['science' as const, 'travel' as const] : [];
  const preferences = { listening: point, interests, step: 4, completed: true };
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint32Array([packSeed, seed]));
  const expected = await prepareCorpusPractice({ locale: 'en', profileId, preferences, online: false, skill: 'listening', history: [], records: [] });
  const maxSeconds = startingBounds[point].seconds[1];
  const get = vi.spyOn(communityPacks, 'get');
  const result = await indexedListening(index, hashes, { ...input, point, packSeed, seed, interests, maxSeconds });
  expect(result?.lesson).toBeDefined();
  if (!long && !ranked) expect(get.mock.calls.length).toBeLessThan(hashes.length);
  if (long) expect(result!.lesson.materials.every(material => material.audio!.duration > 91)).toBe(true);
  expect(organizePractice(result!.lesson, result!.banks, automaticQuestionKinds(seed))).toEqual(expected.lesson);
  const labels = await indexedChoices(picker, profileId, hashes, point, maxSeconds);
  const full = await practiceMaterials(profileId, 'listening', preferences);
  expect([...labels!.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'))).toEqual(full);
});

it('does not scan unrelated banks or relax spacing when a requested table cannot be used', async () => {
  const hashes = await populate(false);
  const preferences = { listening: 'B2' as const, interests: [], step: 4, completed: true };
  const request = { locale: 'en' as const, profileId, preferences, online: false, skill: 'listening' as const, history: [], records: [] };
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint32Array([17, 100]));
  const draw = vi.fn((options: Parameters<typeof indexedListening>[2]) => indexedListening(index, hashes, options));
  const plan = Promise.resolve({ draw: Promise.resolve(draw), starter: undefined });
  const get = vi.spyOn(communityPacks, 'get');
  const single = await prepareCorpusPractice({ ...request, selection: { kinds: ['table'], topics: [], materials: [] } }, plan);
  expect(single.lesson).toBeUndefined();
  expect(draw).toHaveBeenCalledOnce();
  expect(get.mock.calls.length).toBeLessThan(hashes.length);
  const multiple = await prepareCorpusPractice({ ...request, selection: { kinds: ['table', 'completion'], topics: [], materials: [] } }, plan);
  expect(multiple.lesson).toBeDefined();
  expect(multiple.lesson!.materials.every(material => material.questions.every(question => 'kind' in question &&
    (question.kind === 'completion' || question.kind === 'table')))).toBe(true);
});

it('never selects an unowned, modified or incomplete bank from a hint alone', async () => {
  const hashes = await populate(false);
  const result = await indexedListening(index, hashes, input);
  const hash = lessonPackageIds(result!.lesson)[0];
  expect(await indexedListening(index, hashes, { ...input, profileId: 'no-owner' })).toBeUndefined();
  const files = stores.get(install.communityCacheName(hash))!;
  const marker = files.shift()!;
  expect(await indexedListening(index, hashes, input)).toBeUndefined();
  const available = await indexedChoices(picker, profileId, [hash], 'B2', 60);
  expect(available?.size).toBe(0);
  files.unshift(marker);
  const owner = structuredClone(rows.get(hash)!);
  owner.spoken!.records[0].title += ' (modified)';
  await communityPacks.put(owner);
  expect(await indexedListening(index, hashes, input)).toBeUndefined();
  await communityPacks.put({ ...owner, state: 'staged' });
  expect((await practiceInventory(profileId)).hashes).not.toContain(hash);
});

it('merges verified imports in owner order without reviewing all public listening packs', async () => {
  const ordinary = await populate(false);
  const hashes = await populate(true);
  const imported = [ordinary[1], hashes.find(hash => picker[hash]!.long)!];
  const known = Object.fromEntries(hashes.filter(hash => !imported.includes(hash)).map(hash => [hash, 'listening']));
  const original = JSON.stringify(picker);
  const expected = await indexedChoices(picker, profileId, hashes, 'C1', 75);
  const sources = (await listeningSources(profileId, hashes, known))!;
  const review = vi.spyOn(corpora, 'verifiedSpokenCorpora');
  const options = { imports: sources.imports, pageSize: 80 };
  const actual = await indexedChoices(picker, profileId, sources.hashes, 'C1', 75, options);
  expect([...actual!]).toEqual([...expected!]);
  expect(review).toHaveBeenCalledOnce();
  expect(review.mock.calls[0][0].map(row => row.hash)).toEqual(imported.sort());
  expect(JSON.stringify(picker)).toBe(original);
  expect(await indexedChoices(picker, 'other-profile', sources.hashes, 'C1', 75, options)).toBeUndefined();
  await communityPacks.update([profileId, imported[0]], { state: 'staged' });
  expect(await listeningSources(profileId, hashes, known)).toBeUndefined();
});

it('keeps imported projections private to the draw and handles unrelated non-listening packages', async () => {
  const hashes = await populate(false);
  const expected = await indexedListening(index, hashes, input);
  const local = { ...index, banks: index.banks.filter(row => row[0] !== hashes[0]) };
  const snapshot = JSON.stringify(local);
  const extra = 'f'.repeat(64);
  await communityPacks.put({ profileId, id: 'local', hash: extra, state: 'ready', installedAt: '2026-12-26T01:00:00Z', lessons: [], sources: [] });
  const result = await indexedListening(local, [...hashes, extra], input);
  expect(result?.lesson).toEqual(expected!.lesson);
  expect(JSON.stringify(local)).toBe(snapshot);
  const known = Object.fromEntries(hashes.map(hash => [hash, 'listening']));
  expect(await publicListeningHashes(profileId, [...hashes, extra], known)).toEqual(hashes);
  expect(await publicListeningHashes('another-profile', [...hashes, extra], known)).toBeUndefined();
  await communityPacks.update([profileId, extra], { lessons: [result!.lesson] });
  expect(await publicListeningHashes(profileId, [...hashes, extra], known)).toBeUndefined();
  const hybrid = await listeningSources(profileId, [...hashes, extra], known);
  expect(hybrid?.hashes).toEqual(hashes);
  expect(hybrid?.imports.map(pack => pack.hash)).toEqual([extra]);
  await communityPacks.update([profileId, extra], { lessons: [], spoken: rows.get(hashes[0])!.spoken });
  expect(await publicListeningHashes(profileId, [...hashes, extra], known)).toBeUndefined();
});

it('keeps imported lessons and stops after finding one complete site source for the catalogue', async () => {
  const hashes = await populate(false);
  const result = await indexedListening(index, hashes, input);
  const absent = install.communityCacheName(hashes[0]);
  stores.delete(absent);
  const check = vi.spyOn(install, 'communityPackageReady');
  expect(await cataloguePacks(profileId, false)).toEqual([]);
  expect(check).not.toHaveBeenCalled();
  const custom = 'e'.repeat(64);
  await communityPacks.put({ profileId, id: 'lesson', hash: custom, state: 'ready', lessons: [result!.lesson],
    installedAt: '2026-12-26T01:00:00Z', sources: [] });
  const media = result!.lesson.materials.map(material => material.audio!.src);
  stores.set(install.communityCacheName(custom), [install.communityMarker(custom), ...media].map(path => ({ url: origin + path })));
  const catalogue = await cataloguePacks(profileId, false);
  expect(catalogue.flatMap(pack => pack.lessons)).toEqual([result!.lesson]);
  expect(catalogue.filter(pack => pack.spoken).map(pack => pack.hash)).toEqual([hashes[1]]);
  expect(check.mock.calls.length).toBeLessThan(hashes.length);
  expect(await cataloguePacks('no-owner', true)).toEqual([]);
});

it('checks the early recordings before staging and never marks a truncated archive as installed', async () => {
  const entry = entries.find(row => row.id === 'listening-travel-5aa64a886921')!;
  const original = readFileSync('public' + entry.path);
  let corrupt = true;
  vi.stubGlobal('fetch', vi.fn(async (path: string, options: RequestInit) => {
    if (assets.has(path)) return new Response(new Uint8Array(assets.get(path)!));
    const priority = new Headers(options.headers).get(priorityHeader)!;
    expect(path).toBe('/api/listening-stream/' + entry.id + '.zip');
    expect(options.credentials).toBe('omit');
    const pieces = listeningRanges(priority, original.length)!.first.map(([a, b]) => original.subarray(a, b));
    const data = Buffer.concat(pieces);
    if (corrupt) data.fill(0);
    return new Response(data, { headers: { [priorityHeader]: priority } });
  }));
  vi.spyOn(install, 'checkRecording').mockResolvedValue();
  const start = (await listeningStart(manifest, entry, profileId))!;
  const lesson = spokenCorpusLesson(start.spoken, empty, input.seed, 60, 'B2', [], undefined, undefined, [start.spoken])!;
  await expect(start.prepare(lesson)).rejects.toBeDefined();
  expect(await communityPacks.where('profileId').equals(profileId).count()).toBe(0);
  corrupt = false;
  expect(await start.prepare(lesson)).toBe(true);
  await pendingListening(profileId);
  const owner = (await communityPacks.get([profileId, entry.sha256]))!;
  expect(owner.state).toBe('staged');
  expect(await installedSourcePacks(profileId)).toEqual(new Set());
  expect(await sourcePackInventory(profileId)).toEqual({stored:new Set([entry.id]),installed:new Set()});
  expect(await sourcePackInventory('another-profile')).toEqual({stored:new Set(),installed:new Set()});
  expect(Object.keys(owner.preview!.recordings)).toHaveLength(2);
  for (const material of lesson.materials) expect((await stagedRecording(owner, material.audio!)).type).toBe('audio/mpeg');
  await expect(stagedRecording(owner, { ...lesson.materials[0].audio!, sha256: '0'.repeat(64) })).rejects.toThrow('MISSING_MEDIA');
});

it('does not revive a removed preview or replace another tab’s exercise with a late download', async () => {
  const { sha256: hash, id } = entries[0];
  const pack = { hash, id, media: {}, lessons: [], sources: [], dictionary: [] };
  vi.stubGlobal('navigator', { ...navigator, serviceWorker: { ready: Promise.resolve({ active: { state: 'activated' } }) } });
  const late = () => install.installCommunityPack(pack, profileId, undefined, { previewToken: 'stale' });
  await expect(late()).rejects.toThrow('PREVIEW_REMOVED');
  expect(await communityPacks.get([profileId, hash])).toBeUndefined();
  await communityPacks.put({ profileId, hash, id, lessons: [], sources: [], state: 'staged',
    preview: { token: 'other', recordings: {} }, installedAt: '2026-12-26T01:00:00Z' });
  await expect(late()).rejects.toThrow('PREVIEW_REMOVED');
  expect((await communityPacks.get([profileId, hash]))?.preview?.token).toBe('other');
  expect(stores.size).toBe(0);
});
