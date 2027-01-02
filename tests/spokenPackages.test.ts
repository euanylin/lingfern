import { readSourcePackFixture } from './fixtures/source-pack-regression';
import { afterEach, expect, it, vi } from 'vitest';
import { inspectCommunityPack } from '../src/data/communityPack';
import { spokenApplications, spokenCorpusLesson, spokenCorpusSchema } from '../src/core/spokenCorpus';
import { spokenConditionPrompt } from '../src/core/spokenCondition';
import { corpusOperation } from '../src/core/corpusPractice';
import { lessonPackageIds, lessonSchema, materialPackageId, score } from '../src/shared/content';
import { communityLessonReady, communityCacheName, communityMarker } from '../src/data/communityInstall';
import { communityPacks, createSession, profiles, sessions } from '../src/data/db';
import { exportBackup, inspectBackup, importBackup } from '../src/data/backup';

afterEach(() => vi.unstubAllGlobals());

it('plays an installed recording directly when service worker access is denied', async ({ onTestFinished }) => {
  const { exerciseRecording } = await import('../src/data/exerciseRecording');
  const { sha256Hex } = await import('../src/shared/digest');
  const profileId = 'blocked-worker', hash = 'a'.repeat(64), src = '/audio/community-' + hash + '/sample.mp3';
  const audio = { src, sha256: await sha256Hex('sample'), duration: 1, author: 'Synthetic', sourceUrl: 'https://example.org', license: 'Synthetic' };
  const material = { id: 'sample', rootId: 'sample', title: 'Sample', blocks: [], questions: [], audio };
  await communityPacks.put({ profileId, hash, id: 'sample', lessons: [], sources: [], state: 'ready', installedAt: new Date().toISOString() });
  onTestFinished(() => communityPacks.delete([profileId, hash]));
  vi.stubGlobal('navigator', { get serviceWorker() { throw new DOMException('Storage denied', 'SecurityError'); } });
  vi.stubGlobal('caches', { match: async (path: string, options: MultiCacheQueryOptions) => {
    if (options.cacheName !== communityCacheName(hash)) return;
    if (path === communityMarker(hash)) return new Response('ready');
    if (path === src) return new Response('sample', { headers: { 'Content-Type': 'audio/mpeg' } });
  } });
  expect(await (await exerciseRecording(profileId, hash, material))?.text()).toBe('sample');
  expect(await exerciseRecording('other', hash, material)).toBeUndefined();
});

it('skips clip IDs already used by the teaching recording across listening packages', () => {
  function pack(index: number, key: string) {
    const id = 'lingfern-dialogue-' + index, url = 'https://lingfern.com/corpus/' + id;
    const hash = String(index).repeat(64);
    const text = 'The old library in town has a collection of books about the history of England. '
      + 'We went to the old library this morning and found a book about a family that made beautiful ' + (index === 3 ? 'coats.' : 'shoes.');
    return spokenCorpusSchema.parse({ version: 1, communityPackageId: hash, records: [{
      id, rootId: id, title: 'Library ' + index, authors: ['Synthetic'], originalUrl: url, downloadUrl: url,
      acquiredAt: '2026-01-01T00:00:00.000Z', language: 'en', licence: 'Synthetic', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      attribution: 'Synthetic', sourceHash: hash, reviewStatus: 'draft', permissionReview: 'test', editorialReview: 'pending', processing: 'synthetic',
      clips: [{ id: key.repeat(64), text, wordCount: text.split(/\s+/).length, reviewStatus: 'pending', qualityFlags: [], processing: 'Synthetic',
        audioSourceId: 'recording-' + index, credit: { attribution: 'Synthetic', license: 'Synthetic', sourceUrl: url },
        audio: { src: `/audio/community-${hash}/clip.mp3`, sha256: hash, duration: 20, author: 'Synthetic', sourceUrl: url, license: 'Synthetic' },
        segments: [{ start: 0, end: text.length, text, audioStart: .15, audioEnd: 19.8 }] }],
    }] });
  }
  const first = pack(1, 'a'), copy = pack(2, 'a'), fresh = pack(3, 'b');
  const draw = (...others: typeof first[]) => spokenCorpusLesson(first, new Set(), 1, 35, 'B1', [], 'completion', undefined, others, false);
  expect(draw(copy)).toBeUndefined();
  expect(draw(copy, fresh)?.materials.map(m => m.rootId)).toEqual([first.records[0].rootId, fresh.records[0].rootId]);
});

