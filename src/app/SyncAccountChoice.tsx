import { messages } from '../locales';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { accountProfiles, copyProfileForAccount, readSyncAccount, switchAccountProfile } from '../data/syncAccount';
import type { SessionSummary } from '../shared/auth';
import type { Locale } from '../shared/content';
import { SettingsPicker } from './SettingsPicker';
import { duplicateLabels, profileName } from './duplicateLabels';

const labels = messages('syncAccountChoice');
type ProfileChoice = { value: string; label: string; detail?: string; createdAt?: string; profileId: string; localProfileId?: string };

export function SyncAccountChoice({ locale, localProfileId, profileId, summary, onProfileChange, children }: { locale: Locale; localProfileId: string; profileId: string; summary: SessionSummary; onProfileChange: () => Promise<void>; children: ReactNode }) {
  const t = labels[locale], account = summary.account!;
  const [matched, setMatched] = useState(false), [ready, setReady] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [choices, setChoices] = useState<ProfileChoice[]>([]), [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false), [message, setMessage] = useState<'' | 'failed' | 'kept'>(''), [reload, setReload] = useState(0);
  const operation = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    const abort = new AbortController(); operation.current = abort;
    return () => abort.abort();
  }, []);
  useEffect(() => { setMessage(''); }, [localProfileId, profileId, account.id, summary.bindings, reload]);
  useEffect(() => {
    let alive = true;
    setReady(false); setReadFailed(false);
    void Promise.all([readSyncAccount(localProfileId), accountProfiles(account.id)]).then(([association, items]) => {
      if (!alive) return;
      const local = messages('profileBackup')[locale].local;
      const options: ProfileChoice[] = items.map(item => ({
        value: `local:${item.id}`, localProfileId: item.id, profileId: item.logicalProfileId,
        label: profileName(item.name, local, item.nameIsCustom), createdAt: item.createdAt,
      }));
      for (const binding of summary.bindings ?? []) if (!options.some(option => option.profileId === binding.profileId)) options.push({ value: `remote:${binding.profileId}`, profileId: binding.profileId, label: `${binding.owner}/${binding.name}` });
      setChoices(duplicateLabels(options, locale)); setTarget(current => options.some(option => option.value === current) ? current : options[0]?.value ?? '');
      setMatched(association?.accountId === account.id && association.profileId === profileId); setReady(true);
    }).catch(() => { if (alive) { setReadFailed(true); setReady(true); } });
    return () => { alive = false; };
  }, [localProfileId, profileId, account.id, summary.bindings, reload, locale]);
  async function choose(copy: boolean) {
    const signal = operation.current?.signal;
    if (!ready || readFailed || busy || !signal || signal.aborted) return;
    setBusy(true); setMessage('');
    try {
      if (copy) await copyProfileForAccount(localProfileId, account.id, signal);
      else { const selected = choices.find(choice => choice.value === target); await switchAccountProfile(account, selected?.profileId, selected?.localProfileId, signal); }
      signal.throwIfAborted();
      await onProfileChange();
    } catch { if (!signal.aborted) setMessage('failed'); }
    finally { if (!signal.aborted) setBusy(false); }
  }
  if (readFailed) return <section className="sync-account-choice"><h3>{t.title}</h3><p role="status">{t.failed}</p><button className="button" type="button" onClick={() => setReload(value => value + 1)}>{t.retry}</button></section>;
  if (!ready && !matched) return <p role="status">{t.loading}</p>;
  const current = choices.find(choice => choice.localProfileId === localProfileId);
  if (matched) return <>{current && <p className="github-profile-row"><span>{messages('profileBackup')[locale].profile}</span><bdi>{current.label}{current.detail}</bdi></p>}{children}</>;
  return <section className="sync-account-choice"><h3>{t.title}</h3><p>{t.choose}</p>
    {choices.length > 1 && <SettingsPicker label={t.target} value={target} disabled={busy} options={choices} onChange={setTarget}/>}
    {choices.length === 1 && <p className="muted">{t.target}: {choices[0].label}</p>}
    <div className="backup-actions"><button className="primary" type="button" disabled={busy} onClick={() => void choose(true)}>{t.copy}</button><button className="button" type="button" disabled={busy} onClick={() => void choose(false)}>{t.switch}</button><button className="button" type="button" disabled={busy} onClick={() => setMessage('kept')}>{t.keep}</button></div>
    <p className="muted">{t.copyNote}</p>
    {(busy || message) && <p role="status">{busy ? t.busy : message && t[message]}</p>}
    {message === 'failed' && <button className="button" type="button" disabled={busy} onClick={() => setReload(value => value + 1)}>{t.retry}</button>}
  </section>;
}
