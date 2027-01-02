import { compareTimestamps } from '../shared/timestamps';
import Dexie from 'dexie';
import { sha256Hex } from '../shared/digest';
import { attempts, db, draftChoiceKey, exposures, feedbackNotes, profiles, requireActiveProfile, restoredEditKey, sessionInUse, sessions, settings, syncClocks, syncEvents, type Attempt, type Session } from './db';
import { appendSyncEvent, boundedAttempts, boundedReferences, practiceGuardKey, practiceRecordIds, readSyncEvents, readSyncSnapshot, receivedPurgeKey, resealedPartKey, syncReference, type StoredBatch, type StoredEvent } from './sync';
import { activeSyncLease } from './syncClient';
import { batchExtension, exposureContactKey, projectSyncEvents, type SyncEvent } from '../shared/sync';
import { questions } from '../shared/content';
import { draftsOf } from '../shared/practiceWorkspace';
import { orderedExposure, type Exposure } from '../shared/exposure';
import { profileIdSchema } from '../shared/repository';
import { pendingViewKey, readWritingRevisions, writingPositionKey } from './writing';
import { clearTreeEngineModes } from './treeEnginePreference';
import { samePracticeSessions } from './practice';
import { indexCompletions } from './progress';
import { preserveSkips } from './practiceSkips';

export class ProfileDocumentsChanged extends Error {
  constructor(readonly documents: ReadonlyMap<string, string>) { super('WRITING_CONFLICT'); }
}

