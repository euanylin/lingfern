import { AnimatedDetails } from './AnimatedDetails';
import { messages } from '../locales';
import { useId, useState } from 'react';
import { bindingIntentSchema, repositoryBindingSchema, repositoryChoicesSchema, type BindingIntent, type RepositoryChoice } from '../shared/repository';
import type { Locale } from '../shared/content';
import type { SessionSummary } from '../shared/auth';
import { SettingsPicker } from './SettingsPicker';
import { jsonRequest, pauseSyncConfiguration } from '../data/syncClient';

const labels = messages('repositoryBinding');
const syncLabels = messages('syncControls');
function RepositorySetup({ locale, installationUrl = 'https://github.com/settings/installations', busy = false, onFind }: { locale: Locale; installationUrl?: string; busy?: boolean; onFind?: () => void }) {
  const t = labels[locale];
  return <ol className="repository-steps"><li><a href="https://github.com/new?name=lingfern-data" target="_blank" rel="noopener noreferrer" aria-label={`${t.create} (${t.newWindow})`}>{t.create} <span aria-hidden="true">↗</span></a><p className="muted">{t.setup}</p></li><li><a href={installationUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t.install} (${t.newWindow})`}>{t.install} <span aria-hidden="true">↗</span></a></li><li><button className="button" type="button" disabled={busy || !onFind} onClick={onFind}>{t.find}</button></li></ol>;
}
export function RepositoryBinding({ locale, profileId, localProfileId, summary, reload }: { locale: Locale; profileId: string; localProfileId: string; summary: SessionSummary; reload: () => Promise<void> }) {
  const id = useId();
  const t = labels[locale], binding = summary.bindings?.find(value => value.profileId === profileId);
  const [choices, setChoices] = useState<RepositoryChoice[]>();
  const [selected, setSelected] = useState('');
  const [installationUrl, setInstallationUrl] = useState('https://github.com/settings/installations');
  const [intent, setIntent] = useState<BindingIntent>();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState<keyof typeof t>();
  async function call(path: string, body?: unknown) {
    return jsonRequest(path, AbortSignal.timeout(30000), body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': summary.csrfToken! }, body: JSON.stringify(body) } : {});
  }
  function fail(error: unknown) {
    const code = error instanceof Error ? error.message : '';
    const key = ['REPOSITORY_UNSAFE', 'REPOSITORY_NOT_DEDICATED', 'REPOSITORY_MARKER'].includes(code) ? 'unsafe' : code === 'REPOSITORY_UNINITIALISED' ? 'uninitialised' : code === 'REPOSITORY_UNAVAILABLE' ? 'unavailable' : code === 'PROFILE_MISMATCH' ? 'mismatch' : ['BINDING_EXPIRED', 'AUTHORISATION_CHANGED'].includes(code) ? 'expired' : code === 'REPOSITORY_CAPACITY' ? 'capacity' : ['GITHUB_PERMISSION', 'INSTALLATION_SCOPE', 'REPOSITORY_ACCESS', 'UNAUTHENTICATED'].includes(code) ? 'permission' : ['RATE_LIMITED', 'SYNC_RATE_LIMITED', 'SYNC_HTTP_429'].includes(code) ? 'limited' : 'failed';
    setMessage(key);
  }
  async function repositories() {
    const result = repositoryChoicesSchema.parse(await call('/api/sync/repositories'));
    setChoices(result.repositories);
    const choice = binding ? result.repositories.find(value => value.name === binding.name) : result.repositories.find(value => value.name === 'lingfern-data') ?? result.repositories[0];
    setSelected(String(choice?.repositoryId ?? ''));
    if (binding && !choice) setMessage('unavailable');
    if (result.installationUrl) setInstallationUrl(result.installationUrl);
  }
  async function find() {
    setBusy(true); setMessage(undefined); setIntent(undefined);
    try { await repositories(); } catch (error) { fail(error); } finally { setBusy(false); }
  }
  async function verify() {
    setBusy(true); setMessage(undefined); setIntent(undefined);
    try {
      const choice = choices?.find(value => String(value.repositoryId) === selected);
      if (!choice) throw new Error('REPOSITORY_UNAVAILABLE');
      const result = bindingIntentSchema.parse(await call('/api/sync/inspect', { ...choice, profileId }));
      if (result.profileId !== profileId || result.name !== choice.name) throw new Error('AUTHORISATION_CHANGED');
      setIntent(result);
    } catch (error) { fail(error); } finally { setBusy(false); }
  }
  async function configure(change: () => Promise<void>) {
    let resume: Awaited<ReturnType<typeof pauseSyncConfiguration>> | undefined;
    let changed = false;
    setBusy(true); setMessage(undefined);
    try {
      resume = await pauseSyncConfiguration(localProfileId);
      await change();
      changed = true;
      await reload();
    } catch (error) {
      fail(error);
      if (error instanceof Error && error.message === 'AUTHORISATION_CHANGED') await reload();
    } finally {
      const retired = changed && binding?.bindingVersion && summary.account
        ? { accountId: summary.account.id, profileId, bindingVersion: binding.bindingVersion } : undefined;
      await resume?.(retired).catch(() => setMessage('failed'));
      setIntent(undefined); setBusy(false);
    }
  }
  async function bind() {
    if (!intent) return;
    await configure(async () => {
      const result = await call('/api/sync/bind', { intent: intent.intent, confirm: true }) as { binding: unknown };
      const saved = repositoryBindingSchema.parse(result.binding);
      if (!saved.bindingVersion || saved.disabled || saved.profileId !== profileId || saved.name !== intent.name || saved.owner !== intent.owner) throw new Error('AUTHORISATION_CHANGED');
    });
  }
  async function disconnect() {
    if (!binding || !confirm(`${binding.owner}/${binding.name}\n\n${t.disconnectConfirm}`)) return;
    await configure(async () => {
      const { name, owner, bindingVersion } = binding;
      const result = await call('/api/sync/disconnect', { profileId, confirm: true, binding: { name, owner, bindingVersion } });
      if (!result || typeof result !== 'object' || !('disconnected' in result) || result.disconnected !== true) throw new Error('SYNC_RESPONSE_INVALID');
      setMessage('disconnected');
    });
  }
  const connected = binding && !binding.disabled;
  const canInspect = choices?.some(choice => String(choice.repositoryId) === selected);
  const disconnectButton = <button className="button service-danger" type="button" disabled={busy} onClick={() => void disconnect()}>{t.disconnect}</button>;
  const setup = <RepositorySetup locale={locale} installationUrl={installationUrl} busy={busy} onFind={() => void find()}/>;
  const configuration = <>{Boolean(choices?.length) && <SettingsPicker label={t.select} value={selected} disabled={busy} options={[...(!selected ? [{ value: '', label: t.select }] : []), ...choices!.map(value => ({ value: String(value.repositoryId), label: value.name }))]} onChange={value => { setSelected(value); setIntent(undefined); }}/>}{(canInspect || binding) && <div className="repository-actions">{canInspect && <button className="button" type="button" disabled={busy} onClick={() => void verify()}>{t.inspect}</button>}{binding && disconnectButton}</div>}
    {intent && <div className="backup-preview"><strong><bdi>{intent.owner}/{intent.name}</bdi></strong><p>{t.verified}</p><p>{intent.existing ? t.existing : t.marker}</p><p className="muted">{t.boundary}</p><div className="backup-actions"><button className="button" type="button" disabled={busy} onClick={() => setIntent(undefined)}>{t.cancel}</button><button className="button" type="button" disabled={busy} onClick={() => void bind()}>{t.confirm}</button></div></div>}</>;
  const setupPanel = <>{binding && <h4>{t.reset}</h4>}<p className="muted">{syncLabels[locale].detail}</p>{setup}{configuration}{choices?.length === 0 && <p role="status">{t.empty}</p>}</>;
  return <section className="repository-binding"><h3 className="sr-only">{t.title}</h3>
    {connected ? <>
      <AnimatedDetails className="repository-reset service-disclosure" onExpandedChange={() => setIntent(undefined)}>
        <summary aria-controls={`${id}-setup`}><span>{t.title}</span><bdi>{binding.owner}/{binding.name}</bdi></summary>
        <div id={`${id}-setup`}>{setupPanel}</div>
      </AnimatedDetails>
      {!summary.syncAvailable && <p className="muted" role="status">{t.pending}</p>}
    </> : <>
      {binding && <p className="muted" role="status"><bdi>{binding.owner}/{binding.name}</bdi> · {t.disabled}</p>}
      <div className="repository-configuration">{setupPanel}</div>
    </>}
    {(busy || message) && <p role="status">{busy ? t.busy : message && t[message]}</p>}
  </section>;
}
