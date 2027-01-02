import { expect, it } from 'vitest';
import fc from 'fast-check';
import { afterListeningQuestion, answerPointCount, englishWords, quantityBudget, questionSlots, readingWordCount } from '../src/shared/practiceQuantity';
import { taskMinutes } from '../src/shared/practiceWorkspace';
import { asTestLesson, scoreParts, validateAnswer, type Question } from '../src/shared/content';
import { choose } from '../src/core/practiceAssembly';
import { organizePractice, listeningAnswerSpans, listeningSpacingValid } from '../src/core/practiceOrganization';
import { quantityFixture } from './fixtures/quantity-lessons';
const english = (en: string) => ({ en, 'zh-Hans': en, 'zh-Hant': en });

it.each([[150,2],[300,4],[500,5],[800,7],[1000,9],[1500,11],[2000,12]])('reading baseline: %i words gives %i answer points', (length, expected) => {
  expect(quantityBudget('reading', length).baseline).toBe(expected);
});
it.each([[30,2],[60,3],[120,5],[180,7],[300,11],[480,14],[720,18],[900,20]])('listening baseline: %i seconds gives %i answer points', (length, expected) => {
  expect(quantityBudget('listening', length).baseline).toBe(expected);
});
it('interpolates monotonically across every boundary, handles invalid inputs and caps whole materials', () => {
  for (const skill of ['reading','listening'] as const) {
    let previous = 0;
    for (let length = 1; length <= 4000; length++) { const plan = quantityBudget(skill, length); expect(plan.baseline - previous).toBeGreaterThanOrEqual(0); expect(plan.baseline - previous).toBeLessThanOrEqual(1); expect(plan.baseline).toBeLessThanOrEqual(skill === 'reading' ? 12 : 20); previous = plan.baseline; }
    for (const value of [undefined, 0, -1, NaN, Infinity]) expect(quantityBudget(skill, value).baseline).toBe(0);
  }
  expect(quantityBudget('reading', 2001).preferSegments).toBe(true); expect(quantityBudget('listening', 901).preferSegments).toBe(true);
  fc.assert(fc.property(fc.integer({ min: 1, max: 100000 }), length => { expect(quantityBudget('reading', length + 1).baseline).toBeGreaterThanOrEqual(quantityBudget('reading', length).baseline); }));
});
it('counts only source English, with consistent compounds, abbreviations and duplicate paragraph handling', () => {
  expect(englishWords("I'm well-known in the U.S.A. with twenty-one tasks.")).toHaveLength(8);
  expect(readingWordCount({ blocks: [{ id: 'a', text: 'Home\n\nThe well-known author lives in the U.S.A.\n\n中文译文' }, { id: 'b', text: 'The well-known author lives in the U.S.A.' }, { id: 'v', title: 'Vocabulary', text: 'word word word' }] })).toBe(7);
});
it('estimates one playback per recording and includes the questions in every group', () => {
  const { lesson } = quantityFixture(400, 255);
  expect(taskMinutes(lesson)).toBe(6);
  lesson.materials[1].audio!.src = '/audio/test-quantity/second.mp3';
  expect(taskMinutes(lesson)).toBe(10);
  expect(taskMinutes({ ...lesson, expectedMinutes: 14 })).toBe(14);
  expect(taskMinutes(quantityFixture(120).lesson)).toBe(3);
});
it('rounds the total time once, independently of material order', () => {
  const { lesson } = quantityFixture(400);
  lesson.materials = [400, 135, 370, 175].map((words, i) => {
    const material = quantityFixture(words).lesson.materials[0];
    material.id = 'reading-' + i;
    material.questions[0].id = 'first-' + i;
    material.questions.push({ ...material.questions[0], id: 'second-' + i });
    return material;
  });
  expect(taskMinutes(lesson)).toBe(13);
  lesson.materials.reverse();
  expect(taskMinutes(lesson)).toBe(13);
  lesson.materials[0].blocks[0].text += ' extra';
  expect(taskMinutes(lesson)).toBe(14);
});
it('does not add a minute when fractional audio durations total exactly five minutes', () => {
  const { lesson } = quantityFixture(200, 47.2);
  const second = lesson.materials[1].audio!;
  second.src = '/audio/test-quantity/another.mp3';
  second.duration = 252.8;
  expect(taskMinutes(lesson)).toBe(6);
  second.duration += .001;
  expect(taskMinutes(lesson)).toBe(7);
});
it('counts groups by actual independent inputs, including long answers and ordinary multi-selection tasks', () => {
  const q = quantityFixture(300).lesson.materials[0].questions[0];
  const gaps = { kind: 'gap-fill', gaps: Array.from({ length: 4 }, () => ({})) } as Question;
  expect(answerPointCount([q,q,q,gaps])).toBe(7);
  expect(questionSlots({ kind: 'completion', answer: 'more than one word' } as Question)).toBe(1);
  expect(questionSlots({ kind: 'evidence', accepted: [0,1] } as Question)).toBe(1);
  const response: Question = { kind: 'response', id: 'independent', blockId: q.blockId, prompt: 'Answer both questions.', parts: ['Who arrived?', 'Where did they go?'], criteria: [english('Use evidence.'),english('Retain scope.')], explanation: english('Unscored.'), evidence: q.evidence };
  expect(questionSlots(response)).toBe(2); expect(() => validateAnswer(response, ['Maya','The station'])).not.toThrow();
  expect(() => validateAnswer(response, ['Maya',''])).toThrow(); expect(scoreParts(response, ['Maya','The station'])).toHaveLength(2);
});
it.each([150,300,500,800,1000,1500,2500])('applies one reading budget to an oversized old bank at %i words without mutating it', length => {
  const { lesson } = quantityFixture(length), original = structuredClone(lesson);
  const prepared = organizePractice(lesson);
  expect(lesson).toEqual(original);
  for (const material of prepared.materials) { expect(answerPointCount(material.questions)).toBe(material.quantity!.target); expect(answerPointCount(material.questions)).toBeLessThanOrEqual(quantityBudget('reading', length).maximum); expect(material.quantity?.actual).toBe(answerPointCount(material.questions)); }
  expect(answerPointCount(prepared.materials.flatMap(m => m.questions))).toBeLessThanOrEqual(12);
  expect(organizePractice(prepared)).toEqual(prepared);
  expect(asTestLesson(prepared).materials.map(m => m.questions.map(q => q.id))).toEqual(prepared.materials.map(m => m.questions.map(q => q.id)));
  expect(organizePractice({ ...lesson, organization: 'material-v1' }).materials.every(m => !!m.quantity)).toBe(true);
});
it.each([120,180,300,480,720,1200])('supplements listening through independent aligned sentences at %i seconds', seconds => {
  const { lesson, bank } = quantityFixture(400, seconds), prepared = organizePractice(lesson, [bank]);
  expect(answerPointCount(prepared.materials.flatMap(m => m.questions))).toBeLessThanOrEqual(20);
  for (const material of prepared.materials) {
    expect(material.quantity!.actual).toBe(material.quantity!.target); expect(material.quantity!.actual).toBeGreaterThan(2); expect(material.quantity!.actual).toBeLessThanOrEqual(quantityBudget('listening', seconds).maximum);
    expect(listeningSpacingValid(material.questions, 'B2')).toBe(true);
    const spans = material.questions.flatMap(listeningAnswerSpans); expect(spans.at(-1)!.audioEnd).toBeGreaterThan(seconds * .7);
  }
});
it('keeps visible B1 main-point options out of listening gaps while replaying recorded prompts', async () => {
  const { mainPointListeningLesson, mainPointListeningSources } = await import('../src/core/b1Listening');
  for (const seed of [1, 6, 18]) {
    const raw = mainPointListeningLesson(mainPointListeningSources, new Set(), seed)!;
    const organized = organizePractice(raw);
    for (const lesson of [organized, asTestLesson(organized)]) for (const material of lesson.materials) {
      const [main, gap] = material.questions;
      expect(material.questions).toHaveLength(2);
      if (!('options' in main) || !('kind' in gap) || gap.kind !== 'completion') throw new Error('Unexpected main point or gap');
      expect(main.options).not.toContain(gap.prompt.split('\n').at(-1)!.replace('________', gap.answer));
    }
    if (seed !== 6) continue;
    const material = raw.materials[0], oldPrompt = 'Listen and complete with one word from the recording.\nGenerally, we do not use “appeal” for ________, everyday requests.';
    const prompts = new Map(organized.materials.flatMap(item => item.questions.map(q => [q.id, q.prompt] as const)));
    prompts.delete(organized.materials[0].questions[1].id);
    prompts.set(material.id.slice(0, 40) + '-extra-0-0', oldPrompt);
    expect(organizePractice(raw, [], [], prompts).materials[0].questions[1].prompt).toBe(oldPrompt);
  }
});