export async function deleteLocalProfile(profileId: string, expectedName: string, expectedDocuments: ReadonlyMap<string, string> = new Map()) {
  profileIdSchema.parse(profileId);
  const remove = () => db.transaction('rw', db.tables, async () => {
    const profile = await profiles.get(profileId);
    if (!profile || profile.name !== expectedName || (await settings.get('activeProfile'))?.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const isBusy = await Dexie.waitFor(sessionInUse());
    if (await sessions.where('profileId').equals(profileId).filter(isBusy).first()) throw new Error('BUSY');
    const lease = await settings.get(`profile:${profileId}:syncLease`);
    if (lease && activeSyncLease(lease.value)) throw new Error('BUSY');
    const documents = await readWritingRevisions(profileId);
    if (documents.size !== expectedDocuments.size || [...documents].some(([id, revision]) => expectedDocuments.get(id) !== revision)) {
      throw new ProfileDocumentsChanged(documents);
    }
    for (const table of db.tables) {
      if (table.name === 'profiles' || table.name === 'settings') continue;
      // Keep the shared device key. Remove only stray key rows assigned to the deleted profile.
      if (table.name === 'aiVaultDevice') { await table.filter((row: { profileId?: string }) => row.profileId === profileId).delete(); continue; }
      if (table.name === 'exposures') await table.where('[profileId+rootId]').between([profileId, Dexie.minKey], [profileId, Dexie.maxKey]).delete();
      else await table.where('profileId').equals(profileId).delete();
    }
    await settings.where('key').startsWith(`profile:${profileId}:`).delete();
    await profiles.delete(profileId);
    // Keep only an opaque local marker so delayed writes cannot resurrect deleted data.
    await syncClocks.put({ profileId, deviceId: crypto.randomUUID(), counter: 0, deleted: true });
    let next = await profiles.toCollection().first();
    if (!next) {
      next = { id: crypto.randomUUID(), name: 'Local profile', createdAt: new Date().toISOString() };
      await profiles.add(next);
    }
    await settings.put({ key: 'activeProfile', value: next.id });
    return next.id;
  });
  const next = typeof navigator !== 'undefined' && navigator.locks
    ? await navigator.locks.request(`lingfern-sync:${profileId}`, { ifAvailable: true }, lock => {
      if (!lock) throw new Error('BUSY');
      return remove();
    }) : await remove();
  try { localStorage.removeItem(writingPositionKey(profileId)); } catch { /* Storage may be unavailable. */ }
  try {
    sessionStorage.removeItem(pendingViewKey(profileId, 'rails'));
    sessionStorage.removeItem(pendingViewKey(profileId, 'selected'));
  } catch { /* Storage may be unavailable. */ }
  try { clearTreeEngineModes(profileId); } catch { /* Storage may be unavailable. */ }
  return next;
}

function contactRange(contacts: NonNullable<Exposure['contacts']>) {
  let { firstSeenAt, lastSeenAt } = contacts[0];
  for (const contact of contacts) {
    if (compareTimestamps(contact.firstSeenAt, firstSeenAt) < 0) firstSeenAt = contact.firstSeenAt;
    if (compareTimestamps(contact.lastSeenAt, lastSeenAt) > 0) lastSeenAt = contact.lastSeenAt;
  }
  return { firstSeenAt, lastSeenAt };
}

// A legacy session or question can contain colons. Long pairs use a bounded
// reference. Match these records against actual questions, not just prefixes.
async function deletedPractice(profileId: string, events: SyncEvent[], deleted: ReadonlySet<string>, local: Session[]) {
  const removed = new Set<string>(), affected = new Set<string>();
  const unresolved = new Map<string, string>();
  for (const event of events) {
    if (event.type !== 'deletion' || event.payload.target !== 'record') continue;
    const { targetId } = event.payload, colon = targetId.indexOf(':');
    if (colon < 0) continue;
    if (colon === targetId.lastIndexOf(':') && !/^sha256:[a-f0-9]{64}$/.test(targetId)) affected.add(targetId.slice(0, colon));
    else unresolved.set(targetId, event.id);
  }
  // Restart markers already identify the logical session on every device.
  if (unresolved.size) {
    const contacts = events.flatMap(event => event.type === 'deletion' && event.payload.target === 'exposure_contact' ? [event.payload] : []);
    const keys = await Dexie.waitFor(Promise.all(contacts.map(item => syncReference(item.sessionId + ':' + item.questionId))));
    for (const [index, key] of keys.entries()) if (unresolved.delete(key)) affected.add(contacts[index].sessionId);
  }
  // A progress page may arrive after the lesson was erased. Keep only a
  // session digest under its original deletion event, never lesson text.
  const prefix = `profile:${profileId}:practiceDeleted:`;
  async function matches(id: string, lesson: Session['lesson']) {
    const ids = questions(lesson).map(item => item.question.id);
    const reference = await practiceRecordIds(id, ids);
    const markers = ids.map(reference);
    const match = markers.find(marker => deleted.has(marker));
    if (match && !affected.has(id)) {
      affected.add(id);
      const event = unresolved.get(match);
      if (event) await settings.put({ key: prefix + event, value: await Dexie.waitFor(sha256Hex(id)) });
    }
    return !!match && markers.every(marker => deleted.has(marker));
  }
  const known = new Set<string>();
  for (const session of local) {
    const id = session.syncSessionId ?? session.id;
    known.add(id);
    if (await matches(id, session.lesson)) removed.add(session.id);
  }
  if (!unresolved.size) return { removed, affected };
  const candidates = new Set<string>(), lessons: Extract<SyncEvent, { type: 'practice_part' }>[] = [];
  const progress = new Map<string, string>();
  await db.table<StoredEvent>('syncEvents').where('[profileId+type]').equals([profileId, 'practice_part']).each(event => {
    if (event.type !== 'practice_part' || known.has(event.payload.sessionId) || affected.has(event.payload.sessionId)) return;
    candidates.add(event.payload.sessionId);
    if (event.payload.kind === 'lesson') lessons.push(event);
    else {
      const { sessionId, contentHash } = event.payload;
      const prior = progress.get(sessionId);
      progress.set(sessionId, prior === undefined || prior === contentHash ? contentHash : '');
    }
  });
  if (candidates.size) {
    const keys = events.flatMap(event => event.type === 'deletion' && event.payload.target === 'record'
      && unresolved.has(event.payload.targetId) ? [prefix + event.id] : []);
    const cached = new Set((await settings.bulkGet(keys)).flatMap(row => row ? [row.value] : []));
    if (cached.size) {
      const hashes = await Dexie.waitFor(Promise.all([...candidates].map(id => sha256Hex(id))));
      let index = 0;
      for (const id of candidates) if (cached.has(hashes[index++])) affected.add(id);
    }
    const unknown = lessons.filter(row => !affected.has(row.payload.sessionId));
    if (unknown.length) {
      const { practiceLessons } = await Dexie.waitFor(import('./practiceSync'));
      for (const [id, lesson] of await practiceLessons(unknown)) {
        progress.delete(id);
        await matches(id, lesson);
      }
    }
    // A progress page can precede all lesson bytes. Require one undisputed
    // completion with the exact bounded key and the same lesson digest.
    if ([...progress].some(([id, hash]) => hash && !affected.has(id))) {
      const records = (await readSyncEvents(profileId, db, ['completion'])).filter(event => event.type === 'completion')
        .filter(row => unresolved.has(row.payload.recordId));
      const owners = [...indexCompletions(records).byRecord.values()].map(row => row.payload)
        .filter(row => progress.get(row.sessionId) === row.contentHash && !affected.has(row.sessionId));
      const refs = await Dexie.waitFor(Promise.all(owners.map(row => syncReference(row.sessionId + ':' + row.questionId))));
      for (const [index, owner] of owners.entries()) if (refs[index] === owner.recordId) affected.add(owner.sessionId);
    }
  }
  return { removed, affected };
}

async function profileAnswers(profileId: string) {
  return boundedAttempts(await attempts.where('profileId').equals(profileId).toArray());
}

export const partialDraftKey = (profileId: string, id: string) => `profile:${profileId}:partialDraft:${id}`;

async function purge(profileId: string, knownAnswers?: Attempt[]) {
  const { events, merged: projected } = await readSyncSnapshot(profileId, db, ['deletion']);
  const deleted = projected.deletedRecords;
  const localSessions = deleted.size ? await sessions.where('profileId').equals(profileId).toArray() : [];
  const { removed, affected: affectedSessions } = await deletedPractice(profileId, events, deleted, localSessions);
  // Only a locally submitted answer can trigger draft cleanup. A peer may
  // delete its own submission while this device still has a private draft.
  const prefix = partialDraftKey(profileId, '');
  const partialKeys = deleted.size ? await settings.where('key').startsWith(prefix).primaryKeys() : [];
  const previous = new Set(partialKeys.map(key => key.slice(prefix.length))), retainedDrafts = new Set<string>();
  const submitted = new Map<string, Set<string>>();
  if (previous.size) for (const session of localSessions) {
    if (previous.has(session.id) && affectedSessions.has(session.syncSessionId ?? session.id)) submitted.set(session.id, new Set());
  }
  if (deleted.size) await preserveSkips(profileId, deleted, affectedSessions, localSessions);
  const erasedEdits = [...affectedSessions].flatMap(id => [restoredEditKey(profileId, id), draftChoiceKey(profileId, id)]);
  if (erasedEdits.length) await settings.bulkDelete(erasedEdits);
  if (deleted.size) {
    // Reseal surviving events with their original IDs.
    const batches = db.table<StoredBatch, [string, string, string]>('syncBatches');
    // Do not deserialize writing documents, artwork and chats on every history refresh.
    const keys = await batches.where('profileId').equals(profileId).primaryKeys();
    const erased = (event: SyncEvent) =>
      event.type === 'submitted_answer' && deleted.has(event.payload.recordId)
      || event.type === 'practice_part' && affectedSessions.has(event.payload.sessionId);
    const answerBatches = await batches.bulkGet(keys.filter(key => [8, 9].includes(batchExtension(key[2]))));
    const affected = answerBatches.filter((row): row is StoredBatch => !!row && row.state !== 'conflict' && row.batch.events.some(erased));
    const removed = new Map(affected.map(row => [row.deviceId + '/' + row.batchId, row]));
    // Keep the verified blob identity, never the removed text. A changed blob
    // or a different binding must still go through normal verification.
    if (removed.size) await db.table('syncReceipts').where('profileId').equals(profileId)
      .filter(row => removed.get(row.deviceId + '/' + row.batchId)?.hash === row.hash).modify({ answersPurged: true });
    await batches.bulkDelete(affected.map(row => [profileId, row.deviceId, row.batchId]));
    // A following page can replace exactly as many received batches as we removed.
    if (affected.some(row => row.state === 'received')) {
      await settings.put({ key: receivedPurgeKey(profileId), value: crypto.randomUUID() });
    }
    // ZIP merges require downloaded progress. A local upload alone is insufficient.
    const retained: { key: string; value: string }[] = [], discarded = new Set<string>();
    await syncEvents.where('[profileId+type]').anyOf([[profileId, 'submitted_answer'], [profileId, 'practice_part']])
      .filter((row: StoredEvent) => erased(row) || removed.has(row.deviceId + '/' + row.batchId))
      .modify(function (this: { value?: StoredEvent }, row: StoredEvent) {
        if (erased(row)) {
          if (row.type === 'practice_part') {
            discarded.add(practiceGuardKey(profileId, row.payload.sessionId));
            if (row.payload.kind === 'progress') discarded.add(resealedPartKey(profileId, row.id));
          }
          delete this.value;
        } else {
          const state = removed.get(row.deviceId + '/' + row.batchId)?.state;
          if (row.type === 'practice_part' && row.payload.kind === 'progress' && (state === 'confirmed' || state === 'received')) {
            retained.push({ key: resealedPartKey(profileId, row.id), value: state });
          }
          delete row.batchId;
        }
      });
    if (retained.length) {
      // A second purge can discard a locally resealed copy of the same received part.
      const prior = await settings.bulkGet(retained.map(row => row.key));
      await settings.bulkPut(retained.filter((_, i) => prior[i]?.value !== 'received'));
    }
    if (discarded.size) await settings.bulkDelete([...discarded]);
    // Group erased answers before touching the potentially large lesson snapshot.
    const ids: string[] = [];
    const answers = knownAnswers ?? await profileAnswers(profileId);
    for (const attempt of answers) {
      if (!deleted.has(attempt.syncRecordId ?? attempt.id)) continue;
      ids.push(attempt.id);
      if (!submitted.has(attempt.sessionId)) submitted.set(attempt.sessionId, new Set());
    }
    // Never recover a submitted answer from a duplicate draft.
    if (submitted.size) for (const attempt of answers) submitted.get(attempt.sessionId)?.add(attempt.questionId);
    if (ids.length) {
      await feedbackNotes.where('attemptId').anyOf(ids).filter(note => note.profileId === profileId).delete();
      await attempts.bulkDelete(ids);
    }
  }
  for (const session of localSessions) if (removed.has(session.id) && (session.practiceGroupId || session.checkGroupId) && localSessions.some(sibling => !removed.has(sibling.id)
    && (!!session.practiceGroupId && sibling.practiceGroupId === session.practiceGroupId || !!session.checkGroupId && sibling.checkGroupId === session.checkGroupId))) removed.delete(session.id);
  for (const session of localSessions) {
    const answered = submitted.get(session.id);
    if (!answered || removed.has(session.id)) continue;
    if (session.status === 'active' && session.lesson.mode !== 'check' && !session.lesson.organization) {
      const { workspace } = session;
      const entries = Object.entries(draftsOf(session.lesson, session));
      const ids = [...entries.map(([id]) => id), ...(workspace?.skipped ?? [])];
      const reference = await practiceRecordIds(session.syncSessionId ?? session.id, ids);
      const keep = (id: string) => !answered.has(id) && !deleted.has(reference(id));
      const surviving = entries.filter(([id]) => keep(id));
      if (surviving.length) {
        retainedDrafts.add(session.id);
        const skipped = workspace?.skipped?.filter(keep);
        if (previous.has(session.id) && !session.readingAnnotations && surviving.length + (skipped?.length ?? 0) === ids.length) continue;
        await sessions.update(session.id, {
          readingAnnotations: undefined, draft: workspace ? undefined : session.draft,
          workspace: workspace && { ...workspace, drafts: Object.fromEntries(surviving), skipped: skipped?.length ? skipped : undefined },
        });
        continue;
      }
    }
    await sessions.update(session.id, { workspace: undefined, localHints: undefined, draft: undefined, draftSavedAt: undefined, readingAnnotations: undefined, recordsDeleted: true, owner: undefined, leaseUntil: 0 });
  }
  const additions = [...retainedDrafts].filter(id => !previous.has(id));
  const stale = partialKeys.filter(key => !retainedDrafts.has(key.slice(prefix.length)));
  if (additions.length) await settings.bulkPut(additions.map(id => ({ key: prefix + id, value: '1' })));
  if (stale.length) await settings.bulkDelete(stale);
  const roots = new Set(projected.deletedExposures);
  for (const event of events) if (event.type === 'deletion' && event.payload.target === 'exposure_contact') roots.add(event.payload.targetId);
  const syncIds = new Map<string, string>();
  for (const session of localSessions) {
    syncIds.set(session.id, session.syncSessionId ?? session.id);
    if (removed.has(session.id)) for (const material of session.lesson.materials) roots.add(material.rootId);
  }
  if (roots.size) await purgeContacts(profileId, roots, syncIds, removed, projected);
  if (removed.size) await sessions.bulkDelete([...removed]);
  return retainedDrafts;
}

async function purgeContacts(profileId: string, roots: Set<string>, syncIds: Map<string, string>, removed: Set<string>,
  { deletedExposures, deletedContacts, deletedRecords }: ReturnType<typeof projectSyncEvents>) {
  type Detached = { exposure: Exposure; restarted: boolean; remembered: boolean; before: boolean; after: boolean };
  const detached = new Map<string, Detached>();
  for (const record of await exposures.bulkGet([...roots].map(root => [profileId, root]))) {
    if (!record) continue;
    const exposure = orderedExposure(record);
    const { rootId, contacts } = exposure;
    if (deletedExposures.has(rootId)) { await exposures.delete([profileId, rootId]); continue; }
    if (!contacts) continue;
    // A legacy material can have an earlier or later visit without a contact.
    const range = contacts.length ? contactRange(contacts) : undefined;
    const before = !!range && compareTimestamps(exposure.firstSeenAt, range.firstSeenAt) < 0;
    const after = !!range && !!exposure.lastSeenAt && compareTimestamps(exposure.lastSeenAt, range.lastSeenAt) > 0;
    const kept = [];
    let restarted = false, remembered = false;
    for (const contact of contacts) {
      let sessionId = syncIds.get(contact.sessionId);
      if (!sessionId) {
        sessionId = (await sessions.get(contact.sessionId))?.syncSessionId ?? contact.sessionId;
        syncIds.set(contact.sessionId, sessionId);
      }
      const key = exposureContactKey({ rootId, sessionId, questionId: contact.questionId });
      if (deletedContacts.has(key)) restarted = true;
      else if (removed.has(contact.sessionId)) remembered = true;
      else kept.push(contact);
    }
    if (kept.length) {
      if (kept.length === contacts.length) continue;
      const times = contactRange(kept);
      if (before) times.firstSeenAt = exposure.firstSeenAt;
      if (after) times.lastSeenAt = exposure.lastSeenAt!;
      await exposures.put({ ...exposure, contacts: kept, ...times });
    } else if (deletedContacts.size || before || after) {
      detached.set(rootId, { exposure, restarted, remembered, before, after });
    } else if (contacts.length) await exposures.put({ ...exposure, contacts: [] });
  }
  if (!detached.size) return;
  // Deletion pages can arrive in either order. Match the logical contact
  // after a record deletion has removed local IDs, even across a ZIP restore.
  const history = (await db.table<StoredEvent>('syncEvents').where('[profileId+type]').equals([profileId, 'exposure']).toArray())
    .filter((row): row is Extract<StoredEvent, { type: 'exposure' }> => row.type === 'exposure' && detached.has(row.payload.rootId));
  const records = await Dexie.waitFor(Promise.all(history.map(({ payload }) => syncReference(payload.sessionId + ':' + payload.questionId))));
  for (const [index, { payload, occurredAt }] of history.entries()) {
    if (!deletedRecords.has(records[index])) continue;
    const item = detached.get(payload.rootId)!;
    if (compareTimestamps(item.exposure.firstSeenAt, occurredAt) === 0) item.before = false;
    if (item.exposure.lastSeenAt && compareTimestamps(item.exposure.lastSeenAt, occurredAt) === 0) item.after = false;
    if (deletedContacts.has(exposureContactKey(payload))) item.restarted = true;
    else item.remembered = true;
  }
  for (const [rootId, { exposure, restarted, remembered, before, after }] of detached) {
    if (before || after) await exposures.put({ ...exposure, contacts: undefined });
    else if (restarted && !remembered) await exposures.delete([profileId, rootId]);
    else if (exposure.contacts?.length) await exposures.put({ ...exposure, contacts: [] });
  }
}

// Retain immutable batches and minimal tombstones; erase private answers and feedback.
export async function purgeDeletedRecords(profileId: string) {
  profileIdSchema.parse(profileId);
  return db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], () => purge(profileId));
}

