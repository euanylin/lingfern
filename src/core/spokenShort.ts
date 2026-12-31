import { mainPointListeningLesson, mainPointListeningSources, conditionListeningLesson, conditionListeningSources, referenceListeningLesson, referenceListeningSources, motiveListeningLesson, motiveListeningSources, intentionListeningLesson, intentionListeningSources, procedureListeningLesson, procedureListeningSources } from './b1Listening';
import ruleListeningSources from '../../public/audio/a2-speech/RULE.json';
import { personalListeningLesson, actionOrderListeningLesson, stateChangeListeningLesson, statedReasonListeningLesson, statedRuleListeningLesson, shortIntegrationListeningLesson, integrationListeningSources } from './a2Listening';
import reasonListeningSources from '../../public/audio/a2-speech/REASON.json';
import changeListeningSources from '../../public/audio/a2-speech/UPDATE.json';
import orderListeningSources from '../../public/audio/a2-speech/ORDER.json';
import personalListeningSources from '../../public/audio/a2-speech/PERSONAL.json';
import { wordListeningLesson, wordListeningWords } from './wordListening';
import sentenceSources from '../../public/audio/a1-sentences/SENTENCES.json';
import wordSources from '../../public/ipa/SOURCES.json';
import meaningSources from '../../public/audio/a1-sentences/MEANING.json';
import numericSources from '../../public/audio/a1-sentences/NUMERIC.json';
import type { Lesson } from '../shared/content';
import type { Preferences } from '../shared/preferences';
import type { SentenceGap } from './beginnerListening';

type Group = {
  level: 'A1' | 'A2' | 'B1';
  kind: 'choice' | 'completion';
  group: string;
  sources: readonly { rootId: string; title: string; text?: string; audio: { duration: number } }[];
  generate: (input: unknown, seen: ReadonlySet<string>, seed: number) => Lesson | undefined;
  slot?: number;
  operation?: string;
};

// The picker and the automatic rotation must use exactly the same recordings, in this order.
export async function shortSources(level: Preferences['listening'], saved?: SentenceGap) {
  const groups: Group[] = [];
  const add = (level: Group['level'], kind: Group['kind'], group: string, sources: Group['sources'], generate: Group['generate'], slot?: number, operation?: string) =>
    groups.push({ level, kind, group, sources, generate, slot, operation });
  if (level === 'A1') {
    const { sentenceListeningLesson, sentencePolarityLesson, sentenceDescriptionLesson, sentenceMeaningLesson, sentenceNumericLesson } = await import('./beginnerListening');
    add('A1', 'completion', 'ipa', wordSources.filter(source => wordListeningWords.has(source.word)).map(source => ({ ...source, rootId: `ipa-word-${source.word}`, title: source.word, audio: { duration: source.duration } })), (input, seen, seed) => wordListeningLesson((input as Group['sources']).map(source => wordSources.find(word => `ipa-word-${word.word}` === source.rootId)!), seen, seed));
    add('A1', 'completion', 'audio-beginner', sentenceSources,
      (input, seen, seed) => sentenceListeningLesson(input, seen, seed, saved));
    add('A1', 'choice', 'audio-beginner', sentenceSources, sentencePolarityLesson);
    add('A1', 'choice', 'audio-beginner', sentenceSources, sentenceDescriptionLesson);
    for (const kind of ['location', 'instruction', 'verification'] as const) add('A1', 'choice', 'audio-beginner', meaningSources[kind], (input, seen, seed) => sentenceMeaningLesson(input, seen, seed, kind));
    for (const kind of ['count', 'time'] as const) add('A1', 'choice', 'audio-beginner', numericSources[kind], (input, seen, seed) => sentenceNumericLesson(input, seen, seed, kind));
    return groups;
  }
  for (const kind of ['need', 'preference'] as const) add('A2', 'choice', 'audio-a2', personalListeningSources[kind],
    (input, seen, seed) => personalListeningLesson(input, seen, seed, kind), kind === 'need' ? 5 : 6, `choice:heard-personal-${kind}`);
  add('A2', 'choice', 'audio-a2', orderListeningSources, actionOrderListeningLesson, 7, 'choice:heard-action-order');
  add('A2', 'choice', 'audio-a2', changeListeningSources, stateChangeListeningLesson, 8, 'choice:heard-state-change');
  add('A2', 'choice', 'audio-a2', reasonListeningSources, statedReasonListeningLesson, 9, 'choice:heard-stated-reason');
  add('A2', 'choice', 'audio-a2', ruleListeningSources, statedRuleListeningLesson, 10, 'choice:heard-stated-rule');
  add('A2', 'choice', 'audio-a2', integrationListeningSources, shortIntegrationListeningLesson, 11, 'choice:heard-short-integration');

  add('B1', 'choice', 'audio-b1', mainPointListeningSources, mainPointListeningLesson, 6, 'choice:main-point');
  add('B1', 'choice', 'audio-b1', conditionListeningSources, conditionListeningLesson, 7, 'choice:condition-outcome');
  add('B1', 'choice', 'audio-b1', referenceListeningSources, referenceListeningLesson, 8, 'choice:reference');
  add('B1', 'choice', 'audio-b1', motiveListeningSources, motiveListeningLesson, 9, 'choice:narrative-motive');
  add('B1', 'choice', 'audio-b1', intentionListeningSources, intentionListeningLesson, 10, 'choice:specific-intention');
  add('B1', 'choice', 'audio-b1', procedureListeningSources, procedureListeningLesson, 11, 'choice:procedural-plan');
  return groups.filter(group => group.level === level);
}
