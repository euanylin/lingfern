import { compareTimestamps } from '../shared/timestamps';
import { interestWords, validateInterests } from '../shared/topicMatch';
export { corpusInterestMatch } from '../shared/topicMatch';
import {
  disagreementSynthesisPrompt, disagreementSynthesisOperation,
  faithfulParaphrasePrompt, faithfulParaphraseOperation,
  complexPragmaticsPrompt, complexPragmaticsOperation,
  layeredPositionPrompt, layeredPositionOperation,
  rhetoricalFunctionPrompt, rhetoricalFunctionOperation,
  nuancedMeaningPrompt, nuancedMeaningOperation,
  informationDensityPrompt, informationDensityOperation,
  indirectStancePrompt, indirectStanceOperation,
  argumentBoundariesPrompt, argumentBoundariesOperation,
  registerAudiencePrompt, registerAudienceOperation,
  discourseOrganizationPrompt, discourseOrganizationOperation,
  implicitIntentionPrompt, implicitIntentionOperation,
  viewAttributionPrompt, viewAttributionOperation,
  informationSynthesisPrompt, informationSynthesisOperation,
  speakerAttitudePrompt, speakerAttitudeOperation,
  qualifiedConcessionPrompt, qualifiedConcessionOperation,
  comparisonPrompt, comparisonOperation,
  claimExampleOperation,
  proceduralPlanPrompt,
  specificIntentionPrompt,
  narrativeMotivePrompt,
  conditionalMeaningPrompt,
  mainPointPrompt,
  referencePrompt,
} from './corpusPrompts';
import shortListeningOverlaps from '../../content/corpus/short-listening-overlaps.json';
import type { Attempt, Session } from '../data/db';
import type { GoalReview } from '../data/goalReview';
import { teachingSupport, type Lesson, type CorpusQuestionKind } from '../shared/content';
import type { Preferences } from '../shared/preferences';

import { startingBounds } from './corpusBounds';
export { startingBounds } from './corpusBounds';

// Match transfer tasks by prompt so the same operation uses a new source.
export const pairedReliancePrompt = 'In the paired statement, match each reliance to what needs it.';
export const pairedRelianceOperation = `matching:${pairedReliancePrompt}`;
export const yearTablePrompts = {
  reading: 'Complete each sentence with the year given in the passage.',
  listening: 'Listen and complete the years in the table. Write each year in digits.',
  supplement: 'Complete each event with its stated year. Keep the timing qualifications.',
} as const;
export const qualificationPrompt = 'Which sentence uses wording that marks a claim as a belief, inference or possibility?';
export const politeRequestPrompt = 'Which interpretation preserves the speaker’s request?';
export const qualifiedTimingPrompt = 'Which summary preserves the timing qualification and what it applies to?';
export const concessiveRelationPrompt = 'Which wording preserves the stated concession and its context?';
export const explicitContrastPrompt = 'Which wording preserves the stated contrast with the previous claim?';
export const negatedNecessityPrompt = 'Which wording preserves the statement’s qualification?';
export const outcomePrompt = 'Which wording preserves the stated development-to-result relation?';
export const qualifiedCausePrompt = 'How does the sentence distinguish what happened from its proposed explanation?';
export const actionSelectionPrompt = 'What must the player do';
export const statedOriginPrompt = 'Where does ';
export const statedIntentionPrompt = 'What does “I want to” mean here?';
export const personalGoalPrompts = { need: 'Read the stated need.', preference: 'Read the stated preference.', update: 'Read the updated statement.', reason: 'Read the stated reason.', rule: 'Read the stated rule.', integration: 'Combine two stated clues.' } as const;
export const plannedOrderPrompt = 'What is the planned order of these actions?';
export const workPhonePrompt = 'What is the work phone number?';
export const requestedAddressPrompt = 'What name does the speaker request?';
export const stageActionPrompt = 'Which action is required';
export const beginnerPolarityPrompt = 'Listen. Which statement matches the recording?';
export const heardIntegrationPrompt = 'Listen and combine two stated details.';
export const heardRulePrompt = 'Listen for the stated rule.';
export const heardReasonPrompt = 'Listen for the stated reason.';
export const heardChangePrompt = 'Listen. Which change does the recording report?';
export const heardActionOrderPrompt = 'Listen. Which action order is stated?';
export const heardPersonalNeedPrompt = 'Listen. What action is needed now?';
export const heardPersonalPreferencePrompt = 'Listen. What does ';
export const heardNumericPrompts = { count: 'Listen. How many?', time: 'Listen. What time?' } as const;
export const heardMeaningPrompts = { location: 'Listen. Which location is stated?', instruction: 'Listen. What are you asked to do?', verification: 'Listen. Which detail is correct?' } as const;
export const heardDescriptionPrompt = 'Listen. Which description answers the question?';
export const readingPolarityPrompt = 'Read. Does the text say this?';
// An unset level borrows B2 length limits, but cannot select a level-specific task.
const focusLevels = new Map<string, Preferences['reading']>([
  [viewAttributionOperation, 'B2'], [informationSynthesisOperation, 'B2'], [speakerAttitudeOperation, 'B2'],
  [qualifiedConcessionOperation, 'B2'], [claimExampleOperation, 'B2'], [comparisonOperation, 'B2'],
  [informationDensityOperation, 'C1'], [indirectStanceOperation, 'C1'], [argumentBoundariesOperation, 'C1'],
  [registerAudienceOperation, 'C1'], [implicitIntentionOperation, 'C1'], [discourseOrganizationOperation, 'C1'],
  [rhetoricalFunctionOperation, 'C2'], [disagreementSynthesisOperation, 'C2'], [faithfulParaphraseOperation, 'C2'],
  [complexPragmaticsOperation, 'C2'], [layeredPositionOperation, 'C2'], [nuancedMeaningOperation, 'C2'],
]);

