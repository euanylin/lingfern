import Dexie from 'dexie';
import { z } from 'zod';
import { questions, ruleHashesSchema, savedLessonSchema, score, validateAnswer, type Lesson } from '../shared/content';
import { assistanceSchema, validateWorkspace, workspaceSchema } from '../shared/practiceWorkspace';
import { canonicalJson, practicePartSize, projectSyncEvents, type SyncEvent } from '../shared/sync';
import { attempts, db, sessions, sessionInUse, settings, syncClocks, syncEvents, type Attempt, type Session } from './db';
import { appendSyncEvent, readSyncEvents } from './sync';
import { readSyncConsent } from './syncClient';

type Part = Extract<SyncEvent, { type: 'practice_part' }>['payload'];
const answer = z.union([z.int().nonnegative(), z.string().max(4000), z.array(z.string().max(4000)).max(12)]);
const progressSchema = z.strictObject({
  startedAt: z.iso.datetime(), status: z.enum(['active', 'completed']), position: z.int().nonnegative(),
  practiceGroupId: z.uuid().optional(), ruleHashes: ruleHashesSchema.optional(),
  draft: answer.optional(), draftSavedAt: z.iso.datetime().optional(),
  workspace: workspaceSchema.optional(), assistance: assistanceSchema,
  attempts: z.array(z.strictObject({
    questionId: z.string().min(1).max(80), answer, assistance: assistanceSchema, submittedAt: z.iso.datetime(),
    correct: z.boolean().nullable(), rule: z.string().min(1).max(120), scoringHash: ruleHashesSchema.shape.scoring.optional(),
  })).max(10000),
});
type Progress = z.infer<typeof progressSchema>;
const logicalId = (session: Session) => session.syncSessionId ?? session.id;
const baseKey = (profile: string, id: string) => `profile:${profile}:practiceBase:${id}`;
const tables = [settings, syncClocks, syncEvents, sessions, attempts];

