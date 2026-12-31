import { compareTimestamps } from '../shared/timestamps';
import { z } from 'zod';
import { syncCounterSchema } from '../shared/syncCounter';
import { sha256Hex } from '../shared/digest';
import { draftChanges, indexedQuestions, sameAudio, validateWorkspace, workspaceAssistance, workspaceQuestionLimit, type Workspace } from '../shared/practiceWorkspace';
import { localeSchema } from '../shared/locale';
import { validateReadingAnnotations, type ReadingAnnotation } from '../shared/readingAnnotations';
import { communityLessonReady } from './communityInstall';
import { forPackageFiles } from './packageFiles';
import { preferencesSchema, type Preferences } from '../shared/preferences';
import { exposureSchema, orderedExposure, type Exposure } from '../shared/exposure';
import { appendSyncEvent, boundedAttempts, boundedReferences, practiceRecordIds, readSyncEvents, readSyncSnapshot, syncReference, type NewEvent } from './sync';
import { questionSlots } from '../shared/practiceQuantity';
import { migrateLookupHistory } from './lookupHistory';
import { migrateTreePresets } from './treePreferences';
import { activityPageSize, canonicalJson, exposureContactKey, syncPlaybackLimit, syncSettingSchema } from '../shared/sync';
import Dexie, { type Table } from 'dexie';
import { teachingSupport, lessonSchema, replayLessonSchema, savedLessonSchema, questions, score, validateAnswer, validateSelfAssessment, type Answer, type Lesson, type Question, type SelfAssessment } from '../shared/content';
import type { SpokenCorpus } from '../core/spokenCorpus';
import type { Corpus } from '../core/corpus';
import type { CommunityDictionaryEntry, CommunitySource } from './communityPack';
import { cleanApiSettings } from '../shared/apiSettings';
import { writingModelList } from '../shared/writingAi';
import { savedGradeSchema, type SavedGrade } from '../shared/aiGrading';

type Assistance = { hintLevel: number; playbackRequests?: number; audioCompleted?: boolean; dictionaryUsed?: boolean; teachingProvided?: boolean };
export type Session = {
  id: string; syncSessionId?: string; profileId: string; lesson: Lesson; contentHash: string;
  ruleHashes?: { scoring: string; generator?: string };
  itemHashes?: Record<string, string>;
  submissionBlocked?: true; // Derived for display only. Never stored or synchronized.
  recordsDeleted?: true; position: number; status: 'active' | 'completed' | 'ended'; startedAt: string;
  checkStartedAt?: string; checkEndedAt?: string; checkDeviceId?: string; checkGroupId?: string;
  practiceGroupId?: string;
  workspace?: Workspace;
  localHints?: Record<string, { shared: number; levels: Record<string, number> }>;
  readingAnnotations?: ReadingAnnotation[]; draft?: Answer; draftSavedAt?: string; assistance: Assistance; owner?: string; leaseUntil: number; lockMode?: 'web-lock';
};
export type Attempt = {
  id: string; syncRecordId?: string; sessionId: string; profileId: string; questionId: string; rootId: string;
  answer: Answer; correct: boolean | null; rule: string; scoringHash?: string; assistance: Assistance; submittedAt: string;
  selfAssessment?: SelfAssessment;
  aiGrade?: SavedGrade;
};
export type Profile = { id: string; name: string; nameIsCustom?: true; createdAt: string; preferences?: Preferences };
export const maxBookmarkIdLength = 4096;
export type Memory = { profileId: string; memoryId: string; term: string; definition: string; savedAt: string };
export type FeedbackNote = { id: string; profileId: string; attemptId: string; kind: 'text' | 'structured'; content: string; unknownReferences: boolean; createdAt: string };
export type CommunityPackageRecord = { profileId: string; hash: string; id: string; lessons: Lesson[]; sources: CommunitySource[]; dictionary?: CommunityDictionaryEntry[]; corpus?: Corpus; spoken?: SpokenCorpus; state: 'staged' | 'ready'; installedAt: string;
  preview?: { token: string; recordings: Record<string, Blob> };
};
export const db = new Dexie('lingfern');
db.version(9).stores({
  sessions: 'id, profileId, status', attempts: 'id, sessionId, profileId', exposures: '[profileId+rootId]', settings: 'key', profiles: 'id',
  memories: '[profileId+memoryId], profileId', feedbackNotes: 'id, profileId, attemptId',
  communityPacks: '[profileId+hash], profileId, id, state', syncEvents: '[profileId+id], profileId',
  syncBatches: '[profileId+deviceId+batchId], profileId, [profileId+state]', syncClocks: 'profileId', syncConflicts: '[profileId+hash], profileId',
  syncDownloads: '[profileId+accountId+bindingVersion], profileId', syncReceipts: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId',
  syncUploads: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId',
});
db.version(10).stores({ syncEvents: '[profileId+id], profileId, [profileId+type]' });
db.version(11).stores({ writingDocuments: '[profileId+id], profileId', writingVersions: '[profileId+id+revision], [profileId+id], profileId', writingState: 'profileId', writingExtensions: '[profileId+id], profileId', writingSyncBase: '[profileId+id], profileId' });
// Workspace backups exclude the encrypted key tables.
db.version(12).stores({ aiVaultRecords: '[profileId+id], profileId', aiVaultSecrets: '[profileId+id], profileId', aiVaultDevice: 'id' });
db.version(13).stores({ apiSettings: 'profileId' }).upgrade(async tx => {
  const writing = tx.table('writingState'), api = tx.table('apiSettings');
  const rows = await writing.toArray();
  for (const { profileId, models, activeModel, ...view } of rows) {
    const parsed = writingModelList.safeParse(models);
    if (parsed.success) await api.put(cleanApiSettings({
      profileId, models: parsed.data, choices: {}, defaultModel: typeof activeModel === 'string' ? activeModel : undefined,
    }));
    await writing.put({ profileId, ...view });
  }
});
// Generated variants are unique per profile and mode. A non-unique index also
// covers legacy and imported sessions that legitimately share a lesson ID.
db.version(14).stores({ sessions: 'id, profileId, status, [profileId+lesson.id]' });
export const syncEvents = db.table('syncEvents');
export const syncClocks = db.table('syncClocks');
export const sessions = db.table('sessions') as Table<Session, string>;
export const attempts = db.table('attempts') as Table<Attempt, string>;
export const exposures = db.table('exposures') as Table<Exposure, [string, string]>;
export const settings = db.table('settings') as Table<{ key: string; value: string }, string>;
export const profiles = db.table('profiles') as Table<Profile, string>;
export const memories = db.table('memories') as Table<Memory, [string, string]>;
export const feedbackNotes = db.table('feedbackNotes') as Table<FeedbackNote, string>;
export const communityPacks = db.table('communityPacks') as Table<CommunityPackageRecord, [string, string]>;

export async function saveFeedbackNote(note: FeedbackNote) {
  await db.transaction('rw', attempts, feedbackNotes, async () => {
    const attempt = await attempts.get(note.attemptId);
    if (!attempt || attempt.profileId !== note.profileId) throw new Error('NOT_FOUND');
    await feedbackNotes.add(note);
  });
}
// The lease protects sessions without Web Locks.
const LEASE_MS = 15_000;
export const sessionLockName = (id: string) => `lingfern-session:${id}`;

function activeSessionLease({ id, owner, leaseUntil, recordsDeleted }: Session) {
  const now = Date.now();
  if (recordsDeleted || !owner || leaseUntil <= now) return false;
  if (leaseUntil > now + LEASE_MS) {
    // A clock rollback must allow a full heartbeat interval before takeover.
    // BUSY can roll back the caller. Queue the repair separately without waiting for its lock.
    Dexie.ignoreTransaction(() => {
      void db.transaction('rw', sessions, async () => {
        const current = await sessions.get(id);
        const until = Date.now() + LEASE_MS;
        if (current?.owner === owner && !current.recordsDeleted && current.leaseUntil === leaseUntil && leaseUntil > until)
          await sessions.update(id, { leaseUntil: until });
      }).catch(() => { /* A later check can retry. */ });
    });
  }
  return true;
}

