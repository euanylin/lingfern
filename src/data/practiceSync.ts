import { compareTimestamps } from '../shared/timestamps';
import { compareSyncCounters } from '../shared/syncCounter';
import { sha256Hex } from '../shared/digest';
import Dexie from 'dexie';
import type { ChoiceArchive } from './tables';
import { z } from 'zod';
import { questions, ruleHashesSchema, savedLessonSchema, score, validateAnswer, type Answer, type Lesson } from '../shared/content';
import { assistanceSchema, draftChanges, draftsOf, indexedQuestions, questionSlots, replaceDraftSlots, validateWorkspace, workspaceAssistance, workspaceQuestionLimit, workspaceSchema } from '../shared/practiceWorkspace';
import { canonicalJson, practicePartLimit, practicePartSize, skipPageSize, projectSyncEvents, type SyncEvent } from '../shared/sync';
import { attempts, db, draftChoiceKey, parseDraftChoices, parseRestoredEdits, practiceBaseKey as baseKey, reconcileHintLevels, restoredEditKey, savedAnswers, sessions, sessionInUse, settings, syncClocks, syncEvents, type Attempt, type DraftChoice, type RestoredEdits, type Session } from './db';
import { appendSyncEvent, practiceGuardKey, practiceRecordIds, readSyncEvents, receivedPurgeKey, resealedPartKey, type StoredBatch } from './sync';
import { disputedAnswers, hasOpenCompletion, indexCompletions, multipartSkipHashes, retainedSkips, skippedQuestionHash, type CompletionSummary } from './progress';
import { localSyncConsent, readSyncConsent } from './syncClient';

type PracticeEvent = Extract<SyncEvent, { type: 'practice_part' }>;
type Part = PracticeEvent['payload'];
const answer = z.union([z.int().nonnegative(), z.string().max(4000), z.array(z.string().max(4000)).max(12)]);
const progressSchema = z.strictObject({
  startedAt: z.iso.datetime(), status: z.enum(['active', 'completed']), position: z.int().nonnegative(),
  practiceGroupId: z.uuid().optional(), ruleHashes: ruleHashesSchema.optional(),
  draft: answer.optional(), draftSavedAt: z.iso.datetime().optional(),
  workspace: workspaceSchema.optional(), assistance: assistanceSchema,
  attempts: z.array(z.strictObject({
    questionId: z.string().min(1).max(80), answer, assistance: assistanceSchema, submittedAt: z.iso.datetime(),
    correct: z.boolean().nullable(), rule: z.string().min(1).max(120), scoringHash: ruleHashesSchema.shape.scoring.optional(),
  })).max(workspaceQuestionLimit),
});
type Progress = z.infer<typeof progressSchema>;
const logicalId = (session: Session) => session.syncSessionId ?? session.id;
const revisionKey = (profile: string) => `profile:${profile}:practiceRevision`;
const batches = db.table<StoredBatch, [string, string, string]>('syncBatches');
const conflicts = db.table('syncConflicts');
const tables = [settings, syncClocks, syncEvents, sessions, attempts, batches, conflicts];

const hash = (text: string) => Dexie.waitFor(sha256Hex(text));

// Only include work required to continue the exercise. Locks, annotations,
// feedback, model output and device-specific IDs never travel with the draft.
async function serialize(session: Session) {
  const { startedAt, status, position, practiceGroupId, ruleHashes, draft, draftSavedAt, workspace, assistance } = session;
  const saved = await attempts.where('sessionId').equals(session.id).toArray();
  const state = { startedAt, status, position, practiceGroupId, ruleHashes, draft, draftSavedAt, workspace, assistance,
    attempts: saved.map(({ questionId, answer, assistance, submittedAt, correct, rule, scoringHash }) =>
      ({ questionId, answer, assistance, submittedAt, correct, rule, scoringHash })) };
  return canonicalJson(JSON.parse(JSON.stringify(state)));
}

type Snapshot = Pick<Part, 'digest' | 'contentHash' | 'text' | 'revision'> & { order: number; parent?: Snapshot; previous?: Snapshot; projection?: boolean; missingParent?: boolean };
type Copies = { lesson?: Snapshot; progress?: Snapshot; revisions: Map<string, Snapshot | null>; heads: Map<string, Snapshot>; history: PracticeEvent[]; partial?: Set<string> };

function revisionToken(snapshot: Pick<Snapshot, 'revision'>) {
  return snapshot.revision.replaceAll('-', '');
}

// Keep v9 snapshots readable by older clients. The first progress fragment's
// opaque ID can hint at an earlier revision of this same exercise. Only link
// completed revisions, and verify the referenced bytes before using a base.
function progressId(parent: string, revision: string, projection = false) {
  return (projection ? 'p0-' : 'p1-') + parent.replaceAll('-', '') + '-' + revision.replaceAll('-', '').slice(-28);
}

// The sync clock orders revisions. Never mix fragments from different writers
// or replace a usable revision with half of a newer download.
function snapshots(events: SyncEvent[], revisions?: Snapshot[]) {
  const pending = new Map<string, Map<number, PracticeEvent>>(), result = new Map<string, Copies>();
  for (const event of events) {
    if (event.type !== 'practice_part') continue;
    const { sessionId, kind, revision, index, count, contentHash, digest } = event.payload;
    const key = JSON.stringify([event.deviceId, sessionId, contentHash, kind, revision, digest, count]);
    const fragments = pending.get(key) ?? new Map<number, PracticeEvent>();
    fragments.set(index, event);
    pending.set(key, fragments);
    const copy: Copies = result.get(sessionId) ?? { history: [], heads: new Map(), revisions: new Map() };
    if (kind === 'progress') copy.history.push(event);
    result.set(sessionId, copy);
    if (fragments.size !== count) continue;
    const text = Array.from({ length: count }, (_, i) => fragments.get(i)!.payload.text).join('');
    const snapshot: Snapshot = { revision, order: copy.history.length, contentHash, digest, text };
    copy[kind] = snapshot;
    if (kind === 'progress') {
      const id = fragments.get(0)!.id;
      const tokenHint = id.slice(3, 35);
      const prior = copy.revisions.get(tokenHint);
      if (id === progressId(tokenHint, revision, id.startsWith('p0-'))) {
        snapshot.projection = id.startsWith('p0-');
        if (prior?.contentHash === contentHash) snapshot.parent = prior;
        else snapshot.missingParent = true;
        snapshot.previous = copy.heads.get(event.deviceId);
      }
      const token = revisionToken(snapshot);
      copy.revisions.set(token, copy.revisions.has(token) ? null : snapshot);
      copy.heads.set(event.deviceId, snapshot);
      revisions?.push(snapshot);
    }
    pending.delete(key);
  }
  for (const fragments of pending.values()) {
    const event = fragments.values().next().value!;
    if (event.payload.kind !== 'progress') continue;
    const copy = result.get(event.payload.sessionId)!;
    (copy.partial ??= new Set()).add(event.payload.revision);
  }
  return result;
}

async function verifiedLesson(lesson?: Snapshot) {
  if (!lesson || lesson.digest !== lesson.contentHash || await hash(lesson.text) !== lesson.digest) return;
  try {
    const parsed = savedLessonSchema.parse(JSON.parse(lesson.text));
    if (JSON.stringify(parsed) === lesson.text) return parsed;
  } catch { /* Ignore unverified material. */ }
}

export async function practiceLessons(events: SyncEvent[]) {
  const lessons = new Map<string, Lesson>();
  for (const [id, { lesson }] of snapshots(events)) {
    const parsed = await verifiedLesson(lesson);
    if (parsed) lessons.set(id, parsed);
  }
  return lessons;
}

async function restoredEdits(profile: string, id: string): Promise<RestoredEdits | undefined> {
  const row = await settings.get(restoredEditKey(profile, id));
  return row && (parseRestoredEdits(row.value) ?? { drafts: [], skipped: [] });
}

// An older save can look unchanged when a restored edit explicitly reversed it.
async function matchesImportedAnswers(lesson: Lesson, contentHash: string, state: Progress, edits: RestoredEdits) {
  return edits.original ? await hash(savedAnswers({ ...state, lesson, contentHash })) === edits.original
    : state.draftSavedAt === edits.savedAt;
}

function visibleEdits(lesson: Lesson, local: Progress, state: Progress, edits: RestoredEdits) {
  const drafts = new Set<string>(), skips = new Set<string>();
  const slots = edits.slots && new Map<string, number>();
  changedFields(lesson, local, state, drafts, skips, slots);
  return edits.drafts.every(id => drafts.has(id) && !((edits.slots?.[id] ?? 0) & ~(slots?.get(id) ?? 0)))
    && edits.skipped.every(id => skips.has(id));
}

async function publishedSave(lesson: Lesson, local: Progress, history: PracticeEvent[], revisions: (Snapshot | null)[],
  edits: RestoredEdits, matches?: (state: Progress) => boolean, frozen?: string) {
  // An export can precede the writer's own upload of this exact save. Never
  // treat that save as a second edit over its more recent descendants.
  if ((edits.savedAt || edits.original) && edits.counter !== undefined && edits.deviceId) {
    const markers = new Set([edits.savedAt]);
    for (let i = revisions.length - 1; i >= 0; i--) {
      const prior = revisions[i];
      if (!prior) continue;
      const event = history[prior.order - 1];
      if (compareSyncCounters(event.counter, edits.counter) <= 0) break;
      if (prior.projection || event.deviceId !== edits.deviceId && prior.text !== frozen || edits.savedAt && !prior.text.includes(edits.savedAt)) continue;
      const state = priorProgress(lesson, prior, local, 'active', markers);
      if (state && !state.attempts.length && (!matches || matches(state)) && await hash(prior.text) === prior.digest
        && await matchesImportedAnswers(lesson, prior.contentHash, state, edits)) return state;
    }
  }
}

// Older archives may not identify the session revision. A profile's counter
// bounds the search, but other exercises or bookmarks can advance it.
async function restoredBase(lesson: Lesson, local: Progress, history: PracticeEvent[], revisions: Snapshot[],
  edits: RestoredEdits, incoming?: Progress, archived?: Progress) {
  const answers = new Set(edits.drafts), omissions = new Set(edits.skipped);
  function matches(state: Progress, other = local) {
    const drafts = new Set<string>(), skips = new Set<string>();
    const slots = edits.slots && new Map<string, number>();
    changedFields(lesson, other, state, drafts, skips, slots);
    return [...drafts].every(id => answers.has(id) && !((slots?.get(id) ?? 0) & ~(edits.slots?.[id] ?? -1)))
      && [...skips].every(id => omissions.has(id));
  }
  const original = (state: Progress) => matchesImportedAnswers(lesson, history[0].payload.contentHash, state, edits);
  const known = archived && (!answers.size && !omissions.size || await original(archived));
  if (archived && known && matches(archived)) return archived;
  // A transfer through an older ZIP client can change the device ID.
  // Only identical verified bytes qualify without the original writer.
  const frozen = archived && !answers.size && !omissions.size ? canonicalJson(local) : undefined;
  const published = await publishedSave(lesson, local, history, revisions, edits, matches, frozen);
  if (published) return published;
  // A later download page can still contain the writer's matching save.
  if (archived) {
    if (!incoming) return;
    if (!known && !visibleEdits(lesson, local, incoming, edits)) edits.held = true;
    return archived;
  }
  // A reference may still be in the writer's outbox. Never guess from an older revision.
  if (edits.base) {
    if (incoming && (answers.size || omissions.size) && matches(incoming) && visibleEdits(lesson, local, incoming, edits)) return incoming;
    return;
  }
  const writers = new Set<string>();
  let latest: PracticeEvent | undefined, anchor: Progress | undefined, exact: Progress | undefined;
  let duplicateTime = false;
  for (let i = revisions.length - 1; i >= 0; i--) {
    const prior = revisions[i], event = history[prior.order - 1];
    if (edits.counter !== undefined) {
      if (compareSyncCounters(event.counter, edits.counter) > 0 || writers.has(event.deviceId)) continue;
      writers.add(event.deviceId);
    }
    const state = priorProgress(lesson, prior, local, 'active');
    if (!state || state.attempts.length || await hash(prior.text) !== prior.digest) continue;
    if (!latest) {
      latest = event;
      if (event.deviceId === edits.deviceId) anchor = state;
    } else if (anchor && latest.counter === event.counter && !matches(state, anchor)) anchor = undefined;
    if (state.draftSavedAt !== edits.savedAt) continue;
    if (matches(state) && await original(state)) exact = state;
    else if (!edits.original) duplicateTime = true;
  }
  if (exact && !duplicateTime) return exact;
  // Wait for every page before accepting unsent edits or an explicit resolution.
  const candidate = incoming && (anchor ?? (matches(incoming) ? incoming : undefined));
  if (!candidate) return;
  // Matching text alone cannot identify the writer after ZIP comments are stripped.
  if ((anchor || answers.size || omissions.size) && visibleEdits(lesson, local, candidate, edits)) return candidate;
  if (await original(candidate)) return candidate;
}

