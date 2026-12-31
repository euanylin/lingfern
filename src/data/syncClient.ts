import Dexie from 'dexie';
import { z } from 'zod';
import { bootstrapSyncEvents, db, settings, syncClocks } from './db';
import { sessionSummarySchema, type SessionSummary } from '../shared/auth';
import { readSyncAccount } from './syncAccount';
import type { AiVaultBlob } from '../shared/aiVault';
import { contentHash, keyBackupReceiptSchema, keyBackupSchema, syncDownloadFormat, visibleSyncBatch, isMediaBatch, canonicalJson, syncChangesSchema, syncCompactPageSize, syncDefaultPageSize, syncMetadataPages, syncRescanPages, syncMetadataSchema, syncDownloadScopeSchema, type SyncDownloadScope } from '../shared/sync';
import { profileIdSchema } from '../shared/repository';
import { confirmSyncUpload, nextSyncUpload, nextWritingCheckpoint, writingCheckpointInterval, knownSyncFiles, readSyncDownload, receiveSyncPage, type StoredBatch } from './sync';

// Older bindings carried optional per-category flags. Only the profile's
// automatic sync setting controls transfers now. Keep the existing token.
const consentSchema = z.strictObject({
  scope: syncDownloadScopeSchema, id: z.uuid(),
  chats: z.literal(true).optional(), answers: z.literal(true).optional(),
}).transform(({ scope, id }) => ({ scope, id }));
type Consent = z.infer<typeof consentSchema>;
const consentKey = (profileId: string) => `profile:${profileId}:syncConsent`;
const savedConsent = async (profileId: string) => storedSyncConsent((await settings.get(consentKey(profileId)))?.value);
export function storedSyncConsent(value?: string): Consent | undefined {
  try { return value ? consentSchema.parse(JSON.parse(value)) : undefined; }
  catch { return undefined; }
}
const syncPollInterval = 120000;
const syncWriteInterval = 15000;
export const syncRetryLimit = 86_400_000;
const syncStateSchema = z.object({
  phase: z.enum(['syncing', 'synced', 'pending', 'error']),
  checkedAt: z.number().nonnegative().optional(),
  nextCheckAt: z.number().nonnegative().optional(),
  localRevision: z.number().int().nonnegative().optional(),
  requestId: z.uuid().optional(),
  flushWriting: z.literal(true).optional(),
  lastSuccessAt: z.iso.datetime().optional(),
  attempts: z.number().int().nonnegative().optional(),
  retryAt: z.number().nonnegative().optional(),
  error: z.string().regex(/^[A-Z_0-9]{1,64}$/).optional(),
  needsApply: z.boolean().optional(),
}).strict();
export type SyncState = z.infer<typeof syncStateSchema>;
export const syncControlKey = (profileId: string, scope: SyncDownloadScope, field: 'state' | 'off' | 'request' | 'uploadedAt') => `profile:${profileId}:autoSync:${scope.accountId}:${scope.profileId}:${scope.bindingVersion}:${field}`;

export async function readSyncState(profileId: string, scope: SyncDownloadScope): Promise<SyncState | undefined> {
  const row = await settings.get(syncControlKey(profileId, scope, 'state'));
  try { return row ? syncStateSchema.parse(JSON.parse(row.value)) : undefined; }
  catch { return { phase: 'error', error: 'SYNC_STATE_INVALID' }; }
}

function parseResponse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new Error('SYNC_RESPONSE_INVALID');
  return parsed.data;
}

function sessionScope(raw: unknown, scope: SyncDownloadScope): SessionSummary {
  const summary = parseResponse(sessionSummarySchema, raw);
  const binding = summary.bindings?.find(binding => binding.profileId === scope.profileId);
  if (!summary.syncAvailable || !summary.csrfToken || summary.account?.id !== scope.accountId || !binding || binding.disabled || binding.bindingVersion !== scope.bindingVersion) throw new Error('SYNC_SCOPE_CHANGED');
  return summary;
}

async function localScope(profileId: string, scope: SyncDownloadScope) {
  const association = await readSyncAccount(profileId);
  const clock = await syncClocks.get(profileId);
  const active = await settings.get('activeProfile');
  if (clock?.deleted || (active && active.value !== profileId) || !association || association.accountId !== scope.accountId || association.profileId !== scope.profileId || (clock?.logicalProfileId ?? profileId) !== scope.profileId) throw new Error('SYNC_SCOPE_CHANGED');
  if (await syncConfigurationPending(profileId)) throw new Error('SYNC_CONFIGURATION_CHANGED');
}

// A nested failed consent transaction would abort a valid local save.
export async function localSyncConsent(profileId: string, expected?: string) {
  const consent = await savedConsent(profileId);
  if (expected && consent?.id !== expected) throw new Error('SYNC_CONSENT_CHANGED');
  if (!consent) return;
  try { await localScope(profileId, consent.scope); }
  catch (error) {
    if (expected || !(error instanceof Error && /^SYNC_(SCOPE|CONFIGURATION)_CHANGED$/.test(error.message))) throw error;
    return;
  }
  return consent;
}

export async function writingGrant(profileId: string, expected?: string) {
  const consent = await localSyncConsent(profileId, expected);
  return consent && canonicalJson(consent) + ':';
}