export async function sessionInUse() {
  // A suspended tab can keep its Web Lock after the heartbeat lease expires.
  const snapshot = typeof navigator !== 'undefined' ? await navigator.locks?.query?.() : undefined;
  const held = new Set(snapshot?.held?.map(lock => lock.name));
  return (session: Session) => held.has(sessionLockName(session.id)) || activeSessionLease(session);
}

export async function whenLearningIdle(activate: () => boolean): Promise<boolean> {
  const isBusy = await sessionInUse();
  return db.transaction('r', sessions, async () => {
    const busy = await sessions.where('status').equals('active').filter(session => !session.recordsDeleted && isBusy(session)).first();
    return !busy && activate();
  });
}

// The installation ID stays on this device across profile changes.
const CHECK_DEVICE_KEY = 'check-device-id';
export async function checkDeviceId() {
  return db.transaction('rw', settings, async () => {
    const prior = await settings.get(CHECK_DEVICE_KEY);
    if (prior) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(prior.value)) throw new Error('CHECK_DEVICE');
      return prior.value;
    }
    const value = crypto.randomUUID();
    await settings.add({ key: CHECK_DEVICE_KEY, value });
    return value;
  });
}
async function assertCheckDevice(session: Session) {
  if (session.lesson.mode !== 'check' || session.status !== 'active') return;
  const local = await settings.get(CHECK_DEVICE_KEY);
  if (!session.checkDeviceId || session.checkDeviceId !== local?.value) throw new Error('CHECK_DEVICE');
}

async function questionHashes(lesson: Lesson, lessonLength: number) {
  // Each legacy item digest includes its entire material. Keep the lesson digest alone
  // when that would repeat more than 16 Mi characters of authored content.
  const limit = 16 * 1024 * 1024;
  if (lesson.communityPackageId && !lesson.generation && lesson.materials.some(material => (material.questions.length - 1) * lessonLength > limit)) {
    let repeated = 0;
    for (const material of lesson.materials) {
      if (material.questions.length <= 1) continue;
      repeated += (material.questions.length - 1) * JSON.stringify(material).length;
      if (repeated > limit) return;
    }
  }
  const items = questions(lesson);
  const hashes = Object.fromEntries(items.map(({ question }) => [question.id, '']));
  await forPackageFiles(items, async item => { hashes[item.question.id] = await sha256Hex(JSON.stringify(item)); });
  return hashes;
}

async function prepareSession(lesson: Lesson, profileId: string): Promise<Session> {
  if (lesson.materials.some(material => material.communityPackageId && material.communityPackageId !== lesson.communityPackageId)) {
    if (!await communityLessonReady(lesson, profileId)) throw new Error('MISSING_MEDIA');
  }
  const serialized = JSON.stringify(lesson);
  const [contentHash, itemHashes] = await Promise.all([sha256Hex(serialized), questionHashes(lesson, serialized.length)]);
  const session: Session = {
    id: crypto.randomUUID(), profileId, lesson, contentHash, ...(itemHashes && { itemHashes }),
    ruleHashes: { scoring: __LINGFERN_RULE_HASHES__.scoring, ...(lesson.generation ? { generator: __LINGFERN_RULE_HASHES__.generator } : {}) },
    ...(lesson.mode === 'check' ? { checkDeviceId: await checkDeviceId() } : {}),
    position: 0, status: 'active', startedAt: new Date().toISOString(), assistance: { hintLevel: 0, ...(!lesson.mode ? { teachingProvided: true } : {}) }, leaseUntil: 0,
  };
  return session;
}

export const practiceBaseKey = (profile: string, id: string) => `profile:${profile}:practiceBase:${id}`;
export const restoredEditKey = (profile: string, id: string) => `profile:${profile}:restoredEdits:${id}`;
export const draftChoiceKey = (profile: string, id: string) => `profile:${profile}:draftChoices:${id}`;
const draftChoices = z.array(z.tuple([z.string().regex(/^[a-f0-9]{32}$/), z.string().min(1).max(80), z.int().min(1).max(4095)]));
export type DraftChoice = z.infer<typeof draftChoices>[number];

export function parseDraftChoices(value?: string): DraftChoice[] {
  if (!value) return [];
  try { return draftChoices.safeParse(JSON.parse(value)).data ?? []; }
  catch { return []; }
}

async function resolveDraftChoices({ key, value }: { key: string; value: string }, question: string, fields: number) {
  const choices = parseDraftChoices(value);
  if (!choices.some(([, id, mask]) => id === question && (mask & fields))) return;
  for (const choice of choices) if (choice[1] === question) choice[2] &= ~fields;
  await settings.put({ key, value: JSON.stringify(choices.filter(([, , mask]) => mask)) });
}

export const practiceBasePattern = /^[a-f0-9]{64}(?::[1-9]\d{0,9}(?::[a-f0-9]{32})+(?:\|(?:[a-f0-9]{32}){1,2}(?:,(?:[a-f0-9]{32}){1,2})*)?)?$/;
const editedQuestions = z.array(z.string().min(1).max(80)).max(workspaceQuestionLimit);
const restoredEditSchema = z.object({
  drafts: editedQuestions, skipped: editedQuestions, held: z.literal(true).optional(),
  slots: z.record(z.string().min(1).max(80), z.int().min(1).max(4095)).optional(),
  base: z.string().regex(practiceBasePattern).optional(), savedAt: z.iso.datetime().optional(),
  original: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).optional(), counter: syncCounterSchema.optional(),
});
export type RestoredEdits = z.infer<typeof restoredEditSchema>;

export function parseRestoredEdits(value?: string): RestoredEdits | undefined {
  if (!value) return;
  try { return restoredEditSchema.safeParse(JSON.parse(value)).data; }
  catch { return; }
}

export async function restoredDraftHeld(profile: string, session?: string) {
  const key = restoredEditKey(profile, session ?? '');
  const query = settings.where('key');
  const entries = session ? query.equals(key) : query.startsWith(key);
  return !!await entries.filter(row => parseRestoredEdits(row.value)?.held === true).first();
}

// An explicit undo after a ZIP restore still counts as a local edit.
async function markRestoredEdit(session: Session, field: 'drafts' | 'skipped', question: string, changes?: number) {
  const { profileId, syncSessionId: id } = session;
  if (!id || session.status !== 'active' || session.lesson.mode === 'check') return;
  const key = restoredEditKey(profileId, id);
  const [row, base] = await settings.bulkGet([key, practiceBaseKey(profileId, id)]);
  const prior = parseRestoredEdits(row?.value);
  if (!prior && base) return;
  const edits: RestoredEdits = prior ?? { drafts: [], skipped: [], savedAt: session.draftSavedAt };
  const marked = edits[field].includes(question);
  if (marked && (!changes || !edits.slots?.[question] || !(changes & ~edits.slots[question]))) return;
  // Remember the imported answers once, before the first edit. The writer may not have queued them yet.
  if (!edits.drafts.length && !edits.skipped.length) edits.original = await Dexie.waitFor(sha256Hex(savedAnswers(session)));
  if (!marked) edits[field].push(question);
  if (changes) (edits.slots ??= {})[question] = (edits.slots[question] ?? 0) | changes;
  await settings.put({ key, value: JSON.stringify(edits) });
}

// Wake the normal sync coordinator for edits, never for lease renewals.
// Snapshot serialization runs after the save transaction, not on each keystroke.
async function practiceChanged(session: Session, question?: string, fields = 1) {
  if (session.lesson.mode === 'check' || session.status !== 'active') return;
  const profileId = session.profileId;
  const keys = [`profile:${profileId}:syncConsent`];
  if (question && fields) keys.push(draftChoiceKey(profileId, session.syncSessionId ?? session.id));
  const [consent, choices] = await settings.bulkGet(keys);
  if (choices && question) await resolveDraftChoices(choices, question, fields);
  if (!consent) return;
  const clock = await syncClocks.get(profileId);
  if (clock?.deleted) throw new Error('PROFILE_DELETED');
  await syncClocks.put({ profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId,
    ...clock, localRevision: (clock?.localRevision ?? 0) + 1 });
}