// An archive reference is useful only after the original revision is downloaded.
function sharedDraft(profileId: string, preparing = false) {
  let received: Set<string> | undefined, purged = false;
  async function verifiedHistory(matches: PracticeEvent[]) {
    if (!received) {
      received = new Set();
      if (!await localSyncConsent(profileId) || await conflicts.where('profileId').equals(profileId).count()
        || await batches.where('[profileId+state]').equals([profileId, 'conflict']).count()) return [];
      const keys = await batches.where('[profileId+state]').equals([profileId, 'received']).primaryKeys();
      for (const [, device, batch] of keys) received.add(device + '/' + batch);
      purged = !!await settings.get(receivedPurgeKey(profileId));
    }
    if (!received.size && !purged) return [];
    const rows = await syncEvents.bulkGet(matches.map(event => [profileId, event.id]));
    const retained = purged ? await settings.bulkGet(matches.map(event => resealedPartKey(profileId, event.id))) : [];
    const accepted = received;
    return matches.filter((event, i) => retained[i]?.value === 'received'
      || rows[i]?.batchId && accepted.has(event.deviceId + '/' + rows[i].batchId));
  }
  // While a locked editor delays a merge, never republish the old snapshot.
  return async (session: Session, copy: Copies, text: string, digest: string, incoming: Progress, base?: string): Promise<Progress | undefined> => {
    if (base === digest) return JSON.parse(text);
    if (incoming.status === 'active' && base === copy.progress?.digest || !base && !session.syncSessionId) return;
    let matches = copy.history.filter(({ payload }) => payload.contentHash === session.contentHash && (!base || payload.digest === base));
    // An upload after submission can match a ZIP without being an ancestor.
    if (!base && incoming.status === 'completed') {
      const terminal = canonicalJson(incoming);
      const entry = [...copy.heads].find(([, row]) => row.text === terminal);
      if (!entry) return;
      const [writer, done] = entry;
      if (done.missingParent) return;
      if (done.parent) {
        const ancestors = new Set<string>();
        for (let row: Snapshot | undefined = done.parent; row; row = row.parent) ancestors.add(row.revision);
        matches = matches.filter(event => ancestors.has(event.payload.revision));
      } else {
        // A submission made before reconnecting may have no known parent.
        matches = copy.history.slice(0, done.order - 1).filter(event =>
          event.deviceId === writer && event.payload.contentHash === session.contentHash && event.payload.revision !== done.revision);
      }
    }
    if (!matches.length) return;
    const revisions: Snapshot[] = [];
    const history = base ? matches : await verifiedHistory(matches);
    const verified = snapshots(history, revisions).get(logicalId(session));
    const local: Progress = JSON.parse(text);
    if (!base && session.status === 'active' && incoming.status === 'active' && !local.attempts.length && !incoming.attempts.length) {
      const edits = await restoredEdits(profileId, logicalId(session));
      if (edits && verified) {
        const archived = readBase(edits.base);
        let original: Progress | undefined;
        if (archived.base) {
          const prior = revisions.find(row => row.digest === archived.base);
          if (prior && await hash(prior.text) === prior.digest) {
            const state = priorProgress(session.lesson, prior, local, 'active');
            if (state && !state.attempts.length) original = state;
          }
          if (!original && archived.sources.length) {
            original = await observedView(session.lesson, verified, local, archived.base, archived.sources, archived.replay);
          }
        }
        const downloaded = preparing && !copy.partial && !copy.progress?.missingParent && history.length === matches.length;
        // Reevaluate a hold only when this download supplies a usable ancestor.
        const held = edits.held;
        delete edits.held;
        const prior = await restoredBase(session.lesson, local, history, revisions, edits, downloaded ? incoming : undefined, original);
        // A restored user can accept the peer's value in one cell while
        // another still belongs to a verified, unpublished fork.
        if (prior && edits.held && original && downloaded) {
          const pending = deferredFork(await settings.get(baseKey(profileId, logicalId(session))));
          if (pending && await verifiedDraft(session, verified, pending.parent, local)) delete edits.held;
        }
        if (prior && held !== edits.held) await settings.put({ key: restoredEditKey(profileId, logicalId(session)), value: JSON.stringify(edits) });
        return prior;
      }
    }
    if (revisions.some(prior => prior.digest === digest && prior.text === text)) return local;
    if (session.status !== 'active') return;
    const current = answerState(session.lesson, local);
    for (const prior of revisions) {
      if (incoming.status === 'active' && prior.digest === copy.progress?.digest) continue;
      const state = priorProgress(session.lesson, prior, local, 'active');
      if (!state) continue;
      // Only a known base allows a three-way merge of two real edits.
      const editable = base && (incoming.status === 'completed' || !incoming.attempts.length) && !local.attempts.length && !state.attempts.length;
      if ((editable || answerState(session.lesson, state) === current) && await hash(prior.text) === prior.digest) return state;
    }
  };
}

// A direct line of verified links has no competing branch to resolve.
// Be conservative with old writers, incomplete transfers and merged views.
function onlyAncestors(copy: Copies, head = copy.progress, sources?: string[]) {
  if (copy.partial || !head) return false;
  // During a download compare the previously seen heads, before the new
  // sibling arrived. Never mark an edit which could resolve a known branch.
  const known = sources && new Set(sources.slice(1));
  let remaining = known?.size ?? copy.revisions.size;
  for (let row: Snapshot | undefined = head; row; row = row.parent) {
    if (row.missingParent || row.projection && (!known || !projectedPair(row))) return false;
    if (!known || known.delete(revisionToken(row))) remaining--;
  }
  return remaining === 0;
}

// Only the third group of a practice progress UUID uses this custom v8
// marker. The edit leaves other branches open. Keep every other digit and
// the v9 parent ID format so existing readers can follow the same chain.
const unseenRevision = '8df1';
function progressRevision(unseen: boolean) {
  const random = crypto.randomUUID();
  return unseen ? random.slice(0, 14) + unseenRevision + random.slice(18) : random;
}

async function queue(session: Session, kind: Part['kind'], text: string, digest: string, {
  parent, projection = false, written, unseen = false,
}: { parent?: string; projection?: boolean; written?: PracticeEvent[]; unseen?: boolean } = {}) {
  const revision = progressRevision(unseen), count = Math.ceil(text.length / practicePartSize);
  if (count > practicePartLimit) throw new Error('SYNC_CAPACITY');
  for (let index = 0; index < count; index++) {
    const event = await appendSyncEvent(session.profileId, { type: 'practice_part', payload: {
      sessionId: logicalId(session), contentHash: session.contentHash, kind, revision, digest, count, index,
      text: text.slice(index * practicePartSize, (index + 1) * practicePartSize),
    } }, db, parent && !index ? { id: progressId(parent, revision, projection) } : {});
    if (written && event.type === 'practice_part') written.push(event);
  }
  return revision;
}

// A deletion can remove one fragment before the next download page arrives.
function multipartSkips(profileId: string) {
  let published: Set<string> | undefined;
  return async (id: string, contentHash: string, skipped: string[]) => {
    const seen = published ??= multipartSkipHashes(await readSyncEvents(profileId, db, ['practice_skip']));
    for (let i = 0; i < skipped.length; i += skipPageSize) {
      const hashes = await Dexie.waitFor(Promise.all(skipped.slice(i, i + skipPageSize).map(q => skippedQuestionHash(id, contentHash, q))));
      const questionHashes = hashes.filter(hash => !seen.has(hash));
      if (!questionHashes.length) continue;
      await appendSyncEvent(profileId, { type: 'practice_skip', payload: { contentHash, questionHashes } });
      for (const hash of questionHashes) seen.add(hash);
    }
  };
}

