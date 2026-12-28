import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { messages } from '../locales';
import { copy } from './i18n';
import { materialPackageId, type Lesson, type Locale } from '../shared/content';
import { offlineGroups } from '../data/offline';
import { sourcePacks } from '../data/sourcePacks';
import { notifyResourceChange } from '../data/resourceChanges';
import { downloadError, downloadResource, resourceSize } from './resourceDownload';

type Lookup = typeof import('../data/historySources').historySource;
type Resource = { id: string; bytes: number };
type Props = { locale: Locale; profileId: string; online: boolean; installed?: Set<string>; onInstalled: () => Promise<void>; onPractice: (lesson: Lesson) => Promise<void>; children: ReactNode };
type Transfer = { id: string; progress: number; error?: ReturnType<typeof downloadError> };

const Sources = createContext<Lookup>(() => undefined);
export function useHistorySource() { return useContext(Sources); }

type Inventory = Pick<Props, 'locale' | 'installed'> & { resources: Map<string, Resource> };
// Collapsed summaries need replay availability, never individual progress ticks.
const Practice = createContext<Inventory & Pick<Props, 'onPractice'> | null>(null);
const Downloads = createContext<Inventory & {
  online: boolean;
  transfer?: Transfer; start: (resource: Resource) => Promise<void>; cancel: () => void;
} | null>(null);

// Keep one transfer across repeated questions and collapsed history rows.
export function HistoryResources({ locale, profileId, online, installed, onInstalled, onPractice, children }: Props) {
  const [lookup, setLookup] = useState<Lookup>(() => () => undefined);
  const [transfer, setTransfer] = useState<Transfer>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    void import('../data/historySources').then(module => {
      if (live) setLookup(() => module.historySource);
    }).catch(() => { /* Keep the original records usable if an offline chunk is missing. */ });
    return () => { live = false; request.current?.abort(); };
  }, []);
  const resources = useMemo(() => {
    const result = new Map<string, Resource>();
    if (installed) {
      for (const pack of sourcePacks) result.set(pack.sha256, pack);
      for (const group of offlineGroups) result.set(group.id, group);
    }
    return result;
  }, [installed]);

  async function start({ id, bytes }: Resource) {
    if (request.current || !online || installed?.has(id)) return;
    const controller = new AbortController();
    request.current = controller;
    setTransfer({ id, progress: 0 });
    let last = 0;
    try {
      await downloadResource(id, profileId, controller.signal, current => {
        if (current < bytes && performance.now() - last < 100) return;
        last = performance.now();
        setTransfer({ id, progress: Math.floor(current / bytes * 100) });
      });
      notifyResourceChange();
      await onInstalled();
      setTransfer(undefined);
    } catch (cause) {
      setTransfer(controller.signal.aborted ? undefined : { id, progress: 0, error: downloadError(cause) });
    } finally { request.current = null; }
  }
  const practice = useMemo(() => ({ locale, installed, resources, onPractice }), [locale, installed, resources, onPractice]);
  return <Sources.Provider value={lookup}><Practice.Provider value={practice}>
    <Downloads.Provider value={{ locale, online, installed, resources, transfer, start, cancel: () => request.current?.abort() }}>
      {children}
    </Downloads.Provider>
  </Practice.Provider></Sources.Provider>;
}

export function useHistoryPractice(resolve: () => Promise<Lesson | undefined>, pack?: string) {
  const context = useContext(Practice);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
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
      lesson = await resolve();
      if (!lesson) throw new Error('MISSING_LESSON');
      if (mounted.current) await context.onPractice(lesson);
    } catch {
      setError(lesson ? copy[context.locale].saveError : messages('practiceOptions')[context.locale].unavailable);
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
  const { locale, installed, transfer, online, start, cancel } = context;
  const t = messages('offlineInstall')[locale], download = messages('offlineInstall_libraryLabels')[locale].downloadAction;
  const current = transfer?.id === resource.id ? transfer : undefined;
  const active = current && !current.error;
  if (installed?.has(resource.id)) return <p className="muted history-installed" role="status">{t.ready}{showTitle && <> · <bdi>{title}</bdi></>}</p>;
  return <div className="history-download">
    <button className="button" type="button" disabled={!active && (!online || !!transfer && !transfer.error)}
      aria-label={`${active ? t.cancel : download}: ${title}`} onClick={() => active ? cancel() : void start(resource)}>
      {active ? t.cancel : <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>{download} <bdi dir="ltr">{resourceSize(resource.bytes)}</bdi></>}
    </button>
    {(active || !online || showTitle) && <span className="muted" role="status">{active ? `${t.installing} ${current.progress}%` : !online ? t.online : <bdi>{title}</bdi>}</span>}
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
