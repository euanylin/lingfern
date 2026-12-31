import { liveQuery } from 'dexie';
import { db, settings, syncClocks } from './db';
import { receivedPurgeKey } from './sync';
import { prepareAutoSync, readSyncState, retryDeadline, storedSyncConsent, syncConfigurationPending, syncControlKey, synchronize, syncRetryLimit } from './syncClient';
import type { SessionSummary } from '../shared/auth';
import { profileIdSchema } from '../shared/repository';

export function startSyncSchedule(profileId: string, onMerge: () => Promise<void>, summary: SessionSummary, revalidate?: () => Promise<void>) {
  profileIdSchema.parse(profileId);
  let stopped = false, suspended = false, running = false, again = false, waking = false;
  let operation: AbortController | undefined, consentId = '';
  let debounce: ReturnType<typeof setTimeout> | undefined, dirtySince = 0;
  let deferredWake: ReturnType<typeof setTimeout> | undefined;
  let resubscribe: ReturnType<typeof setTimeout> | undefined;
  // A startup snapshot is not proof that a pending merge succeeded before reload.
  let initialReceived: string | undefined, applied: string | undefined, merging: Promise<void> | undefined;
  const batches = db.table('syncBatches');
  const received = () => db.transaction('r', settings, batches, async () => {
    const [count, purge] = await Promise.all([
      batches.where('[profileId+state]').equals([profileId, 'received']).count(),
      settings.get(receivedPurgeKey(profileId)),
    ]);
    return `${count}:${purge?.value ?? ''}`;
  });
  const foreground = () => !stopped && !suspended && document.visibilityState === 'visible' && navigator.onLine;
  const defer = (when: number, wake = true) => {
    if (stopped) return;
    clearTimeout(deferredWake);
    // A clock correction between reading and scheduling can overflow the browser timer.
    deferredWake = setTimeout(() => void run(wake), Math.min(syncRetryLimit, Math.max(0, when - Date.now())));
  };
  const apply = async () => {
    if (merging) return merging;
    merging = (async () => {
      for (;;) {
        const snapshot = await received();
        // A profile change can stop this scheduler during the database read.
        if (stopped || snapshot === applied) return;
        await onMerge(); applied = snapshot;
        if (stopped) return;
      }
    })().finally(() => { merging = undefined; });
    return merging;
  };
  async function run(wake = false) {
    if (!foreground()) { operation?.abort(); return; }
    if (running) { again = true; waking ||= wake; return; }
    running = true;
    let consent;
    try {
      if (initialReceived === undefined) {
        const snapshot = await received();
        initialReceived ??= snapshot;
      }
      if (await syncConfigurationPending(profileId) || !foreground()) return;
      consent = await prepareAutoSync(profileId, summary);
      if (!consent || !foreground()) return;
      consentId = consent.id;
      operation = new AbortController();
      const result = await synchronize(profileId, consent, apply, operation.signal, wake);
      if (result) defer(result.wakeAt, result.wake);
    } catch (error) {
      if (stopped || operation?.signal.aborted) return;
      const code = error instanceof Error ? error.message : '';
      if (foreground() && ['UNAUTHENTICATED', 'SYNC_HTTP_401', 'SYNC_SCOPE_CHANGED', 'SYNC_NOT_BOUND', 'AUTHORISATION_CHANGED', 'CSRF'].includes(code)) {
        // A session may expire or a peer may rebind while this page stays open.
        // Only the identity hook can replace the app's signed-in summary.
        await revalidate?.();
      }
      // A short foreground visit may end before the next polling tick.
      const saved = consent && code !== 'SYNC_BUSY' ? await readSyncState(profileId, consent.scope).catch(() => undefined) : undefined;
      const retryAt = Math.max(retryDeadline(error), saved?.retryAt ?? 0);
      // Local retries must preserve the attempt counter and exponential backoff.
      if (retryAt > Date.now()) defer(retryAt, false);
      else if (code === 'SYNC_BUSY' && foreground()) defer(Date.now() + 1500, false);
    } finally {
      operation = undefined; running = false;
      if (again && !stopped) {
        const wakeAgain = waking; again = false; waking = false;
        void run(wakeAgain);
      }
    }
  }
  const wake = () => { if (foreground()) void run(true); else operation?.abort(); };
  const suspend = () => { suspended = true; operation?.abort(); };
  const resume = () => { if (suspended) { suspended = false; wake(); } };
  let revision: number | undefined, requested: string | undefined, storedConsent: string | undefined, association: string | undefined, configuring = false, observed = false;
  const query = liveQuery(async () => {
    const consent = (await settings.get(`profile:${profileId}:syncConsent`))?.value;
    const stored = storedSyncConsent(consent);
    return {
      consent, consentId: stored?.id,
      request: stored ? (await settings.get(syncControlKey(profileId, stored.scope, 'request')))?.value : undefined,
      active: (await settings.get('activeProfile'))?.value,
      association: (await settings.get(`profile:${profileId}:syncAccount`))?.value,
      configuring: await syncConfigurationPending(profileId),
      revision: (await syncClocks.get(profileId))?.localRevision ?? 0,
      received: await received(),
    };
  });
  const subscribe = () => query.subscribe({
    next(value) {
      if (value.configuring || value.active && value.active !== profileId || operation && (value.consentId !== consentId || observed && value.association !== association)) operation?.abort();
      initialReceived ??= value.received;
      if (value.received !== (applied ?? initialReceived)) void apply().catch(() => {});
      if (!observed || requested !== value.request || association !== value.association || configuring !== value.configuring || storedConsent !== value.consent && (!operation || value.consentId !== consentId)) void run(!observed || requested === value.request);
      storedConsent = value.consent; requested = value.request;
      association = value.association;
      configuring = value.configuring;
      observed = true;
      if (revision !== undefined && value.revision !== revision) {
        dirtySince ||= Date.now();
        clearTimeout(debounce);
        debounce = setTimeout(() => { dirtySince = 0; void run(); }, Math.max(0, Math.min(600, dirtySince + 10000 - Date.now())));
      }
      revision = value.revision;
    },
    error() {
      operation?.abort();
      // A failed IndexedDB read ends this subscription. Reconnect so consent
      // changes and manual requests still reach the coordinator.
      if (!stopped) resubscribe = setTimeout(() => {
        observer.unsubscribe();
        observed = false;
        observer = subscribe();
      }, 2000);
    },
  });
  let observer = subscribe();
  const timer = setInterval(() => { void run(); }, 15000);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('freeze', suspend); document.addEventListener('resume', resume);
  window.addEventListener('pagehide', suspend); window.addEventListener('pageshow', resume);
  window.addEventListener('online', wake); window.addEventListener('offline', wake);
  return () => {
    stopped = true; operation?.abort(); clearInterval(timer); clearTimeout(debounce); clearTimeout(deferredWake); clearTimeout(resubscribe); observer.unsubscribe();
    document.removeEventListener('visibilitychange', wake);
    document.removeEventListener('freeze', suspend); document.removeEventListener('resume', resume);
    window.removeEventListener('pagehide', suspend); window.removeEventListener('pageshow', resume);
    window.removeEventListener('online', wake); window.removeEventListener('offline', wake);
  };
}