export async function preparePracticeUploads(profileId: string, consentId: string, mode: 'all' | 'skips' = 'all') {
  const skipsOnly = mode === 'skips';
  await db.transaction('rw', tables, async () => {
    if ((await readSyncConsent(profileId))?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    // Retry merges delayed by an editor before uploading a restored draft.
    const restoring = !skipsOnly && await settings.where('key').startsWith(restoredEditKey(profileId, '')).first();
    if (restoring) await projectPractice(profileId, true);
    const marker = revisionKey(profileId);
    // Peer answers can arrive after their session without a local edit.
    const completionsSeen = await syncEvents.where('[profileId+type]').equals([profileId, 'completion']).count();
    const revision = async () => [3, consentId, completionsSeen, (await syncClocks.get(profileId))?.localRevision ?? 0].join(':');
    const prepared = (await settings.get(marker))?.value;
    const current = await revision();
    if (prepared === current || skipsOnly && prepared === current + ':skips') return;
    const rows = sessions.where('profileId').equals(profileId);
    const local = await (skipsOnly ? rows.filter(row => row.status === 'completed' && !!row.workspace?.skipped?.length) : rows).toArray();
    if (skipsOnly && !local.length && prepared?.startsWith('3:')) return;
    // Put current drafts ahead of the one-time history backfill.
    local.sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || compareTimestamps(b.startedAt, a.startedAt));
    const copies = snapshots(await readSyncEvents(profileId, db, ['practice_part']));
    const shared = sharedDraft(profileId, true);
    const { deletedRecords, completions } = projectSyncEvents(await readSyncEvents(profileId, db, ['completion', 'deletion']));
    const completed = new Set(completions.map(row => row.payload.sessionId));
    const publishSkips = multipartSkips(profileId);
    // Include this device's earlier submissions without resending the snapshot.
    if (!prepared?.startsWith('3:')) {
      const device = (await syncClocks.get(profileId))?.deviceId;
      if (device) for (const [id, copy] of copies) {
        const head = copy.heads.get(device), material = copy.lesson;
        if (!head || !material || head.contentHash !== material.contentHash
          || Math.max(material.text.length, head.text.length) <= practicePartSize || !head.text.includes('"skipped"')) continue;
        const lesson = await verifiedLesson(material);
        const state = lesson && await submittedSkips(head, lesson);
        if (!state) continue;
        const reference = await practiceRecordIds(id, state.skipped);
        await publishSkips(id, head.contentHash, state.skipped.filter(q => !deletedRecords.has(reference(q))));
      }
    }
    let records: ReadonlyMap<string, CompletionSummary> | undefined;
    let published: Set<string> | undefined;
    for (const session of local) {
      if (session.lesson.mode === 'check' || session.checkDeviceId || session.recordsDeleted || session.status === 'ended') continue;
      const id = logicalId(session);
      let copy = copies.get(id);
      // A peer's submission may still be waiting for this editor to close.
      if (session.status === 'active' && completed.has(id)) continue;
      let incoming: Progress | undefined = copy?.progress && JSON.parse(copy.progress.text);
      const terminal = incoming?.status === 'completed' || Boolean(copy && incoming && await peerSubmission(session.lesson, copy, incoming));
      // A second offline submission can be the only evidence of a skipped
      // question. Publish it once, without adding an answer or an exposure.
      if (terminal) {
        if (session.status !== 'completed' || !session.workspace?.skipped?.length) continue;
        const byRecord = records ??= indexCompletions(completions).byRecord;
        const reference = await practiceRecordIds(id, session.workspace.skipped);
        const skipped = session.workspace.skipped.filter(question => hasOpenCompletion(byRecord, id, session.contentHash, question, reference(question)));
        if (!skipped.length) continue;
        const known = published ??= await skippedCompletions(copies, byRecord);
        if (skipped.every(question => known.has(reference(question)))) continue;
      }
      if (deletedRecords.size) {
        const ids = questions(session.lesson).map(({ question }) => question.id);
        const reference = await practiceRecordIds(id, ids);
        if (ids.some(question => deletedRecords.has(reference(question)))) continue;
      }
      const key = baseKey(profileId, id);
      const text = await serialize(session), digest = await hash(text);
      const cached = await settings.get(key);
      let { base, sources, replay } = readBase(cached?.value);
      if (copy && incoming && !terminal) {
        if (sources.length) {
          if (digest === base || session.status === 'active' && sources.join(':') !== sourceIds(copy)) continue;
        } else if (await shared(session, copy, text, digest, incoming, base)) continue;
      }
      // Do not overwrite a peer with an unverified copy from a backup.
      if (!base && copy && session.syncSessionId && session.status === 'active') {
        if (!copy.lesson || !copy.progress || copy.partial || copy.progress.missingParent) continue;
        if (!incoming?.attempts.length && !(JSON.parse(text) as Progress).attempts.length) {
          const edits = await restoredEdits(profileId, id) ?? { drafts: [], skipped: [], savedAt: session.draftSavedAt };
          if (!edits.held) await settings.put({ key: restoredEditKey(profileId, id), value: JSON.stringify({ ...edits, held: true }) });
          continue;
        }
      }
      // A verified ancestor allows unrelated fields to merge while an undo waits for its writer.
      if (restoring && base && copy && incoming && session.syncSessionId && session.status === 'active') {
        const edits = await restoredEdits(profileId, id);
        if (edits?.held) {
          const prior = sources.length ? await observedView(session.lesson, copy, incoming, base, sources, replay) : incoming;
          const current: Progress = JSON.parse(text);
          if (!prior || !visibleEdits(session.lesson, current, prior, edits)
            && !await publishedSave(session.lesson, current, copy.history, [...copy.revisions.values()], edits)) continue;
        }
      }
      const material = copy?.lesson ? undefined : JSON.stringify(session.lesson);
      // A very large external lesson stays available locally and in backups.
      // Never let it block uploads of other exercises or learning records.
      if (Math.max(material?.length ?? 0, text.length) > practicePartSize * practicePartLimit) continue;
      // A partial legacy session must not block the peer's other downloads.
      const body = material ?? copy?.lesson?.text;
      const skipped = session.status === 'completed' && Math.max(body?.length ?? 0, text.length) > practicePartSize
        ? session.workspace?.skipped : undefined;
      if ((material || terminal || skipped?.length) && session.status === 'completed') {
        if (!body || await hash(body) !== session.contentHash) continue;
        try {
          const lesson = savedLessonSchema.parse(session.lesson);
          if (JSON.stringify(lesson) !== body) continue;
          validateProgress(lesson, progressSchema.parse(JSON.parse(text)));
        } catch { continue; }
      }
      if (skipsOnly) {
        if (skipped?.length) await publishSkips(id, session.contentHash, skipped);
        continue;
      }
      const deferred = deferredFork(cached);
      if (deferred && copy?.progress && incoming && !terminal && session.status === 'active') {
        const choiceKey = draftChoiceKey(profileId, id);
        const choices = parseDraftChoices((await settings.get(choiceKey))?.value);
        const seen = sources.length ? await observedView(session.lesson, copy, incoming, base, sources, replay) : incoming;
        const pending = seen && filterChoices(session.lesson, seen, session, choices, 'changed');
        // Missing local history must not block a subsequent ordinary save.
        const fork = pending?.length && (sources.length || base === copy.progress.digest)
          ? await resumeFork(session, copy, deferred, pending, JSON.parse(text)) : undefined;
        if (fork) {
          const sealed = await sealFork(session, fork);
          if (copy.partial) await protectEdits(profileId, id, copy.partial, new Set([sealed.copy.progress!.revision]));
          const remaining = filterChoices(session.lesson, sealed.view, session, sealed.choices, 'unchanged');
          await settings.put({ key: choiceKey, value: JSON.stringify(remaining) });
          if (sealed.text === text) {
            await settings.put(indexedBase(key, sealed.digest));
            if (session.syncSessionId) await settings.delete(restoredEditKey(profileId, id));
            continue;
          }
          // Publish any subsequent edits on top of the reconciled branch.
          copy = sealed.copy;
          incoming = JSON.parse(copy.progress!.text);
          ({ base, sources, replay } = readBase(sealed.digest));
        }
      }
      if (material) await queue(session, 'lesson', material, session.contentHash);
      const written: PracticeEvent[] | undefined = sources.length && session.status === 'active' ? [] : undefined;
      if (copy?.progress?.digest !== digest || sources.length) {
        let parent = copy?.progress?.digest === base ? copy?.progress?.revision : undefined;
        let view = !terminal && sources.length && copy?.progress && base !== copy.progress.digest && incoming
          ? await observedView(session.lesson, copy, incoming, base, sources, replay) : undefined;
        if (copy?.progress && incoming && copy.heads.size > 1 && sources.length && session.status === 'active' && (parent || view)) {
          const device = (await syncClocks.get(profileId))?.deviceId;
          const mine = device && copy.heads.get(device);
          const peer = mine && await resolvedUploadParent(session, copy, mine, incoming, base);
          if (peer) {
            parent = peer.revision;
            view = peer.projection;
          }
        }
        if (view && copy?.progress) {
          const merged = canonicalJson(view);
          if (merged.length > practicePartSize * practicePartLimit) continue;
          // Only a deliberate peer choice leaves other branches open.
          parent = await queue(session, 'progress', merged, base, {
            parent: parent ?? copy.progress.revision, projection: true, unseen: !!parent, written,
          });
        }
        const unseen = !!parent && session.status === 'active' && !!copy && onlyAncestors(copy, copy.progress, sources.length ? sources : undefined);
        const queued = await queue(session, 'progress', text, digest, { parent, written, unseen });
        if (skipped?.length) await publishSkips(id, session.contentHash, skipped);
        if (copy?.partial && session.status === 'active') {
          await protectEdits(profileId, id, copy.partial, new Set([queued]));
        }
      }
      // Publishing an unrelated cell must not forget which rivals were
      // already visible when the user goes on to resolve another cell.
      const value = copy && written?.length ? digest + ':' + sourceIds(copy, written) : digest;
      await settings.put({ key, value });
      if (session.syncSessionId) await settings.delete(restoredEditKey(profileId, id));
    }
    // Keep the full queue pending for clients that only recognize complete revisions.
    await settings.put({ key: marker, value: (await revision()) + (skipsOnly ? ':skips' : '') });
  });
}

function validateProgress(lesson: Lesson, state: Progress) {
  const { items, byId: tasks } = indexedQuestions(lesson), current = items[state.position];
  if (!current || lesson.mode === 'check' || new Set(state.attempts.map(row => row.questionId)).size !== state.attempts.length)
    throw new Error('SYNC_REMOTE_INVALID');
  if (state.workspace) validateWorkspace(lesson, state.workspace, tasks);
  if (state.workspace?.selected && !current.material.questions.some(q => q.id === state.workspace!.selected))
    throw new Error('SYNC_REMOTE_INVALID');
  if (lesson.mode && [state.assistance, ...state.attempts.map(row => row.assistance)]
    .some(value => value.hintLevel || value.dictionaryUsed || value.teachingProvided)) throw new Error('SYNC_REMOTE_INVALID');
  if (state.draft !== undefined) validateAnswer(current.question, state.draft, true);
  const skipped = new Set(state.workspace?.skipped);
  for (const row of state.attempts) {
    const item = tasks.get(row.questionId);
    if (!item || skipped.has(row.questionId)
      || ('criteria' in item.question) !== (row.correct === null)) throw new Error('SYNC_REMOTE_INVALID');
    const result = score(item.question, row.answer, item.material);
    if ((row.scoringHash ?? state.ruleHashes?.scoring) === __LINGFERN_RULE_HASHES__.scoring
      && (result.correct !== row.correct || result.rule !== row.rule)) throw new Error('SYNC_REMOTE_INVALID');
    tasks.delete(row.questionId);
  }
  if (state.status === 'completed' && [...tasks.keys()].some(id => !skipped.has(id)))
    throw new Error('SYNC_REMOTE_INVALID');
}

type Fork = { history: PracticeEvent[]; parent: Snapshot; text: string; digest: string; unseen: boolean; previous?: Snapshot };
const deferredSchema = z.strictObject({ parent: z.string().regex(/^[a-f0-9]{32}$/), unseen: z.boolean() });
type DeferredFork = z.infer<typeof deferredSchema>;
type Incoming = {
  id: string; reference: (question: string) => string; lesson: Lesson; state: Progress;
  contentHash: string; digest: string; merged: boolean; choices?: DraftChoice[]; fork?: Fork; deferred?: DeferredFork;
};

function priorProgress(lesson: Lesson, snapshot: Snapshot, current: Progress, status: Progress['status'], markers?: Set<string | undefined>) {
  try {
    const raw = JSON.parse(snapshot.text);
    if (raw.status !== status || markers && !markers.has(raw.draftSavedAt)) return;
    const state = progressSchema.parse(raw);
    if (state.startedAt !== current.startedAt || state.practiceGroupId !== current.practiceGroupId) return;
    validateProgress(lesson, state);
    return state;
  } catch { return; }
}

// A session submitted with every response skipped has no completion events.
// Its validated terminal snapshot still outranks a concurrent active draft.
async function peerSubmission(lesson: Lesson, copy: Copies, current: Progress) {
  if (current.status !== 'active' || copy.heads.size < 2) return;
  for (const peer of copy.heads.values()) {
    if (peer === copy.progress || peer.contentHash !== copy.progress?.contentHash) continue;
    const state = priorProgress(lesson, peer, current, 'completed');
    if (state && await hash(peer.text) === peer.digest) return { state, snapshot: peer };
  }
}

function answerState(lesson: Lesson, progress: Progress) {
  return canonicalJson({ drafts: draftsOf(lesson, progress), skipped: progress.workspace?.skipped ?? [], savedAt: progress.draftSavedAt ?? null,
    attempts: progress.attempts });
}

