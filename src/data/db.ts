import { sameAudio, validateWorkspace, workspaceAssistance, type Workspace } from '../shared/practiceWorkspace';
import { localeSchema } from '../shared/locale';
import { validateReadingAnnotations, type ReadingAnnotation } from '../shared/readingAnnotations';
import { communityLessonReady } from './communityInstall';
import { preferencesSchema, type Preferences } from '../shared/preferences';
import { exposureSchema, type Exposure } from '../shared/exposure';
import { appendSyncEvent, boundedReferences, readSyncEvents, readSyncSnapshot, syncReference, type NewEvent } from './sync';
import { questionSlots } from '../shared/practiceQuantity';
import { migrateLookupHistory } from './lookupHistory';
import { migrateTreePresets } from './treePreferences';
import { activityPageSize, canonicalJson, exposureContactKey, syncPlaybackLimit, syncSettingSchema } from '../shared/sync';
import Dexie, { type Table } from 'dexie';
import { teachingSupport, lessonSchema, savedLessonSchema, questions, score, validateAnswer, validateSelfAssessment, type Answer, type Lesson, type Question, type SelfAssessment } from '../shared/content';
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
  recordsDeleted?: true; position: number; status: 'active' | 'completed' | 'ended'; startedAt: string;
  checkStartedAt?: string; checkEndedAt?: string; checkDeviceId?: string; checkGroupId?: string;
  practiceGroupId?: string;
  workspace?: Workspace;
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
// Provider keys stay sealed in their own tables; workspace backups never enumerate them.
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
// Web Locks allow immediate handoff; the 15s lease protects fallback sessions.
const LEASE_MS = 15_000;
export const sessionLockName = (id: string) => `lingfern-session:${id}`;

export async function sessionInUse() {
  // A suspended tab can keep its Web Lock after the heartbeat lease expires.
  const snapshot = typeof navigator !== 'undefined' ? await navigator.locks?.query?.() : undefined;
  const held = new Set(snapshot?.held?.map(lock => lock.name));
  const now = Date.now();
  return (session: Session) => held.has(sessionLockName(session.id)) || !!session.owner && session.leaseUntil > now;
}

export async function whenLearningIdle(activate: () => boolean): Promise<boolean> {
  const isBusy = await sessionInUse();
  return db.transaction('r', sessions, async () => {
    const busy = await sessions.where('status').equals('active').filter(session => !session.recordsDeleted && isBusy(session)).first();
    return !busy && activate();
  });
}

// Keep the installation ID across account/profile changes; never import or sync it.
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

async function prepareSession(raw: unknown, profileId: string): Promise<Session> {
  const lesson = lessonSchema.parse(raw);
  if (lesson.materials.some(material => material.communityPackageId && material.communityPackageId !== lesson.communityPackageId)) {
    if (!await communityLessonReady(lesson, profileId)) throw new Error('MISSING_MEDIA');
  }
  const digest = async (value: unknown) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))), b => b.toString(16).padStart(2, '0')).join('');
  const [contentHash, entries] = await Promise.all([
    digest(lesson), Promise.all(questions(lesson).map(async item => [item.question.id, await digest(item)] as const)),
  ]);
  const itemHashes = Object.fromEntries(entries);
  const session: Session = {
    id: crypto.randomUUID(), profileId, lesson, contentHash, itemHashes,
    ruleHashes: { scoring: __LINGFERN_RULE_HASHES__.scoring, ...(lesson.generation ? { generator: __LINGFERN_RULE_HASHES__.generator } : {}) },
    ...(lesson.mode === 'check' ? { checkDeviceId: await checkDeviceId() } : {}),
    position: 0, status: 'active', startedAt: new Date().toISOString(), assistance: { hintLevel: 0, ...(!lesson.mode ? { teachingProvided: true } : {}) }, leaseUntil: 0,
  };
  return session;
}

// Wake the normal sync coordinator for edits, never for lease renewals.
// Snapshot serialization runs after the save transaction, not on each keystroke.
async function practiceChanged(session: Session) {
  if (session.lesson.mode === 'check' || session.status !== 'active') return;
  const profileId = session.profileId;
  if (!await settings.get(`profile:${profileId}:syncConsent`)) return;
  const clock = await syncClocks.get(profileId);
  if (clock?.deleted) throw new Error('PROFILE_DELETED');
  await syncClocks.put({ profileId, deviceId: crypto.randomUUID(), counter: 0, logicalProfileId: profileId,
    ...clock, localRevision: (clock?.localRevision ?? 0) + 1 });
}

