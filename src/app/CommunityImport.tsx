import { AnimatedDetails } from './AnimatedDetails';
import { ResourceRemovalDialog } from './ResourceRemovalDialog';
import { messages } from '../locales';
import { liveQuery } from 'dexie';
import type { InspectedPack } from '../data/installImportedPack';
import { isSourcePack, removeImportedCorpus } from '../data/sourcePacks';
import { communityPackKeys, customCorpusLimit, customCorpusLimitError, isCustomCorpus } from '../data/communityInventory';
import { catalogueRevision } from '../data/runtimeResources';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../shared/content';
import { communityPacks, type CommunityPackageRecord } from '../data/db';
import { communityPackageReady } from '../data/communityInstall';

const labels = messages('communityImport', { count: customCorpusLimit });
type ImportResult = { status: 'done' | 'failed' | 'limit' | 'unsupported' | 'cancelled'; installed: number; total: number; filename?: string };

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
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      status = request.signal.aborted ? 'cancelled' : code === customCorpusLimitError ? 'limit' : code === 'UNSUPPORTED' ? 'unsupported' : 'failed';
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setResult({ status, installed, total, filename: status === 'failed' || status === 'limit' ? files[installed]?.name : undefined });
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

async function describePack(pack: CommunityPackageRecord) {
  const { profileId, hash, id, installedAt, sources } = pack;
  return {
    profileId, hash, id, installedAt, sources,
    reading: isCustomCorpus(pack, 'reading'), listening: isCustomCorpus(pack, 'listening'),
    articles: pack.corpus?.records.length, recordings: pack.spoken?.records.length,
    lessons: pack.lessons.length, meanings: pack.dictionary?.length,
    audio: !!pack.spoken || pack.lessons.some(lesson => lesson.skill === 'listening'),
    ready: await communityPackageReady(pack),
  };
}
type InstalledPack = Awaited<ReturnType<typeof describePack>>;

async function installedPackages(profileId: string) {
  const keys = (await communityPackKeys(profileId)).filter(([, hash]) => !isSourcePack(hash));
  const result: InstalledPack[] = [];
  // Release full banks after each page of media checks.
  for (let start = 0; start < keys.length; start += 24) {
    const rows = await communityPacks.bulkGet(keys.slice(start, start + 24));
    result.push(...await Promise.all(rows.flatMap(row => row?.state === 'ready' ? [describePack(row)] : [])));
  }
  return result;
}

function packName(pack: InstalledPack) {
  return `${pack.id} · ${pack.hash.slice(0, 8)}`;
}

export function InstalledResources({ locale, profileId }: { locale: Locale; profileId: string }) {
  const t = labels[locale], ui = messages('offlineInstall_libraryLabels')[locale], additional = messages('additional')[locale];
  const [packages, setPackages] = useState<InstalledPack[]>([]);
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null), summary = useRef<HTMLElement>(null);
  const [removal, setRemoval] = useState<{ pack: InstalledPack; trigger: HTMLButtonElement }>();
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  useEffect(() => {
    const subscription = liveQuery(() => installedPackages(profileId))
      .subscribe({ next: value => { setPackages(value); setError(false); }, error: () => setError(true) });
    return () => subscription.unsubscribe();
  }, [profileId, catalogueRevision]);

  async function remove(pack: InstalledPack) {
    setRemoving(true);
    try { await removeImportedCorpus(pack); }
    catch { setRemoveFailed(true); }
    finally { setRemoving(false); }
  }

  if (error) return <p className="error" role="alert">{t.failed}</p>;
  if (packages[0]?.profileId !== profileId) return null;
  const full = (['reading', 'listening'] as const).filter(skill => packages.filter(pack => pack[skill]).length >= customCorpusLimit);
  return <AnimatedDetails className="installed-resources">
    <summary ref={summary}>{t.installed} <span className="muted" data-nosnippet="">{packages.length}</span><span className="installed-resources-chevron" aria-hidden="true">⌄</span></summary>
    {full.length > 0 && <p className="muted" role="status">{t.limit}</p>}
    {removeFailed && <p className="error" role="alert">{messages('offlineInstall')[locale].removeFailed}</p>}
    <ul className="installed-resource-list">{packages.map(pack => {
      const removable = full.some(skill => pack[skill]);
      const meta = [
        pack.recordings != null && `${pack.recordings} ${additional.recordingSources}`,
        pack.articles != null && `${pack.articles} ${additional.articles}`,
        (pack.lessons > 0 || !pack.recordings && !pack.articles) && `${pack.lessons} ${t.lessons}`,
        pack.meanings && `${pack.meanings} ${t.meanings}`,
      ].filter(Boolean);
      return <li className="installed-resource-row" key={pack.hash}><div data-nosnippet="">
        <div className="installed-resource-heading">
          <span className="installed-resource-title">{removable ? <bdi>{packName(pack)}</bdi> : pack.id}</span>
          <span className="installed-resource-status">{pack.ready ? pack.audio ? t.offline : t.installed : t.repair}</span>
        </div>
        <p className="installed-resource-meta">{meta.join(' · ')}</p>
        <AnimatedDetails className="installed-resource-sources"><summary>{t.sources}</summary><ul>{pack.sources.map(source => <li key={source.id}>{source.title} · {source.attribution} · {source.license}</li>)}</ul></AnimatedDetails>
        {removable && <div className="offline-actions">
          <button className="button offline-remove" type="button" disabled={removing} aria-label={`${ui.removeAction} ${packName(pack)}`}
            onClick={event => { setRemoveFailed(false); setRemoval({ pack, trigger: event.currentTarget }); }}>{ui.removeAction}</button>
        </div>}
      </div></li>;
    })}</ul>
    {removal && <ResourceRemovalDialog locale={locale} dialog={dialog} title={t.removeTitle} busy={removing}
      detail={<><bdi className="backup-file-name">{packName(removal.pack)}</bdi><br/>{t.removeDetail}</>}
      onConfirm={() => void remove(removal.pack)}
      onClose={confirmed => {
        setRemoval(undefined);
        if (!confirmed && removal.trigger.isConnected) removal.trigger.focus();
        else summary.current?.focus();
      }}/>}
  </AnimatedDetails>;
}
