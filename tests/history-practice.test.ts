import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import shortReading from '../content/corpus/short-reading-scopes.json';
import { corpusLesson, corpusSchema, readingFocusCycle } from '../src/core/corpus';
import sentenceSources from '../public/audio/a1-sentences/SENTENCES.json';
import { sentencePolarityLesson } from '../src/core/beginnerListening';
import { shortSources } from '../src/core/spokenShort';
import { loadReadingCorpus, reviewedReading } from '../src/data/corpus';
import { historyLesson } from '../src/data/historyPractice';
import { historySource } from '../src/data/historySources';
import { selectedBooks } from '../src/data/readingDraw';
import { sha256Hex } from '../src/shared/digest';
import type { CompletionSummary, SubmittedAnswer } from '../src/data/progress';
import { lessonSchema, replayLessonSchema, type Lesson } from '../src/shared/content';

vi.mock('../src/data/corpus', async importOriginal => ({
  ...await importOriginal<typeof import('../src/data/corpus')>(),
  loadReadingCorpus: vi.fn(), loadSpokenCorpora: vi.fn(async () => []),
}));
vi.mock('virtual:reading-draw', () => ({ default: {} }));
vi.mock('../src/data/readingDraw', () => ({ selectedBooks: vi.fn() }));

async function readingBank(maxWords = 160) {
  const source = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/voa.json', 'utf8')));
  const bank = { ...source, records: await reviewedReading(source.records, maxWords) };
  vi.mocked(loadReadingCorpus).mockClear().mockResolvedValue(bank);
  return bank;
}

function summaries(lesson: Lesson): CompletionSummary[] {
  return lesson.materials.map(({ rootId, questions }, index) => ({
    id: 'event-' + index, deviceId: 'test', counter: index + 1, occurredAt: '2026-10-12T08:00:00.000Z',
    type: 'completion', payload: {
      sessionId: 'synthetic', recordId: 'question-' + index, contentHash: 'a'.repeat(64),
      level: lesson.targetLevel, mode: 'practice', skill: lesson.skill, correct: false,
      rootId, questionId: questions[0].id, goalId: lesson.goalId,
      assistance: { hintLevel: 0, dictionaryUsed: false, playbackRequests: 0, audioCompleted: false },
    },
  }));
}

it('matches both saved gaps when practising from either entry without using the submitted answer', async () => {
  const bank = await readingBank();
  const sentences = (await shortSources('A1')).find(group => group.group === 'audio-beginner' && group.kind === 'completion')!;
  for (const seed of [0, 1, 2, 8, 35, 134]) {
    const reading = corpusLesson(bank, new Set(), seed, 120, 'A1', [], 'completion', undefined, undefined, false)!;
    const listening = sentences.generate(sentences.sources, new Set(), seed)!;
    for (const lesson of [reading, listening]) {
      const rows = summaries(lesson);
      const prompts = new Map(rows.map(({ payload }, index) => [payload.recordId, {
        prompt: lesson.materials[index].questions[0].prompt, answer: 'Not the expected answer',
      }]));
      for (const { payload } of rows) {
        const original = prompts.get(payload.recordId)!.prompt;
        const next = await historyLesson('test', payload, original, rows, prompts);
        expect(next?.materials).toHaveLength(2);
        for (const { rootId, questions: [q] } of lesson.materials) {
          const item = next?.materials.find(material => material.rootId === rootId);
          expect(item?.questions[0]).toMatchObject({ id: q.id, prompt: q.prompt });
        }
      }
    }
  }
});

async function repeatedPractice(lesson: Lesson, entries = lesson.materials) {
  const rows = summaries({ ...lesson, materials: entries });
  const contentHash = await sha256Hex(JSON.stringify(lessonSchema.parse(lesson)));
  for (const { payload } of rows) payload.contentHash = contentHash;
  const copies = rows.map(({ id, payload, ...event }) => ({ ...event, id: 'copy-' + id, deviceId: 'repeat',
    payload: { ...payload, recordId: 'copy-' + payload.recordId, sessionId: 'copy' } }));
  const answers = new Map<string, SubmittedAnswer>(copies.map(({ payload: { recordId, sessionId, rootId, questionId } }, i) => [recordId, {
    recordId, sessionId, contentHash, rootId, questionId, title: entries[i].title, prompt: entries[i].questions[0].prompt,
    get answer(): never { throw new Error('Unexpected answer read'); },
  }]));
  return { rows, copies, answers };
}

it('recovers missing prompts from a retained repeat of the same lesson without mixing attempts', async () => {
  const bank = await readingBank();
  const short = (await shortSources('A1')).find(group => group.group === 'audio-beginner' && group.kind === 'completion')!;
  for (const lesson of [
    corpusLesson(bank, new Set(), 134, 120, 'A1', [], 'completion', undefined, undefined, false)!,
    short.generate(short.sources, new Set(), 35)!,
    sentencePolarityLesson(sentenceSources, new Set(), 7, 'reading')!,
  ]) {
    const { rows, copies, answers } = await repeatedPractice(lesson);
    const before = structuredClone([rows, copies]);
    for (const [i, { payload }] of rows.entries()) for (const missing of [1, 2]) {
      const kept = missing === 1 ? [copies[1 - i]] : copies;
      const own = missing === 1 ? lesson.materials[i].questions[0].prompt : undefined;
      const next = await historyLesson('test', payload, own, [...kept, ...rows], answers);
      for (const { rootId, questions: [q] } of lesson.materials) {
        const item = next?.materials.find(material => material.rootId === rootId);
        expect(item?.questions[0]).toMatchObject({ id: q.id, prompt: q.prompt });
      }
    }
    expect([rows, copies]).toEqual(before);
  }
});

