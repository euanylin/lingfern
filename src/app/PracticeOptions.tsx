import { SingleLineField } from './SingleLineField';
import { preventRepeatedEnter } from './ime';
import { DisclosurePanel } from './DisclosurePanel';
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Attempt, Session } from '../data/db';
import { liveQuery } from 'dexie';
import { loadRuntimeResources, watchResourceChanges } from '../data/runtimeResources';
import { usePracticePreviews } from './PracticeCard';
import { useTaskDialog } from './useTaskDialog';
import { createPortal } from 'react-dom';
import { messages } from '../locales';
import { corpusQuestionKindSchema, topicSchema, type Locale } from '../shared/content';
import { materialPageSize, materialSelectionLimit, practiceSelectionFits, type PracticeSelection } from '../shared/practiceSelection';
import type { Preferences } from '../shared/preferences';
import { firstRunCopy } from './FirstRun';
import { SettingsPicker } from './SettingsPicker';
import type { ListeningChoice as Material } from '../data/listeningPicker';

const loadMaterials = () => import('./practiceMaterials');
type Props = { locale: Locale; profileId: string; skill: 'reading' | 'listening'; preferences?: Preferences; history: Session[]; records: Attempt[]; value: PracticeSelection; disabled: boolean; onChange: (value: PracticeSelection) => Promise<void> };
type MaterialGroup = { group: string; items: Material[] };
type Check = NonNullable<Material['verify']>;
const resourceEvents = ['focus', 'online', 'offline'];

export function PracticeOptions(props: Props) {
  const previews = usePracticePreviews();
  const { locale, profileId, skill, preferences, history, records, value, disabled } = props, t = messages('practiceOptions')[locale];
  const [open, setOpen] = useState(false), invoker = useRef<HTMLButtonElement>(null);
  const [materials, setMaterials] = useState<Material[]>(), [loadError, setLoadError] = useState('');
  const opening = open && !materials;
  const [resources, setResources] = useState(0);
  const initialSelection = useRef<readonly string[] | undefined>(undefined);
  const prepare = () => {
    if (open) return;
    if (import.meta.env.PROD) {
      if (skill === 'reading') void import('virtual:reading-materials').catch(() => {});
      else if (preferences?.listening && ['A1', 'A2', 'B1'].includes(preferences.listening)) void import('virtual:listening-materials').catch(() => {});
    }
    void loadMaterials().then(module => {
      if (skill === 'listening' && preferences?.listening !== 'A1') return module.warmListeningPicker();
    }).catch(() => {});
  };
  const refreshAll = useCallback(() => {
    initialSelection.current = undefined;
    setResources(value => value + 1);
  }, []);
  // Pin newly saved choices on the next resource change without rescanning on each edit.
  useLayoutEffect(() => {
    if (initialSelection.current) initialSelection.current = value.materials;
  }, [value.materials]);
  useEffect(() => {
    if (!open) return;
    const refresh = () => setResources(value => value + 1);
    const visibility = () => { if (!document.hidden) refresh(); };
    const stop = watchResourceChanges(refresh);
    for (const event of resourceEvents) window.addEventListener(event, refresh);
    document.addEventListener('visibilitychange', visibility);
    return () => { stop(); for (const event of resourceEvents) window.removeEventListener(event, refresh); document.removeEventListener('visibilitychange', visibility); };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    let current = true;
    const failed = () => {
      if (!current) return;
      setMaterials(previous => previous ?? []);
      setLoadError(t.failed);
    };
    let subscription: { unsubscribe(): void } | undefined;
    void loadMaterials().then(({ materialChoices }) => {
      if (!current) return;
      subscription = liveQuery(() => materialChoices(profileId, skill, preferences, history, records, initialSelection.current)).subscribe({
        next: items => { if (current) { setMaterials(items); setLoadError(''); } },
        error: failed,
      });
    }).catch(failed);
    return () => { current = false; subscription?.unsubscribe(); };
  }, [open, profileId, skill, preferences, history, records, t.failed, resources]);
  return <>
    <div className="setting topic-picker" onKeyDownCapture={preventRepeatedEnter}><button ref={invoker} className="setting-trigger" type="button" aria-haspopup="dialog" aria-expanded={open && !opening}
      aria-busy={opening || undefined} data-practice-skill={skill} data-configured={!!(value.topics.length || value.kinds.length || value.materials.length)} disabled={disabled}
      onBlur={() => { if (opening) setOpen(false); }}
      onPointerDown={event => { if (event.isPrimary && event.button === 0) prepare(); }}
      onKeyDown={event => {
        if (opening && event.key === 'Escape') setOpen(false);
        if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) prepare();
      }}
      onClick={event => {
        if (opening) { setOpen(false); return; }
        previews?.cancel();
        event.currentTarget.focus({ preventScroll: true });
        initialSelection.current = value.materials;
        if (skill === 'reading' || !navigator.onLine) void loadRuntimeResources().catch(() => {});
        setMaterials(undefined);
        setOpen(true);
      }}><span>{t[skill === 'reading' ? 'readingSettings' : 'listeningSettings']}</span><span className="setting-chevron" aria-hidden="true">›</span></button>
      {opening && <span className="sr-only" role="status">{t.loading}</span>}
    </div>
    {open && materials && <PracticeOptionsPanel {...props} materials={materials} loadError={loadError} onRefresh={refreshAll} onClose={() => { setOpen(false); setMaterials(undefined); requestAnimationFrame(() => invoker.current?.focus({ preventScroll: true })); }}/>}
  </>;
}

