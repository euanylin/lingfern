import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, expect, it, vi } from 'vitest';
import picker from 'virtual:reading-materials';
import { db, type Attempt, type Session } from '../src/data/db';
import { corpusSchema } from '../src/core/corpus';
import { listeningSpacingValid, organizePractice } from '../src/core/practiceOrganization';
import { spokenCorpusLesson, spokenCorpusSchema } from '../src/core/spokenCorpus';
import { asTestLesson, score, topicSchema } from '../src/shared/content';
import { practiceSelectionSchema, practiceSelectionMatches, readPracticeSelection } from '../src/shared/practiceSelection';
import { practiceMaterials, prepareCorpusPractice } from '../src/app/prepareCorpusPractice';
import { offlineGroupReady } from '../src/data/offline';
import { loadReadingCorpus } from '../src/data/corpus';
import { loadSpokenCorpora } from '../src/data/spokenCorpora';
import { installSourcePack } from '../src/data/sourcePacks';
import personal from '../public/audio/a2-speech/PERSONAL.json';

vi.mock('../src/data/corpus', () => ({ loadReadingCorpus: vi.fn() }));
vi.mock('../src/data/spokenCorpora', () => ({ loadSpokenCorpora: vi.fn(async () => []) }));
vi.mock('../src/data/sourcePacks', () => ({ installSourcePack: vi.fn(), sourcePacks: [], installedSourcePacks: vi.fn(async () => new Set()) }));
vi.mock('../src/data/offline', () => ({ offlineGroupReady: vi.fn(async () => true) }));

const corpus = corpusSchema.parse(JSON.parse(readFileSync('content/corpus/gutenberg.json', 'utf8')));
const readingRoots = corpus.records.slice(0, 32).map(record => record.rootId);
const base = { locale: 'en' as const, profileId: 'isolated-selection', history: [], records: [], online: false };
beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  vi.mocked(loadReadingCorpus).mockResolvedValue(corpus);
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint32Array([0, 0]));
});