async function actualPractice() {
  const primary = await inspectCommunityPack(readSourcePackFixture('wikipedia-listening-010'));
  const application = await inspectCommunityPack(readSourcePackFixture('wikipedia-listening-005'));
  const lesson = spokenCorpusLesson(primary.spoken!, new Set(), 0, 91, 'C2', [], 'evidence', `evidence:${spokenConditionPrompt}`, [application.spoken!])!;
  return { primary, application, lesson };
}

it('reuses application checks within a draw without changing prompts, answers, credits or exclusions', async () => {
  const { primary, application } = await actualPractice();
  const banks = [primary.spoken!, application.spoken!];
  const exposed = banks[0].records[0].clips[0].id;
  for (const [seed, focus] of [[0, 'evidence'], [907, 'completion'], [50503, undefined]] as const) {
    for (const seen of [new Set<string>(), new Set([exposed])]) {
      const scan = spokenApplications();
      for (const bank of banks) {
        const args = [bank, seen, seed, 91, 'C2', ['science'] as ['science'], focus, undefined, banks, true] as const;
        const fresh = spokenCorpusLesson(...args);
        expect(spokenCorpusLesson(...args, scan)).toEqual(fresh);
      }
    }
  }
});

it('retains two actual package owners and the taught operation, rejecting forged ownership and exposed application', async () => {
  const { primary, application, lesson } = await actualPractice();
  expect(lessonPackageIds(lesson)).toEqual([primary.hash, application.hash]);
  expect(new Set(lesson.materials.map(material => material.rootId)).size).toBe(2);
  for (const material of lesson.materials) {
    expect(material.audio!.src).toContain(`/community-${materialPackageId(lesson, material)}/`);
    expect(corpusOperation(material.questions[0])).toBe(`evidence:${spokenConditionPrompt}`);
    const question = material.questions[0];
    if (!('kind' in question) || question.kind !== 'evidence') throw new Error('Expected condition evidence');
    expect(score(question, question.accepted[0]).correct).toBe(true);
    expect(score(question, (question.accepted[0] + 1) % 3).correct).toBe(false);
    expect(score(material.questions[1], 'My interpretation.').correct).toBeNull();
  }
  const forged = structuredClone(lesson);
  forged.materials[1].communityPackageId = primary.hash;
  expect(lessonSchema.safeParse(forged).success).toBe(false);
  const undeclared = structuredClone(lesson);
  delete undeclared.materials[1].communityPackageId;
  expect(lessonSchema.safeParse(undeclared).success).toBe(false);
  const wrongPrimary = structuredClone(lesson);
  wrongPrimary.materials[0].communityPackageId = application.hash;
  expect(lessonSchema.safeParse(wrongPrimary).success).toBe(false);
  const approved = { ...lesson, reviewStatus: 'approved' };
  expect(lessonSchema.safeParse(approved).success).toBe(false);
  const seen = new Set([lesson.materials[1].id.slice(7)]);
  const fallback = spokenCorpusLesson(primary.spoken!, seen, 0, 91, 'C2', [], 'evidence', `evidence:${spokenConditionPrompt}`, [application.spoken!])!;
  expect(fallback.materials.some(material => material.id === lesson.materials[1].id)).toBe(false);
  expect(lessonPackageIds(fallback)).toEqual([primary.hash, application.hash]);
  expect([lesson.materials[1].title, fallback.materials[1].title].sort()).toEqual(['Colocation centre', 'Cookie Clicker']);
  expect(corpusOperation(fallback.materials[1].questions[0])).toBe(`evidence:${spokenConditionPrompt}`);
  seen.add(fallback.materials[1].id.slice(7));
  const exhausted = spokenCorpusLesson(primary.spoken!, seen, 0, 91, 'C2', [], 'evidence', `evidence:${spokenConditionPrompt}`, [application.spoken!]);
  expect(exhausted).toBeUndefined();
});