function mergeSupport(lesson: Lesson, target: Progress, other: Progress) {
  const all = questions(lesson);
  const current = all[target.position].material.id;
  const source = { drafts: {}, assistance: { ...other.workspace?.assistance, [all[other.position].material.id]: other.assistance } };
  let changed = false;
  for (const material of lesson.materials) {
    const id = material.id;
    const extra = id === current ? workspaceAssistance(lesson, source, material) : source.assistance[id];
    if (!extra) continue;
    const value = id === current ? target.assistance : target.workspace?.assistance[id] ?? { hintLevel: 0 };
    const patch: Partial<Progress['assistance']> = {};
    if (extra.hintLevel > value.hintLevel) patch.hintLevel = extra.hintLevel;
    if (extra.dictionaryUsed && !value.dictionaryUsed) patch.dictionaryUsed = true;
    if (extra.teachingProvided && !value.teachingProvided) patch.teachingProvided = true;
    if (extra.audioCompleted && !value.audioCompleted) patch.audioCompleted = true;
    if ((extra.playbackRequests ?? 0) > (value.playbackRequests ?? 0)) patch.playbackRequests = extra.playbackRequests;
    if (!Object.keys(patch).length) continue;
    const merged = { ...value, ...patch };
    if (id === current) target.assistance = merged;
    else (target.workspace ??= { drafts: {}, assistance: {} }).assistance[id] = merged;
    changed = true;
  }
  return changed;
}

function changedFields(lesson: Lesson, left: Progress, right: Progress, drafts?: Set<string>, skips?: Set<string>, slots?: Map<string, number>) {
  const a = draftsOf(lesson, left), b = draftsOf(lesson, right);
  const omitted = new Set(left.workspace?.skipped), other = new Set(right.workspace?.skipped);
  let count = 0;
  for (const { question } of questions(lesson)) {
    const { id } = question;
    if (JSON.stringify(a[id]) !== JSON.stringify(b[id])) {
      drafts?.add(id);
      slots?.set(id, (slots.get(id) ?? 0) | draftChanges(questionSlots(question), a[id], b[id]));
      count++;
    }
    if (omitted.has(id) !== other.has(id)) { skips?.add(id); count++; }
  }
  return count;
}

// Untagged v9 writers did not identify their base. A repeated answer with
// the same save marker is a navigation/help update, not a second edit.
// Otherwise prefer the closest verified copy preceding the competing edits.
async function legacyParent(lesson: Lesson, copy: Copies, branches: Map<Snapshot, Progress>, head: Snapshot) {
  const current = branches.get(head)!, key = answerState(lesson, current);
  const keys = new Set([...branches.values()].map(state => answerState(lesson, state)));
  const markers = new Set([...branches.values()].map(state => state.draftSavedAt));
  const earlier: Snapshot[] = [];
  let first: number | undefined;
  for (const snapshot of copy.revisions.values()) {
    if (!snapshot || snapshot.contentHash !== head.contentHash || snapshot.order >= head.order) continue;
    const state = priorProgress(lesson, snapshot, current, 'active', markers);
    if (state && !state.attempts.length) {
      const saved = answerState(lesson, state);
      if (keys.has(saved) && await sha256Hex(snapshot.text) === snapshot.digest) {
        if (saved === key) return snapshot;
        first ??= earlier.length;
      }
    }
    earlier.push(snapshot);
  }
  let parent: Snapshot | undefined, best = Infinity;
  for (let i = Math.max(0, (first ?? earlier.length) - 1); earlier.length && i >= 0 && best > 1; i--) {
    const snapshot = earlier[i];
    const state = priorProgress(lesson, snapshot, current, 'active');
    if (!state || state.attempts.length || await sha256Hex(snapshot.text) !== snapshot.digest) continue;
    const edits = changedFields(lesson, current, state);
    if (edits < best) { best = edits; parent = snapshot; }
  }
  return parent;
}

function forkBase(first: Snapshot, second: Snapshot) {
  if (first.projection || second.projection || first === second) return;
  let a = first, b = second;
  while (a !== b) {
    if (a.order < b.order) [a, b] = [b, a];
    if (!a.parent) return;
    a = a.parent;
  }
  if (a !== first && a !== second && !a.missingParent) return a;
}

function unseenEdit(node: Snapshot) {
  return node.revision.slice(14, 18) === unseenRevision;
}

function projectedPair(node: Snapshot) {
  return node.projection && unseenEdit(node) && node.parent && node.previous && forkBase(node.previous, node.parent);
}

type Drafts = ReturnType<typeof draftsOf>;
type Contributors = Map<Snapshot, Map<string, number>>;

// Only competing edits with a verified common ancestor are alternatives.
// An undo, a synthesized view or a later answer supersedes the older change.
async function competingEdits(lesson: Lesson, copy: Copies, result: Progress, heads: Map<Snapshot, Progress>, winners: Contributors,
  slots: Map<string, number>, active: (snapshot: Snapshot) => Promise<Progress | undefined>, choices: DraftChoice[]) {
  const cache = new Map<Snapshot, Drafts>();
  async function values(snapshot: Snapshot) {
    const known = cache.get(snapshot);
    if (known) return known;
    const state = heads.get(snapshot) ?? await active(snapshot);
    if (!state) return;
    const answers = draftsOf(lesson, state);
    cache.set(snapshot, answers);
    return answers;
  }
  const writer = (node: Snapshot) => copy.history[node.order - 1].deviceId;
  async function compare(winner: Snapshot, candidate: Snapshot, pending: Map<string, number>) {
    const history = new Map<string, { edited: number; covered: number; unseen: number }>();
    let a = winner, b = candidate, accepted: Drafts | undefined;
    while (a !== b && pending.size) {
      const node = a.order > b.order ? a : b;
      if (!node.parent) break;
      const now = await values(node), before = await values(node.parent);
      if (!now || !before) break;
      // Picking a peer answer can look unchanged relative to that peer's branch.
      // Compare the choice with the merged view that preceded it.
      if (projectedPair(node)) {
        if (node === b) { accepted = now; b = node.parent; }
        else a = node.parent;
        continue;
      }
      if (node === b) accepted = undefined;
      const unseen = unseenEdit(node);
      // A rewrite linking two siblings settled those values only. A third
      // device may repeat one of them in just part of its answer.
      const pair = unseen && node === a && node.previous?.parent && node.previous !== node.parent
        && node.previous.parent === node.parent.parent;
      const previous = pair && await values(node.previous!);
      const rival = previous && await values(candidate);
      if (pair && (!previous || !rival)) return;
      for (const [id, mask] of pending) {
        const fields = history.get(id) ?? { edited: 0, covered: 0, unseen: 0 };
        if (node === a) fields.covered = fields.edited;
        const size = slots.get(id)!;
        const changed = mask & draftChanges(size, before[id], now[id]);
        if (!changed) continue;
        history.set(id, fields);
        // An edit can only resolve rivals at or before its parent. Walk in
        // logical order so hints between actual edits do not move this cutoff.
        if (node === b && !node.projection) {
          fields.unseen |= changed & ~fields.covered;
          continue;
        }
        const settled = previous && rival ? changed & ~(draftChanges(size, previous[id], rival[id])
          & draftChanges(size, before[id], rival[id])) : 0;
        const keep = mask & ~settled & ~(node.projection ? changed : changed & fields.edited & ~fields.unseen);
        if (keep) pending.set(id, keep); else pending.delete(id);
        // Several offline saves can precede the first view of a rival.
        // Older revisions and deliberate resolutions keep their usual cutoff.
        if (!unseen) fields.edited |= changed;
      }
      if (node === a) a = node.parent; else b = node.parent;
    }
    if (a !== b || !pending.size) return;
    const base = await values(a), other = await values(candidate), selected = await values(winner);
    if (!base || !other || !selected) return;
    for (const [id, mask] of pending) {
      const size = slots.get(id)!;
      // A late undo may win the display order. Keep an independent edit to the same slot.
      const edited = draftChanges(size, base[id], other[id]) | (accepted ? draftChanges(size, accepted[id], other[id]) : 0);
      const conflict = mask & draftChanges(size, selected[id], other[id]) & edited;
      if (conflict) choices.push([revisionToken(candidate), id, conflict]);
    }
  }
  for (const [winner, fields] of winners) {
    if (!winner.parent) continue;
    const chosen = await values(winner);
    if (!chosen) continue;
    for (const candidate of heads.keys()) {
      if (!candidate.parent || writer(candidate) === writer(winner)) continue;
      const other = await values(candidate);
      if (!other) continue;
      const pending = new Map<string, number>();
      for (const [id, fieldsHere] of fields) {
        const changed = fieldsHere & draftChanges(slots.get(id)!, chosen[id], other[id]);
        if (changed) pending.set(id, changed);
      }
      if (pending.size) await compare(winner, candidate, pending);
    }
  }
  // Concurrent handoffs can share a parent without sharing a writer. Follow
  // both links, but only validate paths that can lead to a competing draft.
  const selected = draftsOf(lesson, result);
  const paths = new Map<Snapshot, Map<string, number> | undefined>();
  // Both parents were visible. Preserve unresolved cells from the newer view.
  const handoff = (node: Snapshot) => {
    const source = node.parent!, previous = node.previous;
    return previous?.parent && source.parent && previous.order > source.order && writer(previous) !== writer(source)
      ? { source: previous, previous: source } : { source, previous };
  };
  // A later offline edit can still win the display without settling its rivals.
  const delayed = new Map<Snapshot, Snapshot>();
  for (const head of copy.heads.values()) {
    for (let row = head; row.parent && unseenEdit(row) && writer(row.parent) === writer(head); row = row.parent) {
      delayed.set(row.parent, head);
    }
  }
  const disputed = new Set<string>();
  for (const node of copy.revisions.values()) {
    if (!node?.parent) continue;
    const { source, previous } = handoff(node);
    let pending: Map<string, number> | undefined;
    if (previous?.parent && source.parent && previous !== source && writer(previous) !== writer(source)) {
      const base = await values(source), former = await values(previous);
      const late = delayed.get(source);
      const visible = late && await values(late);
      const peer = copy.heads.get(writer(previous));
      const current = peer && peer !== previous && previous === node.parent ? await values(peer) : former;
      if (base && former && current) for (const id of Object.keys(former)) {
        const size = slots.get(id)!;
        const replaced = draftChanges(size, base[id], selected[id]);
        const resolved = visible ? replaced & draftChanges(size, visible[id], selected[id]) : replaced;
        const mask = draftChanges(size, base[id], former[id]) & ~resolved
          & draftChanges(size, former[id], selected[id]) & ~draftChanges(size, former[id], current[id]);
        if (mask) {
          (pending ??= new Map()).set(id, mask);
          disputed.add(id);
        }
      }
    }
    if (pending || paths.has(source) || previous && paths.has(previous)) paths.set(node, pending);
  }
  // Traverse in reverse logical order. A later change on either path closes
  // that cell, even when it was subsequently changed back to the same value.
  const touched = new Map<Snapshot, Map<string, number>>();
  for (const head of heads.keys()) if (paths.has(head)) touched.set(head, new Map());
  function inherit(node: Snapshot, fields: Map<string, number>) {
    const known = touched.get(node);
    if (!known) touched.set(node, fields);
    else for (const [id, mask] of fields) known.set(id, (known.get(id) ?? 0) | mask);
  }
  for (const [node, pending] of [...paths].reverse()) {
    const fields = touched.get(node);
    if (!fields) continue;
    touched.delete(node);
    const { source, previous } = handoff(node);
    const answers = await values(node), base = await values(source);
    if (!answers || !base) continue;
    for (const id of disputed) {
      if (node.projection || answers[id] === base[id]) continue;
      const size = slots.get(id)!;
      const changed = draftChanges(size, base[id], answers[id]);
      if (changed) fields.set(id, (fields.get(id) ?? 0) | changed);
    }
    if (pending && previous) {
      for (const [id, mask] of pending) {
        const keep = mask & ~(fields.get(id) ?? 0);
        if (keep) pending.set(id, keep); else pending.delete(id);
      }
      if (pending.size) await compare(source, previous, pending);
    }
    if (previous && previous !== source && paths.has(previous)) inherit(previous, new Map(fields));
    if (paths.has(source)) inherit(source, fields);
  }
}

