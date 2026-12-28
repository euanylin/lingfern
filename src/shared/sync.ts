import { appearanceSchema, identifier } from '../growth/appearance';
import { isBuiltin, restoredId } from '../growth/catalogue';
import { writingSyncVersion } from './writing';
import { paletteIds } from './palettes';
import { z } from 'zod';
import { compareSyncCounters, maxSyncCounter, syncEventCounterSchema, type SyncCounter } from './syncCounter';
import { localeSchema } from './locale';
import { profileIdSchema } from './repository';
import { preferencesSchema } from './preferences';
import { levelSchema } from './content';
import { readPracticeSelection } from './practiceSelection';
import { lookupBaseSchema, lookupHistoryLimit, lookupKey, lookupRecordSchema } from './lookupHistory';
import { treePresetChange } from './treePreset';
import { aiKeySetting, aiVaultBlob, vaultIterations } from './aiVault';

export const syncByteLimit = 250 * 1024;
export const syncReferenceLimit = 160;
export const syncPlaybackLimit = 10_000;
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const reference = z.string().min(1).max(syncReferenceLimit);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const assistance = z.object({ hintLevel: z.number().int().min(0).max(3), dictionaryUsed: z.boolean(), audioCompleted: z.boolean(), playbackRequests: z.number().int().min(0).max(syncPlaybackLimit), teachingProvided: z.boolean().optional() }).strict();
const settingPayload = z.discriminatedUnion('key', [
  z.object({ key: z.literal('locale'), value: localeSchema }).strict(),
  z.object({ key: z.literal('palette'), value: z.enum(paletteIds) }).strict(),
  z.object({ key: z.literal('theme'), value: z.enum(['system', 'light', 'dark']) }).strict(),
  z.object({ key: z.enum(['desktopNavDisplay', 'mobileNavDisplay']), value: z.enum(['text', 'icon', 'both']) }).strict(),
  z.object({ key: z.literal('onlineDictionary'), value: z.enum(['cambridge', 'oxford', 'wiktionary', 'merriam-webster']) }).strict(),
  z.object({ key: z.enum(['readingPractice', 'listeningPractice']), value: z.string().max(6000).refine(value => { try { readPracticeSelection(value); return true; } catch { return false; } }) }).strict(),
  // Sealed provider keys: the synced value is ciphertext opened only with the writer's passphrase.
  aiKeySetting,
]);
export { settingPayload as syncSettingSchema };
const base = z.object({ id, deviceId: id, counter: syncEventCounterSchema, occurredAt: z.iso.datetime() });
const lookupContext = z.record(id, syncEventCounterSchema).refine(value => Object.keys(value).length <= 256);
// Small immutable chunks can arrive before or after the manifest. Check the
// digest and decode all referenced art before projecting any visible change.
const chunks = z.array(hash).min(1).max(20);
const artwork = z.strictObject({ revision:z.number().int().min(1).max(1_000_000).optional(), body: chunks, assets: z.record(identifier, chunks) })
  .refine(v => Object.keys(v.assets).length<=12 && v.body.length+Object.values(v.assets).flat().length<=32);
const growthChange = z.union([
  z.strictObject({ id:identifier, remove:z.literal(true), fallback:z.literal(true).optional() }).refine(v => !isBuiltin(restoredId(v.id))),
  z.strictObject({ id:identifier, look:appearanceSchema, apply:z.boolean(), art:artwork.optional() })
    .refine(v => isBuiltin(restoredId(v.id))===!v.art),
]);
// A peer may not have the generated lesson. Only the weights of independently
// received completions count. This index cannot create a learning record.
export const activityPageSize = 100;
const activity = z.strictObject({
  page: z.strictObject({ index: z.int().nonnegative(), count: z.int().min(2) }).optional(),
  contentHash: hash, skill: z.enum(['reading', 'listening']), mode: z.enum(['practice', 'test', 'check']),
  items: z.array(z.strictObject({ rootId: reference, questionId: reference, slots: z.int().min(1).max(12) })).min(1).max(activityPageSize),
}).refine(value => (!value.page || value.page.index < value.page.count)
  && new Set(value.items.map(item => item.questionId)).size === value.items.length);
const chatScope = z.union([
  z.strictObject({ area: z.literal('writing'), target: z.union([z.uuid(), z.literal('empty')]) }),
  z.strictObject({ area: z.literal('tree'), target: id }),
  z.strictObject({ area: z.literal('growth'), target: identifier }),
]);
export const chatPartLimit = 6000;
export const chatFragmentLength = 32000;
export const chatFragments = (line:{content:string;changes?:string}) =>
  Math.max(1, Math.ceil((line.content.length + (line.changes?.length ?? 0)) / chatFragmentLength));