export function allowsCorpusFocus(operation: string | undefined, level: Preferences['reading']) {
  const required = operation && focusLevels.get(operation);
  return !required || level === required;
}

export function corpusOperation(question: { kind?: Exclude<CorpusQuestionKind, 'choice'> | 'gap-fill' | 'response'; prompt: string } | undefined) {
  if (!question) return;
  if ('kind' in question) {
    if (question.kind === 'matching' && question.prompt === indirectStancePrompt) return indirectStanceOperation;
    if (question.kind === 'matching' && question.prompt === argumentBoundariesPrompt) return argumentBoundariesOperation;
    if (question.kind === 'matching' && question.prompt === registerAudiencePrompt) return registerAudienceOperation;
    if (question.kind === 'matching' && question.prompt === discourseOrganizationPrompt) return discourseOrganizationOperation;
    if (question.kind === 'response') return;
    return question.kind === 'matching' || question.kind === 'evidence' || question.kind === 'table'
      ? `${question.kind}:${question.prompt}` : question.kind;
  }
  if (question.prompt.startsWith(rhetoricalFunctionPrompt)) return rhetoricalFunctionOperation;
  if (question.prompt.startsWith(disagreementSynthesisPrompt)) return disagreementSynthesisOperation;
  if (question.prompt.startsWith(faithfulParaphrasePrompt)) return faithfulParaphraseOperation;
  if (question.prompt.startsWith(complexPragmaticsPrompt)) return complexPragmaticsOperation;
  if (question.prompt.startsWith(layeredPositionPrompt)) return layeredPositionOperation;
  if (question.prompt.startsWith(nuancedMeaningPrompt)) return nuancedMeaningOperation;
  if (question.prompt === informationDensityPrompt) return informationDensityOperation;
  if (question.prompt === implicitIntentionPrompt) return implicitIntentionOperation;
  if (question.prompt === viewAttributionPrompt) return viewAttributionOperation;
  if (question.prompt === informationSynthesisPrompt) return informationSynthesisOperation;
  if (question.prompt === speakerAttitudePrompt) return speakerAttitudeOperation;
  if (question.prompt === qualifiedConcessionPrompt) return qualifiedConcessionOperation;
  if (question.prompt === comparisonPrompt) return comparisonOperation;
  if (question.prompt === mainPointPrompt) return 'choice:main-point';
  for (const [kind, prompt] of Object.entries(personalGoalPrompts)) if (question.prompt.startsWith(prompt + '\n')) return `choice:personal-${kind}`;
  if (question.prompt === plannedOrderPrompt) return 'choice:planned-order';
  if (question.prompt.startsWith('Read the time stated for this question.\n')) return 'choice:stated-time';
  if (question.prompt.startsWith('How many? Read the stated count.\n')) return 'choice:small-quantity';
  if (question.prompt.startsWith('Read. Is this detail correct?\n')) return 'choice:detail-verification';
  if (question.prompt.startsWith('Where is the place?\n')) return 'choice:stated-location';
  if (question.prompt.startsWith('What are you asked to do?\n')) return 'choice:basic-instruction';
  if (question.prompt.startsWith(heardReasonPrompt + '\n')) return 'choice:heard-stated-reason';
  if (question.prompt.startsWith(heardRulePrompt + '\n')) return 'choice:heard-stated-rule';
  if (question.prompt.startsWith(heardIntegrationPrompt + '\n')) return 'choice:heard-short-integration';
  if (question.prompt === heardChangePrompt) return 'choice:heard-state-change';
  if (question.prompt === heardActionOrderPrompt) return 'choice:heard-action-order';
  if (question.prompt === heardPersonalNeedPrompt) return 'choice:heard-personal-need';
  if (question.prompt.startsWith(heardPersonalPreferencePrompt) && / say they like(?:d)?\?$/.test(question.prompt)) return 'choice:heard-personal-preference';
  if ((question.prompt.startsWith(readingPolarityPrompt + '\n') || question.prompt === 'Read. Does the text say yes or no about this object or place?')) return 'choice:stated-polarity';
  for (const [kind, prompt] of Object.entries(heardNumericPrompts)) if (question.prompt.startsWith(prompt + '\n')) return `choice:heard-${kind}`;
  for (const [kind, prompt] of Object.entries(heardMeaningPrompts)) if (question.prompt === prompt) return `choice:heard-${kind}`;
  if (question.prompt === beginnerPolarityPrompt) return 'choice:heard-polarity';
  if (question.prompt.startsWith(heardDescriptionPrompt + '\n')) return 'choice:heard-description';
  if (question.prompt.startsWith(referencePrompt + '\n')) return 'choice:reference';
  if (/^What does “I want to” mean here\?\n[A-Z][a-z]{1,20}(?: [A-Z][a-z]{1,20})?: “[a-z ]{2,80}”$/.test(question.prompt)) return 'choice:stated-intention';
  if (question.prompt === politeRequestPrompt) return 'choice:polite-request';
  if (question.prompt === qualifiedTimingPrompt) return 'choice:qualified-timing';
  if (question.prompt === concessiveRelationPrompt) return 'choice:concessive-relation';
  if (question.prompt === explicitContrastPrompt) return 'choice:explicit-contrast';
  if (question.prompt === outcomePrompt) return 'choice:stated-outcome';
  if (/^Where does [A-Z][a-z]{1,20}(?: [A-Z][a-z]{1,20})? say they are from\?$/.test(question.prompt)) return 'choice:stated-origin';
  if (question.prompt.startsWith(negatedNecessityPrompt + '\n')) return 'choice:negated-necessity';
  if (question.prompt === conditionalMeaningPrompt) return 'choice:condition-outcome';
  if (question.prompt.startsWith(proceduralPlanPrompt + '\n')) return 'choice:procedural-plan';
  if (question.prompt.startsWith(specificIntentionPrompt + '\n')) return 'choice:specific-intention';
  if (question.prompt.startsWith(narrativeMotivePrompt + '\n')) return 'choice:narrative-motive';
  if (question.prompt.startsWith(qualifiedCausePrompt + '\n')) return 'choice:qualified-cause';
  if (question.prompt === workPhonePrompt) return 'choice:work-phone';
  if (question.prompt === requestedAddressPrompt) return 'choice:requested-address';
  return question.prompt.startsWith(actionSelectionPrompt + ' if ') || question.prompt.startsWith(stageActionPrompt + ' ') ? 'choice:conditional-action' : undefined;
}

