import { sha256Hex } from '../shared/digest';
import { compareTimestamps } from '../shared/timestamps';
import { incrementSyncCounter } from '../shared/syncCounter';
import { teachingSupport, savedLessonSchema, questions, type Lesson } from '../shared/content';
import type { Attempt, Session } from './db';
import { completionTiming } from './completionTiming';
import { canonicalJson, eventHash, type SyncEvent, type SyncSnapshot } from '../shared/sync';
import { questionSlots } from '../shared/practiceQuantity';
import { measuredSum } from '../shared/measurements';
import { indexedQuestions } from '../shared/practiceWorkspace';
import { boundedAttempts, practiceRecordIds, syncReference } from './sync';

export type CompletionSummary = Extract<SyncEvent, { type: 'completion' }>;
export type SubmittedAnswer = Extract<SyncEvent, { type: 'submitted_answer' }>['payload'];
export type ResolvedSummary = { event: CompletionSummary; lesson: Lesson; skipActivity?: true };
type ActivityIndex = Extract<SyncEvent, { type: 'growth_activity' }>['payload'];
export type ActivityEntry = {
  skipActivity?: true;
  session: { id: string; lesson: Lesson | ActivityIndex };
  attempt: { rootId: string; questionId: string };
};

type ProgressEntry = { skipActivity?: true; attempt: Pick<Attempt, 'id' | 'sessionId' | 'questionId' | 'rootId' | 'correct' | 'assistance' | 'submittedAt'>; session: Pick<Session, 'id' | 'status' | 'lesson'>; localSessionId?: string; materialTitle: string; mark: '●' | '◐' | '○' | '×' | '◇' };
type ProgressGoal = { key: string; lesson: Lesson; entries: ProgressEntry[] };

