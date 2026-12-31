import { AnimatedDetails } from './AnimatedDetails';
import { RefreshIcon } from './RefreshIcon';
import { messages } from '../locales';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { z } from 'zod';
import type { Locale } from '../shared/content';
import { sessionSummarySchema } from '../shared/auth';
import { sharingConnectionsSchema, sharingSummariesSchema, sharingRevokedSchema } from '../shared/sharing';
import { jsonRequest } from '../data/syncClient';
import { connectionLabels, duplicateLabels } from './duplicateLabels';

const labels = messages('sharingManagement');
export function SharingManagement({ locale, accountId }: { locale: Locale; accountId: number }) {
  const t = labels[locale], id = useId();
  const [open, setOpen] = useState(false), [revokedTitle, setRevokedTitle] = useState<string>();
  const root = useRef<HTMLDetailsElement>(null), disclosure = useRef<HTMLElement>(null);
  const focusIndex = useRef<number | undefined>(undefined);
  const [data, setData] = useState<{ connections: z.infer<typeof sharingConnectionsSchema>['connections']; shares: z.infer<typeof sharingSummariesSchema>['shares'] }>();
  const clients = useMemo(() => connectionLabels(data?.connections ?? [], locale), [data, locale]);
  const shares = useMemo(() => duplicateLabels((data?.shares ?? []).map(share => ({
    value: share.id, label: share.title, createdAt: share.createdAt * 1000, share,
  })), locale), [data, locale]);
  const [operationKind, setOperationKind] = useState<'discovery' | 'manual'>();
  const busy = !!operationKind, manual = operationKind === 'manual';
  const [message, setMessage] = useState<'limited' | 'offline' | 'changed' | 'unavailable' | 'failed'>();
  const operation = useRef<AbortController | undefined>(undefined);
  const cooldown = useRef(0);
  useEffect(() => () => operation.current?.abort(), [accountId]);
  useEffect(() => {
    if (revokedTitle === undefined) return;
    const timer = setTimeout(() => setRevokedTitle(undefined), 3000);
    return () => clearTimeout(timer);
  }, [revokedTitle]);
  useEffect(() => {
    if (focusIndex.current === undefined) return;
    const buttons = root.current?.querySelectorAll<HTMLButtonElement>('[data-revoke]');
    (buttons?.[Math.min(focusIndex.current, buttons.length - 1)] ?? disclosure.current)?.focus();
    focusIndex.current = undefined;
  }, [data]);
  async function run(action: 'discover' | 'refresh' | { path: string; title: string }) {
    const { path, title } = typeof action === 'object' ? action : {};
    if (operation.current) {
      // An explicit refresh can join the initial read, never a revocation.
      if (action === 'refresh' && operationKind === 'discovery') setOperationKind('manual');
      return;
    }
    if (Date.now() < cooldown.current) { setMessage('limited'); return; }
    if (!navigator.onLine) { setMessage('offline'); return; }
    if (path && !confirm(`${title}\n\n${t.confirm}`)) return;
    const nextFocus = Array.from(root.current?.querySelectorAll('[data-revoke]') ?? []).indexOf(document.activeElement!);
    const controller = new AbortController(); operation.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    setOperationKind(action === 'discover' ? 'discovery' : 'manual'); setMessage(undefined); setRevokedTitle(undefined);
    try {
      const session = sessionSummarySchema.parse(await jsonRequest('/api/session', signal));
      if (session.account?.id !== accountId || !session.csrfToken) throw new Error('SHARING_ACCOUNT_CHANGED');
      if (path) sharingRevokedSchema.parse(await jsonRequest(path, signal, { method: 'DELETE', headers: { 'X-CSRF-Token': session.csrfToken } }));
      // Read sequentially so cancellation needs no private text.
      const connections = sharingConnectionsSchema.parse(await jsonRequest('/api/ai/connections', signal)).connections;
      const shares = sharingSummariesSchema.parse(await jsonRequest('/api/ai/shares', signal)).shares;
      if (sessionSummarySchema.parse(await jsonRequest('/api/session', signal)).account?.id !== accountId) throw new Error('SHARING_ACCOUNT_CHANGED');
      signal.throwIfAborted();
      if (path) {
        focusIndex.current = Math.max(0, nextFocus);
        setRevokedTitle(title ?? '');
      }
      setData({ connections, shares });
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = error instanceof Error ? error.message : '';
      const retryAt = error instanceof Error && error.cause && typeof error.cause === 'object' && 'retryAt' in error.cause ? Number(error.cause.retryAt) : 0;
      if (Number.isFinite(retryAt)) cooldown.current = retryAt;
      setData(undefined);
      setMessage(code === 'SHARING_ACCOUNT_CHANGED' ? 'changed' : code.endsWith('NOT_CONFIGURED') ? 'unavailable' : code.endsWith('RATE_LIMITED') ? 'limited' : 'failed');
    } finally {
      if (operation.current === controller) operation.current = undefined;
      if (!controller.signal.aborted) setOperationKind(undefined);
    }
  }
  const date = (seconds: number) => new Date(seconds * 1000).toLocaleString(locale);
  const granted = (seconds: number) => messages('sharingManagement', { date: new Date(seconds * 1000).toLocaleDateString(locale) })[locale].granted;
  return <><AnimatedDetails className="sharing-management service-disclosure" ref={root} pendingContent={busy && !data}
    onExpandedChange={expanded => { setOpen(expanded); if (expanded && !data) void run('discover'); }}><summary ref={disclosure} aria-controls={`${id}-permissions`} aria-expanded={open}>{t.title}</summary>
    {open && <button className="sharing-refresh" type="button" aria-label={t.load} aria-busy={manual} disabled={manual} onClick={() => void run('refresh')}><RefreshIcon/></button>}
    <div id={`${id}-permissions`} aria-busy={busy}>
    {(busy || message) && <p className={busy ? 'sr-only' : 'muted'} role="status">{busy ? t.loading : message && t[message]}</p>}
    {data && <><h3>{t.shares}</h3>{!shares.length && <p className="sharing-empty">{t.empty}</p>}{shares.map(({ share, label, detail }) => {
      const client = clients.find(option => option.value === share.connectionId);
      const recipient = client && client.label + (client.detail ?? '');
      const title = label + (detail ?? '');
      const target = recipient && (detail || client?.detail) ? `${title} · ${recipient}` : title;
      return <article key={share.id}><div><h4><bdi>{title}</bdi></h4>
        <p>{!detail && <>{granted(share.createdAt)}<br/></>}{recipient && <><bdi>{recipient}</bdi><br/></>}{t.profile}: {share.profileId}<br/>{t.expires}: {date(share.expiresAt)}</p></div>
        <button className="button service-danger" data-revoke type="button" disabled={busy} aria-label={`${t.revokeShare}: ${target}`} onClick={() => void run({ path: `/api/ai/shares/${share.id}`, title: target })}>{t.revoke}</button></article>;
    })}
    <h3>{t.clients}</h3>{!clients.length && <p className="sharing-empty">{t.empty}</p>}{clients.map(({ client, label, detail }) => {
      const name = label + (detail ?? '');
      return <article key={client.id}><div><h4><bdi>{name}</bdi></h4>
        <p>{!detail && <>{granted(client.createdAt)}<br/></>}{[client.contextsRead ? t.context : '', client.materialsRead ? t.material : ''].filter(Boolean).join(' · ')}<br/>{t.expires}: {date(client.expiresAt)}</p></div>
        <button className="button service-danger" data-revoke type="button" disabled={busy} aria-label={`${t.revokeClient}: ${name}`} onClick={() => void run({ path: `/api/ai/connections/${client.id}`, title: name })}>{t.revoke}</button></article>;
    })}</>}
    </div>
  </AnimatedDetails><div className="service-toast" role="status" aria-live="polite" aria-atomic="true">{revokedTitle !== undefined && messages('sharingManagement', { name: revokedTitle })[locale].done}</div></>;
}
