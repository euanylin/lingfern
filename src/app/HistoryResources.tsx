import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { readWithReconnect } from './useReferenceData';
import { useMessageKey } from './useMessageKey';
import { messages } from '../locales';
import { copy } from './i18n';
import { preventRepeatedEnter } from './ime';
import { materialPackageId, type Lesson, type Locale } from '../shared/content';
import { offlineGroups } from '../data/offline';
import { sourcePacks } from '../data/sourcePacks';
import { catalogueRevision, loadRuntimeResources } from '../data/runtimeResources';
import { catalogueChanged, downloadError, resourceSize, useResourceDownload, type DownloadTarget as Resource } from './resourceDownload';

type Lookup = typeof import('../data/historySources').historySource;
type Props = { locale: Locale; profileId: string; online: boolean; installed?: Set<string>; onInstalled: () => Promise<void>; onPractice: (resolve: () => Promise<Lesson | undefined>) => Promise<void>; children: ReactNode };
type Transfer = { id: string; progress: number; error?: ReturnType<typeof downloadError> };

const Sources = createContext<Lookup>(() => undefined);
export function useHistorySource() { return useContext(Sources); }

type Inventory = Pick<Props, 'locale' | 'installed'> & { resources: Map<string, Resource> };
// Collapsed summaries need replay availability, never individual progress ticks.
const Practice = createContext<Inventory & Pick<Props, 'onPractice'> | null>(null);
const Downloads = createContext<Inventory & {
  online: boolean; preparing?: number;
  transfer?: Transfer; start: (resource: Resource) => Promise<void>; cancel: () => void;
} | null>(null);

// Keep one transfer across repeated questions and collapsed history rows.
export function HistoryResources({ locale, profileId, online, installed, onInstalled, onPractice, children }: Props) {
  const [lookup, setLookup] = useState<Lookup>(() => () => undefined);
  const [transfer, setTransfer] = useState<Transfer>();
  const { preparing, downloadResource } = useResourceDownload();
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const stop = readWithReconnect(() => import('../data/historySources'), module => setLookup(() => module.historySource));
    return () => { stop(); request.current?.abort(); };
  }, []);
  const resources = useMemo(() => {
    const result = new Map<string, Resource>();
    if (installed) {
      for (const pack of sourcePacks) result.set(pack.sha256, pack);
      for (const group of offlineGroups) result.set(group.id, group);
    }
    return result;
  }, [installed, catalogueRevision]);
  const resolveSource = useMemo<Lookup>(() => (skill, root, id, pack) => lookup(skill, root, id, pack, hash => {
    const resource = resources.get(hash);
    return !!resource && !!installed?.has(resource.id);
  }), [lookup, installed, resources]);

  async function start(resource: Resource) {
    const { id, bytes } = resource;
    if (request.current || !online || installed?.has(id)) return;
    const controller = new AbortController();
    const revision = catalogueRevision;
    request.current = controller;
    setTransfer({ id, progress: 0 });
    let last = 0;
    try {
      await downloadResource(resource, profileId, controller.signal, current => {
        if (current < bytes && performance.now() - last < 100) return;
        last = performance.now();
        setTransfer({ id, progress: Math.floor(current / bytes * 100) });
      });
      await onInstalled();
      setTransfer(undefined);
    } catch (cause) {
      // Refresh the next offer without starting a replacement download.
      if (!controller.signal.aborted && catalogueChanged(cause) && revision === catalogueRevision) {
        await loadRuntimeResources('verify', controller.signal).catch(() => {});
      }
      setTransfer(controller.signal.aborted ? undefined : { id, progress: 0, error: downloadError(cause) });
    } finally { request.current = null; }
  }
  const practice = useMemo(() => ({ locale, installed, resources, onPractice }), [locale, installed, resources, onPractice]);
  return <Sources.Provider value={resolveSource}><Practice.Provider value={practice}>
    <Downloads.Provider value={{ locale, online, installed, resources, transfer, preparing, start, cancel: () => request.current?.abort() }}>
      {children}
    </Downloads.Provider>
  </Practice.Provider></Sources.Provider>;
}