// Different draw settings can produce the same test. Keep them in the saved snapshot.
export function testVariant(lesson: Lesson) {
  return JSON.stringify(lesson.generation?.generator === 'corpus-v1' ? { ...lesson, generation: 'corpus-v1' } : lesson);
}

async function addSession(session: Session) {
  if ((await syncClocks.get(session.profileId))?.deleted) throw new Error('PROFILE_DELETED');
  if (session.lesson.generation) {
    const test = session.lesson.mode === 'test' ? testVariant(session.lesson) : undefined;
    const previous = await sessions.where('[profileId+lesson.id]').equals([session.profileId, session.lesson.id])
      .filter(item => item.lesson.mode === session.lesson.mode && (!test || testVariant(item.lesson) === test)).first();
    if (previous) throw new Error('VARIANT_ALREADY_SAVED');
  }
  await sessions.add(session);
  await practiceChanged(session);
}

export async function createSession(raw: unknown, profileId = 'local-guest') {
  const session = await prepareSession(lessonSchema.parse(raw), profileId);
  await db.transaction('rw', sessions, settings, syncClocks, () => addSession(session));
  return session;
}

// Reopening a session must preserve submissions and drafts.
export async function practiceFromHistory(lesson: Lesson, profileId: string) {
  if (lesson.mode === 'check') throw new Error('CHECK_RESTRICTED');
  const replay = replayLessonSchema.safeParse(lesson);
  if (!replay.success) throw new Error('MISSING_LESSON');
  const session = await prepareSession(replay.data, profileId);
  return db.transaction('rw', sessions, settings, syncClocks, syncEvents, async () => {
    if ((await settings.get('activeProfile'))?.value !== profileId || (await syncClocks.get(profileId))?.deleted)
      throw new Error('PROFILE_CHANGED');
    const matching = sessions.where('status').equals('active').filter(row =>
      row.profileId === profileId && row.contentHash === session.contentHash && !row.recordsDeleted && !row.practiceGroupId);
    const existing = await matching.clone().first();
    if (existing) {
      // Keep unsent drafts readable after a partial deletion, but only reuse drafts that can be submitted.
      const { merged: { deletedRecords } } = await readSyncSnapshot(profileId, db, ['deletion']);
      if (!deletedRecords.size) return existing;
      const items = questions(session.lesson);
      if (await submissionReference(existing, items, deletedRecords)) return existing;
      for (const other of await matching.filter(row => row.id !== existing.id).toArray()) {
        if (await submissionReference(other, items, deletedRecords)) return other;
      }
    }
    await sessions.add(session);
    await practiceChanged(session);
    return session;
  });
}

export async function createCombinedCheck(readingRaw: unknown, listeningRaw: unknown, profileId = 'local-guest'): Promise<[Session, Session]> {
  const reading = lessonSchema.parse(readingRaw), listening = lessonSchema.parse(listeningRaw);
  const roots = new Set(reading.materials.map(material => material.rootId));
  if (reading.mode !== 'check' || listening.mode !== 'check' || reading.skill !== 'reading' || listening.skill !== 'listening'
    || listening.materials.some(material => roots.has(material.rootId))) throw new Error('CHECK_RESTRICTED');
  // Hash before the transaction; save both snapshots atomically.
  const pair = await Promise.all([prepareSession(reading, profileId), prepareSession(listening, profileId)]);
  const checkGroupId = crypto.randomUUID();
  pair.forEach(session => { session.checkGroupId = checkGroupId; });
  await db.transaction('rw', sessions, settings, syncClocks, async () => { for (const session of pair) await addSession(session); });
  return pair;
}

export async function createCombinedPractice(readingRaw: unknown, listeningRaw: unknown, profileId = 'local-guest'): Promise<[Session, Session]> {
  const reading = lessonSchema.parse(readingRaw), listening = lessonSchema.parse(listeningRaw);
  if (reading.mode === 'check' || listening.mode === 'check' || reading.mode !== listening.mode || reading.skill !== 'reading' || listening.skill !== 'listening') throw new Error('PRACTICE_RESTRICTED');
  const pair = await Promise.all([prepareSession(reading, profileId), prepareSession(listening, profileId)]);
  const practiceGroupId = crypto.randomUUID();
  pair.forEach(session => { session.practiceGroupId = practiceGroupId; });
  await db.transaction('rw', sessions, settings, syncClocks, async () => { for (const session of pair) await addSession(session); });
  return pair;
}

export function claimSession(id: string, owner: string, now = Date.now(), profileId?: string, holdsWebLock = false) {
  return updateSessionLease(id, owner, now, profileId, holdsWebLock ? 'web-lock' : 'claim');
}

type ClaimMode = 'claim' | 'web-lock' | 'renew';
type LeaseSnapshot = Session & { pendingNoteFor?: string };

export function renewSession(id: string, owner: string, profileId: string, saved?: LeaseSnapshot, retry?: { holdsWebLock: boolean }) {
  const mode = saved && retry ? (retry.holdsWebLock ? 'web-lock' : 'claim') : 'renew';
  return updateSessionLease(id, owner, Date.now(), profileId, mode, saved);
}

export function savedAnswers({ contentHash, lesson, draft, position, workspace }:
  Pick<Session, 'contentHash' | 'lesson' | 'draft' | 'position' | 'workspace'>) {
  const legacy = draft === undefined ? {} : { [questions(lesson)[position].question.id]: draft };
  return canonicalJson([contentHash, { ...legacy, ...workspace?.drafts }, [...(workspace?.skipped ?? [])].sort()]);
}

async function updateSessionLease(id: string, owner: string, now: number, profileId: string | undefined, mode: ClaimMode, saved?: LeaseSnapshot) {
  return db.transaction('rw', sessions, settings, async () => {
    const session = await sessions.get(id);
    if (!session) throw new Error('NOT_FOUND');
    if (profileId && session.profileId !== profileId) throw new Error('NOT_FOUND');
    if (session.recordsDeleted) return session;
    await assertCheckDevice(session);
    const holdsWebLock = mode === 'web-lock';
    if (session.owner && session.owner !== owner) {
      if (mode === 'renew' && session.status === 'active') throw new Error('BUSY');
      const busy = holdsWebLock ? session.lockMode !== 'web-lock' && activeSessionLease(session)
        : (await Dexie.waitFor(sessionInUse()))(session);
      if (busy) throw new Error('BUSY');
    }
    // Notes and highlights remain editable even after submission.
    if (saved && session.owner !== owner &&
      (saved.pendingNoteFor && questions(session.lesson)[session.position].material.id !== saved.pendingNoteFor
        || canonicalJson(saved.readingAnnotations ?? []) !== canonicalJson(session.readingAnnotations ?? []))) throw new Error('DRAFT_CHANGED');
    // Compare and reclaim atomically so a suspended editor cannot overwrite newer answers.
    if (session.status === 'active' && session.owner !== owner) {
      if (saved && savedAnswers(saved) !== savedAnswers(session)) throw new Error('DRAFT_CHANGED');
      if (mode === 'renew') throw new Error('BUSY');
    }
    const lockMode = session.owner === owner ? session.lockMode : holdsWebLock ? 'web-lock' : undefined;
    const current = Date.now();
    const previous = session.owner === owner && session.leaseUntil <= current + LEASE_MS ? session.leaseUntil : 0;
    const leaseUntil = Math.max(previous, Math.min(now, current) + LEASE_MS);
    await sessions.update(id, { owner, leaseUntil, lockMode, ...(session.checkDeviceId ? { checkDeviceId: session.checkDeviceId } : {}) });
    return { ...session, owner, leaseUntil, lockMode };
  });
}

export async function releaseSession(id: string, owner: string) {
  await db.transaction('rw', sessions, async () => {
    if ((await sessions.get(id))?.owner === owner) await sessions.update(id, { owner: undefined, leaseUntil: 0 });
  });
}