it('blocks missing and corrupted second media without storing a session, and restores exact two-owner snapshots', async () => {
  const { primary, application, lesson } = await actualPractice();
  const profileId = 'multiple-source-package-test';
  await profiles.put({ id: profileId, name: 'Isolated test', createdAt: new Date().toISOString() });
  const files = new Map<string, Map<string, Response>>();
  const cacheApi = { has: async (name: string) => files.has(name), open: async (name: string) => ({ match: async (path: string) => files.get(name)?.get(path)?.clone() }) };
  vi.stubGlobal('window', { caches: cacheApi }); vi.stubGlobal('caches', cacheApi);
  for (const pack of [primary, application]) {
    await communityPacks.put({ profileId, hash: pack.hash, id: pack.id, lessons: pack.lessons, sources: pack.sources, spoken: pack.spoken, state: 'ready', installedAt: new Date().toISOString() });
    files.set(communityCacheName(pack.hash), new Map([[communityMarker(pack.hash), new Response('ready')]]));
  }
  const addAudio = (index: number) => {
    const material = lesson.materials[index], hash = materialPackageId(lesson, material)!;
    const pack = hash === primary.hash ? primary : application;
    files.get(communityCacheName(hash))!.set(material.audio!.src, new Response(new Uint8Array(pack.media[material.audio!.src.split('/').at(-1)!]), { headers: { 'Content-Type': 'audio/mpeg' } }));
  };
  addAudio(0);
  expect(await communityLessonReady(lesson, profileId)).toBe(false);
  await expect(createSession(lesson, profileId)).rejects.toThrow('MISSING_MEDIA');
  expect(await sessions.where('profileId').equals(profileId).count()).toBe(0);
  const second = lesson.materials[1];
  files.get(communityCacheName(application.hash))!.set(second.audio!.src, new Response('corrupt', { headers: { 'Content-Type': 'audio/mpeg' } }));
  await expect(createSession(lesson, profileId)).rejects.toThrow('MISSING_MEDIA');
  addAudio(1);
  expect(await communityLessonReady(lesson, profileId)).toBe(true);
  const original = await createSession(lesson, profileId);
  const restoredProfile = await importBackup(await inspectBackup(await exportBackup(profileId)));
  const restored = await sessions.where('profileId').equals(restoredProfile).first();
  expect(restored?.lesson).toEqual(original.lesson);
  expect(restored?.contentHash).toBe(original.contentHash);
  expect(restored?.itemHashes).toEqual(original.itemHashes);
  expect(lessonPackageIds(restored!.lesson)).toEqual([primary.hash, application.hash]);
  expect(await communityPacks.where('profileId').equals(restoredProfile).count()).toBe(0);
});

it('parses a real singleton topic bank without inventing a second root, then transfers through an actual installed peer', async () => {
  const { primary, application, lesson: original } = await actualPractice();
  const root = primary.spoken!.records.find(record => record.rootId === original.materials[0].rootId)!;
  const singleton = spokenCorpusSchema.parse({ ...primary.spoken!, records: [root] });
  expect(singleton.records).toHaveLength(1);
  expect(spokenCorpusLesson(singleton, new Set(), 0, 91, 'C2', [], 'evidence', `evidence:${spokenConditionPrompt}`)).toBeUndefined();
  const lesson = spokenCorpusLesson(singleton, new Set(), 0, 91, 'C2', [], 'evidence', `evidence:${spokenConditionPrompt}`, [application.spoken!])!;
  expect(lesson).toBeDefined();
  expect(new Set(lesson.materials.map(material => material.rootId)).size).toBe(2);
  expect(lesson.materials[0].rootId).toBe(root.rootId);
  expect(lessonPackageIds(lesson)).toEqual([primary.hash, application.hash]);
  expect(lesson.materials.every(material => corpusOperation(material.questions[0]) === `evidence:${spokenConditionPrompt}`)).toBe(true);
});

