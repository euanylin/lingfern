import Dexie from 'dexie';
import { attempts, db, exposures, feedbackNotes, profiles, sessionInUse, sessions, settings, syncClocks, syncEvents, type Session } from './db';
import { appendSyncEvent, boundedReferences, readSyncEvents, type StoredBatch, type StoredEvent } from './sync';
import { batchExtension, exposureContactKey, projectSyncEvents, type SyncEvent } from '../shared/sync';
import { questions } from '../shared/content';
import { profileIdSchema } from '../shared/repository';
import { writingPositionKey } from './writing';

export async function deleteLocalProfile(profileId: string, expectedName: string) {
  profileIdSchema.parse(profileId);
  const remove = () => db.transaction('rw', db.tables, async () => {
    const profile = await profiles.get(profileId);
    if (!profile || profile.name !== expectedName || (await settings.get('activeProfile'))?.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const isBusy = await Dexie.waitFor(sessionInUse());
    if (await sessions.where('profileId').equals(profileId).filter(isBusy).first()) throw new Error('BUSY');
    const lease = await settings.get(`profile:${profileId}:syncLease`);
    if (lease && JSON.parse(lease.value).expiresAt > Date.now()) throw new Error('BUSY');
    for (const table of db.tables) {
      if (table.name === 'profiles' || table.name === 'settings') continue;
      // The device key is shared by every profile and holds no learner data; only stray rows that
      // claim this profile are removed, so the shared key survives.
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
  return next;
}

async function purge(profileId: string) {
  const projected = projectSyncEvents(await readSyncEvents(profileId, db, ['deletion']));
  const deleted = projected.deletedRecords;
  if (deleted.size) {
    // Discard local copies containing erased answers, never edit a sealed batch.
    // Other answers retain their event IDs and can be sealed again independently.
    const batches = db.table<StoredBatch, [string, string, string]>('syncBatches');
    // Do not deserialize writing documents, artwork and chats on every history refresh.
    const keys = await batches.where('profileId').equals(profileId).primaryKeys();
    const affectedSessions = new Set([...deleted].map(id => id.split(':')[0]));
    const erased = (event: SyncEvent) =>
      event.type === 'submitted_answer' && deleted.has(event.payload.recordId)
      || event.type === 'practice_part' && affectedSessions.has(event.payload.sessionId);
    const answers = await batches.bulkGet(keys.filter(key => [8, 9].includes(batchExtension(key[2]))));
    const affected = answers.filter((row): row is StoredBatch => !!row && row.state !== 'conflict' && row.batch.events.some(erased));
    const removed = new Map(affected.map(row => [row.deviceId + '/' + row.batchId, row.hash]));
    // Keep the verified blob identity, never the removed text. A changed blob
    // or a different binding must still go through normal verification.
    if (removed.size) await db.table('syncReceipts').where('profileId').equals(profileId)
      .filter(row => removed.get(row.deviceId + '/' + row.batchId) === row.hash).modify({ answersPurged: true });
    await batches.bulkDelete(affected.map(row => [profileId, row.deviceId, row.batchId]));
    await syncEvents.where('[profileId+type]').anyOf([[profileId, 'submitted_answer'], [profileId, 'practice_part']])
      .filter((row: StoredEvent) => erased(row) || removed.has(row.deviceId + '/' + row.batchId))
      .modify(function (this: { value?: StoredEvent }, row: StoredEvent) {
        if (erased(row)) delete this.value;
        else delete row.batchId;
      });
  }
  // Without tombstones there is nothing to erase or resolve against local IDs.
  for (const attempt of deleted.size ? await attempts.where('profileId').equals(profileId).toArray() : []) {
    const event = await Dexie.waitFor(boundedReferences({ type: 'deletion', payload: { target: 'record', targetId: attempt.syncRecordId ?? attempt.id } }));
    if (event.type !== 'deletion' || !deleted.has(event.payload.targetId)) continue;
    await feedbackNotes.where('attemptId').equals(attempt.id).filter(note => note.profileId === profileId).delete();
    await attempts.delete(attempt.id);
    const session = await sessions.get(attempt.sessionId);
    if (session?.profileId === profileId) await sessions.update(session.id, { workspace: undefined, draft: undefined, draftSavedAt: undefined, readingAnnotations: undefined, recordsDeleted: true, owner: undefined, leaseUntil: 0 });
  }
  for (const exposure of projected.deletedExposures.size || projected.deletedContacts.size ? await exposures.where('profileId').equals(profileId).toArray() : []) {
    if (projected.deletedExposures.has(exposure.rootId)) { await exposures.delete([profileId, exposure.rootId]); continue; }
    if (!exposure.contacts?.length) continue;
    const kept = [];
    for (const contact of exposure.contacts) {
      const session = await sessions.get(contact.sessionId);
      const reference = await Dexie.waitFor(boundedReferences({ type: 'exposure', payload: { materialId: contact.materialId, variantGroup: contact.variantGroup, questionId: contact.questionId, sessionId: session?.syncSessionId ?? contact.sessionId, rootId: exposure.rootId } }));
      if (reference.type === 'exposure' && projected.deletedContacts.has(exposureContactKey(reference.payload))) continue;
      kept.push(contact);
    }
    if (kept.length === exposure.contacts.length) continue;
    if (!kept.length) await exposures.delete([profileId, exposure.rootId]);
    else await exposures.put({ ...exposure, contacts: kept, firstSeenAt: kept.map(contact => contact.firstSeenAt).sort()[0], lastSeenAt: kept.map(contact => contact.lastSeenAt).sort().at(-1)! });
  }
  // Full-session tombstones also remove restored snapshots on other devices.
  const localSessions = deleted.size ? await sessions.where('profileId').equals(profileId).toArray() : [];
  const removed = new Set<string>();
  for (const session of localSessions) {
    const markers = await Dexie.waitFor(Promise.all(questions(session.lesson).map(item => boundedReferences({ type: 'deletion', payload: { target: 'record', targetId: `${session.syncSessionId ?? session.id}:${item.question.id}` } }))));
    if (markers.length && markers.every(marker => marker.type === 'deletion' && deleted.has(marker.payload.targetId))) removed.add(session.id);
  }
  for (const session of localSessions) if (removed.has(session.id) && localSessions.some(sibling => !removed.has(sibling.id)
    && (!!session.practiceGroupId && sibling.practiceGroupId === session.practiceGroupId || !!session.checkGroupId && sibling.checkGroupId === session.checkGroupId))) removed.delete(session.id);
  if (removed.size) {
    for (const exposure of await exposures.where('profileId').equals(profileId).toArray()) {
      const contacts = exposure.contacts?.filter(contact => !removed.has(contact.sessionId));
      // Keep root familiarity without orphan references in profile backups.
      if (contacts && contacts.length !== exposure.contacts!.length) await exposures.put({ ...exposure, contacts });
    }
    await sessions.bulkDelete([...removed]);
  }
}

// Retain immutable batches and minimal tombstones; erase private answers and feedback.
export async function purgeDeletedRecords(profileId: string) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, syncEvents, db.table('syncBatches'), db.table('syncReceipts')], () => purge(profileId));
}

export async function deleteLearningRecord(profileId: string, recordId: string, removeExposure = false) {
  profileIdSchema.parse(profileId);
  const event = await boundedReferences({ type: 'deletion', payload: { target: 'record', targetId: recordId } });
  if (event.type !== 'deletion') throw new Error('NOT_FOUND');
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    const active = await settings.get('activeProfile');
    if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const local = await attempts.where('profileId').equals(profileId).filter(attempt => (attempt.syncRecordId ?? attempt.id) === recordId).first();
    const original = await readSyncEvents(profileId);
    const projected = projectSyncEvents(original);
    if (local) {
      const session = await sessions.get(local.sessionId);
      if (!session || session.profileId !== profileId || session.status === 'active') throw new Error('BUSY');
      const isBusy = await Dexie.waitFor(sessionInUse());
      if (isBusy(session)) throw new Error('BUSY');
    } else if (!original.some(item => item.type === 'completion' && item.payload.recordId === event.payload.targetId) && !projected.deletedRecords.has(event.payload.targetId)) throw new Error('NOT_FOUND');
    if (removeExposure) {
      const completion = original.find(item => item.type === 'completion' && item.payload.recordId === event.payload.targetId);
      const session = local && await sessions.get(local.sessionId);
      const contact = completion?.type === 'completion' ? completion.payload : local ? { rootId: local.rootId, sessionId: session?.syncSessionId ?? local.sessionId, questionId: local.questionId } : undefined;
      if (contact) {
        const marker = await Dexie.waitFor(boundedReferences({ type: 'deletion', payload: { target: 'exposure_contact', targetId: contact.rootId, sessionId: contact.sessionId, questionId: contact.questionId } }));
        if (marker.type === 'deletion' && marker.payload.target === 'exposure_contact' && !projected.deletedContacts.has(exposureContactKey({ ...marker.payload, rootId: marker.payload.targetId }))) await appendSyncEvent(profileId, marker);
      }
    }
    if (!projected.deletedRecords.has(event.payload.targetId)) await appendSyncEvent(profileId, event);
    await purge(profileId);
  });
}

