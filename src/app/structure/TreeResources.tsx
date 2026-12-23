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
  const [state, setState] = useState<'closed' | 'loading' | 'ready' | 'failed'>('closed');
  const [retries, setRetries] = useState(0);
  const open = state !== 'closed';
  const opening = state === 'loading' && retries === 0;
  const visible = open && !opening;
  const [installed, setInstalled] = useState(installedGroups);
  const [selection, setSelection] = useState<Set<string>>();
  const [transfer, setTransfer] = useState<Transfer>();
  const [notice, setNotice] = useState<'ready' | 'cancelled' | ReturnType<typeof downloadError>>();

  useLayoutEffect(() => { if (visible) showModal(dialog.current); }, [visible]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { setInstalled(installedGroups); }, [installedGroups]);
  useLayoutEffect(() => {
    if (!open || request.current) return;
    let live = true;
    // Reuse the app's validated catalogue. Resolve local availability before
    // showModal centres the card so the list and actions enter in one frame.
    const loading = online ? loadRuntimeResources(retries ? 'verify' : false) : loadCachedRuntimeResources().then(() => runtimeResources);
    void loading.then(async catalogue => {
      if (!live) return;
      const packs = treeModelPacks(form);
      const { resources } = treeResourcesFor(form, catalogue.offline.groups.filter(group => packs.has(group.id) || group.id === 'dictionary'));
      if (!resources.some(item => item.id !== 'dictionary')) throw new Error('NO_TREE_RESOURCES');
      const found = await Promise.all(resources.map(({ id }) => offlineGroupReady(id)));
      if (!live || request.current) return;
      setInstalled(previous => {
        if (resources.every(({ id }, i) => previous.has(id) === found[i])) return previous;
        const next = new Set(previous);
        resources.forEach(({ id }, i) => { if (found[i]) next.add(id); else next.delete(id); });
        return next;
      });
      setState('ready');
    }).catch(() => { if (live && !request.current) setState('failed'); });
    return () => { live = false; };
  }, [open, retries, online, form]);

  function show() {
    if (opening) { setState('closed'); return; }
    trigger.current?.focus({ preventScroll: true });
    setRetries(0);
    setState(request.current ? 'ready' : 'loading');
  }
  function close() {
    closeModal(dialog.current, () => {
      setState('closed');
      if (!request.current) {
        setSelection(undefined);
        setNotice(undefined);
      }
      trigger.current?.focus({ preventScroll: true });
    });
  }

  const { mode, automatic, ajSupported } = useTreeEngineMode(profileId, form, installed);
  const packs = treeModelPacks(form);
  const primary = preferredEngine(form, mode);
  const available = readyEngine(form, mode, installed, ajSupported);
  const missingModel = primary !== available;
  // A missing file can be installed from another tab. Only a confirmed
  // runtime error outlives a successful resource check.
  const alert = mode === 'aj' && issue !== 'missing' ? issue : undefined;
  const reason = mode === 'aj' && !ajSupported ? t.engine.unsupported : alert ? t.engine[alert] :
    missingModel ? t.engine.missing.replace('{parser}', parserName(locale, available)) : ui.resources;
  const { resources, preferred, plan } = treeResourcesFor(form,
    offlineGroups.filter(({id}) => id === 'dictionary' || packs.has(id) && (id !== ajPack || ajSupported)),
    automatic ? 'standard' : mode === 'aj' && !ajSupported ? 'light' : mode);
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
      // Revalidate before installing or repairing. Cancelling stops this
      // download without aborting a catalogue request shared with other views.
      setTransfer({ id: targets[0].id, progress: 0, total });
      await Promise.race([
        loadRuntimeResources('verify'),
        new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })),
      ]);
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
      aria-haspopup="dialog" aria-busy={opening || undefined} onClick={show} title={english ? reason : ui.resources}
      onBlur={() => { if (opening) setState('closed'); }}
      onKeyDown={event => { if (opening && event.key === 'Escape') setState('closed'); }}>
      {english && <span>{t.engine.algorithm}</span>}
      <bdi className="opening-feedback">{english ? parserName(locale, primary) : ui.resources}</bdi>
      {opening && <span className="sr-only" role="status">{t.checking}</span>}
      {english && missingModel && !transfer && !alert && !(mode === 'aj' && !ajSupported) &&
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
        </svg>}
      {transfer && <bdi dir="ltr">{Math.floor(100 * transfer.progress / transfer.total)}%</bdi>}
      {english && alert && !transfer && <span className="tree-engine-alert" role="status">!<span className="sr-only">{t.engine[alert]}</span></span>}
    </button>
    {visible && createPortal(<dialog ref={dialog} className="offline-remove-dialog tree-resources-dialog" aria-labelledby="tree-resources-title"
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
          <button type="button" className="button" onClick={() => { setState('loading'); setRetries(value => value + 1); }}>{messages('app')[locale].retry}</button>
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