it('does not show the full sentence of a listening gap as an evidence distractor', () => {
  const { lesson, bank, timelines } = quantityFixture(100, 180);
  for (const [index, material] of lesson.materials.entries()) {
    const q = material.questions[0];
    const spans = [0, 4, 9].map(i => ({ ...timelines[index][i], blockId: q.blockId }));
    material.questions = [{ kind: 'evidence', id: q.id, blockId: q.blockId, prompt: q.prompt, accepted: [0],
      spans, evidence: q.evidence, hints: q.hints, explanation: english('The first report.') }];
  }
  for (const material of organizePractice(lesson, [bank], ['evidence', 'completion']).materials) {
    const evidence = material.questions.find(q => 'spans' in q);
    if (!evidence || !('spans' in evidence)) throw new Error('Missing evidence question');
    expect(material.questions.length).toBeGreaterThan(1);
    for (const q of material.questions) if ('kind' in q && q.kind === 'completion') {
      expect(evidence.spans.map(s => s.text)).not.toContain(q.prompt.split('\n').at(-1)!.replace('________', q.answer));
    }
  }
});

it('keeps grouped listening gaps out of other visible choices while retaining saved combinations', () => {
  const material = quantityFixture(100, 90).lesson.materials[0];
  const { blockId, hints } = material.questions[0], explanation = english('Check the recording.');
  const first = 'The café served fresh pears.', next = "The team didn't study German.", last = 'The train arrived at noon.';
  const text = [first, next, last].join(' ');
  material.blocks[0].text = text;
  const span = (word: string, time: number) => ({ start: text.indexOf(word), end: text.indexOf(word) + word.length,
    audioStart: time, audioEnd: time + 3 });
  const gap: Question = { id: 'gaps', kind: 'gap-fill', blockId, hints, explanation, prompt: 'Complete the extract.',
    passage: "The café served fresh {{g1}}. The team didn't study {{g2}}.", evidence: { ...span(first + ' ' + next, 0), audioEnd: 23 },
    gaps: ['pears', 'German'].map((answer, i) => ({ id: 'g' + (i + 1), answer, accepted: [answer], maxWords: 1, evidence: span(answer, 20 * i) })) };
  const common = { id: 'other', blockId, hints, prompt: 'What is the main point?', evidence: span(last, 40) };
  const steps = [first, next, last];
  const others: Question[] = [
    { ...common, options: [first.normalize('NFD'), last], answer: 1, explanations: [explanation, explanation] },
    { ...common, options: [first.slice(0, -1), last], answer: 1, explanations: [explanation, explanation] },
    ...['“' + first + '”', '"' + first + '"', '‘' + first + '’', "'" + next + "'", '“ ' + first + ' ”'].map(quote => ({
      ...common, prompt: 'Who said ' + quote + '?', options: ['A', 'B'], answer: 1, explanations: [explanation, explanation],
    })),
    { ...common, options: [first.replace(' served', '\nserved'), last], answer: 1, explanations: [explanation, explanation] },
    { ...common, options: [first + ' ' + next, last], answer: 1, explanations: [explanation, explanation] },
    { ...common, prompt: first + ' What came next?', options: ['A', 'B'], answer: 1, explanations: [explanation, explanation] },
    { ...common, kind: 'sequence', steps, acceptedOrders: [steps], explanation },
    { ...common, kind: 'matching', choices: steps, pairs: [{ label: 'Train', answer: last }, { label: 'Team', answer: next }], explanation },
  ];
  for (const other of others) {
    const pool = [gap, other];
    material.questions = pool;
    expect(choose(material, pool, 4, 'listening', 'B2')).toEqual([gap]);
    expect(choose(material, pool, 4, 'listening', 'B2', new Map(), true)).toEqual(pool);
  }
});