export type KeyBackupTarget = { scope: SyncDownloadScope; owner: string; name: string };

// Looking up the destination never enables sync or queues a future upload.
export async function keyBackupTarget(profileId: string, signal: AbortSignal): Promise<KeyBackupTarget | undefined> {
  const account = await readSyncAccount(profileId);
  if (!account) return;
  const summary = parseResponse(sessionSummarySchema, await jsonRequest('/api/session', signal));
  const binding = summary.bindings?.find(entry => entry.profileId === account.profileId);
  if (!summary.syncAvailable || !summary.csrfToken || summary.account?.id !== account.accountId || !binding?.bindingVersion || binding.disabled) return;
  const scope = { ...account, bindingVersion: binding.bindingVersion };
  await localScope(profileId, scope);
  return { scope, owner: binding.owner, name: binding.name };
}

export async function uploadKeyBackup(profileId: string, target: KeyBackupTarget, sealed: AiVaultBlob, signal: AbortSignal) {
  const { scope, vault } = keyBackupSchema.parse({ scope: target.scope, vault: sealed });
  const hash = await contentHash(new TextEncoder().encode(JSON.stringify(vault)));
  const summary = sessionScope(await jsonRequest('/api/session', signal), scope);
  const binding = summary.bindings?.find(entry => entry.profileId === scope.profileId);
  if (binding?.owner !== target.owner || binding.name !== target.name) throw new Error('SYNC_SCOPE_CHANGED');
  await localScope(profileId, scope);
  const receipt = parseResponse(keyBackupReceiptSchema, await jsonRequest('/api/sync/key-backup', signal, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': summary.csrfToken! },
    body: JSON.stringify({ scope, vault }),
  }));
  if (canonicalJson(receipt.scope) !== canonicalJson(scope) || receipt.hash !== hash) throw new Error('SYNC_RESPONSE_INVALID');
  await localScope(profileId, scope);
}

// First configuration enables sync; an explicit scoped opt-out survives reloads.
export async function allowSyncUpload(profileId: string, scope: SyncDownloadScope, summary: SessionSummary): Promise<Consent> {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope); sessionScope(summary, scope);
  return db.transaction('rw', settings, syncClocks, async () => {
    await localScope(profileId, scope);
    const consent = { scope, id: crypto.randomUUID() };
    await settings.delete(syncControlKey(profileId, scope, 'off'));
    await settings.put({ key: consentKey(profileId), value: JSON.stringify(consent) });
    return consent;
  });
}

export async function stopSyncUpload(profileId: string, scope?: SyncDownloadScope) {
  profileIdSchema.parse(profileId);
  await db.transaction('rw', settings, syncClocks, async () => {
    const current = await savedConsent(profileId);
    const target = scope ?? current?.scope;
    if (target) {
      await localScope(profileId, target);
      if (current && canonicalJson(current.scope) !== canonicalJson(target)) throw new Error('SYNC_SCOPE_CHANGED');
      await settings.put({ key: syncControlKey(profileId, target, 'off'), value: '1' });
    }
    await settings.delete(consentKey(profileId));
  });
}

export async function prepareAutoSync(profileId: string, summary: SessionSummary): Promise<Consent | undefined> {
  const account = summary.account;
  if (!summary.syncAvailable || !account || !summary.csrfToken) return;
  const association = await readSyncAccount(profileId);
  if (!association || association.accountId !== account.id) return;
  const binding = summary.bindings?.find(binding => binding.profileId === association.profileId && !binding.disabled && binding.bindingVersion);
  if (!binding?.bindingVersion) return;
  const scope = { accountId: account.id, profileId: binding.profileId, bindingVersion: binding.bindingVersion };
  sessionScope(summary, scope);
  // Tabs can hold different session snapshots after a rebind. Only the current
  // server generation may replace another tab's consent.
  const previous = await savedConsent(profileId);
  const offKey = syncControlKey(profileId, scope, 'off');
  if (previous && canonicalJson(previous.scope) !== canonicalJson(scope)) {
    if ((await settings.get(offKey))?.value === '1') return;
    await localScope(profileId, scope);
    sessionScope(await jsonRequest('/api/session', AbortSignal.timeout(10000)), scope);
  }
  return db.transaction('rw', settings, syncClocks, async () => {
    await localScope(profileId, scope);
    if ((await settings.get(offKey))?.value === '1') return;
    const current = await savedConsent(profileId);
    if (current && canonicalJson(current.scope) === canonicalJson(scope)) return current;
    if (current?.id !== previous?.id) throw new Error('SYNC_CONSENT_CHANGED');
    const consent = { scope, id: crypto.randomUUID() };
    await settings.put({ key: consentKey(profileId), value: JSON.stringify(consent) });
    return consent;
  });
}

export async function requestSyncNow(profileId: string, scope: SyncDownloadScope) {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope);
  await db.transaction('rw', settings, syncClocks, async () => {
    const consent = await readSyncConsent(profileId);
    if (!consent || canonicalJson(consent.scope) !== canonicalJson(scope)) throw new Error('SYNC_CONSENT_CHANGED');
    await settings.put({ key: syncControlKey(profileId, scope, 'request'), value: crypto.randomUUID() });
  });
}