export async function restartPractice(profileId: string, sessionId: string) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    const active = await settings.get('activeProfile');
    if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const current = await sessions.get(sessionId);
    if (!current || current.profileId !== profileId) throw new Error('NOT_FOUND');
    if (current.lesson.mode === 'check' || current.checkGroupId || current.status !== 'active') throw new Error('PRACTICE_RESTRICTED');
    const selected = current.practiceGroupId
      ? await sessions.where('profileId').equals(profileId).filter(session => session.practiceGroupId === current.practiceGroupId).toArray()
      : [current];
    if (selected.some(session => session.profileId !== profileId || session.lesson.mode === 'check' || session.checkGroupId || session.lesson.mode !== current.lesson.mode || !['active', 'completed'].includes(session.status))
      || current.practiceGroupId && (selected.length !== 2 || new Set(selected.map(session => session.lesson.skill)).size !== 2)) throw new Error('PRACTICE_RESTRICTED');
    if (selected.some(await Dexie.waitFor(sessionInUse()))) throw new Error('BUSY');
    await deleteSessions(profileId, selected, true);
  });
}

export async function deleteLearningSession(profileId: string, sessionId: string) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', [attempts, exposures, feedbackNotes, sessions, settings, syncEvents, syncClocks, db.table('syncBatches'), db.table('syncReceipts')], async () => {
    const active = await settings.get('activeProfile');
    if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    const current = await sessions.get(sessionId);
    if (!current || current.profileId !== profileId) throw new Error('NOT_FOUND');
    const selected = await sessions.where('profileId').equals(profileId).filter(session => session.id === sessionId
      || !!current.practiceGroupId && session.practiceGroupId === current.practiceGroupId
      || !!current.checkGroupId && session.checkGroupId === current.checkGroupId).toArray();
    if (selected.some(await Dexie.waitFor(sessionInUse()))) throw new Error('BUSY');
    await deleteSessions(profileId, selected, false);
  });
}