it('reduces repetitions and tight timelines, and labels conservative fallback times as estimates', () => {
  const { lesson, bank } = quantityFixture(400, 120);
  const approximate = organizePractice(lesson);
  expect(approximate.materials.some(m => m.quantity?.timing === 'estimated')).toBe(true);
  const tight = structuredClone(lesson); tight.targetLevel = 'A1';
  for (const record of bank.records) for (const clip of record.clips) for (const [index, segment] of clip.segments.entries()) { segment.audioStart = index; segment.audioEnd = index + .5; }
  const limited = organizePractice(tight, [bank]); expect(limited.materials.every(m => m.quantity!.actual < m.quantity!.baseline && m.quantity!.reasons.includes('timing-spacing'))).toBe(true);
  const repeated = quantityFixture(300).lesson;
  for (const m of repeated.materials) m.blocks[0].text = 'A cat sat. '.repeat(100);
  expect(organizePractice(repeated).materials.every(m => m.quantity!.actual < 4)).toBe(true);
});

it('ranks copied questions by authored ID without rescanning the source bank', () => {
  const { lesson, timelines } = quantityFixture(100);
  const material = lesson.materials[0], template = material.questions[0];
  let reads = 0;
  material.questions = Array.from({ length: 1000 }, (_, index) => ({
    ...template, get id() { reads++; return 'source-' + index; }, evidence: timelines[0][index % 10],
  }));
  const first = { ...material.questions[0] }, last = { ...material.questions.at(-1)! };
  const supplement = { ...last, id: 'supplement' };
  reads = 0;
  expect(choose(material, [first, supplement, last], 2, 'reading', 'B2')).toEqual([first, last]);
  expect(reads).toBeLessThan(material.questions.length * 2);
});