// Display answer coverage without implying correctness or ability.
export function fernActivity(entries: ActivityEntry[]) {
  const sessions = new Map<string, { lesson: Lesson | ActivityIndex; items: Map<string, number>; answered: Set<string> }>();
  for (const { session, attempt, skipActivity } of entries) {
    if (skipActivity) continue;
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
  const credit = { reading: new Map<number, number>(), listening: new Map<number, number>() };
  let tests = 0;
  for (const { lesson, items, answered } of sessions.values()) {
    if (!items.size) continue;
    const completedTest = answered.size === items.size && (lesson.mode === 'test' || lesson.mode === 'check');
    if (completedTest) tests++;
    // Combine equal denominators before division to avoid order-dependent credit.
    let slots = 1, earned = completedTest ? 3 : 1;
    if (answered.size !== items.size) {
      slots = earned = 0;
      for (const [key, count] of items) {
        slots += count;
        if (answered.has(key)) earned += count;
      }
    }
    const totals = credit[lesson.skill];
    totals.set(slots, (totals.get(slots) ?? 0) + earned);
  }
  const units = (totals: Map<number, number>) =>
    measuredSum([...totals].sort(([a], [b]) => a - b).map(([slots, earned]) => earned / slots));
  return { reading: units(credit.reading), listening: units(credit.listening), tests };
}

const goalKey = (lesson: Lesson) => `${lesson.skill}:${lesson.targetLevel}:${lesson.goalId}`;

// IDs are unique within a lesson. Distinct snapshots may reuse both the lesson ID and question IDs.
function lessonLookup() {
  const cache = new Map<Lesson, ReturnType<typeof indexedQuestions>['byId']>();
  return (lesson: Lesson, { questionId, rootId }: Pick<Attempt, 'questionId' | 'rootId'>) => {
    let index = cache.get(lesson);
    if (!index) {
      index = indexedQuestions(lesson).byId;
      cache.set(lesson, index);
    }
    const item = index.get(questionId);
    return item?.material.rootId === rootId ? item : undefined;
  };
}

export function progressRecords(lessons: Lesson[], sessions: Session[], attempts: Attempt[], summaries: ResolvedSummary[] = []) {
  const sessionById = new Map(sessions.map(session => [session.id, session]));
  const lookup = lessonLookup();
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
    const item = lookup(session.lesson, attempt);
    if (!item) continue;
    const assisted = attempt.assistance.hintLevel > 0 || !!attempt.assistance.dictionaryUsed || teachingSupport(session.lesson, attempt.rootId, attempt.assistance.teachingProvided);
    const mark = 'criteria' in item.question || attempt.correct === null ? '◇' : !attempt.correct ? '×' : assisted ? '○' : session.lesson.mode === 'check' ? '●' : '◐';
    valid.push({ attempt: { ...attempt, id: attempt.syncRecordId ?? attempt.id }, session: { ...session, id: session.syncSessionId ?? session.id }, localSessionId: session.id, materialTitle: item.material.title, mark });
  }
  const localIds = new Set(valid.map(entry => entry.attempt.id));
  for (const { event, lesson, skipActivity } of summaries) {
    const value = event.payload;
    if (localIds.has(value.recordId)) continue;
    const item = lookup(lesson, value);
    if (!item) continue;
    const assisted = value.assistance.hintLevel > 0 || value.assistance.dictionaryUsed || teachingSupport(lesson, value.rootId, value.assistance.teachingProvided);
    const mark = 'criteria' in item.question || value.correct === null ? '◇' : !value.correct ? '×' : assisted ? '○' : value.mode === 'check' ? '●' : '◐';
    const key = goalKey(lesson);
    if (!goals.has(key)) goals.set(key, { key, lesson, entries: [] });
    valid.push({ ...(skipActivity && { skipActivity }), attempt: { id: value.recordId, sessionId: value.sessionId, questionId: value.questionId, rootId: value.rootId, correct: value.correct, assistance: value.assistance, submittedAt: event.occurredAt }, session: { id: value.sessionId, status: 'completed', lesson }, materialTitle: item.material.title, mark });
  }
  valid.sort((a, b) => compareTimestamps(a.attempt.submittedAt, b.attempt.submittedAt) || a.attempt.id.localeCompare(b.attempt.id));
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
  const result = new Map<string, { lesson: ActivityIndex; roots: Map<string, string> }>();
  for (const [key, pages] of groups) {
    const first = pages.get(0);
    if (!first || conflicts.has(key) || pages.size !== (first.page?.count ?? 1)) continue;
    const values = [...pages.values()];
    if (values.some(value => value.skill !== first.skill || value.mode !== first.mode || value.page?.count !== first.page?.count)) continue;
    const items = values.flatMap(value => value.items);
    const roots = new Map(items.map(item => [item.questionId, item.rootId]));
    if (roots.size === items.length) result.set(key, { lesson: { ...first, items }, roots });
  }
  return result;
}

// Replays can have different event IDs. Only identical submissions agree.
export function indexCompletions(completions: readonly CompletionSummary[]) {
  const byRecord = new Map<string, CompletionSummary>();
  const writers = new Map<string, Set<string>>();
  const conflicting = new Set<string>();
  for (const event of completions) {
    const prior = byRecord.get(event.payload.recordId);
    if (prior && (canonicalJson(prior.payload) !== canonicalJson(event.payload) || prior.occurredAt !== event.occurredAt)) conflicting.add(event.payload.recordId);
    if (prior && prior.deviceId !== event.deviceId) {
      const devices = writers.get(event.payload.recordId) ?? new Set([prior.deviceId]);
      devices.add(event.deviceId);
      writers.set(event.payload.recordId, devices);
    }
    byRecord.set(event.payload.recordId, event);
  }
  for (const id of conflicting) { byRecord.delete(id); writers.delete(id); }
  return { byRecord, conflicting, writers };
}

export function matchesSubmission(row: Extract<SyncEvent, { type: 'submitted_answer' }>, event: CompletionSummary) {
  const value = row.payload, summary = event.payload;
  return row.occurredAt === event.occurredAt && value.recordId === summary.recordId && value.sessionId === summary.sessionId
    && value.contentHash === summary.contentHash && value.questionId === summary.questionId && value.rootId === summary.rootId;
}