it('requires both FLEURS transcript and recording licences with the source attribution notice', async () => {
  const { readFileSync } = await import('node:fs');
  const { sourcePacks } = await import('../src/data/sourcePacks');
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import('fflate');
  const entry = sourcePacks.find(pack => pack.skill === 'listening' && pack.sourceFamilies.includes('fleurs'))!;
  const bytes = new Uint8Array(readFileSync('public' + entry.path));
  const original = await inspectCommunityPack(bytes);
  expect(original.spoken!.records.some(record => record.id.startsWith('fleurs-'))).toBe(true);
  for (const name of ['fleurs-CC-BY-4.0.txt', 'fleurs-CC-BY-SA-4.0.txt', 'fleurs-NOTICE.md']) {
    const files = unzipSync(bytes);
    expect(files[name].length).toBeGreaterThan(0);
    const manifest = JSON.parse(strFromU8(files['manifest.json']));
    delete files[name]; delete manifest.files[name];
    files['manifest.json'] = strToU8(JSON.stringify(manifest));
    await expect(inspectCommunityPack(zipSync(files))).rejects.toThrow();
  }
});

it('saves and restores a real newly installed sentence practice and test entirely offline', { timeout: 15_000 }, async () => {
  const { readFileSync } = await import('node:fs');
  const { sourcePacks } = await import('../src/data/sourcePacks');
  const { asTestLesson, questions } = await import('../src/shared/content');
  const { claimSession, submit, recordPlayback, advance, attempts } = await import('../src/data/db');
  const entries = sourcePacks.filter(pack => pack.skill === 'listening' && pack.sourceFamilies.includes('fleurs'));
  const packs = await Promise.all(entries.map(entry => inspectCommunityPack(new Uint8Array(readFileSync('public' + entry.path)))));
  const primary = packs[0], peers = packs.slice(1).map(pack => pack.spoken!);
  const practice = spokenCorpusLesson(primary.spoken!, new Set(), 0, 91, 'B2', [], 'completion', undefined, peers)!;
  expect(practice).toBeDefined();
  const profileId = 'continued-sentence-offline-regression';
  await profiles.put({ id: profileId, name: 'Isolated regression', createdAt: new Date().toISOString() });
  const files = new Map<string, Map<string, Response>>();
  const caches = { has: async (name: string) => files.has(name), open: async (name: string) => ({ match: async (path: string) => files.get(name)?.get(path)?.clone() }) };
  vi.stubGlobal('window', { caches }); vi.stubGlobal('caches', caches);
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
  for (const pack of packs.filter(pack => lessonPackageIds(practice).includes(pack.hash))) {
    await communityPacks.put({ profileId, hash: pack.hash, id: pack.id, lessons: [], sources: pack.sources, spoken: pack.spoken, state: 'ready', installedAt: new Date().toISOString() });
    const cache = new Map<string, Response>([[communityMarker(pack.hash), new Response('ready')]]);
    for (const material of practice.materials.filter(material => materialPackageId(practice, material) === pack.hash)) cache.set(material.audio!.src, new Response(new Uint8Array(pack.media[material.audio!.src.split('/').at(-1)!])));
    files.set(communityCacheName(pack.hash), cache);
  }
  for (const lesson of [practice, asTestLesson(practice)]) {
    const session = await createSession(lesson, profileId); await claimSession(session.id, 'regression');
    for (const { material, question } of questions(lesson)) {
      const answer = 'criteria' in question ? 'An interpretation supported by the recording.' : 'kind' in question && question.kind === 'completion' ? question.accepted[0] : (() => { throw new Error('Expected source completion'); })();
      if (question.id === material.questions[0].id) await expect(submit(session.id, 'regression', answer)).rejects.toThrow('NO_AUDIO');
      await recordPlayback(session.id, 'regression', question.id, false); await recordPlayback(session.id, 'regression', question.id, true);
      const saved = await submit(session.id, 'regression', answer); expect(saved.correct).toBe('criteria' in question ? null : true);
      expect(await attempts.get(saved.id)).toEqual(saved); await advance(session.id, 'regression');
    }
    expect((await sessions.get(session.id))!.status).toBe('completed');
  }
  const restoredId = await importBackup(await inspectBackup(await exportBackup(profileId)));
  const restored = await sessions.where('profileId').equals(restoredId).toArray();
  expect(restored.map(session => session.lesson.mode ?? 'practice').sort()).toEqual(['practice', 'test']);
  expect(restored.every(session => session.status === 'completed')).toBe(true);
  expect(await attempts.where('profileId').equals(restoredId).count()).toBe(questions(practice).length * 2);
  expect(fetch).not.toHaveBeenCalled();
});

