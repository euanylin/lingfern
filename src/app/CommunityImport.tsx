import { AnimatedDetails } from './AnimatedDetails';
import { messages } from '../locales';
import { notifyResourceChange } from '../data/resourceChanges';
import { liveQuery } from 'dexie';
import type { InspectedPack } from '../data/installImportedPack';
import { isSourcePack } from '../data/sourcePacks';
import { catalogueRevision } from '../data/runtimeResources';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../shared/content';
import { communityPacks, type CommunityPackageRecord } from '../data/db';
import { communityPackageReady } from '../data/communityInstall';

const labels = messages('communityImport');
type ImportResult = { status: 'done' | 'failed' | 'unsupported' | 'cancelled'; installed: number; total: number; filename?: string };

async function inspectFile(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  const worker = new Worker(new URL('../data/importPack.worker.ts', import.meta.url), { type: 'module' });
  let abort!: () => void;
  try {
    return await new Promise<InspectedPack>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      worker.onmessage = (event: MessageEvent<InspectedPack | { error: string }>) => {
        if ('pack' in event.data) resolve(event.data);
        else reject(new Error(event.data.error ?? 'COMMUNITY_INVALID'));
      };
      const fail = () => reject(new Error('COMMUNITY_INVALID'));
      worker.addEventListener('error', fail);
      worker.addEventListener('messageerror', fail);
      worker.postMessage(file);
    });
  } finally {
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
}

export function CommunityImport({ locale, profileId, onInstalled }: { locale: Locale; profileId: string; onInstalled: () => void }) {
  const t = labels[locale];
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult>();
  const [progress, setProgress] = useState('');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    setBusy(false); setProgress(''); setResult(undefined);
    return () => {
      controller.current?.abort(); controller.current = null;
    };
  }, [profileId]);
  async function importFiles(selected?: FileList) {
    const files = Array.from(selected ?? []);
    if (!files.length || controller.current) return;
    const total = files.length;
    const oversized = files.find(file => file.size > 100 * 1024 * 1024);
    if (total > 100 || oversized) { setResult({ status: 'failed', installed: 0, total, filename: oversized?.name }); return; }
    const request = new AbortController(); controller.current = request;
    let installed = 0;
    let status: ImportResult['status'] = 'done';
    setBusy(true); setResult(undefined);
    try {
      for (const file of files) {
        setProgress(`${installed + 1}/${total}`);
        const pack = await inspectFile(file, request.signal);
        const { installImportedPack } = await import('../data/installImportedPack');
        await installImportedPack(pack, profileId, request.signal);
        installed++;
        notifyResourceChange();
      }
    } catch (error) {
      status = request.signal.aborted ? 'cancelled' : error instanceof Error && error.message === 'UNSUPPORTED' ? 'unsupported' : 'failed';
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setResult({ status, installed, total, filename: status === 'failed' ? files[installed]?.name : undefined });
        setProgress(''); setBusy(false);
        if (installed) onInstalled();
      }
    }
  }
  const feedback = result?.status === 'cancelled' ? messages('offlineInstall')[locale].cancelled : result && t[result.status];
  const batchCount = result && result.total > 1
    ? messages('offlineInstall_libraryLabels', { count: `${result.installed}/${result.total}` })[locale].installed : '';
  return <section className="community-import" data-nosnippet=""><header className="community-import-header"><h2>{t.title}</h2>
    <label className="backup-file-label"><input className="sr-only" type="file" multiple accept=".zip,application/zip" aria-label={t.choose} disabled={busy} onChange={event => { void importFiles(event.target.files ?? undefined); event.target.value = ''; }}/><span className="button backup-file-button">{busy ? t.busy : t.choose}</span></label></header>
    {busy && <><span role="status">{t.busy} {progress}</span><button className="button" type="button" onClick={() => controller.current?.abort()}>{t.cancel}</button></>}
    {result && <p role="status">{result.status === 'done' && batchCount ? batchCount : <>{feedback}{result.filename && <> <bdi className="backup-file-name">{result.filename}</bdi></>}{batchCount && <> · {batchCount}</>}</>}</p>}

  </section>;
}

export function InstalledResources({ locale, profileId }: { locale: Locale; profileId: string }) {
  const t = labels[locale];
  const [packages, setPackages] = useState<{ pack: CommunityPackageRecord; ready: boolean }[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const subscription = liveQuery(async () => {
      const found = await communityPacks.where('profileId').equals(profileId).filter(pack => pack.state === 'ready' && !isSourcePack(pack.hash)).toArray();
      return Promise.all(found.map(async pack => ({ pack, ready: await communityPackageReady(pack) })));
    }).subscribe({ next: value => { setPackages(value); setError(false); }, error: () => setError(true) });
    return () => subscription.unsubscribe();
  }, [profileId, catalogueRevision]);
  if (error) return <p className="error" role="alert">{t.failed}</p>;
  if (!packages.length) return null;
  return <AnimatedDetails className="installed-resources"><summary>{t.installed} <span className="muted" data-nosnippet="">{packages.length}</span><span className="installed-resources-chevron" aria-hidden="true">⌄</span></summary>
    <ul className="installed-resource-list">{packages.map(({ pack, ready }) => <li className="installed-resource-row" key={pack.hash}><div data-nosnippet="">
      <div className="installed-resource-heading"><span className="installed-resource-title">{pack.id}</span><span className="installed-resource-status">{ready ? pack.spoken || pack.lessons.some(lesson => lesson.skill === 'listening') ? t.offline : t.installed : t.repair}</span></div>
      <p className="installed-resource-meta">{pack.spoken ? `${pack.spoken.records.length} ${messages('additional')[locale].recordingSources}` : pack.corpus ? `${pack.corpus.records.length} ${messages('additional')[locale].articles}` : `${pack.lessons.length} ${t.lessons}`}{pack.dictionary?.length ? ` · ${pack.dictionary.length} ${t.meanings}` : ''}</p>
      <AnimatedDetails className="installed-resource-sources"><summary>{t.sources}</summary><ul>{pack.sources.map(source => <li key={source.id}>{source.title} · {source.attribution} · {source.license}</li>)}</ul></AnimatedDetails>
    </div></li>)}</ul>
  </AnimatedDetails>;
}
