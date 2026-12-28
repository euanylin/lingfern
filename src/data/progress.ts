import { teachingSupport, savedLessonSchema, questions, type Lesson } from '../shared/content';
import type { Attempt, Session } from './db';
import { completionTiming } from './completionTiming';
import { canonicalJson, type SyncEvent, type SyncSnapshot } from '../shared/sync';
import { questionSlots } from '../shared/practiceQuantity';
import { boundedReferences } from './sync';

export type CompletionSummary = Extract<SyncEvent, { type: 'completion' }>;
export type SubmittedAnswer = Extract<SyncEvent, { type: 'submitted_answer' }>['payload'];
export type ResolvedSummary = { event: CompletionSummary; lesson: Lesson };
type ActivityIndex = Extract<SyncEvent, { type: 'growth_activity' }>['payload'];
export type ActivityEntry = {
  session: { id: string; lesson: Lesson | ActivityIndex };
  attempt: { rootId: string; questionId: string };
};

type ProgressEntry = { attempt: Pick<Attempt, 'id' | 'sessionId' | 'questionId' | 'rootId' | 'correct' | 'assistance' | 'submittedAt'>; session: Pick<Session, 'id' | 'status' | 'lesson'>; localSessionId?: string; materialTitle: string; mark: '●' | '◐' | '○' | '×' | '◇' };
type ProgressGoal = { key: string; lesson: Lesson; entries: ProgressEntry[] };

// Display answer coverage without implying correctness or ability.
export function fernActivity(entries: ActivityEntry[]) {
  const sessions = new Map<string, { lesson: Lesson | ActivityIndex; items: Map<string, number>; answered: Set<string> }>();
  for (const { session, attempt } of entries) {
    let activity = sessions.get(session.id);
    if (!activity) {
      const items = 'items' in session.lesson ? session.lesson.items : questions(session.lesson).map(({ material, question }) =>
        ({ rootId: material.rootId, questionId: question.id, slots: questionSlots(question) }));
      activity = { lesson: session.lesson, items: new Map(items.map(item => [JSON.stringify([item.rootId, item.questionId]), item.slots])), answered: new Set() };
      sessions.set(session.id, activity);
    }
    const item = JSON.stringify([attempt.rootId, attempt.questionId]);
    if (activity.items.has(item)) activity.answered.add(item);
  }
  const result = { reading: 0, listening: 0, tests: 0 };
  // Sum deterministically so sync/recovery order cannot change the graphic.
  for (const [, { lesson, items, answered }] of [...sessions].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    if (!items.size) continue;
    const completedTest = answered.size === items.size && (lesson.mode === 'test' || lesson.mode === 'check');
    result[lesson.skill] += completedTest ? 3 : [...answered].reduce((sum, key) => sum + items.get(key)!, 0) / [...items.values()].reduce((sum, value) => sum + value, 0);
    if (completedTest) result.tests++;
  }
  return result;
}

const goalKey = (lesson: Lesson) => `${lesson.skill}:${lesson.targetLevel}:${lesson.goalId}`;