type PracticeSource = 'voa' | 'gutenberg' | 'wikipedia' | 'all';

// Only the first start in a different session can establish prior exposure. Keep ties,
// interrupted reservations and invalid clocks conservative across both skills.
function previousExposure(history: Session[], profileId: string, now: number) {
  const first = new Map<string, { sessionId: string; start: string; other?: string }>();
  const earlier = (a: string | undefined, b: string) => a === undefined || compareTimestamps(b, a) < 0 ? b : a;
  for (const session of history) {
    if (session.profileId !== profileId) continue;
    const time = Date.parse(session.startedAt);
    const start = Number.isFinite(time) && time <= now + 300000 ? session.startedAt : '';
    for (const { rootId } of session.lesson.materials) {
      const prior = first.get(rootId);
      if (!prior) first.set(rootId, { sessionId: session.id, start });
      else if (prior.sessionId === session.id) prior.start = earlier(prior.start, start);
      else if (compareTimestamps(start, prior.start) < 0) first.set(rootId, { sessionId: session.id, start, other: prior.start });
      else prior.other = earlier(prior.other, start);
    }
  }
  return (root: string, id: string, at: string) => {
    const prior = first.get(root);
    const other = prior?.sessionId === id ? prior.other : prior?.start;
    return other !== undefined && compareTimestamps(other, at) <= 0;
  };
}

