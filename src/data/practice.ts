import type { Preferences } from '../shared/preferences';
import type { Lesson } from '../shared/content';
import type { Attempt, Session } from './db';
import { questions } from '../shared/content';
import type { ResolvedSummary } from './progress';
import { goalReviews } from './goalReview';

type PracticeReason = 'resume' | 'reteach' | 'retry' | 'review' | 'new' | 'first' | 'chosen';

export function activeCorpusPractice(history: Session[], profileId: string, skill: Lesson['skill'], matches: (lesson: Lesson) => boolean = () => true) {
  // Synced exercises can outlive their catalogue entry on this device.
  return history.find(session => session.profileId === profileId && session.lesson.skill === skill
    && (session.lesson.generation?.generator === 'corpus-v1' || session.syncSessionId) && session.lesson.mode !== 'check'
    && session.status === 'active' && !session.recordsDeleted && !session.practiceGroupId && matches(session.lesson));
}

export function activeCombinedPractice(history: readonly Session[]) {
  const active = history.filter(session => session.practiceGroupId && session.status === 'active' && !session.recordsDeleted);
  if (!active.length) return;
  const groups = new Map(active.map(session => [session.practiceGroupId!, [] as Session[]]));
  for (const session of history) if (session.practiceGroupId) groups.get(session.practiceGroupId)?.push(session);
  for (const session of active) {
    const peers = groups.get(session.practiceGroupId!)!;
    if (peers.length !== 2 || peers.some(peer => peer.recordsDeleted || peer.lesson.mode === 'check' || peer.lesson.mode !== session.lesson.mode)) continue;
    const reading = peers.find(peer => peer.lesson.skill === 'reading');
    if (reading && peers.some(peer => peer.lesson.skill === 'listening') && (session.lesson.skill === 'reading' || reading.status === 'completed')) return { session, peers };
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
    if (session.status !== 'active' || session.recordsDeleted) continue;
    const prior = activeByLesson.get(id);
    if (!prior || session.startedAt.localeCompare(prior.startedAt) > 0) activeByLesson.set(id, session);
  }
  const active = candidates.map(lesson => ({ lesson, session: activeByLesson.get(lesson.id) }))
    .filter((item): item is { lesson: Lesson; session: Session } => !!item.session)
    .sort((a, b) => b.session.startedAt.localeCompare(a.session.startedAt))[0];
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
