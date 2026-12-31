import Dexie from 'dexie';
import { z } from 'zod';
import { sha256Hex } from '../shared/digest';
import { eventHash, projectSyncEvents, type SyncEvent } from '../shared/sync';
import { db, settings, type Session } from './db';
import { addLocalSkips, indexCompletions, multipartSkipHashes, retainedSkips, skippedQuestionHash, type CompletionSummary } from './progress';
import { appendSyncEvent, practiceRecordIds, readSyncEvents, readSyncSnapshot } from './sync';

export async function skipSources(profileId: string, events: SyncEvent[], sessions: readonly Session[]) {
  const { completions } = projectSyncEvents(events);
  const { byRecord } = indexCompletions(completions);
  for (const [id, { payload }] of byRecord) if (payload.correct !== null) byRecord.delete(id);
  if (!byRecord.size) return [];
  const disputed = await Dexie.waitFor(retainedSkips(events, completions));
  await addLocalSkips(disputed, sessions, byRecord);
  const parts = await readSyncEvents(profileId, db, ['practice_part']);
  if (parts.length) {
    const { skippedCompletions } = await Dexie.waitFor(import('./practiceSync'));
    for (const id of await skippedCompletions(parts, byRecord)) disputed.add(id);
  }
  return [...byRecord.values()].filter(row => disputed.has(row.payload.recordId));
}

export async function recordSkips(profileId: string, sources: readonly CompletionSummary[]) {
  for (const source of sources) {
    const sourceHash = await Dexie.waitFor(eventHash(source));
    await appendSyncEvent(profileId, { type: 'practice_skip', payload: { sourceId: source.id, sourceHash } });
  }
}

const lessonSeen = 1, skipSeen = 2;
const pendingSchema = z.array(z.tuple([z.string().regex(/^[0-9a-f]{192}$/), z.int().min(1).max(3)]));

async function questionKey(recordId: string, sessionId: string, contentHash: string, questionId: string) {
  const parts = await Promise.all([sha256Hex(recordId), skippedQuestionHash(sessionId, contentHash, questionId)]);
  return parts.join('');
}

async function rememberPages(profileId: string, pending: Map<string, number>, deleted: ReadonlySet<string>,
  affected: ReadonlySet<string>, local: Session[]) {
  const parts = (await readSyncEvents(profileId, db, ['practice_part'])).filter(row => row.type === 'practice_part');
  const matching = parts.filter(row => affected.has(row.payload.sessionId));
  const ids = new Set(matching.map(row => row.payload.sessionId));
  const sessions = local.filter(row => {
    const id = row.syncSessionId ?? row.id;
    return affected.has(id) && (ids.has(id) || !row.recordsDeleted && row.status === 'completed' && row.workspace?.skipped?.length);
  });
  if (!matching.length && !sessions.length) return;
  const { collectSkipEvidence } = await Dexie.waitFor(import('./practiceSync'));
  await collectSkipEvidence(matching, sessions, async (id, contentHash, layout, skipped) => {
    const open = skipped ?? layout.flatMap(([question, written]) => written ? [question] : []);
    if (!open.length) return;
    const reference = await practiceRecordIds(id, open);
    const ordered = [...layout].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    const shape = await Dexie.waitFor(sha256Hex(JSON.stringify(ordered)));
    const tokens = await Dexie.waitFor(Promise.all(open.filter(q => !deleted.has(reference(q)))
      .map(q => questionKey(reference(q), id, contentHash, q))));
    for (const token of tokens) {
      const key = token + shape;
      pending.set(key, (pending.get(key) ?? 0) | (skipped ? skipSeen : lessonSeen));
    }
  });
}

async function resolvePages(profileId: string, pending: Map<string, number>) {
  const confirmed = multipartSkipHashes(await readSyncEvents(profileId, db, ['practice_skip']));
  if (confirmed.size) for (const key of pending.keys()) if (confirmed.has(key.slice(64, 128))) pending.delete(key);
  const verified = new Map<string, string>();
  for (const [token, bits] of pending) if (bits === (lessonSeen | skipSeen)) verified.set(token.slice(0, 128), token);
  if (!verified.size) return;
  const { events, merged: { completions } } = await readSyncSnapshot(profileId, db, ['completion', 'deletion', 'practice_skip']);
  const recorded = await Dexie.waitFor(retainedSkips(events, completions));
  const candidates = [...indexCompletions(completions).byRecord.values()].filter(row => row.payload.correct === null);
  const keys = await Dexie.waitFor(Promise.all(candidates.map(({ payload: p }) =>
    questionKey(p.recordId, p.sessionId, p.contentHash, p.questionId))));
  const sources: CompletionSummary[] = [];
  for (const [i, event] of candidates.entries()) {
    const token = verified.get(keys[i]);
    if (!token) continue;
    pending.delete(token);
    if (!recorded.has(event.payload.recordId)) sources.push(event);
  }
  await recordSkips(profileId, sources);
}

// Keep only digests while waiting for another page. The first digest lets
// a deletion retire an entry even when no completion has arrived.
export async function preserveSkips(profileId: string, deleted: ReadonlySet<string>, affected: ReadonlySet<string>, local: Session[]) {
  const key = `profile:${profileId}:practiceOmissions`;
  const previous = (await settings.get(key))?.value;
  const pending = new Map<string, number>();
  if (previous) {
    const erased = new Set(await Dexie.waitFor(Promise.all([...deleted].map(id => sha256Hex(id)))));
    try {
      for (const [token, bits] of pendingSchema.parse(JSON.parse(previous))) {
        if (!erased.has(token.slice(0, 64))) pending.set(token, bits);
      }
    } catch { /* Discard invalid local hints. */ }
  }
  if (affected.size) await rememberPages(profileId, pending, deleted, affected, local);
  if (pending.size) await resolvePages(profileId, pending);
  if (!pending.size) {
    if (previous) await settings.delete(key);
  } else {
    const value = JSON.stringify([...pending]);
    if (value !== previous) await settings.put({ key, value });
  }
}
