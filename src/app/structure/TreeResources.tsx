import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { offlineGroupReady, offlineGroups } from '../../data/offline';
import { loadCachedRuntimeResources, loadRuntimeResources, runtimeResources } from '../../data/runtimeResources';
import { ajPack, preferredEngine, readyEngine, treeModelPacks, treeResourcesFor, type TreeEngineIssue, type TreeEngineResult } from '../../data/treeEngines';
import { parserName, TreeEngineChoice, useTreeEngineMode } from './TreeEngineChoice';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import type { TreeForm } from '../../shared/tree-diagram';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { downloadError, downloadResource, resourceSize } from '../resourceDownload';

type Props = {
  locale: Locale; profileId: string; form: TreeForm; hidden: boolean; disabled: boolean;
  online: boolean; installedGroups: Set<string>; issue?: TreeEngineIssue; onRetry: () => void;
  english: boolean; result?: TreeEngineResult; onReparse?: () => void;
};
type Transfer = { id: string; progress: number; total: number };

export const TreeResources = memo(function TreeResources({ locale, profileId, form, hidden, disabled, online, installedGroups, issue, onRetry,
  english, result, onReparse }: Props) {
  const ui = messages('structure')[locale], t = messages('offlineInstall')[locale];
  const name = (id: string) => t.names[id as keyof typeof t.names];
  const trigger = useRef<HTMLButtonElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [installed, setInstalled] = useState(installedGroups);
  const [selection, setSelection] = useState<Set<string>>();
  const [transfer, setTransfer] = useState<Transfer>();
  const [notice, setNotice] = useState<'ready' | 'cancelled' | ReturnType<typeof downloadError>>();

  useLayoutEffect(() => { if (open) showModal(dialog.current); }, [open]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { setInstalled(installedGroups); }, [installedGroups]);
  useEffect(() => {
    if (!open || request.current) return;
    let live = true;
    const loading = online ? loadRuntimeResources('verify') : loadCachedRuntimeResources().then(() => runtimeResources);
    void loading.then(async catalogue => {
      const packs = treeModelPacks(form);
      const { resources } = treeResourcesFor(form, catalogue.offline.groups.filter(group => packs.has(group.id) || group.id === 'dictionary'));
      if (!resources.some(item => item.id !== 'dictionary')) throw new Error('NO_TREE_RESOURCES');
      const found = await Promise.all(resources.map(async ({id}) => await offlineGroupReady(id) ? id : undefined));
      if (!live) return;
      setInstalled(previous => {
        const next = new Set(previous);
        resources.forEach(({ id }, i) => { if (found[i]) next.add(id); else next.delete(id); });
        return next;
      });
      setState('ready');
    }).catch(() => { if (live) setState('failed'); });
    return () => { live = false; };
  }, [open, attempt, online, form]);

  function show() {
    if (!request.current) setState('loading');
    setOpen(true);
  }
  function close() {
    closeModal(dialog.current, () => {
      setOpen(false);
      if (!request.current) {
        setSelection(undefined);
        setNotice(undefined);
      }
      trigger.current?.focus({ preventScroll: true });
    });
  }

  const { mode, automatic, desktop } = useTreeEngineMode(profileId, form, installed);
  const packs = treeModelPacks(form);
  const primary = preferredEngine(form, mode);
  const available = readyEngine(form, mode, installed, desktop);
  const missingModel = primary !== available;
  // A missing file can be installed from another tab. Only a confirmed
  // runtime error outlives a successful resource check.
  const alert = mode === 'aj' && issue !== 'missing' ? issue : undefined;
  const reason = mode === 'aj' && !desktop ? t.engine.unsupported : alert ? t.engine[alert] :
    missingModel ? t.engine.missing.replace('{parser}', parserName(locale, available)) : ui.resources;
  const { resources, preferred, plan } = treeResourcesFor(form,
    offlineGroups.filter(({id}) => id === 'dictionary' || packs.has(id) && (id !== ajPack || desktop)),
    automatic ? 'standard' : mode === 'aj' && !desktop ? 'light' : mode);
  // Automatic selection follows installed packs. It never queues a download.
  const selected = selection ?? new Set(!automatic && preferred ? [preferred] : []);
  const { downloads, bytes, required } = plan(installed, selected);
  const missing = resources.filter(item => !installed.has(item.id));
  const all = downloads.length === missing.length;
  function select(next: Set<string>) {
    setNotice(undefined);
    setSelection(next);
  }

  async function install(repair?: string) {
    const targets = repair ? resources.filter(item => item.id === repair) : downloads;
    const total = repair ? targets[0]?.bytes : bytes;
    if (request.current || !online || !targets.length) return;
    const controller = new AbortController();
    request.current = controller;
    select(selected);
    let completed = 0, last = 0;
    try {
      for (const { id, bytes: size } of targets) {
        controller.signal.throwIfAborted();
        setTransfer({ id, progress: completed, total });
        await downloadResource(id, profileId, controller.signal, current => {
          if (performance.now() - last < 100) return;
          last = performance.now();
          setTransfer({ id, progress: completed + current, total });
        }, !!repair);
        completed += size;
        setInstalled(previous => new Set(previous).add(id));
      }
      if (!repair) setSelection(new Set());
      if (targets.some(item => item.id.startsWith('tree-'))) onRetry();
      setNotice('ready');
    } catch (cause) {
      setNotice(controller.signal.aborted ? 'cancelled' : downloadError(cause));
    } finally {
      request.current = null;
      setTransfer(undefined);
    }
  }

  if (hidden && !transfer && !open) return null;
  return <>
    <button type="button" className="button tree-resources-trigger" ref={trigger} disabled={disabled}
      aria-haspopup="dialog" onClick={show} title={english ? reason : ui.resources}>
      {english ? <><span>{t.engine.algorithm}</span><bdi>{parserName(locale, primary)}</bdi></> : ui.resources}
      {english && missingModel && !transfer && !alert && !(mode === 'aj' && !desktop) &&
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
        </svg>}
      {transfer && <bdi dir="ltr">{Math.floor(100 * transfer.progress / transfer.total)}%</bdi>}
      {english && alert && !transfer && <span className="tree-engine-alert" role="status">!<span className="sr-only">{t.engine[alert]}</span></span>}
    </button>
    {open && createPortal(<dialog ref={dialog} className="offline-remove-dialog tree-resources-dialog" aria-labelledby="tree-resources-title"
      aria-describedby="tree-resources-hint" onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (isBackdropClick(event)) close(); }}>
      <div className="tree-shortcuts-heading">
        <h2 id="tree-resources-title">{ui.resources}</h2>
        <button type="button" className="button" onClick={close}>{messages('writing')[locale].close}</button>
      </div>
      <div className="tree-resources-list" role="group" aria-label={t.select} tabIndex={transfer || !missing.length ? 0 : undefined}>
        <p className="muted" id="tree-resources-hint">{ui.resourceHint}</p>
        {state === 'loading' && <p role="status">{t.checking}</p>}
        {state === 'failed' && <p className="error" role="alert">{online ? t.catalogueFailed : t.online}{' '}
          <button type="button" className="button" onClick={() => { setState('loading'); setAttempt(value => value + 1); }}>{messages('app')[locale].retry}</button>
        </p>}
        <TreeEngineChoice locale={locale} profileId={profileId} form={form} online={online && state === 'ready'} disabled={!!transfer || disabled}
          installed={installed} downloads={state === 'ready' ? downloads : []} issue={alert} onRetry={onRetry} onRepair={id => void install(id)}
          result={result} onReparse={onReparse && (() => {
            close();
            if (alert && alert !== 'rejected') onRetry();
            onReparse();
          })}
          onSelect={state === 'ready' ? id => select(new Set(selection).add(id)) : undefined}/>
        {state === 'ready' && resources.map(({ id, bytes }) => {
          const ready = installed.has(id);
          return <label className="package-row" key={id} data-installed={ready || undefined}>
            <input type="checkbox" checked={ready || required.has(id) || selected.has(id)} disabled={ready || required.has(id) || !!transfer}
              aria-label={name(id)} aria-describedby={'tree-resource-' + id} onChange={event => {
                const next = new Set(selected);
                // Checking a different parser replaces only the untouched suggestion.
                if (!selection && preferred && id !== 'dictionary' && event.target.checked) next.delete(preferred);
                if (event.target.checked) next.add(id); else next.delete(id);
                select(next);
              }}/>
            <span className="package-title" dir="auto">{name(id)}</span>
            <span className="package-status" id={'tree-resource-' + id}>{ready ? t.ready : <bdi dir="ltr">{resourceSize(bytes)}</bdi>}</span>
          </label>;
        })}
      </div>
      {state === 'ready' && <>
        {transfer ? <div className="offline-download-progress">
          <p role="status"><span>{t.installing} {name(transfer.id)}</span><bdi dir="ltr">{resourceSize(transfer.progress)} / {resourceSize(transfer.total)}</bdi></p>
          <progress max={transfer.total} value={transfer.progress} aria-label={t.installing}/>
          <button className="button" type="button" onClick={() => request.current?.abort()}>{t.cancel}</button>
        </div> : <>
          {notice && (notice === 'ready' || notice === 'cancelled'
            ? <p role="status" className={notice === 'ready' ? 'sr-only' : undefined}>{t[notice]}</p> : <p className="error" role="alert">{t[notice]}</p>)}
          {!online && missing.length > 0 && <p className="muted" role="status">{t.online}</p>}
          {missing.length > 0 && <div className="tree-resources-actions">
            <button className="button" type="button" onClick={() => select(new Set(all ? [] : missing.map(item => item.id)))}>{all ? t.clear : t.all}</button>
            <button className="primary" type="button" disabled={!online || !downloads.length} onClick={() => void install()}>
              <span>{ui.installResources}</span>{bytes > 0 && <bdi dir="ltr">{resourceSize(bytes)}</bdi>}
            </button>
          </div>}
        </>}
      </>}
    </dialog>, document.body)}
  </>;
});