// A legacy composite ID or imported alias can refer to multiple exercises.
async function checkRecordOwners(profileId: string, targets: ReadonlySet<string>, answers: readonly Attempt[]) {
  const ambiguous = [...targets].some(id => id.startsWith('sha256:') || id.indexOf(':') !== id.lastIndexOf(':'));
  const aliases = answers.filter(row => row.syncRecordId && targets.has(row.syncRecordId));
  if (!ambiguous && !aliases.length) return;
  const owners = new Map<string, string>();
  const claim = (record: string, session: string, question: string) => {
    if (!targets.has(record)) return;
    const owner = JSON.stringify([session, question]);
    if (owners.has(record) && owners.get(record) !== owner) throw new Error('CONFLICT');
    owners.set(record, owner);
  };
  const local = await sessions.where('profileId').equals(profileId).toArray();
  const logical = new Map(local.map(row => [row.id, row.syncSessionId ?? row.id]));
  let legacy = false;
  for (const row of aliases) {
    const id = logical.get(row.sessionId);
    if (!id) throw new Error('CONFLICT');
    claim(row.syncRecordId!, id, row.questionId);
    if (row.syncRecordId !== id + ':' + row.questionId) legacy = true;
  }
  if (!ambiguous && !legacy) return;
  const lessons = new Map(local.map(row => [row.syncSessionId ?? row.id, row.lesson]));
  const copies: SyncEvent[] = [];
  for (const event of await readSyncEvents(profileId, db, ['completion', 'practice_part'])) {
    if (event.type === 'completion') claim(event.payload.recordId, event.payload.sessionId, event.payload.questionId);
    if (event.type === 'practice_part' && event.payload.kind === 'lesson' && !lessons.has(event.payload.sessionId)) copies.push(event);
  }
  if (copies.length) {
    const { practiceLessons } = await Dexie.waitFor(import('./practiceSync'));
    for (const [id, lesson] of await practiceLessons(copies)) lessons.set(id, lesson);
  }
  for (const [id, lesson] of lessons) {
    const ids = questions(lesson).map(({ question }) => question.id);
    const reference = await practiceRecordIds(id, ids);
    for (const question of ids) claim(reference(question), id, question);
  }
}