it('uses exact snapshots first and never borrows text from deleted practice records', async () => {
  const { mergeLearningRecords } = await import('../src/data/progress');
  const { syncEventSchema } = await import('../src/shared/sync');
  const lesson = corpusLesson(await readingBank(), new Set(), 134, 120, 'A1', [], 'completion', undefined, undefined, false)!;
  const { rows, copies } = await repeatedPractice(lesson);
  const events = [...rows, ...copies, ...copies.map(({ payload, ...event }, i) => {
    const { recordId, sessionId, contentHash, rootId, questionId } = payload;
    return syncEventSchema.parse({ ...event, id: 'text-' + i, counter: 3 + i, type: 'submitted_answer', payload: {
      recordId, sessionId, contentHash, rootId, questionId, title: lesson.materials[i].title,
      prompt: lesson.materials[i].questions[0].prompt, answer: 'Unrelated response',
    } });
  })];
  const exact = await mergeLearningRecords([lesson], [], [], events);
  expect(exact.unavailable).toEqual([]);
  expect(exact.summaries.map(item => item.lesson)).toEqual(Array(4).fill(lesson));
  const value = rows[0].payload;
  const fallback = await historyLesson('test', value, undefined, rows);
  const retained = await mergeLearningRecords([], [], [], events);
  const replay = await historyLesson('test', value, undefined, retained.unavailable, retained.answers);
  expect(replay?.materials.map(m => m.questions[0].prompt)).toEqual(lesson.materials.map(m => m.questions[0].prompt));
  expect(replay).not.toEqual(fallback);
  const deleted = await mergeLearningRecords([], [], [], [...events, ...copies.map(({ payload, ...event }, i) =>
    syncEventSchema.parse({ ...event, id: 'delete-' + i, counter: 5 + i, type: 'deletion',
      payload: { target: 'record', targetId: payload.recordId } }))]);
  expect(deleted.answers.size).toBe(0);
  expect(await historyLesson('test', value, undefined, deleted.unavailable, retained.answers)).toEqual(fallback);
  expect(await historyLesson('test', value, undefined, deleted.unavailable, deleted.answers)).toEqual(fallback);
  expect(retained.answers.has(value.recordId)).toBe(false);
  expect(retained.records).toEqual([]);
});

it('rejects unrelated, conflicting or unverified repeat prompts while preserving the original fallback', async () => {
  const lesson = corpusLesson(await readingBank(), new Set(), 134, 120, 'A1', [], 'completion', undefined, undefined, false)!;
  const { rows, copies, answers } = await repeatedPractice(lesson);
  const value = rows[0].payload;
  const fallback = await historyLesson('test', value, undefined, rows);
  const i = lesson.materials.findIndex(m => m.questions[0].prompt !== fallback?.materials.find(r => r.rootId === m.rootId)?.questions[0].prompt);
  expect(i).toBeGreaterThanOrEqual(0);
  const copy = copies[i], expected = lesson.materials[i].questions[0].prompt;
  const replay = (evidence: CompletionSummary[], prompts = answers) =>
    historyLesson('test', value, undefined, [...rows, ...evidence], prompts);
  expect((await replay([copy]))?.materials.find(m => m.rootId === copy.payload.rootId)?.questions[0].prompt).toBe(expected);
  const own = fallback!.materials.find(m => m.rootId === copy.payload.rootId)!.questions[0].prompt;
  expect(await historyLesson('test', rows[i].payload, own, [...rows, copy], answers))
    .toEqual(await historyLesson('test', rows[i].payload, own, rows));
  const changed = lessonSchema.parse(lesson);
  changed.materials[1 - i].questions[0].prompt += ' Different task.';
  const contentHash = await sha256Hex(JSON.stringify(changed));
  expect(contentHash).not.toBe(value.contentHash);
  for (const changes of [{ contentHash }, { questionId: 'different' }, { rootId: 'other' }, { goalId: 'other' },
    { level: 'C2' }, { skill: 'listening' }, { mode: 'check' }] as const) {
    const payload = { ...copy.payload, ...changes };
    const text = { ...payload, prompt: expected, title: 'Text', answer: 'Ignored' };
    expect(await replay([{ ...copy, payload }], new Map([[payload.recordId, text]]))).toEqual(fallback);
  }
  const extra = { ...copy, id: 'other', payload: { ...copy.payload, sessionId: 'other', recordId: 'another' } };
  const conflict = { ...extra.payload, prompt: 'Conflicting prompt', title: 'Text', answer: 'Ignored' };
  const prompts = new Map(answers).set(extra.payload.recordId, conflict);
  expect(await replay([copy, extra], prompts)).toEqual(fallback);
  expect(await replay([extra, copy], prompts)).toEqual(fallback);
  expect(await replay([extra], prompts)).toEqual(fallback);
  expect(await replay([copy], new Map([[copy.payload.recordId, { ...conflict, prompt: expected }]]))).toEqual(fallback);
  const lone = rows[1 - i].payload;
  expect(await historyLesson('test', lone, undefined, [copy], answers)).toEqual(await historyLesson('test', lone, undefined, []));
});

it('reuses each reviewed beginner reading target, including those with a B2 curriculum label', async () => {
  const bank = await readingBank();
  for (const point of ['A1', 'A2'] as const) for (const [kind, operation] of readingFocusCycle(point)) {
    const lesson = corpusLesson(bank, new Set(), 2, 120, point, [], kind, operation, undefined, false)!;
    const rows = summaries(lesson), before = structuredClone(rows);
    if (kind === 'completion') expect(rows[0].payload.level).toBe('B2');
    for (const [index, { payload }] of rows.entries()) {
      const prompt = lesson.materials[index].questions[0].prompt;
      const next = await historyLesson('test', payload, prompt, rows);
      expect(next?.materials[0].questions[0]).toMatchObject({ id: payload.questionId, prompt });
      expect(next?.materials[1].rootId).toBe(rows[1 - index].payload.rootId);
    }
    expect(rows).toEqual(before);
  }
});