function usedHelp({hintLevel, dictionaryUsed, playbackRequests}: Attempt['assistance'], skill: 'reading' | 'listening') {
  return hintLevel > 0 || !!dictionaryUsed || skill === 'listening' && (playbackRequests ?? 0) > 1;
}

// Restoring a ZIP changes local IDs. Keep ties in the original order.
const sessionKey = (session: Session) => session.syncSessionId ?? session.id;
const answerKey = (answer: Attempt) => answer.syncRecordId ?? answer.id;

function practiceSupport(history: Session[], records: Attempt[], profileId: string, skill: 'reading' | 'listening', source: PracticeSource, startingPoint?: Preferences['reading'], goalId?: string) {
  const point = startingPoint ?? 'B2';
  if (!Object.hasOwn(startingBounds, point)) throw new Error('INVALID_CORPUS_STARTING_POINT');
  const bounds = startingBounds[point];
  const originals = history.filter(session => session.profileId === profileId && session.lesson.skill === skill
    && session.lesson.generation?.generator === 'corpus-v1' && session.lesson.mode !== 'check' && (!goalId || session.lesson.goalId === goalId)
    && (source === 'all' || skill === 'listening' || session.lesson.materials.every(material => material.sourceId?.startsWith(source + '-'))));
  const grouped = new Map<string, Attempt[]>();
  const relevant = new Set(originals.map(session => session.id));
  for (const record of records) if (record.profileId === profileId && relevant.has(record.sessionId)) {
    const group = grouped.get(record.sessionId) ?? [];
    group.push(record); grouped.set(record.sessionId, group);
  }
  const answers = new Map<Session, Attempt[]>();
  const answersFor = (session: Session) => {
    const known = answers.get(session);
    if (known) return known;
    const expected = new Map(session.lesson.materials.flatMap(material => material.questions.map(question => [question.id, material.rootId] as const)));
    const saved = (grouped.get(session.id) ?? []).filter(answer => expected.get(answer.questionId) === answer.rootId);
    answers.set(session, saved);
    return saved;
  };
  // Corrected answers can predate a session opened with a fast device clock.
  const lastSaved = (session: Session) => answersFor(session).reduce((last, answer) => compareTimestamps(answer.submittedAt, last) > 0 ? answer.submittedAt : last, '') || session.startedAt;
  const completed = originals.filter(session => session.status === 'completed' && !session.recordsDeleted);
  let recent: Session | undefined, recentSavedAt: string | undefined;
  for (const session of completed) {
    const at = lastSaved(session);
    if (!recent || (compareTimestamps(at, recentSavedAt!) || sessionKey(session).localeCompare(sessionKey(recent))) > 0) {
      recent = session;
      recentSavedAt = at;
    }
  }
  const active = originals.find(session => session.status === 'active' && !session.recordsDeleted);
  const expected = new Set(recent?.lesson.materials.flatMap(material => material.questions
    .filter(question => !('kind' in question) || question.kind !== 'response').map(question => question.id)) ?? []);
  const distinct = new Map<string, Attempt>();
  if (recent) for (const answer of answersFor(recent)) if (expected.has(answer.questionId) && typeof answer.correct === 'boolean') {
    const prior = distinct.get(answer.questionId);
    const order = prior ? compareTimestamps(answer.submittedAt, prior.submittedAt) : 0;
    if (!prior || order > 0 || order === 0 && answerKey(answer) > answerKey(prior))
      distinct.set(answer.questionId, answer);
  }
  const scored = [...distinct.values()];
  const scoredHistory = recent ? answersFor(recent).filter(answer => expected.has(answer.questionId) && typeof answer.correct === 'boolean') : [];
  const needsSupport = scoredHistory.some(answer => !answer.correct || usedHelp(answer.assistance, skill));
  const now = Date.now();
  const applicationRoots = new Set<string>();
  let recentApplication = false;
  const targetOperation = recent && corpusOperation(recent.lesson.materials[0].questions[0]);
  const exposed = targetOperation && expected.size >= 2 && distinct.size === expected.size && !needsSupport
    ? previousExposure(history, profileId, now) : undefined;
  if (exposed) for (const session of completed) {
    if (!recent || !targetOperation || session.lesson.goalId !== recent.lesson.goalId
      || corpusOperation(session.lesson.materials[0].questions[0]) !== targetOperation) continue;
    const startedAt = Date.parse(session.startedAt);
    if (!Number.isFinite(startedAt) || startedAt > now + 300000) continue;
    for (const material of session.lesson.materials.slice(1)) {
      const scoredQuestions = material.questions.filter(question => !('kind' in question) || question.kind !== 'response');
      if (!scoredQuestions.length || scoredQuestions.some(question => corpusOperation(question) !== targetOperation)) continue;
      if (exposed(material.rootId, session.id, session.startedAt)) continue;
      const required = new Set(scoredQuestions.map(question => question.id));
      const saved = answersFor(session).filter(answer => answer.rootId === material.rootId && required.has(answer.questionId));
      if (required.size && new Set(saved.map(answer => answer.questionId)).size === required.size && saved.every(answer => answer.correct === true
        && Number.isFinite(Date.parse(answer.submittedAt)) && Date.parse(answer.submittedAt) <= now + 300000
        && !teachingSupport(session.lesson, answer.rootId, answer.assistance.teachingProvided)
        && !answer.assistance.hintLevel && !answer.assistance.dictionaryUsed
        && (skill !== 'listening' || answer.assistance.audioCompleted === true && (answer.assistance.playbackRequests ?? 0) <= 1))) {
        applicationRoots.add(material.rootId);
        if (session === recent) recentApplication = true;
      }
    }
  }
  const independent = expected.size >= 2 && distinct.size === expected.size && !needsSupport && applicationRoots.size >= 2 && recentApplication
    && scored.every(answer => Number.isFinite(Date.parse(answer.submittedAt)) && Date.parse(answer.submittedAt) <= now + 300000
      && (skill !== 'listening' || answer.assistance.audioCompleted === true));
  const condition = needsSupport ? 0 : independent ? 2 : 1;
  return { completed, answersFor, now, point, originals, active, recent, recentSavedAt, needsSupport, independent,
    maxWords: bounds.words[condition], maxSeconds: bounds.seconds[condition] };
}

