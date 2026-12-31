import { expect, it } from 'vitest';
import { answerExplanation, audioAttribution, teachingCopy, teachingExample } from '../src/app/teachingCopy';
import sources from '../public/audio/a1-sentences/NUMERIC.json';
import { sentenceNumericLesson } from '../src/core/beginnerListening';
import { loadInstructionLocale } from '../src/locales/teaching';
import { languages } from '../src/shared/languages';

it('keeps numeric lessons readable without changing saved text, keys or credits', async () => {
  const time = sentenceNumericLesson(sources.time, new Set(), 0, 'time')!;
  const count = sentenceNumericLesson(sources.count, new Set(), 0, 'count')!;
  const before = structuredClone([time, count]);
  expect(teachingCopy(time.teaching, 'en')?.text).toContain('Noon is 12 p.m. Midnight is 12 a.m.');
  expect(teachingCopy(time.workedExample, 'en')?.text).toContain('→ 4:00 p.m.');
  expect(teachingCopy(count.workedExample, 'en')?.text).toContain('→ 4. Do not choose 5');
  expect(audioAttribution(time.materials[0].credit?.attribution)).toContain('by 6 dB');
  for (const locale of languages) {
    await loadInstructionLocale(locale);
    for (const value of [time.teaching, time.workedExample, count.workedExample]) {
      const copy = teachingCopy(value, locale)!;
      expect(copy.lang, locale).toBe(locale);
      expect(copy.text, locale).not.toMatch(/[\p{Script=Latin}\p{Script=Cyrillic}]{2}\d/u);
    }
  }
  expect([time, count]).toEqual(before);
});

it('keeps unknown instructions, quoted digits and other credits unchanged', () => {
  const lesson = sentenceNumericLesson(sources.count, new Set(), 0, 'count')!;
  const question = lesson.materials[0].questions[0];
  if (!('options' in question)) throw Error('Expected a choice');
  const text = '“Noon is12” and “choose5” are examples of missing spaces.';
  question.explanations[0].en = text;
  expect(answerExplanation(question, 0, 'en')).toEqual({ lang: 'en', text });
  expect(teachingCopy({ ...lesson.goal, en: text }, 'en')?.text).toBe(text);
  expect(audioAttribution('User note. Gain reduced6dB before encoding; no speed/pitch change.')).toContain('reduced6dB');
  expect(audioAttribution()).toBeUndefined();
});

it('cleans saved example labels without modifying source statements or missing support', () => {
  expect(teachingExample(undefined)).toBeUndefined();
  for (const label of ['Unscored made-up transcript:', 'Made-up example:', 'Made-up examples:', 'Illustrative example:', 'Illustrative relation:'])
    expect(teachingExample(`${label} “A clear sentence.”`)).toBe('Example: “A clear sentence.”');
  for (const label of ['虚构文字示范（不评分）：', '虛構文字示範（不評分）：', '虚构示例：', '虛構示例：'])
    expect(teachingExample(`${label}“A clear sentence.”`)).toBe('示例：“A clear sentence.”');
  const source = 'Example: “The speaker said unscored work remained.” → “1903”.';
  expect(teachingExample(source)).toBe(source);
});

it('shows the saved listening sequence once and retains its order', () => {
  const text = '虚构文字示范（不评分）：“Mina opens a window. She looks at the garden. She closes the window.” → “Mina opens a window.” → “She looks at the garden.” → “She closes the window.”按材料给出的顺序排列完整句子，不推断事件发生的时间。';
  expect(teachingExample(text)).toBe('示例：“Mina opens a window.” → “She looks at the garden.” → “She closes the window.”按句子顺序排列。');
  expect(text).toContain('虚构文字示范（不评分）');
  const other = 'Made-up example: “Mira reads a note. She writes an answer. She closes the book.” → “Mira reads a note.” → “She writes an answer.” → “She closes the book.”';
  expect(teachingExample(other)).toBe('Example: “Mira reads a note.” → “She writes an answer.” → “She closes the book.”');
  const different = 'Example: “A different sentence.” → “First sentence.” → “Second sentence.” → “Third sentence.”';
  expect(teachingExample(different)).toBe(different);
});