it('plays retained listening snapshots from the matching local edition without changing their owners', async ({ onTestFinished }) => {
  const { readFileSync } = await import('node:fs');
  const { sourcePacks } = await import('../src/data/sourcePacks');
  const { exerciseRecording } = await import('../src/data/exerciseRecording');
  const { default: retained } = await import('../content/corpus/retained-listening-packs.json');
  const { default: registry } = await import('../content/corpus/topic-expansion-short-listening.json');
  const profileId = 'local-reissue', copies = retained.records.filter(row => row.replacementSha256);
  onTestFinished(() => communityPacks.bulkDelete(copies.map(copy => [profileId, copy.replacementSha256!])));
  const stored = new Map<string, Map<string, Response>>();
  const storage = { match: async (path: string, { cacheName }: MultiCacheQueryOptions) => stored.get(cacheName!)?.get(path)?.clone() };
  vi.stubGlobal('window', { caches: storage });
  vi.stubGlobal('caches', storage);
  vi.stubGlobal('navigator', { serviceWorker: { controller: {} } });
  const materials: import('../src/shared/content').Lesson['materials'] = [];
  for (const copy of copies) {
    const entry = sourcePacks.find(row => row.sha256 === copy.replacementSha256)!;
    const pack = await inspectCommunityPack(readFileSync('public' + entry.path));
    const bound = registry.records.find(row => row.audio.previousSha256 && pack.spoken!.records.some(source =>
      source.clips.some(clip => clip.id === row.id)))!;
    const source = pack.spoken!.records.find(row => row.rootId === bound.rootId)!;
    const clip = source.clips.find(row => row.id === bound.id)!;
    const id = 'corpus-' + clip.id;
    const material = { id, sourceId: source.id, communityPackageId: copy.sha256, rootId: source.rootId, title: source.title,
      audio: { ...clip.audio, src: clip.audio.src.replace(pack.hash, copy.sha256), sha256: bound.audio.previousSha256! },
      blocks: [{ id, text: clip.text }], questions: [] };
    materials.push(material);
    await communityPacks.put({ profileId, id: pack.id, hash: pack.hash, state: 'ready', lessons: [], sources: pack.sources,
      spoken: pack.spoken, installedAt: new Date().toISOString() });
    const bytes = new Uint8Array(pack.media[clip.id + '.mp3']);
    stored.set(communityCacheName(pack.hash), new Map([[communityMarker(pack.hash), new Response('ready')],
      [clip.audio.src, new Response(bytes, { headers: { 'Content-Type': 'audio/mpeg' } })]]));
    const blob = await exerciseRecording(profileId, copy.sha256, material);
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(bytes);
    expect(await exerciseRecording('other', copy.sha256, material)).toBeUndefined();
    expect(await exerciseRecording(profileId, copy.sha256, { ...material, blocks: [{ id, text: 'another transcript' }] })).toBeUndefined();
    expect(await exerciseRecording(profileId, copy.sha256, { ...material, audio: { ...material.audio, sha256: clip.audio.sha256 } })).toBeUndefined();
  }
  const { lesson } = await actualPractice();
  const replay = { ...lesson, communityPackageId: materials[0].communityPackageId, materials };
  const before = JSON.stringify(replay);
  const reads = vi.spyOn(communityPacks, 'get');
  try {
    expect(await communityLessonReady({ ...replay, materials: [...materials, ...materials] }, profileId)).toBe(true);
    expect(reads).toHaveBeenCalledTimes(copies.length * 2);
  } finally { reads.mockRestore(); }
  expect(JSON.stringify(replay)).toBe(before);
  const second = copies[1], media = stored.get(communityCacheName(second.replacementSha256!))!;
  media.set(materials[1].audio!.src.replace(second.sha256, second.replacementSha256!), new Response('bad', { headers: { 'Content-Type': 'audio/mpeg' } }));
  expect(await communityLessonReady(replay, profileId)).toBe(false);
});