// Material pickers need effort limits only, without the full question and review rotation.
export function corpusPracticeLimits(history: Session[], records: Attempt[], profileId: string, skill: 'reading' | 'listening', startingPoint?: Preferences['reading']) {
  const { maxWords, maxSeconds } = practiceSupport(history, records, profileId, skill, 'all', startingPoint);
  return { maxWords, maxSeconds };
}

function retryOperation(lesson: Lesson, question: Lesson['materials'][number]['questions'][number], point: Preferences['reading']) {
  const operation = corpusOperation(question);
  if (!operation || operation === 'completion') return operation;
  const beginner = point === 'A1' || point === 'A2';
  const listening = lesson.skill === 'listening';
  // Retries need two new materials. Supplements may lack a paired generator.
  if (operation === 'table:' + yearTablePrompts.supplement) {
    if (!beginner) return 'table:' + (listening ? yearTablePrompts.listening : yearTablePrompts.reading);
    return;
  }
  if ('spans' in question && question.id.includes('-meaning-') && (beginner || listening && question.prompt !== qualificationPrompt)) return;
  // The lesson's curriculum label can differ from the generator's starting point.
  const original = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.startingPoint : undefined;
  if (listening && (point === 'A1') !== (original === 'A1')) return;
  if (operation !== 'sequence' && beginner !== (original === 'A1' || original === 'A2')) return;
  return operation;
}