const configurationSchema = z.object({ id: z.uuid(), until: z.number() }).strict();
const configurationKey = (profileId: string) => `profile:${profileId}:syncConfiguration`;
export async function syncConfigurationUntil(profileId: string) {
  const row = await settings.get(configurationKey(profileId));
  try {
    const until = row ? configurationSchema.parse(JSON.parse(row.value)).until : 0;
    return until <= Date.now() + 60_000 ? until : 0;
  }
  catch { return 0; }
}

export async function syncConfigurationPending(profileId: string) {
  return await syncConfigurationUntil(profileId) > Date.now();
}

export async function pauseSyncConfiguration(profileId: string) {
  profileIdSchema.parse(profileId);
  const key = configurationKey(profileId), value = JSON.stringify({ id: crypto.randomUUID(), until: Date.now() + 60000 });
  await db.transaction('rw', settings, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted || (await settings.get('activeProfile'))?.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
    if (await syncConfigurationPending(profileId)) throw new Error('SYNC_CONFIGURATION_CHANGED');
    await settings.put({ key, value });
  });
  return (retired?: SyncDownloadScope) => db.transaction('rw', settings, async () => {
    if ((await settings.get(key))?.value !== value) return;
    if (retired) {
      // A stale tab may still hold the disconnected session summary.
      const current = await savedConsent(profileId);
      if (current && canonicalJson(current.scope) === canonicalJson(retired)) await settings.delete(consentKey(profileId));
      await settings.put({ key: syncControlKey(profileId, retired, 'off'), value: '1' });
    }
    await settings.delete(key);
  });
}

export async function readSyncConsent(profileId: string): Promise<Consent | undefined> {
  profileIdSchema.parse(profileId);
  const consent = await savedConsent(profileId);
  if (!consent) return;
  await requireConsent(profileId, consent);
  return consent;
}

async function requireConsent(profileId: string, expected: Consent) {
  return db.transaction('r', settings, syncClocks, async () => {
    await localScope(profileId, expected.scope);
    const current = await savedConsent(profileId);
    if (!current || canonicalJson(current) !== canonicalJson(expected)) throw new Error('SYNC_CONSENT_CHANGED');
  });
}

// A proxy may return HTML or an incomplete error body. Preserve the status
// and Retry-After even when there is no usable application error code.
function httpFailure(response: Response, body?: unknown) {
  const error = z.object({ error: z.string().regex(/^[A-Z_0-9]{1,64}$/) }).strict().safeParse(body);
  const delay = response.headers.get('retry-after');
  const seconds = delay && /^\d+$/.test(delay) ? Number(delay) : undefined;
  const date = delay && seconds === undefined ? Date.parse(delay) : NaN;
  const now = Date.now();
  const retryAt = seconds !== undefined ? now + Math.min(seconds * 1000, syncRetryLimit) : date > now ? Math.min(date, now + syncRetryLimit) : response.status === 429 ? now + 60000 : undefined;
  return new Error(error.success ? error.data.error : `SYNC_HTTP_${response.status}`, { cause: retryAt ? { retryAt } : undefined });
}

export function retryDeadline(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  return cause && typeof cause === 'object' && 'retryAt' in cause && typeof cause.retryAt === 'number' && Number.isFinite(cause.retryAt) ? cause.retryAt : 0;
}

// Bound response size and duration; never store website credentials in IndexedDB.
export async function jsonRequest(path: string, signal: AbortSignal, init: RequestInit = {}, limit = 64 * 1024) {
  signal.throwIfAborted();
  // A mobile network handoff can strand fetch before it returns a reader.
  // Release the coordinator on cancellation even if the transport never settles.
  let cancelFetch: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    cancelFetch = () => reject(signal.reason);
    signal.addEventListener('abort', cancelFetch, { once: true });
  });
  let response: Response;
  try {
    response = await Promise.race([fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal }), cancelled]);
  } finally {
    signal.removeEventListener('abort', cancelFetch!);
  }
  if (response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json' || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw response.ok ? new Error('SYNC_RESPONSE_INVALID') : httpFailure(response);
  }
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  // A suspended connection may leave read() pending even after fetch is aborted.
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  let length = 0;
  let result: unknown;
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      length += value.byteLength;
      if (length > (response.ok ? limit : 4096)) throw new Error('SYNC_RESPONSE_LIMIT');
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    result = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    signal.throwIfAborted();
    if (!response.ok) throw httpFailure(response);
    if (error instanceof SyntaxError) throw new SyntaxError('SYNC_RESPONSE_INVALID');
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
  if (!response.ok) throw httpFailure(response, result);
  return result;
}

async function prepareUploads(profileId: string, consent: Consent) {
  const [{ prepareAnswerUploads }, { prepareChatUploads }, { preparePracticeUploads }] = await Promise.all([import('./answerSync'), import('./assistantSync'), import('./practiceSync')]);
  await preparePracticeUploads(profileId, consent.id);
  await prepareAnswerUploads(profileId, consent.id);
  await prepareChatUploads(profileId, consent.id);
  return (await import('./writingSync')).prepareWritingUploads(profileId, consent.id);
}

