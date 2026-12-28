import { Fragment, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { supportsAj, ajPack, enginesFor, installSpace, readyEngine, resolveEngineMode, treeEngineModes, treeResourcesFor, type TreeEngineIssue, type TreeEnginePreference, type TreeEngineResult } from '../../data/treeEngines';
import { saveTreeEngineMode, treeEngineMode, watchTreeEngine } from '../../data/treeEnginePreference';
import { offlineGroups } from '../../data/offline';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import type { EnglishParser } from '../../shared/tree';
import { treeViews, type TreeForm } from '../../shared/tree-diagram';
import { AnimatedDetails } from '../AnimatedDetails';
import { DisclosurePanel } from '../DisclosurePanel';
import { resourceSize } from '../resourceDownload';
import { SettingsPicker } from '../SettingsPicker';
import './tree-engine-choice.css';

export function useTreeEngineMode(profileId: string, form: TreeForm, installed: ReadonlySet<string>) {
  const preference = useSyncExternalStore(watchTreeEngine, () => treeEngineMode(profileId, form), (): TreeEnginePreference => 'auto');
  const ajSupported = supportsAj();
  return { mode: resolveEngineMode(form, preference, installed, ajSupported), automatic: preference === 'auto', ajSupported };
}

const names = {
  'tree-stanza': 'Stanza', 'tree-dependency': 'Stanza', 'tree-parser': 'UDPipe',
  'tree-constituency': 'Charniak', 'tree-aj-bert': 'AJ-BERT', 'tree-hol-ccg': 'Hol-CCG',
};

// Keep the same reading order as the picker, independently of download priority.
const models = (['constituency', 'dependency', 'ccg'] as const).flatMap(form =>
  enginesFor(form, 'auto').map(({ pack, requires }) => ({ pack, form, requires })));
const modelById = new Map<string, typeof models[number] & { order: number }>(
  models.map((model, order) => [model.pack, { ...model, order }]));
const rank = (id: string) => modelById.get(id)?.order ?? models.length;
const modelName = (id: string) => names[id as keyof typeof names] ?? id;

export function treePackForm(id: string) {
  return modelById.get(id)?.form;
}

export function parserName(locale: Locale, parser: EnglishParser) {
  return parser === 'rules' ? messages('offlineInstall')[locale].engine.rules : names[parser];
}

type PackList = {
  groups: readonly { id: string; bytes: number; hasZip?: boolean; retained?: boolean }[];
  selected: ReadonlySet<string>; required: ReadonlySet<string>;
  filtered?: boolean;
  onToggle: (id: string, checked: boolean, input: HTMLInputElement) => void;
};

function TreePackageList({ locale, list, installed, current, disabled, children }: {
  locale: Locale; list: PackList; installed: ReadonlySet<string>; current?: TreeForm; disabled: boolean; children: ReactNode;
}) {
  const prefix = useId(), t = messages('offlineInstall')[locale], ui = t.engine;
  const labels = messages('offlineInstall_libraryLabels')[locale], forms = messages('treeDiagram')[locale].form;
  const Heading = current ? 'h3' : 'h4';
  const { groups, selected, required, onToggle } = list;
  const rows = [...groups].sort((a, b) => rank(a.id) - rank(b.id));
  const checked = (id: string) => required.has(id) || selected.has(id) && (!current || !installed.has(id));
  // The Library search can hide a prerequisite, but it is still in the download.
  const extra = [...required].filter(id => !rows.some(row => row.id === id) &&
    rows.some(row => checked(row.id) && modelById.get(row.id)?.requires === id));
  const count = rows.filter(row => checked(row.id)).length + extra.length;
  return <div className="tree-packages" role="group" aria-labelledby={prefix}>
    <div className="tree-engine-heading">
      <Heading id={prefix}>{current || list.filtered ? ui.packs : ui.libraryPacks}</Heading>
      <span className="muted">{t.selectedCount.replace('{count}', String(count))}</span>
    </div>
    {rows.map(({ id, bytes, hasZip, retained }) => {
      const model = modelById.get(id);
      const fullName = t.names[id as keyof typeof t.names] ?? id;
      const ready = installed.has(id), locked = !!current && ready, included = required.has(id);
      const tagging = id === 'tree-parser' && current !== 'dependency';
      const usage = model ? forms[model.form] : ui.optional;
      const label = prefix + '-' + id, info = label + '-info';
      return <Fragment key={id}><label className="package-row tree-package" title={fullName}
        data-installed={ready || undefined} data-required={included || undefined} data-selected={checked(id) || undefined}>
        <input className="tree-engine-input" type="checkbox" aria-labelledby={label} aria-describedby={tagging || !model || model.requires ? label + '-usage ' + info : info} checked={locked || checked(id)}
          disabled={disabled || locked || included} onChange={event => onToggle(id, event.currentTarget.checked, event.currentTarget)}/>
        <span className="sr-only" id={label}>{fullName}</span>
        <span className="package-title">
          <bdi>{model ? names[model.pack] : fullName}</bdi>
          <span id={label + '-usage'}>{tagging && current ? ui.tagging : usage}
            {tagging && !current && <> · {ui.tagging}</>}
            {model?.requires && <> · {ui.requires.replace('{parser}', '\u2066' + modelName(model.requires) + '\u2069')}</>}
          </span>
        </span>
        <span className="tree-package-info" id={info}>
          {included && <span>{ui.included}</span>}
          {ready ? <span className="package-status">{t.ready}</span> : retained && <span className="package-status">{labels.retained}</span>}
          {hasZip && <span className="tree-package-zip" title={t.zip}>ZIP</span>}
          {hasZip === false && <span className="sr-only">{labels.noZip}</span>}
          <bdi dir="ltr">{resourceSize(bytes)}</bdi>
        </span>
      </label>
      {id === ajPack && children}</Fragment>;
    })}
    {extra.map(id => <p key={id} className="muted"><bdi>{modelName(id)}</bdi> {ui.included}</p>)}
    {!rows.some(row => row.id === ajPack) && children}
  </div>;
}

function StorageNote({ locale, open, space }: { locale: Locale; open: boolean; space: number }) {
  const id = useId(), t = messages('offlineInstall')[locale];
  // Keep the previous text at its full height until the disclosure finishes closing.
  const [estimate, setEstimate] = useState({ space, low: false });
  useEffect(() => {
    if (!open) return;
    let live = true;
    setEstimate({ space, low: false });
    if (space) void navigator.storage?.estimate?.().then(({ quota, usage }) => {
      if (live && quota !== undefined && usage !== undefined && quota - usage < space) setEstimate({ space, low: true });
    }).catch(() => {});
    return () => { live = false; };
  }, [open, space]);
  return <DisclosurePanel id={id} open={open} className="tree-storage">{() =>
    <div className="tree-engine-note">
      {estimate.space > 0 && <p role="status">
        {t.engine.space.replace('{size}', '\u2066' + Math.ceil(estimate.space / 1_048_576) + ' MiB\u2069')}
        {estimate.low && <strong className="error"> {t.quota}</strong>}
      </p>}
      <p>{t.engine.hint}</p>
    </div>}
  </DisclosurePanel>;
}

type Props = {
  locale: Locale; profileId: string; online: boolean; disabled: boolean; form: TreeForm; onFormChange?: (form: TreeForm) => void;
  installed: ReadonlySet<string>; downloads: Parameters<typeof installSpace>[0]; issue?: TreeEngineIssue;
  result?: TreeEngineResult; onReparse?: () => void; onSelect?: (id: string) => void;
  onRepair: (id: string) => void; onRetry?: () => void;
  list?: PackList;
};

export function TreeEngineChoice({ locale, profileId, online, disabled, form, onFormChange, installed, downloads, issue,
  result, onReparse, onSelect, onRepair, onRetry, list }: Props) {
  const current = onFormChange ? undefined : form;
  const trigger = useRef<HTMLButtonElement>(null);
  const { mode, automatic, ajSupported } = useTreeEngineMode(profileId, form, installed);
  const t = messages('offlineInstall')[locale], ui = t.engine, forms = messages('treeDiagram')[locale].form;
  const [failed, setFailed] = useState(false);
  function choose(preference: TreeEnginePreference) {
    try { saveTreeEngineMode(profileId, preference, form); setFailed(false); }
    catch { setFailed(true); }
  }
  const pending = downloads.some(item => item.id === ajPack);
  // Temporary and final entries can coexist during the copy. Quota estimates
  // are advisory, and a real QuotaExceededError is handled by the installer.
  const space = pending && !disabled ? installSpace(downloads) : 0;

  const { plan } = treeResourcesFor(form, offlineGroups);
  const options = treeEngineModes(form).filter(value => value !== 'aj' || ajSupported || mode === 'aj').map(value => {
    const primary = enginesFor(form, value)[0];
    const pack = primary?.pack;
    const label = value === 'aj' || value === 'light' ? ui[value] : !pack ? ui.rules :
      pack === 'tree-stanza' || pack === 'tree-dependency' ? 'Stanza · ' + ui.standard : names[pack];
    const files = pack && plan(installed, new Set([pack]));
    const detail = !pack ? ui.builtin : value === 'aj' && !ajSupported ? undefined :
      readyEngine(form, value, installed, ajSupported) === pack ? t.ready :
        files?.bytes ? ui.download.replace('{size}', '\u2066' + resourceSize(files.bytes) + '\u2069') : undefined;
    return { value, label, detail, files };
  });
  const selected = options.find(option => option.value === mode)!;
  const chain = enginesFor(form, mode);
  const available = readyEngine(form, mode, installed, ajSupported);
  const unavailable = mode === 'aj' && !ajSupported;
  const missing = chain.length > 0 && chain[0].pack !== available;
  const problem = unavailable ? 'unsupported' : missing ? 'missing' : mode === 'aj' && issue !== 'missing' ? issue : undefined;
  // If the model is already installed, select only its missing prerequisite.
  // Never mark the installed model for deletion in the Library.
  const needed = selected.files?.downloads.findLast(file => !downloads.some(item => item.id === file.id));
  const installedFiles = list?.groups.filter(({ id }) => installed.has(id) && modelById.has(id) && (id !== ajPack || ajSupported))
    .sort((a, b) => rank(a.id) - rank(b.id)) ?? [];

  const Heading = current ? 'h3' : 'h4';
  return <div className="tree-engine-choice" data-form={form}>
    <div className="tree-engine-heading">
      <Heading>{ui.title}</Heading>
      {!onFormChange ? <span className="muted">{forms[form]}</span> : <div className="tree-engine-form">
        <SettingsPicker floating variant="button" buttonChevron label={forms.label} disabled={disabled} value={form}
          options={treeViews.map(value => ({ value, label: forms[value] }))}
          onChange={value => { onFormChange(value as TreeForm); setFailed(false); }}/>
      </div>}
    </div>
    <div className="tree-engine-controls">
      <SettingsPicker floating triggerRef={trigger} label={ui.title} description={forms[form]} disabled={disabled} value={mode} options={options}
        onChange={value => {
          const choice = options.find(option => option.value === value);
          if (choice) choose(choice.value);
        }}/>
      <label className="tree-engine-auto">
        {ui.automatic}
        <input className="tree-engine-input" type="checkbox" role="switch" checked={automatic} disabled={disabled}
          onChange={event => choose(event.target.checked ? 'auto' : mode)}/>
      </label>
    </div>
    {failed && <p className="error" role="alert">{ui.saveFailed}</p>}
    {problem ? <p className="tree-engine-status muted" role="status">
      <span>{problem === 'missing' ? ui.missing.replace('{parser}', parserName(locale, available)) : ui[problem]}</span>
      {needed && !unavailable && onSelect && <button type="button" className="button" disabled={disabled} onClick={() => {
        trigger.current?.focus({ preventScroll: !document.documentElement.hasAttribute('data-keyboard-input') });
        onSelect(needed.id);
      }}>{ui.select}</button>}
      {onRetry && !onReparse && !unavailable && problem !== 'missing' && problem !== 'rejected' &&
        <button type="button" className="button" disabled={disabled} onClick={onRetry}>{messages('app')[locale].retry}</button>}
    </p> : chain.length > 0 && <p className="muted tree-engine-chain">{ui.fallback}{' '}
      <bdi dir="ltr">{[...chain.slice(1).filter(engine => installed.has(engine.pack)).map(engine => names[engine.pack]), ui.rules].join(' → ')}</bdi>
    </p>}
    {current && <div className="tree-engine-current">
      <div>
        {result && <p>{ui.current}{' '}<bdi dir="ltr" data-parser={result.actual}>
          {result.preferred !== result.actual && <span className="muted">{parserName(locale, result.preferred)} → </span>}
          {parserName(locale, result.actual)}
        </bdi></p>}
        <p className="muted" id="tree-resources-hint">{messages('structure')[locale].resourceHint}</p>
      </div>
      {onReparse && <button type="button" className="button" disabled={disabled} onClick={onReparse}>{ui.reparse}</button>}
    </div>}
    {list && <TreePackageList locale={locale} list={list} installed={installed} current={current} disabled={disabled}>
      {ajSupported && (!current || current === 'constituency') &&
        <StorageNote locale={locale} open={pending || mode === 'aj'} space={space}/>}
    </TreePackageList>}
    {installedFiles.length > 0 && <AnimatedDetails className="tree-engine-repair" resizeDialog>
      <summary>{ui.redownload}</summary>
      <div>{installedFiles.map(({ id, bytes }) => {
        const type = treePackForm(id);
        return <button key={id} className="button" type="button" disabled={!online || disabled} onClick={() => onRepair(id)}>
          <span><bdi>{modelName(id)}</bdi>{!current && type && <> · {forms[type]}</>}</span>
          <bdi dir="ltr">{resourceSize(bytes)}</bdi>
        </button>;
      })}</div>
      {!online && <p className="muted">{t.online}</p>}
    </AnimatedDetails>}
  </div>;
}