it('restores a gap when a legacy prompt kept only the nearby words', async () => {
  const bank = await readingBank();
  const lesson = corpusLesson(bank, new Set(), 8, 120, 'A1', [], 'completion', undefined, undefined, false)!;
  const rows = summaries(lesson);
  const prompt = lesson.materials[0].questions[0].prompt;
  const fragment = prompt.split('\n').slice(1).join('\n').match(/.{0,12}________.{0,12}/u)![0];
  const next = await historyLesson('test', rows[0].payload, 'Complete:\n' + fragment, rows);
  expect(next?.materials[0].questions[0].prompt).toBe(prompt);
});

it('finds the parent pack for each reviewed short excerpt', () => {
  for (const { rootId, sha256, parentId } of shortReading.records) {
    const parent = historySource('reading', rootId, 'corpus-' + parentId);
    expect(parent?.pack).toBeTruthy();
    expect(historySource('reading', rootId, 'corpus-' + sha256 + '-restore')?.pack).toBe(parent?.pack);
  }
});

it('prefers an installed copy of an identical excerpt unless a specific pack is saved', () => {
  const id = 'corpus-661715190cd48bd6c95e70fe475b1d89fc5d21f3e8ee47c1c5e43a831032d78f-restore';
  const find = (owner?: string, installed?: (hash: string) => boolean) =>
    historySource('reading', 'gutenberg-book-3300', id, owner, installed)?.pack;
  const first = find();
  expect(first).toBeTruthy();
  const other = find(undefined, hash => hash !== first);
  expect(other).toBeTruthy();
  expect(other).not.toBe(first);
  expect(find(first, hash => hash === other)).toBe(first);
  expect(find('unavailable')).toBeUndefined();
  const extra = id.slice(0, 40) + '-extra-0-524';
  for (const copy of [first, other]) {
    expect(historySource('reading', 'gutenberg-book-3300', extra, undefined, hash => hash === copy)?.pack).toBe(copy);
  }
});

it('recovers reviewed short paragraphs and long originals even with a shared B2 curriculum label', async () => {
  const data = JSON.parse(readFileSync('public/corpus/gutenberg.json', 'utf8'));
  const chosen = new Set(['gutenberg-book-1661', 'gutenberg-book-1260', 'gutenberg-book-84']);
  const source = corpusSchema.parse({ ...data, records: data.records.filter((row: { rootId: string }) => chosen.has(row.rootId)) });
  const bank = async (words?: number) => ({ ...source, records: await reviewedReading(source.records, words) });
  vi.mocked(loadReadingCorpus).mockImplementation((_profile, words) => bank(words));
  for (const limit of [160, 1200]) {
    const sample = await bank(limit);
    for (const row of sample.records) row.passages = row.passages.filter(p =>
      limit === 160 ? shortReading.records.some(item => item.sha256 === p.id) : p.wordCount > 700);
    const lesson = corpusLesson(sample, new Set(), 4, limit, limit === 160 ? 'B1' : 'C1', [], 'completion', undefined, undefined, false)!;
    expect(lesson.targetLevel).toBe('B2');
    const rows = summaries(lesson);
    const answers = new Map(rows.map(({ payload }, i) => [payload.recordId, { prompt: lesson.materials[i].questions[0].prompt }]));
    for (const { payload } of rows) {
      const next = await historyLesson('test', payload, answers.get(payload.recordId)!.prompt, rows, answers);
      for (const { rootId, questions: [q] } of lesson.materials) {
        expect(next?.materials.find(m => m.rootId === rootId)?.questions[0]).toMatchObject({ id: q.id, prompt: q.prompt });
      }
    }
  }
});

it('recovers both joined reading passages from summaries without the original word limit', async () => {
  const { default: catalogue } = await import('../content/source-packs.json');
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const roots = ['wikipedia-article-40685706', 'wikipedia-article-1123257'];
  const hash = historySource('reading', roots[0], '')!.pack;
  const entry = catalogue.packs.find(item => item.sha256 === hash)!;
  const source = (await inspectCommunityPack(readFileSync('public' + entry.path))).corpus!;
  const pair = source.records.filter(record => roots.includes(record.rootId));
  const reviewed = await reviewedReading(pair, 900);
  const records = roots.map((root, index) => {
    const record = reviewed.find(item => item.rootId === root)!;
    return { ...record, passages: record.passages.filter(passage => passage.wordCount === [732, 798][index]) };
  });
  const lesson = corpusLesson({ ...source, records }, new Set(), 0, 900, 'C1', [], 'completion', undefined, undefined, false)!;
  const rows = summaries(lesson);
  const saved = new Map(rows.map(({ payload }, i) => [payload.recordId, { prompt: lesson.materials[i].questions[0].prompt }]));
  const bank = { ...source, records: await reviewedReading(pair, 700) };
  const before = structuredClone(bank);
  vi.mocked(loadReadingCorpus).mockResolvedValue(bank);
  for (const { payload } of rows) {
    const next = await historyLesson('test', payload, saved.get(payload.recordId)!.prompt, rows, saved);
    for (const { rootId, questions: [q] } of lesson.materials) {
      expect(next?.materials.find(item => item.rootId === rootId)?.questions[0]).toMatchObject({ id: q.id, prompt: q.prompt });
    }
  }
  expect(bank).toEqual(before);
});