export function progressRecords(lessons: Lesson[], sessions: Session[], attempts: Attempt[], summaries: ResolvedSummary[] = []) {
  const sessionById = new Map(sessions.map(session => [session.id, session]));
  const lessonItems = new Map<Lesson, ReturnType<typeof questions>>();
  const items = (lesson: Lesson) => {
    let result = lessonItems.get(lesson);
    if (!result) { result = questions(lesson); lessonItems.set(lesson, result); }
    return result;
  };
  const goals = new Map<string, ProgressGoal>();
  for (const lesson of [...lessons, ...sessions.map(session => session.lesson)]) {
    const key = goalKey(lesson);
    if (!goals.has(key)) goals.set(key, { key, lesson, entries: [] });
  }
  const valid: ProgressEntry[] = [];
  const seenIds = new Set<string>();
  for (const attempt of attempts) {
    if (seenIds.has(attempt.id)) continue;
    seenIds.add(attempt.id);
    const session = sessionById.get(attempt.sessionId);
    if (!session || attempt.profileId !== session.profileId) continue;
    const item = items(session.lesson).find(item => item.question.id === attempt.questionId && item.material.rootId === attempt.rootId);
    if (!item) continue;
    const assisted = attempt.assistance.hintLevel > 0 || !!attempt.assistance.dictionaryUsed || teachingSupport(session.lesson, attempt.rootId, attempt.assistance.teachingProvided);
    const mark = 'criteria' in item.question || attempt.correct === null ? '◇' : !attempt.correct ? '×' : assisted ? '○' : session.lesson.mode === 'check' ? '●' : '◐';
    valid.push({ attempt: { ...attempt, id: attempt.syncRecordId ?? attempt.id }, session: { ...session, id: session.syncSessionId ?? session.id }, localSessionId: session.id, materialTitle: item.material.title, mark });
  }
  const localIds = new Set(valid.map(entry => entry.attempt.id));
  for (const { event, lesson } of summaries) {
    const value = event.payload;
    if (localIds.has(value.recordId)) continue;
    const item = items(lesson).find(item => item.question.id === value.questionId && item.material.rootId === value.rootId);
    if (!item) continue;
    const assisted = value.assistance.hintLevel > 0 || value.assistance.dictionaryUsed || teachingSupport(lesson, value.rootId, value.assistance.teachingProvided);
    const mark = 'criteria' in item.question || value.correct === null ? '◇' : !value.correct ? '×' : assisted ? '○' : value.mode === 'check' ? '●' : '◐';
    const key = goalKey(lesson);
    if (!goals.has(key)) goals.set(key, { key, lesson, entries: [] });
    valid.push({ attempt: { id: value.recordId, sessionId: value.sessionId, questionId: value.questionId, rootId: value.rootId, correct: value.correct, assistance: value.assistance, submittedAt: event.occurredAt }, session: { id: value.sessionId, status: 'completed', lesson }, materialTitle: item.material.title, mark });
  }
  valid.sort((a, b) => a.attempt.submittedAt.localeCompare(b.attempt.submittedAt) || a.attempt.id.localeCompare(b.attempt.id));
  const first = new Set<string>();
  for (const entry of valid) {
    const goal = goalKey(entry.session.lesson);
    const key = JSON.stringify([goal, entry.attempt.rootId, entry.attempt.questionId]);
    if (first.has(key)) continue;
    first.add(key);
    goals.get(goal)?.entries.push(entry);
  }
  return { goals: [...goals.values()], valid };
}

// An incomplete index would make a partial test look complete. Wait for all
// pages and ignore disagreement between copies of the same immutable lesson.
function activityIndexes(events: SyncEvent[]) {
  const groups = new Map<string, Map<number, ActivityIndex>>();
  const conflicts = new Set<string>();
  for (const event of events) if (event.type === 'growth_activity') {
    const value = event.payload, key = value.contentHash, index = value.page?.index ?? 0;
    const pages = groups.get(key) ?? new Map<number, ActivityIndex>();
    const prior = pages.get(index);
    if (prior && canonicalJson(prior) !== canonicalJson(value)) conflicts.add(key);
    pages.set(index, value);
    groups.set(key, pages);
  }
  const result = new Map<string, ActivityIndex>();
  for (const [key, pages] of groups) {
    const first = pages.get(0);
    if (!first || conflicts.has(key) || pages.size !== (first.page?.count ?? 1)) continue;
    const values = [...pages.values()];
    if (values.some(value => value.skill !== first.skill || value.mode !== first.mode || value.page?.count !== first.page?.count)) continue;
    const items = values.flatMap(value => value.items);
    if (new Set(items.map(item => item.questionId)).size === items.length) result.set(key, { ...first, items });
  }
  return result;
}