it('selects a representative subset from an oversized bank and preserves complete groups', () => {
  const { lesson } = quantityFixture(1000);
  for (const material of lesson.materials) {
    const template = material.questions[0];
    const text = material.blocks[0].text;
    material.questions = Array.from(text.matchAll(/[^.]+\./g), (match, index) => ({ ...template, id: `${material.id}-bank-${index}`, evidence: { start: match.index, end: match.index + match[0].length } }));
  }
  const prepared = organizePractice(lesson, [], ['choice']);
  expect(answerPointCount(prepared.materials.flatMap(m => m.questions))).toBe(12);
  for (const m of prepared.materials) {
    expect(m.questions.every(q => lesson.materials.find(old => old.id === m.id)!.questions.some(old => old.id === q.id))).toBe(true);
    expect(m.questions.at(-1)!.evidence.start).toBeGreaterThan(m.blocks[0].text.indexOf('laboratories'));
  }
  const grouped = quantityFixture(300).lesson;
  for (const m of grouped.materials) {
    const q = m.questions[0]; m.blocks[0].text = 'This is a report. ' + 'the '.repeat(145); q.evidence = { start: 0, end: 17 };
    m.questions = [{ kind: 'response', id: q.id, blockId: q.blockId, prompt: '1. Who wrote the report?\n2. Which village was described?', criteria: [english('Use the source.'), english('Retain scope.')], explanation: english('Unscored.'), hints: q.hints, evidence: q.evidence }];
  }
  const groups = organizePractice(grouped);
  expect(groups.materials.every(m => m.questions.length === 1 && questionSlots(m.questions[0]) === 2 && m.quantity!.actual === 2)).toBe(true);
});

it('only infers response parts that fit the same limits as authored parts', () => {
  const { lesson } = quantityFixture(150);
  for (const [index, material] of lesson.materials.entries()) {
    const { id, blockId, hints, evidence } = material.questions[0];
    material.questions = [{ kind: 'response', id, blockId, hints, evidence, prompt: '1. ' + 'x'.repeat(1000 + index) + '\n2. Where?',
      criteria: [english('Use the source.'), english('Retain scope.')], explanation: english('Unscored.') }];
  }
  const prepared = organizePractice(lesson);
  const [first, second] = prepared.materials.map(material => material.questions.find(question => 'criteria' in question));
  expect(first).toMatchObject({ parts: ['x'.repeat(1000), 'Where?'] });
  expect(second).toEqual(lesson.materials[1].questions[0]);
  expect(() => validateAnswer(second!, 'One answer.')).not.toThrow();
});