export async function deleteLearningRecord(profileId: string, recordId: string) {
  profileIdSchema.parse(profileId);
  const event = await boundedReferences({ type: 'deletion', payload: { target: 'record', targetId: recordId } });
  if (event.type !== 'deletion') throw new Error('NOT_FOUND');
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    await requireActiveProfile(profileId);
    const answers = await profileAnswers(profileId);
    const local = answers.find(attempt => (attempt.syncRecordId ?? attempt.id) === event.payload.targetId);
    const { merged: projected } = await readSyncSnapshot(profileId, db, ['completion', 'deletion']);
    const summary = projected.completions.find(item => item.payload.recordId === event.payload.targetId);
    if (!local && !summary && !projected.deletedRecords.has(event.payload.targetId)) throw new Error('NOT_FOUND');
    // A restored draft can share a peer's summary ID without having a local attempt yet.
    const session = local ? await sessions.get(local.sessionId) : summary && await sessions.where('profileId').equals(profileId)
      .filter(row => (row.syncSessionId ?? row.id) === summary.payload.sessionId).first();
    if (local && !session) throw new Error('BUSY');
    if (session) {
      if (session.profileId !== profileId || session.status === 'active') throw new Error('BUSY');
      const isBusy = await Dexie.waitFor(sessionInUse());
      if (isBusy(session)) throw new Error('BUSY');
    }
    if (!projected.deletedRecords.has(event.payload.targetId)) {
      await checkRecordOwners(profileId, new Set([event.payload.targetId]), answers);
      await appendSyncEvent(profileId, event);
    }
    await purge(profileId, answers);
  });
}

