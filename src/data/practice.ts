import { compareTimestamps } from '../shared/timestamps';
import Dexie, { RangeSet, rangesOverlap, type ObservabilitySet } from 'dexie';
import type { Preferences } from '../shared/preferences';
import { asTestLesson, questions, type Lesson } from '../shared/content';
import { createCombinedPractice, createSession, db, sessions, testVariant, withSubmissionState, type Attempt, type Session } from './db';
import type { ResolvedSummary } from './progress';
import { goalReviews } from './goalReview';

type PracticeReason = 'resume' | 'reteach' | 'retry' | 'review' | 'new' | 'first' | 'chosen';

// Ignore editor leases, which can change without a single answer changing.
function samePracticeProgress(before: Session, after: Session | undefined) {
  const answers = (session: Session) => JSON.stringify([session.draft, session.workspace, session.assistance, session.localHints, session.readingAnnotations]);
  return before === after || !!after && before.id === after.id && before.profileId === after.profileId &&
    before.contentHash === after.contentHash && before.practiceGroupId === after.practiceGroupId &&
    before.checkGroupId === after.checkGroupId && before.checkStartedAt === after.checkStartedAt && before.checkEndedAt === after.checkEndedAt &&
    before.status === after.status && before.recordsDeleted === after.recordsDeleted && before.position === after.position &&
    before.draftSavedAt === after.draftSavedAt && answers(before) === answers(after);
}

export function samePracticeSessions(before: readonly Session[], after: readonly Session[]) {
  return before.length === after.length && before.every(item => samePracticeProgress(item, after.find(row => row.id === item.id)));
}

export function watchPracticeChanges(history: readonly Session[], refresh: () => void, records: readonly Attempt[] = []) {
  const active = history.filter(row => row.status === 'active' && !row.recordsDeleted)
    .map(row => ({ row, key: new RangeSet(row.id) }));
  if (!active.length && !records.length) return;
  const pending = new Set<Session>();
  let timer: ReturnType<typeof setTimeout>, closed = false;
  // Reread only affected drafts. Lease renewal alone must not reload the whole profile.
  const changed = (parts: ObservabilitySet) => {
    // Grading an open response updates the existing attempt without changing its key.
    const attempts = parts[`idb://${db.name}/attempts/`];
    if (attempts && records.some(row => row.correct === null && rangesOverlap(attempts, new RangeSet(row.id)))) {
      clearTimeout(timer);
      pending.clear();
      refresh();
      return;
    }
    const keys = parts[`idb://${db.name}/sessions/`];
    if (!keys) return;
    for (const { row, key } of active) if (rangesOverlap(keys, key)) pending.add(row);
    if (!pending.size) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const prior = [...pending];
      pending.clear();
      void sessions.bulkGet(prior.map(row => row.id)).then(rows => {
        if (!closed && prior.some((row, i) => !samePracticeProgress(row, rows[i]))) refresh();
      }, () => { if (!closed) refresh(); });
    }, 200);
  };
  Dexie.on('storagemutated', changed);
  return () => {
    closed = true;
    clearTimeout(timer);
    Dexie.on.storagemutated.unsubscribe(changed);
  };
}

export function canResume(session: Session) {
  return session.status === 'active' && !session.recordsDeleted && !session.submissionBlocked;
}

export function activeCorpusPractice(history: Session[], profileId: string, skill: Lesson['skill'], matches: (lesson: Lesson) => boolean = () => true) {
  // Imported lessons can be started on Today before they acquire a sync ID.
  return history.find(session => session.profileId === profileId && session.lesson.skill === skill
    && (session.lesson.generation?.generator === 'corpus-v1' || session.lesson.communityPackageId || session.syncSessionId) && session.lesson.mode !== 'check'
    && canResume(session) && !session.practiceGroupId && matches(session.lesson));
}

export function activeCombinedPractice(history: readonly Session[], matches: (lesson: Lesson) => boolean = () => true) {
  const active = history.filter(session => session.practiceGroupId && canResume(session));
  if (!active.length) return;
  const groups = new Map(active.map(session => [session.practiceGroupId!, [] as Session[]]));
  for (const session of history) if (session.practiceGroupId) groups.get(session.practiceGroupId)?.push(session);
  for (const session of active) {
    const peers = groups.get(session.practiceGroupId!)!;
    if (peers.length !== 2 || peers.some(peer => peer.profileId !== session.profileId || peer.recordsDeleted || peer.submissionBlocked ||
      peer.lesson.mode === 'check' || peer.lesson.mode !== session.lesson.mode)) continue;
    const reading = peers.find(peer => peer.lesson.skill === 'reading');
    if (reading && peers.some(peer => peer.lesson.skill === 'listening') && (session.lesson.skill === 'reading' || reading.status === 'completed')
      && peers.every(peer => matches(peer.lesson))) return { session, peers };
  }
}

export type PracticeTestPreview = { profileId: string; lesson: Lesson; additionalLesson?: Lesson; resumeId?: string };

function savedTest(history: readonly Session[], { profileId, lesson, additionalLesson }: PracticeTestPreview) {
  const snapshots = [lesson, ...(additionalLesson ? [additionalLesson] : [])].map(item => ({ id: item.id, text: testVariant(item) }));
  const variants = history.filter(row => row.profileId === profileId && row.lesson.mode === 'test' &&
    snapshots.some(item => item.id === row.lesson.id && item.text === testVariant(row.lesson)));
  // A draft must also belong to this exact draw.
  const matching = variants.filter(row => {
    const target = row.lesson.skill === lesson.skill ? lesson : additionalLesson;
    return JSON.stringify(row.lesson.generation) === JSON.stringify(target?.generation);
  });
  const resume = additionalLesson ? activeCombinedPractice(matching)?.session :
    matching.find(row => !row.practiceGroupId && canResume(row));
  // A saved generated part prevents a new pair, but must never open a different group.
  return resume ?? (variants.some(row => row.lesson.generation) ? 'saved' : undefined);
}