it('checks supplemental sequences against repeated paragraphs and other blocks', () => {
  const { lesson } = quantityFixture(300);
  const first = 'Mira waited outside the café.';
  const opening = [first, 'The bus arrived at the corner.', 'The driver opened the door.'].join(' ');
  const valid = ['She showed him her ticket.', 'She walked to the last row.', 'She took the window seat.'];
  for (const [index, material] of lesson.materials.entries()) {
    material.blocks[0].text = [opening, valid.join(' '), 'We pass a red car. '.repeat(30)].join('\n\n');
    material.blocks.push({ id: 'extra-' + index, text: index ? opening : first.normalize('NFD').replace(' ', '  ') });
  }
  for (const material of organizePractice(lesson, [], ['sequence']).materials) {
    expect(material.questions).toHaveLength(1);
    const [question] = material.questions;
    if (!('steps' in question)) throw new Error('Expected sequence');
    expect(question.acceptedOrders).toEqual([valid]);
    expect(material.blocks[0].text.slice(question.evidence.start, question.evidence.end).trim()).toBe(valid.join(' '));
  }
});

it('uses complete quoted sentences in both supplemental orders and cross-block repeat checks', () => {
  const first = '“When does the bus arrive?” asked the passenger outside the café.';
  const opening = [first, 'The bus arrived at the corner.', 'The driver opened the door.'];
  const valid = ['She showed him her ticket.', 'She walked to the last row.', 'She took the window seat.'];
  for (const repeated of [false, true]) {
    const { lesson } = quantityFixture(300);
    const selected = repeated ? valid : opening;
    for (const [index, material] of lesson.materials.entries()) {
      material.blocks[0].text = [opening.join(' '), ...(repeated ? [valid.join(' ')] : []), 'We pass a red car. '.repeat(30)].join('\n\n');
      if (repeated) material.blocks.push({ id: 'extra-' + index, text: first.normalize('NFD').replace(' ', '  ') });
    }
    for (const material of organizePractice(lesson, [], ['sequence']).materials) {
      expect(material.questions).toHaveLength(1);
      const [question] = material.questions;
      if (!('steps' in question)) throw new Error('Expected sequence');
      expect(question.acceptedOrders).toEqual([selected]);
      expect(material.blocks[0].text.slice(question.evidence.start, question.evidence.end).trim()).toBe(selected.join(' '));
    }
  }
});

it('keeps unambiguous years when another paragraph can answer the same blank', () => {
  const { lesson } = quantityFixture(300);
  for (const material of lesson.materials) {
    material.blocks[0].text = 'The team won the cup in 2001. The stadium opened in 1988. The coach retired in 2007.\n\n'
      + 'The team  won the cup in 2004.\n\n' + 'We pass a red car. '.repeat(30);
  }
  for (const material of organizePractice(lesson, [], ['table']).materials) {
    const [question] = material.questions;
    if (!('rows' in question)) throw new Error('Expected table');
    expect(question.rows.map(row => row.answer)).toEqual(['1988', '2007']);
    const { start, end } = question.evidence;
    expect(material.blocks[0].text.slice(start, end)).toBe('The stadium opened in 1988.');
  }
});

it('keeps gaps timed when the quoted words refer to the main point', () => {
  const question = quantityFixture(300, 180).lesson.materials[0].questions[0];
  const gap: Question = { kind: 'completion', id: 'gap', blockId: question.blockId,
    prompt: 'Listen and complete the sentence:\nThe overall cost was ________.', answer: 'high', accepted: ['high'],
    explanation: english('The recording says high.'), evidence: { start: 21, end: 25, audioStart: 1, audioEnd: 4 } };
  const grouped: Question = { kind: 'gap-fill', id: 'gaps', blockId: question.blockId,
    prompt: 'Complete the overall cost figures.', passage: '{{g1}} and {{g2}}', explanation: gap.explanation,
    evidence: { start: 0, end: 12, audioStart: 1, audioEnd: 22 },
    gaps: [{ id: 'g1', answer: 'ten', accepted: ['ten'], maxWords: 1, evidence: { start: 0, end: 3, audioStart: 1, audioEnd: 4 } },
      { id: 'g2', answer: 'four', accepted: ['four'], maxWords: 1, evidence: { start: 8, end: 12, audioStart: 19, audioEnd: 22 } }] };
  for (const item of [gap, grouped]) {
    expect(afterListeningQuestion(item)).toBe(false);
    expect(listeningAnswerSpans(item)).toHaveLength(questionSlots(item));
    expect(listeningSpacingValid([question, item], 'B2')).toBe(false);
  }
  expect(afterListeningQuestion({ ...question, prompt: 'What is the main point?' })).toBe(true);
});