export async function restartPractice(profileId: string, sessionId: string, shown?: readonly Session[], responses?: string) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    await requireActiveProfile(profileId);
    const current = await sessions.get(sessionId);
    if (!current || current.profileId !== profileId) throw new Error('NOT_FOUND');
    if (current.lesson.mode === 'check' || current.checkGroupId || current.status !== 'active') throw new Error('PRACTICE_RESTRICTED');
    const selected = current.practiceGroupId
      ? await sessions.where('profileId').equals(profileId).filter(session => session.practiceGroupId === current.practiceGroupId).toArray()
      : [current];
    if (selected.some(session => session.profileId !== profileId || session.lesson.mode === 'check' || session.checkGroupId || session.lesson.mode !== current.lesson.mode || !['active', 'completed'].includes(session.status))
      || current.practiceGroupId && (selected.length !== 2 || new Set(selected.map(session => session.lesson.skill)).size !== 2)) throw new Error('PRACTICE_RESTRICTED');
    if (shown && !samePracticeSessions(shown, selected)) throw new Error('CONFLICT');
    if (selected.some(await Dexie.waitFor(sessionInUse()))) throw new Error('BUSY');
    await deleteSessions(profileId, selected, true, responses);
  });
}

const inSessionGroup = (current: Session) => (session: Session) => session.id === current.id
  || !!current.practiceGroupId && session.practiceGroupId === current.practiceGroupId
  || !!current.checkGroupId && session.checkGroupId === current.checkGroupId;