it.each([false, true])('reopens either entry of an installed mixed pair (quotation: %s)', async quotation => {
  const source = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/topic-expansion.json', 'utf8')));
  const sample = source.records.slice(0, 18).map(record => ({ ...record, passages: record.passages.slice(0, 5) }));
  if (quotation) sample.push(...corpusSchema.parse(JSON.parse(readFileSync('public/corpus/wikiquote.json', 'utf8'))).records.slice(0, 26));
  const bank = { ...source, records: await reviewedReading(sample, 700) };
  const lesson = corpusLesson(bank, new Set(), quotation ? 16 : 3, 700, 'B2', [], quotation ? 'completion' : 'evidence', undefined, undefined, false)!;
  const rows = summaries(lesson), before = structuredClone(rows);
  if (quotation) expect(lesson.sourceId).toBe('wikiquote-corpus');
  else expect(rows.map(row => row.payload.questionId.split('-').at(-1))).toEqual(['qualify', 'table']);
  const saved = new Map(rows.map(({ payload }, i) => [payload.recordId, {
    prompt: lesson.materials[i].questions[0].prompt, get answer(): never { throw new Error('Unexpected answer read'); },
  }]));
  vi.stubEnv('PROD', true);
  vi.stubGlobal('navigator', { onLine: true });
  vi.mocked(loadReadingCorpus).mockClear().mockResolvedValue(bank);
  vi.mocked(selectedBooks).mockClear().mockResolvedValue(bank);
  try {
    for (const { payload } of rows) for (const prompts of [0, 1, 2]) {
      const next = await historyLesson('test', payload, prompts ? saved.get(payload.recordId)!.prompt : undefined,
        rows, prompts === 2 ? saved : undefined);
      expect(next?.sourceId).toBe(lesson.sourceId);
      for (const { rootId, questions: [q] } of lesson.materials) {
        const item = next?.materials.find(material => material.rootId === rootId);
        expect(item?.questions[0].id).toBe(q.id);
        if (prompts === 2 || prompts && rootId === payload.rootId) expect(item?.questions[0].prompt).toBe(q.prompt);
      }
    }
    expect(rows).toEqual(before);
    expect(vi.mocked(selectedBooks).mock.calls.every(call => !call[4])).toBe(true);
    expect(loadReadingCorpus).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.mocked(selectedBooks).mockReset();
  }
});

it.each([true, false])('tries installed books before fetching a saved pair (both installed: %s)', async installed => {
  const bank = await readingBank();
  const lesson = corpusLesson(bank, new Set(), 8, 120, 'A1', [], 'completion', undefined, undefined, false)!;
  const rows = summaries(lesson);
  vi.stubEnv('PROD', true);
  vi.stubGlobal('navigator', { onLine: true });
  vi.mocked(selectedBooks).mockClear().mockImplementation(async (_manifest, _id, _limit, _roots, online) =>
    installed || online ? bank : { ...bank, records: [] });
  try {
    const next = await historyLesson('test', rows[0].payload, lesson.materials[0].questions[0].prompt, rows);
    expect(next?.materials.map(item => item.rootId)).toEqual(lesson.materials.map(item => item.rootId));
    expect(vi.mocked(selectedBooks).mock.calls.map(call => call[4])).toEqual(installed ? [false] : [false, true]);
    expect(loadReadingCorpus).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.mocked(selectedBooks).mockReset();
  }
});

it('replays built-in recordings from either summary while keeping shared recordings distinct by question', async () => {
  for (const point of ['A1', 'A2', 'B1'] as const) for (const group of await shortSources(point)) {
    const lesson = group.generate(group.sources, new Set(), 1)!;
    const rows = summaries(lesson), before = structuredClone(rows);
    for (const [index, { payload }] of rows.entries()) {
      const prompt = lesson.materials[index].questions[0].prompt;
      const candidate = await historyLesson('test', payload, prompt, rows);
      expect(candidate?.goalId).toBe(lesson.goalId);
      const target = candidate?.materials.find(material => material.rootId === payload.rootId);
      expect(target?.questions[0]).toMatchObject({ id: payload.questionId, prompt });
      expect(target?.audio).toEqual(lesson.materials[index].audio);
      expect(candidate?.materials.map(material => material.rootId).sort()).toEqual(lesson.materials.map(material => material.rootId).sort());
      const single = await historyLesson('test', payload, undefined, []);
      expect(single?.goalId).toBe(lesson.goalId);
      const recording = single?.materials.find(material => material.rootId === payload.rootId);
      expect(recording?.questions[0].id).toBe(payload.questionId);
      expect(recording?.audio).toEqual(lesson.materials[index].audio);
      expect(await historyLesson('test', { ...payload, mode: 'check' }, prompt, rows)).toBeUndefined();
      expect(await historyLesson('test', { ...payload, questionId: payload.questionId + '-other' }, prompt, rows)).toBeUndefined();
    }
    expect(rows).toEqual(before);
  }
});

async function savedBookPair(quotation = false) {
  const books = JSON.parse(readFileSync('public/corpus/gutenberg.json', 'utf8'));
  const quotes = quotation ? JSON.parse(readFileSync('public/corpus/wikiquote.json', 'utf8')).records : [];
  const roots = ['gutenberg-book-205', 'gutenberg-book-1661', ...(quotation ? ['wikiquote-page-188'] : [])];
  const excerpts = ['54095eb1', '6d1429b3', 'fc1e4646'];
  const source = corpusSchema.parse({ ...books, records: roots.map(root =>
    [...books.records, ...quotes].find(row => row.rootId === root)) });
  const records = await reviewedReading(source.records.map((record, i) => ({
    ...record, passages: record.passages.filter(p => p.id.startsWith(excerpts[i])),
  })));
  vi.mocked(loadReadingCorpus).mockResolvedValue({ ...source, records: [records[0], records.at(-1)!] });
  return corpusLesson({ ...source, records: [records[0]] }, new Set(), 0, 700, 'B2', [], 'completion', undefined, { ...source, records }, false)!;
}