it('allows extra listening time when a single answer relies on an estimated second range', () => {
  const { lesson, timelines } = quantityFixture(100, 100);
  const q = lesson.materials[0].questions[0], [first, second, next] = timelines[0];
  const additional = { blockId: q.blockId, start: second.start, end: second.end, audioStart: 7, audioEnd: 10 };
  const exact = { ...q, additionalEvidence: [additional] };
  const estimate = { ...q, additionalEvidence: [{ ...additional, audioTiming: 'estimated' as const }] };
  const following = { ...q, id: 'next', evidence: { start: next.start, end: next.end, audioStart: 20, audioEnd: 22 } };
  expect(listeningAnswerSpans(estimate)).toMatchObject([{ audioStart: first.audioStart, audioEnd: 10, audioTiming: 'estimated' }]);
  expect(listeningSpacingValid([exact, following], 'B2')).toBe(true);
  expect(listeningSpacingValid([estimate, following], 'B2')).toBe(false);
  expect(listeningSpacingValid([estimate, { ...following, evidence: { ...following.evidence, audioEnd: 25 } }], 'B2')).toBe(true);
  lesson.materials[0].questions = [estimate, following];
  const prompts = new Map(lesson.materials.flatMap(m => m.questions.map(item => [item.id, item.prompt] as const)));
  const replay = organizePractice(lesson, [], [], prompts);
  expect(replay.materials[0].questions.map(item => item.id)).toEqual([q.id, following.id]);
});

it('checks every timed gap, long evidence overlap, slow-level and heavy-input spacing', () => {
  const q = quantityFixture(300, 180).lesson.materials[0].questions[0];
  const timed = (start: number, end: number) => ({ ...q, evidence: { ...q.evidence, audioStart: start, audioEnd: end } });
  expect(listeningSpacingValid([timed(0, 2), timed(13, 14)], 'B2')).toBe(true);
  expect(listeningSpacingValid([timed(0, 2), timed(13, 14)], 'A2')).toBe(false);
  expect(listeningSpacingValid([timed(0, 20), timed(10, 40)], 'B2')).toBe(false);
  const gaps = { kind: 'gap-fill', id: 'timed-gaps', prompt: 'Complete.', blockId: q.blockId, evidence: { start: 0, end: 100, audioStart: 0, audioEnd: 60 }, gaps: [{ evidence: { start: 0, end: 5, audioStart: 0, audioEnd: 2 } }, { evidence: { start: 50, end: 55, audioStart: 9, audioEnd: 10 } }] } as Question;
  expect(listeningSpacingValid([gaps], 'B2')).toBe(false);
  const longPrompt = { ...timed(13, 14), prompt: 'Long options and a demanding prompt. '.repeat(12) };
  expect(listeningSpacingValid([timed(0, 2), longPrompt], 'B2')).toBe(false);
  const invalid = structuredClone(quantityFixture(300, 180).lesson); delete invalid.materials[0].audio;
  expect(() => organizePractice(invalid)).toThrow();
  for (const m of invalid.materials) { delete m.audio; m.blocks[0].text = '中文'; }
  invalid.skill = 'reading'; invalid.materials.forEach(m => m.questions.forEach(q => { q.evidence = { start: 0, end: 1 }; }));
  expect(() => organizePractice(invalid)).toThrow('NO_USABLE_CONTENT');
  const global = quantityFixture(800, 180);
  for (const material of global.lesson.materials) {
    const q = material.questions[0];
    material.questions = [{ ...q, prompt: 'What is the main point?' }, { ...q, id: `${q.id}-duplicate`, prompt: 'What is the main idea?' }];
  }
  expect(organizePractice(global.lesson, [global.bank]).materials.every(m => m.questions.filter(q => /main (point|idea)/.test(q.prompt)).length <= 1)).toBe(true);
  const partial = quantityFixture(400, 180);
  for (const record of partial.bank.records) for (const clip of record.clips) for (const segment of clip.segments) { segment.start += 4; segment.text = segment.text.slice(4); }
  expect(organizePractice(partial.lesson, [partial.bank]).materials.every(m => m.quantity!.timing === 'estimated')).toBe(true);
});