const chatChange = z.union([
  z.strictObject({ scope: chatScope, id: z.uuid(), remove: z.literal(true) }),
  z.strictObject({ scope: chatScope, id: z.uuid(), updated: z.int().min(0).max(8.64e15),
    parts: z.array(z.uuid()).min(1).max(chatPartLimit).refine(ids => new Set(ids).size === ids.length) }),
]);
// Typed display text only. No request envelopes, attachments or executable edits.
const chatPart = z.strictObject({
  scope: chatScope, id: z.uuid(), role: z.enum(['user', 'assistant']),
  content: z.string().max(chatFragmentLength), more: z.literal(true).optional(),
  changes: z.string().max(chatFragmentLength).optional(), proposalCount: z.int().nonnegative().optional(),
}).refine(p => (p.scope.area === 'tree' || p.changes === undefined)
  && (p.scope.area === 'writing' || p.proposalCount === undefined));
// Unfinished exercises travel separately from summaries and submitted answers.
export const practicePartSize = 32000;
export const syncEventSchema = z.discriminatedUnion('type', [
  base.extend({ type: z.literal('tree_preset'), payload: treePresetChange }).strict(),
  base.extend({ type: z.literal('practice_part'), payload: z.strictObject({
    sessionId: z.string().min(1).max(80), contentHash: hash,
    kind: z.enum(['lesson', 'progress']), revision: z.uuid(), digest: hash,
    index: z.int().min(0).max(127), count: z.int().min(1).max(128), text: z.string().min(1).max(practicePartSize),
  }).refine(part => part.index < part.count && (part.index === part.count - 1 || part.text.length === practicePartSize)) }).strict(),
  base.extend({ type: z.literal('submitted_answer'), payload: z.strictObject({
    recordId: reference, sessionId: reference, questionId: reference, rootId: reference, contentHash: hash,
    title: z.string().max(500), prompt: z.string().max(4000),
    answer: z.union([z.int().nonnegative(), z.string().max(4000), z.array(z.string().max(4000)).min(1).max(12)]),
    selection: z.string().max(4000).optional(),
  }).refine(value => typeof value.answer === 'number' ? !!value.selection : value.selection === undefined) }).strict(),
  base.extend({ type: z.literal('completion'), payload: z.object({ recordId: reference, sessionId: reference, questionId: reference, rootId: reference, goalId: reference, skill: z.enum(['reading', 'listening']), level: levelSchema, mode: z.enum(['practice', 'check']), contentHash: hash, scoringHash: hash.optional(), correct: z.boolean().nullable(), assistance }).strict() }).strict(),
  base.extend({ type: z.literal('exposure'), payload: z.object({ sessionId: reference, rootId: reference, materialId: reference, questionId: reference, variantGroup: reference }).strict() }).strict(),
  base.extend({ type: z.literal('saved_item'), payload: z.object({ memoryId: reference, saved: z.boolean(), reviewEnabled: z.boolean().optional() }).strict() }).strict(),
  base.extend({ type: z.literal('preferences'), payload: preferencesSchema }).strict(),
  base.extend({ type: z.literal('setting'), payload: settingPayload }).strict(),
  base.extend({ type: z.literal('deletion'), payload: z.union([z.object({ target: z.enum(['record', 'exposure']), targetId: reference }).strict(), z.object({ target: z.literal('exposure_contact'), targetId: reference, sessionId: reference, questionId: reference }).strict()]) }).strict(),
  // Retain validation for immutable batches and backups containing retired installation choices.
  base.extend({ type: z.literal('installation'), payload: z.object({ contentId: reference, contentHash: hash, wanted: z.boolean() }).strict() }).strict(),
  base.extend({ type: z.literal('completion_timing'), payload: z.object({ sourceId: id, sourceHash: hash, time: z.iso.datetime() }).strict() }).strict(),
  // Preserve legacy wire bytes without restoring the retired review feature.
  base.extend({ type: z.literal('review_timing'), payload: z.object({ memoryId: reference, sourceId: id, sourceHash: hash, time: z.iso.datetime() }).strict() }).strict(),
  base.extend({ type: z.literal('memory_review'), payload: z.object({ memoryId: reference, rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), configId: reference, assistance: z.object({ answerRevealed: z.boolean(), hintUsed: z.boolean() }).strict() }).strict() }).strict(),
  base.extend({ type: z.literal('lookup'), payload: lookupRecordSchema }).strict(),
  base.extend({ type: z.literal('lookup_remove'), payload: lookupBaseSchema.pick({ kind: true, term: true }).extend({ seen: lookupContext }).strict() }).strict(),
  base.extend({ type: z.literal('growth_change'), payload: growthChange }).strict(),
  base.extend({ type: z.literal('growth_activity'), payload: activity }).strict(),
  base.extend({ type: z.literal('assistant_chat'), payload: chatChange }).strict(),
  base.extend({ type: z.literal('assistant_part'), payload: chatPart }).strict(),
  base.extend({ type: z.literal('growth_piece'), payload: z.strictObject({ hash, data:z.string().min(4).max(168000).regex(/^[A-Za-z0-9+/]+={0,2}$/) }) }).strict(),
  base.extend({ type: z.literal('writing_version'), payload: writingSyncVersion }).strict(),
  base.extend({ type: z.literal('lookup_clear'), payload: z.object({ seen: lookupContext }).strict() }).strict(),
]);
export type SyncEvent = z.infer<typeof syncEventSchema>;
export const legacyKeyEvent = (event: Pick<SyncEvent, 'type' | 'payload'>) =>
  event.type === 'setting' && 'key' in event.payload && event.payload.key === 'aiKeys';