function PracticeOptionsPanel({ locale, skill, value, onChange, onClose, materials, loadError, onRefresh }: Props & { onClose: () => void; materials: Material[]; loadError: string; onRefresh: () => void }) {
  const t = messages('practiceOptions')[locale], automatic = messages('corpusPractice_automatic')[locale];
  const id = useId(), motion = useTaskDialog(id, onClose, 'practiceSettings', close);
  const [pendingEdit, setPendingEdit] = useState<PracticeSelection>(), [query, setQuery] = useState('');
  const draft = pendingEdit ?? value;
  const initialMaterials = useRef(value.materials);
  const automaticButton = useRef<HTMLButtonElement>(null);
  const saveQueue = useRef(Promise.resolve(true)), revision = useRef(0);
  const [saving, setSaving] = useState(false), [error, setError] = useState('');
  const [tooLarge, setTooLarge] = useState(false);
  const [collapsedMatches, setCollapsedMatches] = useState(new Set<string>());
  const searching = !!query.trim();
  const [expanded, setExpanded] = useState(() => {
    const groups = new Set(['general', 'unavailable', 'community']);
    if (initialMaterials.current.length) {
      const chosen = new Set(initialMaterials.current);
      for (const item of materials) if (chosen.has(item.value)) groups.add(item.group);
    }
    return groups;
  });
  const change = useCallback((next: PracticeSelection) => {
    // Escaping imported root IDs can make a short list exceed the saved setting limit.
    const fits = practiceSelectionFits(next);
    setTooLarge(!fits);
    if (!fits) return;
    setPendingEdit(next);
    const request = ++revision.current;
    setSaving(true); setError('');
    // Save edits in order.
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await onChange(next);
        if (request === revision.current) setPendingEdit(undefined);
        return true;
      }
      catch { if (request === revision.current) setError(t.failed); return false; }
      finally { if (request === revision.current) setSaving(false); }
    });
  }, [onChange, t.failed]);
  const toggleMaterial = useCallback((value: string, checked: boolean) => change({ ...draft, materials: checked ? [...draft.materials, value] : draft.materials.filter(item => item !== value) }), [change, draft]);
  function removeSelected(value: string, button: HTMLButtonElement) {
    if (document.activeElement === button) {
      const target = button.nextElementSibling ?? button.previousElementSibling ?? automaticButton.current;
      if (target instanceof HTMLButtonElement) target.focus();
    }
    toggleMaterial(value, false);
  }
  const toggleGroup = useCallback((group: string) => {
    const update = searching ? setCollapsedMatches : setExpanded;
    update(previous => {
      const next = new Set(previous);
      if (next.has(group)) next.delete(group); else next.add(group);
      return next;
    });
  }, [searching]);
  const groupOpen = useCallback((group: string) => searching ? !collapsedMatches.has(group) : expanded.has(group), [searching, collapsedMatches, expanded]);
  function searchMaterials(text: string) {
    setQuery(text);
    setCollapsedMatches(new Set());
  }
  function close() {
    if (!saving) { motion.close(); return; }
    const request = revision.current;
    // A newer edit cancels this close request.
    void saveQueue.current.then(saved => { if (saved && request === revision.current) motion.close(); });
  }
  const pinned = !!(draft.materials.length || initialMaterials.current.length);
  const known = useMemo(() => pinned ? new Map(materials.map(item => [item.value, item])) : undefined, [materials, pinned]);
  const missing = useCallback((value: string) => ({ value, label: `${t.unavailable} · ${value}`, group: 'unavailable' }), [t.unavailable]);
  const indexed = useMemo(() => {
    if (!known) return materials;
    const selected = new Set(draft.materials);
    const unavailable = initialMaterials.current.filter(value => !known.has(value)).map(missing);
    const items = [...draft.materials.map(value => known.get(value) ?? missing(value)), ...[...unavailable, ...materials].filter(item => !selected.has(item.value))];
    return items;
  }, [draft.materials, known, materials, missing]);
  // All supported interface languages use the default Unicode lowercase rules.
  const searchText = useMemo(() => searching ? indexed.map(item => item.label.toLowerCase()) : undefined, [indexed, searching]);
  const groups = useMemo(() => {
    const search = query.trim().toLowerCase();
    const buckets = new Map(['unavailable', 'community', 'general', ...topicSchema.options].map(group => [group, [] as Material[]]));
    for (let i = 0; i < indexed.length; i++) {
      const item = indexed[i];
      if (!searchText || searchText[i].includes(search)) buckets.get(item.group)?.push(item);
    }
    return [...buckets].filter(([, items]) => items.length).map(([group, items]) => ({ group, items }));
  }, [indexed, query, searchText]);
  const selected = draft.materials.length;
  return createPortal(<dialog {...motion.dialogProps} className="task-detail practice-options-dialog" aria-labelledby={id}>
    <div className="task-detail-body practice-options-body" {...motion.bodyProps}>
      <header><h2 id={id}>{t[skill === 'reading' ? 'readingSettings' : 'listeningSettings']}</h2><button className="button" type="button" disabled={saving} onClick={close}>{messages('taskDetail')[locale].close}</button></header>
      <div className="practice-option-fields">
        <SettingsPicker variant="field" floating label={messages('corpusPractice_topic')[locale]} multiple value={draft.topics} options={[{ value: '', label: automatic }, ...topicSchema.options.map((value, index) => ({ value, label: firstRunCopy[locale].themes[index] }))]} onChange={topics => change({ ...draft, topics: topicSchema.array().parse(topics) })}/>
        <SettingsPicker variant="field" floating label={t.kind} multiple value={draft.kinds} options={[{ value: '', label: automatic }, ...corpusQuestionKindSchema.options.map(value => ({ value, label: messages('taskDetail')[locale].kinds[value] }))]} onChange={kinds => change({ ...draft, kinds: corpusQuestionKindSchema.array().parse(kinds) })}/>
      </div>
      <fieldset><legend className="sr-only">{t.materials}</legend><div className="practice-material-heading"><span aria-hidden="true">{t.materials}</span>{selected > 0 && <small role="status">{t.selected.replace('{count}', String(selected))}</small>}</div>
        <div className="practice-material-search"><button ref={automaticButton} className="button" type="button" aria-pressed={!selected} onClick={() => { if (selected) change({ ...draft, materials: [] }); }}>{automatic}{!selected ? ' ✓' : ''}</button><label className="task-search"><span className="sr-only">{t.search}</span><SingleLineField enterKeyHint="search" placeholder={t.search} value={query} onChange={event => searchMaterials(event.target.value)}/></label></div>
        {selected > 0 && <div className="practice-selected-materials">{draft.materials.map(value => <button className="button" key={value} type="button" aria-pressed="true" onClick={event => removeSelected(value, event.currentTarget)}><bdi className="practice-selected-label" lang="en">{known?.get(value)?.label ?? missing(value).label}</bdi><span aria-hidden="true">×</span></button>)}</div>}
        {draft.materials.some(root => root.startsWith('community:'))
          ? <p className="muted" role="status">{t.communityHint}</p>
          : selected === 1 && <p className="muted" role="status">{t.materialHint}</p>}
        <PracticeMaterialList source={materials} groups={groups} selected={draft.materials} isOpen={groupOpen} locale={locale} id={id} onToggle={toggleMaterial} onExpand={toggleGroup} onInvalid={onRefresh}/>
        {!loadError && !groups.length && <p>{t.empty}</p>}
      </fieldset>
      {tooLarge && <p className="error" role="alert">{t.selectionLimit}</p>}
      {(error || loadError) && <p className="error" role="alert">{error || loadError} <button className="button" type="button" disabled={saving} onClick={() => error ? change(draft) : onRefresh()}>{messages('app')[locale].retry}</button></p>}
      {saving && <span className="sr-only" role="status">{t.saving}</span>}
    </div>
  </dialog>, document.body);
}

