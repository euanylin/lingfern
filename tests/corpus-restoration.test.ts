import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { corpusMaterial } from '../src/core/corpus';
import { corpusDates, corpusEvidence, corpusRestoration, corpusSequence, restorationWords } from '../src/core/corpusExercises';
import { matchesSavedPrompt, matchesShortGap, restorationSentence, timedGap } from '../src/core/corpusSegments';
import { score } from '../src/shared/content';

it('never asks for a fragment of a word as the missing word', () => {
  const text = 'At a café, read a résumé. See the encyclopædia, co‐author, decision‑making and resume\u0301.';
  expect(corpusRestoration('At a café.', 0, undefined, true)).toBeUndefined();
  expect([...restorationWords(text)]).toEqual([]);
  expect([...restorationWords('𐐀author author𐐀 co\u00adauthor')]).toEqual([]);
  const sentence = text + ' Stop—listen.';
  expect(corpusRestoration(sentence, 0)).toMatchObject({
    answer: 'listen', text: text + ' Stop—________.',
    evidence: { start: sentence.indexOf('listen'), end: sentence.length - 1 },
  });
});

it.each([false, true])('keeps gap context and source coordinates around a title (spoken %s)', spoken => {
  const title = 'Kinect Adventures! uses full body motion to play.';
  const text = 'We tried a game today. ' + title + ' The next round starts at noon.';
  const start = text.indexOf('motion');
  expect(restorationSentence(text, { start, end: start + 6 }, spoken)).toMatchObject({
    index: text.indexOf('Kinect'), gap: title.replace('motion', '________'), cue: '',
  });
  const repeated = title + ' ' + title.replace('motion', 'tracking');
  const second = repeated.indexOf('tracking');
  expect(restorationSentence(repeated, { start: second, end: second + 8 }, spoken)).toMatchObject({
    gap: title.replace('motion', '________'), cue: 'Use match 2 of 2. ',
  });
});

it('matches a shorter recorded gap only at its reviewed position with the same occurrence cue', () => {
  const first = 'Kinect Adventures! uses full body motion to play.';
  const second = first.replace('motion', 'tracking'), text = first + ' ' + second;
  const current = 'Listen and complete the sentence:\nKinect Adventures! uses full body ________ to play.';
  const previous = 'Use match 2 of 2 (about 8 s). Listen and complete the sentence:\nuses full body ________ to play.';
  const evidence = { start: text.indexOf('tracking'), end: text.length, audioStart: 8.9 };
  expect(matchesShortGap(text, current, previous, 'tracking', evidence)).toBe(true);
  expect(matchesShortGap(text, current, previous.replace('2 of', '1 of'), 'tracking', evidence)).toBe(false);
  expect(matchesShortGap(text, current, previous.replace('8 s', '9 s'), 'tracking', evidence)).toBe(false);
  expect(matchesShortGap(text, current, previous, 'motion', evidence)).toBe(false);
  expect(matchesShortGap(text, current, previous, 'tracking', { ...evidence, end: evidence.start + 1 })).toBe(false);
});

it.each(['\u00ad', '\u200b', '\u2060', '\ufeff'])('keeps copied words intact and compares their visible spelling (%j)', mark => {
  const text = `I play foot${mark}ball. I play basketball.`;
  expect([...restorationWords(`foot${mark}ball`, undefined, true)]).toEqual([]);
  const start = text.indexOf('basketball');
  expect(restorationSentence(text, { start, end: start + 10 })).toMatchObject({ index: text.lastIndexOf('I'), cue: 'Use match 2 of 2. ' });

  const first = 'Mira walked to the railway station', second = first.replace('Mira', 'Mi' + mark + 'ra');
  const last = 'A bus stopped at a nearby bridge.', source = [first + '.', second + '.', last].join(' ');
  expect(corpusSequence(source, 0)).toBeUndefined();
  expect(corpusDates(`${first} in 1999. ${second} in 2000.`, 0)).toBeUndefined();
  expect(() => corpusEvidence(source, { prompt: 'Where?', evidenceText: last, explanation: last }, 0)).toThrow('INSUFFICIENT_SOURCE_SPANS');
});

it('uses the same boundaries for annotated tokens without changing source offsets or lemma hints', () => {
  const text = 'co‑author resume\u0301 library';
  const tokens = ['author', 'resume', 'library'].map(lemma => {
    const start = text.indexOf(lemma);
    return { start, end: start + lemma.length, lemma, pos: 'NOUN' as const };
  });
  const language = { generator: 'spacy-3.8.16/en_core_web_sm-3.8.0' as const, modelSha256: 'a'.repeat(64), reviewStatus: 'pending' as const, tokens };
  expect([...restorationWords(text, language)]).toEqual([{ word: 'library', index: text.indexOf('library') }]);
});

it('distinguishes matching gaps without changing the sentence or giving the answer in a hint', () => {
  const source = JSON.parse(readFileSync('public/corpus/additional.json', 'utf8')).records[0];
  const text = 'What is creativity? What is consciousness? What is tea?';
  const passage = { ...source.passages[0], wordCount: 9, text };
  for (const [seed, word] of ['creativity', 'consciousness'].entries()) {
    const question = corpusMaterial({ source, passage }, seed, 'B1', 'completion')!.questions[0];
    expect(question.prompt).toBe('Use match ' + (seed + 1) + ' of 3. Fill in the missing word:\nWhat is ________?');
    expect(score(question, word).correct).toBe(true);
    expect(score(question, seed ? 'creativity' : 'consciousness').correct).toBe(false);
    expect(JSON.stringify(question.hints)).not.toContain(word);
    expect(text.slice(question.evidence.start, question.evidence.end).trim()).toBe('What is ' + word + '?');
  }
});

it('counts visible occurrences including repeated lines and ignores identical answers', () => {
  const text = 'He sings.\r\nHe sings.\r\nHe runs.';
  const line = restorationSentence(text, { start: text.indexOf('runs'), end: text.length - 1 }, true)!;
  expect(line).toMatchObject({ gap: 'He ________.', cue: 'Use match 3 of 3. ' });
  const saved = 'Listen and complete the sentence:\n' + line.gap;
  const prompt = timedGap(line.cue + saved, 6.1);
  expect(prompt).toBe('Use match 3 of 3 (about 6 s). ' + saved);
  expect(matchesSavedPrompt(prompt, saved)).toBe(true);
  expect(matchesSavedPrompt(prompt, prompt.replace('3 of', '1 of'))).toBe(false);
  expect(restorationSentence('He sings. He sings.', { start: 3, end: 8 })?.cue).toBe('');
  expect(restorationSentence('He sings. He still sings.', { start: 3, end: 8 })?.cue).toBe('');
});