export function hasExtendedSyncCounter(event: SyncEvent) {
  return typeof event.counter === 'string' || (event.type === 'lookup_remove' || event.type === 'lookup_clear') && Object.values(event.payload.seen).some(counter => typeof counter === 'string');
}
export function hasTreeLookup(event: SyncEvent) {
  return (event.type === 'lookup' || event.type === 'lookup_remove') && event.payload.kind === 'tree';
}
// Observed events must precede the deletion's own logical clock.
export function assertSyncObservation(event: SyncEvent) {
  if ((event.type === 'lookup_remove' || event.type === 'lookup_clear') && Object.values(event.payload.seen).some(counter => compareSyncCounters(counter, event.counter) >= 0)) throw new Error('SYNC_CLOCK_INVALID');
}
export const isGrowthEvent = (e: {type:string}) => e.type==='growth_change' || e.type==='growth_piece';
export const isChatEvent = (e: { type: string }) => e.type === 'assistant_chat' || e.type === 'assistant_part';
// New batches have recognizable file names so older clients can page through
// the same repository without downloading data they cannot parse.
export const batchExtension = (batchId: string) => /^lf(?:[6789]|10)-[a-f0-9-]{36}$/.test(batchId) ? Number(batchId.split('-')[0].slice(2)) : 0;
// Practice snapshots require view 10, named tree presets require view 11.
export const syncDownloadFormat = 11;
export function visibleSyncBatch(batchId: string, view: number) {
  const format = batchExtension(batchId);
  if (format === 10) return view >= 11;
  if (format === 9) return view >= 10;
  if (format === 7 || format === 8) return view === format || view >= 9;
  return format <= view;
}
export const syncBatchSchema = z.object({ product: z.literal('Lingfern'), formatVersion: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8), z.literal(9), z.literal(10)]), profileId: profileIdSchema, deviceId: id, batchId: id, events: z.array(syncEventSchema).min(1).max(500) }).strict().superRefine((batch, ctx) => {
  if (batchExtension(batch.batchId) !== (batch.formatVersion >= 6 ? batch.formatVersion : 0)
    || batch.events.some(event => isChatEvent(event) !== (batch.formatVersion === 7)
      || (event.type === 'tree_preset') !== (batch.formatVersion === 10)
      || (event.type === 'practice_part') !== (batch.formatVersion === 9)
      || (event.type === 'submitted_answer') !== (batch.formatVersion === 8)
      || (event.type === 'growth_activity') !== (batch.formatVersion === 6)))
    ctx.addIssue({ code: 'custom', message: 'Preset, practice, activity, answer and chat batches must be isolated' });
  if (batch.events.some(event => isGrowthEvent(event)!==(batch.formatVersion===5))) ctx.addIssue({ code:'custom',message:'Growth requires isolated format 5 batches' });
  if (batch.events.some(event => (event.type === 'writing_version') !== (batch.formatVersion === 4))) ctx.addIssue({ code: 'custom', message: 'Writing requires isolated format 4 batches' });
  if (batch.formatVersion < 3 && batch.events.some(hasTreeLookup)) ctx.addIssue({ code: 'custom', message: 'Tree lookups require batch format 3' });
  if (batch.formatVersion === 1 && batch.events.some(hasExtendedSyncCounter)) ctx.addIssue({ code: 'custom', message: 'Extended counters require batch format 2' });
  const ids = new Set<string>();
  for (const event of batch.events) {
    if (event.deviceId !== batch.deviceId || ids.has(event.id)) ctx.addIssue({ code: 'custom', message: 'Invalid event ownership or duplicate ID' });
    ids.add(event.id);
  }
});
export type SyncBatch = z.infer<typeof syncBatchSchema>;
export const syncDownloadScopeSchema = z.object({ accountId: z.number().int().positive(), profileId: profileIdSchema, bindingVersion: z.string().regex(/^[\w-]{43}$/) }).strict();
// Explicit backups are portable encrypted files, never learning events.
export const keyBackupSchema = z.strictObject({
  scope: syncDownloadScopeSchema,
  vault: aiVaultBlob.extend({
    iterations: z.literal(vaultIterations),
    salt: aiVaultBlob.shape.salt.length(22), iv: aiVaultBlob.shape.iv.length(16),
    data: aiVaultBlob.shape.data.min(128),
  }),
});
export const keyBackupReceiptSchema = z.strictObject({ scope: syncDownloadScopeSchema, hash });
export const syncUploadSchema = z.object({ scope: syncDownloadScopeSchema, batch: syncBatchSchema, hash }).strict();
const blobSha = z.string().regex(/^[a-f0-9]{40}$/);
export const syncAcknowledgementSchema = z.object({
  scope: syncDownloadScopeSchema, batchId: id, hash, previouslyWritten: z.boolean(), blobSha: blobSha.optional(),
  append: z.strictObject({ parent: blobSha, commit: blobSha, total: z.number().int().min(1).max(5000) }).optional(),
}).strict();
const syncFileSchema = z.object({ deviceId: id, batchId: id, blobSha, bytes: z.number().int().min(0).max(syncByteLimit) }).strict();
export const syncDefaultPageSize = 10;
export const syncCompactPageSize = 20;
export const syncKnownFilesSchema = z.array(syncFileSchema.pick({ deviceId: true, batchId: true, blobSha: true })).max(syncCompactPageSize);
export type SyncDownloadScope = z.infer<typeof syncDownloadScopeSchema>;
export const syncChangesSchema = z.object({ scope: syncDownloadScopeSchema.optional(), commit: blobSha, cursor: z.string().min(1).max(4096), nextCursor: z.string().min(1).max(4096).optional(), total: z.number().int().min(0).max(5000), files: z.array(syncFileSchema).max(syncCompactPageSize), batches: z.array(z.object({ batch: syncBatchSchema, hash, blobSha }).strict()).max(syncCompactPageSize) }).strict();
export const syncMetadataPages = 6;
// On subsequent visits most pages need only their file identities.
export const syncRescanPages = 24;
const followingPage = syncChangesSchema.pick({ files: true, nextCursor: true }).strict();
export const syncMetadataSchema = z.union([
  syncChangesSchema.extend({ following: z.array(followingPage).max(syncRescanPages - 1).optional() }),
  z.object({ scope: syncDownloadScopeSchema, commit: blobSha, unchanged: z.literal(true) }).strict(),
]);