it('reads legacy single choices, rejects duplicate kinds and falls back to an available selected kind', async () => {
  expect(readPracticeSelection('{"kind":"completion","materials":[]}')).toEqual({ topics: [], kinds: ['completion'], materials: [] });
  expect(practiceSelectionSchema.safeParse({ kinds: ['choice', 'choice'], materials: [] }).success).toBe(false);
  expect(practiceSelectionSchema.safeParse({ kind: 'choice', kinds: ['completion'], materials: [] }).success).toBe(false);
  const selection = { topics: [], kinds: ['choice' as const, 'completion' as const], materials: readingRoots };
  const result = await prepareCorpusPractice({ ...base, skill: 'reading', preferences: { reading: 'B2', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson).toBeDefined();
  expect(practiceSelectionMatches(result.lesson!, selection)).toBe(true);
  expect(result.lesson!.materials.flatMap(material => material.questions).some(question => 'gaps' in question || 'kind' in question && question.kind === 'completion')).toBe(true);
});

it('uses only selected reading roots and one requested kind, including additional questions and Test', async () => {
  const choices = await practiceMaterials(base.profileId, 'reading', { reading: 'B2', interests: [], step: 4, completed: true });
  const topics = new Map(__LINGFERN_SOURCE_TOPICS__.map(item => [item.rootId, item]));
  for (const choice of choices) { const source = corpus.records.find(record => record.rootId === choice.value)!; const topic = topics.get(source.rootId); expect(choice.group).toBe(topic?.sourceHash === source.sourceHash ? topic.topic : 'general'); }
  const selection = { topics: [], kinds: ['completion' as const], materials: readingRoots };
  const result = await prepareCorpusPractice({ ...base, skill: 'reading', preferences: { reading: 'B2', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson).toBeDefined();
  expect(practiceSelectionMatches(result.lesson!, selection)).toBe(true);
  expect(new Set(result.lesson!.materials.map(material => material.rootId)).size).toBe(2);
  const test = asTestLesson(result.lesson!);
  expect(practiceSelectionMatches(test, selection)).toBe(true);
  expect(test.materials.map(material => material.id)).toEqual(result.lesson!.materials.map(material => material.id));
  expect(installSourcePack).not.toHaveBeenCalled();
});

it.each([
  { pack: 'listening-business-b78ea7e240a6', topics: { 'voa-article-3673701': 'business', 'voa-article-4017536': 'food' } },
  { pack: 'listening-sport-6ba0be65c8a8', topics: { 'voa-article-5596551': 'sport', 'voa-article-4050334': 'sport' } },
])('groups each reviewed work in $pack only for its matching source hash', async ({ pack, topics }) => {
  const files = unzipSync(readFileSync(`public/source-packs/${pack}.zip`), { filter: file => file.name === 'spoken.json' });
  const bank = spokenCorpusSchema.parse(JSON.parse(strFromU8(files['spoken.json'])));
  const preferences = { listening: 'B2' as const, interests: [], step: 4, completed: true };
  vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([bank]);
  const choices = await practiceMaterials(base.profileId, 'listening', preferences);
  for (const [rootId, topic] of Object.entries(topics)) expect(choices.find(choice => choice.value === rootId)?.group).toBe(topic);
  for (const record of bank.records) record.sourceHash = '0'.repeat(64);
  vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([bank]);
  const updated = await practiceMaterials(base.profileId, 'listening', preferences);
  for (const rootId of Object.keys(topics)) expect(updated.find(choice => choice.value === rootId)?.group).toBe('general');
});

it.each([
  ['A1', ['voa-article-3253185', 'voa-article-3413753'], 'explicit-stated-time'],
  ['A2', ['voa-article-3312239', 'voa-article-3355785'], 'explicit-stated-reason'],
] as const)('finds the inspected choice pair in selected %s books', async (reading, roots, expected) => {
  const { reviewedReading } = await vi.importActual<typeof import('../src/data/corpus')>('../src/data/corpus');
  const source = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/voa.json', 'utf8')));
  vi.mocked(loadReadingCorpus).mockResolvedValue({ ...source, records: await reviewedReading(source.records, 160) });
  const selection = { topics: [], materials: [...roots], kinds: ['choice' as const] };
  const input = { ...base, skill: 'reading' as const, preferences: { reading, interests: [], step: 4, completed: true }, selection };
  for (const seed of [0, 1, 0xffffffff]) {
    vi.mocked(crypto.getRandomValues).mockReturnValue(new Uint32Array([0, seed]));
    const { lesson } = await prepareCorpusPractice(input);
    expect(lesson?.goalId).toBe(expected);
    expect(lesson?.materials.map(material => material.rootId).sort()).toEqual([...roots].sort());
    expect(practiceSelectionMatches(asTestLesson(lesson!), selection)).toBe(true);
  }
  expect((await prepareCorpusPractice({ ...input, previewRoots: new Set([roots[0]]) })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...input, selection: { ...selection, topics: ['sport'] } })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...input, selection: { ...selection, kinds: ['evidence'] } })).lesson).toBeUndefined();
  expect(installSourcePack).not.toHaveBeenCalled();
});

it('retains exact A1 word recordings and A2 same-operation source guards under explicit choices', async () => {
  vi.mocked(loadSpokenCorpora).mockClear();
  const wordSelection = { topics: [], kinds: ['completion' as const], materials: ['ipa-word-cat', 'ipa-word-bed'] };
  const words = await prepareCorpusPractice({ ...base, skill: 'listening', preferences: { listening: 'A1', interests: [], step: 4, completed: true }, selection: wordSelection });
  expect(words.lesson?.goalId).toBe('heard-word-recognition');
  expect(practiceSelectionMatches(words.lesson!, wordSelection)).toBe(true);
  const selection = { topics: [], kinds: ['choice' as const], materials: personal.need.map(source => source.rootId) };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences: { listening: 'A2', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson?.goalId).toBe('heard-stated-need');
  expect(loadSpokenCorpora).not.toHaveBeenCalled();
  expect(practiceSelectionMatches(result.lesson!, selection)).toBe(true);
  expect(new Set(result.lesson!.materials.map(material => material.rootId)).size).toBe(2);
});

