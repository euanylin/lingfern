import { catalogueChanged, downloadError, resourceSize as size, transferMeter, useDownloadFocus, useResourceDownload } from './resourceDownload';
import { SingleLineField } from './SingleLineField';
import { DisclosurePanel } from './DisclosurePanel';
import { AnimatedDetails } from './AnimatedDetails';
import { closeModal, isBackdropClick, showModal } from './modal';
import { contentLocale } from '../shared/locale';
import { messages } from '../locales';
import { catalogueRevision, loadCachedRuntimeResources, loadRuntimeResources, runtimeResources, watchResourceChanges } from '../data/runtimeResources';
import { sourcePacks, sourcePackInventory, removeSourcePack } from '../data/sourcePacks';
import { createPortal } from 'react-dom';
import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { topicSchema, type Locale } from '../shared/content';
import type { TreeForm } from '../shared/tree-diagram';
import { firstRunCopy } from './FirstRun';
import { offlineInventory, offlineGroups, removeOfflineResources } from '../data/offline';
import { supportsAj, ajPack, planDownloads, treeResourcesFor } from '../data/treeEngines';
import { TreeEngineChoice, treePackForm } from './structure/TreeEngineChoice';

const labels = messages('offlineInstall');

const libraryLabels = messages('offlineInstall_libraryLabels');
const treeLabels = messages('structure');
async function scanResources(profileId: string) {
  const [{ installed, stored, retained }, sources] = await Promise.all([offlineInventory(), sourcePackInventory(profileId)]);
  for (const id of sources.stored) stored.add(id);
  return { publicGroups: installed, found: new Set([...installed, ...sources.installed]), storage: { stored, retained } };
}
const isTreePack = (id: string) => id.startsWith('tree-');

type PackageInfo = { id: string; title: string; fullTitle: string; lang?: string; bytes: string; detail: string };

function availableGroups(showAj: boolean) {
  return [...offlineGroups.filter(group => group.id !== ajPack || showAj), ...sourcePacks];
}

// Build localized names and search terms once per catalogue, including an online refresh.
function packageIndex(locale: Locale, showAj: boolean) {
  const t = labels[locale], ui = libraryLabels[locale], treeTitle = treeLabels[locale].syntax;
  const sourceById = new Map(sourcePacks.map(pack => [pack.id, pack]));
  const downloads = new Map(runtimeResources.downloads.packs.map(pack => [pack.id, pack]));
  const downloadableGroups = availableGroups(showAj);
  const zipPath = (group: typeof downloadableGroups[number]) => {
    if ('path' in group) return group.path;
    const zip = downloads.get(group.id);
    return zip?.version === group.version ? zip.path : undefined;
  };
  const themes = firstRunCopy[locale].themes;
  const topics = new Map<string, string>(topicSchema.options.map((key, index) => [key, themes[index]]));
  const topicName = (id: string) => {
    const topic = sourceById.get(id)?.topic;
    return topic === undefined ? ui.other : topics.get(topic) ?? topic;
  };
  const name = (id: string) => {
    const pack = sourceById.get(id);
    if (!pack) return t.names[id as keyof typeof t.names] ?? id;
    const title = pack.title[contentLocale(locale)];
    const preview = title.split(' · ').slice(2).join(' · ');
    return preview ? `${t.categories[pack.skill]} · ${topicName(id)} · ${preview}` : title;
  };
  const categories = [
    { id: 'reading' as const, groups: downloadableGroups.filter(group => (group.id === 'corpus' || group.id === 'corpus-open-reading') || sourceById.get(group.id)?.skill === 'reading') },
    { id: 'listening' as const, groups: downloadableGroups.filter(group => group.id.startsWith('audio-') || sourceById.get(group.id)?.skill === 'listening') },
    { id: 'reference' as const, groups: downloadableGroups.filter(group => !sourceById.has(group.id) && !group.id.startsWith('audio-') && group.id !== 'corpus' && group.id !== 'corpus-open-reading') },
  ];
  const categoryById = new Map<string, typeof categories[number]['id']>();
  for (const category of categories) for (const item of category.groups) {
    categoryById.set(item.id, category.id);
  }
  const searchTerms = new Map<string, string[]>();
  function terms(id: string) {
    const saved = searchTerms.get(id);
    if (saved) return saved;
    const category = categoryById.get(id)!;
    const pack = sourceById.get(id);
    const treeForm = isTreePack(id) && treePackForm(id);
    const group = pack ? [topicName(id), pack.title[contentLocale(locale)], pack.title.en]
      : isTreePack(id) ? [treeTitle, messages('app')[locale].trees, treeLabels[locale].resources, t.engine.title,
        treeForm ? messages('treeDiagram')[locale].form[treeForm] : '', id === 'tree-parser' ? t.engine.tagging : '']
      : category !== 'reference' ? [ui.general] : id === 'dictionary' ? ['Open English WordNet 2025'] : [];
    const labels = [name(id), t.categories[category], ...group].map(label => label.toLowerCase());
    searchTerms.set(id, labels);
    return labels;
  }
  // Closed topics need neither formatted counts nor individual download details.
  const rows = new Map<string, PackageInfo>();
  const number = new Intl.NumberFormat(locale);
  const excerpts = messages('additional')[locale].excerpts;
  function describe(item: typeof downloadableGroups[number]) {
    const { id } = item;
    const saved = rows.get(id);
    if (saved) return saved;
    const pack = sourceById.get(id);
    const fullTitle = name(id), parts = fullTitle.split(' · ');
    const title = pack && parts.length > 2 ? parts.slice(2).join(' · ') : fullTitle;
    const lang = pack && title === pack.title.en.split(' · ').slice(2).join(' · ') ? 'en' : undefined;
    const count = pack ? excerpts.replace('{count}', number.format(pack.passages ?? pack.clips ?? 0)) : '';
    const detail = zipPath(item) ? count : count + ' · ' + ui.noZip;
    const info = { id, title, fullTitle, lang, bytes: size(item.bytes), detail };
    rows.set(id, info);
    return info;
  }
  return { sourceById, downloadableGroups, categories, describe, terms, name, topicName, zipPath };
}