it('keeps both surviving gaps when revised word lists no longer accept consecutive seeds', async () => {
  const lesson = await savedBookPair();
  const rows = summaries(lesson), before = structuredClone(rows);
  const gaps = ['These are all the ________ excepting the timber', 'Grit in a ________ instrument'];
  const saved = new Map(rows.map(({ payload }, i) => [payload.recordId, { prompt: 'Complete:\n' + gaps[i], answer: 'incorrect' }]));
  for (const { payload } of rows) {
    const next = await historyLesson('test', payload, saved.get(payload.recordId)!.prompt, rows, saved);
    for (const [i, row] of rows.entries()) expect(next?.materials.find(m => m.rootId === row.payload.rootId)?.questions[0])
      .toMatchObject({ id: row.payload.questionId, answer: ['materials', 'sensitive'][i] });
  }
  expect(rows).toEqual(before);
});

it('replays surviving listening gaps from either side after excluding a source-specific target', async () => {
  const { readSourcePackFixture } = await import('./fixtures/source-pack-regression');
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const { loadSpokenCorpora, reviewedExcerpts } = await import('../src/data/corpus');
  const { spokenCorpusLesson, spokenCorpusSchema } = await import('../src/core/spokenCorpus');
  const bank = (await inspectCommunityPack(readSourcePackFixture('wikipedia-listening-018'))).spoken!;
  const source = bank.records.find(row => row.rootId === 'wikipedia-article-712580')!;
  const other = bank.records.find(row => row.rootId === 'wikipedia-article-19555086')!;
  // Simulate a community transcript without optional language tokens. Do not change the reviewed source.
  const text = source.originalText!.split('\n\n').find(part => part.includes('bronze stature'))!;
  const clip = source.clips[0];
  source.clips = await reviewedExcerpts(source, [{ ...clip, text, id: await sha256Hex(text), language: undefined,
    wordCount: text.split(/\s+/).length, segments: [{ text, start: 0, end: text.length, audioStart: 0, audioEnd: clip.audio.duration }] }]);
  other.clips = await reviewedExcerpts(other, [{ ...other.clips[0], language: undefined }]);
  const primary = spokenCorpusSchema.parse({ ...bank, records: [source] });
  const partner = spokenCorpusSchema.parse({ ...bank, records: [other] });
  const draw = (seed: number) => spokenCorpusLesson(primary, new Set(), seed, 60, 'B2', [], 'completion', undefined, [partner], false)!;
  expect(draw(6).materials[0].questions[0]).toMatchObject({ answer: 'seagulls' });
  // Before the hold these were seed 8 and 9. Now both lists have 19 words and the gaps are two slots apart.
  const rows = summaries(draw(8)), before = structuredClone(rows);
  const gaps = ['seagulls cast by ________ Mahonri', 'It is able to tune ________ VHF'];
  const saved = new Map(rows.map(({ payload }, i) => [payload.recordId, { prompt: 'Listen:\n' + gaps[i] }]));
  for (const { payload } of rows) {
    vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([primary, partner]);
    const next = await historyLesson('test', payload, saved.get(payload.recordId)!.prompt, rows, saved);
    for (const [i, row] of rows.entries()) expect(next?.materials.find(m => m.rootId === row.payload.rootId)?.questions[0])
      .toMatchObject({ id: row.payload.questionId, answer: ['sculptor', 'analog'][i] });
  }
  expect(rows).toEqual(before);
});

it('keeps the reviewed quotation pair playable after a printed table retires the original sequence', async () => {
  const lesson = await savedBookPair(true);
  expect(lesson.sourceId).toBe('wikiquote-corpus');
  const rows = summaries(lesson);
  for (const { payload } of rows) payload.questionId = payload.questionId.replace(/-restore$/, '-sequence');
  const before = structuredClone(rows);
  for (const { payload } of rows) for (const prompt of [undefined, 'Put these three sentences in the order they appear in the passage.']) {
    const next = await historyLesson('test', payload, prompt, rows);
    expect(next?.sourceId).toBe('wikiquote-corpus');
    expect(next?.materials.map(m => m.questions[0].id)).toEqual(lesson.materials.map(m => m.questions[0].id));
  }
  expect(rows).toEqual(before);
});

it('replays A1 reading polarity from either summary, including filtered source pairs, without an audio install', async () => {
  const roots = ['voa-article-3168971', 'voa-article-3168920', 'voa-article-3225958'];
  vi.mocked(loadReadingCorpus).mockClear();
  for (const omit of [undefined, ...roots]) for (let seed = 0; seed < 24; seed++) {
    const lesson = sentencePolarityLesson(sentenceSources.filter(row => row.rootId !== omit), new Set(), seed, 'reading')!;
    const rows = summaries(lesson), before = structuredClone(rows);
    const saved = new Map(rows.map(({ payload }, i) => [payload.recordId, {
      prompt: lesson.materials[i].questions[0].prompt, get answer(): never { throw new Error('Unexpected answer read'); },
    }]));
    for (const { payload } of rows) {
      const source = historySource('reading', payload.rootId, payload.questionId);
      expect(source?.builtIn).toBe(true);
      expect(source?.pack).toBeUndefined();
      expect(historySource('reading', payload.rootId, payload.questionId.slice(0, -5))).toEqual(source);
      const next = await historyLesson('test', payload, saved.get(payload.recordId)!.prompt, rows, saved);
      expect(next?.skill).toBe('reading');
      expect(next?.mode).toBeUndefined();
      for (const { rootId, questions: [q] } of lesson.materials) {
        const found = next?.materials.find(m => m.rootId === rootId);
        expect(found?.questions[0]).toMatchObject({ id: q.id, prompt: q.prompt });
        expect(found?.audio).toBeUndefined();
      }
    }
    expect(rows).toEqual(before);
  }
  expect(loadReadingCorpus).not.toHaveBeenCalled();
});