async function owned(id: string, owner: string) {
  const session = await sessions.get(id);
  if (!session) throw new Error('NOT_FOUND');
  if (session.recordsDeleted) throw new Error('RECORD_DELETED');
  if (session.owner !== owner) throw new Error('BUSY');
  savedLessonSchema.parse(session.lesson);
  await assertCheckDevice(session);
  if (session.workspace) session.workspace = validateWorkspace(session.lesson, session.workspace);
  const now = Date.now();
  // Renew a suspended tab only if it still owns the session.
  if (session.leaseUntil <= now || session.leaseUntil > now + LEASE_MS) {
    session.leaseUntil = now + LEASE_MS;
    await sessions.update(id, { leaseUntil: session.leaseUntil });
  }
  return session;
}

export async function saveReadingAnnotation(id: string, owner: string, annotation: ReadingAnnotation) {
  return db.transaction('rw', sessions, settings, async () => {
    const session = await owned(id, owner);
    const others = (session.readingAnnotations ?? []).filter(item => item.materialId !== annotation.materialId);
    const next = validateReadingAnnotations(session.lesson, [...others, annotation])
      .filter(item => item.note || item.highlights.length);
    await sessions.update(id, { readingAnnotations: next });
    return next;
  });
}

async function writeExposure(session: Session) {
  if (session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CHECK_NOT_STARTED');
  const { material, question } = questions(session.lesson)[session.position];
  const record = await exposures.get([session.profileId, material.rootId]);
  const previous = record && orderedExposure(record);
  const now = new Date().toISOString();
  const contacts = [...(previous?.contacts ?? [])];
  const index = contacts.findIndex(contact => contact.sessionId === session.id && contact.questionId === question.id);
  const old = contacts[index];
  const contact = { sessionId: session.id, materialId: material.id, questionId: question.id,
    variantGroup: 'variantGroup' in question && question.variantGroup ? question.variantGroup : question.id,
    firstSeenAt: old && compareTimestamps(old.firstSeenAt, now) < 0 ? old.firstSeenAt : now,
    lastSeenAt: old && compareTimestamps(old.lastSeenAt, now) > 0 ? old.lastSeenAt : now };
  if (index === -1) contacts.push(contact); else contacts[index] = contact;
  await exposures.put(exposureSchema.parse({ profileId: session.profileId, rootId: material.rootId,
    firstSeenAt: previous && compareTimestamps(previous.firstSeenAt, now) < 0 ? previous.firstSeenAt : now,
    lastSeenAt: previous && compareTimestamps(previous.lastSeenAt ?? previous.firstSeenAt, now) > 0 ? (previous.lastSeenAt ?? previous.firstSeenAt) : now, contacts }));
  await captureExposure(session.profileId, exposureSyncEvent(session, { material, question }), contact.firstSeenAt);
}

export async function markExposure(session: Session) {
  await db.transaction('rw', sessions, settings, exposures, syncEvents, syncClocks, async () => {
    const saved = await sessions.get(session.id);
    if (!saved || saved.profileId !== session.profileId || saved.contentHash !== session.contentHash) throw new Error('CONFLICT');
    if (saved.recordsDeleted) return;
    const all = questions(saved.lesson), original = all[session.position];
    if (saved.position !== session.position && (saved.lesson.skill !== 'listening' || !original || !sameAudio(all[saved.position].material, original.material))) throw new Error('CONFLICT');
    await assertCheckDevice(saved);
    await writeExposure({ ...saved, position: session.position });
  });
}

export async function beginCheck(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, exposures, syncEvents, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode !== 'check' || session.status !== 'active') throw new Error('CHECK_RESTRICTED');
    if (session.checkStartedAt) return session;
    const roots = new Set(session.lesson.materials.map(material => material.rootId));
    const prior = await sessions.where('profileId').equals(session.profileId).filter(other => other.id !== session.id
      && (other.lesson.mode !== 'check' || !!other.checkStartedAt) && other.lesson.materials.some(material => roots.has(material.rootId))).first();
    const { merged: synced } = await readSyncSnapshot(session.profileId, db, ['exposure', 'deletion']);
    if (prior || synced.exposures.some(event => roots.has(event.payload.rootId))
      || (await exposures.bulkGet([...roots].map(root => [session.profileId, root]))).some(Boolean)) throw new Error('CHECK_EXPOSED');
    session.checkStartedAt = new Date().toISOString();
    if (session.lesson.skill === 'reading') await writeExposure(session);
    await sessions.put(session);
    return session;
  });
}

export async function endCheck(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode !== 'check' || !session.checkStartedAt || session.status !== 'active') throw new Error('CHECK_RESTRICTED');
    session.status = 'ended';
    session.checkEndedAt = new Date().toISOString();
    await sessions.put(session);
    return session;
  });
}

export async function saveDraft(id: string, owner: string, answer: Answer) {
  await db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.organization) throw new Error('CONFLICT');
    if (session.status === 'ended' || (session.lesson.mode === 'check' && !session.checkStartedAt)) throw new Error('CHECK_RESTRICTED');
    const { question } = questions(session.lesson)[session.position];
    validateAnswer(question, answer, true);
    if (JSON.stringify(session.draft) === JSON.stringify(answer)) return;
    const slots = questionSlots(question);
    const changes = draftChanges(slots, session.draft, answer);
    await markRestoredEdit(session, 'drafts', question.id, slots > 1 ? changes : undefined);
    await practiceChanged(session, question.id, changes);
    await sessions.update(id, { draft: answer, draftSavedAt: new Date().toISOString() });
  });
}

export function shownHintLevel(session: Session, materialId: string, questionId: string) {
  const level = session.localHints?.[materialId]?.levels?.[questionId];
  return typeof level === 'number' ? level : 0;
}

export async function revealHint(id: string, owner: string, target?: { questionId: string; level: number }) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode) throw new Error('CHECK_RESTRICTED');
    if (session.status !== 'active') throw new Error('CONFLICT');
    const all = questions(session.lesson), current = all[session.position];
    if (target) {
      const item = all.find(row => row.question.id === target.questionId);
      if (!item?.question.hints || !Number.isInteger(target.level) || target.level < 1 || target.level > item.question.hints.length) throw new Error('INVALID_ANSWER');
      const key = item.material.id, here = key === current.material.id;
      const previous = here ? session.assistance : session.workspace?.assistance[key] ?? { hintLevel: 0 };
      const shown = shownHintLevel(session, key, target.questionId);
      if (target.level <= shown) return previous;
      if (target.level !== shown + 1) throw new Error('INVALID_ANSWER');
      // A transferred draft may only identify the passage that received help.
      const saved = session.localHints?.[key];
      const shared = saved?.shared ?? previous.hintLevel;
      const levels = { ...saved?.levels, [target.questionId]: target.level };
      session.localHints = { ...session.localHints, [key]: { shared, levels } };
      const assistance = { ...previous, hintLevel: Math.max(previous.hintLevel, target.level) };
      if (here) session.assistance = assistance;
      else (session.workspace ??= { drafts: {}, assistance: {} }).assistance[key] = assistance;
      await practiceChanged(session);
      await sessions.put(session);
      return assistance;
    }
    const available = session.lesson.organization === 'material-v1'
      ? current.material.questions.some(question => question.hints?.length) : current.question.hints?.length;
    if (!available || session.assistance.hintLevel >= 3) return session.assistance;
    const assistance = { ...session.assistance, hintLevel: session.assistance.hintLevel + 1 };
    await practiceChanged(session);
    await sessions.update(id, { assistance });
    return assistance;
  });
}