async function sessionAnswers(profileId: string, selected: readonly Session[]) {
  const ids = selected.map(row => row.id).sort();
  const groups = await Promise.all(ids.map(id => attempts.where('sessionId').equals(id).toArray()));
  return groups.flat().filter(row => row.profileId === profileId);
}

// Grades and feedback can change without changing the session. Notes are append-only.
async function responseSnapshot(profileId: string, answers: readonly Attempt[]) {
  const notes = await feedbackNotes.where('attemptId').anyOf(answers.map(item => item.id)).filter(row => row.profileId === profileId).primaryKeys();
  return JSON.stringify([answers, notes]);
}

export function prepareSessionResponses(profileId: string, selected: readonly Session[]) {
  const read = () => db.transaction('r', attempts, feedbackNotes, async () => responseSnapshot(profileId, await sessionAnswers(profileId, selected))).catch(error => ({ error }));
  let snapshot = read();
  return async () => {
    const responses = await snapshot;
    if (typeof responses !== 'string') { snapshot = read(); throw responses.error; }
    return responses;
  };
}

export function prepareSessionDeletion(profileId: string, current: Session, history: readonly Session[]) {
  const selected = current.practiceGroupId || current.checkGroupId ? history.filter(inSessionGroup(current)) : [current];
  const read = prepareSessionResponses(profileId, selected);
  return async () => deleteLearningSession(profileId, current.id, { selected, responses: await read() });
}