it('requires matching A1 reading polarity sources and saved prompts, and leaves checks closed', async () => {
  const lesson = sentencePolarityLesson(sentenceSources, new Set(), 1, 'reading')!;
  const rows = summaries(lesson), value = rows[0].payload, peer = rows[1].payload;
  const prompt = lesson.materials[0].questions[0].prompt;
  expect((await historyLesson('test', value, prompt, []))?.materials.find(m => m.rootId === value.rootId)?.questions[0].prompt).toBe(prompt);
  expect((await historyLesson('test', value, undefined, rows))?.goalId).toBe(lesson.goalId);
  expect(historySource('reading', peer.rootId, value.questionId)).toBeUndefined();
  expect(historySource('listening', value.rootId, value.questionId)).toBeUndefined();
  expect(await historyLesson('test', value, 'invalid prompt', rows)).toBeUndefined();
  expect(await historyLesson('test', value, prompt, rows, new Map([[peer.recordId, { prompt: 'invalid prompt' }]]))).toBeUndefined();
  for (const changes of [{ mode: 'check' }, { skill: 'listening' }, { level: 'B2' }, { rootId: peer.rootId },
    { goalId: 'another' }, { questionId: 'corpus-' + '0'.repeat(64) + '-rpol' }] as const)
    expect(await historyLesson('test', { ...value, ...changes }, prompt, rows)).toBeUndefined();
});

async function checkGroupedReplay(original: Lesson, supplements = true) {
  const entries = original.materials.flatMap(m => m.questions.map(q => ({ ...m, questions: [q] })));
  const { rows, copies, answers } = await repeatedPractice(original, entries);
  expect(rows.some(({ payload }) => payload.questionId.includes('-extra-'))).toBe(supplements);
  const prompts = new Map(rows.map(({ payload }, i) => [payload.recordId, {
    prompt: entries[i].questions[0].prompt, get answer(): never { throw new Error('Unexpected answer read'); },
  }]));
  const before = structuredClone(rows), reversed = rows.slice().reverse();
  for (const { payload } of rows) {
    expect(historySource(original.skill, payload.rootId, payload.questionId)?.pack).toBeTruthy();
    const next = await historyLesson('test', payload, prompts.get(payload.recordId)!.prompt, reversed, prompts);
    expect(replayLessonSchema.safeParse(next).success).toBe(true);
    expect(next?.organization).toBe('material-v1');
    expect(next?.materials.flatMap(m => m.questions)).toHaveLength(entries.length);
    if (payload.questionId.endsWith('-response')) {
      const duplicate = { ...payload, recordId: 'duplicate' };
      const repeated = [...reversed, { ...rows[0], payload: duplicate }];
      const duplicatePrompts = new Map(prompts).set(duplicate.recordId, prompts.get(payload.recordId)!);
      expect(await historyLesson('test', payload, undefined, repeated, duplicatePrompts)).toEqual(next);
      const missing = await historyLesson('test', payload, undefined, reversed, prompts);
      expect(missing?.materials.flatMap(m => m.questions.map(q => q.id)).sort()).toEqual(entries.map(m => m.questions[0].id).sort());
      const single = await historyLesson('test', payload, prompts.get(payload.recordId)!.prompt, []);
      expect(single?.materials.find(m => m.rootId === payload.rootId)?.questions.map(q => q.id)).toEqual([payload.questionId]);
    }
    expect(await historyLesson('test', payload, undefined, [...copies, ...reversed], answers)).toEqual(next);
    for (const { rootId, questions: [q] } of entries) {
      expect(next?.materials.find(m => m.rootId === rootId)?.questions.find(item => item.id === q.id)?.prompt).toBe(q.prompt);
    }
    expect(await historyLesson('test', { ...payload, mode: 'check' }, undefined, rows)).toBeUndefined();
  }
  expect(rows).toEqual(before);
}

it('replays reading responses with or without extra gaps from either material', async () => {
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const bank = await readingBank(300);
  for (const seed of [7, 9]) {
    const lesson = organizePractice(corpusLesson(bank, new Set(), seed, 300, 'B1', [], 'completion')!);
    expect(lesson.materials.every(m => m.questions.some(q => 'criteria' in q))).toBe(true);
    await checkGroupedReplay(lesson, seed === 9);
  }
  const sequence = organizePractice(corpusLesson(bank, new Set(), 13, 300, 'B1', [], 'sequence')!);
  expect(sequence.materials[1].questions.some(q => 'criteria' in q && q.prompt.includes('Phil and Anna'))).toBe(true);
  await checkGroupedReplay(sequence);
});

it('retains an older short lesson when all saved questions still match the reviewed draw', async () => {
  const lesson = corpusLesson(await readingBank(), new Set(), 1, 120, 'A1', [], 'completion')!;
  const entries = lesson.materials.flatMap(m => m.questions.map(q => ({ ...m, questions: [q] })));
  const rows = summaries({ ...lesson, materials: entries });
  const prompts = new Map(rows.map(({ payload }, i) => [payload.recordId, { prompt: entries[i].questions[0].prompt }]));
  expect(rows.filter(row => row.payload.questionId.endsWith('-response'))).toHaveLength(2);
  for (const { payload } of rows) {
    const next = await historyLesson('test', payload, prompts.get(payload.recordId)!.prompt, rows, prompts);
    expect(replayLessonSchema.safeParse(next).success).toBe(true);
    for (const { rootId, questions } of lesson.materials) {
      expect(next?.materials.find(m => m.rootId === rootId)?.questions).toMatchObject(questions.map(({ id, prompt }) => ({ id, prompt })));
    }
  }
});