// Equal scores and timestamps can hide different answers from independent submissions.
export function disputedAnswers(index: ReturnType<typeof indexCompletions>, events: readonly SyncEvent[]) {
  const disputed = new Set<string>();
  if (!index.writers.size) return disputed;
  const first = new Map<string, { device: string; answer: string; multipleDevices: boolean; differentAnswers: boolean }>();
  for (const event of events) if (event.type === 'submitted_answer') {
    const { recordId, answer } = event.payload;
    if (disputed.has(recordId) || !index.writers.get(recordId)?.has(event.deviceId) || !matchesSubmission(event, index.byRecord.get(recordId)!)) continue;
    const previous = first.get(recordId), text = JSON.stringify(answer);
    if (!previous) {
      first.set(recordId, { device: event.deviceId, answer: text, multipleDevices: false, differentAnswers: false });
    } else {
      previous.multipleDevices ||= previous.device !== event.deviceId;
      previous.differentAnswers ||= previous.answer !== text;
      if (previous.multipleDevices && previous.differentAnswers) disputed.add(recordId);
    }
  }
  return disputed;
}

export function hasOpenCompletion(records: ReadonlyMap<string, CompletionSummary>, id: string, hash: string, question: string, recordId: string) {
  const value = records.get(recordId)?.payload;
  return value?.correct === null && value.contentHash === hash && value.sessionId === id && value.questionId === question;
}

export function multipartSkipHashes(events: readonly SyncEvent[]) {
  const hashes = new Set<string>();
  for (const event of events) if (event.type === 'practice_skip' && 'questionHashes' in event.payload) {
    for (const hash of event.payload.questionHashes) hashes.add(hash);
  }
  return hashes;
}

export function skippedQuestionHash(sessionId: string, contentHash: string, question: string) {
  return sha256Hex(JSON.stringify([sessionId, contentHash, question]));
}

export async function retainedSkips(events: readonly SyncEvent[], completions: readonly CompletionSummary[]) {
  const proofs = new Map<string, Set<string>>(), questions = new Map<string, Set<string>>();
  for (const event of events) if (event.type === 'practice_skip') {
    const proof = event.payload;
    if ('sourceId' in proof) {
      const hashes = proofs.get(proof.sourceId) ?? new Set<string>();
      hashes.add(proof.sourceHash);
      proofs.set(proof.sourceId, hashes);
    } else {
      const hashes = questions.get(proof.contentHash) ?? new Set<string>();
      for (const hash of proof.questionHashes) hashes.add(hash);
      questions.set(proof.contentHash, hashes);
    }
  }
  const skipped = new Set<string>();
  if (proofs.size || questions.size) for (const source of completions) {
    const { recordId, sessionId, contentHash, questionId, correct, mode } = source.payload;
    if (correct !== null) continue;
    if (proofs.get(source.id)?.has(await eventHash(source))
      || mode === 'practice' && questions.get(contentHash)?.has(await skippedQuestionHash(sessionId, contentHash, questionId))
        && recordId === await syncReference(sessionId + ':' + questionId)) {
      skipped.add(recordId);
    }
  }
  return skipped;
}

export async function addLocalSkips(conflicting: Set<string>, sessions: readonly Session[], byRecord: ReadonlyMap<string, CompletionSummary>) {
  for (const session of sessions) {
    if (session.status !== 'completed' || session.recordsDeleted || !session.workspace?.skipped?.length) continue;
    const id = session.syncSessionId ?? session.id;
    const reference = await practiceRecordIds(id, session.workspace.skipped);
    for (const question of session.workspace.skipped) {
      const key = reference(question);
      if (hasOpenCompletion(byRecord, id, session.contentHash, question, key)) conflicting.add(key);
    }
  }
}

