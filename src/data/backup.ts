import { graphemePrefix } from '../shared/graphemes';
import { sha256Hex as sha256 } from '../shared/digest';
import { savedGradeSchema } from '../shared/aiGrading';
import { compareSyncCounters, maxSyncCounter, syncCounterSchema } from '../shared/syncCounter';
import { assistanceSchema, indexedQuestions, questionSlots, workspaceSchema, validateWorkspace } from '../shared/practiceWorkspace';
import { readingAnnotationsSchema, validateReadingAnnotations } from '../shared/readingAnnotations';
import { partialDraftKey, purgeDeletedRecords } from './deletion';
import { recordSkips, skipSources } from './practiceSkips';
import { learningAnswers, type CompletionSummary } from './progress';
import { preferencesSchema, type Preferences } from '../shared/preferences';
import { exposureSchema, type Exposure } from '../shared/exposure';
import { zipSync, type Zippable } from 'fflate';
import Dexie from 'dexie';
import { unpackZip } from './zip';
import { z } from 'zod';
import { questions, savedLessonSchema, ruleHashesSchema, validateAnswer, selfAssessmentSchema, validateSelfAssessment } from '../shared/content';
import { attempts, bootstrapSyncEvents, db, draftChoiceKey, exposures, feedbackNotes, maxBookmarkIdLength, memories, parseDraftChoices, parseRestoredEdits, practiceBaseKey, practiceBasePattern, profiles, reconcileHintLevels, restoredEditKey, sessions, settings, type ArchivedChoice, type Attempt, type DraftChoice, type FeedbackNote, type Memory, type RestoredEdits, type Session } from './db';
import { syncReferenceLimit, syncSnapshot, isChatEvent, isGrowthEvent, syncBatchSchema, syncEventSchema, validateSyncBatch, canonicalJson, hasExtendedSyncCounter, hasTreeLookup, assertSyncObservation, legacyKeyEvent, type SyncEvent } from '../shared/sync';
import { profileIdSchema } from '../shared/repository';
import { syncAccountSchema } from '../shared/auth';
import { boundedAttempts, learningEventTypes, syncReference, type StoredEvent, type StoredBatch, type Clock } from './sync';
import { gutenbergNotice, gutenbergTerms, isGutenbergSource } from '../shared/sourceLicence';
import { writingDocumentLimit, writingVersionLimit, writingRevision, type WritingRevision } from '../shared/writing';
import { recoverableWritingBranches } from './writingBranches';

const currentNames = ['manifest.json', 'sessions.json', 'attempts.json', 'exposures.json', 'memories.json', 'feedbackNotes.json', 'syncEvents.json', 'syncBatches.json', 'syncClocks.json', 'syncConflicts.json'] as const;
const writingNames = ['writingDocuments.json', 'writingVersions.json'] as const;
const extendedNames = [...currentNames, ...writingNames] as const;
const licenceName = 'gutenberg-license.txt';
const recoveryName = 'recovery.json';
const optionalNames = [...extendedNames, licenceName, recoveryName] as const;
const MAX_LICENCE = 64 * 1024;
const MAX_ZIP = 32 * 1024 * 1024;
const MAX_UNPACKED = 64 * 1024 * 1024;
const MAX_ROWS = 50_000;
const MAX_PROFILE_NAME = 80;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const sessionSchema = z.object({ id: z.string().min(1).max(80), syncSessionId: z.string().min(1).max(80).optional(), profileId: z.string().min(1).max(80), lesson: savedLessonSchema, ruleHashes: ruleHashesSchema.optional(), itemHashes: z.record(z.string().min(1).max(80), z.string().regex(/^[a-f0-9]{64}$/)).optional(), contentHash: z.string().regex(/^[a-f0-9]{64}$/), recordsDeleted: z.literal(true).optional(), position: z.number().int().nonnegative(), status: z.enum(['active', 'completed', 'ended']), startedAt: z.iso.datetime(), checkDeviceId: z.uuid().optional(), checkGroupId: z.uuid().optional(), practiceGroupId: z.uuid().optional(), checkStartedAt: z.iso.datetime().optional(), checkEndedAt: z.iso.datetime().optional(), workspace: workspaceSchema.optional(), readingAnnotations: readingAnnotationsSchema.optional(), draft: z.union([z.number(), z.string().max(4000), z.array(z.string())]).optional(), draftSavedAt: z.iso.datetime().optional(), assistance: assistanceSchema, leaseUntil: z.number().nonnegative() }).strict();
const attemptSchema = z.object({ id: z.string().min(1).max(160), syncRecordId: z.string().min(1).max(syncReferenceLimit + 1).optional(), sessionId: z.string().min(1).max(80), profileId: z.string().min(1).max(80), questionId: z.string().min(1).max(80), rootId: z.string().min(1).max(160), answer: z.union([z.number(), z.string().max(4000), z.array(z.string())]), correct: z.boolean().nullable(), selfAssessment: selfAssessmentSchema.optional(), aiGrade: savedGradeSchema.optional(), rule: z.string().min(1).max(120), scoringHash: ruleHashesSchema.shape.scoring.optional(), assistance: assistanceSchema, submittedAt: z.iso.datetime() }).strict();
const fileSchema = z.object({ bytes: z.number().int().nonnegative().max(MAX_UNPACKED), sha256: z.string().regex(/^[a-f0-9]{64}$/), count: z.number().int().nonnegative().max(MAX_ROWS) }).strict();
const manifestSchema = z.object({ format: z.literal('lingfern-local-backup'), version: z.union([z.literal(6), z.literal(7), z.literal(8), z.literal(9), z.literal(10), z.literal(11), z.literal(12), z.literal(13), z.literal(14), z.literal(15), z.literal(16)]), createdAt: z.iso.datetime(), sourceProfileId: z.string().min(1).max(80), profileName: z.string().min(1).max(MAX_PROFILE_NAME).default('Local profile'), nameIsCustom: z.literal(true).optional(), preferences: preferencesSchema.optional(), files: z.record(z.string(), fileSchema) }).strict();
const memorySchema = z.object({ profileId: z.string().min(1).max(80), memoryId: z.string().min(1).max(maxBookmarkIdLength), term: z.string().min(1).max(80), definition: z.string().min(1).max(2000), savedAt: z.iso.datetime() }).strict();
const feedbackNoteSchema = z.object({ id: z.uuid(), profileId: z.string().min(1).max(80), attemptId: z.string().min(1).max(160), kind: z.enum(['text', 'structured']), content: z.string().min(1).max(64 * 1024), unknownReferences: z.boolean(), createdAt: z.iso.datetime() }).strict();
const writingRecordSchema = z.object({ profileId: z.string().min(1).max(80), ...writingRevision.shape }).strict();

const syncEventRecordSchema = z.object({ profileId: profileIdSchema, batchId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).optional(), event: syncEventSchema }).strict().transform(({ profileId, batchId, event }) => ({ ...event, profileId, ...(batchId ? { batchId } : {}) }));
const syncBatchRecordSchema = z.object({ profileId: profileIdSchema, deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/), batchId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/), hash: z.string().regex(/^[a-f0-9]{64}$/), batch: syncBatchSchema, state: z.enum(['pending', 'confirmed', 'received', 'conflict']) }).strict();
const syncClockSchema = z.object({ profileId: profileIdSchema, deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/), counter: syncCounterSchema, logicalProfileId: profileIdSchema.optional(), localRevision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional() }).strict();
const syncConflictSchema = z.object({ profileId: profileIdSchema, hash: z.string().regex(/^[a-f0-9]{64}$/), batch: syncBatchSchema, reason: z.literal('SYNC_BATCH_CONFLICT') }).strict();
type SyncConflict = z.infer<typeof syncConflictSchema>;