it('recovers a clipped title from a saved gap without changing its answer or dropping the other questions', async () => {
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const bank = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/topic-expansion-bulk-16.json', 'utf8')));
  const pair = ['wikipedia-27965440', 'wikipedia-27403833'].map(id => {
    const record = bank.records.find(row => row.id === id)!;
    return { ...record, passages: record.passages.slice(0, 1) };
  });
  bank.records = await reviewedReading(pair, 300);
  vi.mocked(loadReadingCorpus).mockResolvedValue(bank);
  const lesson = organizePractice(corpusLesson(bank, new Set(), 0, 300, 'B2', [], 'completion', undefined, undefined, false)!, [], ['completion']);
  const entries = lesson.materials.flatMap(m => m.questions.map(q => ({ ...m, questions: [q] })));
  const rows = summaries({ ...lesson, materials: entries });
  const prompts = new Map(rows.map(({ payload }, i) => [payload.recordId, {
    prompt: entries[i].questions[0].prompt.replace('Kinect Adventures! uses', 'uses'),
  }]));
  const target = entries.find(m => m.questions[0].prompt.includes('Kinect Adventures! uses full body ________'))!;
  expect(target.questions[0]).toMatchObject({ answer: 'motion' });
  expect(rows.some(row => row.payload.questionId.includes('-extra-'))).toBe(true);
  for (const { payload } of rows) {
    const next = await historyLesson('test', payload, prompts.get(payload.recordId)!.prompt, rows, prompts);
    expect(next?.materials.flatMap(m => m.questions)).toHaveLength(entries.length);
    expect(next?.materials.find(m => m.rootId === target.rootId)?.questions).toContainEqual(expect.objectContaining({
      id: target.questions[0].id, prompt: target.questions[0].prompt, answer: 'motion',
    }));
  }
});

it('opens either reading gap or the extra question using saved prompts from their reviewed source pair', async () => {
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const source = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/voa.json', 'utf8')));
  const bank = { ...source, records: await reviewedReading(source.records.slice(0, 50), 120) };
  vi.mocked(loadReadingCorpus).mockResolvedValue(bank);
  await checkGroupedReplay(organizePractice(corpusLesson(bank, new Set(), 1, 120, 'A2', [], 'completion')!));
});

it('replays supplements with reading choices and with built-in listening questions', async () => {
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const bank = await readingBank();
  const choice = corpusLesson(bank, new Set(), 1, 160, 'A2', [], 'choice', 'choice:personal-update', undefined, false)!;
  await checkGroupedReplay(organizePractice(choice));
  const group = (await shortSources('B1')).find(item => item.operation === 'choice:main-point')!;
  for (const seed of [6, 1]) await checkGroupedReplay(organizePractice(group.generate(group.sources, new Set(), seed)!));
});

it('reopens C1 listening comparisons with their supplements from either recorded source', async () => {
  const { listeningFixtures } = await import('./fixtures/corpusEvidence');
  const { loadSpokenCorpora } = await import('../src/data/corpus');
  const { indirectStanceOperation } = await import('../src/core/corpusIndirectStance');
  const { listeningComparisons, spokenCorpusLesson } = await import('../src/core/spokenCorpus');
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const banks = await listeningFixtures([
    ['tests/fixtures/c1-indirect-rice.zip', '1eb2512459929a677e489dccc610919fb48df64ed397f43f2db9a0ed34f4a6df'],
    ['tests/fixtures/c1-indirect-american-university.zip', 'b45f4d5159ac8f577bb3b73cd9616316da5f695bcd1c3b1e8765f6319af62d61'],
  ]);
  const raw = spokenCorpusLesson(banks[0], new Set(), 0, 196, 'C1', [], 'matching', indirectStanceOperation, [banks[1]])!;
  const original = organizePractice(listeningComparisons(raw, 0), banks);
  expect(original.materials.every(m => m.questions.some(q => 'pairs' in q && q.pairs.length === 2))).toBe(true);
  vi.mocked(loadSpokenCorpora).mockResolvedValue(banks);
  try { await checkGroupedReplay(original); }
  finally { vi.mocked(loadSpokenCorpora).mockResolvedValue([]); }
});

async function recordedEditions() {
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const { default: catalogue } = await import('../content/source-packs.json');
  const { default: retained } = await import('../content/corpus/retained-listening-packs.json');
  const pairs = retained.records.filter(row => row.replacementSha256);
  const [current, partner] = await Promise.all(pairs.map(async row => {
    const entry = catalogue.packs.find(item => item.sha256 === row.replacementSha256)!;
    return (await inspectCommunityPack(readFileSync('public' + entry.path))).spoken!;
  }));
  return { pairs, current, partner };
}

it('replays listening responses only for the recording where they were asked', async () => {
  const { loadSpokenCorpora, reviewedExcerpts } = await import('../src/data/corpus');
  const { spokenCorpusLesson } = await import('../src/core/spokenCorpus');
  const { organizePractice } = await import('../src/core/practiceOrganization');
  const { current, partner } = await recordedEditions();
  const banks = await Promise.all([current, partner].map(async bank => ({ ...bank,
    records: await Promise.all(bank.records.map(async source => ({ ...source, clips: await reviewedExcerpts(source, source.clips) }))),
  })));
  const lesson = organizePractice(spokenCorpusLesson(banks[0], new Set(), 6, 91, 'B2', [], 'completion', undefined, [banks[1]])!, banks);
  expect(lesson.materials.map(m => m.questions.some(q => 'criteria' in q))).toEqual([false, true]);
  vi.mocked(loadSpokenCorpora).mockResolvedValue(banks);
  try { await checkGroupedReplay(lesson, false); }
  finally { vi.mocked(loadSpokenCorpora).mockResolvedValue([]); }
});