it('checks installed banks once for mixed short selections and rejects a missing recording', async () => {
  vi.mocked(loadSpokenCorpora).mockClear();
  const selection = { topics: [], kinds: [], materials: [...personal.need.map(source => source.rootId), 'removed'] };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences: { listening: 'A2', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson).toBeUndefined();
  expect(loadSpokenCorpora).toHaveBeenCalledTimes(1);
  expect(installSourcePack).not.toHaveBeenCalled();
});

it('does not substitute unavailable, exhausted, or incompatible selected materials', async () => {
  const preferences = { listening: 'A1' as const, interests: [], step: 4, completed: true };
  for (const selection of [{ topics: [], kinds: [], materials: ['removed', 'ipa-word-cat', 'ipa-word-bed'] }, { topics: [], kinds: ['table' as const], materials: ['ipa-word-cat', 'ipa-word-bed'] }]) expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection })).lesson).toBeUndefined();
  expect(practiceSelectionSchema.safeParse({ materials: Array.from({ length: 33 }, (_, index) => `root-${index}`) }).success).toBe(false);
  const choices = await practiceMaterials(base.profileId, 'listening', preferences);
  expect(choices.some(item => item.value === 'ipa-word-cat')).toBe(true);
  expect(choices.every(item => item.value.startsWith('ipa-word-'))).toBe(true);
  expect(choices.every(item => practiceSelectionSchema.safeParse({ materials: [item.value] }).success)).toBe(true);
});

it('migrates single saved topics without accepting duplicate, conflicting or unknown topics', () => {
  expect(readPracticeSelection('{"topic":"science","kind":"choice","materials":[]}')).toEqual({ topics: ['science'], kinds: ['choice'], materials: [] });
  // Older selections may predate the material filter entirely.
  expect(readPracticeSelection('{"topic":"science","kind":"choice"}')).toEqual({ topics: ['science'], kinds: ['choice'], materials: [] });
  expect(readPracticeSelection(undefined)).toEqual({ topics: [], kinds: [], materials: [] });
  expect(practiceSelectionSchema.parse({ topics: topicSchema.options, materials: [] }).topics).toEqual(topicSchema.options);
  for (const value of [{ topics: ['science', 'science'] }, { topic: 'science', topics: ['culture'] }, { topics: ['unknown'] }, { topics: 'science' }]) expect(practiceSelectionSchema.safeParse({ ...value, materials: [] }).success).toBe(false);
});

it('accepts any chosen topic and retains A1 daily-life practice when other chosen topics have no material', async () => {
  const selection = { topics: ['science' as const, 'daily-life' as const], kinds: ['completion' as const], materials: ['ipa-word-cat', 'ipa-word-bed'] };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences: { listening: 'A1', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson?.goalId).toBe('heard-word-recognition');
  expect(practiceSelectionMatches(result.lesson!, selection)).toBe(true);
  expect(practiceSelectionMatches(asTestLesson(result.lesson!), selection)).toBe(true);
  expect(practiceSelectionMatches(result.lesson!, { ...selection, topics: ['science', 'travel'] })).toBe(false);
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences: { listening: 'A1', interests: [], step: 4, completed: true }, selection: { ...selection, topics: ['science', 'travel'] } })).lesson).toBeUndefined();
});

