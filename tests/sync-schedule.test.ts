import { afterEach, expect, it, vi } from 'vitest';
import { db, profiles, projectPreferences, settings } from '../src/data/db';
import { purgeDeletedRecords } from '../src/data/deletion';
import { receiveSyncBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import * as client from '../src/data/syncClient';
import { startSyncSchedule } from '../src/data/syncSchedule';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('applies a later page when a purge removed exactly as many received batches', async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: true });
  const profileId = 'merge-pages', deviceId = 'peer', occurredAt = new Date().toISOString();
  const scope = { accountId: 1, profileId, bindingVersion: 'a'.repeat(43) };
  async function deliver(counter: number, type: string, payload: unknown) {
    const answer = type === 'submitted_answer';
    const { batch, hash } = await validateSyncBatch({
      product: 'Lingfern', formatVersion: answer ? 8 : 1, profileId, deviceId,
      batchId: (answer ? 'lf8-' : '') + crypto.randomUUID(),
      events: [{ id: crypto.randomUUID(), counter, type, payload, occurredAt, deviceId }],
    });
    await receiveSyncBatch(profileId, batch, hash);
  }
  await profiles.put({ id: profileId, name: 'Synthetic', createdAt: occurredAt });
  await deliver(1, 'submitted_answer', { recordId: 's:q', sessionId: 's', questionId: 'q', rootId: 'r',
    contentHash: 'a'.repeat(64), title: 'Title', prompt: 'Prompt', answer: 'Answer' });
  vi.spyOn(client, 'prepareAutoSync').mockResolvedValue({ scope, id: crypto.randomUUID() });
  vi.spyOn(client, 'synchronize').mockImplementation(async (_profile, _consent, onMerge) => {
    await deliver(2, 'deletion', { target: 'record', targetId: 's:q' });
    await onMerge();
    return undefined;
  });
  let first = true;
  const merge = vi.fn(async () => {
    await purgeDeletedRecords(profileId);
    await projectPreferences(profileId);
    if (first) {
      first = false;
      await deliver(3, 'setting', { key: 'locale', value: 'zh-Hant' });
    }
  });
  const stop = startSyncSchedule(profileId, merge, { account: null, syncAvailable: false });
  try {
    await vi.waitFor(async () => expect((await settings.get(`profile:${profileId}:locale`))?.value).toBe('zh-Hant'));
    expect(merge).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    await settings.where('key').startsWith(`profile:${profileId}:`).delete();
    for (const table of ['syncClocks', 'syncBatches', 'syncEvents']) await db.table(table).where('profileId').equals(profileId).delete();
    await profiles.delete(profileId);
  }
});

it('bounds the timer if the clock changes while scheduling a retry', async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: true });
  const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  vi.spyOn(client, 'prepareAutoSync').mockResolvedValue({ scope, id: crypto.randomUUID() });
  const run = vi.spyOn(client, 'synchronize').mockRejectedValue(
    new Error('SYNC_RETRY_LATER', { cause: { retryAt: Date.now() + 90 * 86_400_000 } }));
  const timer = vi.spyOn(globalThis, 'setTimeout');
  const stop = startSyncSchedule('p', async () => {}, { account: null, syncAvailable: false });
  try {
    await vi.waitFor(() => expect(timer.mock.calls.some(([, delay]) => delay === client.syncRetryLimit)).toBe(true));
    expect(run).toHaveBeenCalledOnce();
  } finally { stop(); }
});

it('skips a pending merge if the profile leaves during the batch count', async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: true });
  const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  vi.spyOn(client, 'prepareAutoSync').mockResolvedValue({ scope, id: crypto.randomUUID() });
  const merge = vi.fn().mockResolvedValue(undefined);
  const done = vi.fn();
  vi.spyOn(client, 'synchronize').mockImplementation(async (_profile, _consent, onMerge) => {
    const pending = onMerge();
    stop();
    await pending;
    done();
    return undefined;
  });
  const stop = startSyncSchedule('p', merge, { account: null, syncAvailable: false });
  try {
    await vi.waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(merge).not.toHaveBeenCalled();
  } finally { stop(); }
});

it('applies a persisted merge request even if its batches predate the scheduler', async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: true });
  const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
  const consent = { scope, id: crypto.randomUUID() };
  await db.table('syncBatches').put({ profileId: 'p', deviceId: 'peer', batchId: 'download', state: 'received' });
  await db.table('settings').put({ key: 'profile:p:syncConsent', value: JSON.stringify(consent) });
  vi.spyOn(client, 'prepareAutoSync').mockResolvedValue(consent);
  const merge = vi.fn().mockRejectedValueOnce(new Error('SYNC_APPLY_FAILED')).mockResolvedValue(undefined);
  const applied = vi.fn();
  const run = vi.spyOn(client, 'synchronize').mockImplementation(async (_profile, _consent, onMerge) => {
    await onMerge();
    applied();
    return undefined;
  });
  const stop = startSyncSchedule('p', merge, { account: null, syncAvailable: false });
  try {
    await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
    expect(merge).toHaveBeenCalledOnce();
    expect(applied).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(applied).toHaveBeenCalledOnce());
    expect(merge).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    await db.table('syncBatches').delete(['p', 'peer', 'download']);
    await db.table('settings').delete('profile:p:syncConsent');
  }
});

it('retries a failed initial batch count on the next wake without reloading', async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: true });
  const count = vi.spyOn(db.Collection.prototype, 'count').mockRejectedValueOnce(new Error('TEMPORARY_STORAGE_FAILURE'));
  const prepare = vi.spyOn(client, 'prepareAutoSync').mockResolvedValue(undefined);
  const stop = startSyncSchedule('p', async () => {}, { account: null, syncAvailable: false });
  try {
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(count).toHaveBeenCalled());
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(prepare).toHaveBeenCalled());
  } finally { stop(); }
});
