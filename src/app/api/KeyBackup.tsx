import { useLayoutEffect, useRef, useState } from 'react';
import { mergeAiKeys, openAiKeys, sealAiKeys } from '../../data/aiVault';
import { keyBackupTarget, uploadKeyBackup, type KeyBackupTarget } from '../../data/syncClient';
import { messages } from '../../locales';
import { keyBackupFile, vaultFileLimit, vaultKeyLimit } from '../../shared/aiVault';
import type { Locale } from '../../shared/locale';
import { AnimatedDetails } from '../AnimatedDetails';
import { downloadTextFile } from '../downloadTextFile';
import { secretFieldProps } from '../writing/secretField';
import { WritingIcon } from '../writing/WritingIcon';
import type { ApiCopy } from './copy';

type Status = 'idle' | 'busy' | 'prepared' | 'restored' | 'error' | 'setup' | 'failed' | 'limit'
  | { step: 'confirm' | 'uploading' | 'uploaded'; target: KeyBackupTarget };

export function KeyBackup({ profileId, api, locale, inSettings, visible, hasKeys }: {
  profileId: string; api: ApiCopy; locale: Locale; inSettings: boolean; visible: boolean; hasKeys: boolean;
}) {
  const t = messages('writing')[locale];
  const [passphrase, setPassphrase] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const operation = useRef<AbortController | undefined>(undefined);
  const body = useRef<HTMLDivElement>(null);
  const target = typeof status === 'object' ? status.target : undefined;
  const step = typeof status === 'object' ? status.step : status;
  const busy = step === 'busy' || step === 'uploading';
  const disabled = busy || !passphrase.trim();

  function reset() {
    operation.current?.abort();
    operation.current = undefined;
    setPassphrase('');
    setStatus('idle');
  }

  useLayoutEffect(() => {
    if (!visible) reset();
    return () => operation.current?.abort();
  }, [visible]);

  useLayoutEffect(() => {
    if (step === 'idle' || step === 'busy' || !visible) return;
    const last = body.current?.lastElementChild;
    if (step === 'confirm') last?.querySelector('button')?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => last?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [step, visible]);

  async function run(action: 'export' | 'github' | KeyBackupTarget | File) {
    if (operation.current || !passphrase.trim()) return;
    const controller = new AbortController();
    operation.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]);
    const upload = typeof action === 'object' && !(action instanceof File);
    setStatus(upload ? { step: 'uploading', target: action } : 'busy');
    try {
      let result: Status;
      if (action === 'github') {
        const destination = await keyBackupTarget(profileId, signal);
        result = destination ? { step: 'confirm', target: destination } : 'setup';
      } else if (action instanceof File) {
        if (action.size > vaultFileLimit) throw new Error('API_BACKUP_SIZE');
        const payload = await openAiKeys(passphrase, JSON.parse(await action.text()));
        signal.throwIfAborted();
        await mergeAiKeys(profileId, payload);
        result = 'restored';
      } else {
        const sealed = await sealAiKeys(profileId, passphrase);
        signal.throwIfAborted();
        if (action === 'export') {
          downloadTextFile(keyBackupFile, JSON.stringify(sealed), 'application/json');
          result = 'prepared';
        } else {
          await uploadKeyBackup(profileId, action, sealed, signal);
          result = { step: 'uploaded', target: action };
        }
      }
      if (controller.signal.aborted) return;
      if (action !== 'github') setPassphrase('');
      setStatus(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof Error && error.message === 'AI_KEY_LIMIT') setStatus('limit');
      else setStatus(upload || action === 'github' ? 'failed' : 'error');
    } finally {
      if (operation.current === controller) operation.current = undefined;
    }
  }

  return <section className={inSettings ? 'writing-model-sync settings-card api-card' : 'writing-model-sync'} aria-labelledby="writing-model-sync-heading">
    <AnimatedDetails className="api-backup api-disclosure"
      onExpandedChange={expanded => { if (!expanded) reset(); }}
      onClickCapture={event => { if (busy && (event.target as Element).closest('summary')) event.preventDefault(); }}>
      <summary aria-disabled={busy || undefined}>
        {inSettings ? <h2 id="writing-model-sync-heading">{api.vaultBackup}</h2> :
          <h3 id="writing-model-sync-heading">{api.vaultBackup}</h3>}
      </summary>
      <div ref={body} className="writing-model-sync-body" aria-busy={busy}>
        <p className="writing-model-note">{api.vaultHint}</p>
        <label>{t.passphrase}<input {...secretFieldProps()} maxLength={200} value={passphrase} aria-description={t.passphraseHint}
          disabled={busy} onChange={event => { setPassphrase(event.target.value); setStatus('idle'); }}/></label>
        {step !== 'confirm' && step !== 'uploading' && <div className="writing-actions">
          <button type="button" className="button" disabled={disabled || !hasKeys} onClick={() => void run('export')}>{inSettings && <WritingIcon name="download"/>}{api.exportKeys}</button>
          <label className="button writing-file" aria-disabled={disabled || undefined}>{inSettings && <WritingIcon name="upload"/>}{api.importKeys}<input type="file" accept=".json" disabled={disabled} onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
            if (file) void run(file);
          }}/></label>
          <button type="button" className="button" disabled={disabled || !hasKeys} onClick={() => void run('github')}>{inSettings && <WritingIcon name="cloudUpload"/>}{api.backupGithub}</button>
        </div>}
        {target && <p role="status" className="writing-model-status">
          {step === 'uploaded' ? api.githubBackedUp : step === 'uploading' ? t.saving : api.githubConfirm}
          <bdi dir="ltr" className="key-backup-path">
            {step === 'uploaded' ? <a href={`https://github.com/${target.owner}/${target.name}`} target="_blank" rel="noreferrer">{target.owner}/{target.name}</a>
              : `${target.owner}/${target.name}`}/{keyBackupFile}
          </bdi>
        </p>}
        {target && step === 'confirm' && <div className="key-backup-confirm">
          <button type="button" className="button" onClick={reset}>{t.cancel}</button>
          <button type="button" className="button" disabled={!hasKeys} onClick={() => void run(target)}>{t.confirm}</button>
        </div>}
        {step === 'setup' && <p role="status" className="writing-model-status"><a href="/settings#github-identity" target={inSettings ? undefined : '_blank'} rel="noopener">{api.githubSetup}</a></p>}
        {(step === 'prepared' || step === 'restored') && <p role="status" className="writing-model-status">{step === 'prepared' ? api.keysPrepared : t.keysRestored}</p>}
        {step === 'limit' && <p role="alert" className="error">{api.keyLimit.replace('{count}', String(vaultKeyLimit))}</p>}
        {(step === 'error' || step === 'failed') && <p role="alert" className="error">{step === 'failed' ? api.githubFailed : t.error}</p>}
      </div>
    </AnimatedDetails>
  </section>;
}