export function previewPracticeTest(history: readonly Session[], profileId: string, lesson: Lesson, additionalLesson?: Lesson) {
  if (lesson.mode || additionalLesson?.mode) return;
  let preview: PracticeTestPreview;
  try {
    preview = { profileId, lesson: asTestLesson(lesson), additionalLesson: additionalLesson && asTestLesson(additionalLesson) };
  } catch { return; } // Older practice snapshots may no longer qualify for a new test.
  const prior = savedTest(history, preview);
  if (prior === 'saved') return;
  return { ...preview, resumeId: prior?.practiceGroupId ?? prior?.id };
}

export async function openPracticeTest(preview: PracticeTestPreview) {
  const { profileId, lesson, additionalLesson } = preview;
  const keys = [lesson, ...(additionalLesson ? [additionalLesson] : [])].map(item => [profileId, item.id]);
  const latest = async () => savedTest(await withSubmissionState(profileId, await sessions.where('[profileId+lesson.id]').anyOf(keys).toArray()), preview);
  const prior = await latest();
  if (prior === 'saved' || preview.resumeId && preview.resumeId !== (prior?.practiceGroupId ?? prior?.id)) return;
  if (prior) return prior;
  try {
    return additionalLesson ? (await createCombinedPractice(lesson, additionalLesson, profileId))[0] : await createSession(lesson, profileId);
  } catch (error) {
    // Another tab may have saved the test while its snapshot was being hashed.
    if (error instanceof Error && error.message === 'VARIANT_ALREADY_SAVED') {
      const saved = await latest();
      if (saved) return saved === 'saved' ? undefined : saved;
    }
    throw error;
  }
}

export function selectPractice(
  lessons: Lesson[], history: Session[], attempts: Attempt[], skill: Lesson['skill'],
  available: (lesson: Lesson) => boolean = () => true,
  now = new Date(), preferences?: Preferences, summaries: ResolvedSummary[] = [],
): { lesson: Lesson; session?: Session; reason: PracticeReason } | undefined {
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const target = preferences?.[skill] ?? 'A2';
  const purposeTheme = { 'daily-life': 'daily-life', study: 'campus', work: undefined, travel: 'travel', pleasure: 'culture' };
  const preferred = new Set([...(preferences?.interests ?? []), ...(preferences?.purpose ? [purposeTheme[preferences.purpose]] : [])]);
  const candidates = lessons.filter(lesson => lesson.skill === skill && available(lesson));
  if (!candidates.length) return;
  if (preferences) candidates.sort((a, b) => Math.abs(levels.indexOf(a.targetLevel) - levels.indexOf(target)) - Math.abs(levels.indexOf(b.targetLevel) - levels.indexOf(target)) || Number(b.themes?.some(theme => preferred.has(theme)) ?? false) - Number(a.themes?.some(theme => preferred.has(theme)) ?? false));
  const activeByLesson = new Map<string, Session>();
  const completedIds = new Set<string>();
  for (const session of history) {
    const id = session.lesson.id;
    if (session.status === 'completed') completedIds.add(id);
    if (!canResume(session)) continue;
    const prior = activeByLesson.get(id);
    if (!prior || compareTimestamps(session.startedAt, prior.startedAt) > 0) activeByLesson.set(id, session);
  }
  const active = candidates.map(lesson => ({ lesson, session: activeByLesson.get(lesson.id) }))
    .filter((item): item is { lesson: Lesson; session: Session } => !!item.session)
    .sort((a, b) => compareTimestamps(b.session.startedAt, a.session.startedAt))[0];
  if (active) return { ...active, reason: 'resume' };

  const summaryGroups = new Map<string, { lesson: Lesson; answered: Set<string> }>();
  for (const { event, lesson } of summaries) {
    const key = JSON.stringify([lesson.id, event.payload.sessionId, event.payload.contentHash]);
    const group = summaryGroups.get(key) ?? { lesson, answered: new Set<string>() };
    group.answered.add(JSON.stringify([event.payload.rootId, event.payload.questionId]));
    summaryGroups.set(key, group);
  }
  for (const { lesson, answered } of summaryGroups.values()) {
    if (questions(lesson).every(item => answered.has(JSON.stringify([item.material.rootId, item.question.id])))) completedIds.add(lesson.id);
  }
  const completed = (lesson: Lesson) => completedIds.has(lesson.id);
  const reviews = goalReviews(candidates, history, attempts, now, summaries);
  const reteach = candidates.find(lesson => {
    const recent = reviews.get(`${lesson.skill}:${lesson.targetLevel}:${lesson.goalId}`)?.recent ?? [];
    return completed(lesson) && recent.length >= 2 && recent.slice(-2).every(event => event.result === 'incorrect');
  });
  if (reteach) return { lesson: reteach, reason: 'reteach' };
  const due = candidates.map(lesson => ({ lesson, review: reviews.get(`${lesson.skill}:${lesson.targetLevel}:${lesson.goalId}`) }))
    .filter(item => completed(item.lesson) && item.review?.state === 'review_due')
    .sort((a, b) => a.review!.nextSuggestedAt!.localeCompare(b.review!.nextSuggestedAt!))[0];
  if (due) return { lesson: due.lesson, reason: due.review?.lastResult === 'independent' ? 'review' : 'retry' };

  const fresh = candidates.find(lesson => !completed(lesson));
  return fresh && { lesson: fresh, reason: preferences ? 'chosen' : history.some(session => session.lesson.skill === skill && session.status === 'completed') ? 'new' : 'first' };
}