// Send one bounded batch; retry its immutable ID after lost acknowledgements.
async function uploadBatch(profileId: string, consent: Consent, signal?: AbortSignal, verifiedSession?: SessionSummary, selected?: StoredBatch): Promise<'idle' | 'uploaded'> {
  const abort = signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000);
  await requireConsent(profileId, consent);
  const queueFailed = !selected && await prepareUploads(profileId, consent);
  const stored = selected ?? await nextSyncUpload(profileId, consent.scope);
  if (!stored && queueFailed) throw new Error('WRITING_QUEUE_FAILED');
  if (!stored) return 'idle';
  const summary = sessionScope(verifiedSession ?? await jsonRequest('/api/session', abort), consent.scope);
  const batches = db.table<StoredBatch>('syncBatches');
  const stillQueued = async () => {
    if (![8, 9].includes(stored.batch.formatVersion)) return true;
    const current = await batches.get([profileId, stored.deviceId, stored.batchId]);
    if (!current) return false;
    if (current.hash !== stored.hash || current.state === 'conflict') throw new Error('SYNC_LOCAL_CHANGED');
    return true;
  };
  // Deleting an exercise can discard a sealed answer or draft. Start the request
  // under the final read lock, then release it before waiting for the response.
  const sending = await db.transaction('r', [settings, syncClocks, batches], async () => {
    await requireConsent(profileId, consent);
    if (!await stillQueued()) return;
    abort.throwIfAborted();
    const request = Dexie.ignoreTransaction(() => jsonRequest('/api/sync/batches', abort, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-CSRF-Token': summary.csrfToken!, 'X-Lingfern-Sync-Receipt': '1', 'X-Lingfern-Sync-Append': '1',
    }, body: JSON.stringify({ scope: consent.scope, batch: stored.batch, hash: stored.hash }) }));
    void request.catch(() => {}); // A rejection can precede the end of the read transaction.
    return { request };
  });
  if (!sending) return 'idle';
  const ack = await sending.request;
  const confirmed = await db.transaction('rw', [settings, syncClocks, batches, db.table('syncUploads'), db.table('syncReceipts'), db.table('syncDownloads')], async () => {
    await requireConsent(profileId, consent);
    abort.throwIfAborted();
    if (!await stillQueued()) return false;
    await confirmSyncUpload(profileId, { scope: consent.scope, deviceId: stored.deviceId, batchId: stored.batchId, hash: stored.hash }, ack);
    await settings.put({ key: syncControlKey(profileId, consent.scope, 'uploadedAt'), value: String(Date.now()) });
    return true;
  });
  return confirmed ? 'uploaded' : 'idle';
}


type MetadataWindow = { pages: Map<string, z.infer<typeof syncChangesSchema>>; compact: boolean };