const PackageRow = memo(function PackageRow({ info, checked, disabled, status, onToggle }: {
  info: PackageInfo; checked: boolean; disabled: boolean; status: string; onToggle: (id: string) => void;
}) {
  const detail = `package-info-${info.id}`, state = `package-status-${info.id}`;
  return <label className="package-row">
    <input type="checkbox" checked={checked} disabled={disabled} aria-label={info.fullTitle}
      aria-describedby={status ? detail + ' ' + state : detail} onChange={() => onToggle(info.id)}/>
    <span className="package-copy">
      <span className="package-title" dir="auto" lang={info.lang}>{info.title}</span>
      <small id={detail}><bdi dir="ltr">{info.bytes}</bdi>{info.detail}</small>
    </span>
    {status && <span id={state} className="package-status">{status}</span>}
  </label>;
});

export function OfflineInstall({ locale, online, onReady, profileId, initialCheck, initialInstalled, preview = false }: { preview?: boolean; initialCheck?: ReturnType<typeof loadRuntimeResources>; initialInstalled?: Set<string>; profileId: string; locale: Locale; online: boolean; onReady: (publicGroups: Set<string>, installed: Set<string>) => void }) {
  const t = labels[locale], ui = libraryLabels[locale], treeTitle = treeLabels[locale].syntax;
  const [installed, setInstalled] = useState<Set<string>>(() => initialInstalled ?? new Set());
  const [{ stored, retained }, setStorage] = useState(() => ({ stored: new Set<string>(), retained: new Set<string>() }));
  // Unsupported devices can reclaim an existing copy, but "select all"
  // should never fetch a model that the editor cannot run.
  const [ajSupported] = useState(supportsAj);
  const showAj = ajSupported || installed.has(ajPack) || stored.has(ajPack);
  const revision = catalogueRevision;
  const { sourceById, downloadableGroups, categories, describe, terms, name, topicName, zipPath } =
    useMemo(() => packageIndex(locale, showAj), [locale, showAj, revision]);
  const [catalogueState, setCatalogueState] = useState<'loading' | 'ready' | 'failed'>(initialInstalled && downloadableGroups.length ? 'ready' : 'loading');
  const [catalogueAttempt, setCatalogueAttempt] = useState(0);
  const searchField = useRef<HTMLTextAreaElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const section = useRef<HTMLElement>(null);
  const restoreCatalogueFocus = useRef(false);
  const catalogueReady = catalogueState === 'ready';
  const checking = catalogueState === 'loading';
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [treeForm, setTreeForm] = useState<TreeForm>('constituency');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [collapsedMatches, setCollapsedMatches] = useState<Set<string>>(new Set());
  const [removal, setRemoval] = useState<{ groups: typeof downloadableGroups; revision: number }>();
  const confirmingRemoval = !!removal;
  const removalDialog = useRef<HTMLDialogElement>(null), removalCancel = useRef<HTMLButtonElement>(null), removalTrigger = useRef<HTMLButtonElement>(null);
  const [installing, setInstalling] = useState(false);
  const actionsVisible = installing || (catalogueReady && selected.size > 0);
  const actions = useRef<HTMLDivElement>(null);
  const firstSelection = useRef<HTMLInputElement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const captureActionFocus = useDownloadFocus(section, installing || confirmingRemoval || deleting);
  const [progress, setProgress] = useState(0);
  const { preparing, downloadResource } = useResourceDownload();
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState('');
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null), busy = useRef(false), progressTime = useRef(0);
  useEffect(() => {
    if (initialInstalled) {
      setInstalled(initialInstalled);
      if (offlineGroups.length || sourcePacks.length) setCatalogueState(state => state === 'failed' ? state : 'ready');
    }
  }, [initialInstalled]);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const scanId = useRef(0);
  const failCatalogue = useCallback(() => {
    scanId.current++;
    if (section.current?.contains(document.activeElement) || removalDialog.current?.contains(document.activeElement)) restoreCatalogueFocus.current = true;
    setRemoval(undefined);
    setCatalogueState('failed');
  }, []);
  const readInventory = useCallback(async () => {
    if (!section.current) return;
    // Only the newest scan can publish a result or report a failure.
    const id = ++scanId.current;
    try {
      const state = await scanResources(profileId);
      if (id !== scanId.current) return;
      const { publicGroups, found, storage } = state;
      setInstalled(found); setStorage(storage);
      // A peer can remove a queued package while the picker is suspended.
      const showModel = ajSupported || found.has(ajPack) || storage.stored.has(ajPack);
      const available = new Set(availableGroups(showModel).map(group => group.id));
      setSelected(previous => {
        if (!previous.size) return previous;
        const next = [...previous].filter(id => available.has(id));
        return next.length === previous.size ? previous : new Set(next);
      });
      // The read-only welcome card cannot request a retry.
      setCatalogueState(previous => !preview && previous === 'failed' ? previous : 'ready');
      onReadyRef.current(publicGroups, found);
      return state;
    } catch (error) {
      if (id === scanId.current) throw error;
    }
  }, [ajSupported, preview, profileId]);
  const refresh = useCallback(() => readInventory().catch(failCatalogue), [readInventory, failCatalogue]);
  useLayoutEffect(() => {
    const bar = actions.current, main = bar?.closest('main');
    if (!bar || !main) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const height = `${bar.offsetHeight}px`;
      if (main.style.getPropertyValue('--offline-action-height') !== height) main.style.setProperty('--offline-action-height', height);
      // WebKit doesn't always focus a checkbox tapped through its label.
      const row = (firstSelection.current ?? document.activeElement)?.closest('.tree-package');
      firstSelection.current = null;
      if (!row || !section.current?.contains(row) || getComputedStyle(bar).position !== 'fixed') return;
      const item = row.getBoundingClientRect(), bounds = bar.getBoundingClientRect();
      if (item.top < bounds.bottom && item.bottom > bounds.top) {
        window.scrollBy({ top: item.bottom - bounds.top + 12, behavior: 'instant' });
      }
    };
    measure();
    // The bar height changes the padding of its observed ancestors.
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    observer.observe(bar, { box: 'border-box' });
    return () => { observer.disconnect(); cancelAnimationFrame(frame); main.style.removeProperty('--offline-action-height'); };
  }, [actionsVisible]);
  useEffect(() => {
    let live = true;
    const check = !catalogueAttempt && initialCheck ? initialCheck : loadRuntimeResources(preview ? false : 'verify');
    // Show cached packages as soon as possible, even if the cache opens after mount.
    let verified = false;
    let local: { revision: number; ready: Promise<boolean> } | undefined;
    if (!catalogueAttempt) void loadCachedRuntimeResources().then(() => {
      if (!live || verified || !catalogueRevision) return;
      local = { revision: catalogueRevision, ready: readInventory().then(() => true, () => false) };
    }, () => {});
    void check.then(async () => {
      verified = true;
      if (local?.revision === catalogueRevision && await local.ready) return;
      if (live) await readInventory();
    }).catch(() => {
      if (!live) return;
      live = false;
      failCatalogue();
    });
    return () => { live = false; scanId.current++; controller.current?.abort(); };
  }, [catalogueAttempt, readInventory, failCatalogue, preview, initialCheck]);
  useLayoutEffect(() => {
    // The cancel button keeps focus until the final inventory scan finishes.
    if (!restoreCatalogueFocus.current || catalogueState === 'loading' || installing) return;
    if (document.activeElement === document.body) (catalogueReady ? searchField.current : retryButton.current)?.focus();
    restoreCatalogueFocus.current = false;
  }, [catalogueState, catalogueReady, installing]);
  // Implicit prerequisites are download-only. They must never be selected
  // for removal just because another package depends on them.
  const selectedModels = new Set([...selected].filter(id => isTreePack(id) && !installed.has(id) && (ajSupported || id !== ajPack)));
  const required = treeResourcesFor('constituency', offlineGroups).plan(installed, selectedModels).required;
  const checkedIds = new Set([...selected, ...required]);
  const selectionLabel = t.selectedCount.replace('{count}', String(checkedIds.size));
  const { downloads: chosen, bytes: chosenBytes } = planDownloads(
    ajSupported ? downloadableGroups : downloadableGroups.filter(group => group.id !== ajPack), installed, selected, required);
  // A peer can install another checked package while the dialog is open.
  const removable = removal?.groups ?? downloadableGroups.filter(group => selected.has(group.id) && (installed.has(group.id) || stored.has(group.id)));
  const removableSources = removable.filter(group => 'sha256' in group);
  const removablePublic = removable.filter(group => !('sha256' in group));
  const publicSize = size(removablePublic.reduce((sum, group) => sum + group.bytes, 0));
  const publicDetail = removablePublic.some(group => !installed.has(group.id) || retained.has(group.id)) ? ui.removeRetainedDetail
    : ui.removeDetail.replace('{size}', locale === 'ar' ? `\u2066${publicSize}\u2069` : publicSize);
  const removalDetail = [
    removableSources.length && ui.removeSources.replace('{count}', String(removableSources.length)),
    removablePublic.length && publicDetail.replace('{count}', String(removablePublic.length)),
  ].filter(Boolean).join(' ');
  const zipLinks = downloadableGroups.flatMap(group => {
    if (!selected.has(group.id)) return [];
    const path = zipPath(group);
    return path ? [{ id: group.id, path }] : [];
  });
  const search = query.trim().toLowerCase();
  const matching = (groups: typeof downloadableGroups, term: string) => term
    ? groups.filter(({ id }) => terms(id).some(text => text.includes(term))) : groups;
  const visible = matching(downloadableGroups, search);
  const visibleIds = new Set(visible.map(group => group.id));
  const allVisibleSelected = visible.length > 0 && visible.every(group => checkedIds.has(group.id));
  const onlyRequired = (groups: typeof downloadableGroups) => groups.every(group => required.has(group.id));
  function changeSearch(value: string) {
    setQuery(value);
    setCollapsedMatches(new Set());
  }
  function toggleGroup(key: string) {
    const update = search ? setCollapsedMatches : setExpanded;
    update(previous => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }
  function selectGroups(ids: string[]) {
    setSelected(previous => {
      const next = new Set(previous), remove = ids.every(id => previous.has(id) || required.has(id));
      for (const id of ids) if (remove) next.delete(id); else next.add(id);
      return next;
    });
  }
  function selectMatches(candidates: typeof downloadableGroups) {
    // A tap can arrive before the deferred search results commit.
    const term = searchField.current?.value.trim().toLowerCase() ?? search;
    const matches = matching(candidates, term);
    if (matches.length) selectGroups(matches.map(group => group.id));
  }
  useEffect(() => { if (confirmingRemoval) { showModal(removalDialog.current); removalCancel.current?.focus(); } }, [confirmingRemoval]);
  function closeRemoval() { if (deleting) return; closeModal(removalDialog.current, () => { setRemoval(undefined); removalTrigger.current?.focus(); }); }
  const togglePackage = useCallback((id: string) => {
    setSelected(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  function row(item: typeof downloadableGroups[number]) {
    const { id } = item;
    const status = installed.has(id) ? t.ready : sourceById.has(id) && stored.has(id) ? ui.partiallySaved : retained.has(id) ? ui.retained : '';
    return <PackageRow key={id} info={describe(item)} checked={checkedIds.has(id)}
      disabled={required.has(id)} status={status} onToggle={togglePackage}/>;
  }
  function categoryRows(category: typeof categories[number]) {
    const base = category.groups.filter(group => !sourceById.has(group.id));
    const buckets = new Map<string, typeof downloadableGroups>();
    for (const group of category.groups.filter(group => sourceById.has(group.id))) {
      const topic = sourceById.get(group.id)!.topic;
      const bucket = buckets.get(topic) ?? []; bucket.push(group); buckets.set(topic, bucket);
    }
    const singletons = [...buckets.values()].filter(groups => groups.length === 1).flat();
    const grouped = [...buckets.entries()].filter(([, groups]) => groups.length > 1).map(([topic, groups]) => ({ key: topic, title: topicName(groups[0].id), groups }));
    if (base.length && category.id !== 'reference') grouped.unshift({ key: 'general', title: ui.general, groups: base });
    if (category.id === 'reference') {
      grouped.push({ key: 'trees', title: treeTitle, groups: base.filter(group => isTreePack(group.id)) });
    }
    if (singletons.length) grouped.push({ key: 'other', title: ui.other, groups: singletons });
    return <>
      {category.id === 'reference' && <div className="package-list offline-base-packages">{base.filter(group => !isTreePack(group.id) && visibleIds.has(group.id)).map(row)}</div>}
      {grouped.map(bucket => {
        const groups = bucket.groups.filter(group => visibleIds.has(group.id)); if (!groups.length) return null;
        const key = `${category.id}:${bucket.key}`, open = search ? !collapsedMatches.has(key) : expanded.has(key), selectedCount = groups.filter(group => checkedIds.has(group.id)).length, installedCount = groups.filter(group => installed.has(group.id)).length;
        return <div className="offline-source-group" role="group" aria-labelledby={`offline-group-${key}`} key={key}>
          <div className="offline-source-group-heading">
            <label className="offline-group-check"><input type="checkbox" aria-label={`${t.categories[category.id]} · ${bucket.title}`} disabled={onlyRequired(groups)} checked={selectedCount === groups.length} aria-checked={selectedCount > 0 && selectedCount < groups.length ? 'mixed' : selectedCount === groups.length} ref={node => { if (node) node.indeterminate = selectedCount > 0 && selectedCount < groups.length; }} onChange={() => { selectMatches(bucket.groups); if (!open && selectedCount !== groups.length) toggleGroup(key); }}/></label>
            <button className="offline-source-group-toggle" type="button" aria-expanded={open} aria-controls={`offline-group-items-${key}`} onClick={() => toggleGroup(key)}><span id={`offline-group-${key}`}>{bucket.title}</span><small>{ui.count.replace('{count}', String(groups.length))}{installedCount > 0 && ` · ${ui.installed.replace('{count}', String(installedCount))}`}</small><span className="offline-group-chevron" aria-hidden="true">⌄</span></button>
          </div>
          <DisclosurePanel id={`offline-group-items-${key}`} open={open} keepMounted={bucket.key === 'general'}>{() => <div className="package-list offline-group-items">
            {bucket.key === 'trees' && !preview ? <TreeEngineChoice locale={locale} profileId={profileId} online={online}
              form={treeForm} onFormChange={setTreeForm}
              installed={installed} downloads={chosen} disabled={installing || deleting}
              list={{ groups: groups.map(group => ({ id: group.id, bytes: group.bytes, hasZip: !!zipPath(group), retained: retained.has(group.id) })),
                selected, required, filtered: !!search, onToggle(id, checked, input) {
                  if (checked && !actionsVisible) firstSelection.current = input;
                  selectGroups([id]);
                } }}
              onSelect={id => setSelected(previous => new Set(previous).add(id))} onRepair={id => void install(id)}/>
              : groups.map(row)}
          </div>}</DisclosurePanel>
        </div>;
      })}
    </>;
  }
  async function install(repair?: string) {
    const packages = repair ? offlineGroups.filter(group => group.id === repair) : chosen;
    if (!catalogueReady || busy.current || !online || !packages.length) return;
    captureActionFocus();
    const request = new AbortController(); controller.current = request; busy.current = true; progressTime.current = 0;
    const bytes = repair ? packages[0].bytes : chosenBytes;
    let completed = 0;
    const finished = new Set<string>();
    let currentGroup: string | undefined;
    let cancelled = false;
    const report = (current: number) => { if (performance.now() - progressTime.current >= 100) { progressTime.current = performance.now(); setProgress(completed + current); } };
    setProgress(0); setTotal(bytes); setError(''); setInstalling(true);
    try {
      for (const group of packages) {
        request.signal.throwIfAborted();
        currentGroup = group.id; setActive(group.id);
        await downloadResource(group, profileId, request.signal, report, !!repair);
        completed += group.bytes; setProgress(completed); finished.add(group.id); currentGroup = undefined;
      }
    } catch (cause) {
      if (request.signal.aborted && cause instanceof Error && cause.name === 'AbortError') cancelled = true;
      else if (catalogueChanged(cause)) failCatalogue();
      else setError(t[downloadError(cause)]);
    } finally {
      busy.current = false;
      const state = await refresh();
      if (cancelled && state) {
        if (currentGroup && state.found.has(currentGroup)) finished.add(currentGroup);
        if (finished.size < packages.length) setError(t.cancelled);
      }
      setSelected(previous => new Set([...previous].filter(id => !finished.has(id))));
      setInstalling(false); setActive(''); controller.current = null;
    }
  }
  async function removeSelected() {
    if (!catalogueReady || busy.current || !removal) return;
    busy.current = true; setDeleting(true); setError('');
    try {
      if (removableSources.length) await removeSourcePack(removableSources.map(group => group.id), profileId, removal.revision);
      if (removablePublic.length) await removeOfflineResources(removablePublic.map(group => group.id), removal.revision);
    } catch { setError(t.removeFailed); }
    finally {
      busy.current = false;
      const state = await refresh();
      if (state) setSelected(previous => new Set([...previous].filter(id =>
        !removable.some(group => group.id === id) || state.found.has(id) || state.storage.stored.has(id))));
      setDeleting(false);
    }
  }
  useEffect(() => {
    return watchResourceChanges(() => { if (!busy.current) void refresh(); });
  }, [refresh]);
  const meter = transferMeter(t, preparing, progress, total);
  return <section ref={section} className="offline-install" data-picker-region="" data-nosnippet="" aria-label={t.title} aria-busy={checking}>
    <h2>{t.title}</h2>
    {checking && downloadableGroups.length > 0 && <p role="status" className="sr-only">{t.checking}</p>}
    {catalogueState === 'failed' && <p role="alert" className="error">{t.catalogueFailed} <button ref={retryButton} className="button" type="button" onClick={() => { restoreCatalogueFocus.current = true; setCatalogueState('loading'); setCatalogueAttempt(previous => previous + 1); }}>{messages('app')[locale].retry}</button></p>}
    <div className="offline-package-details">
      <fieldset data-restoring={checking || undefined} disabled={!catalogueReady || installing || deleting || confirmingRemoval} aria-label={t.select}>
        <label className="offline-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><span className="sr-only">{ui.search}</span><SingleLineField ref={searchField} enterKeyHint="search" name="resource-search" defaultValue="" placeholder={ui.search} onChange={event => {
          const value = event.currentTarget.value;
          startTransition(() => changeSearch(value));
        }}/></label>
        {checking && !downloadableGroups.length && <p role="status" className="catalogue-pending">{t.checking}</p>}
        {(catalogueReady || (checking && downloadableGroups.length > 0)) && <>
          <div className="offline-package-heading"><span aria-live="polite">{selectionLabel}</span>{visible.length > 0 && <button className="offline-select-all" type="button" disabled={onlyRequired(visible)} onClick={() => selectMatches(downloadableGroups)}>{allVisibleSelected ? t.clear : t.all}</button>}</div>
          {search && !visible.length && <p className="muted" role="status">{ui.empty} <button className="button" type="button" onClick={() => { if (searchField.current) searchField.current.value = ''; changeSearch(''); searchField.current?.focus(); }}>{ui.clearSearch}</button></p>}
          <div className="offline-categories">{categories.filter(category => category.groups.some(group => visibleIds.has(group.id))).map(category => <section className="offline-category" key={category.id}><h3>{t.categories[category.id]}</h3>{categoryRows(category)}</section>)}</div>
        </>}
      </fieldset>
    </div>
      {actionsVisible && <div ref={actions} className="offline-selection-actions" data-picker-foot="" role="region" aria-label={ui.actions}><p className="muted" aria-live="polite">{selectionLabel}{chosen.length > 0 && <> · {ui.downloadAction} <bdi dir="ltr">{size(chosenBytes)}</bdi></>}</p>
      {installing ? <div className="offline-download-progress">
        <p role="status"><span>{meter.label} {name(active)}</span><span dir="ltr">{meter.amount}</span></p>
        <progress max={meter.max} value={meter.value} aria-label={meter.label}/>
        <button className="button" type="button" onClick={() => controller.current?.abort()}>{t.cancel}</button></div> : <div className="offline-actions">{removable.length > 0 && <button className="button offline-remove" aria-label={t.remove} ref={removalTrigger} type="button" disabled={deleting || removable.length === 0} onClick={() => { captureActionFocus(); setRemoval({ groups: removable, revision }); }}>{deleting ? t.removing : ui.removeAction}</button>}{chosen.length > 0 && <button aria-label={t.start} className="primary" type="button" disabled={deleting || !online || chosen.length === 0} onClick={() => void install()}>{ui.downloadAction}</button>}</div>}</div>}
      {catalogueReady && zipLinks.length > 0 && <AnimatedDetails className="resource-pack-tools"><summary>{t.zip}</summary><div className="resource-pack-links">{zipLinks.map(({ id, path }) => <a key={id} href={path} download>{name(id)} · {t.zipDownload}</a>)}</div></AnimatedDetails>}
      {confirmingRemoval && createPortal(<dialog role="alertdialog" ref={removalDialog} className="offline-remove-dialog" aria-labelledby="offline-remove-title" aria-describedby="offline-remove-detail" onCancel={event => { event.preventDefault(); closeRemoval(); }} onClick={event => { if (isBackdropClick(event)) closeRemoval(); }}><h2 id="offline-remove-title">{ui.removeTitle}</h2><p id="offline-remove-detail">{removalDetail}</p><div className="offline-remove-dialog-actions"><button className="button" ref={removalCancel} type="button" disabled={deleting} onClick={closeRemoval}>{t.cancel}</button><button className="button offline-remove-confirm" type="button" disabled={deleting} onClick={() => { closeModal(removalDialog.current, () => { setRemoval(undefined); }); void removeSelected(); }}>{t.remove}</button></div></dialog>, document.body)}
      {catalogueReady && !online && chosen.length > 0 && <p className="muted">{t.online}</p>}{error && <p role="alert" className="error">{error}</p>}
  </section>;
}