function backupProfileName(name: string) {
  return graphemePrefix(name, MAX_PROFILE_NAME) || 'Local profile';
}

async function checkArtwork(events: readonly SyncEvent[], error: string) {
  const { projectGarden } = await import('./garden');
  if ((await projectGarden(events)).damaged) throw new Error(error);
}

async function backupEvents(profileId: string) {
  const events = db.table<StoredEvent>('syncEvents');
  const profile = events.where('profileId').equals(profileId);
  const index = () => events.where('[profileId+type]');
  // An old row without an indexable type must still reach the ordinary backup checks.
  const indexed = await index().between([profileId, Dexie.minKey], [profileId, Dexie.maxKey], true, true).count();
  if (indexed !== await profile.count()) {
    return profile.filter(event => event.type !== 'writing_version' && event.type !== 'practice_part' && !isChatEvent(event)).toArray();
  }
  // Read the gaps between excluded types in bulk, then restore the profile index's primary-key order.
  const bounds = [Dexie.minKey, 'assistant_chat', 'assistant_part', 'practice_part', 'writing_version', Dexie.maxKey];
  const groups = await Promise.all(bounds.slice(1).map((upper, i) =>
    index().between([profileId, bounds[i]], [profileId, upper], i === 0, i === bounds.length - 2).toArray()));
  return groups.flat().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// A ZIP member comment keeps references readable by new clients without
// changing the files older clients validate. Never store answers in it.
const basePrefix = 'Lingfern practice ';
const forkPrefix = 'Lingfern forks ';
const editPrefix = 'Lingfern edits ';
const slotPrefix = 'Lingfern slots ';
const originalPrefix = 'Lingfern originals ';
const skipPrefix = 'Lingfern skips ';
const partialPrefix = 'Lingfern partial drafts ';
const localPrefix = 'Lingfern local preferences and hints ';
const maxCommentBody = 65_400;
// Each digest row fits in four times the space of its edit marker.
const originalMembers = ['manifest.json', 'syncBatches.json', 'syncConflicts.json', 'feedbackNotes.json'];
const editRow = z.tuple([z.int().nonnegative(), z.iso.datetime().nullable(), syncCounterSchema.nullable(),
  syncClockSchema.shape.deviceId.nullable(), z.string().regex(/^[0123]*$/)]);
const revision = z.string().regex(/^[a-f0-9]{32}$/);
const forkRef = z.strictObject({ parent: revision, unseen: z.boolean() });
const forkRow = z.tuple([z.int().nonnegative(), forkRef, z.array(z.tuple([revision, z.int().nonnegative(), z.int().positive()])).nonempty()]);
type ArchivedFork = { deferred: z.infer<typeof forkRef>; choices: DraftChoice[] };
const portableDraft = (session: Session) => session.status === 'active' && !session.recordsDeleted && session.lesson.mode !== 'check';

type CaptureRecovery = typeof import('./practiceRecovery').captureRecovery;
async function practiceSnapshot(profileId: string, partial: Set<string>, capture?: CaptureRecovery) {
  const saved = await sessions.where('profileId').equals(profileId).toArray();
  for (const row of saved) if (row.localHints && portableDraft(row)) reconcileHintLevels(row.localHints, row.lesson, row);
  const recovery = await capture?.(profileId, saved.filter(portableDraft), partial);
  let localDetails = !recovery && (await settings.get(`profile:${profileId}:followBrowser`))?.value === '1' ? 'browser\n' : '';
  const rows = saved.map((session, index) => {
    if (!recovery && session.localHints && portableDraft(session)) {
      for (const [i, material] of session.lesson.materials.entries()) {
        const hints = session.localHints[material.id];
        if (!hints?.levels) continue;
        const levels = material.questions.map(q => hints.levels[q.id] ?? 0).join('');
        const line = `${index} ${i} ${hints.shared}${levels}\n`;
        if (localDetails.length + line.length <= maxCommentBody) localDetails += line;
      }
    }
    return { ...session, owner: undefined, leaseUntil: 0, lockMode: undefined, localHints: undefined };
  });
  if (recovery) return { sessions: rows, recovery };
  const drafts = rows.flatMap((row, index) => portableDraft(row) ? [{ index, id: row.syncSessionId ?? row.id }] : []);
  const bases = await settings.bulkGet(drafts.map(({ id }) => practiceBaseKey(profileId, id)));
  const edits = await settings.bulkGet(drafts.map(({ id }) => restoredEditKey(profileId, id)));
  // Reserve space for explicit changes before inherited references.
  const ordered = drafts.map(({ index }, i) => {
    const prior = parseRestoredEdits(edits[i]?.value);
    const cached = bases[i];
    const deferred = cached && 'deferred' in cached && forkRef.safeParse(cached.deferred).data;
    return { index, prior, deferred, edited: !!(prior?.drafts.length || prior?.skipped.length), base: cached?.value || prior?.base };
  }).sort((a, b) => Number(b.edited) - Number(a.edited));
  let references = '', markers = '', slotEdits = '', forks = '';
  const originals: string[] = [];
  for (const { index, prior, edited, base, deferred } of ordered) {
    if (prior) {
      const items = edited ? questions(rows[index].lesson) : [];
      let fields = '';
      if (edited) {
        const answers = new Set(prior.drafts), skips = new Set(prior.skipped);
        fields = items.map(({ question }) =>
          Number(answers.has(question.id)) + 2 * Number('criteria' in question && skips.has(question.id))).join('');
      }
      const line = JSON.stringify([index, prior.savedAt, prior.counter, prior.deviceId, fields]) + '\n';
      if (markers.length + line.length <= maxCommentBody) {
        markers += line;
        if (prior.original && /[1-3]/.test(fields)) {
          const original = index + ' ' + prior.original + '\n';
          if (!originals.length || originals.at(-1)!.length + original.length > maxCommentBody) originals.push('');
          originals[originals.length - 1] += original;
        }
        if (prior.slots) {
          const positions = items.flatMap(({ question }, i) => {
            const mask = prior.slots?.[question.id];
            return mask && (Number(fields[i]) & 1) && mask < 1 << questionSlots(question) ? [i, mask] : [];
          });
          const changes = JSON.stringify([index, ...positions]) + '\n';
          if (positions.length && slotEdits.length + changes.length <= maxCommentBody) slotEdits += changes;
        }
      }
    }
    if (!base || !practiceBasePattern.test(base)) continue;
    const line = index + ' ' + base + '\n';
    if (references.length + line.length > maxCommentBody) continue;
    references += line;
    if (deferred) {
      const row = rows[index];
      const key = draftChoiceKey(profileId, row.syncSessionId ?? row.id);
      const choices = parseDraftChoices((await settings.get(key))?.value);
      const positions = new Map(questions(row.lesson).map(({ question }, i) => [question.id, i]));
      const links = choices.map(([token, id, mask]) => [token, positions.get(id), mask]);
      const entry = JSON.stringify([index, deferred, links]) + '\n';
      if (links.length && forks.length + entry.length <= maxCommentBody) forks += entry;
    }
  }
  return { sessions: rows, recovery, localDetails, edits, references, markers, slotEdits, originals, forks };
}

async function inspectPracticeBases(comment: Uint8Array | undefined, digest: string, rows: Session[]) {
  if (!comment?.length) return;
  const text = new TextDecoder().decode(comment);
  if (!text.startsWith(basePrefix)) return;
  const offset = text.indexOf('\n'), body = text.slice(offset + 1);
  if (text.slice(0, offset) !== basePrefix + await sha256(digest + body)) return;
  const bases = new Map<string, string>();
  for (const line of body.trimEnd().split('\n')) {
    const [index, base, extra] = line.split(' ');
    const row = rows[Number(index)];
    if (!row || String(Number(index)) !== index || !portableDraft(row) || !base || extra !== undefined || !practiceBasePattern.test(base) || bases.has(row.id)) return;
    bases.set(row.id, base);
  }
  return bases;
}

async function checkedRows(text: string, prefix: string, parent: string) {
  if (!text.startsWith(prefix)) return;
  const offset = text.indexOf('\n'), body = text.slice(offset + 1);
  if (!body.endsWith('\n') || body.length > maxCommentBody || text.slice(0, offset) !== prefix + await sha256(parent + body)) return;
  return body.slice(0, -1).split('\n');
}

async function restoreLocalDetails(comment: Uint8Array | undefined, manifest: Uint8Array, rows: Session[]) {
  if (!comment?.length) return;
  const lines = await checkedRows(new TextDecoder().decode(comment), localPrefix, await sha256(manifest));
  if (!lines) return;
  const current = new Map<Session, string>();
  for (const line of lines) {
    const match = /^(\d+) (\d+) ([0-3])([0-3]+)$/.exec(line);
    if (!match) continue;
    const row = rows[Number(match[1])];
    if (!row || !portableDraft(row)) continue;
    const item = row.lesson.materials[Number(match[2])];
    const shared = Number(match[3]), levels = match[4];
    if (!item || levels.length !== item.questions.length || Object.hasOwn(row.localHints ?? {}, item.id)) continue;
    const active = current.get(row) ?? questions(row.lesson)[row.position].material.id;
    current.set(row, active);
    const support = active === item.id ? row.assistance : row.workspace?.assistance[item.id];
    if (!support || shared > support.hintLevel) continue;
    let highest = 0;
    const values: Record<string, number> = Object.create(null);
    for (const [i, question] of item.questions.entries()) {
      const level = Number(levels[i]);
      if (level > (question.hints?.length ?? 0)) { highest = 0; break; }
      if (level) values[question.id] = level;
      highest = Math.max(highest, level);
    }
    if (highest && Math.max(shared, highest) === support.hintLevel) {
      (row.localHints ??= Object.create(null))[item.id] = { shared, levels: values };
    }
  }
  return lines[0] === 'browser';
}

async function inspectPracticeForks(comment: Uint8Array | undefined, parent: string, rows: Session[], bases: ReadonlyMap<string, string>) {
  if (!comment?.length) return;
  const lines = await checkedRows(new TextDecoder().decode(comment), forkPrefix, parent);
  if (!lines) return;
  const forks = new Map<string, ArchivedFork>();
  try {
    for (const line of lines) {
      const [index, deferred, links] = forkRow.parse(JSON.parse(line));
      const row = rows[index];
      if (!row || !bases.has(row.id) || forks.has(row.id)) return;
      const items = questions(row.lesson), choices: DraftChoice[] = [];
      for (const [token, position, mask] of links) {
        const question = items[position]?.question;
        if (!question || mask >= 1 << questionSlots(question)) return;
        choices.push([token, question.id, mask]);
      }
      forks.set(row.id, { deferred, choices });
    }
  } catch { return; }
  return forks;
}

// Flags refer to question positions, never to the answer text.
async function inspectPracticeEdits(text: string, digest: string, rows: Session[], comments: Map<string, Uint8Array>) {
  const lines = await checkedRows(text, editPrefix, digest);
  if (!lines) return;
  const edits = new Map<string, RestoredEdits>();
  try {
    for (const line of lines) {
      const [index, savedAt, counter, deviceId, fields] = editRow.parse(JSON.parse(line));
      const row = rows[index];
      if (!row || !portableDraft(row) || edits.has(row.id)) return;
      const items = fields ? questions(row.lesson) : [];
      if (fields.length !== items.length) return;
      const drafts: string[] = [], skipped: string[] = [];
      for (let i = 0; i < fields.length; i++) {
        const { question } = items[i];
        if (Number(fields[i]) & 1) drafts.push(question.id);
        if (Number(fields[i]) & 2) {
          if (!('criteria' in question)) return;
          skipped.push(question.id);
        }
      }
      edits.set(row.id, { drafts, skipped, savedAt: savedAt ?? undefined, counter: counter ?? undefined, deviceId: deviceId ?? undefined });
    }
  } catch { return; }
  const slots = comments.get('attempts.json');
  if (slots) await inspectDraftSlots(slots, text, rows, edits);
  for (const name of originalMembers) {
    const part = comments.get(name);
    if (part) await inspectDraftOriginals(part, text, rows, edits);
  }
  return edits;
}

// Two saves can share a timestamp. Older readers can ignore the digests.
async function inspectDraftOriginals(comment: Uint8Array, parent: string, rows: Session[], edits: Map<string, RestoredEdits>) {
  const lines = await checkedRows(new TextDecoder().decode(comment), originalPrefix, parent);
  if (!lines) return;
  const values = new Map<RestoredEdits, string>();
  for (const line of lines) {
    const match = /^(0|[1-9]\d{0,4}) ([a-f0-9]{64})$/.exec(line);
    if (!match) return;
    const entry = edits.get(rows[Number(match[1])]?.id);
    if (!entry || entry.original || !entry.drafts.length && !entry.skipped.length || values.has(entry)) return;
    values.set(entry, match[2]);
  }
  for (const [entry, original] of values) entry.original = original;
}

// Older readers retain the whole-question flags when the optional hint is missing.
async function inspectDraftSlots(comment: Uint8Array, parent: string, rows: Session[], edits: Map<string, RestoredEdits>) {
  const lines = await checkedRows(new TextDecoder().decode(comment), slotPrefix, parent);
  if (!lines) return;
  const changes = new Map<RestoredEdits, Record<string, number>>();
  try {
    for (const line of lines) {
      const [index, ...pairs] = z.array(z.int().nonnegative()).parse(JSON.parse(line));
      const entry = edits.get(rows[index]?.id);
      if (!entry || !pairs.length || pairs.length % 2 || changes.has(entry)) return;
      const items = questions(rows[index].lesson), changed = new Set(entry.drafts);
      const masks: Record<string, number> = {};
      for (let i = 0; i < pairs.length; i += 2) {
        const question = items[pairs[i]]?.question;
        const mask = pairs[i + 1];
        if (!question || !changed.delete(question.id) || !mask || mask >= 1 << questionSlots(question)) return;
        masks[question.id] = mask;
      }
      changes.set(entry, masks);
    }
  } catch { return; }
  for (const [entry, masks] of changes) entry.slots = masks;
}

function packBackup(files: Record<string, Uint8Array>, comments: [string, string][]) {
  const entries: Zippable = { ...files };
  for (const [name, comment] of comments) if (comment) entries[name] = [files[name], { comment }];
  const full = zipSync(entries, { level: 6 });
  if (full.length <= MAX_ZIP) return full;

  // Comments occupy only the central directory. Drop lower-priority hints first and recompress once.
  let excess = full.length - MAX_ZIP;
  for (const [name, comment] of comments) {
    entries[name] = files[name];
    excess -= encoder.encode(comment).length;
    if (excess <= 0) break;
  }
  if (excess > 0) throw new Error('BACKUP_SIZE');
  const zip = zipSync(entries, { level: 6 });
  if (zip.length > MAX_ZIP) throw new Error('BACKUP_SIZE');
  return zip;
}

export async function exportBackup(profileId: string, profileName?: string, options: { recovery?: boolean; localEdits?: Map<string, string> } = {}) {
  const { localEdits } = options;
  const captureRecovery = options.recovery ? (await import('./practiceRecovery')).captureRecovery : undefined;
  const selectedName = profileName === undefined ? undefined : manifestSchema.shape.profileName.parse(profileName);
  await bootstrapSyncEvents(profileId);
  const tables = [profiles, sessions, attempts, exposures, memories, feedbackNotes, settings, db.table('syncEvents'), db.table('syncBatches'), db.table('syncClocks'), db.table('syncConflicts'), db.table('writingDocuments'), db.table('writingVersions'), db.table('writingSyncBase')];
  async function capture(partialDrafts = new Set<string>()) {
    const practice = await practiceSnapshot(profileId, partialDrafts, captureRecovery);
    const events = (await backupEvents(profileId)).map(({ profileId, batchId, ...event }) => ({ profileId, batchId, event }));
    const history = events.flatMap(({ event }) =>
      event.type === 'completion' || event.type === 'deletion' || event.type === 'practice_skip' ? [event] : []);
    return {
      profile: await profiles.get(profileId),
      ...practice,
      partialDrafts,
      omissions: await skipSources(profileId, history, practice.sessions),
      attempts: await attempts.where('profileId').equals(profileId).toArray(),
      exposures: await exposures.where('profileId').equals(profileId).toArray(),
      memories: (await memories.where('profileId').equals(profileId).toArray()).map(memory => ({ profileId: memory.profileId, memoryId: memory.memoryId, term: memory.term, definition: memory.definition, savedAt: memory.savedAt })),
      feedbackNotes: await feedbackNotes.where('profileId').equals(profileId).toArray(),
      syncEvents: events.filter(row => row.event.type !== 'practice_skip'),
      syncBatches: await db.table('syncBatches').where('profileId').equals(profileId).filter(row => ![4, 7, 9, 11].includes(row.batch.formatVersion)).toArray(),
      syncClocks: await db.table('syncClocks').where('profileId').equals(profileId).toArray(),
      syncConflicts: await db.table('syncConflicts').where('profileId').equals(profileId).filter(row => ![4, 7, 9, 11].includes(row.batch.formatVersion)).toArray(),
      writingDocuments: [...await db.table('writingDocuments').where('profileId').equals(profileId).toArray(), ...await recoverableWritingBranches(profileId)],
      writingVersions: await db.table('writingVersions').where('profileId').equals(profileId).toArray(),
    };
  }
  // Keep ordinary snapshots read-only. A sync page may add a deletion or replay an erased answer.
  const clean = await db.transaction('r', tables, async () => {
    if (await db.table('syncEvents').where('[profileId+type]').equals([profileId, 'deletion']).count()) return;
    return capture();
  });
  const { profile, recovery, localDetails, edits, references, markers, slotEdits, originals, forks, omissions, partialDrafts, ...snapshot } = clean ??
    await db.transaction('rw', [...tables, db.table('syncReceipts')], async () => capture(await purgeDeletedRecords(profileId)));
  snapshot.attempts = await boundedAttempts(snapshot.attempts);
  const legacyBatches = new Set(snapshot.syncBatches.filter(row => row.batch.events.some(legacyKeyEvent)).map(row => row.deviceId + '/' + row.batchId));
  snapshot.syncBatches = snapshot.syncBatches.filter(row => !legacyBatches.has(row.deviceId + '/' + row.batchId));
  snapshot.syncEvents = snapshot.syncEvents.filter(row => !legacyKeyEvent(row.event)).map(row =>
    legacyBatches.has(row.event.deviceId + '/' + row.batchId) ? { ...row, batchId: undefined } : row);
  snapshot.syncConflicts = snapshot.syncConflicts.filter(row => !row.batch.events.some(legacyKeyEvent));
  if (snapshot.syncClocks.some((clock: Clock) => clock.deleted)) throw new Error('PROFILE_DELETED');
  if (Object.values(snapshot).some(rows => rows.length > MAX_ROWS)
    || snapshot.writingDocuments.length > writingDocumentLimit || snapshot.writingVersions.length > writingVersionLimit) throw new Error('BACKUP_SIZE');
  if (snapshot.memories.some(memory => memory.memoryId.length > maxBookmarkIdLength)) throw new Error('BACKUP_SIZE');
  // A manifest can arrive before its images. Check the captured rows, not a newer live view.
  const artwork = snapshot.syncEvents.flatMap(({ event }) => isGrowthEvent(event) ? [event] : []);
  if (artwork.length) await checkArtwork(artwork, 'BACKUP_GROWTH_INCOMPLETE');
  const payload: Record<string, Uint8Array> = {
    'sessions.json': encoder.encode(JSON.stringify(snapshot.sessions)),
    'attempts.json': encoder.encode(JSON.stringify(snapshot.attempts)),
    'exposures.json': encoder.encode(JSON.stringify(snapshot.exposures)),
    'memories.json': encoder.encode(JSON.stringify(snapshot.memories)),
    'feedbackNotes.json': encoder.encode(JSON.stringify(snapshot.feedbackNotes)),
    'syncEvents.json': encoder.encode(JSON.stringify(snapshot.syncEvents)),
    'syncBatches.json': encoder.encode(JSON.stringify(snapshot.syncBatches)),
    'syncClocks.json': encoder.encode(JSON.stringify(snapshot.syncClocks)),
    'syncConflicts.json': encoder.encode(JSON.stringify(snapshot.syncConflicts)),
    'writingDocuments.json': encoder.encode(JSON.stringify(snapshot.writingDocuments)),
    'writingVersions.json': encoder.encode(JSON.stringify(snapshot.writingVersions)),
  };
  if (snapshot.sessions.some(session => session.lesson.materials.some(material => isGutenbergSource(material.credit?.sourceUrl)))) payload[licenceName] = encoder.encode(gutenbergTerms);
  const fileEntries = await Promise.all(Object.entries(payload).map(async ([name, bytes]) => [name, { bytes: bytes.length, sha256: await sha256(bytes), count: name === licenceName ? 1 : snapshot[name.slice(0, -5) as keyof typeof snapshot].length }] as const));
  const filesInfo = Object.fromEntries(fileEntries);
  const skippedIds = new Set(omissions.map(row => row.id));
  const skips = skippedIds.size ? snapshot.syncEvents.map(({ event }) => skippedIds.has(event.id) ? '1' : '0').join('') : '';
  if (recovery) {
    const bytes = encoder.encode(JSON.stringify({ ...recovery, skips,
      sessions: filesInfo['sessions.json'].sha256, events: filesInfo['syncEvents.json'].sha256 }));
    payload[recoveryName] = bytes;
    filesInfo[recoveryName] = { bytes: bytes.length, sha256: await sha256(bytes), count: recovery.drafts.length };
  }
  const activity = snapshot.syncEvents.some(row => row.event.type === 'growth_activity')
    || [...snapshot.syncBatches, ...snapshot.syncConflicts].some(row => row.batch.formatVersion === 6);
  const answers = snapshot.syncEvents.some(row => row.event.type === 'submitted_answer')
    || [...snapshot.syncBatches, ...snapshot.syncConflicts].some(row => row.batch.formatVersion === 8);
  const presets = snapshot.syncEvents.some(row => row.event.type === 'tree_preset')
    || [...snapshot.syncBatches, ...snapshot.syncConflicts].some(row => row.batch.formatVersion === 10);
  const version = recovery ? 16 : presets ? 15 : answers ? 14 : activity ? 13 : artwork.length ? 12 : 11;
  const manifest = { format: 'lingfern-local-backup', version, createdAt: new Date().toISOString(), sourceProfileId: profileId, profileName: selectedName ?? backupProfileName(profile?.name ?? 'Local profile'), nameIsCustom: (selectedName === undefined ? profile?.nameIsCustom : selectedName.includes('Local profile')) || undefined, preferences: profile?.preferences, files: filesInfo };
  const files = { 'manifest.json': encoder.encode(JSON.stringify(manifest)), ...payload };
  if (Object.values(files).reduce((total, bytes) => total + bytes.length, 0) > MAX_UNPACKED) throw new Error('BACKUP_SIZE');
  if (recovery) return packBackup(files, []);
  const comment = references && basePrefix + await sha256(manifest.files['sessions.json'].sha256 + references) + '\n' + references;
  const forkComment = forks && forkPrefix + await sha256(comment + forks) + '\n' + forks;
  const editComment = markers && editPrefix + await sha256(await sha256(files['manifest.json']) + comment + markers) + '\n' + markers;
  const slotComment = slotEdits && slotPrefix + await sha256(editComment + slotEdits) + '\n' + slotEdits;
  const digests: [string, string][] = [];
  for (const [i, body] of originals.entries()) {
    digests.push([originalMembers[i], originalPrefix + await sha256(editComment + body) + '\n' + body]);
  }
  const skipComment = skips && skipPrefix + await sha256(manifest.files['syncEvents.json'].sha256 + skips) + '\n' + skips;
  const partial = partialDrafts.size ? snapshot.sessions.map(row => partialDrafts.has(row.id) ? '1' : '0').join('') : '';
  const partialComment = partial && partialPrefix + await sha256(manifest.files['sessions.json'].sha256 + partial) + '\n' + partial;
  // Older readers ignore local details and retain the passage-level hint count.
  const localComment = localDetails && localPrefix + await sha256(await sha256(files['manifest.json']) + localDetails) + '\n' + localDetails;
  const zip = packBackup(files, [
    ['writingVersions.json', localComment],
    ...digests.reverse(), ['attempts.json', slotComment], ['memories.json', forkComment], ['syncClocks.json', editComment],
    ['sessions.json', comment], ['syncEvents.json', skipComment], ['exposures.json', partialComment],
  ]);
  if (localEdits) for (const row of edits) if (row) localEdits.set(row.key, row.value);
  return zip;
}

async function inspectFlags(comment: Uint8Array | undefined, prefix: string, digest: string, count: number) {
  if (!comment?.length) return;
  const text = new TextDecoder().decode(comment);
  if (!text.startsWith(prefix)) return;
  const offset = text.indexOf('\n'), flags = text.slice(offset + 1);
  if (flags.length !== count || /[^01]/.test(flags) || text.slice(0, offset) !== prefix + await sha256(digest + flags)) return;
  return flags;
}

function inspectSkips(flags: string | undefined, events: SyncEvent[]) {
  if (!flags || flags.length !== events.length) return;
  const sources: CompletionSummary[] = [];
  for (const [i, event] of events.entries()) if (flags[i] === '1') {
    if (event.type !== 'completion' || event.payload.correct !== null) return;
    sources.push(event);
  }
  return sources.length ? sources : undefined;
}

export type BackupInspection = {
  followBrowser?: true;
  partialDrafts?: ReadonlySet<string>;
  practiceSkips?: readonly CompletionSummary[];
  archivedChoices?: ReadonlyMap<string, ArchivedChoice[]>;
  practiceBases?: ReadonlyMap<string, string>;
  practiceForks?: ReadonlyMap<string, ArchivedFork>;
  practiceEdits?: ReadonlyMap<string, RestoredEdits>;
  summary: { preferences?: Preferences; createdAt: string; profileName: string; nameIsCustom?: true; sourceProfileId: string; sessions: number; attempts: number; exposures: number; memories: number; feedbackNotes: number; documents: number; versions: number; bytes: number };
  records: { sessions: Session[]; attempts: Attempt[]; exposures: Exposure[]; memories: Memory[]; feedbackNotes: FeedbackNote[]; syncEvents: StoredEvent[]; syncBatches: StoredBatch[]; syncClocks: Clock[]; syncConflicts: SyncConflict[]; writingDocuments: (WritingRevision & { profileId: string })[]; writingVersions: (WritingRevision & { profileId: string })[] };
};

function assertBackupObservations(records: Pick<BackupInspection['records'], 'syncEvents' | 'syncBatches' | 'syncConflicts'>) {
  for (const event of records.syncEvents) assertSyncObservation(event);
  for (const batches of [records.syncBatches, records.syncConflicts]) for (const row of batches) {
    for (const event of row.batch.events) assertSyncObservation(event);
  }
}

export async function inspectBackup(bytes: Uint8Array): Promise<BackupInspection> {
  const comments = new Map<string, Uint8Array>();
  const files = unpackZip(bytes, {
    onEntry(name, entry) {
      if (entry.comment?.length) comments.set(name, entry.comment);
    },
    maxCompressed: MAX_ZIP, maxExpanded: MAX_UNPACKED, maxFiles: optionalNames.length, validCounts: [currentNames.length, extendedNames.length, currentNames.length + 1, extendedNames.length + 1, extendedNames.length + 2], allowName: name => optionalNames.some(allowed => allowed === name), error: 'BACKUP' });
  const manifest = manifestSchema.parse(JSON.parse(decoder.decode(files['manifest.json'])));
  const hasLicence = Object.hasOwn(files, licenceName);
  // Older backups predate the writing workspace, so their file list has no document entries.
  const hasWriting = manifest.version >= 11;
  const expanded = manifest.version === 16;
  const expectedNames = [...(hasWriting ? extendedNames : currentNames), ...(expanded ? [recoveryName] : []), ...(hasLicence ? [licenceName] : [])];
  // A manifest that claims an older version cannot carry files that version never wrote.
  if (Object.keys(files).some(name => name !== 'manifest.json' && !expectedNames.includes(name))) throw new Error('BACKUP_REFERENCE');
  if (Object.keys(files).length !== expectedNames.length || Object.keys(manifest.files).length !== expectedNames.length - 1 || expectedNames.some(name => !files[name]) || expectedNames.slice(1).some(name => !manifest.files[name])) throw new Error('BACKUP_ZIP');
  if (hasLicence) {
    const file = files[licenceName], expected = manifest.files[licenceName];
    if (file.length > MAX_LICENCE || file.length !== expected.bytes || expected.count !== 1 || await sha256(file) !== expected.sha256) throw new Error('BACKUP_INTEGRITY');
    const text = decoder.decode(file);
    // Treat terms as inert text; hashes prove integrity, not rights.
    if (!text.startsWith(gutenbergNotice + '\n\nSTART: FULL LICENSE\n') || !text.includes('\nTHE FULL PROJECT GUTENBERG LICENSE\n') || [1, 2, 3, 4, 5].some(section => !text.includes(`\nSection ${section}. `)) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw new Error('BACKUP_INTEGRITY');
  }
  const read = async <T>(name: string, schema: z.ZodType<T>, limit = MAX_ROWS) => {
    const file = files[name];
    const expected = manifest.files[name];
    if (file.length !== expected.bytes || await sha256(file) !== expected.sha256) throw new Error('BACKUP_INTEGRITY');
    const rows = z.array(schema).max(limit).parse(JSON.parse(decoder.decode(file)));
    if (rows.length !== expected.count) throw new Error('BACKUP_INTEGRITY');
    return rows;
  };
  const [savedSessions, savedAttempts, savedExposures] = await Promise.all([
    read('sessions.json', sessionSchema), read('attempts.json', attemptSchema), read('exposures.json', exposureSchema),
  ]);
  for (const session of savedSessions) if (session.readingAnnotations) validateReadingAnnotations(session.lesson, session.readingAnnotations);
  if (!hasLicence && savedSessions.some(session => session.lesson.materials.some(material => isGutenbergSource(material.credit?.sourceUrl)))) throw new Error('BACKUP_INTEGRITY');
  const savedMemories = await read('memories.json', memorySchema);
  const savedFeedback = await read('feedbackNotes.json', feedbackNoteSchema);
  const [savedSyncEvents, savedSyncBatches, savedSyncClocks, savedSyncConflicts] = await Promise.all([
    read('syncEvents.json', syncEventRecordSchema), read('syncBatches.json', syncBatchRecordSchema), read('syncClocks.json', syncClockSchema), read('syncConflicts.json', syncConflictSchema),
  ]);
  const [savedWritingDocuments, savedWritingVersions] = hasWriting
    ? await Promise.all([read('writingDocuments.json', writingRecordSchema, writingDocumentLimit), read('writingVersions.json', writingRecordSchema, writingVersionLimit)])
    : [[], []] as [BackupInspection['records']['writingDocuments'], BackupInspection['records']['writingVersions']];
  const batches = [...savedSyncBatches, ...savedSyncConflicts];
  if (savedSyncEvents.some(row => isChatEvent(row) || row.type === 'practice_part' || row.type === 'practice_skip') || batches.some(row => [7, 9, 11].includes(row.batch.formatVersion))) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 15 && (savedSyncEvents.some(row => row.type === 'tree_preset')
      || batches.some(row => row.batch.formatVersion === 10))) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 14 && (savedSyncEvents.some(row => row.type === 'submitted_answer')
    || batches.some(row => row.batch.formatVersion === 8))) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 13 && (savedSyncEvents.some(row => row.type === 'growth_activity')
    || batches.some(row => row.batch.formatVersion === 6))) throw new Error('BACKUP_REFERENCE');
  if (savedSyncEvents.some(isGrowthEvent)) {
    if (manifest.version < 12) throw new Error('BACKUP_REFERENCE');
    await checkArtwork(savedSyncEvents, 'BACKUP_INTEGRITY');
  }
  if (manifest.version === 6 && (savedSyncClocks.some(clock => typeof clock.counter === 'string') || savedSyncEvents.some(hasExtendedSyncCounter) || [...savedSyncBatches, ...savedSyncConflicts].some(row => row.batch.formatVersion === 2))) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 10 && savedSessions.some(session => session.draftSavedAt)) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 9 && savedAttempts.some(attempt => attempt.scoringHash)) throw new Error('BACKUP_REFERENCE');
  if (manifest.version < 8 && (savedSyncEvents.some(hasTreeLookup) || [...savedSyncBatches, ...savedSyncConflicts].some(row => row.batch.formatVersion === 3 || row.batch.events.some(hasTreeLookup)))) throw new Error('BACKUP_REFERENCE');
  if (savedSyncClocks.length > 1 || [...savedSyncEvents, ...savedSyncBatches, ...savedSyncClocks, ...savedSyncConflicts].some(row => row.profileId !== manifest.sourceProfileId)) throw new Error('BACKUP_REFERENCE');
  const logicalProfileId = savedSyncClocks[0]?.logicalProfileId ?? manifest.sourceProfileId;
  const batchMembers = new Map(savedSyncBatches.map(row => [`${row.deviceId}/${row.batchId}`, new Set(row.batch.events.map(event => event.id))]));
  const syncById = new Map(savedSyncEvents.map(({ profileId: _profile, batchId: _batch, ...event }) => { void _profile; void _batch; return [event.id, event] as const; }));
  if (syncById.size !== savedSyncEvents.length || batchMembers.size !== savedSyncBatches.length || new Set(savedSyncConflicts.map(row => row.hash)).size !== savedSyncConflicts.length) throw new Error('BACKUP_DUPLICATE');
  for (const row of [...savedSyncBatches, ...savedSyncConflicts]) {
    const validated = await validateSyncBatch(row.batch);
    if (validated.hash !== row.hash || row.batch.profileId !== logicalProfileId) throw new Error('BACKUP_INTEGRITY');
    if ('deviceId' in row && (row.deviceId !== row.batch.deviceId || row.batchId !== row.batch.batchId)) throw new Error('BACKUP_REFERENCE');
    if ('state' in row && row.state !== 'conflict') for (const event of row.batch.events) {
      const existing = syncById.get(event.id);
      if (!existing || canonicalJson(existing) !== canonicalJson(event)) throw new Error('BACKUP_REFERENCE');
    }
  }
  for (const event of savedSyncEvents) if (event.batchId && !batchMembers.get(`${event.deviceId}/${event.batchId}`)?.has(event.id)) throw new Error('BACKUP_REFERENCE');
  if (savedSyncEvents.length && (!savedSyncClocks.length || compareSyncCounters(savedSyncClocks[0].counter, savedSyncEvents.reduce((counter, event) => maxSyncCounter(counter, event.counter), 0 as Clock['counter'])) < 0)) throw new Error('BACKUP_REFERENCE');
  const byId = new Map<string, { session: Session; items: ReturnType<typeof indexedQuestions>['byId']; skipped: Set<string> }>();
  const attemptIds = new Set(savedAttempts.map(attempt => attempt.id));
  const checkGroups = new Map<string, Session[]>(), practiceGroups = new Map<string, Session[]>();
  if (attemptIds.size !== savedAttempts.length || new Set(savedExposures.map(exposure => exposure.rootId)).size !== savedExposures.length) throw new Error('BACKUP_DUPLICATE');
  for (const session of savedSessions) {
    if (byId.has(session.id)) throw new Error('BACKUP_DUPLICATE');
    const { items, byId: index } = indexedQuestions(session.lesson);
    byId.set(session.id, { session, items: index, skipped: new Set(session.workspace?.skipped) });
    if (session.practiceGroupId) {
      const pair = practiceGroups.get(session.practiceGroupId) ?? [];
      if (pair.length >= 2 || session.checkGroupId || session.lesson.mode === 'check') throw new Error('BACKUP_REFERENCE');
      pair.push(session); practiceGroups.set(session.practiceGroupId, pair);
    }
    if (session.checkGroupId) {
      const pair = checkGroups.get(session.checkGroupId) ?? [];
      if (pair.length >= 2) throw new Error('BACKUP_REFERENCE');
      pair.push(session); checkGroups.set(session.checkGroupId, pair);
    }
    if (session.profileId !== manifest.sourceProfileId || session.position >= items.length) throw new Error('BACKUP_REFERENCE');
    if (session.lesson.mode !== 'check' && (session.status === 'ended' || session.checkDeviceId || session.checkStartedAt || session.checkEndedAt)) throw new Error('BACKUP_REFERENCE');
    if (session.lesson.mode === 'check' && (session.status === 'ended' ? !session.checkStartedAt || !session.checkEndedAt : session.status === 'active' ? !!session.checkEndedAt : !!session.checkEndedAt && !session.checkStartedAt)) throw new Error('BACKUP_REFERENCE');
    if (session.workspace) validateWorkspace(session.lesson, session.workspace, index);
    if (session.draft !== undefined) validateAnswer(items[session.position].question, session.draft, true);
    if (await sha256(JSON.stringify(session.lesson)) !== session.contentHash) throw new Error('BACKUP_INTEGRITY');
    if (session.itemHashes) {
      if (Object.keys(session.itemHashes).length !== items.length) throw new Error('BACKUP_INTEGRITY');
      for (const item of items) if (session.itemHashes[item.question.id] !== await sha256(JSON.stringify(item))) throw new Error('BACKUP_INTEGRITY');
    }
  }
  for (const pair of checkGroups.values()) {
    if (pair.length !== 2 || pair.some(session => session.lesson.mode !== 'check') || new Set(pair.map(session => session.lesson.skill)).size !== 2
      || !pair[0].checkDeviceId || pair[0].checkDeviceId !== pair[1].checkDeviceId
      || pair[0].lesson.materials.some(material => pair[1].lesson.materials.some(other => other.rootId === material.rootId))) throw new Error('BACKUP_REFERENCE');
  }
  for (const [groupId, pair] of practiceGroups) {
    if (checkGroups.has(groupId) || pair.length !== 2 || pair.some(session => session.lesson.mode === 'check')
      || pair[0].lesson.mode !== pair[1].lesson.mode || new Set(pair.map(session => session.lesson.skill)).size !== 2) throw new Error('BACKUP_REFERENCE');
  }
  for (const attempt of savedAttempts) {
    const record = byId.get(attempt.sessionId);
    const item = record?.items.get(attempt.questionId);
    if (attempt.profileId !== manifest.sourceProfileId || attempt.id !== `${attempt.sessionId}:${attempt.questionId}` || !record || !item || item.material.rootId !== attempt.rootId) throw new Error('BACKUP_REFERENCE');
    const { session } = record;
    // Older ZIPs can carry the unbounded pair. Only repair an exact match.
    if (attempt.syncRecordId && attempt.syncRecordId.length > syncReferenceLimit) {
      if (attempt.syncRecordId !== (session.syncSessionId ?? session.id) + ':' + attempt.questionId) throw new Error('BACKUP_REFERENCE');
      attempt.syncRecordId = await syncReference(attempt.syncRecordId);
    }
    if (record.skipped.has(attempt.questionId)) throw new Error('BACKUP_REFERENCE');
    validateAnswer(item.question, attempt.answer);
    if ('criteria' in item.question) {
      if (attempt.correct !== null || attempt.rule !== 'open-response-unscored-v1') throw new Error('BACKUP_REFERENCE');
      if (attempt.selfAssessment !== undefined) validateSelfAssessment(item.question, attempt.selfAssessment);
      if (attempt.aiGrade && (session.status !== 'completed' || session.lesson.mode || attempt.aiGrade.criteria.length !== item.question.criteria.length)) throw new Error('BACKUP_REFERENCE');
    } else if (attempt.correct === null || attempt.selfAssessment !== undefined || attempt.aiGrade !== undefined) throw new Error('BACKUP_REFERENCE');
  }
  for (const { session, items, skipped } of byId.values()) {
    if (session.status !== 'completed' || session.recordsDeleted) continue;
    for (const id of items.keys()) {
      if (!attemptIds.has(`${session.id}:${id}`) && !skipped.has(id)) throw new Error('BACKUP_REFERENCE');
    }
  }
  if (new Set(savedFeedback.map(note => note.id)).size !== savedFeedback.length || savedFeedback.some(note => note.profileId !== manifest.sourceProfileId || !attemptIds.has(note.attemptId))) throw new Error('BACKUP_REFERENCE');
  if (savedExposures.some(exposure => exposure.profileId !== manifest.sourceProfileId)) throw new Error('BACKUP_REFERENCE');
  for (const exposure of savedExposures) for (const contact of exposure.contacts ?? []) {
    const item = byId.get(contact.sessionId)?.items.get(contact.questionId);
    if (!item || item.material.rootId !== exposure.rootId || item.material.id !== contact.materialId || contact.variantGroup !== ('variantGroup' in item.question && item.question.variantGroup ? item.question.variantGroup : item.question.id)) throw new Error('BACKUP_REFERENCE');
  }
  const memoryIds = new Set(savedMemories.map(memory => memory.memoryId));
  if (memoryIds.size !== savedMemories.length) throw new Error('BACKUP_DUPLICATE');
  if (savedMemories.some(memory => memory.profileId !== manifest.sourceProfileId)) throw new Error('BACKUP_REFERENCE');
  // Document identities stay unique, and saved versions must belong to a document in the same backup.
  const writingIds = new Set(savedWritingDocuments.map(row => row.id));
  if (writingIds.size !== savedWritingDocuments.length || new Set(savedWritingVersions.map(row => `${row.id}/${row.revision}`)).size !== savedWritingVersions.length) throw new Error('BACKUP_DUPLICATE');
  if ([...savedWritingDocuments, ...savedWritingVersions].some(row => row.profileId !== manifest.sourceProfileId)) throw new Error('BACKUP_REFERENCE');
  if (savedWritingVersions.some(row => !writingIds.has(row.id))) throw new Error('BACKUP_REFERENCE');
  assertBackupObservations({ syncEvents: savedSyncEvents, syncBatches: savedSyncBatches, syncConflicts: savedSyncConflicts });
  const events = [...syncById.values()];
  const draftData: Pick<BackupInspection, 'archivedChoices' | 'practiceBases' | 'practiceEdits' | 'practiceForks' | 'partialDrafts' | 'practiceSkips' | 'followBrowser'> = {};
  const sessionHash = manifest.files['sessions.json'].sha256, eventHash = manifest.files['syncEvents.json'].sha256;
  if (expanded) {
    const file = files[recoveryName], meta = manifest.files[recoveryName];
    if (file.length !== meta.bytes || await sha256(file) !== meta.sha256) throw new Error('BACKUP_INTEGRITY');
    const { inspectRecovery } = await import('./practiceRecovery');
    const recovery = inspectRecovery(JSON.parse(decoder.decode(file)), savedSessions.filter(portableDraft),
      new Set(savedAttempts.map(row => row.sessionId)), sessionHash, eventHash, meta.count);
    if (recovery.followBrowser) draftData.followBrowser = true;
    if (recovery.skips) {
      const skipped = inspectSkips(recovery.skips, events);
      if (!skipped) throw new Error('BACKUP_REFERENCE');
      draftData.practiceSkips = skipped;
    }
    const rows = recovery.drafts;
    draftData.practiceBases = new Map(rows.flatMap(row => row.base ? [[row.id, row.base] as const] : []));
    draftData.practiceEdits = new Map(rows.flatMap(row => row.edits ? [[row.id, row.edits] as const] : []));
    draftData.practiceForks = new Map(rows.flatMap(row => row.fork ? [[row.id, row.fork] as const] : []));
    draftData.archivedChoices = new Map(rows.flatMap(row => row.choices ? [[row.id, row.choices] as const] : []));
    draftData.partialDrafts = new Set(rows.filter(row => row.partial).map(row => row.id));
  } else {
    const comment = comments.get('sessions.json'), editComment = comments.get('syncClocks.json');
    const bases = await inspectPracticeBases(comment, sessionHash, savedSessions);
    if (bases) {
      draftData.practiceBases = bases;
      draftData.practiceForks = await inspectPracticeForks(comments.get('memories.json'), new TextDecoder().decode(comment), savedSessions, bases);
    }
    if (editComment) draftData.practiceEdits = await inspectPracticeEdits(new TextDecoder().decode(editComment),
      await sha256(files['manifest.json']) + new TextDecoder().decode(comment), savedSessions, comments);
    draftData.practiceSkips = inspectSkips(await inspectFlags(comments.get('syncEvents.json'), skipPrefix, eventHash, events.length), events);
    const partial = await inspectFlags(comments.get('exposures.json'), partialPrefix, sessionHash, savedSessions.length);
    if (partial) draftData.partialDrafts = new Set(savedSessions.filter((row, i) => partial[i] === '1' && portableDraft(row)).map(row => row.id));
    if (await restoreLocalDetails(comments.get('writingVersions.json'), files['manifest.json'], savedSessions)) draftData.followBrowser = true;
  }
  const snapshot = syncSnapshot(events.filter(row => row.type === 'saved_item' || row.type === 'exposure' || learningEventTypes.includes(row.type)));
  const bookmarks = new Set(await Promise.all(savedMemories.map(row => syncReference(row.memoryId))));
  for (const [id, row] of snapshot.merged.savedItems) {
    if (row.payload.saved) bookmarks.add(id);
    else bookmarks.delete(id);
  }
  const roots = new Set(await Promise.all(savedExposures.map(row => syncReference(row.rootId))));
  for (const id of snapshot.merged.deletedExposures) roots.delete(id);
  for (const event of snapshot.merged.exposures) roots.add(event.payload.rootId);
  const disputes = new Set(draftData.practiceSkips?.map(row => row.payload.recordId));
  const visible = await learningAnswers(savedSessions, savedAttempts, snapshot, disputes);
  return {
    ...draftData,
    summary: {
      preferences: manifest.preferences, createdAt: manifest.createdAt, profileName: manifest.profileName,
      ...(manifest.nameIsCustom ? { nameIsCustom: true } : {}), sourceProfileId: manifest.sourceProfileId,
      sessions: savedSessions.length, attempts: visible.historyRecords.length + visible.answers.size,
      exposures: roots.size, memories: bookmarks.size, feedbackNotes: savedFeedback.length,
      documents: savedWritingDocuments.length, versions: savedWritingVersions.length, bytes: bytes.length,
    },
    records: {
      sessions: savedSessions, attempts: savedAttempts, exposures: savedExposures, memories: savedMemories,
      feedbackNotes: savedFeedback, syncEvents: savedSyncEvents, syncBatches: savedSyncBatches,
      syncClocks: savedSyncClocks, syncConflicts: savedSyncConflicts,
      writingDocuments: savedWritingDocuments, writingVersions: savedWritingVersions,
    },
  };
}