type PracticeResult = {
  session: Session; answer: Attempt; kind: CorpusQuestionKind; at: string; correct: boolean; helped: boolean;
};

// A guided pair tests the same skill on a second work that offers no hints.
function completedTransfer({session, answer, at}: PracticeResult, roots: ReadonlyMap<string, PracticeResult>) {
  const { lesson } = session;
  if (lesson.mode || lesson.materials.length !== 2) return false;
  const [guided, other] = lesson.materials;
  const { hintLevel, dictionaryUsed, playbackRequests } = answer.assistance;
  const paired = roots.get(other.rootId);
  return guided.rootId === answer.rootId && hintLevel > 0 && !dictionaryUsed
    && guided.questions.length === 1 && !!guided.questions[0].hints?.length
    && other.questions.length === 1 && !other.questions[0].hints?.length
    && paired?.session === session && compareTimestamps(paired.at, at) === 0 && paired.correct && !paired.helped
    && !teachingSupport(lesson, other.rootId, paired.answer.assistance.teachingProvided)
    && (lesson.skill !== 'listening' || (playbackRequests ?? 0) <= 1 && paired.answer.assistance.audioCompleted);
}

export function corpusPracticeHistory(history: Session[], records: Attempt[], profileId: string, skill: 'reading' | 'listening', source: PracticeSource, startingPoint?: Preferences['reading'], reviews: ReadonlyMap<string, Pick<GoalReview, 'state' | 'nextSuggestedAt'>> = new Map(), goalId?: string) {
  const { completed, answersFor, now, point, ...support } = practiceSupport(history, records, profileId, skill, source, startingPoint, goalId);
  const seen = new Set(history.filter(session => session.profileId === profileId && session.lesson.generation?.generator === 'corpus-v1')
    .flatMap(session => session.lesson.materials.map(material => material.id))
    .filter(id => id.startsWith('corpus-')).map(id => id.slice('corpus-'.length)));
  // Exclude direct overlaps; transitive overlap would hide untouched clips.
  const originalSeen = new Set(seen);
  for (const scope of shortListeningOverlaps.records) {
    if (originalSeen.has(scope.id)) for (const id of scope.overlappingIds) seen.add(id);
    else if (scope.overlappingIds.some(id => originalSeen.has(id))) seen.add(scope.id);
  }
  const byOperation = new Map<string, Map<string, PracticeResult>>();
  const firstQuestions = new Set<string>();
  const events = completed.flatMap(session => {
    const questions = session.lesson.materials.flatMap(material => material.questions);
    return answersFor(session).map(answer => ({ session, answer, questions }));
  })
    .sort((a, b) => compareTimestamps(a.answer.submittedAt, b.answer.submittedAt)
      || sessionKey(a.session).localeCompare(sessionKey(b.session))
      || a.answer.questionId.localeCompare(b.answer.questionId)
      || answerKey(a.answer).localeCompare(answerKey(b.answer)));
  for (const { session, answer, questions } of events) {
    const question = questions.find(item => item.id === answer.questionId);
    if (!question || typeof answer.correct !== 'boolean' || !Number.isFinite(Date.parse(answer.submittedAt)) || Date.parse(answer.submittedAt) > now + 300000) continue;
    const operation = retryOperation(session.lesson, question, point);
    if (!operation) continue;
    const key = JSON.stringify([answer.rootId, answer.questionId]);
    if (firstQuestions.has(key)) continue;
    firstQuestions.add(key);
    const kind = ('kind' in question ? question.kind : 'choice') as CorpusQuestionKind;
    const roots = byOperation.get(operation) ?? new Map<string, PracticeResult>();
    // A tied correct answer must not hide another error or use of help on the same work.
    const helped = usedHelp(answer.assistance, skill);
    const prior = roots.get(answer.rootId);
    if (prior && compareTimestamps(prior.at, answer.submittedAt) === 0 && answer.correct && (!prior.correct || prior.helped && !helped)) continue;
    roots.set(answer.rootId, { kind, session, answer, correct: answer.correct, helped, at: answer.submittedAt });
    byOperation.set(operation, roots);
  }
  const focusCandidates = [...byOperation].flatMap(([operation, roots]) => {
    if ((operation === 'choice:stated-polarity' || operation === 'choice:stated-time') && (skill !== 'reading' || point !== 'A1')) return [];
    if (!allowsCorpusFocus(operation, startingPoint)) return [];
    if ((operation === 'choice:concessive-relation' || operation === 'choice:qualified-timing' || operation === 'choice:polite-request') && skill !== 'reading') return [];
    if (operation === 'choice:stated-outcome' && (skill !== 'listening' || point === 'A1' || point === 'A2')) return [];
    if (['choice:main-point', 'choice:condition-outcome', 'choice:narrative-motive', 'choice:specific-intention', 'choice:procedural-plan'].includes(operation) && point !== 'B1') return [];
    if (['choice:planned-order', 'choice:personal-need', 'choice:personal-preference', 'choice:personal-update', 'choice:personal-reason', 'choice:personal-rule', 'choice:personal-integration'].includes(operation) && (skill !== 'reading' || point !== 'A2')) return [];
    if ((operation.startsWith('choice:heard-personal-') || operation === 'choice:heard-action-order' || operation === 'choice:heard-state-change' || operation === 'choice:heard-stated-reason' || operation === 'choice:heard-stated-rule' || operation === 'choice:heard-short-integration') && (skill !== 'listening' || point !== 'A2')) return [];
    if (operation === 'choice:stated-origin' && point !== 'A2') return [];
    if (operation === 'choice:stated-intention' && (skill !== 'reading' || point !== 'A1' && point !== 'A2')) return [];
    if ((operation === 'choice:negated-necessity' || operation === 'choice:concessive-relation' || operation === 'choice:qualified-timing' || operation === 'choice:polite-request') && point !== 'C1' && point !== 'C2') return [];
    if (operation === 'choice:explicit-contrast' && startingPoint !== 'B2') return [];
    const recent = [...roots.values()].sort((a, b) => compareTimestamps(a.at, b.at) || Number(b.correct) - Number(a.correct)
      || Number(a.helped) - Number(b.helped)).slice(-5);
    const last = recent.at(-1)!;
    const { lesson } = last.session;
    const review = reviews.get(`${lesson.skill}:${lesson.targetLevel}:${lesson.goalId}`);
    const due = review?.state === 'review_due' && !!review.nextSuggestedAt && Date.parse(review.nextSuggestedAt) <= now;
    if (last.correct && !due && (!last.helped || completedTransfer(last, roots))) return [];
    const reteach = recent.length >= 2 && recent.slice(-2).every(answer => !answer.correct);
    return [{
      kind: last.kind, operation, goalId: lesson.goalId, targetLevel: lesson.targetLevel,
      reason: reteach ? 'reteach' as const : due ? 'review' as const : 'retry' as const,
      at: due ? review!.nextSuggestedAt! : last.at,
    }];
  }).sort((a, b) => Number(b.reason === 'reteach') - Number(a.reason === 'reteach') || Number(b.reason === 'review') - Number(a.reason === 'review') || (a.reason === 'review' && b.reason === 'review' ? compareTimestamps(a.at, b.at) : compareTimestamps(b.at, a.at)));
  return { seen, ...support, focus: focusCandidates[0] };
}