// Compare each sealed edit with its own starting revision. Resolve answers
// and skips independently in logical-clock order, stopping at a shared base.
type MergePlan = {
  record?: string[]; replay?: string; wholeAnswers?: boolean; choices?: DraftChoice[]; winners?: Contributors; heads?: Map<Snapshot, Progress>;
};

async function reconcileSealed(lesson: Lesson, copy: Copies, incoming: Progress, plan: MergePlan = {}) {
  const latest = copy.progress;
  if (!latest || copy.heads.size < 2 || incoming.status !== 'active' || incoming.attempts.length) return incoming;
  // A long chain of cached comparisons can outlive Dexie's async context.
  // Keep the transaction alive for the entire in-memory merge.
  return Dexie.waitFor(Dexie.ignoreTransaction(() => mergeBranches(lesson, copy, latest, incoming, plan)));
}

async function mergeBranches(lesson: Lesson, copy: Copies, latest: Snapshot, incoming: Progress, plan: MergePlan) {
  const branches = new Map([[latest, incoming]]);
  const drafts = new Set<string>(), skips = new Set<string>();
  const pending = new Map<string, number>();
  const skipped = new Set(incoming.workspace?.skipped);
  const items = questions(lesson);
  async function active(snapshot: Snapshot) {
    if (snapshot.contentHash !== latest.contentHash) return;
    const state = priorProgress(lesson, snapshot, incoming, 'active');
    if (state && !state.attempts.length && await sha256Hex(snapshot.text) === snapshot.digest) return state;
  }
  for (const peer of copy.heads.values()) {
    if (peer === latest) continue;
    const other = await active(peer);
    if (!other) continue;
    mergeSupport(lesson, incoming, other);
    branches.set(peer, other);
    changedFields(lesson, incoming, other, drafts, skips, pending);
  }
  for (const id of drafts) {
    if (plan.wholeAnswers) pending.set(id, 1);
    else if (!pending.get(id)) drafts.delete(id);
  }
  const slots = new Map(items.map(({ question }) => [question.id, plan.wholeAnswers ? 1 : questionSlots(question)]));
  if (!drafts.size && !skips.size) {
    if (plan.winners && plan.choices) await competingEdits(lesson, copy, incoming, branches, plan.winners, slots, active, plan.choices);
    return incoming;
  }
  const heads = plan.choices && (plan.heads ?? new Map<Snapshot, Progress>());
  if (heads) for (const [head, state] of branches) heads.set(head, state);
  const result = structuredClone(incoming);
  const workspace = result.workspace ??= { drafts: {}, assistance: {} };
  const current = items[result.position].question.id;
  let edited = false;
  function takeEdits(head: Snapshot, state: Progress, parent?: Snapshot, base?: Progress) {
    const prior = base && draftsOf(lesson, base), next = draftsOf(lesson, state);
    const old = new Set(base?.workspace?.skipped), omit = new Set(state.workspace?.skipped);
    let contributed = false;
    for (const id of drafts) {
      const size = slots.get(id)!, needed = pending.get(id)!;
      const fields = prior ? needed & draftChanges(size, prior[id], next[id]) : needed;
      if (!fields) continue;
      if (plan.winners) {
        const edits = plan.winners.get(head) ?? new Map();
        edits.set(id, fields);
        plan.winners.set(head, edits);
      }
      const value = replaceDraftSlots(size, fields, workspace.drafts[id] ?? (id === current ? result.draft : undefined), next[id]);
      if (needed === fields) drafts.delete(id);
      else pending.set(id, needed & ~fields);
      if (id === current) delete result.draft;
      if (value !== undefined) workspace.drafts[id] = value;
      else delete workspace.drafts[id];
      contributed = true;
    }
    for (const id of skips) {
      if (base && old.has(id) === omit.has(id)) continue;
      skips.delete(id);
      if (omit.has(id)) skipped.add(id); else skipped.delete(id);
      contributed = true;
    }
    if (!contributed) return;
    plan.record?.push(revisionToken(head) + (parent ? revisionToken(parent) : ''));
    if (!edited) {
      if (state.draftSavedAt) result.draftSavedAt = state.draftSavedAt; else delete result.draftSavedAt;
      edited = true;
    }
  }
  // A later page may supply a missing parent. Rebuild an edited view using
  // the exact comparisons the device made before those fragments arrived.
  if (plan.replay) {
    for (const pair of plan.replay.split(',')) {
      const head = copy.revisions.get(pair.slice(0, 32));
      const parent = pair.length > 32 ? copy.revisions.get(pair.slice(32)) ?? undefined : undefined;
      if (!head || pair.length > 32 && !parent) return incoming;
      const state = branches.get(head) ?? await active(head);
      const base = parent && (branches.get(parent) ?? await active(parent));
      if (!state || parent && !base) return incoming;
      takeEdits(head, state, parent, base);
    }
  } else {
    while (branches.size > 1 && (drafts.size || skips.size)) {
      const candidates = [...branches.keys()];
      let head = candidates.reduce((a, b) => a.order > b.order ? a : b);
      let prior: Progress | undefined;
      // A missing parent can hide inherited answers. Apply verified edits
      // before comparing the remaining drafts with their inferred bases.
      if (head.missingParent) {
        for (const peer of candidates.sort((a, b) => b.order - a.order)) {
          if (!peer.parent) continue;
          prior = branches.get(peer.parent) ?? await active(peer.parent);
          if (prior) { head = peer; break; }
        }
      }
      const parent = head.parent ?? await legacyParent(lesson, copy, branches, head);
      prior ??= parent && (branches.get(parent) ?? await active(parent));
      if (!parent || !prior) {
        takeEdits(head, branches.get(head)!);
        break;
      }
      if (!head.projection) takeEdits(head, branches.get(head)!, parent, prior);
      branches.delete(head);
      branches.set(parent, prior);
      // Following another device's revision must not orphan the writer's
      // earlier edits, especially after a synthesized base.
      if (head.previous && !branches.has(head.previous) && (drafts.size || skips.size)) {
        const previous = await active(head.previous);
        if (previous) branches.set(head.previous, previous);
      }
    }
  }
  if (heads && plan.winners && plan.choices) await competingEdits(lesson, copy, result, heads, plan.winners, slots, active, plan.choices);
  if (skipped.size) workspace.skipped = [...skipped]; else delete workspace.skipped;
  return result;
}

// Save only references to verified contributors locally, never a second
// copy of the user's answers. Rebuild a view only if it was edited offline.
function sourceIds(copy: Copies, written: PracticeEvent[] = []) {
  const last = written.at(-1), ids: string[] = [];
  for (const [writer, head] of copy.heads) if (writer !== last?.deviceId) ids.push(revisionToken(head));
  if (last) ids.push(revisionToken(last.payload));
  return copy.history.length + written.length + ':' + ids.sort().join(':');
}

function observedDigest(copy: Copies, digest: string, record: string[]) {
  const replay = digest !== copy.progress?.digest && record.length ? '|' + record.join(',') : '';
  return digest + ':' + sourceIds(copy) + replay;
}

// Only the local index changes. Keep the base string portable across clients and ZIPs.
const choiceVersion = 4;
const indexedBase = (key: string, value: string, deferred?: DeferredFork) => ({ key, value, choiceVersion, ...(deferred && { deferred }) });

function deferredFork(row?: { value: string }) {
  if (row && 'deferred' in row) return deferredSchema.safeParse(row.deferred).data;
}

function readBase(value?: string) {
  const [stamp, replay] = value ? value.split('|') : [];
  const [base, ...sources] = stamp?.split(':') ?? [];
  return { base, sources, replay };
}

function observedHeads(copy: Copies, sources: string[]) {
  const heads = new Map<string, Snapshot>();
  let progress: Snapshot | undefined;
  for (const token of sources.slice(1)) {
    const prior = copy.revisions.get(token);
    if (!prior || prior.contentHash !== copy.progress?.contentHash) return;
    heads.set(token, prior);
    if (!progress || prior.order > progress.order) progress = prior;
  }
  if (progress) return { heads, progress };
}

async function observedView(lesson: Lesson, copy: Copies, current: Progress, digest: string, sources: string[], replay?: string) {
  const seen = observedHeads(copy, sources);
  if (!seen) return;
  const { heads, progress } = seen;
  if (await hash(progress.text) !== progress.digest) return;
  const incoming = priorProgress(lesson, progress, current, 'active');
  if (!incoming || incoming.attempts.length) return;
  if (progress.digest === digest) return incoming;
  const view = await reconcileSealed(lesson, { ...copy, heads, progress }, incoming, { replay });
  if (await hash(canonicalJson(view)) === digest) return view;
  // An older client may have combined whole questions. Only trust the exact saved view.
  if (questions(lesson).some(item => questionSlots(item.question) > 1)) {
    const prior = await reconcileSealed(lesson, { ...copy, heads, progress }, incoming, { replay, wholeAnswers: true });
    if (await hash(canonicalJson(prior)) === digest) return prior;
  }
}

// Enqueueing a revision advances the local base before all its parts are acknowledged.
async function pendingRevisions(profileId: string, deviceId: string, copy: Copies, sent: Set<string>) {
  const parts = copy.history.filter(event => event.deviceId === deviceId);
  const rows = await syncEvents.bulkGet(parts.map(event => [profileId, event.id]));
  const pending = parts.filter((_, i) => !sent.has(rows[i]?.batchId ?? ''));
  const shared = await settings.bulkGet(pending.map(event => resealedPartKey(profileId, event.id)));
  return new Set(pending.filter((_, i) => !shared[i]).map(event => event.payload.revision));
}

// A retry may acknowledge edits between the first fragment and a complete submission.
// Bind pending revision IDs to each partial snapshot until its status is known.
async function protectEdits(profile: string, id: string, signals: Set<string>, pending: Set<string>, submission?: string) {
  const key = practiceGuardKey(profile, id);
  const saved = (await settings.get(key))?.value;
  const groups = new Map<string, Set<string>>();
  for (const group of saved?.split('|') ?? []) {
    const [signal, ...ids] = group.split(',');
    if (signals.has(signal)) groups.set(signal, new Set(ids));
  }
  if (pending.size) for (const signal of signals) {
    const ids = groups.get(signal) ?? new Set<string>();
    for (const revision of pending) ids.add(revision);
    groups.set(signal, ids);
  }
  const value = [...groups].map(([signal, ids]) => [signal, ...ids].join(',')).join('|');
  if (value && value !== saved) await settings.put({ key, value });
  else if (!value && saved) await settings.delete(key);
  return new Set([...(groups.get('records') ?? []), ...(groups.get(submission ?? '') ?? [])]);
}