it('generates combined topic and kind choices and matches untagged saved material by its actual text', async () => {
  const selection = { topics: ['science' as const, 'daily-life' as const], kinds: ['completion' as const], materials: [] };
  const result = await prepareCorpusPractice({ ...base, skill: 'reading', preferences: { reading: 'B2', interests: [], step: 4, completed: true }, selection });
  expect(result.lesson).toBeDefined();
  expect(practiceSelectionMatches(result.lesson!, selection)).toBe(true);
  const saved = structuredClone(result.lesson!); delete saved.themes;
  expect(practiceSelectionMatches(saved, selection)).toBe(true);
  expect(practiceSelectionMatches({ ...saved, materials: saved.materials.map(material => ({ ...material, title: 'A neutral heading', blocks: material.blocks.map(block => ({ ...block, text: 'No selected subject appears here.' })) })) }, selection)).toBe(false);
});

it('keeps both automatic and material-filtered reading objective on the ordinary seed branch', async () => {
  const random = vi.spyOn(crypto, 'getRandomValues');
  try {
    for (const selection of [undefined, { topics: [], kinds: [], materials: readingRoots }]) {
      let found = false;
      for (let offset = 0; offset < 10 && !found; offset++) {
        random.mockReturnValue(new Uint32Array([0, 65536 + offset]));
        const result = await prepareCorpusPractice({ ...base, skill: 'reading', preferences: { reading: 'B2', interests: [], step: 4, completed: true }, selection });
        if (!result.lesson) continue;
        expect(result.lesson.materials.flatMap(material => material.questions).every(question => !('criteria' in question))).toBe(true); found = true;
      }
      expect(found).toBe(true);
    }
  } finally { random.mockRestore(); }
});


it('reuses validated reading for availability and generation, then sees removals on the next start', async () => {
  vi.mocked(loadReadingCorpus).mockClear();
  const selection = { topics: [], kinds: ['completion' as const], materials: readingRoots };
  const preferences = { reading: 'B2' as const, interests: [], step: 4, completed: true };
  const result = await prepareCorpusPractice({ ...base, skill: 'reading', preferences, selection });
  expect(result.lesson).toBeDefined();
  expect(loadReadingCorpus).toHaveBeenCalledTimes(1);
  const paths = new Set(picker.rows.filter(([root]) => readingRoots.includes(root)).map(row => picker.files[row[3]].path));
  expect(paths.size).toBeGreaterThan(0);
  expect(loadReadingCorpus).toHaveBeenCalledWith(base.profileId, expect.any(Number), paths, false);
  vi.mocked(loadReadingCorpus).mockResolvedValue({ version: 1, failures: [], records: [] });
  expect((await prepareCorpusPractice({ ...base, skill: 'reading', preferences, selection })).lesson).toBeUndefined();
  expect(loadReadingCorpus).toHaveBeenCalledTimes(2);
});

it('checks each offline audio group once across availability and selected-source generation', async () => {
  vi.mocked(offlineGroupReady).mockClear();
  vi.mocked(loadSpokenCorpora).mockClear();
  const preferences = { listening: 'A2' as const, interests: [], step: 4, completed: true };
  const selection = { topics: [], kinds: ['choice' as const], materials: personal.need.map(source => source.rootId) };
  const result = await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection });
  expect(result.lesson?.goalId).toBe('heard-stated-need');
  expect(loadSpokenCorpora).not.toHaveBeenCalled();
  expect(offlineGroupReady).toHaveBeenCalledTimes(1);
  expect(offlineGroupReady).toHaveBeenCalledWith('audio-a2');
  vi.mocked(offlineGroupReady).mockResolvedValueOnce(false);
  expect((await prepareCorpusPractice({ ...base, skill: 'listening', preferences, selection })).lesson).toBeUndefined();
  expect(offlineGroupReady).toHaveBeenCalledTimes(2);
});

