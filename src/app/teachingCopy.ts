import { instructionCopy } from '../locales';
import { explanationText, type Answer, type Lesson, type Locale, type Question } from '../shared/content';

// Only repair built-in wording after translation. Saved lessons and translation keys stay intact.
function teachingNumbers(text: string) {
  if (text.startsWith('Listen for hour, minutes and a.m./p.m.'))
    return text.replace('Noon is12 in the day; midnight is12 at night.', 'Noon is 12 p.m. Midnight is 12 a.m.');
  if (text.startsWith('Example: “Four boxes are green.'))
    return text.replace('→4. Do not choose5:', '→ 4. Do not choose 5:');
  if (text.startsWith('Example: “At four p.m. I am cooking.”')) return text.replace('→4:00', '→ 4:00');
  if (text.startsWith('Made-up example: “Mira’s work number is 321-0199.'))
    return text.replaceAll('work number321-', 'work number 321-');
  return text;
}

export function teachingCopy(value: Lesson['teaching'], locale: Locale) {
  if (!value) return;
  const { lang, text } = instructionCopy(value, locale);
  return { lang, text: lang === 'en' ? teachingNumbers(text) : text };
}

export function answerExplanation(question: Question, answer: Answer, locale: Locale) {
  const { lang, text } = instructionCopy(explanationText(question, answer, locale), locale);
  if (lang === 'en' && text.includes('The roll of6 is necessary to bring a home piece out'))
    return { lang, text: text.replace('The roll of6', 'A roll of 6')
      .replace('Rolling6 independently', 'Rolling a 6 independently')
      .replace('a roll6 turn', 'the turn after a roll of 6') };
  if (lang === 'en' && text.includes('The random-surfer explanation and Google1998'))
    return { lang, text: text.replace('explanation and Google1998', 'explanation and Google in 1998') };
  return { lang, text };
}

export function audioAttribution(value?: string) {
  return value?.startsWith('VOA Learning English, ') && value.endsWith(' Gain reduced6dB before encoding; no speed/pitch change.')
    ? value.replace(' Gain reduced6dB before encoding', ' Gain reduced by 6 dB before encoding') : value;
}

export function teachingExample(text: string | undefined) {
  return text
    ?.replace(/^(?:Unscored made-up transcript|Made-up examples?|Illustrative (?:example|relation)):\s*/i, 'Example: ')
    .replace(/^(?:虚构文字示范（不评分）|虛構文字示範（不評分）|虚构示例|虛構示例)[：:]\s*/, '示例：')
    .replace(/^((?:Example|示例)[:：]\s*)[“「]([^”」]+)[”」]\s*→\s*([“「]([^”」]+)[”」]\s*→\s*[“「]([^”」]+)[”」]\s*→\s*[“「]([^”」]+)[”」])/, (match, label, paragraph, steps, first, second, third) =>
      paragraph === [first, second, third].join(' ') ? label + steps : match)
    .replace(/Keep the complete sentences in the order given[.;] (?:do not infer when events happened|Do not guess when events happened)\./, 'Keep sentence order.')
    .replace('按材料给出的顺序排列完整句子，不推断事件发生的时间。', '按句子顺序排列。')
    .replace('按材料給出的順序排列完整句子，不推斷事件發生的時間。', '按句子順序排列。');
}
