import { answerText, questions } from '../shared/content';
import { canonicalJson, projectSyncEvents, syncByteLimit } from '../shared/sync';
import { attempts, db, sessions, settings, syncClocks, syncEvents } from './db';
import { appendSyncEvent, readSyncEvents } from './sync';
import { readSyncConsent } from './syncClient';

// Backfill from submitted records, never from drafts or regenerated lessons.
// Existing completion batches are immutable, including those from old devices.
export async function prepareAnswerUploads(profileId: string, consentId: string) {
  const marker = `profile:${profileId}:answerRevision`;
  await db.transaction('rw', [settings, syncClocks, syncEvents, attempts, sessions], async () => {
    const consent = await readSyncConsent(profileId);
    if (consent?.id !== consentId) throw new Error('SYNC_CONSENT_CHANGED');
    const revision = async () => consentId + ':' + ((await syncClocks.get(profileId))?.localRevision ?? 0);
    if ((await settings.get(marker))?.value === await revision()) return;
    const events = await readSyncEvents(profileId, db, ['completion', 'submitted_answer', 'deletion']);
    const known = new Set(events.filter(event => event.type === 'submitted_answer').map(event => event.payload.recordId));
    const pending = new Map(projectSyncEvents(events).completions.filter(event => !known.has(event.payload.recordId))
      .map(({ payload }) => [payload.recordId, payload]));
    if (pending.size) {
      const rows = (await attempts.where('profileId').equals(profileId).toArray()).filter(row => pending.has(row.syncRecordId ?? row.id));
      const lessons = new Map((await sessions.bulkGet([...new Set(rows.map(row => row.sessionId))]))
        .filter(session => session?.profileId === profileId && session.status === 'completed').map(session => [session!.id, session!]));
      for (const row of rows) {
        const session = lessons.get(row.sessionId);
        const summary = pending.get(row.syncRecordId ?? row.id);
        if (!session || !summary || summary.sessionId !== (session.syncSessionId ?? session.id)
          || summary.contentHash !== session.contentHash || summary.rootId !== row.rootId || summary.questionId !== row.questionId) continue;
        const item = questions(session.lesson).find(({ material, question }) => question.id === row.questionId && material.rootId === row.rootId);
        if (!item) continue;
        const { recordId, sessionId, rootId, questionId, contentHash } = summary;
        const payload = { recordId, sessionId, rootId, questionId, contentHash, title: item.material.title.slice(0, 500),
          prompt: item.question.prompt.slice(0, 4000), answer: row.answer,
          ...(typeof row.answer === 'number' ? { selection: answerText(item.question, row.answer).slice(0, 4000) } : {}) };
        // Preserve an oversized response locally without blocking the rest of the queue.
        if (new TextEncoder().encode(canonicalJson(payload)).length > syncByteLimit - 1024) continue;
        await appendSyncEvent(profileId, { type: 'submitted_answer', payload }, db, { occurredAt: row.submittedAt });
        pending.delete(recordId);
      }
    }
    await settings.put({ key: marker, value: await revision() });
  });
}