async function deleteSessions(profileId: string, selected: Session[], removeExposure: boolean) {
  const original = projectSyncEvents(await readSyncEvents(profileId));
  const recordIds = new Set<string>();
  for (const session of selected) {
    const local = await attempts.where('sessionId').equals(session.id).filter(attempt => attempt.profileId === profileId).toArray();
    for (const attempt of local) recordIds.add(attempt.syncRecordId ?? attempt.id);
    for (const item of questions(session.lesson)) {
      recordIds.add(`${session.syncSessionId ?? session.id}:${item.question.id}`);
      if (removeExposure) {
        const marker = await Dexie.waitFor(boundedReferences({ type: 'deletion', payload: { target: 'exposure_contact', targetId: item.material.rootId, sessionId: session.syncSessionId ?? session.id, questionId: item.question.id } }));
        if (marker.type === 'deletion' && marker.payload.target === 'exposure_contact' && !original.deletedContacts.has(exposureContactKey({ ...marker.payload, rootId: marker.payload.targetId }))) await appendSyncEvent(profileId, marker);
      }
    }
    for (const attempt of local) await feedbackNotes.where('attemptId').equals(attempt.id).filter(note => note.profileId === profileId).delete();
  }
  for (const recordId of recordIds) {
    const marker = await Dexie.waitFor(boundedReferences({ type: 'deletion', payload: { target: 'record', targetId: recordId } }));
    if (marker.type === 'deletion' && !original.deletedRecords.has(marker.payload.targetId)) await appendSyncEvent(profileId, marker);
  }
  // Resolve restored contact IDs before removing immutable snapshots.
  await purge(profileId);
  for (const session of selected) {
    await attempts.where('sessionId').equals(session.id).filter(attempt => attempt.profileId === profileId).delete();
    await sessions.delete(session.id);
  }
}