// Read one fixed-commit page; use verified receipts to avoid duplicate downloads.
async function downloadPage(profileId: string, scope: SyncDownloadScope, signal?: AbortSignal, verifiedSession?: SessionSummary, consent?: Consent, markReceived?: () => Promise<void>, prefetched?: MetadataWindow) {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope);
  // Metadata and blobs each require a separate repository inspection.
  // Give each request its own budget under the same round cancellation.
  const deadline = () => signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000);
  const verifyLocal = async () => { if (consent) await requireConsent(profileId, consent); else await localScope(profileId, scope); };
  await db.transaction('r', settings, syncClocks, verifyLocal);
  sessionScope(verifiedSession ?? await jsonRequest('/api/session', deadline()), scope);
  const format = consent ? syncDownloadFormat : 6;
  const headers = { 'X-Lingfern-Sync': String(format) };
  const compactHeaders = { ...headers, 'X-Lingfern-Sync-Size': String(syncCompactPageSize) };
  const previous = await readSyncDownload(profileId, scope);
  const prior = previous?.format === format ? previous : undefined;
  if (previous && !prior) await restartSyncDownload(profileId, scope, previous.cursor);
  const params = new URLSearchParams({ profileId: scope.profileId, metadata: '1' });
  if (prior?.nextCursor) params.set('cursor', prior.nextCursor);
  else if (prior) params.set('sinceCommit', prior.commit);
  const cached = prior?.nextCursor ? prefetched?.pages.get(prior.nextCursor) : undefined;
  // A new installation has no files beyond its pinned cursor. Let the Worker
  // include this page in the listing, avoiding a second repository inspection.
  const inline = !cached && prefetched?.compact && (!previous || prior?.nextCursor && prior.processed !== undefined)
    && await db.table('syncReceipts').where('profileId').equals(profileId).count() === (prior?.processed ?? 0);
  const rescan = !inline && prefetched?.compact && (prior?.processed ?? 0) >= syncMetadataPages * syncCompactPageSize;
  const response: z.infer<typeof syncMetadataSchema> = cached ?? parseResponse(syncMetadataSchema, await jsonRequest(`/api/sync/changes?${params}`, deadline(), {
    headers: prefetched ? { ...(prefetched.compact ? compactHeaders : headers), 'X-Lingfern-Sync-Pages': String(rescan ? syncRescanPages : syncMetadataPages),
      ...(inline && { 'X-Lingfern-Sync-Inline': '1' }) } : headers,
  }, inline ? 2 * 1024 * 1024 + 65536 : rescan ? 256 * 1024 : 64 * 1024));
  if (!response.scope || canonicalJson(response.scope) !== canonicalJson(scope)) throw new Error('SYNC_SCOPE_CHANGED');
  if ('unchanged' in response) {
    if (!prior || prior.nextCursor || response.commit !== prior.commit) throw new Error('SYNC_DOWNLOAD_CHANGED');
    await db.transaction('r', settings, syncClocks, verifyLocal);
    signal?.throwIfAborted();
    return { results: [], commit: response.commit, nextCursor: undefined, resumed: false, steps: 1 };
  }
  const { following, ...metadata } = response;
  if (prefetched && !cached) {
    prefetched.pages.clear();
    let cursor = metadata.nextCursor;
    for (const item of following ?? []) {
      if (!cursor || cursor === metadata.cursor || prefetched.pages.has(cursor) || !item.files.length) throw new Error('SYNC_DOWNLOAD_CHANGED');
      prefetched.pages.set(cursor, { ...metadata, batches: [], cursor, files: item.files, nextCursor: item.nextCursor });
      cursor = item.nextCursor;
    }
  }
  if (metadata.files.some(file => !visibleSyncBatch(file.batchId, format))) throw new Error('SYNC_CONSENT_CHANGED');
  if (metadata.batches.length && (!inline || metadata.batches.length !== metadata.files.length)
    || prior?.nextCursor && (metadata.cursor !== prior.nextCursor || metadata.commit !== prior.commit)) throw new Error('SYNC_DOWNLOAD_CHANGED');
  const known = metadata.batches.length ? [] : await knownSyncFiles(profileId, scope, metadata.files.map(({ deviceId, batchId, blobSha }) => ({ deviceId, batchId, blobSha })));
  await db.transaction('r', settings, syncClocks, verifyLocal);
  signal?.throwIfAborted();
  // A fully verified page needs no second GitHub inspection. receiveSyncPage
  // checks each receipt again in the transaction that advances the cursor.
  let page = metadata;
  if (!metadata.batches.length && known.length < metadata.files.length) {
    params.delete('metadata'); params.delete('sinceCommit'); params.set('cursor', metadata.cursor); params.set('known', JSON.stringify(known));
    // An older Worker may have ignored the size hint on the metadata request.
    const bodyHeaders = metadata.files.length > syncDefaultPageSize ? compactHeaders : headers;
    page = parseResponse(syncChangesSchema, await jsonRequest(`/api/sync/changes?${params}`, deadline(), { headers: bodyHeaders }, 2 * 1024 * 1024 + 65536));
  }
  // Each response seals its own continuation with a fresh IV.
  if (Boolean(page.nextCursor) !== Boolean(metadata.nextCursor) || page.cursor !== metadata.cursor || page.commit !== metadata.commit || page.total !== metadata.total || canonicalJson(page.files) !== canonicalJson(metadata.files)) throw new Error('SYNC_DOWNLOAD_CHANGED');
  // The metadata continuation also identifies the next prefetched page.
  const received = await receiveSyncPage(profileId, { ...page, nextCursor: metadata.nextCursor }, db, { ...scope, format, ...(prior?.nextCursor ? { expectedCursor: prior.nextCursor } : prior ? { previousCursor: prior.cursor } : {}) }, async hasNewEvents => {
    await verifyLocal();
    signal?.throwIfAborted();
    if (hasNewEvents) await markReceived?.();
  });
  // The request budget counts network calls. A prefetched, verified page
  // only consumes local work, still bounded by the round deadline.
  return { ...received, resumed: !!prior?.nextCursor, steps: Number(!cached) + Number(page !== metadata) };
}


// Reset only the scoped rescan cursor; preserve installed records and receipts.
export async function restartSyncDownload(profileId: string, scope: SyncDownloadScope, expectedCursor: string) {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope);
  z.string().min(1).max(4096).parse(expectedCursor);
  return db.transaction('rw', settings, syncClocks, db.table('syncDownloads'), async () => {
    await localScope(profileId, scope);
    const prior = await readSyncDownload(profileId, scope);
    if (!prior || prior.cursor !== expectedCursor) throw new Error('SYNC_DOWNLOAD_CHANGED');
    await db.table('syncDownloads').delete([profileId, scope.accountId, scope.bindingVersion]);
  });
}


const leaseSchema = z.strictObject({ owner: z.uuid().optional(), expiresAt: z.number() });
const leaseDuration = 90_000;

// Older leases lack an owner. A clock correction can put a stale expiry beyond one full lease.
export function activeSyncLease(value: string, now = Date.now()) {
  let raw: unknown;
  try { raw = JSON.parse(value); }
  catch (error) {
    if (error instanceof SyntaxError) return false;
    throw error;
  }
  const lease = leaseSchema.safeParse(raw).data;
  return !!lease && lease.expiresAt > now && lease.expiresAt <= now + leaseDuration;
}

const retryKey = (profileId: string, scope: SyncDownloadScope) => `profile:${profileId}:syncRetry:${scope.accountId}:${scope.bindingVersion}`;
async function retryWindow(key: string, clearExpired = false) {
  const keys = [key, key + ':recorded'];
  const [deadline, recorded] = await settings.bulkGet(keys);
  if (!deadline) return 0;
  const until = Number(deadline.value), now = Date.now();
  // Older tabs only store a numeric deadline. Match the timestamp to this
  // exact deadline so a legacy write cannot inherit another retry's clock.
  const [target, start] = recorded?.value.split(':').map(Number) ?? [];
  if (until > now && until <= now + syncRetryLimit && !(target === until && start > now)) return until;
  // A discarded deadline must not become active again as the clock catches up.
  if (clearExpired) await settings.bulkDelete(keys);
  return 0;
}

