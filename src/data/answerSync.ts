import { answerText } from '../shared/content';
import { graphemePrefix } from '../shared/graphemes';
import { indexedQuestions } from '../shared/practiceWorkspace';
import { canonicalJson, projectSyncEvents, syncByteLimit } from '../shared/sync';
import { attempts, db, sessions, settings, syncClocks, syncEvents } from './db';
import { appendSyncEvent, boundedAttempts, readSyncEvents } from './sync';
import { readSyncConsent } from './syncClient';
import { indexCompletions, matchesSubmission } from './progress';

// Backfill only from submissions. Preserve all existing completion batches, including those
// from older devices.
export async function prepareAnswerUploads(profileId: string, consentId: string) {
  const marker = `profile:${profileId}:answerRevision`;
  await db.transaction('rw', [settings, syncClocks, syncEvents, attempts, sessions], async () => {
    const consent = await readSyncConsent(profileId);
    if (consent?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    const count = await syncEvents.where('[profileId+type]').equals([profileId, 'completion']).count();
    const revision = async () => [4, consentId, count, (await syncClocks.get(profileId))?.localRevision ?? 0].join(':');
    if ((await settings.get(marker))?.value === await revision()) return;
    const events = await readSyncEvents(profileId, db, ['completion', 'submitted_answer', 'deletion']);
    const { byRecord: pending, writers } = indexCompletions(projectSyncEvents(events).completions);
    const device = (await syncClocks.get(profileId))?.deviceId;
    const peer = new Map<string, string>();
    for (const event of events) if (event.type === 'submitted_answer') {
      const id = event.payload.recordId, source = pending.get(id);
      if (!source || !matchesSubmission(event, source)) continue;
      // A peer's answer cannot acknowledge a different local submission.
      const devices = writers.get(id);
      if (!device || !devices?.has(device) || event.deviceId === device) pending.delete(id);
      else if (devices.has(event.deviceId)) peer.set(id, JSON.stringify(event.payload.answer));
    }
    if (pending.size) {
      const rows = (await boundedAttempts(await attempts.where('profileId').equals(profileId).toArray())).filter(row => pending.has(row.syncRecordId ?? row.id));
      const saved = await sessions.bulkGet([...new Set(rows.map(row => row.sessionId))]);
      const lessons = new Map(saved.flatMap(session => {
        if (session?.profileId !== profileId || session.status !== 'completed') return [];
        return [[session.id, { session, items: indexedQuestions(session.lesson).byId }] as const];
      }));
      const encoder = new TextEncoder();
      for (const row of rows) {
        const lesson = lessons.get(row.sessionId);
        if (!lesson) continue;
        const { session, items } = lesson;
        const event = pending.get(row.syncRecordId ?? row.id);
        const summary = event?.payload;
        if (!summary || row.submittedAt !== event.occurredAt || summary.sessionId !== (session.syncSessionId ?? session.id)
          || summary.contentHash !== session.contentHash || summary.rootId !== row.rootId || summary.questionId !== row.questionId) continue;
        if (peer.get(summary.recordId) === JSON.stringify(row.answer)) continue;
        const item = items.get(row.questionId);
        if (!item || item.material.rootId !== row.rootId) continue;
        const { recordId, sessionId, rootId, questionId, contentHash } = summary;
        const payload = { recordId, sessionId, rootId, questionId, contentHash, title: graphemePrefix(item.material.title, 500),
          prompt: graphemePrefix(item.question.prompt, 4000), answer: row.answer,
          ...(typeof row.answer === 'number' ? { selection: graphemePrefix(answerText(item.question, row.answer), 4000) } : {}) };
        // Preserve an oversized response locally without blocking the rest of the queue.
        if ((typeof row.answer === 'number' && !payload.selection)
          || encoder.encode(canonicalJson(payload)).length > syncByteLimit - 1024) continue;
        await appendSyncEvent(profileId, { type: 'submitted_answer', payload }, db, { occurredAt: row.submittedAt });
        pending.delete(recordId);
      }
    }
    await settings.put({ key: marker, value: await revision() });
  });
}