function useMaterialPages(source: Material[], groups: MaterialGroup[], isOpen: (group: string) => boolean, onInvalid: () => void) {
  const [verified, setVerified] = useState<{ source: Material[]; checks: Set<Check> }>();
  const ready = verified?.source === source ? verified.checks : undefined;
  const pending = useMemo(() => {
    const checks = new Set<Check>();
    const pages = groups.map(({ group, items }) => {
      const expanded = isOpen(group), page = items.slice(0, materialPageSize);
      let limit = page.length;
      for (const [index, { verify }] of page.entries()) if (verify && !ready?.has(verify)) {
        limit = Math.min(limit, index);
        if (expanded) checks.add(verify);
      }
      // Preserve ordering and focus. Never mount an unchecked row, even
      // when search changes during the closing transition of a group.
      return { group, count: items.length, rows: page.slice(0, limit), waiting: expanded && limit < page.length, open: expanded && limit > 0 };
    });
    return { checks, pages };
  }, [groups, isOpen, ready]);
  useEffect(() => {
    if (!pending.checks.size) return;
    let live = true;
    void Promise.all([...pending.checks].map(check => check())).then(results => {
      if (!live) return;
      if (results.every(Boolean)) setVerified({ source, checks: new Set([...(ready ?? []), ...pending.checks]) });
      else onInvalid();
    }, () => { if (live) onInvalid(); });
    return () => { live = false; };
  }, [pending, onInvalid, ready, source]);
  return pending.pages;
}