export function syncRetryUntil(profileId: string, scope: SyncDownloadScope) {
  return retryWindow(retryKey(profileId, scope));
}

// A suspended tab can outlive its fallback lease. Batch IDs and conditional writes protect retries.
async function syncLock<T>(profileId: string, scope: SyncDownloadScope, signal: AbortSignal | undefined, work: () => Promise<T>): Promise<T> {
  profileIdSchema.parse(profileId); scope = syncDownloadScopeSchema.parse(scope);
  const run = async () => {
    signal?.throwIfAborted();
    const key = retryKey(profileId, scope);
    const retry = await db.transaction('rw', settings, () => retryWindow(key, true));
    if (retry > Date.now()) throw new Error('SYNC_RETRY_LATER', { cause: { retryAt: retry } });
    try { return await work(); }
    catch (error) {
      const retryAt = retryDeadline(error), now = Date.now();
      if (retryAt > now) await db.transaction('rw', settings, syncClocks, async () => {
        if (!(await syncClocks.get(profileId))?.deleted) await settings.bulkPut([
          { key, value: String(retryAt) }, { key: key + ':recorded', value: retryAt + ':' + now },
        ]);
      });
      throw error;
    }
  };
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(`lingfern-sync:${profileId}`, { ifAvailable: true }, lock => { if (!lock) throw new Error('SYNC_BUSY'); return run(); });
  const key = `profile:${profileId}:syncLease`;
  const value = await db.transaction('rw', settings, async () => {
    const prior = await settings.get(key);
    const now = Date.now();
    if (prior && activeSyncLease(prior.value, now)) throw new Error('SYNC_BUSY');
    const value = JSON.stringify({ owner: crypto.randomUUID(), expiresAt: now + leaseDuration });
    await settings.put({ key, value });
    return value;
  });
  try { return await run(); }
  finally {
    await db.transaction('rw', settings, async () => {
      if ((await settings.get(key))?.value === value) await settings.delete(key);
    });
  }
}

export async function uploadSyncBatch(profileId: string, rawConsent: unknown, signal?: AbortSignal): Promise<'idle' | 'uploaded'> {
  profileIdSchema.parse(profileId);
  const consent = consentSchema.parse(rawConsent);
  await requireConsent(profileId, consent);
  return syncLock(profileId, consent.scope, signal, () => uploadBatch(profileId, consent, signal));
}

export async function downloadSyncPage(profileId: string, scope: SyncDownloadScope, signal?: AbortSignal) {
  const consent = await readSyncConsent(profileId);
  if (consent && canonicalJson(consent.scope) !== canonicalJson(scope)) throw new Error('SYNC_SCOPE_CHANGED');
  const abort = signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000);
  return syncLock(profileId, scope, abort, () => downloadPage(profileId, scope, abort, undefined, consent));
}

const transientCodes = new Set(['WRITING_QUEUE_FAILED', 'SYNC_NETWORK', 'SYNC_TIMEOUT', 'SYNC_RESPONSE_INVALID', 'SYNC_HTTP_408', 'SYNC_HTTP_429', 'SYNC_PENDING', 'RATE_LIMITED', 'SYNC_RATE_LIMITED', 'REPOSITORY_FAILED', 'GITHUB_RESPONSE', 'AUTH_UNAVAILABLE', 'SYNC_LOCAL_CHANGED', 'SYNC_DOWNLOAD_CHANGED', 'SYNC_APPLY_FAILED']);
const retryable = (code = '') => transientCodes.has(code) || /^SYNC_HTTP_5\d\d$/.test(code);
export const syncConnectionError = (code?: string) => ['SYNC_SCOPE_CHANGED', 'SYNC_CONSENT_CHANGED', 'AUTHORISATION_CHANGED', 'UNAUTHENTICATED', 'SYNC_HTTP_401', 'SYNC_HTTP_403', 'CSRF', 'GITHUB_PERMISSION', 'INSTALLATION_SCOPE', 'REPOSITORY_ACCESS', 'REPOSITORY_UNAVAILABLE', 'REPOSITORY_UNSAFE', 'SYNC_NOT_BOUND', 'SYNC_UNAVAILABLE', 'ACCOUNT_CHANGED'].includes(code ?? '');