// Remote terminal snapshots are absent from ZIPs. Avoid rewarding a test
// assembled from disjoint submissions, without hiding any saved responses.
function splitTestActivity(events: SyncEvent[], remote: CompletionSummary[], sessions: Session[], indexes: ReturnType<typeof activityIndexes>) {
  const excluded = new Set<string>();
  const open = new Set(remote.filter(row => row.payload.correct === null && indexes.get(row.payload.contentHash)?.lesson.mode === 'test')
    .map(row => row.payload.recordId));
  if (open.size < 2) return excluded;
  const local = new Set(sessions.filter(s => s.status === 'completed' && !s.recordsDeleted)
    .map(s => s.contentHash + '/' + (s.syncSessionId ?? s.id)));
  const indexesByDevice = new Set<string>();
  for (const event of events) if (event.type === 'growth_activity' && event.payload.mode === 'test' && !event.payload.page?.index) {
    indexesByDevice.add(event.payload.contentHash + '/' + event.deviceId + '/' + event.counter);
  }
  const groups = new Map<string, { records: Map<string, Set<string>>; totals: Map<string, number>; submitted: Set<string> }>();
  for (const { payload } of remote) if (open.has(payload.recordId)) {
    const key = payload.contentHash + '/' + payload.sessionId;
    if (!local.has(key) && !groups.has(key)) groups.set(key, { records: new Map(), totals: new Map(), submitted: new Set() });
  }
  for (const event of events) {
    if (event.type !== 'completion') continue;
    const { deviceId, payload: { recordId, contentHash, sessionId } } = event;
    const group = groups.get(contentHash + '/' + sessionId);
    if (!group) continue;
    // The final completion can be scored. At most one new exposure
    // separates it from the first activity page.
    const next = incrementSyncCounter(event.counter), prefix = contentHash + '/' + deviceId + '/';
    if (indexesByDevice.has(prefix + next) || indexesByDevice.has(prefix + incrementSyncCounter(next))) group.submitted.add(deviceId);
    if (!open.has(recordId)) continue;
    let sources = group.records.get(recordId);
    if (!sources) group.records.set(recordId, sources = new Set());
    if (sources.has(deviceId)) continue;
    sources.add(deviceId);
    group.totals.set(deviceId, (group.totals.get(deviceId) ?? 0) + 1);
  }
  for (const { records, totals, submitted } of groups.values()) {
    if (totals.size < 2 || [...totals].some(([device, n]) => !submitted.has(device) || n === records.size)) continue;
    for (const [id, sources] of records) if (sources.size !== totals.size) excluded.add(id);
  }
  return excluded;
}