export async function deleteLearningSession(profileId: string, sessionId: string, shown?: { selected: readonly Session[]; responses: string }) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    await requireActiveProfile(profileId);
    const current = await sessions.get(sessionId);
    if (!current || current.profileId !== profileId) throw new Error('NOT_FOUND');
    const selected = current.practiceGroupId || current.checkGroupId
      ? await sessions.where('profileId').equals(profileId).filter(inSessionGroup(current)).toArray()
      : [current];
    if (selected.some(await Dexie.waitFor(sessionInUse()))) throw new Error('BUSY');
    if (shown && !samePracticeSessions(shown.selected, selected)) throw new Error('CONFLICT');
    await deleteSessions(profileId, selected, false, shown?.responses);
  });
}

async function deleteSessions(profileId: string, selected: Session[], removeExposure: boolean, responses?: string) {
  const answers = await sessionAnswers(profileId, selected);
  if (responses !== undefined && responses !== await responseSnapshot(profileId, answers)) throw new Error('CONFLICT');
  const original = projectSyncEvents(await readSyncEvents(profileId, db, ['deletion']));
  const recordIds = new Set(answers.map(row => row.syncRecordId ?? row.id));
  for (const session of selected) {
    for (const item of questions(session.lesson)) {
      recordIds.add(`${session.syncSessionId ?? session.id}:${item.question.id}`);
      if (removeExposure) {
        const marker = await Dexie.waitFor(boundedReferences({ type: 'deletion', payload: { target: 'exposure_contact', targetId: item.material.rootId, sessionId: session.syncSessionId ?? session.id, questionId: item.question.id } }));
        if (marker.type === 'deletion' && marker.payload.target === 'exposure_contact' && !original.deletedContacts.has(exposureContactKey({ ...marker.payload, rootId: marker.payload.targetId }))) await appendSyncEvent(profileId, marker);
      }
    }
  }
  const targets = new Set(await Dexie.waitFor(Promise.all([...recordIds].map(syncReference))));
  const allAnswers = await profileAnswers(profileId);
  await checkRecordOwners(profileId, targets, allAnswers);
  for (const targetId of targets) if (!original.deletedRecords.has(targetId)) {
    await appendSyncEvent(profileId, { type: 'deletion', payload: { target: 'record', targetId } });
  }
  // Resolve restored contact IDs before removing immutable snapshots.
  await purge(profileId, allAnswers);
  for (const session of selected) {
    await attempts.where('sessionId').equals(session.id).filter(attempt => attempt.profileId === profileId).delete();
    await sessions.delete(session.id);
  }
}