function submissionConflict(lesson: Lesson, prior: Progress, local: Progress, submitted: Progress, head?: Snapshot, pending?: Set<string>) {
  const differences = new Map<string, number>(), skips = new Set<string>();
  if (!changedFields(lesson, local, submitted, undefined, skips, differences)) return false;
  const { byId } = indexedQuestions(lesson);
  const mine = draftsOf(lesson, local), omitted = new Set(local.workspace?.skipped);
  function changedHere(state: Progress, base?: Progress) {
    const before = base ? draftsOf(lesson, base) : {}, after = draftsOf(lesson, state);
    for (const [id, mask] of differences) {
      const size = questionSlots(byId.get(id)!.question);
      if (mask & draftChanges(size, before[id], after[id]) & ~draftChanges(size, mine[id], after[id])) return true;
    }
    const wasSkipped = new Set(base?.workspace?.skipped), next = new Set(state.workspace?.skipped);
    for (const id of skips) if (next.has(id) === omitted.has(id) && next.has(id) !== wasSkipped.has(id)) return true;
    return false;
  }
  if (changedHere(local, prior)) return true;
  for (let edit = head; edit && pending?.size; edit = edit.previous) {
    if (!pending.has(edit.revision) || edit.projection) continue;
    const state = priorProgress(lesson, edit, local, 'active');
    const base = edit.parent && priorProgress(lesson, edit.parent, local, 'active');
    if (state && changedHere(state, base)) return true;
  }
  return false;
}

// Sealed choices survive in unchanged cells. A deferred local fork covers
// only changed cells whose choices the user has not explicitly resolved.
function filterChoices(lesson: Lesson, prior: Progress, local: Session | Progress, choices: DraftChoice[], keep: 'changed' | 'unchanged') {
  if (!choices.length) return choices;
  const before = draftsOf(lesson, prior), mine = draftsOf(lesson, local);
  const { byId } = indexedQuestions(lesson);
  return choices.filter(choice => {
    const id = choice[1];
    const item = byId.get(id);
    if (!item) return false;
    const changed = draftChanges(questionSlots(item.question), before[id], mine[id]);
    choice[2] &= keep === 'changed' ? changed : ~changed;
    return choice[2];
  });
}

// A newly downloaded choice can be the writer's superseded draft or a
// different author's unseen answer. Compare the actual cells: the other
// author's newest revision can also include an unrelated, later change.
function siblingRewrite(lesson: Lesson, copy: Copies, own: Snapshot, prior: Progress, local: Session, choices: DraftChoice[]) {
  const before = draftsOf(lesson, prior), mine = draftsOf(lesson, local);
  const { byId } = indexedQuestions(lesson);
  const checked = new Map<Snapshot, Drafts>();
  let revised = false;
  for (const [token, id, mask] of choices) {
    const slots = questionSlots(byId.get(id)!.question);
    const changed = mask & draftChanges(slots, before[id], mine[id]);
    if (!changed) continue;
    const rival = copy.revisions.get(token);
    if (!rival) continue;
    revised = true;
    if (rival === own) continue;
    // competingEdits has already verified the referenced snapshot.
    const other = checked.get(rival) ?? draftsOf(lesson, JSON.parse(rival.text));
    checked.set(rival, other);
    if (changed & draftChanges(slots, mine[id], other[id])) return 'unseen';
  }
  if (revised) return 'revised';
}

// The writer's previous revision records one side of a resolved conflict.
// Link the other as parent so a delayed edit to it remains a separate branch.
async function resolvedUploadParent(session: Session, copy: Copies, own: Snapshot, incoming: Progress, base: string) {
  if (!own.parent || own.projection || copy.partial || !copy.progress) return;
  let peer: Snapshot | undefined;
  for (const row of copy.heads.values()) if (row !== own && (!peer || row.order > peer.order)) peer = row;
  if (!peer || peer.contentHash !== session.contentHash || own.contentHash !== session.contentHash) return;
  const common = forkBase(own, peer);
  if (!common) return;
  // Devices that stopped at the common base have no separate edits.
  if (copy.heads.size > 2) {
    const remaining = new Set(copy.heads.values());
    for (let row: Snapshot | undefined = common; row && remaining.size > 2; row = row.parent) remaining.delete(row);
    if (remaining.size > 2) return;
  }
  const verified = await verifiedDraft(session, copy, revisionToken(copy.progress), incoming);
  if (!verified) return;
  const choices: DraftChoice[] = [];
  const prior = await reconcileSealed(session.lesson, copy, verified.state, { choices, winners: new Map() });
  if (!choices.length || await hash(canonicalJson(prior)) !== base) return;
  const pair = new Set([revisionToken(own), revisionToken(peer)]);
  const changed = filterChoices(session.lesson, prior, session, choices, 'changed');
  if (!changed.some(([token]) => pair.has(token))) return;
  const other = await verifiedDraft(session, copy, revisionToken(peer), incoming);
  if (!other) return;
  // Existing readers compare with one parent. Keep the displayed view when
  // choosing that parent's answer would otherwise look like an unchanged cell.
  const selected = filterChoices(session.lesson, other.state, session, changed, 'unchanged');
  return { revision: peer.revision, projection: selected.length ? prior : undefined };
}

function resolvedPair(lesson: Lesson, copy: Copies, own: Snapshot, sources: string[], base: string | undefined,
  local: Session, heads: Map<Snapshot, Progress>) {
  if (copy.partial || !own.parent || own.projection || own.contentHash !== copy.progress?.contentHash) return;
  const known = new Set(sources.slice(1));
  if (!known.delete(revisionToken(own))) return;
  for (let row: Snapshot | undefined = own.parent; row; row = row.parent) known.delete(revisionToken(row));
  if (known.size !== 1) return;
  const peer = copy.revisions.get([...known][0]);
  if (!peer || peer.parent !== own.parent || peer.projection || ![...heads.keys()].some(row =>
    row !== peer && row !== own && row.parent === own.parent && !row.projection)) return;
  const prior = own.order > peer.order ? own : peer;
  const mine = heads.get(own), theirs = heads.get(peer);
  if (prior.digest !== base || !mine || !theirs) return;
  const skips = new Set<string>(), disputed = new Map<string, number>();
  changedFields(lesson, mine, theirs, undefined, skips, disputed);
  if (skips.size || !disputed.size) return;
  const a = draftsOf(lesson, mine), b = draftsOf(lesson, theirs), selected = draftsOf(lesson, local);
  const { byId } = indexedQuestions(lesson);
  for (const [id, mask] of disputed) {
    const size = questionSlots(byId.get(id)!.question);
    if (mask & ~(draftChanges(size, a[id], selected[id]) & draftChanges(size, b[id], selected[id]))) return;
  }
  return { parent: peer, prior: prior === own ? mine : theirs };
}

function mergeDraft(lesson: Lesson, prior: Progress, local: Progress, incoming: Progress, edits: RestoredEdits | undefined,
  choices: DraftChoice[], winners: Contributors, latest: Snapshot) {
  if (incoming.status === 'completed' || incoming.attempts.length !== local.attempts.length) return incoming;
  const base = answerState(lesson, prior);
  if (!edits?.drafts.length && !edits?.skipped.length && answerState(lesson, local) === base) {
    // Prefer the writer's position. Help alone still outranks a question jump.
    if (!mergeSupport(lesson, incoming, local) || answerState(lesson, incoming) !== base) return incoming;
  } else if (answerState(lesson, incoming) !== base) {
    // Skipping a question does not erase its draft. Merge the two fields
    // independently and keep a real local edit on a same-field conflict.
    const answers = new Set(edits?.drafts), omissions = new Set(edits?.skipped);
    const before = draftsOf(lesson, prior), mine = draftsOf(lesson, local), theirs = draftsOf(lesson, incoming);
    local.workspace ??= { drafts: {}, assistance: {} };
    const skipped = new Set(local.workspace.skipped), old = new Set(prior.workspace?.skipped), next = new Set(incoming.workspace?.skipped);
    const all = questions(lesson);
    for (const { question } of all) {
      const { id } = question, slots = questionSlots(question);
      const marked = answers.has(id) ? edits?.slots?.[id] ?? (1 << slots) - 1 : 0;
      const changed = marked | draftChanges(slots, before[id], mine[id]);
      const remote = draftChanges(slots, before[id], theirs[id]);
      const incomingFields = remote & ~changed;
      let conflict = changed & remote & draftChanges(slots, mine[id], theirs[id]);
      if (conflict && !local.attempts.length) {
        for (const [head, changes] of winners) {
          const overlap = conflict & (changes.get(id) ?? 0);
          if (overlap) choices.push([revisionToken(head), id, overlap]);
          conflict &= ~overlap;
        }
        if (conflict) choices.push([revisionToken(latest), id, conflict]);
      }
      if (incomingFields) {
        const value = replaceDraftSlots(slots, incomingFields, mine[id], theirs[id]);
        if (id === all[local.position].question.id) delete local.draft;
        if (value !== undefined) local.workspace.drafts[id] = value;
        else delete local.workspace.drafts[id];
      }
      if (omissions.has(id) || skipped.has(id) !== old.has(id)) continue;
      if (next.has(id)) skipped.add(id); else skipped.delete(id);
    }
    if (skipped.size) local.workspace.skipped = [...skipped]; else delete local.workspace.skipped;
  }
  mergeSupport(lesson, local, incoming);
  return local;
}

async function verifiedDraft(session: Session, copy: Copies, token: string, current: Progress) {
  const snapshot = copy.revisions.get(token);
  if (!snapshot || snapshot.contentHash !== session.contentHash || await hash(snapshot.text) !== snapshot.digest) return;
  const state = priorProgress(session.lesson, snapshot, current, 'active');
  if (state && !state.attempts.length && !current.attempts.length) return { snapshot, state };
}

// Rebuild only still-disputed cells. Peer values copied during the pause
// and later manual resolutions must not appear as concurrent edits.
async function resumeFork(session: Session, copy: Copies, deferred: DeferredFork, pending: DraftChoice[], current: Progress) {
  const source = await verifiedDraft(session, copy, deferred.parent, current);
  if (!source) return;
  const { snapshot: parent, state: branch } = source, { lesson } = session;
  const mine = draftsOf(lesson, current), before = draftsOf(lesson, branch);
  const fields = new Map<string, number>();
  const checked = new Map<string, boolean>();
  for (const [token, id, mask] of pending) {
    if (!checked.has(token)) checked.set(token, !!await verifiedDraft(session, copy, token, current));
    if (checked.get(token)) fields.set(id, (fields.get(id) ?? 0) | mask);
  }
  if (!fields.size) return;
  const items = questions(lesson);
  const workspace = branch.workspace ??= { drafts: {}, assistance: {} };
  for (const { question } of items) {
    const mask = fields.get(question.id);
    if (!mask) continue;
    const value = replaceDraftSlots(questionSlots(question), mask, before[question.id], mine[question.id]);
    if (items[branch.position].question.id === question.id) delete branch.draft;
    if (value === undefined) delete workspace.drafts[question.id];
    else workspace.drafts[question.id] = value;
  }
  if (current.draftSavedAt) branch.draftSavedAt = current.draftSavedAt;
  mergeSupport(lesson, branch, current);
  validateProgress(lesson, branch);
  const text = canonicalJson(branch);
  if (text.length <= practicePartSize * practicePartLimit) {
    const fork: Fork = { history: copy.history, parent, text, digest: await hash(text), unseen: deferred.unseen };
    if (deferred.unseen && parent.parent) {
      // ZIP imports have a new device ID. Restore the other known sibling
      // as a projection so the resolution still excludes the unseen third.
      const original = await restoredEdits(session.profileId, logicalId(session));
      const sibling = original?.deviceId && copy.heads.get(original.deviceId);
      if (sibling && sibling !== parent && sibling.parent === parent.parent && !sibling.projection
        && await verifiedDraft(session, copy, revisionToken(sibling), current)) fork.previous = sibling;
    }
    return fork;
  }
}