export async function learningAnswers(sessions: Session[], attempts: Attempt[], input: SyncEvent[] | SyncSnapshot,
  skippedConflicts?: ReadonlySet<string>) {
  const timing = await completionTiming(input);
  const { events, merged } = timing;
  const index = indexCompletions(merged.completions);
  const { byRecord, conflicting } = index;
  for (const id of disputedAnswers(index, events)) conflicting.add(id);
  // An explicit skip has no completion of its own.
  const skipped = skippedConflicts ?? (events.some(row => row.type === 'practice_part')
    ? await (await import('./practiceSync')).skippedCompletions(events, byRecord) : undefined);
  for (const id of skipped ?? []) if (byRecord.has(id)) conflicting.add(id);
  for (const id of await retainedSkips(events, merged.completions)) if (byRecord.has(id)) conflicting.add(id);
  await addLocalSkips(conflicting, sessions, byRecord);
  for (const id of conflicting) byRecord.delete(id);
  const effectiveByRecord = new Map([...timing.recordTimes].filter(([id]) => !conflicting.has(id)));
  const historyRecords: Attempt[] = [];
  const localIds = new Map<string, string>();
  for (const record of await boundedAttempts(attempts)) {
    const id = record.syncRecordId ?? record.id;
    if (merged.deletedRecords.has(id) || timing.invalidRecords.has(id) || localIds.get(id) === record.questionId) continue;
    // A legacy colon-delimited key can refer to two different questions.
    if (localIds.has(id)) conflicting.add(id);
    localIds.set(id, record.questionId);
    historyRecords.push(effectiveByRecord.get(id) ? { ...record, submittedAt: effectiveByRecord.get(id)! } : record);
  }
  // A second device can submit after an answer was saved or restored here.
  // Keep the local copy readable while excluding disputed results from statistics.
  const records = conflicting.size ? historyRecords.filter(row => !conflicting.has(row.syncRecordId ?? row.id)) : historyRecords;
  const remote = [...byRecord.values()].filter(event => !localIds.has(event.payload.recordId) && !timing.invalidRecords.has(event.payload.recordId)).map(event => timing.recordTimes.has(event.payload.recordId) ? { ...event, occurredAt: timing.recordTimes.get(event.payload.recordId)! } : event);
  // Display text never creates attempts, restores deleted rows or changes a saved score.
  const answers = new Map<string, SubmittedAnswer>(), disputed = new Set<string>();
  for (const event of events) if (event.type === 'submitted_answer') {
    const value = event.payload, id = value.recordId, source = byRecord.get(id);
    if (!source || localIds.has(id) || timing.invalidRecords.has(id) || disputed.has(id)
      || !matchesSubmission(event, source)) continue;
    const previous = answers.get(id);
    if (previous && canonicalJson(previous) !== canonicalJson(value)) {
      answers.delete(id); disputed.add(id);
    } else answers.set(id, value);
  }
  return { timing, historyRecords, records, remote, answers, conflicting };
}

// Resolve exact lesson snapshots without inventing original answers.
export async function mergeLearningRecords(lessons: Lesson[], sessions: Session[], attempts: Attempt[], input: SyncEvent[] | SyncSnapshot,
  skippedConflicts?: ReadonlySet<string>) {
  const { timing, historyRecords, records, remote, answers, conflicting } = await learningAnswers(sessions, attempts, input, skippedConflicts);
  const { events, merged } = timing;
  const summaries: ResolvedSummary[] = [], unavailable: CompletionSummary[] = [];
  const activity: ActivityEntry[] = [];
  const result = { records, historyRecords, summaries, unavailable, answers, activity, timingRows: timing.rows, deletedExposures: merged.deletedExposures, exposedRoots: new Set(merged.exposures.map(event => event.payload.rootId)), conflicting };
  // Only remote completions need to be matched against imported lesson content.
  if (!remote.length) return result;
  const byHash = new Map(sessions.map(session => [session.contentHash, session.lesson]));
  for (const raw of lessons) {
    const lesson = savedLessonSchema.parse(raw);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(lesson)));
    byHash.set(Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join(''), lesson);
  }
  const indexes = activityIndexes(events);
  const split = splitTestActivity(events, remote, sessions, indexes);
  const lookup = lessonLookup(), goals = new Map<string, string>();
  for (const event of remote) {
    const value = event.payload, lesson = byHash.get(value.contentHash);
    // Use matching indices only for companion growth. They cannot supply lessons, scores or replays.
    const index = indexes.get(value.contentHash);
    if (!lesson && index && !split.has(value.recordId) && index.lesson.skill === value.skill && (index.lesson.mode === 'check') === (value.mode === 'check')
      && index.roots.get(value.questionId) === value.rootId) {
      activity.push({ session: { id: value.sessionId, lesson: index.lesson }, attempt: value });
    }
    if (lesson && !goals.has(lesson.goalId)) goals.set(lesson.goalId, await syncReference(lesson.goalId));
    if (!lesson || lesson.skill !== value.skill || lesson.targetLevel !== value.level || goals.get(lesson.goalId) !== value.goalId || (lesson.mode === 'check' ? 'check' : 'practice') !== value.mode || !lookup(lesson, value)) unavailable.push(event);
    else summaries.push({ event, lesson, ...(split.has(value.recordId) && { skipActivity: true as const }) });
  }
  return result;
}