export async function importBackup(inspection: BackupInspection, accountId?: number, expectedActiveProfile?: string | null, signal?: AbortSignal, guestSource?: string, localEdits?: ReadonlyMap<string, string>) {
  const copyChats = guestSource && accountId && guestSource === inspection.summary.sourceProfileId
    ? (await import('./assistantSync')).copyGuestChats : undefined;
  signal?.throwIfAborted();
  if (expectedActiveProfile != null) profileIdSchema.parse(expectedActiveProfile);
  const id = crypto.randomUUID();
  // Local-only backups can use IDs outside the sync format.
  const oldClock = inspection.records.syncClocks[0];
  const source = profileIdSchema.safeParse(inspection.summary.sourceProfileId);
  const logicalProfileId = oldClock?.logicalProfileId ?? (source.success ? source.data : id);
  const association = accountId === undefined ? undefined : syncAccountSchema.parse({ accountId, profileId: logicalProfileId });
  const ids = new Map(inspection.records.sessions.map(session => [session.id, crypto.randomUUID()]));
  const importedSessions = inspection.records.sessions.map(session => ({ ...session, id: ids.get(session.id)!, syncSessionId: session.syncSessionId ?? session.id, profileId: id, owner: undefined, leaseUntil: 0 }));
  const importedAttempts = inspection.records.attempts.map(attempt => ({ ...attempt, id: `${ids.get(attempt.sessionId)}:${attempt.questionId}`, syncRecordId: attempt.syncRecordId ?? attempt.id, sessionId: ids.get(attempt.sessionId)!, profileId: id }));
  const attemptIds = new Map(inspection.records.attempts.map((attempt, index) => [attempt.id, importedAttempts[index].id]));
  const importedExposures = inspection.records.exposures.map(exposure => ({ ...exposure, profileId: id, ...(exposure.contacts ? { contacts: exposure.contacts.map(contact => ({ ...contact, sessionId: ids.get(contact.sessionId)! })) } : {}) }));
  const importedMemories = inspection.records.memories.map(memory => ({ ...memory, profileId: id }));
  const importedFeedback = inspection.records.feedbackNotes.map(note => ({ ...note, id: crypto.randomUUID(), profileId: id, attemptId: attemptIds.get(note.attemptId)! }));
  await db.transaction('rw', [profiles, sessions, attempts, exposures, memories, feedbackNotes, settings, db.table('syncEvents'), db.table('syncBatches'), db.table('syncClocks'), db.table('syncConflicts'), db.table('writingDocuments'), db.table('writingVersions')], async () => {
    signal?.throwIfAborted();
    if (expectedActiveProfile !== undefined && (((await settings.get('activeProfile'))?.value ?? null) !== expectedActiveProfile || expectedActiveProfile !== null && !await profiles.get(expectedActiveProfile))) throw new Error('SYNC_SCOPE_CHANGED');
    if (guestSource && guestSource !== expectedActiveProfile && !await profiles.get(guestSource)) throw new Error('SYNC_SCOPE_CHANGED');
    assertBackupObservations(inspection.records);
    await profiles.add({ id, preferences: inspection.summary.preferences, name: inspection.summary.profileName, ...(inspection.summary.nameIsCustom ? { nameIsCustom: true } : {}), createdAt: new Date().toISOString() });
    if (inspection.followBrowser) await settings.put({ key: `profile:${id}:followBrowser`, value: '1' });
    await sessions.bulkAdd(importedSessions);
    if (inspection.partialDrafts?.size) await settings.bulkPut([...inspection.partialDrafts].map(original => ({
      key: partialDraftKey(id, ids.get(original)!), value: '1',
    })));
    await attempts.bulkAdd(importedAttempts);
    await exposures.bulkAdd(importedExposures);
    await memories.bulkAdd(importedMemories);
    await feedbackNotes.bulkAdd(importedFeedback);
    // Document ids stay as saved: the profile id is regenerated, so they cannot collide here.
    await db.table('writingDocuments').bulkAdd(inspection.records.writingDocuments.map(row => ({ ...row, profileId: id })));
    await db.table('writingVersions').bulkAdd(inspection.records.writingVersions.map(row => ({ ...row, profileId: id })));
    await db.table('syncEvents').bulkAdd(inspection.records.syncEvents.map(row => ({ ...row, profileId: id })));
    // Do not inherit another account's acknowledgement during explicit imports.
    await db.table('syncBatches').bulkAdd(inspection.records.syncBatches.map(row => ({ ...row, profileId: id, ...(association && row.state !== 'conflict' ? { state: 'pending' } : {}) })));
    await db.table('syncConflicts').bulkAdd(inspection.records.syncConflicts.map(row => ({ ...row, profileId: id })));
    await db.table('syncClocks').add({ profileId: id, deviceId: crypto.randomUUID(), counter: oldClock?.counter ?? 0, logicalProfileId });
    if (inspection.practiceSkips) await recordSkips(id, inspection.practiceSkips);
    // Keep the original clock local. A first download advances the new
    // device's clock even while an editor is still holding this draft.
    const active = inspection.records.sessions.filter(portableDraft);
    if (active.length) await settings.bulkPut(active.flatMap(row => {
      const sessionId = row.syncSessionId ?? row.id;
      const prior = copyChats && guestSource ? localEdits?.get(restoredEditKey(guestSource, sessionId)) : undefined;
      const edits: RestoredEdits = parseRestoredEdits(prior) ?? inspection.practiceEdits?.get(row.id) ?? { drafts: [], skipped: [], savedAt: row.draftSavedAt,
        counter: oldClock?.counter, deviceId: oldClock?.deviceId };
      const base = inspection.practiceBases?.get(row.id) ?? edits.base;
      const marker = { key: restoredEditKey(id, sessionId), value: JSON.stringify({ ...edits, base }) };
      const fork = inspection.practiceForks?.get(row.id);
      const choices = inspection.archivedChoices?.get(row.id);
      const archived = choices && { session: ids.get(row.id)!, contentHash: row.contentHash, choices };
      // Keep the base unverified until the referenced sync history arrives.
      return [
        marker,
        ...(base && fork ? [{ key: practiceBaseKey(id, sessionId), value: '', deferred: fork.deferred }] : []),
        ...(archived || base && fork ? [{ key: draftChoiceKey(id, sessionId), value: JSON.stringify(fork?.choices ?? []), archived }] : []),
      ];
    }));
    if (copyChats && guestSource) await copyChats(guestSource, id);
    if (association) await settings.put({ key: `profile:${id}:syncAccount`, value: JSON.stringify(association) });
    await settings.put({ key: 'activeProfile', value: id });
    signal?.throwIfAborted();
  });
  return id;
}