it('replays identical listening clips across packs without merging different recordings or credits', async () => {
  const { inspectCommunityPack } = await import('../src/data/communityPack');
  const { loadSpokenCorpora, reviewedExcerpts } = await import('../src/data/corpus');
  const { spokenCorpusLesson } = await import('../src/core/spokenCorpus');
  const { default: catalogue } = await import('../content/source-packs.json');
  const banks = await Promise.all(['c4ff73c251bc', 'eb30de4090db', 'ac84435e06cc'].map(async id => {
    const pack = catalogue.packs.find(row => row.id === 'listening-language-' + id)!;
    const bank = (await inspectCommunityPack(readFileSync('public' + pack.path))).spoken!;
    for (const source of bank.records) source.clips = await reviewedExcerpts(source, source.clips);
    return bank;
  }));
  const lesson = spokenCorpusLesson(banks[0], new Set(), 0, 90, 'A2', [], 'completion', undefined, [], false)!;
  const index = lesson.materials.findIndex(row => row.id.startsWith('corpus-477162a2d06df8d3'));
  const { payload } = summaries(lesson)[index], original = lesson.materials[index].questions[0];
  const find = (installed?: string) => historySource('listening', payload.rootId, payload.questionId, undefined, hash => hash === installed);
  expect.soft(find()?.pack).toBe(banks[0].communityPackageId);
  for (const bank of banks) expect.soft(find(bank.communityPackageId)?.pack).toBe(bank.communityPackageId);
  const other = 'corpus-477162a2d06df8d3' + '0'.repeat(48) + '-restore';
  expect(historySource('listening', payload.rootId, other)?.pack).toBeUndefined();
  expect(historySource('listening', payload.rootId, payload.questionId, '0'.repeat(64))).toBeUndefined();
  const reopen = (installed: typeof banks) => {
    vi.mocked(loadSpokenCorpora).mockResolvedValueOnce(installed);
    return historyLesson('test', payload, original.prompt, []);
  };
  for (const installed of [[banks[0]], banks.slice(0, 2), banks.slice().reverse()]) {
    const next = await reopen(installed);
    expect.soft(next?.materials[0].questions[0]).toMatchObject({ id: original.id, prompt: original.prompt });
  }
  const unknown = structuredClone(banks[1]);
  unknown.communityPackageId = '0'.repeat(64);
  for (const source of unknown.records) for (const clip of source.clips)
    clip.audio.src = clip.audio.src.replace(banks[1].communityPackageId!, unknown.communityPackageId);
  expect(await reopen([banks[0], unknown])).toBeUndefined();
  type Source = typeof banks[number]['records'][number];
  const changes: ((source: Source, clip: Source['clips'][number]) => void)[] = [
    source => { source.sourceHash = '0'.repeat(64); },
    source => { source.licence = 'Different licence'; },
    (_, clip) => { clip.text += ' Another sentence.'; },
    (_, clip) => { clip.audio.sha256 = '0'.repeat(64); },
    (_, clip) => { clip.credit.attribution += ' (other recording)'; },
    (_, clip) => { clip.segments[0].audioEnd += 0.1; },
  ];
  for (const change of changes) {
    const copy = structuredClone(banks[1]);
    const source = copy.records.find(row => row.rootId === payload.rootId)!;
    change(source, source.clips.find(clip => 'corpus-' + clip.id === lesson.materials[index].id)!);
    expect(await reopen([banks[0], copy])).toBeUndefined();
  }
});

it('reopens a single listening summary when both reviewed editions are installed', async () => {
  const { loadSpokenCorpora } = await import('../src/data/corpus');
  const { spokenCorpusLesson } = await import('../src/core/spokenCorpus');
  const { default: admissions } = await import('../content/corpus/topic-expansion-short-listening.json');
  const { pairs, current, partner } = await recordedEditions();
  const material = current.records.find(source => partner.records.some(other => other.rootId === source.rootId))!;
  const clip = material.clips[0].id;
  const find = (owner: string, id = clip) => historySource('listening', material.rootId, 'corpus-' + id, owner);
  expect(find(pairs[0].sha256)?.pack).toBe(current.communityPackageId);
  expect(find(pairs[1].sha256)).toBeUndefined();
  expect(find('0'.repeat(64))).toBeUndefined();
  expect(find(pairs[0].sha256, clip.slice(0, 16))).toBeUndefined();
  expect(find(pairs[0].sha256, clip.slice(0, 16) + '0'.repeat(48))).toBeUndefined();
  expect(historySource('listening', material.rootId, 'corpus-' + clip + '-restore')?.pack).toBe(current.communityPackageId);
  const old = structuredClone(current);
  old.communityPackageId = pairs[0].sha256;
  for (const source of old.records) for (const clip of source.clips) {
    const bound = admissions.records.find(row => row.id === clip.id)?.audio;
    clip.audio.src = clip.audio.src.replace(current.communityPackageId!, pairs[0].sha256);
    clip.audio.sha256 = bound?.previousSha256 ?? clip.audio.sha256;
  }
  const lesson = spokenCorpusLesson(current, new Set(), 0, 90, 'B2', [], 'completion', undefined, [partner], false)!;
  const { payload } = summaries(lesson)[0], original = lesson.materials[0].questions[0];
  const reopen = (banks: typeof current[]) => {
    vi.mocked(loadSpokenCorpora).mockResolvedValueOnce([...banks, partner]);
    return historyLesson('test', payload, original.prompt, []);
  };
  for (const banks of [[old, current], [current, old]]) {
    const next = await reopen(banks);
    expect(next?.communityPackageId).toBe(current.communityPackageId);
    expect(next?.materials[0].questions[0]).toMatchObject({ id: original.id, prompt: original.prompt });
  }
  expect(await reopen([old])).toMatchObject({ communityPackageId: old.communityPackageId });
  expect(await reopen([{ ...old, communityPackageId: '1'.repeat(64) }, current])).toBeUndefined();
});