export function interestHits(title: string, text: string, interest: Preferences['interests'][number]) {
  const count = (value: string) => Math.min(3, new Set([...value.matchAll(interestWords[interest])].map(match => match[0].toLowerCase())).size);
  return count(title) * 4 + count(text);
}

export function interestScore(interests: Preferences['interests'], seed: number, hits: (topic: Preferences['interests'][number]) => number) {
  const desired = interests[seed % interests.length];
  let best = 0;
  for (const interest of interests) {
    const count = hits(interest);
    best = Math.max(best, count + (interest === desired && count > 0 ? 20 : 0));
  }
  return best;
}

export function corpusInterestScore(title: string, text: string, interests: Preferences['interests'], seed = 0) {
  validateInterests(interests);
  return interestScore(interests, seed, interest => interestHits(title, text, interest));
}
/** Estimate structural effort without CEFR or source-approval claims. */
export function corpusEffort(text: string, seconds?: number) {
  const words = text.match(/[a-z]+(?:['’][a-z]+)?/gi) ?? [];
  const sentences = Math.max(1, (text.match(/[.!?](?=["'’”)]?(?:\s|$))/g) ?? []).length);
  return words.length / sentences / 8 + words.filter(word => word.length >= 9).length / Math.max(1, words.length) * 8
    + (seconds ? Math.max(0, words.length * 60 / seconds - 130) / 70 : 0);
}

export function preferenceScore(load: number, interest: number, point: Preferences['reading']) {
  const target = { A1: 1, A2: 1.5, B1: 2.5, B2: 3.5, C1: 4.5, C2: 5.5 };
  const distance = point ? Math.floor(Math.abs(load - target[point]) / 1.25) : 0;
  return -distance * 100 + Math.min(40, interest);
}

export function corpusPreferenceScore(title: string, text: string, interests: Preferences['interests'], seed: number, point?: Preferences['reading'], seconds?: number) {
  return preferenceScore(corpusEffort(text, seconds), corpusInterestScore(title, text, interests, seed), point);
}
// Give six sparse topics 60% of draws across all 18 topics. Cap extra turns for smaller sets.
const sparseTopics = new Set(['travel', 'daily-life', 'language', 'food', 'environment', 'sport']);
export type TopicDraw<T> = { seed: number; group: (item: T) => string };
export function topicPool<T>(items: T[], { seed, group }: TopicDraw<T>, mode: 'local' | 'download' = 'local') {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = group(item);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }
  if (!groups.size) return { pool: [], pick: undefined };
  const turns = [...groups.keys()];
  if (mode === 'local') {
    const sparse = turns.filter(topic => sparseTopics.has(topic));
    if (sparse.length && sparse.length < groups.size) {
      turns.push(...sparse);
      if (groups.size >= 3 * sparse.length) turns.push(...sparse);
    }
  }
  const pool = groups.get(turns[seed % turns.length])!;
  return { pool, pick: pool[Math.floor(seed / turns.length) % pool.length] };
}

export function corpusPreferencePool<T>(items: T[], describe: (item: T) => { title: string; text: string; seconds?: number }, interests: Preferences['interests'], seed: number, point?: Preferences['reading']): T[] {
  validateInterests(interests);
  if (!interests.length || !items.length) return items;
  return bestCandidates(items, item => {
    const value = describe(item);
    return corpusPreferenceScore(value.title, value.text, interests, seed, point, value.seconds);
  });
}

export function bestCandidates<T>(items: T[], rank: (item: T) => number) {
  let best = -Infinity;
  const selected: T[] = [];
  for (const item of items) {
    const score = rank(item);
    if (score > best) { best = score; selected.length = 0; }
    if (score === best) selected.push(item);
  }
  return selected;
}

/** Preserve completed word prerequisites while checking sentence support separately. */
export function beginnerSentenceReady(history: Session[], records: Attempt[], profileId: string) {
  const word = practiceSupport(history, records, profileId, 'listening', 'all', 'A1', 'heard-word-recognition');
  if (!word.independent) return false;
  const sentence = practiceSupport(history, records, profileId, 'listening', 'all', 'A1', 'heard-sentence-completion');
  return !sentence.needsSupport || !!word.recentSavedAt && !!sentence.recentSavedAt && compareTimestamps(word.recentSavedAt, sentence.recentSavedAt) > 0;
}