export function useHistoryPractice(resolve: () => Promise<Lesson | undefined>, pack?: string) {
  const context = useContext(Practice);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useMessageKey({
    unavailable: context ? messages('practiceOptions')[context.locale].unavailable : '',
    saveError: context ? copy[context.locale].saveError : '',
  });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function practice() {
    if (!context || busy) return;
    setBusy(true); setError('');
    let lesson: Lesson | undefined;
    try {
      await context.onPractice(async () => {
        lesson = await resolve();
        if (!lesson) throw new Error('MISSING_LESSON');
        return mounted.current ? lesson : undefined;
      });
    } catch (cause) {
      const unavailable = !lesson || cause instanceof Error && (cause.message === 'MISSING_LESSON' || cause.message === 'MISSING_MEDIA');
      setError(unavailable ? 'unavailable' : 'saveError');
    } finally { setBusy(false); }
  }
  const resource = pack && context?.resources.get(pack);
  const available = !!context && (!pack || !!resource && !!context.installed?.has(resource.id));
  const action = () => available && <div className="history-download">
    <button className="button history-practice" type="button" disabled={busy} onClick={practice}>
      {busy ? messages('practiceOptions')[context.locale].loading : messages('app_practice')[context.locale]}
    </button>
    {pack && <span className="muted history-installed" role="status">{messages('offlineInstall')[context.locale].ready}</span>}
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
  return { available, busy, error, practice, action };
}

export function HistoryDownload({ pack, title, showTitle = false }: { pack: string; title: string; showTitle?: boolean }) {
  const context = useContext(Downloads);
  const resource = context?.resources.get(pack);
  if (!context || !resource) return null;
  const { locale, installed, transfer, preparing, online, start, cancel } = context;
  const t = messages('offlineInstall')[locale], download = messages('offlineInstall_libraryLabels')[locale].downloadAction;
  const current = transfer?.id === resource.id ? transfer : undefined;
  const active = current && !current.error;
  if (installed?.has(resource.id)) return <p className="muted history-installed" role="status">{t.ready}{showTitle && <> · <bdi>{title}</bdi></>}</p>;
  return <div className="history-download">
    <button className="button" type="button" disabled={!active && (!online || !!transfer && !transfer.error)}
      onKeyDown={preventRepeatedEnter}
      aria-label={`${active ? t.cancel : download}: ${title}`} onClick={() => active ? cancel() : void start(resource)}>
      {active ? t.cancel : <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>{download} <bdi dir="ltr">{resourceSize(resource.bytes)}</bdi></>}
    </button>
    {(active || !online || showTitle) && <span className="muted" role="status">{active
      ? preparing === undefined ? `${t.installing} ${current.progress}%` : `${t.preparing} ${Math.floor(preparing * 100)}%`
      : !online ? t.online : <bdi>{title}</bdi>}</span>}
    {current?.error && <p role="alert" className="error">{t[current.error]}</p>}
  </div>;
}

export function SessionDownloads({ lesson }: { lesson: Lesson }) {
  const lookup = useHistorySource();
  const context = useContext(Downloads);
  const packs = new Map<string, string>();
  for (const material of lesson.materials) {
    const source = lookup(lesson.skill, material.rootId, material.id, materialPackageId(lesson, material));
    if (!source?.pack || packs.has(source.pack)) continue;
    const resource = context?.resources.get(source.pack);
    if (resource && !context?.installed?.has(resource.id)) packs.set(source.pack, material.title);
  }
  return [...packs].map(([pack, title]) => <HistoryDownload key={pack} pack={pack} title={title} showTitle={packs.size > 1 || lesson.materials.length > 1}/>);
}
