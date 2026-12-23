import { afterEach, expect, it, vi } from 'vitest';
import { db } from '../src/data/db';
import * as client from '../src/data/syncClient';
import { startSyncSchedule } from '../src/data/syncSchedule';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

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
