import { useEffect, useState, useSyncExternalStore } from 'react';
import { supportsAj, ajPack, enginesFor, installSpace, readyEngine, resolveEngineMode, treeEngineModes, treeModelPacks, treeResourcesFor, type TreeEngineIssue, type TreeEnginePreference, type TreeEngineResult } from '../../data/treeEngines';
import { saveTreeEngineMode, treeEngineMode, watchTreeEngine } from '../../data/treeEnginePreference';
import { offlineGroups } from '../../data/offline';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import type { EnglishParser } from '../../shared/tree';
import { treeViews, type TreeForm } from '../../shared/tree-diagram';
import { AnimatedDetails } from '../AnimatedDetails';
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

export function parserName(locale: Locale, parser: EnglishParser) {
  return parser === 'rules' ? messages('offlineInstall')[locale].engine.rules : names[parser];
}

type Props = {
  locale: Locale; profileId: string; online: boolean; disabled: boolean; form?: TreeForm;
  installed: ReadonlySet<string>; downloads: Parameters<typeof installSpace>[0]; issue?: TreeEngineIssue;
  result?: TreeEngineResult; onReparse?: () => void; onSelect?: (id: string) => void;
  onRepair: (id: string) => void; onRetry?: () => void;
};

export function TreeEngineChoice({ locale, profileId, online, disabled, form: current, installed, downloads, issue,
  result, onReparse, onSelect, onRepair, onRetry }: Props) {
  const [libraryForm, setLibraryForm] = useState<TreeForm>('constituency');
  const form = current ?? libraryForm;
  const { mode, automatic, ajSupported } = useTreeEngineMode(profileId, form, installed);
  const t = messages('offlineInstall')[locale], ui = t.engine, forms = messages('treeDiagram')[locale].form;
  const [failed, setFailed] = useState(false);
  const [lowSpace, setLowSpace] = useState(false);
  function choose(preference: TreeEnginePreference) {
    try { saveTreeEngineMode(profileId, preference, form); setFailed(false); }
    catch { setFailed(true); }
  }
  const pending = downloads.some(item => item.id === ajPack);
  // Temporary and final entries can coexist during the copy. Quota estimates
  // are advisory, and a real QuotaExceededError is handled by the installer.
  const space = pending ? installSpace(downloads) : 0;
  useEffect(() => {
    let live = true;
    setLowSpace(false);
    if (space) void navigator.storage?.estimate?.().then(({ quota, usage }) => {
      if (live && quota !== undefined && usage !== undefined) setLowSpace(quota - usage < space);
    }).catch(() => {});
    return () => { live = false; };
  }, [space]);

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
  const repairable = treeModelPacks(form);
  const installedFiles = offlineGroups.filter(({ id }) => installed.has(id) && repairable.has(id) && (id !== ajPack || ajSupported));

  return <div className="tree-engine-choice" data-form={form}>
    {!current && <div className="tree-engine-form">
      <SettingsPicker floating variant="button" label={forms.label} disabled={disabled} value={form}
        options={treeViews.map(value => ({ value, label: forms[value] }))}
        onChange={value => { setLibraryForm(value as TreeForm); setFailed(false); }}/>
    </div>}
    <SettingsPicker floating label={ui.title} description={current ? forms[form] : undefined} disabled={disabled} value={mode} options={options}
      onChange={value => {
        const choice = options.find(option => option.value === value);
        if (choice) choose(choice.value);
      }}/>
    <label className="tree-engine-auto">
      <input type="checkbox" role="switch" checked={automatic} disabled={disabled}
        onChange={event => choose(event.target.checked ? 'auto' : mode)}/>
      {ui.automatic}
    </label>
    {failed && <p className="error" role="alert">{ui.saveFailed}</p>}
    {problem ? <p className="tree-engine-status muted" role="status">
      <span>{problem === 'missing' ? ui.missing.replace('{parser}', parserName(locale, available)) : ui[problem]}</span>
      {needed && !unavailable && onSelect && <button type="button" className="button" disabled={disabled} onClick={() => onSelect(needed.id)}>{ui.select}</button>}
      {onRetry && !onReparse && !unavailable && problem !== 'missing' && problem !== 'rejected' &&
        <button type="button" className="button" disabled={disabled} onClick={onRetry}>{messages('app')[locale].retry}</button>}
    </p> : chain.length > 0 && <p className="muted tree-engine-chain">{ui.fallback}{' '}
      <bdi dir="ltr">{[...chain.slice(1).filter(engine => installed.has(engine.pack)).map(engine => names[engine.pack]), ui.rules].join(' → ')}</bdi>
    </p>}
    {(result || onReparse) && <div className="tree-engine-current">
      {result && <p>{ui.current}{' '}<bdi dir="ltr" data-parser={result.actual}>
        {result.preferred !== result.actual && <span className="muted">{parserName(locale, result.preferred)} → </span>}
        {parserName(locale, result.actual)}
      </bdi></p>}
      {onReparse && <button type="button" className="button" disabled={disabled} onClick={onReparse}>{ui.reparse}</button>}
    </div>}
    {space > 0 && !disabled && <p className="muted" role="status">
      {ui.space.replace('{size}', '\u2066' + Math.ceil(space / 1_048_576) + ' MiB\u2069')}{lowSpace && ' ' + t.quota}
    </p>}
    {(pending || mode === 'aj') && ajSupported && <p className="muted">{ui.hint}</p>}
    {installedFiles.length > 0 && <AnimatedDetails className="tree-engine-repair" resizeDialog>
      <summary>{ui.redownload}</summary>
      {installedFiles.map(group =>
        <button key={group.id} className="button" type="button" disabled={!online || disabled} onClick={() => onRepair(group.id)}>
          {names[group.id as keyof typeof names]} · <bdi dir="ltr">{resourceSize(group.bytes)}</bdi>
        </button>)}
      {!online && <p className="muted">{t.online}</p>}
    </AnimatedDetails>}
  </div>;
}
