import { messages } from '../locales';
import { liveQuery } from 'dexie';
import { chatQueueKey } from '../data/assistantChats';
import { restoredDraftHeld, settings, syncClocks } from '../data/db';
import { useEffect, useState } from 'react';
import { readSyncDownload } from '../data/sync';
import { syncControlKey, allowSyncUpload, storedSyncConsent, readSyncState, requestSyncNow, stopSyncUpload, syncConfigurationUntil, syncRetryUntil, syncConnectionError, type SyncState } from '../data/syncClient';
import { syncDownloadFormat, canonicalJson, type SyncDownloadScope } from '../shared/sync';
import type { SessionSummary } from '../shared/auth';
import type { Locale } from '../shared/content';
import { SettingsPicker } from './SettingsPicker';

const labels = messages('syncControls');

export function SyncControls({ locale, profileId, scope, summary, refresh }: { locale: Locale; profileId: string; scope: SyncDownloadScope; summary: SessionSummary; refresh: () => void }) {
  const t = labels[locale];
  const [data, setData] = useState<{ enabled: boolean; partial: boolean; held: boolean; state?: SyncState; revision: number; configuring: boolean; retryAt?: number; progress?: string; requested?: string }>();
  const [failed, setFailed] = useState(false), [saving, setSaving] = useState(false), [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    // The scheduler prepares consent. Observe even while a binding is paused,
    // and reread on expiry if the tab performing the change disappeared.
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const query = liveQuery(async () => {
      const consent = storedSyncConsent((await settings.get(`profile:${profileId}:syncConsent`))?.value);
      const enabled = Boolean(consent && canonicalJson(consent.scope) === canonicalJson(scope));
      const partial = enabled && !!consent && !!(await settings.get(chatQueueKey(profileId)))?.value.startsWith(`partial:${consent.id}:`);
      const download = await readSyncDownload(profileId, scope);
      const progress = download?.nextCursor && download.format === syncDownloadFormat
        && download.processed !== undefined && download.total !== undefined ? `${download.processed}/${download.total}` : undefined;
      return {
        partial, held: enabled && await restoredDraftHeld(profileId), progress, retry: await syncRetryUntil(profileId, scope),
        requested: (await settings.get(syncControlKey(profileId, scope, 'request')))?.value,
        enabled,
        state: await readSyncState(profileId, scope), revision: (await syncClocks.get(profileId))?.localRevision ?? 0,
        until: await syncConfigurationUntil(profileId),
      };
    });
    const subscribe = () => query.subscribe({
      next({ until, retry, ...value }) {
        clearTimeout(expiry);
        const now = Date.now();
        const next = Math.min(...[until, retry].filter(time => time > now));
        if (Number.isFinite(next)) expiry = setTimeout(() => { observer.unsubscribe(); observer = subscribe(); }, Math.min(next - now, 60_000));
        setData({ ...value, configuring: until > now, retryAt: retry > now ? retry : undefined });
        setFailed(false);
      },
      error() {
        setData(undefined); setFailed(true);
        clearTimeout(expiry);
        expiry = setTimeout(() => { observer.unsubscribe(); observer = subscribe(); }, 2000);
      },
    });
    let observer = subscribe();
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener('online', connection); window.addEventListener('offline', connection);
    return () => { clearTimeout(expiry); observer.unsubscribe(); window.removeEventListener('online', connection); window.removeEventListener('offline', connection); };
  }, [profileId, scope.accountId, scope.profileId, scope.bindingVersion]);
  async function toggle(value: string) {
    setSaving(true); setFailed(false);
    try { if (value === 'on') await allowSyncUpload(profileId, scope, summary); else await stopSyncUpload(profileId, scope); }
    catch { setFailed(true); }
    finally { setSaving(false); }
  }
  async function request() {
    try { await requestSyncNow(profileId, scope); setFailed(false); }
    catch { setFailed(true); }
  }
  const state = data?.state, changed = syncConnectionError(state?.error);
  const queued = data && state?.phase === 'synced' && (data.revision !== state.localRevision || data.requested !== state.requestId || data.progress);
  const phase = !data?.enabled ? 'disabled' : !online ? 'offline' : data.configuring || queued ? 'pending' : state?.phase ?? 'pending';
  const problem = changed ? t.changed : state?.error?.includes('CONFLICT') || state?.error === 'SYNC_REMOTE_INVALID' || state?.error === 'SYNC_INTEGRITY' ? t.conflict : state?.error?.includes('CAPACITY') || state?.error === 'SYNC_RESPONSE_LIMIT' ? t.capacity : state?.error?.includes('LIMIT') || state?.error === 'SYNC_HTTP_429' ? t.limited : t.failed;
  const showHeld = data?.held && phase === 'synced' && !failed;
  const canSync = data?.enabled && !data.configuring && !data.retryAt && online && state?.phase !== 'syncing' && !saving;
  return <section className="sync-controls" aria-busy={!data && !failed || undefined}><h3 className="sr-only">{t.title}</h3>
    {data && <SettingsPicker label={t.auto} value={data.enabled ? 'on' : 'off'} options={[{ value: 'on', label: t.on }, { value: 'off', label: t.off }]} disabled={data.configuring || saving} onChange={value => void toggle(value)}/>}
    {data?.partial && <p className="muted" role="status">{t.chatsLocal}</p>}
    {data?.held && !showHeld && <p className="muted" role="status">{t.draftLocal}</p>}
    <div className="sync-summary">{data && <p role="status" data-sync-status={failed ? 'error' : showHeld ? 'partial' : phase}>
      {failed || phase === 'error' ? problem : showHeld ? t.draftLocal : t[phase]}
      {data.enabled && !data.configuring && data.progress && <> <bdi dir="ltr">{data.progress}</bdi></>}
      {phase === 'error' && state?.error && <> <bdi dir="ltr" style={{ overflowWrap: 'anywhere' }}>{state.error}</bdi></>}
    </p>}
    {data?.enabled && online && data.retryAt && <p>{t.retry} <bdi>{new Intl.DateTimeFormat(locale, { timeStyle: 'medium' }).format(data.retryAt)}</bdi></p>}
    {!data && failed && <p role="status">{t.failed}</p>}
    {state?.lastSuccessAt && <p className="muted">{t.lastSuccess}: <time dateTime={state.lastSuccessAt}><bdi>{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(state.lastSuccessAt))}</bdi></time></p>}</div>
    {data?.enabled && !data.configuring && online && <div className="backup-actions"><button className={canSync ? 'primary' : undefined} type="button" disabled={!canSync} onClick={() => void request()}>{state?.phase === 'error' ? t.retry : t.sync}</button>{changed && <button className="button" type="button" onClick={refresh}>{t.refresh}</button>}</div>}
  </section>;
}