// Canonicalize validated data only; reject undefined, code and non-finite numbers.
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(object[key])}`).join(',')}}`;
  }
  throw new Error('SYNC_INVALID_JSON');
}

export function eventHash(event: SyncEvent) {
  return contentHash(new TextEncoder().encode(canonicalJson(event)));
}

export async function contentHash(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function validateSyncBatch(raw: unknown) {
  const batch = syncBatchSchema.parse(raw);
  for (const event of batch.events) assertSyncObservation(event);
  const bytes = new TextEncoder().encode(canonicalJson(batch));
  if (bytes.byteLength > syncByteLimit) throw new Error('SYNC_CAPACITY');
  return { batch, bytes, hash: await contentHash(bytes) };
}

export function compareSyncEvents(a: SyncEvent, b: SyncEvent) {
  // Sort by code units independently of locale and device clocks.
  const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0;
  return compareSyncCounters(a.counter, b.counter) || compare(a.deviceId, b.deviceId) || compare(a.id, b.id);
}

export function mergeSyncEvents(existing: readonly SyncEvent[], incoming: readonly SyncEvent[]) {
  const events = new Map<string, SyncEvent>();
  for (const raw of [...existing, ...incoming]) {
    const event = syncEventSchema.parse(raw);
    const prior = events.get(event.id);
    if (prior && canonicalJson(prior) !== canonicalJson(event)) throw new Error('SYNC_EVENT_CONFLICT');
    events.set(event.id, event);
  }
  return [...events.values()].sort(compareSyncEvents);
}

function latestLookups(events: readonly SyncEvent[], limit = Infinity) {
  // Clear observed versions without erasing concurrent or later lookups.
  const cleared = new Map<string, SyncCounter>(), removed = new Map<string, Map<string, SyncCounter>>();
  for (const event of events) {
    if (event.type !== 'lookup_clear' && event.type !== 'lookup_remove') continue;
    const key = event.type === 'lookup_remove' ? lookupKey(event.payload) : undefined;
    const context = key === undefined ? cleared : removed.get(key) ?? new Map<string, SyncCounter>();
    if (key !== undefined) removed.set(key, context);
    for (const [device, counter] of Object.entries(event.payload.seen)) context.set(device, maxSyncCounter(context.get(device) ?? 0, counter));
  }
  const latest = new Map<string, Extract<SyncEvent, { type: 'lookup' }>>();
  for (const event of events) if (event.type === 'lookup') {
    const key = lookupKey(event.payload);
    if (compareSyncCounters(event.counter, maxSyncCounter(cleared.get(event.deviceId) ?? 0, removed.get(key)?.get(event.deviceId) ?? 0)) > 0) latest.set(key, event);
    if (latest.size === limit) break;
  }
  return latest;
}

// Growth only needs the bounded count. The store already validated and merged these events.
export function countMergedLookups(events: readonly SyncEvent[]) {
  return latestLookups(events, lookupHistoryLimit).size;
}

export function projectLookupHistory(raw: readonly SyncEvent[]) {
  return mergedLookupHistory(mergeSyncEvents([], raw));
}

export function mergedLookupHistory(events: readonly SyncEvent[]) {
  const latest = latestLookups(events);
  return [...latest.values()].sort((a, b) => b.payload.lookedUpAt.localeCompare(a.payload.lookedUpAt) || compareSyncEvents(b, a))
    .slice(0, lookupHistoryLimit).map(event => ({ ...event.payload, id: event.id }));
}

export const exposureContactKey = (value: { rootId: string; sessionId: string; questionId: string }) => canonicalJson([value.rootId, value.sessionId, value.questionId]);

export function projectSyncEvents(raw: readonly SyncEvent[]) {
  return syncSnapshot(raw).merged;
}

// Keep the validated sequence and its projection together for consumers that need both.
export type SyncSnapshot = ReturnType<typeof syncSnapshot>;
export function syncSnapshot(raw: readonly SyncEvent[]) {
  const events = mergeSyncEvents([], raw);
  const deletedRecords = new Set<string>();
  const deletedExposures = new Set<string>();
  const deletedContacts = new Set<string>();
  for (const event of events) if (event.type === 'deletion') {
    if (event.payload.target === 'exposure_contact') deletedContacts.add(exposureContactKey({ ...event.payload, rootId: event.payload.targetId }));
    else (event.payload.target === 'record' ? deletedRecords : deletedExposures).add(event.payload.targetId);
  }
  const completions: Extract<SyncEvent, { type: 'completion' }>[] = [];
  const exposures: Extract<SyncEvent, { type: 'exposure' }>[] = [];
  const savedItems = new Map<string, Extract<SyncEvent, { type: 'saved_item' }>>();
  const settings = new Map<string, Extract<SyncEvent, { type: 'setting' }>>();
  let preferences: Extract<SyncEvent, { type: 'preferences' }> | undefined;
  for (const event of events) {
    switch (event.type) {
      case 'completion': if (!deletedRecords.has(event.payload.recordId)) completions.push(event); break;
      case 'exposure': if (!deletedExposures.has(event.payload.rootId) && !deletedContacts.has(exposureContactKey(event.payload))) exposures.push(event); break;
      case 'saved_item': savedItems.set(event.payload.memoryId, event); break;
      case 'setting': settings.set(event.payload.key, event); break;
      case 'preferences': preferences = event; break;
    }
  }
  return { events, merged: { completions, exposures, savedItems, settings, preferences, deletedRecords, deletedExposures, deletedContacts, counter: events.at(-1)?.counter ?? 0 } };
}