it.each(['A2', 'B1'] as const)('can use only the installed %s short recordings for every automatic draw', async listening => {
  const preferences = { listening, interests: [], step: 4, completed: true };
  const input = { ...base, skill: 'listening' as const, preferences };
  vi.mocked(loadSpokenCorpora).mockResolvedValue([]);
  vi.mocked(offlineGroupReady).mockClear();
  const goals = new Set<string>();
  for (let seed = 0; seed < 12; seed++) {
    vi.mocked(crypto.getRandomValues).mockReturnValue(new Uint32Array([214, seed]));
    const { lesson, downloadFailed } = await prepareCorpusPractice(input);
    expect(downloadFailed).toBe(false);
    expect(lesson?.materials.every(material => material.audio?.src.startsWith('/audio/'))).toBe(true);
    expect(new Set(lesson!.materials.map(material => material.rootId)).size).toBe(2);
    goals.add(lesson!.goalId);
    expect(offlineGroupReady).toHaveBeenCalledTimes(seed + 1);
    expect(offlineGroupReady).toHaveBeenLastCalledWith('audio-' + listening.toLowerCase());
  }
  expect(goals.size).toBeGreaterThan(1);
  vi.mocked(offlineGroupReady).mockResolvedValueOnce(false);
  expect((await prepareCorpusPractice(input)).lesson).toBeUndefined();
  expect(installSourcePack).not.toHaveBeenCalled();
});

it('retries an exhausted short group without reusing the reading half of a combined draw or changing a selection', async () => {
  const preferences = { listening: 'A2' as const, interests: [], step: 4, completed: true };
  const previewRoots = new Set(personal.need.map(source => source.rootId));
  const input = { ...base, skill: 'listening' as const, preferences, previewRoots };
  vi.mocked(crypto.getRandomValues).mockReturnValue(new Uint32Array([214, 5]));
  const { lesson } = await prepareCorpusPractice(input);
  expect(lesson?.materials.every(material => !previewRoots.has(material.rootId))).toBe(true);
  expect(lesson?.goalId).not.toBe('heard-stated-need');
  const selection = { topics: [], kinds: [], materials: [...previewRoots] };
  expect((await prepareCorpusPractice({ ...input, selection })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...input, topic: 'sport' })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...input, selection: { topics: [], materials: [], kinds: ['table'] } })).lesson).toBeUndefined();
});

it('uses the built-in A1 sentences offline when a book draw is empty, keeping explicit topics and kinds', async () => {
  const input = { ...base, skill: 'reading' as const, preferences: { reading: 'A1' as const, interests: [], step: 4, completed: true } };
  vi.mocked(loadReadingCorpus).mockResolvedValue({ version: 1, records: [], failures: [] });
  expect((await prepareCorpusPractice(input)).lesson?.goalId).toBe('stated-polarity-verification');
  expect(vi.mocked(loadReadingCorpus).mock.lastCall?.[3]).toBe(false);
  expect((await prepareCorpusPractice({ ...input, topic: 'science' })).lesson).toBeUndefined();
  expect((await prepareCorpusPractice({ ...input, selection: { topics: [], kinds: ['completion'], materials: [] } })).lesson).toBeUndefined();
  expect(installSourcePack).not.toHaveBeenCalled();
});