export async function recordPlayback(id: string, owner: string, questionId: string, completed: boolean) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.status === 'ended' || (session.lesson.mode === 'check' && !session.checkStartedAt)) throw new Error('CHECK_RESTRICTED');
    const all = questions(session.lesson), played = all.find(item => item.question.id === questionId);
    if (session.lesson.skill !== 'listening' || !played) throw new Error('CONFLICT');
    const current = all[session.position].material;
    if (completed && !sameAudio(played.material, current) && session.workspace) {
      // Navigation archived the previous material's support. Update only
      // the recording that actually ended, never the newly selected one.
      const workspace = session.workspace;
      const previous = workspaceAssistance(session.lesson, workspace, played.material);
      if (session.status !== 'active' || !previous.playbackRequests || previous.audioCompleted) throw new Error('CONFLICT');
      const assistance = { ...previous, audioCompleted: true };
      await practiceChanged(session);
      await sessions.update(id, { workspace: { ...workspace,
        assistance: { ...workspace.assistance, [played.material.id]: assistance },
      } });
      return assistance;
    }
    if (!sameAudio(played.material, current)) throw new Error('CONFLICT');
    if (session.status === 'completed') return session.assistance;
    if (completed && !session.assistance.playbackRequests) throw new Error('NO_AUDIO');
    const assistance = { ...session.assistance,
      playbackRequests: (session.assistance.playbackRequests ?? 0) + (completed ? 0 : 1),
      audioCompleted: session.assistance.audioCompleted || completed,
    };
    await practiceChanged(session);
    await sessions.update(id, { assistance });
    return assistance;
  });
}

export async function recordDictionaryUse(id: string, owner: string, questionId: string) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode) throw new Error('CHECK_RESTRICTED');
    if (questions(session.lesson)[session.position].question.id !== questionId) throw new Error('CONFLICT');
    if (session.status === 'completed') return session.assistance;
    const assistance = { ...session.assistance, dictionaryUsed: true };
    await practiceChanged(session);
    await sessions.update(id, { assistance });
    return assistance;
  });
}


function exposureSyncEvent(session: Session, item: ReturnType<typeof questions>[number]): Extract<NewEvent, { type: 'exposure' }> {
  return { type: 'exposure', payload: {
    sessionId: session.syncSessionId ?? session.id, rootId: item.material.rootId, materialId: item.material.id, questionId: item.question.id,
    variantGroup: 'variantGroup' in item.question && item.question.variantGroup ? item.question.variantGroup : item.question.id,
  } };
}

// One snapshot per submission. Only contacts for this session can match.
async function exposureKeys(profileId: string, sessionId: string) {
  const keys = new Set<string>();
  for (const row of await readSyncEvents(profileId, db, ['exposure'])) {
    if (row.type === 'exposure' && row.payload.sessionId === sessionId) keys.add(canonicalJson(row.payload));
  }
  return keys;
}

async function captureExposure(profileId: string, event: Extract<NewEvent, { type: 'exposure' }>, occurredAt: string, known?: Set<string>) {
  const bounded = await Dexie.waitFor(boundedReferences(event));
  const keys = known ?? await exposureKeys(profileId, event.payload.sessionId);
  const key = canonicalJson(bounded.payload);
  if (keys.has(key)) return;
  await appendSyncEvent(profileId, bounded, db, { occurredAt });
  keys.add(key);
}

function scoreForSession(session: Session, question: Question, answer: Answer) {
  const result = score(question, answer);
  const scoringHash = __LINGFERN_RULE_HASHES__.scoring;
  return session.ruleHashes?.scoring === scoringHash ? result : { ...result, scoringHash };
}

async function captureActivity(session: Session, recorded?: Set<string>) {
  const { profileId, contentHash, lesson } = session;
  const all = questions(lesson);
  const count = Math.ceil(all.length / activityPageSize);
  // A skipped retest needs its own submission marker, even with a shared index.
  const markSubmission = !recorded && lesson.mode === 'test' && !!session.workspace?.skipped?.length;
  const pages = recorded ?? new Set((await syncEvents.where('[profileId+type]').equals([profileId, 'growth_activity'])
    .filter(row => row.payload.contentHash === contentHash).toArray()).map(row => activityKey(row.payload)));
  for (let index = 0; index < count; index++) {
    const page = count > 1 ? { index, count } : undefined;
    const key = activityKey({ contentHash, page });
    if (pages.has(key) && !(markSubmission && index === 0)) continue;
    const slice = all.slice(index * activityPageSize, (index + 1) * activityPageSize);
    const items = await Dexie.waitFor(Promise.all(slice.map(async ({ material, question }) => ({
      rootId: await syncReference(material.rootId), questionId: await syncReference(question.id), slots: questionSlots(question),
    }))));
    await appendSyncEvent(profileId, { type: 'growth_activity', payload: {
      contentHash, skill: lesson.skill, mode: lesson.mode ?? 'practice', items, ...(page && { page }),
    } });
    pages.add(key);
  }
}

const activityKey = (value: { contentHash: string; page?: { index: number } }) =>
  value.contentHash + '/' + (value.page?.index ?? 0);

function taskSyncEvents(session: Session, saved: Attempt, item: ReturnType<typeof questions>[number]): NewEvent[] {
  const id = session.id, scoringHash = saved.scoringHash ?? session.ruleHashes?.scoring;
  return [
    { type: 'completion', payload: {
      recordId: saved.syncRecordId ?? saved.id, sessionId: session.syncSessionId ?? id, questionId: saved.questionId, rootId: saved.rootId,
      goalId: session.lesson.goalId, skill: session.lesson.skill, level: session.lesson.targetLevel,
      mode: session.lesson.mode === 'check' ? 'check' : 'practice', contentHash: session.contentHash,
      ...(scoringHash ? { scoringHash } : {}), correct: saved.correct,
      assistance: { hintLevel: saved.assistance.hintLevel, dictionaryUsed: !!saved.assistance.dictionaryUsed,
        audioCompleted: !!saved.assistance.audioCompleted, playbackRequests: Math.min(syncPlaybackLimit, saved.assistance.playbackRequests ?? 0),
        ...(saved.assistance.teachingProvided ? { teachingProvided: true } : {}) },
    } },
    exposureSyncEvent(session, item),
  ];
}

// A peer can delete a summary while this device still has only an unsent draft.
// Check in the submission transaction, including the interval before local cleanup.
export async function syncedDraftWasRemoved(profileId: string, syncSessionId: string, questionIds: string[]) {
  if (!questionIds.length || (await settings.get('activeProfile'))?.value !== profileId) return false;
  const { merged: { deletedRecords } } = await readSyncSnapshot(profileId, db, ['deletion']);
  const reference = await practiceRecordIds(syncSessionId, questionIds);
  return questionIds.every(id => deletedRecords.has(reference(id)));
}

async function submissionReference(session: Session, items: ReturnType<typeof questions>, deletedRecords: ReadonlySet<string>) {
  const reference = await practiceRecordIds(session.syncSessionId ?? session.id, items.map(({ question }) => question.id));
  return deletedRecords.size && items.some(({ question }) => deletedRecords.has(reference(question.id))) ? undefined : reference;
}

// Match the submission transaction, including restored aliases and bounded record IDs.
export async function withSubmissionState(profileId: string, rows: Session[], deleted?: ReadonlySet<string>): Promise<Session[]> {
  const candidate = (row: Session) => row.profileId === profileId && row.status === 'active' && !row.recordsDeleted && row.lesson.mode !== 'check';
  if (!rows.some(candidate)) return rows;
  const records = deleted ?? (await readSyncSnapshot(profileId, db, ['deletion'])).merged.deletedRecords;
  if (!records.size) return rows;
  const projected = rows.slice();
  for (const [index, row] of rows.entries()) {
    if (candidate(row) && !await submissionReference(row, questions(row.lesson), records)) {
      projected[index] = { ...row, submissionBlocked: true };
    }
  }
  return projected;
}