async function addSession(session: Session) {
  if ((await syncClocks.get(session.profileId))?.deleted) throw new Error('PROFILE_DELETED');
  if (session.lesson.generation) {
    const previous = await sessions.where('[profileId+lesson.id]').equals([session.profileId, session.lesson.id])
      .filter(item => item.lesson.mode === session.lesson.mode).first();
    if (previous) throw new Error('VARIANT_ALREADY_SAVED');
  }
  await sessions.add(session);
  await practiceChanged(session);
}

export async function createSession(raw: unknown, profileId = 'local-guest') {
  const session = await prepareSession(raw, profileId);
  await db.transaction('rw', sessions, settings, syncClocks, () => addSession(session));
  return session;
}

// Replays can reuse a lesson. Reopening a session must preserve submitted and in-progress
// answers.
export async function practiceFromHistory(lesson: Lesson, profileId: string) {
  if (lesson.mode === 'check') throw new Error('CHECK_RESTRICTED');
  const session = await prepareSession(lesson, profileId);
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    if ((await settings.get('activeProfile'))?.value !== profileId || (await syncClocks.get(profileId))?.deleted)
      throw new Error('PROFILE_CHANGED');
    const existing = await sessions.where('status').equals('active').filter(row =>
      row.profileId === profileId && row.contentHash === session.contentHash && !row.recordsDeleted && !row.practiceGroupId).first();
    if (existing) return existing;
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

export async function claimSession(id: string, owner: string, now = Date.now(), profileId?: string, holdsWebLock = false) {
  return db.transaction('rw', sessions, settings, async () => {
    const session = await sessions.get(id);
    if (!session) throw new Error('NOT_FOUND');
    if (profileId && session.profileId !== profileId) throw new Error('NOT_FOUND');
    if (session.recordsDeleted) return session;
    await assertCheckDevice(session);
    if (session.owner && session.owner !== owner && session.leaseUntil > now && !(holdsWebLock && session.lockMode === 'web-lock')) throw new Error('BUSY');
    const lockMode = session.owner === owner ? session.lockMode : holdsWebLock ? 'web-lock' : undefined;
    const leaseUntil = Math.max(session.owner === owner ? session.leaseUntil : 0, now + LEASE_MS);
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
  if (session.workspace) validateWorkspace(session.lesson, session.workspace);
  const now = Date.now();
  // Renew a suspended tab only if it still owns the session.
  if (session.leaseUntil <= now) {
    session.leaseUntil = now + LEASE_MS;
    await sessions.update(id, { leaseUntil: session.leaseUntil });
  }
  return session;
}

export async function saveReadingAnnotation(id: string, owner: string, annotation: ReadingAnnotation) {
  return db.transaction('rw', sessions, settings, async () => {
    const session = await owned(id, owner);
    const next = validateReadingAnnotations(session.lesson, [...(session.readingAnnotations ?? []).filter(item => item.materialId !== annotation.materialId), annotation]);
    await sessions.update(id, { readingAnnotations: next });
    return next;
  });
}

async function writeExposure(session: Session) {
  if (session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CHECK_NOT_STARTED');
  const { material, question } = questions(session.lesson)[session.position];
  const previous = await exposures.get([session.profileId, material.rootId]);
  const now = new Date().toISOString();
  const contacts = [...(previous?.contacts ?? [])];
  const index = contacts.findIndex(contact => contact.sessionId === session.id && contact.questionId === question.id);
  const old = contacts[index];
  const contact = { sessionId: session.id, materialId: material.id, questionId: question.id,
    variantGroup: 'variantGroup' in question && question.variantGroup ? question.variantGroup : question.id,
    firstSeenAt: old && old.firstSeenAt < now ? old.firstSeenAt : now,
    lastSeenAt: old && old.lastSeenAt > now ? old.lastSeenAt : now };
  if (index === -1) contacts.push(contact); else contacts[index] = contact;
  await exposures.put(exposureSchema.parse({ profileId: session.profileId, rootId: material.rootId,
    firstSeenAt: previous && previous.firstSeenAt < now ? previous.firstSeenAt : now,
    lastSeenAt: previous && (previous.lastSeenAt ?? previous.firstSeenAt) > now ? (previous.lastSeenAt ?? previous.firstSeenAt) : now, contacts }));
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
    const { merged: synced } = await readSyncSnapshot(session.profileId);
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
    validateAnswer(questions(session.lesson)[session.position].question, answer, true);
    if (JSON.stringify(session.draft) === JSON.stringify(answer)) return;
    await practiceChanged(session);
    await sessions.update(id, { draft: answer, draftSavedAt: new Date().toISOString() });
  });
}

export async function revealHint(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.mode) throw new Error('CHECK_RESTRICTED');
    if (session.lesson.organization === 'material-v1' ? !questions(session.lesson)[session.position].material.questions.some(question => question.hints?.length) : !questions(session.lesson)[session.position].question.hints?.length) return session.assistance;
    const assistance = { ...session.assistance, hintLevel: Math.min(3, session.assistance.hintLevel + 1) };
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

async function captureExposure(profileId: string, event: Extract<NewEvent, { type: 'exposure' }>, occurredAt: string) {
  const bounded = await Dexie.waitFor(boundedReferences(event));
  const existing = await readSyncEvents(profileId, db, ['exposure']);
  if (existing.some(prior => prior.type === 'exposure' && canonicalJson(prior.payload) === canonicalJson(bounded.payload))) return;
  await appendSyncEvent(profileId, bounded, db, { occurredAt });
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
  const pages = recorded ?? new Set((await syncEvents.where('[profileId+type]').equals([profileId, 'growth_activity'])
    .filter(row => row.payload.contentHash === contentHash).toArray()).map(row => activityKey(row.payload)));
  for (let index = 0; index < count; index++) {
    const page = count > 1 ? { index, count } : undefined;
    const key = activityKey({ contentHash, page });
    if (pages.has(key)) continue;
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

export async function submit(id: string, owner: string, answer: Answer) {
  return db.transaction('rw', sessions, settings, attempts, syncEvents, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.lesson.organization) throw new Error('CONFLICT');
    if (session.status === 'ended' || (session.lesson.mode === 'check' && !session.checkStartedAt)) throw new Error('CHECK_RESTRICTED');
    const all = questions(session.lesson);
    const { material, question } = all[session.position];
    if (session.lesson.skill === 'listening' && !session.assistance.audioCompleted) throw new Error('NO_AUDIO');
    const attemptId = `${id}:${question.id}`;
    const existing = await attempts.get(attemptId);
    if (existing) {
      if (JSON.stringify(existing.answer) !== JSON.stringify(answer)) throw new Error('CONFLICT');
      return existing;
    }
    const attempt: Attempt = {
      id: attemptId, ...(session.syncSessionId ? { syncRecordId: `${session.syncSessionId}:${question.id}` } : {}), sessionId: id, profileId: session.profileId, questionId: question.id,
      rootId: material.rootId, answer, ...scoreForSession(session, question, answer), assistance: { ...session.assistance, ...(teachingSupport(session.lesson, material.rootId, session.assistance.teachingProvided) ? { teachingProvided: true } : {}) }, submittedAt: new Date().toISOString(),
    };
    await attempts.add(attempt);
    if (session.position < all.length - 1) await practiceChanged(session);
    await sessions.update(id, { draft: answer, draftSavedAt: undefined, status: session.position === all.length - 1 ? 'completed' : 'active' });
    if (session.position === all.length - 1) {
      for (const item of all) {
        const saved = await attempts.get(`${id}:${item.question.id}`);
        if (!saved) throw new Error('UNSAVED');
        for (const event of taskSyncEvents(session, saved, item)) {
          if (event.type === 'exposure') await captureExposure(session.profileId, event, saved.submittedAt);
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
    const items = new Map(questions(session.lesson).map(item => [item.question.id, item.question]));
    const updated: Attempt[] = [];
    for (const { attemptId, expected, grade: value, source } of grades) {
      const attempt = await attempts.get(attemptId);
      const question = attempt && items.get(attempt.questionId);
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

export async function savePreferences(profileId: string, value: unknown, locale: string, followBrowser = false) {
  const preferences = preferencesSchema.parse(value);
  const language = localeSchema.safeParse(locale);
  if (!language.success) throw new Error('INVALID_LOCALE');
  await db.transaction('rw', profiles, settings, syncEvents, syncClocks, async () => {
    if (!await profiles.get(profileId)) throw new Error('NOT_FOUND');
    await profiles.update(profileId, { preferences });
    await appendSyncEvent(profileId, { type: 'preferences', payload: preferences });
    await saveLanguage(profileId, followBrowser ? 'browser' : language.data);
  });
  return preferences;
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
    const completionKeys = new Set(merged.completions.map(event => canonicalJson([event.payload, event.occurredAt])));
    const exposureKeys = new Set(merged.exposures.map(event => canonicalJson(event.payload)));
    async function queue(value: NewEvent, occurredAt?: string, id?: string) {
      const event = await Dexie.waitFor(boundedReferences(value));
      if (event.type === 'completion') {
        const key = canonicalJson([event.payload, occurredAt]);
        if (merged.deletedRecords.has(event.payload.recordId) || completionKeys.has(key)) return;
        completionKeys.add(key);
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


export async function saveWorkspaceDraft(id: string, owner: string, questionId: string, answer: Answer) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.status !== 'active' || session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CONFLICT');
    const item = questions(session.lesson).find(item => item.question.id === questionId);
    if (!item) throw new Error('INVALID_ANSWER');
    validateAnswer(item.question, answer, true);
    const workspace = session.workspace ?? { drafts: {}, assistance: {} };
    if (JSON.stringify(workspace.drafts[questionId]) === JSON.stringify(answer)) return;
    workspace.drafts[questionId] = answer;
    await practiceChanged(session);
    await sessions.update(id, { workspace, draftSavedAt: new Date().toISOString() });
  });
}

export async function skipWorkspaceQuestion(id: string, owner: string, questionId: string, skipped: boolean) {
  return db.transaction('rw', sessions, settings, syncClocks, attempts, async () => {
    const session = await owned(id, owner);
    if (session.status !== 'active' || session.lesson.mode === 'check') throw new Error('CONFLICT');
    const item = questions(session.lesson).find(item => item.question.id === questionId);
    if (!item || !('criteria' in item.question) || await attempts.get(`${id}:${questionId}`)) throw new Error('INVALID_ANSWER');
    const workspace = session.workspace ?? { drafts: {}, assistance: {} }, ids = new Set(workspace.skipped);
    if (ids.has(questionId) === skipped) return;
    if (skipped) ids.add(questionId); else ids.delete(questionId);
    if (ids.size) workspace.skipped = [...ids]; else delete workspace.skipped;
    await practiceChanged(session);
    await sessions.update(id, { workspace, draftSavedAt: new Date().toISOString() });
  });
}

export async function selectWorkspaceQuestion(id: string, owner: string, questionId: string) {
  return db.transaction('rw', sessions, settings, syncClocks, async () => {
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
    await sessions.put(session);
    return session;
  });
}

export async function submitWorkspace(id: string, owner: string) {
  return db.transaction('rw', sessions, settings, attempts, syncEvents, syncClocks, async () => {
    const session = await owned(id, owner);
    if (session.status === 'ended' || session.lesson.mode === 'check' && !session.checkStartedAt) throw new Error('CHECK_RESTRICTED');
    const all = questions(session.lesson), current = all[session.position].material;
    const workspace = validateWorkspace(session.lesson, session.workspace ?? { drafts: {}, assistance: {} });
    workspace.assistance[current.id] = session.assistance;
    const saved: Attempt[] = [];
    for (const item of all) {
      const recordId = `${id}:${item.question.id}`, existing = await attempts.get(recordId);
      if (workspace.skipped?.includes(item.question.id)) { if (existing) throw new Error('CONFLICT'); continue; }
      const answer = workspace.drafts[item.question.id] ?? existing?.answer ?? (all[session.position].question.id === item.question.id ? session.draft : undefined);
      if (answer === undefined) throw new Error('UNSAVED');
      workspace.drafts[item.question.id] = answer;
      if (existing) {
        if (JSON.stringify(existing.answer) !== JSON.stringify(answer)) throw new Error('CONFLICT');
        saved.push(existing); continue;
      }
      const assistance = workspaceAssistance(session.lesson, workspace, item.material);
      if (session.lesson.skill === 'listening' && !assistance.audioCompleted) throw new Error('NO_AUDIO');
      const attempt: Attempt = { id: recordId, ...(session.syncSessionId ? { syncRecordId: `${session.syncSessionId}:${item.question.id}` } : {}), sessionId: id, profileId: session.profileId,
        questionId: item.question.id, rootId: item.material.rootId, answer, ...scoreForSession(session, item.question, answer), assistance, submittedAt: new Date().toISOString() };
      await attempts.add(attempt); saved.push(attempt);
    }
    if (session.status !== 'completed') for (const record of saved) for (const event of taskSyncEvents(session, record, all.find(item => item.question.id === record.questionId)!)) {
      if (event.type === 'exposure') await captureExposure(session.profileId, event, record.submittedAt);
      else await appendSyncEvent(session.profileId, event, db, { occurredAt: record.submittedAt });
    }
    if (session.status !== 'completed' && saved.length) await captureActivity(session);
    if (!saved.length) await practiceChanged(session);
    session.status = 'completed'; session.workspace = workspace; delete session.draftSavedAt;
    if (session.lesson.mode === 'check') session.checkEndedAt ??= new Date().toISOString();
    await sessions.put(session);
    return { session, attempts: saved };
  });
}