// Resolve exact lesson snapshots without inventing original answers.
export async function mergeLearningRecords(lessons: Lesson[], sessions: Session[], attempts: Attempt[], input: SyncEvent[] | SyncSnapshot) {
  const timing = await completionTiming(input);
  const { events, merged } = timing;
  const byRecord = new Map<string, CompletionSummary>();
  const conflicting = new Set<string>();
  for (const event of merged.completions) {
    const prior = byRecord.get(event.payload.recordId);
    if (prior && (canonicalJson(prior.payload) !== canonicalJson(event.payload) || prior.occurredAt !== event.occurredAt)) conflicting.add(event.payload.recordId);
    byRecord.set(event.payload.recordId, event);
  }
  const effectiveByRecord = new Map([...timing.recordTimes].filter(([id]) => !conflicting.has(id)));
  const records: Attempt[] = [];
  const localIds = new Set<string>();
  for (const record of attempts) {
    const id = record.syncRecordId ?? record.id;
    if (merged.deletedRecords.has(id) || timing.invalidRecords.has(id) || localIds.has(id)) continue;
    localIds.add(id); records.push(effectiveByRecord.get(id) ? { ...record, submittedAt: effectiveByRecord.get(id)! } : record);
  }
  const remote = [...byRecord.values()].filter(event => !localIds.has(event.payload.recordId) && !conflicting.has(event.payload.recordId) && !timing.invalidRecords.has(event.payload.recordId)).map(event => timing.recordTimes.has(event.payload.recordId) ? { ...event, occurredAt: timing.recordTimes.get(event.payload.recordId)! } : event);
  // Answers are display-only and cannot create attempts, restore deleted rows or affect scores.
  const answers = new Map<string, SubmittedAnswer>(), disputed = new Set<string>();
  for (const event of events) if (event.type === 'submitted_answer') {
    const value = event.payload, id = value.recordId, summary = byRecord.get(id)?.payload;
    if (!summary || localIds.has(id) || conflicting.has(id) || timing.invalidRecords.has(id) || disputed.has(id)
      || summary.contentHash !== value.contentHash || summary.sessionId !== value.sessionId
      || summary.questionId !== value.questionId || summary.rootId !== value.rootId) continue;
    const previous = answers.get(id);
    if (previous && canonicalJson(previous) !== canonicalJson(value)) {
      answers.delete(id); disputed.add(id);
    } else answers.set(id, value);
  }
  const summaries: ResolvedSummary[] = [], unavailable: CompletionSummary[] = [];
  const activity: ActivityEntry[] = [];
  const result = { records, summaries, unavailable, answers, activity, timingRows: timing.rows, deletedExposures: merged.deletedExposures, exposedRoots: new Set(merged.exposures.map(event => event.payload.rootId)), conflicting };
  // Only remote completions need to be matched against imported lesson content.
  if (!remote.length) return result;
  const byHash = new Map(sessions.map(session => [session.contentHash, session.lesson]));
  for (const raw of lessons) {
    const lesson = savedLessonSchema.parse(raw);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(lesson)));
    byHash.set(Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join(''), lesson);
  }
  const indexes = activityIndexes(events);
  for (const event of remote) {
    const value = event.payload, lesson = byHash.get(value.contentHash);
    // Use matching indices only for companion growth. They cannot supply lessons, scores or replays.
    const index = indexes.get(value.contentHash);
    if (!lesson && index && index.skill === value.skill && (index.mode === 'check') === (value.mode === 'check')
      && index.items.some(item => item.rootId === value.rootId && item.questionId === value.questionId)) {
      activity.push({ session: { id: value.sessionId, lesson: index }, attempt: value });
    }
    const bounded = lesson && lesson.goalId.length > 160 ? await boundedReferences({ type: 'completion', payload: { ...value, goalId: lesson.goalId } }) : undefined;
    const goalId = bounded?.type === 'completion' ? bounded.payload.goalId : lesson?.goalId;
    if (!lesson || lesson.skill !== value.skill || lesson.targetLevel !== value.level || goalId !== value.goalId || (lesson.mode === 'check' ? 'check' : 'practice') !== value.mode || !questions(lesson).some(item => item.material.rootId === value.rootId && item.question.id === value.questionId)) unavailable.push(event);
    else summaries.push({ event, lesson });
  }
  return result;
}