// The editor retains its original submitted answers even after IndexedDB cleanup.
export async function readWorkspaceDeletion(session: Session, peer: Session | undefined, original: Attempt[]) {
  const { profileId } = session;
  const { merged: { deletedRecords } } = await readSyncSnapshot(profileId, db, ['deletion']);
  const rows = await withSubmissionState(profileId, peer ? [session, peer] : [session], deletedRecords);
  const blocked = new Set(rows.filter(row => row.submissionBlocked).map(row => row.id));
  const erasedAnswers = new Set<string>();
  if (deletedRecords.size && session.status === 'active') {
    const local = original.filter(row => row.profileId === profileId && row.sessionId === session.id);
    for (const item of await boundedAttempts(local)) {
      if (deletedRecords.has(item.syncRecordId ?? item.id)) erasedAnswers.add(item.questionId);
    }
  }
  return { blocked, erasedAnswers };
}

async function checkSubmission(session: Session, items: ReturnType<typeof questions>) {
  const { merged: { deletedRecords } } = await readSyncSnapshot(session.profileId, db, ['deletion']);
  const reference = await submissionReference(session, items, deletedRecords);
  if (!reference) throw new Error('RECORD_DELETED');
  return reference;
}

export async function submit(id: string, owner: string, answer: Answer) {
  return db.transaction('rw', sessions, settings, attempts, syncEvents, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.organization) throw new Error('CONFLICT');
    if (session.status === 'ended' || (session.lesson.mode === 'check' && !session.checkStartedAt)) throw new Error('CHECK_RESTRICTED');
    const all = questions(session.lesson);
    const reference = await checkSubmission(session, all);
    const { material, question } = all[session.position];
    if (session.lesson.skill === 'listening' && !session.assistance.audioCompleted) throw new Error('NO_AUDIO');
    const attemptId = `${id}:${question.id}`;
    const existing = await attempts.get(attemptId);
    if (existing) {
      if (JSON.stringify(existing.answer) !== JSON.stringify(answer)) throw new Error('CONFLICT');
      return existing;
    }
    const attempt: Attempt = {
      id: attemptId, ...(session.syncSessionId ? { syncRecordId: reference(question.id) } : {}), sessionId: id, profileId: session.profileId, questionId: question.id,
      rootId: material.rootId, answer, ...scoreForSession(session, question, answer), assistance: { ...session.assistance, ...(teachingSupport(session.lesson, material.rootId, session.assistance.teachingProvided) ? { teachingProvided: true } : {}) }, submittedAt: new Date().toISOString(),
    };
    await attempts.add(attempt);
    await settings.delete(draftChoiceKey(session.profileId, session.syncSessionId ?? id));
    if (session.position < all.length - 1) await practiceChanged(session);
    await sessions.update(id, { draft: answer, draftSavedAt: undefined, status: session.position === all.length - 1 ? 'completed' : 'active' });
    if (session.position === all.length - 1) {
      if (session.syncSessionId) await settings.delete(restoredEditKey(session.profileId, session.syncSessionId));
      const known = await exposureKeys(session.profileId, session.syncSessionId ?? id);
      for (const item of all) {
        const saved = await attempts.get(`${id}:${item.question.id}`);
        if (!saved) throw new Error('UNSAVED');
        for (const event of taskSyncEvents(session, saved, item)) {
          if (event.type === 'exposure') await captureExposure(session.profileId, event, saved.submittedAt, known);
          else await appendSyncEvent(session.profileId, event, db, { occurredAt: saved.submittedAt });
        }
      }
      await captureActivity(session);
    }
    return attempt;
  });
}

export async function advance(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, syncClocks, attempts, async () => {
    const session = await owned(id, owner);
    if (session.lesson.organization) throw new Error('CONFLICT');
    if (session.status === 'ended' || (session.lesson.mode === 'check' && !session.checkStartedAt)) throw new Error('CHECK_RESTRICTED');
    const all = questions(session.lesson);
    if (!await attempts.get(`${id}:${all[session.position].question.id}`)) throw new Error('UNSAVED');
    if (session.position < all.length - 1) {
      const sameAudio = session.lesson.skill === 'listening' && all[session.position].material.id === all[session.position + 1].material.id && session.assistance.audioCompleted;
      const sameMaterial = all[session.position].material.id === all[session.position + 1].material.id;
      const taught = teachingSupport(session.lesson, all[session.position].material.rootId, session.assistance.teachingProvided);
      session.position += 1; session.draft = undefined; session.assistance = { hintLevel: 0, ...(sameMaterial && taught ? { teachingProvided: true } : {}), ...(sameAudio ? { audioCompleted: true, playbackRequests: 0 } : {}) };
      await practiceChanged(session);
      await sessions.put(session);
    }
    return session;
  });
}

export async function saveSelfAssessment(id: string, owner: string, questionId: string, value: unknown) {
  return db.transaction('rw', sessions, settings, attempts, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode) throw new Error('CONFLICT');
    const selected = questions(session.lesson).find(item => item.question.id === questionId)?.question;
    if (!selected) throw new Error('CONFLICT');
    const selfAssessment = validateSelfAssessment(selected, value);
    const attempt = await attempts.get(`${id}:${questionId}`);
    if (!attempt || attempt.profileId !== session.profileId || attempt.correct !== null) throw new Error('UNSAVED');
    await attempts.update(attempt.id, { selfAssessment });
    return { ...attempt, selfAssessment };
  });
}

export async function savePracticeGrades(id: string, owner: string, grades: { attemptId: string; expected?: string; grade: SavedGrade; source?:Pick<Attempt,'questionId'|'answer'> }[], signal?: AbortSignal) {
  return db.transaction('rw', sessions, settings, attempts, async () => {
    signal?.throwIfAborted();
    const session = await owned(id, owner);
    if (session.lesson.mode || session.status !== 'completed') throw new Error('CONFLICT');
    const { byId: items } = indexedQuestions(session.lesson);
    const updated: Attempt[] = [];
    for (const { attemptId, expected, grade: value, source } of grades) {
      const attempt = await attempts.get(attemptId);
      const question = attempt && items.get(attempt.questionId)?.question;
      const grade = savedGradeSchema.parse(value);
      if (!attempt || attempt.profileId !== session.profileId || attempt.sessionId !== id || attempt.correct !== null
        || !question || !('criteria' in question) || question.criteria.length !== grade.criteria.length
        || source && (attempt.questionId!==source.questionId || JSON.stringify(attempt.answer)!==JSON.stringify(source.answer))
        || attempt.aiGrade?.gradedAt !== expected) throw new Error('CONFLICT');
      validateAnswer(question, attempt.answer);
      signal?.throwIfAborted();
      await attempts.update(attempt.id, { aiGrade: grade });
      updated.push({ ...attempt, aiGrade: grade });
    }
    signal?.throwIfAborted();
    return updated;
  });
}

type SetupEdit = { before: Preferences; skip: boolean; language: boolean };

export async function savePreferences(profileId: string, value: unknown, locale: string, followBrowser = false, edit?: SetupEdit) {
  const next = preferencesSchema.parse(value);
  const language = localeSchema.safeParse(locale);
  if (!language.success) throw new Error('INVALID_LOCALE');
  return db.transaction('rw', profiles, settings, syncEvents, syncClocks, async () => {
    const profile = await profiles.get(profileId);
    if (!profile) throw new Error('NOT_FOUND');
    let preferences = next;
    if (edit) {
      const active = await settings.get('activeProfile');
      if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
      // Merge only edited fields. Another tab may have finished setup or saved a different level.
      const { before, skip } = edit;
      const { merged } = await readSyncSnapshot(profileId, db, ['preferences']);
      const current = merged.preferences?.payload ?? profile.preferences ?? before;
      preferences = preferencesSchema.parse({
        ...current,
        purpose: skip && before.step === 1 || next.purpose !== before.purpose ? next.purpose : current.purpose,
        interests: skip && before.step === 2 || canonicalJson(next.interests) !== canonicalJson(before.interests) ? next.interests : current.interests,
        reading: skip && before.step === 3 || next.reading !== before.reading ? next.reading : current.reading,
        listening: skip && before.step === 3 || next.listening !== before.listening ? next.listening : current.listening,
        completed: current.completed || next.completed,
        step: !next.completed && (current.completed || current.step > before.step && current.step <= 3) ? current.step : next.step,
      });
    }
    await profiles.update(profileId, { preferences });
    await appendSyncEvent(profileId, { type: 'preferences', payload: preferences });
    if (!edit || edit.language) await saveLanguage(profileId, followBrowser ? 'browser' : language.data);
    return preferences;
  });
}