async function hash(text: string) {
  const bytes = await Dexie.waitFor(crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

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

type Snapshot = Pick<Part, 'digest' | 'contentHash' | 'text'>;
type Copies = { lesson?: Snapshot; progress?: Snapshot };

// The sync clock orders revisions. Never mix fragments from different writers
// or replace a usable revision with half of a newer download.
function snapshots(events: SyncEvent[]) {
  const pending = new Map<string, Map<number, string>>(), result = new Map<string, Copies>();
  for (const event of events) {
    if (event.type !== 'practice_part') continue;
    const { sessionId, kind, revision, index, count, contentHash, digest, text } = event.payload;
    const key = JSON.stringify([event.deviceId, sessionId, contentHash, kind, revision, digest, count]);
    const fragments = pending.get(key) ?? new Map<number, string>();
    fragments.set(index, text);
    pending.set(key, fragments);
    if (fragments.size !== count) continue;
    const copy = result.get(sessionId) ?? {};
    copy[kind] = { contentHash, digest, text: Array.from({ length: count }, (_, i) => fragments.get(i)).join('') };
    result.set(sessionId, copy);
    pending.delete(key);
  }
  return result;
}

async function queue(session: Session, kind: Part['kind'], text: string, digest: string) {
  const revision = crypto.randomUUID(), count = Math.ceil(text.length / practicePartSize);
  if (count > 128) throw new Error('SYNC_CAPACITY');
  for (let index = 0; index < count; index++) {
    await appendSyncEvent(session.profileId, { type: 'practice_part', payload: {
      sessionId: logicalId(session), contentHash: session.contentHash, kind, revision, digest, count, index,
      text: text.slice(index * practicePartSize, (index + 1) * practicePartSize),
    } });
  }
}

export async function preparePracticeUploads(profileId: string, consentId: string) {
  await db.transaction('rw', tables, async () => {
    if ((await readSyncConsent(profileId))?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    const marker = `profile:${profileId}:practiceRevision`;
    // Revisit profiles whose last scan only published unfinished exercises.
    const revision = async () => '2:' + consentId + ':' + ((await syncClocks.get(profileId))?.localRevision ?? 0);
    if ((await settings.get(marker))?.value === await revision()) return;
    const local = await sessions.where('profileId').equals(profileId).toArray();
    // Put current drafts ahead of the one-time history backfill.
    local.sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || b.startedAt.localeCompare(a.startedAt));
    const copies = snapshots(await readSyncEvents(profileId, db, ['practice_part']));
    const { deletedRecords, completions } = projectSyncEvents(await readSyncEvents(profileId, db, ['completion', 'deletion']));
    const completed = new Set(completions.map(row => row.payload.sessionId));
    for (const session of local) {
      if (session.lesson.mode === 'check' || session.checkDeviceId || session.recordsDeleted || session.status === 'ended') continue;
      const id = logicalId(session), copy = copies.get(id);
      // A device with an open editor may still hold an earlier draft while a
      // peer's submission is waiting to be applied. Don't send it back.
      if (session.status === 'active' && completed.has(id)) continue;
      if (copy?.progress && JSON.parse(copy.progress.text).status === 'completed') continue;
      if (deletedRecords.size && questions(session.lesson).some(({ question }) => deletedRecords.has(id + ':' + question.id))) continue;
      const key = baseKey(profileId, id);
      const text = await serialize(session), digest = await hash(text);
      if ((await settings.get(key))?.value === digest && copy?.progress) continue;
      const material = copy?.lesson ? undefined : JSON.stringify(session.lesson);
      // A very large external lesson stays available locally and in backups.
      // Never let it block uploads of other exercises or learning records.
      if (Math.max(material?.length ?? 0, text.length) > practicePartSize * 128) continue;
      // A partial legacy session must not block the peer's other downloads.
      if (material && session.status === 'completed') {
        if (await hash(material) !== session.contentHash) continue;
        try {
          const lesson = savedLessonSchema.parse(session.lesson);
          if (JSON.stringify(lesson) !== material) continue;
          validateProgress(lesson, progressSchema.parse(JSON.parse(text)));
        } catch { continue; }
      }
      if (material) await queue(session, 'lesson', material, session.contentHash);
      if (copy?.progress?.digest !== digest) await queue(session, 'progress', text, digest);
      await settings.put({ key, value: digest });
    }
    await settings.put({ key: marker, value: await revision() });
  });
}

function validateProgress(lesson: Lesson, state: Progress) {
  const all = questions(lesson), current = all[state.position];
  if (!current || lesson.mode === 'check' || new Set(state.attempts.map(row => row.questionId)).size !== state.attempts.length)
    throw new Error('SYNC_REMOTE_INVALID');
  if (state.workspace) validateWorkspace(lesson, state.workspace);
  if (state.workspace?.selected && !current.material.questions.some(q => q.id === state.workspace!.selected))
    throw new Error('SYNC_REMOTE_INVALID');
  if (lesson.mode && [state.assistance, ...state.attempts.map(row => row.assistance)]
    .some(value => value.hintLevel || value.dictionaryUsed || value.teachingProvided)) throw new Error('SYNC_REMOTE_INVALID');
  if (state.draft !== undefined) validateAnswer(current.question, state.draft, true);
  const tasks = new Map(all.map(item => [item.question.id, item]));
  for (const row of state.attempts) {
    const item = tasks.get(row.questionId);
    if (!item || state.workspace?.skipped?.includes(row.questionId)
      || ('criteria' in item.question) !== (row.correct === null)) throw new Error('SYNC_REMOTE_INVALID');
    const result = score(item.question, row.answer);
    if ((row.scoringHash ?? state.ruleHashes?.scoring) === __LINGFERN_RULE_HASHES__.scoring
      && (result.correct !== row.correct || result.rule !== row.rule)) throw new Error('SYNC_REMOTE_INVALID');
    tasks.delete(row.questionId);
  }
  if (state.status === 'completed' && [...tasks.keys()].some(id => !state.workspace?.skipped?.includes(id)))
    throw new Error('SYNC_REMOTE_INVALID');
}

type Incoming = { id: string; lesson: Lesson; state: Progress; contentHash: string; digest: string };

// Navigation changes the selected question and may move a legacy draft into
// the workspace. Compare the answers against the last shared revision before
// letting a peer submission retire a locally active exercise.
function answerState(lesson: Lesson, progress: Progress) {
  const drafts = { ...progress.workspace?.drafts };
  if (progress.draft !== undefined) drafts[questions(lesson)[progress.position].question.id] ??= progress.draft;
  return canonicalJson({ drafts, skipped: progress.workspace?.skipped ?? [], savedAt: progress.draftSavedAt ?? null,
    attempts: progress.attempts });
}

async function restore(profileId: string, entry: Incoming, local?: Session) {
  const { id: syncSessionId, state, lesson, contentHash, digest } = entry;
  const { attempts: rows, ...fields } = state;
  const id = local?.id ?? crypto.randomUUID();
  const items = new Map(questions(lesson).map(item => [item.question.id, item]));
  const restored: Attempt[] = rows.map(row => ({
    ...row, id: id + ':' + row.questionId, sessionId: id, profileId, rootId: items.get(row.questionId)!.material.rootId,
    syncRecordId: syncSessionId + ':' + row.questionId,
  }));
  // A previously submitted question is immutable. Keep its local feedback.
  const saved = local ? await attempts.where('sessionId').equals(id).toArray() : [];
  const byId = new Map(restored.map(row => [row.id, row]));
  for (const row of saved) {
    const next = byId.get(row.id);
    if (!next || next.submittedAt !== row.submittedAt || canonicalJson(next.answer) !== canonicalJson(row.answer)) return;
    byId.delete(row.id);
  }
  await sessions.put({ ...fields, id, syncSessionId, profileId, contentHash, lesson, leaseUntil: 0,
    ...(local?.readingAnnotations && { readingAnnotations: local.readingAnnotations }),
    ...(local?.itemHashes && { itemHashes: local.itemHashes }) });
  if (byId.size) await attempts.bulkAdd([...byId.values()]);
  await settings.put({ key: baseKey(profileId, syncSessionId), value: digest });
}

export async function applyPracticeUpdates(profileId: string) {
  await db.transaction('rw', tables, async () => {
    if ((await syncClocks.get(profileId))?.deleted) return;
    const parts = await readSyncEvents(profileId, db, ['practice_part']);
    const copies = snapshots(parts);
    if (!copies.size) return;
    const { deletedRecords, completions } = projectSyncEvents(await readSyncEvents(profileId, db, ['completion', 'deletion']));
    const completed = new Set(completions.map(row => row.payload.sessionId));
    const records = new Map(completions.map(row => [row.payload.recordId, row]));
    const local = new Map((await sessions.where('profileId').equals(profileId).toArray()).map(s => [logicalId(s), s]));
    const inUse = await Dexie.waitFor(sessionInUse());
    const incoming: Incoming[] = [];
    for (const [id, { lesson: material, progress }] of copies) {
      if (!material || !progress) continue;
      const existing = local.get(id);
      if (existing && (existing.status !== 'active' || existing.recordsDeleted || existing.lesson.mode === 'check'
        || existing.contentHash !== material.contentHash || inUse(existing))) continue;
      const base = (await settings.get(baseKey(profileId, id)))?.value;
      if (existing && base === progress.digest) continue;
      if (material.contentHash !== progress.contentHash || material.digest !== material.contentHash
        || await hash(material.text) !== material.digest || await hash(progress.text) !== progress.digest) throw new Error('SYNC_REMOTE_INVALID');
      const lesson = savedLessonSchema.parse(JSON.parse(material.text));
      if (JSON.stringify(lesson) !== material.text) throw new Error('SYNC_REMOTE_INVALID');
      if (questions(lesson).some(({ question }) => deletedRecords.has(id + ':' + question.id))) continue;
      const state = progressSchema.parse(JSON.parse(progress.text));
      validateProgress(lesson, state);
      if (state.status === 'active' && completed.has(id)) continue;
      // A terminal revision may arrive on a different page from the learning
      // records. Never turn a draft into completed work on its own.
      if (state.status === 'completed' && state.attempts.some(row => {
        const event = records.get(id + ':' + row.questionId);
        return !event || event.payload.sessionId !== id || event.payload.questionId !== row.questionId
          || event.payload.contentHash !== material.contentHash || event.payload.correct !== row.correct || event.occurredAt !== row.submittedAt;
      })) continue;
      if (existing) {
        // An offline edit has not entered the outbox yet. Never overwrite it
        // during the download phase that precedes upload.
        if (existing.practiceGroupId !== state.practiceGroupId || existing.startedAt !== state.startedAt) continue;
        const current = await serialize(existing);
        if (await hash(current) !== base) {
          if (!base || state.status !== 'completed') continue;
          const prior = snapshots(parts.filter(e => e.type === 'practice_part' && e.payload.sessionId === id
            && e.payload.digest === base)).get(id)?.progress;
          if (!prior || prior.contentHash !== progress.contentHash || await hash(prior.text) !== base) continue;
          if (answerState(lesson, JSON.parse(current)) !== answerState(lesson, JSON.parse(prior.text))) continue;
        }
      }
      incoming.push({ id, lesson, state, contentHash: material.contentHash, digest: progress.digest });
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
  });
}