// Seal the actual offline edit against the revision it was made on. Using
// the just-downloaded answer as its parent would turn a fork into a rewrite.
async function sealFork(session: Session, fork: Fork) {
  const written: PracticeEvent[] = [];
  if (fork.previous?.parent) await queue(session, 'progress', fork.previous.text, fork.previous.digest,
    { parent: fork.previous.parent.revision, projection: true, written });
  await queue(session, 'progress', fork.text, fork.digest, { parent: fork.parent.revision, written, unseen: fork.unseen });
  return forkView(session, fork, written);
}

async function forkView(session: Session, fork: Fork, written: PracticeEvent[]) {
  const copy = snapshots([...fork.history, ...written]).get(logicalId(session))!;
  const record: string[] = [];
  const choices: DraftChoice[] = [];
  const view = await reconcileSealed(session.lesson, copy, JSON.parse(fork.text), { record, choices, winners: new Map() });
  const text = canonicalJson(view);
  return { copy, view, text, choices, digest: observedDigest(copy, await hash(text), record) };
}

// Resolve known siblings in memory even when no upload is allowed.
// Only links to real downloaded revisions may enter the local choice index.
async function previewFork(session: Session, fork: Fork) {
  const parent = fork.history[fork.parent.order - 1], revision = progressRevision(fork.unseen);
  const deviceId = (await syncClocks.get(session.profileId))?.deviceId ?? '';
  const payload = { ...parent.payload, revision, index: 0, count: 1, digest: fork.digest, text: fork.text };
  const row = { ...parent, deviceId, id: progressId(fork.parent.revision, revision), payload };
  const view = await forkView(session, fork, [row]);
  return view.choices.filter(([token]) => token !== revisionToken(payload));
}

async function restore(profileId: string, entry: Incoming, local?: Session) {
  const { id: syncSessionId, state, lesson, contentHash } = entry;
  const { attempts: rows, ...fields } = state;
  const id = local?.id ?? crypto.randomUUID();
  const { byId: items } = indexedQuestions(lesson);
  const restored: Attempt[] = rows.map(row => ({
    ...row, id: id + ':' + row.questionId, sessionId: id, profileId, rootId: items.get(row.questionId)!.material.rootId,
    syncRecordId: entry.reference(row.questionId),
  }));
  // A previously submitted question is immutable. Keep its local feedback.
  const saved = local ? await attempts.where('sessionId').equals(id).toArray() : [];
  const byId = new Map(restored.map(row => [row.id, row]));
  for (const row of saved) {
    const next = byId.get(row.id);
    if (!next || next.submittedAt !== row.submittedAt || canonicalJson(next.answer) !== canonicalJson(row.answer)) return;
    byId.delete(row.id);
  }
  if (local && entry.fork && !entry.deferred) {
    if ((await settings.get('activeProfile'))?.value === profileId && await localSyncConsent(profileId)) {
      const sealed = await sealFork(local, entry.fork);
      entry.choices = sealed.choices;
      entry.digest = sealed.digest;
      entry.merged = sealed.text !== canonicalJson(state);
    } else {
      entry.choices = await previewFork(local, entry.fork);
      entry.deferred = { parent: revisionToken(entry.fork.parent), unseen: entry.fork.unseen };
    }
  }
  const localHints = state.status === 'active' ? local?.localHints : undefined;
  reconcileHintLevels(localHints, lesson, state);
  await sessions.put({ ...fields, id, syncSessionId, profileId, contentHash, lesson, leaseUntil: 0,
    ...(localHints && { localHints }),
    ...(local?.readingAnnotations && { readingAnnotations: local.readingAnnotations }),
    ...(local?.itemHashes && { itemHashes: local.itemHashes }) });
  if (byId.size) await attempts.bulkAdd([...byId.values()]);
  await settings.put(indexedBase(baseKey(profileId, syncSessionId), entry.digest, entry.deferred));
  const choiceKey = draftChoiceKey(profileId, syncSessionId);
  if (entry.choices) await settings.put({ key: choiceKey, value: JSON.stringify(entry.choices) });
  if (state.status === 'completed') await settings.bulkDelete([practiceGuardKey(profileId, syncSessionId), choiceKey]);
  if (!entry.merged && local?.syncSessionId) await settings.delete(restoredEditKey(profileId, syncSessionId));
  // An upload scan may have run while this editor held its lease.
  if (entry.merged) await settings.delete(revisionKey(profileId));
}

// Only verified terminal revisions can contradict an open-answer summary.
// Reuse the assembled snapshots during startup, and keep just record IDs.
async function submittedSkips(head: Snapshot, lesson?: Lesson) {
  if (!head.text.includes('"skipped"') || await hash(head.text) !== head.digest) return;
  try {
    const state = progressSchema.parse(JSON.parse(head.text));
    const skipped = state.workspace?.skipped;
    if (state.status !== 'completed' || !skipped?.length) return;
    if (lesson) validateProgress(lesson, state);
    const layout: [string, boolean][] = state.attempts.map(row => [row.questionId, row.correct === null]);
    for (const id of skipped) layout.push([id, true]);
    if (state.position >= layout.length || layout.length > workspaceQuestionLimit
      || new Set(layout.map(([id]) => id)).size !== layout.length) return;
    return { layout, skipped };
  } catch { /* Ignore malformed submissions. */ }
}

// A deleted exercise can span several download pages. Match both the
// lesson digest and the full set of questions before accepting a skip.
export async function collectSkipEvidence(parts: SyncEvent[], local: Session[],
  remember: (id: string, contentHash: string, layout: [string, boolean][], skipped?: string[]) => Promise<void>) {
  const copies = snapshots(parts);
  const sessions = new Map(local.map(session => [logicalId(session), session]));
  for (const id of new Set([...copies.keys(), ...sessions.keys()])) {
    const copy = copies.get(id), session = sessions.get(id);
    const material = copy?.lesson;
    const lesson = material ? await verifiedLesson(material) : session?.lesson;
    const contentHash = material?.contentHash ?? session?.contentHash;
    if (material && !lesson || lesson?.mode === 'check') continue;
    if (lesson && contentHash) {
      const layout: [string, boolean][] = questions(lesson).map(({ question }) => [question.id, 'criteria' in question]);
      await remember(id, contentHash, layout);
      if (session?.contentHash === contentHash && session.status === 'completed' && !session.recordsDeleted
        && session.workspace?.skipped?.length) await remember(id, contentHash, layout, session.workspace.skipped);
    }
    for (const head of copy?.heads.values() ?? []) {
      if (contentHash && head.contentHash !== contentHash) continue;
      const state = await submittedSkips(head, lesson);
      if (state) await remember(id, head.contentHash, state.layout, state.skipped);
    }
  }
}

export async function skippedCompletions(input: SyncEvent[] | ReadonlyMap<string, Copies>, records: ReadonlyMap<string, CompletionSummary>) {
  const copies = Array.isArray(input) ? snapshots(input) : input;
  const disputed = new Set<string>(), candidates = new Set<string>();
  for (const { payload } of records.values()) if (payload.correct === null) candidates.add(payload.sessionId);
  for (const id of candidates) {
    const copy = copies.get(id), material = copy?.lesson;
    if (!copy || !material || ![...copy.heads.values()].some(head => head.text.includes('"skipped"'))) continue;
    const lesson = await verifiedLesson(material);
    if (!lesson) continue;
    for (const head of copy.heads.values()) {
      if (head.contentHash !== material.contentHash) continue;
      const state = await submittedSkips(head, lesson);
      if (!state) continue;
      const reference = await practiceRecordIds(id, state.skipped);
      for (const question of state.skipped) {
        const key = reference(question);
        if (hasOpenCompletion(records, id, head.contentHash, question, key)) disputed.add(key);
      }
    }
  }
  return disputed;
}

export type DraftAlternative = { slot: number; answer: Answer };

// A backup can read several exercises in one transaction. Index their history once.
async function choiceHistory(profileId: string) {
  const events = await readSyncEvents(profileId, db, ['deletion', 'completion', 'practice_part']);
  const { deletedRecords, completions } = projectSyncEvents(events);
  const parts = new Map<string, PracticeEvent[]>();
  for (const event of events) if (event.type === 'practice_part') {
    const { sessionId } = event.payload;
    const group = parts.get(sessionId) ?? [];
    group.push(event);
    parts.set(sessionId, group);
  }
  return { deletedRecords, completed: new Set(completions.map(row => row.payload.sessionId)), parts };
}

export function draftChoiceReader(profileId: string) {
  let history: ReturnType<typeof choiceHistory> | undefined;
  return async (session?: Session, marker?: { value: string; archived?: ChoiceArchive }) => {
    const result = new Map<string, DraftAlternative[]>();
    if (!session || session.profileId !== profileId || session.status !== 'active' || session.recordsDeleted
      || session.lesson.mode === 'check' || session.checkDeviceId || !marker) return result;
    const id = logicalId(session), { lesson } = session;
    const { archived } = marker;
    const refs = parseDraftChoices(marker.value);
    if (!refs.length && !archived || (await settings.get('activeProfile'))?.value !== profileId
      || (await syncClocks.get(profileId))?.deleted || await attempts.where('sessionId').equals(session.id).count()) return result;
    const { byId } = indexedQuestions(lesson);
    const { deletedRecords, completed, parts } = await (history ??= choiceHistory(profileId));
    if (completed.has(id)) return result;
    if (deletedRecords.size) {
      const reference = await practiceRecordIds(id, [...byId.keys()]);
      for (const key of byId.keys()) if (deletedRecords.has(reference(key))) return result;
    }
    const copy = snapshots(parts.get(id) ?? []).get(id);
    if (copy?.lesson && (copy.lesson.contentHash !== session.contentHash || copy.lesson.digest !== session.contentHash
      || copy.lesson.text !== JSON.stringify(lesson) || await hash(copy.lesson.text) !== session.contentHash)) return result;
    const current: Progress = { ...session, status: 'active', attempts: [] };
    for (const head of copy?.heads.values() ?? []) {
      if (head.contentHash === session.contentHash && priorProgress(lesson, head, current, 'completed') && await hash(head.text) === head.digest) return result;
    }
    const mine = draftsOf(lesson, current);
    const seen = new Map<string, Set<string>>();
    function add(key: string, slots: number, mask: number, answer: Answer) {
      const changed = mask & draftChanges(slots, mine[key], answer);
      for (let slot = 0; slot < slots; slot++) {
        if (!(changed & (1 << slot))) continue;
        const selected = replaceDraftSlots(slots, 1 << slot, undefined, answer)!;
        const token = JSON.stringify([slot, selected]);
        const known = seen.get(key) ?? new Set<string>();
        if (known.has(token)) continue;
        known.add(token);
        seen.set(key, known);
        const values = result.get(key) ?? [];
        values.push({ slot, answer: selected });
        result.set(key, values);
      }
    }
    // An archived answer is a local choice, never a sync revision or a merge base.
    if (archived?.session === session.id && archived.contentHash === session.contentHash) {
      for (const [key, slot, answer] of archived.choices) {
        const item = byId.get(key);
        if (item) add(key, questionSlots(item.question), 1 << slot, answer);
      }
    }
    if (!copy?.lesson) return result;
    const cache = new Map<string, ReturnType<typeof draftsOf>>();
    for (const [token, key, mask] of refs) {
      const item = byId.get(key);
      const snapshot = copy.revisions.get(token);
      if (!item || !snapshot || snapshot.contentHash !== session.contentHash) continue;
      let drafts = cache.get(token);
      if (!drafts) {
        const state = priorProgress(lesson, snapshot, current, 'active');
        if (!state || state.attempts.length || await hash(snapshot.text) !== snapshot.digest) continue;
        drafts = draftsOf(lesson, state);
        cache.set(token, drafts);
      }
      const answer = drafts[key];
      if (answer === undefined) continue;
      add(key, questionSlots(item.question), mask, answer);
    }
    return result;
  };
}