// One lock covers reading, merging and uploading; partial rounds never claim success.
export async function synchronize(profileId: string, consent: Consent, onMerge: () => Promise<void>, signal: AbortSignal, wake = false): Promise<{ wakeAt: number; wake?: boolean } | undefined> {
  const abort = AbortSignal.any([signal, AbortSignal.timeout(60000)]);
  return syncLock(profileId, consent.scope, abort, async () => {
    await requireConsent(profileId, consent);
    let state = await readSyncState(profileId, consent.scope) ?? { phase: 'pending' as const };
    const requestId = (await settings.get(syncControlKey(profileId, consent.scope, 'request')))?.value;
    const requested = requestId !== state.requestId;
    // Consuming the request once keeps retry limits intact. Carry its Writing
    // checkpoint through download pages and interrupted foreground rounds.
    const flushWriting = requested ? true : state.flushWriting;
    const revision = (await syncClocks.get(profileId))?.localRevision ?? 0;
    const now = Date.now();
    const drained = !requested && !wake && state.phase === 'synced' && revision === state.localRevision;
    const capacityBlocked = state.error === 'WRITING_REPOSITORY_CAPACITY' || state.error === 'MEDIA_REPOSITORY_CAPACITY' ? state.error : undefined;
    // A full media allocation must not stop polling for peer learning records.
    const pollIn = (state.nextCheckAt ?? 0) - now;
    const waitingForPoll = pollIn > 0 && pollIn <= syncPollInterval;
    if (!requested && !wake && state.phase === 'error' && !capacityBlocked && !retryable(state.error)) return;
    if (!requested && !wake && capacityBlocked && revision === state.localRevision && waitingForPoll) return;
    // Provider deadlines are enforced separately by syncLock. Local backoff
    // cannot exceed five minutes plus jitter, even after clock correction.
    const retryIn = (state.retryAt ?? 0) - now;
    if (!requested && (state.checkedAt ?? 0) <= now && retryIn > 0 && retryIn <= 301_000) return { wakeAt: state.retryAt!, wake: false };
    const continuing = state.phase === 'pending' && state.nextCheckAt !== undefined;
    // Local polling and checkpoint deadlines can outlive a clock correction.
    // Server retry deadlines above still apply.
    if (!requested && continuing && pollIn > 0 && pollIn <= writingCheckpointInterval
      && (state.localRevision === undefined || revision === state.localRevision)) return { wakeAt: state.nextCheckAt! };
    // Holding the lock with an old 'syncing' state means the prior page
    // closed mid-round. Resume immediately, even during the debounce window.
    if (!requested && !continuing && state.phase !== 'syncing' && state.phase !== 'error') {
      // A read-only check must not hold up the first edit. Coalesce repeated
      // writes across tabs, scheduling the exact deadline instead of losing a tick.
      const dirty = state.phase === 'synced' && revision !== state.localRevision;
      const last = dirty ? Number((await settings.get(syncControlKey(profileId, consent.scope, 'uploadedAt')))?.value)
        : state.checkedAt ?? -Infinity;
      const elapsed = now - last;
      if (elapsed >= 0 && elapsed < syncWriteInterval) return wake || dirty ? { wakeAt: last + syncWriteInterval } : undefined;
    }
    if (drained && waitingForPoll) return;
    const save = async (patch: Partial<SyncState>, failed = false) => {
      const next = syncStateSchema.parse({ ...state, ...patch });
      await db.transaction('rw', settings, syncClocks, async () => {
        await requireConsent(profileId, consent);
        if (failed) signal.throwIfAborted(); else abort.throwIfAborted();
        await settings.put({ key: syncControlKey(profileId, consent.scope, 'state'), value: JSON.stringify(next) });
      });
      state = next;
    };
    const apply = async () => {
      if (!state.needsApply) return;
      if (await db.table('syncEvents').where('[profileId+type]').equals([profileId, 'practice_part']).count())
        await (await import('./practiceSync')).applyPracticeUpdates(profileId);
      await onMerge();
      await save({ needsApply: false });
    };
    const partial = async (delay = 1000) => {
      await apply();
      // Yield between bounded rounds without leaving a healthy backlog idle for a minute.
      const wakeAt = Date.now() + delay;
      await save({ phase: 'pending', localRevision: undefined, nextCheckAt: wakeAt, error: undefined, retryAt: undefined, attempts: 0 });
      return { wakeAt };
    };
    // Recheck once after foregrounding to catch pending peer writes, then resume idle polling.
    const pollAfter = !requested && (wake || !state.lastSuccessAt) ? syncWriteInterval : syncPollInterval;
    // Retry a failed transfer with smaller pages, retaining the pinned cursor.
    const prefetched: MetadataWindow = { pages: new Map(), compact: !state.error };
    try {
      await save({ phase: 'syncing', checkedAt: now, requestId, flushWriting, error: undefined, retryAt: undefined });
      await bootstrapSyncEvents(profileId);
      const summary = sessionScope(await jsonRequest('/api/session', abort), consent.scope);
      await apply();
      const deadline = Date.now() + 20000;
      let steps = 0, resetCursor = false;
      let capacity = !requested && !wake ? capacityBlocked : undefined;
      while (true) {
        while (true) {
          if (steps >= 6 || Date.now() >= deadline) return await partial(prefetched.pages.size && Date.now() < deadline ? 150 : 1000);
          await requireConsent(profileId, consent); abort.throwIfAborted();
          let page;
          try {
            page = await downloadPage(profileId, consent.scope, abort, summary, consent, async () => {
              // Persist the merge obligation in the same transaction as the page.
              if (!state.needsApply) await save({ needsApply: true });
            }, prefetched);
          }
          catch (error) {
            if (resetCursor || !(error instanceof Error) || !['SYNC_CURSOR_INVALID', 'SYNC_REMOTE_MISSING'].includes(error.message)) throw error;
            const prior = await readSyncDownload(profileId, consent.scope);
            if (!prior || (error.message === 'SYNC_REMOTE_MISSING' && !prior.nextCursor)) throw error;
            await restartSyncDownload(profileId, consent.scope, prior.cursor);
            // Discard a pinned incomplete listing so an explicit retry can see
            // a restored head. Keep local records and all verified receipts.
            if (error.message === 'SYNC_REMOTE_MISSING') throw error;
            resetCursor = true; steps += 2; continue;
          }
          steps += page.steps;
          if (page.results.includes('conflict')) throw new Error('SYNC_BATCH_CONFLICT');
          // A continuation finishes a pinned commit. Recheck the current head
          // before claiming success or uploading against a potentially stale view.
          if (!page.nextCursor && !page.resumed) break;
        }
        await apply();
        // A draft save advances the clock before it has a transferable event.
        // An empty outbox only covers edits visible when preparation began.
        const preparingRevision = (await syncClocks.get(profileId))?.localRevision ?? 0;
        const queueFailed = !capacity && await prepareUploads(profileId, consent);
        let uploaded = false;
        while (true) {
          await requireConsent(profileId, consent); abort.throwIfAborted();
          const completedRevision = (await syncClocks.get(profileId))?.localRevision ?? 0;
          const pending = drained && completedRevision === state.localRevision ? undefined : await nextSyncUpload(profileId, consent.scope, db, {
            skipWriting: !!capacity, skipMedia: !!capacity, writingBefore: flushWriting ? Infinity : Date.now() - writingCheckpointInterval,
          });
          if (!pending) {
            if (uploaded) break;
            if (queueFailed) throw new Error('WRITING_QUEUE_FAILED');
            const writingDue = capacity ? Infinity : await nextWritingCheckpoint(profileId);
            let wakeAt: number | undefined;
            await db.transaction('rw', settings, syncClocks, async () => {
              const changed = (!capacity && preparingRevision !== completedRevision)
                || ((await syncClocks.get(profileId))?.localRevision ?? 0) !== completedRevision;
              if (changed || Number.isFinite(writingDue)) {
                wakeAt = changed ? Date.now() : Math.max(Date.now() + 500, writingDue);
                await save({ phase: 'pending', localRevision: completedRevision, flushWriting: undefined, nextCheckAt: wakeAt, attempts: 0 });
              } else if (capacity) {
                await save({ phase: 'error', error: capacity, flushWriting: undefined, localRevision: completedRevision, nextCheckAt: Date.now() + syncPollInterval, attempts: 0 });
              } else await save({ phase: 'synced', flushWriting: undefined, localRevision: completedRevision, lastSuccessAt: new Date().toISOString(), nextCheckAt: Date.now() + pollAfter, attempts: 0 });
            });
            // Check once at the saved deadline even if the periodic tick
            // lands just before it. Do not turn that poll into another wake.
            if (wakeAt === undefined && state.phase === 'synced' && pollAfter === syncWriteInterval)
              return { wakeAt: state.nextCheckAt!, wake: false };
            return wakeAt === undefined ? undefined : { wakeAt };
          }
          // A slow head check must not starve the first pending upload on
          // every round. Keep the step cap and the hard request/round timeouts.
          if (steps >= 6 || (uploaded && Date.now() >= deadline)) return await partial();
          try { await uploadBatch(profileId, consent, abort, summary, pending); }
          catch (error) {
            const format = pending.batch.formatVersion;
            if ((format !== 4 && !isMediaBatch(format)) || !(error instanceof Error)
              || !['REPOSITORY_CAPACITY', 'WRITING_REPOSITORY_CAPACITY', 'MEDIA_REPOSITORY_CAPACITY'].includes(error.message)) throw error;
            // Leave full-text and image batches intact but allow learning records to proceed.
            capacity = format === 4 ? 'WRITING_REPOSITORY_CAPACITY' : 'MEDIA_REPOSITORY_CAPACITY';
            steps++; continue;
          }
          steps++; uploaded = true;
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      const raw = abort.aborted || error instanceof Error && error.name === 'TimeoutError' ? 'SYNC_TIMEOUT'
        : error instanceof TypeError || error instanceof Error && ['AbortError', 'NetworkError'].includes(error.name) ? 'SYNC_NETWORK'
        : error instanceof Error ? error.message : 'SYNC_FAILED';
      const code = /^[A-Z_0-9]{1,64}$/.test(raw) ? raw : 'SYNC_FAILED';
      const attempts = requested || wake || (state.attempts ?? 0) >= 3 ? 1 : (state.attempts ?? 0) + 1;
      // A rate window can reopen sooner than local network backoff, especially
      // during a long rescan. Keep the displayed deadline and the wake in sync.
      const serverRetry = retryDeadline(error);
      const limited = code === 'RATE_LIMITED' || code === 'SYNC_RATE_LIMITED' || code === 'SYNC_HTTP_429';
      const retryAt = limited && serverRetry > Date.now() ? serverRetry
        : retryable(code) ? Math.max(serverRetry, Date.now() + (attempts >= 3 ? 300000 : 10000 * 2 ** (attempts - 1)) + Math.random() * 1000) : undefined;
      await save({ phase: 'error', error: code, attempts, retryAt }, true).catch(() => {});
      throw error;
    }
  });
}