const PracticeMaterialList = memo(function PracticeMaterialList({ source, groups, selected, isOpen, locale, id, onToggle, onExpand, onInvalid }: { source: Material[]; groups: MaterialGroup[]; selected: string[]; isOpen: (group: string) => boolean; locale: Locale; id: string; onToggle: (value: string, checked: boolean) => void; onExpand: (group: string) => void; onInvalid: () => void }) {
  const t = messages('practiceOptions')[locale], ui = messages('offlineInstall_libraryLabels')[locale], checked = new Set(selected);
  const pages = useMaterialPages(source, groups, isOpen, onInvalid);
  return <div className="practice-material-list">{pages.map(({ group, rows, count, open, waiting }) => {
    const title = group === 'community' ? messages('communityImport')[locale].installed : group === 'general' ? ui.general : group === 'unavailable' ? t.unavailable : firstRunCopy[locale].themes[topicSchema.options.indexOf(topicSchema.parse(group))];
    return <div className="offline-source-group" key={group}>
      <div className="offline-source-group-heading"><button className="offline-source-group-toggle" type="button" aria-expanded={open} aria-busy={waiting || undefined} aria-controls={`${id}-${group}`} onClick={() => onExpand(group)}><span>{title}</span><small>{ui.count.replace('{count}', String(count))}</small><span className="offline-group-chevron" aria-hidden="true">⌄</span></button></div>
      <DisclosurePanel id={`${id}-${group}`} open={open}>{() => <div className="package-list offline-group-items">{rows.map(item => <label key={item.value} className="option"><input type="checkbox" checked={checked.has(item.value)} disabled={!checked.has(item.value) && selected.length >= materialSelectionLimit} onChange={event => onToggle(item.value, event.target.checked)}/><span lang="en" dir="ltr">{item.label}</span></label>)}{!waiting && count > materialPageSize && <p className="muted">{t.refine}</p>}</div>}</DisclosurePanel>
    </div>;
  })}</div>;
});