export async function saveSetting(profileId: string, key: string, value: string) {
  const payload = syncSettingSchema.parse({ key, value });
  await db.transaction('rw', profiles, settings, syncEvents, syncClocks, async () => {
    if (!await profiles.get(profileId)) throw new Error('NOT_FOUND');
    if (key === 'locale') await settings.delete(`profile:${profileId}:followBrowser`);
    await settings.put({ key: `profile:${profileId}:${key}`, value });
    await appendSyncEvent(profileId, { type: 'setting', payload });
  });
}

// The browser preference is local to this device and profile. Only an explicit
// language choice belongs in the existing cross-device locale setting.
export async function saveLanguage(profileId: string, value: string) {
  if (value !== 'browser') return saveSetting(profileId, 'locale', value);
  await db.transaction('rw', profiles, settings, async () => {
    if (!await profiles.get(profileId)) throw new Error('NOT_FOUND');
    await settings.put({ key: `profile:${profileId}:followBrowser`, value: '1' });
  });
}

// Avoid deserializing tree drafts, writing state and unrelated sync metadata.
const preferenceKeys = syncSettingSchema.options.flatMap<string>(({ shape: { key } }) =>
  'options' in key ? key.options : [...key.values]);

// Apply received preferences without emitting events or switching the active profile.
export async function projectPreferences(profileId: string) {
  return db.transaction('rw', profiles, settings, syncEvents, async () => {
    const profile = await profiles.get(profileId);
    if (!profile) throw new Error('NOT_FOUND');
    const { merged } = await readSyncSnapshot(profileId, db, ['preferences', 'setting']);
    const preferences = merged.preferences?.payload ?? profile.preferences;
    if (merged.preferences && canonicalJson(preferences) !== canonicalJson(profile.preferences ? preferencesSchema.parse(profile.preferences) : null)) await profiles.update(profileId, { preferences });
    const values = new Map<string, string>();
    const prefix = `profile:${profileId}:`;
    const rows = (await settings.bulkGet([...preferenceKeys, 'followBrowser'].map(key => prefix + key))).filter(row => row !== undefined);
    const stored = new Map(rows.map(row => [row.key, row.value]));
    for (const row of rows) {
      const key = row.key.slice(prefix.length);
      if (syncSettingSchema.safeParse({ key, value: row.value }).success) values.set(key, row.value);
    }
    for (const { payload } of merged.settings.values()) {
      values.set(payload.key, payload.value);
      const key = `profile:${profileId}:${payload.key}`;
      if (stored.get(key) !== payload.value) await settings.put({ key, value: payload.value });
    }
    return { preferences, values, followBrowser: stored.get(prefix + 'followBrowser') === '1' || !values.has('locale') };
  });
}

// Capture originals once before remote projection or backup cloning.
export async function bootstrapSyncEvents(profileId: string) {
  await migrateLookupHistory(profileId);
  return db.transaction('rw', [profiles, sessions, attempts, exposures, memories, settings, syncEvents, syncClocks], async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const marker = `profile:${profileId}:syncBootstrap`;
    await migrateTreePresets(profileId);
    const bootstrapped = await settings.get(marker);
    if (bootstrapped?.value === '2') return;
    // Upgrade old profiles without rewriting sealed completion events or
    // replaying other bootstrap operations (notably deleted preferences).
    const localSessions = await sessions.where('profileId').equals(profileId).toArray();
    const { events, merged } = await readSyncSnapshot(profileId, db, bootstrapped ? ['completion', 'deletion', 'growth_activity'] : undefined);
    const recorded = new Set(events.filter(row => row.type === 'growth_activity').map(row => activityKey(row.payload)));
    if (bootstrapped) {
      const known = new Set(merged.completions.map(row => row.payload.contentHash));
      for (const session of localSessions) if (session.status === 'completed' && known.has(session.contentHash))
        await captureActivity(session, recorded);
      await settings.put({ key: marker, value: '2' });
      return;
    }
    const profile = await profiles.get(profileId);
    const existingIds = new Map(events.map(event => [event.id, event]));
    // A legacy summary can lack metadata available in the restored lesson.
    // Compare inferred support only during capture. Never rewrite a sealed event.
    const lessons = new Map(localSessions.map(session => [session.contentHash, session.lesson]));
    const completionKeys = new Map<string, Set<string | undefined>>();
    function captured({ scoringHash, ...payload }: Extract<NewEvent, { type: 'completion' }>['payload'], occurredAt?: string) {
      const lesson = lessons.get(payload.contentHash);
      if (lesson && !lesson.mode) payload.assistance = { ...payload.assistance,
        teachingProvided: teachingSupport(lesson, payload.rootId, payload.assistance.teachingProvided) };
      const key = canonicalJson([payload, occurredAt]);
      const hashes = completionKeys.get(key);
      if (hashes && (!scoringHash || hashes.has(undefined) || hashes.has(scoringHash))) return true;
      if (hashes) hashes.add(scoringHash);
      else completionKeys.set(key, new Set([scoringHash]));
      return false;
    }
    for (const event of merged.completions) captured(event.payload, event.occurredAt);
    const exposureKeys = new Set(merged.exposures.map(event => canonicalJson(event.payload)));
    async function queue(value: NewEvent, occurredAt?: string, id?: string) {
      const event = await Dexie.waitFor(boundedReferences(value));
      if (event.type === 'completion') {
        if (merged.deletedRecords.has(event.payload.recordId) || captured(event.payload, occurredAt)) return;
      } else if (event.type === 'exposure') {
        const key = canonicalJson(event.payload);
        if (merged.deletedExposures.has(event.payload.rootId) || merged.deletedContacts.has(exposureContactKey(event.payload)) || exposureKeys.has(key)) return;
        exposureKeys.add(key);
      } else if (event.type === 'saved_item' && merged.savedItems.has(event.payload.memoryId)) return;
      if (id && existingIds.has(id)) {
        const prior = existingIds.get(id)!;
        if (prior.type !== event.type || canonicalJson(prior.payload) !== canonicalJson(event.payload) || prior.occurredAt !== occurredAt) throw new Error('SYNC_EVENT_CONFLICT');
        return;
      }
      await appendSyncEvent(profileId, event, db, { id, occurredAt });
    }
    // Capture sessions and their answers in one consistent profile snapshot.
    const sessionById = new Map(localSessions.map(session => [session.id, session]));
    const answers = new Map((await attempts.where('profileId').equals(profileId).toArray()).map(attempt => [attempt.id, attempt]));
    for (const exposure of await exposures.where('profileId').equals(profileId).toArray()) {
      for (const contact of exposure.contacts ?? []) {
        const session = sessionById.get(contact.sessionId);
        if (!session || (session.lesson.mode === 'check' && !session.checkStartedAt)) continue;
        const item = questions(session.lesson).find(item => item.material.rootId === exposure.rootId && item.material.id === contact.materialId && item.question.id === contact.questionId);
        if (!item) continue;
        await queue({ type: 'exposure', payload: { sessionId: session.syncSessionId ?? session.id, rootId: exposure.rootId, materialId: contact.materialId, questionId: contact.questionId, variantGroup: contact.variantGroup } }, contact.firstSeenAt);
      }
    }
    for (const session of localSessions) {
      if (session.status !== 'completed') continue;
      const all = questions(savedLessonSchema.parse(session.lesson));
      if (!all.every(item => {
        const attempt = answers.get(`${session.id}:${item.question.id}`);
        return attempt?.sessionId === session.id && attempt.rootId === item.material.rootId || 'criteria' in item.question && session.workspace?.skipped?.includes(item.question.id);
      })) continue;
      for (const item of all) {
        const attempt = answers.get(`${session.id}:${item.question.id}`);
        if (!attempt) continue;
        for (const event of taskSyncEvents(session, attempt, item)) await queue(event, attempt.submittedAt);
      }
      if (all.some(item => answers.has(`${session.id}:${item.question.id}`))) await captureActivity(session, recorded);
    }
    for (const memory of await memories.where('profileId').equals(profileId).toArray()) {
      await queue({ type: 'saved_item', payload: { memoryId: memory.memoryId, saved: true } }, memory.savedAt);
    }
    if (profile?.preferences && !merged.preferences) await queue({ type: 'preferences', payload: preferencesSchema.parse(profile.preferences) });
    const prefix = `profile:${profileId}:`;
    for (const row of await settings.where('key').startsWith(prefix).toArray()) {
      const key = row.key.slice(prefix.length);
      const parsed = syncSettingSchema.safeParse({ key, value: row.value });
      if (parsed.success && key !== 'aiKeys' && !merged.settings.has(key)) await queue({ type: 'setting', payload: parsed.data });
    }
    await settings.put({ key: marker, value: '2' });
  });
}