it('checks the browser connection again when the second half of a combined draw starts', async () => {
  const preferences = { listening: 'B1' as const, interests: [], step: 4, completed: true };
  vi.stubGlobal('navigator', { onLine: false });
  try {
    vi.mocked(offlineGroupReady).mockResolvedValueOnce(false);
    vi.mocked(crypto.getRandomValues).mockReturnValue(new Uint32Array([214, 7]));
    expect((await prepareCorpusPractice({ ...base, online: true, skill: 'listening', preferences })).lesson).toBeUndefined();
    expect(installSourcePack).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('retries failed reading resources on a new operation instead of retaining a rejected snapshot', async () => {
  vi.mocked(loadReadingCorpus).mockClear();
  vi.mocked(loadReadingCorpus).mockRejectedValueOnce(new Error('CORPUS_INTEGRITY'));
  const input = { ...base, skill: 'reading' as const, selection: { topics: [], kinds: ['completion' as const], materials: readingRoots } };
  await expect(prepareCorpusPractice(input)).rejects.toThrow('CORPUS_INTEGRITY');
  expect((await prepareCorpusPractice(input)).lesson).toBeDefined();
  expect(loadReadingCorpus).toHaveBeenCalledTimes(2);
});

it.each(['reading', 'listening'] as const)('loads %s once when several requested kinds are exhausted', async skill => {
  vi.mocked(loadReadingCorpus).mockResolvedValue({ version: 1, failures: [], records: [] }).mockClear();
  vi.mocked(loadSpokenCorpora).mockResolvedValue([]).mockClear();
  const result = await prepareCorpusPractice({ ...base, skill, preferences: { reading: 'B2', listening: 'B2', interests: [], step: 4, completed: true }, selection: { topics: [], materials: [], kinds: ['table', 'matching'] } });
  expect(result.lesson).toBeUndefined();
  expect(skill === 'reading' ? loadReadingCorpus : loadSpokenCorpora).toHaveBeenCalledTimes(1);
});

it('preserves paced year tables or regenerates matching completion guidance without a spurious retry', async () => {
  const bank = (path: string, ...ids: string[]) => {
    const bytes = readFileSync(path), hash = createHash('sha256').update(bytes).digest('hex');
    const files = unzipSync(bytes, { filter: file => file.name === 'spoken.json' });
    const data = spokenCorpusSchema.parse(JSON.parse(strFromU8(files['spoken.json'])));
    const records = data.records.map(record => ({ ...record, clips: record.clips.filter(clip => ids.some(id => clip.id.startsWith(id)))
      .map(clip => ({ ...clip, audio: { ...clip.audio, src: '/audio/community-' + hash + '/' + clip.audio.src.split('/').at(-1) } })) })).filter(record => record.clips.length);
    expect(records).toHaveLength(ids.length);
    return { ...data, communityPackageId: hash, records };
  };
  const tight = bank('tests/fixtures/source-packs/listening-campus-25fa26bc4217.zip', '83c9f62e09ee0123', '7fe7d54f2d224e5b');
  const first = bank('public/source-packs/listening-history-6e5497a65228.zip', '4ee7a6995d5e3a2d');
  const second = bank('public/source-packs/listening-literature-474d791b25ee.zip', 'f21bd4cbb03b11a7');
  const prior = bank('public/source-packs/listening-environment-8f04d34c9dd6.zip', '94acbe7fbcc1c31a');
  const other = bank('public/source-packs/listening-science-b2a41bf22f23.zip', '2bc459b7c55259b7');
  const raw = spokenCorpusLesson(prior, new Set(), 0, 91, 'C2', [], 'table', undefined, [other], false)!;
  const lesson = organizePractice(raw, [prior, other], ['table']);
  const at = '2026-01-11T17:05:00.000Z';
  const session: Session = { id: 'failed-years', profileId: base.profileId, lesson, contentHash: 'a'.repeat(64), status: 'completed',
    position: 1, startedAt: at, assistance: { hintLevel: 0 }, leaseUntil: 0 };
  const records: Attempt[] = lesson.materials.map(item => {
    const question = item.questions[0];
    if (!('rows' in question)) throw new Error('Expected a year table');
    const answer = question.rows.map(() => '0000');
    return { id: item.id, profileId: base.profileId, sessionId: session.id, questionId: question.id, rootId: item.rootId,
      answer, ...score(question, answer), submittedAt: at, assistance: { hintLevel: 0, audioCompleted: true, playbackRequests: 1 } };
  });
  const start = { ...base, skill: 'listening' as const, preferences: { listening: 'C2' as const, interests: [], step: 4, completed: true } };
  const retry = { ...start, history: [session], records };
  const manual = { ...start, selection: { kinds: ['table' as const], topics: [], materials: [] } };
  const before = structuredClone([tight, first, second, session, records]);
  for (const request of [start, retry, manual]) {
    vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([tight, first, second]);
    const result = await prepareCorpusPractice(request);
    expect(result.reason).toBe(request === retry ? 'reteach' : undefined);
    expect(result.lesson?.goal.en).toContain('Match heard years');
    expect(result.lesson?.materials.map(item => item.rootId).sort()).toEqual([first, second].map(bank => bank.records[0].rootId).sort());
    for (const material of result.lesson!.materials) {
      expect(listeningSpacingValid(material.questions, 'C2')).toBe(true);
      const question = material.questions.find(question => 'rows' in question);
      if (!question || !('rows' in question)) throw new Error('Expected a year table');
      const spans = [question.evidence, ...question.additionalEvidence ?? []];
      for (const [index, row] of question.rows.entries()) {
        const span = spans[index];
        expect(material.blocks[0].text.slice(span.start, span.end)).toContain(row.answer);
      }
    }
  }
  vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([tight]);
  expect((await prepareCorpusPractice(manual)).lesson).toBeUndefined();
  const multiple = { ...manual, selection: { ...manual.selection, kinds: ['table' as const, 'completion' as const] } };
  for (const request of [start, retry, multiple]) {
    vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([tight]);
    const result = await prepareCorpusPractice(request);
    expect(result.reason).toBeUndefined();
    expect(result.lesson?.teaching?.en).toContain('words around the gap');
    expect(result.lesson?.goal.en).not.toContain('Match heard years');
    expect(result.lesson?.materials.every(material => listeningSpacingValid(material.questions, 'C2')
      && material.questions.some(question => 'kind' in question && question.kind === 'completion'))).toBe(true);
  }
  expect([tight, first, second, session, records]).toEqual(before);
});

it('uses the reviewed two-part comparisons after the recording without changing timed matching', async () => {
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const { afterListeningQuestion } = await import('../src/shared/practiceQuantity');
  const { corpusOperation } = await import('../src/core/corpusPractice');
  const packs = new Map<string, ReturnType<typeof spokenCorpusSchema.parse>>();
  for (const [operation, sources] of [
    ['matching:indirect-stance', [['campus-b1a39ab53ad5', '38083a05', 'de691c6c']]],
    ['matching:argument-boundaries', [['history-6b0fa3788ac4', 'e5da2b7'], ['science-3c02e66d8517', '45ecfd3']]],
    ['matching:discourse-organization', [['nature-60c39287faa6', '8e9a7c8'], ['society-16bf1cdc4d38', '62e0cc8']]],
    ['matching:register-audience', [['society-16bf1cdc4d38', '932df08'], ['technology-10b5209b03fe', '4554d73']]],
  ] as const) {
    const banks = await Promise.all(sources.map(async ([id, ...prefixes]) => {
      if (!packs.has(id)) {
        const bytes = readFileSync('public/source-packs/listening-' + id + '.zip');
        packs.set(id, (await inspectCommunityPack(new Uint8Array(bytes))).spoken!);
      }
      const bank = packs.get(id)!;
      return { ...bank, records: bank.records.map(record => ({ ...record,
        clips: record.clips.filter(clip => prefixes.some(prefix => clip.id.startsWith(prefix))),
      })).filter(record => record.clips.length) };
    }));
    const before = structuredClone(banks);
    for (const selection of [undefined, { kinds: ['matching' as const], topics: [], materials: [] }]) {
      vi.mocked(loadSpokenCorpora).mockResolvedValueOnce(banks);
      const { lesson } = await prepareCorpusPractice({ ...base, skill: 'listening', selection,
        preferences: { listening: 'C1', interests: [], step: 4, completed: true } });
      expect(lesson?.materials).toHaveLength(2);
      for (const item of lesson!.materials) {
        const question = item.questions[0];
        if (!('pairs' in question)) throw new Error('Expected a contextual comparison');
        expect(corpusOperation(question)).toBe(operation);
        expect(question.pairs).toHaveLength(2);
        expect(afterListeningQuestion(question)).toBe(true);
        expect(afterListeningQuestion({ ...question, id: question.blockId + '-sources' })).toBe(false);
        expect(listeningSpacingValid(item.questions, 'C1')).toBe(true);
        expect(score(question, question.pairs.map(pair => pair.answer)).correct).toBe(true);
      }
    }
    expect(banks).toEqual(before);
  }
});