export function draftAlternatives(profileId: string, sessionId: string) {
  return db.transaction('r', tables, async () => {
    const session = await sessions.get(sessionId);
    const marker = session && await settings.get(draftChoiceKey(profileId, logicalId(session)));
    return draftChoiceReader(profileId)(session, marker);
  });
}

export function applyPracticeUpdates(profileId: string) {
  return projectPractice(profileId, false);
}

async function projectPractice(profileId: string, preparing: boolean) {
  return db.transaction('rw', tables, async () => {
    const clock = await syncClocks.get(profileId);
    if (clock?.deleted) return;
    const copies = snapshots(await readSyncEvents(profileId, db, ['practice_part']));
    if (!copies.size) return;
    const shared = sharedDraft(profileId, preparing);
    const events = await readSyncEvents(profileId, db, ['completion', 'deletion', 'practice_skip']);
    const { deletedRecords, completions } = projectSyncEvents(events);
    const completed = new Set(completions.map(row => row.payload.sessionId));
    const index = indexCompletions(completions);
    const { byRecord: records, conflicting } = index;
    const disputed = await skippedCompletions(copies, records);
    if ([...index.writers.keys()].some(id => copies.has(records.get(id)!.payload.sessionId))) {
      const answers = await readSyncEvents(profileId, db, ['submitted_answer']);
      for (const id of disputedAnswers(index, answers)) disputed.add(id);
    }
    for (const id of await Dexie.waitFor(retainedSkips(events, completions))) disputed.add(id);
    for (const id of disputed) records.delete(id);
    const local = new Map((await sessions.where('profileId').equals(profileId).toArray()).map(s => [logicalId(s), s]));
    const inUse = await Dexie.waitFor(sessionInUse());
    let sent: Promise<Set<string>> | undefined;
    const confirmed = () => sent ??= batches.where('[profileId+state]').equals([profileId, 'confirmed']).primaryKeys()
      .then(keys => new Set(keys.filter(([, device]) => device === clock?.deviceId).map(([, , id]) => id)));
    async function guard(id: string, copy: Copies, submission?: string) {
      if (!clock || !copy.heads.has(clock.deviceId)) return;
      const signals = new Set(copy.partial);
      if (completed.has(id)) signals.add('records');
      if (submission) signals.add(submission);
      const pending = await pendingRevisions(profileId, clock.deviceId, copy, await confirmed());
      return protectEdits(profileId, id, signals, pending, submission);
    }
    const incoming: Incoming[] = [];
    for (const [id, copy] of copies) {
      const { lesson: material, progress } = copy;
      if (!material || !progress) continue;
      const existing = local.get(id);
      if (existing && (existing.status !== 'active' || existing.recordsDeleted || existing.lesson.mode === 'check' || existing.checkDeviceId
        || existing.contentHash !== material.contentHash)) continue;
      const locked = existing && inUse(existing);
      const hasRecords = completed.has(id);
      if (locked && !hasRecords && !copy.partial && copy.heads.size < 2) continue;
      const key = baseKey(profileId, id), cached = await settings.get(key), saved = cached?.value;
      const { base, sources, replay } = readBase(saved);
      const choiceKey = draftChoiceKey(profileId, id);
      const indexed = cached && 'choiceVersion' in cached && cached.choiceVersion === choiceVersion;
      // Refresh an older index once, but never restore a choice the local writer
      // may have resolved since the last download.
      if (existing && !hasRecords && (sources.length ? sources.join(':') === sourceIds(copy) && await settings.get(choiceKey)
        : base === progress.digest && copy.heads.size === 1)) {
        if (!sources.length || indexed || locked || await hash(await serialize(existing)) !== base) {
          if (copy.partial) await guard(id, copy);
          continue;
        }
      }
      if (material.contentHash !== progress.contentHash || material.digest !== material.contentHash
        || await hash(material.text) !== material.digest || await hash(progress.text) !== progress.digest) throw new Error('SYNC_REMOTE_INVALID');
      const lesson = savedLessonSchema.parse(JSON.parse(material.text));
      if (JSON.stringify(lesson) !== material.text) throw new Error('SYNC_REMOTE_INVALID');
      const ids = questions(lesson).map(({ question }) => question.id);
      const reference = await practiceRecordIds(id, ids);
      if (deletedRecords.size && ids.some(question => deletedRecords.has(reference(question)))) continue;
      const latest = progressSchema.parse(JSON.parse(progress.text));
      validateProgress(lesson, latest);
      const peer = await peerSubmission(lesson, copy, latest);
      let state = peer?.state ?? latest;
      const head = clock && copy.heads.get(clock.deviceId);
      const submission = state.status === 'completed' ? (peer?.snapshot ?? progress).revision : undefined;
      const pending = existing && base && (submission || hasRecords || copy.partial) ? await guard(id, copy, submission) : undefined;
      if (state.status === 'active' && (locked || hasRecords)) continue;
      const record: string[] = [];
      let choices: DraftChoice[] = [];
      const winners: Contributors = new Map();
      const heads = existing && head && sources.length && copy.heads.size >= 3 ? new Map<Snapshot, Progress>() : undefined;
      state = await reconcileSealed(lesson, copy, state, { record, choices, winners, heads });
      const projected = canonicalJson(state);
      const derived = projected !== progress.text && state.status === 'active';
      const digest = derived ? await hash(projected) : (peer?.snapshot ?? progress).digest;
      const track = copy.heads.size > 1 && state.status === 'active' && !state.attempts.length;
      const next = track ? observedDigest(copy, digest, record) : digest;
      const deferred = state.status === 'active' && !state.attempts.length ? deferredFork(cached) : undefined;
      const waiting = deferred ? parseDraftChoices((await settings.get(choiceKey))?.value) : [];
      // The first download after a local save can reveal a sibling of the
      // writer's own revision. Its parent need not be on the newest path.
      const own = existing && track && head?.parent && head.digest === base
        && head.contentHash === material.contentHash && onlyAncestors(copy, head, sources) ? head : undefined;
      const priorOwn = own && await hash(own.text) === base ? priorProgress(lesson, own, state, 'active') : undefined;
      const rewrite = existing && own && priorOwn && choices.length && siblingRewrite(lesson, copy, own, priorOwn, existing, choices);
      const pair = existing && head && heads?.size ? resolvedPair(lesson, copy, head, sources, base, existing, heads) : undefined;
      if (!pair && !rewrite && existing && base === digest && (derived || projected === progress.text)) {
        if (track && existing.practiceGroupId === state.practiceGroupId && existing.startedAt === state.startedAt) {
          if (sources.length) choices = filterChoices(lesson, state, existing, choices, 'unchanged');
          choices.push(...filterChoices(lesson, state, existing, waiting, 'changed'));
          await settings.put({ key: choiceKey, value: JSON.stringify(choices) });
        }
        if (next !== saved || track && !indexed) {
          await settings.put(indexedBase(key, next, waiting.length ? deferred : undefined));
          if (next !== saved) await settings.delete(revisionKey(profileId));
        }
        continue;
      }
      // A terminal revision may arrive on a different page from the learning
      // records. Never turn a draft into completed work on its own.
      if (state.status === 'completed' && state.workspace?.skipped?.some(question =>
        disputed.has(reference(question)) || conflicting.has(reference(question)))) continue;
      if (state.status === 'completed' && state.attempts.some(row => {
        const event = records.get(reference(row.questionId));
        return !event || event.payload.sessionId !== id || event.payload.questionId !== row.questionId
          || event.payload.contentHash !== material.contentHash || event.payload.correct !== row.correct || event.occurredAt !== row.submittedAt;
      })) continue;
      let held = false;
      let fork: Fork | undefined;
      if (existing) {
        // An offline edit has not entered the outbox yet. Never overwrite it
        // during the download phase that precedes upload.
        if (existing.practiceGroupId !== state.practiceGroupId || existing.startedAt !== state.startedAt) continue;
        const current = await serialize(existing), digest = await hash(current);
        if (base === undefined && JSON.stringify(existing.lesson) !== material.text) continue;
        // A late branch can change the merged answers without changing the latest revision.
        const prior = pair?.prior ?? priorOwn ?? (derived && !sources.length && base === progress.digest ? latest
          : sources.length && base !== digest ? await observedView(lesson, copy, state, base, sources, replay)
            : await shared(existing, copy, current, digest, state, base));
        if (!prior) continue;
        const localState: Progress = JSON.parse(current);
        if (locked) continue;
        if (state.status === 'completed' && submissionConflict(lesson, prior, localState, state, head, pending)) continue;
        if (sources.length && (localState.attempts.length || state.status === 'active' && state.attempts.length)
          && answerState(lesson, prior) !== answerState(lesson, localState)) continue;
        const edits = existing.syncSessionId && state.status === 'active' ? await restoredEdits(profileId, id) : undefined;
        held = !!edits?.held;
        if (sources.length) choices = filterChoices(lesson, prior, existing, choices, 'unchanged');
        const open = filterChoices(lesson, prior, existing, waiting, 'changed');
        choices.push(...filterChoices(lesson, prior, state, open, 'unchanged'));
        const sealed = choices.length;
        state = mergeDraft(lesson, prior, localState, state, edits, choices, winners, progress);
        if (pair && !edits && !localState.attempts.length && current.length <= practicePartSize * practicePartLimit) {
          validateProgress(lesson, progressSchema.parse(JSON.parse(current)));
          fork = { history: copy.history, parent: pair.parent, text: current, digest, unseen: true };
        } else if ((rewrite || choices.length > sealed) && !held && !copy.partial && current.length <= practicePartSize * practicePartLimit) {
          const expected = base ?? readBase(edits?.base).base;
          let missing = progress.missingParent;
          // A peer may have linked its rewrite to our branch after we saw its earlier answer.
          const seen = sources.length ? observedHeads(copy, sources)?.progress : undefined;
          const known = seen?.digest === expected && seen !== progress ? seen : undefined;
          for (let parent = own ?? known ?? progress.parent; expected && parent; parent = parent.parent) {
            missing ||= parent.missingParent;
            if (parent.digest !== expected || parent.text !== canonicalJson(prior)) continue;
            const original = progressSchema.parse(JSON.parse(current));
            if ((!edits || visibleEdits(lesson, original, prior, edits)) && await hash(parent.text) === expected) {
              validateProgress(lesson, original);
              fork = { history: copy.history, parent, text: current, digest, unseen: rewrite === 'unseen' };
            }
            break;
          }
          // A later page can supply the missing link. Advancing the local base
          // now would turn the pending fork into a rewrite of the peer's draft.
          if (missing && !fork && base && !sources.length) continue;
        }
      }
      const text = canonicalJson(state);
      if (text !== progress.text) validateProgress(lesson, state);
      incoming.push({ id, reference, lesson, state, contentHash: material.contentHash,
        digest: next, merged: held || text !== projected, choices: track || choices.length || deferred ? choices : undefined, fork,
        deferred: waiting.length && choices.length ? deferred : undefined });
    }
    for (const entry of incoming) {
      const group = entry.state.practiceGroupId;
      if (group) {
        const peers = new Map([...local].filter(([, s]) => s.practiceGroupId === group).map(([key, s]) => [key, s.lesson]));
        for (const other of incoming) if (other.state.practiceGroupId === group) peers.set(other.id, other.lesson);
        if (peers.size !== 2 || new Set([...peers.values()].map(item => item.skill)).size !== 2
          || [...peers.values()].some(item => item.mode !== entry.lesson.mode)) continue;
      }
      await restore(profileId, entry, local.get(entry.id));
    }
    return disputed;
  });
}