export async function saveWorkspaceDraft(id: string, owner: string, questionId: string, answer: Answer, onSaved?: (workspace: Workspace) => void) {
  const saved = await db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.status !== 'active' || session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CONFLICT');
    const item = questions(session.lesson).find(item => item.question.id === questionId);
    if (!item) throw new Error('INVALID_ANSWER');
    validateAnswer(item.question, answer, true);
    const workspace = session.workspace ?? { drafts: {}, assistance: {} };
    if (JSON.stringify(workspace.drafts[questionId]) === JSON.stringify(answer)) return workspace;
    const slots = questionSlots(item.question);
    const previous = workspace.drafts[questionId] ?? (session.draft !== undefined && questions(session.lesson)[session.position].question.id === questionId ? session.draft : undefined);
    const changes = draftChanges(slots, previous, answer);
    await markRestoredEdit(session, 'drafts', questionId, slots > 1 ? changes : undefined);
    workspace.drafts[questionId] = answer;
    await practiceChanged(session, questionId, changes);
    await sessions.update(id, { workspace, draftSavedAt: new Date().toISOString() });
    return workspace;
  });
  onSaved?.(saved);
}

export async function skipWorkspaceQuestion(id: string, owner: string, questionId: string, skipped: boolean, onSaved?: (workspace: Workspace) => void) {
  const saved = await db.transaction('rw', sessions, settings, syncClocks, attempts, async () => {
    const session = await owned(id, owner);
    if (session.status !== 'active' || session.lesson.mode === 'check') throw new Error('CONFLICT');
    const item = questions(session.lesson).find(item => item.question.id === questionId);
    if (!item || !('criteria' in item.question) || await attempts.get(`${id}:${questionId}`)) throw new Error('INVALID_ANSWER');
    const workspace = session.workspace ?? { drafts: {}, assistance: {} }, ids = new Set(workspace.skipped);
    if (ids.has(questionId) === skipped) return workspace;
    await markRestoredEdit(session, 'skipped', questionId);
    if (skipped) ids.add(questionId); else ids.delete(questionId);
    if (ids.size) workspace.skipped = [...ids]; else delete workspace.skipped;
    await practiceChanged(session);
    await sessions.update(id, { workspace, draftSavedAt: new Date().toISOString() });
    return workspace;
  });
  onSaved?.(saved);
}

export async function selectWorkspaceQuestion(id: string, owner: string, questionId: string, exposeReading = false) {
  const tables = exposeReading ? [sessions, settings, syncClocks, exposures, syncEvents] : [sessions, settings, syncClocks];
  return db.transaction('rw', tables, async () => {
    const session = await owned(id, owner), all = questions(session.lesson);
    if (session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CHECK_RESTRICTED');
    const target = all.find(item => item.question.id === questionId);
    if (!target) throw new Error('INVALID_ANSWER');
    const previous = all[session.position].material;
    const workspace = session.workspace ?? { drafts: {}, assistance: {} };
    const currentQuestion = all[session.position].question.id, previousSelection = workspace.selected ?? currentQuestion;
    if (session.draft !== undefined) { workspace.drafts[currentQuestion] ??= session.draft; delete session.draft; }
    workspace.assistance[previous.id] = session.assistance; workspace.selected = questionId;
    if (previous.id !== target.material.id) {
      session.position = all.findIndex(item => item.material.id === target.material.id);
      session.assistance = { ...(!workspace.assistance[target.material.id] && !session.lesson.mode && target.material.id === session.lesson.materials[0].id ? { teachingProvided: true } : {}), ...workspaceAssistance(session.lesson, workspace, target.material) };
    }
    session.workspace = workspace;
    if (previousSelection !== questionId) await practiceChanged(session);
    // Never commit a reading jump if the corresponding exposure cannot be saved.
    if (exposeReading && session.lesson.skill === 'reading') await writeExposure(session);
    await sessions.put(session);
    return session;
  });
}

export async function submitWorkspace(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, attempts, syncEvents, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.status === 'ended' || session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CHECK_RESTRICTED');
    const { items: all, byId } = indexedQuestions(session.lesson);
    const reference = await checkSubmission(session, all);
    const workspace: Workspace = session.workspace ?? { drafts: {}, assistance: {} };
    workspace.assistance[all[session.position].material.id] = session.assistance;
    const skipped = new Set(workspace.skipped);
    const previous = await attempts.bulkGet(all.map(item => id + ':' + item.question.id));
    // A single submission has no ordering between newly scored answers.
    const submittedAt = new Date().toISOString();
    const saved: Attempt[] = [], pending: Attempt[] = [];
    for (const [index, item] of all.entries()) {
      const recordId = `${id}:${item.question.id}`, existing = previous[index];
      if (skipped.has(item.question.id)) { if (existing) throw new Error('CONFLICT'); continue; }
      const answer = workspace.drafts[item.question.id] ?? existing?.answer ?? (all[session.position].question.id === item.question.id ? session.draft : undefined);
      if (answer === undefined) throw new Error('UNSAVED');
      workspace.drafts[item.question.id] = answer;
      if (existing) {
        if (JSON.stringify(existing.answer) !== JSON.stringify(answer)) throw new Error('CONFLICT');
        saved.push(existing); continue;
      }
      const support = workspaceAssistance(session.lesson, workspace, item.material);
      const shared = session.localHints?.[item.material.id]?.shared;
      const assistance = shared === undefined ? support : { ...support,
        hintLevel: Math.max(shared, shownHintLevel(session, item.material.id, item.question.id)) };
      if (session.lesson.skill === 'listening' && !assistance.audioCompleted) throw Object.assign(new Error('NO_AUDIO'), { questionId: item.question.id });
      const attempt: Attempt = { id: recordId, ...(session.syncSessionId ? { syncRecordId: reference(item.question.id) } : {}), sessionId: id, profileId: session.profileId,
        questionId: item.question.id, rootId: item.material.rootId, answer, ...scoreForSession(session, item.question, answer), assistance, submittedAt };
      pending.push(attempt);
      saved.push(attempt);
    }
    if (pending.length) await attempts.bulkAdd(pending);
    if (session.status !== 'completed' && saved.length) {
      const known = await exposureKeys(session.profileId, session.syncSessionId ?? id);
      for (const record of saved) for (const event of taskSyncEvents(session, record, byId.get(record.questionId)!)) {
        if (event.type === 'exposure') await captureExposure(session.profileId, event, record.submittedAt, known);
        else await appendSyncEvent(session.profileId, event, db, { occurredAt: record.submittedAt });
      }
      await captureActivity(session);
    }
    if (!saved.length) await practiceChanged(session);
    await settings.delete(draftChoiceKey(session.profileId, session.syncSessionId ?? id));
    if (session.syncSessionId) await settings.delete(restoredEditKey(session.profileId, session.syncSessionId));
    session.status = 'completed'; session.workspace = workspace; delete session.draftSavedAt; delete session.localHints;
    if (session.lesson.mode === 'check') session.checkEndedAt ??= new Date().toISOString();
    await sessions.put(session);
    return { session, attempts: saved };
  });
}
