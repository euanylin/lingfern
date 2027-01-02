import { isImeKey } from '../ime';
import { graphemePrefix } from '../../shared/graphemes';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type SubmitEvent, type ReactNode } from 'react';
import { modelCap, legacyDeepSeekBaseUrl, normalizeBaseUrl, writingModel, writingModelList, writingModelIdentity, writingProvider, writingProviderLabel, writingProviderOptions, type WritingModel, type WritingProvider } from '../../shared/writingAi';
import { removeAiKey, renameAiKey, saveAiKey } from '../../data/aiVault';
import { vaultKeyLimit } from '../../shared/aiVault';
import { KeyBackup } from './KeyBackup';
import { writeApiSettings } from '../../data/apiSettings';
import { describeReplyFailure, formatReplyFailure, listModels, type ReplyFailure } from './provider';
import { containsCredential } from '../../shared/assistant';
import { ModelProbe } from './ModelProbe';
import { SettingsPicker } from '../SettingsPicker';
import { FieldGroup } from './FieldGroup';
import { AnimatedDetails } from '../AnimatedDetails';
import { DisclosurePanel } from '../DisclosurePanel';
import { WritingIcon } from '../writing/WritingIcon';
import { secretFieldProps } from '../writing/secretField';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';

import { boundCredential } from './credentials';
import { credentialFor, credentialLabels, credentialName, credentialSuffix, customLabel, type Credential, type StoredCredential, type useApiSettings } from './useApiSettings';
import type { ApiCopy } from './copy';

type Catalog = { status: 'opening' | 'refreshing' | 'idle' | 'error'; error?: ReplyFailure; models: Awaited<ReturnType<typeof listModels>> };

function ProtocolFields({provider,initial,variant}:{provider:WritingProvider;initial?:Credential;variant:'setting'|'field'}) {
  const [mode,setMode]=useState<string>(initial?.apiMode??'chat');
  const [header,setHeader]=useState<string>(initial?.authHeader??'bearer');
  if (provider!=='custom' && provider!=='openai') return null;
  return <>
    <SettingsPicker variant={variant} floating menuAlign="end" label="API" value={mode} onChange={setMode}
      options={[{value:'chat',label:'Chat Completions'},{value:'responses',label:'Responses'}]}/>
    {provider==='custom' && <>
      <SettingsPicker variant={variant} floating menuAlign="end" label="HTTP" value={header} onChange={setHeader}
        options={[{value:'bearer',label:'Authorization · Bearer'},{value:'api-key',label:'api-key'},{value:'x-api-key',label:'x-api-key'}]}/>
      <input type="hidden" name="authHeader" value={header}/>
    </>}
    <input type="hidden" name="apiMode" value={mode}/>
  </>;
}

function protocolFieldsValue(form:FormData) {
  const header=form.get('authHeader');
  return {apiMode:form.get('apiMode')==='responses'?'responses' as const:undefined,
    authHeader:header==='api-key'||header==='x-api-key'?header:undefined} as Pick<Credential,'apiMode'|'authHeader'>;
}

function modelChoice(credential:Credential, model:string, catalog:Catalog) {
  const {effort,fast,anthropicMaxTokens}=catalog.models.find(item=>item.id===model) ?? {};
  return writingModel.safeParse({effort,fast,anthropicMaxTokens,
    provider: credential.provider, model, credentialId: credential.id, ...(credential.baseUrl ? { baseUrl: credential.baseUrl } : {}),
  });
}

export function ModelSettings({ visible, profileId, locale, api, credentials, models, activeModel, choices, assignments, connections, onSave, onDone, onError }: {
  visible: boolean; profileId: string;
  locale: Locale; api: ApiCopy; credentials: StoredCredential[];
  models: WritingModel[]; activeModel?: string; choices: ReturnType<typeof useApiSettings>['available']; assignments?: ReactNode; connections?: ReactNode;
  onSave: (models: WritingModel[], activeModel?: string) => Promise<void>;
  onDone?: () => void; onError: () => void;
}) {
  const t = messages('writing')[locale];
  const inSettings = Boolean(assignments);
  const pickerVariant = inSettings ? 'setting' : 'field';
  const formId = useId();
  const secretField = secretFieldProps();
  const [adding, setAdding] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [provider, setProvider] = useState<WritingProvider>('openai');
  const [label, setLabel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [key, setKey] = useState('');
  const [selected, setSelected] = useState<string>();
  const [destination,setDestination]=useState('');
  const [rename, setRename] = useState<string>();
  const [manual, setManual] = useState(false);
  const [manualId, setManualId] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [catalog, setCatalog] = useState<Catalog>({ status: 'opening', models: [] });
  const [failure, setFailure] = useState<'' | 'baseUrlInvalid' | 'error' | 'keyLimit' | 'mcpSecret' | 'modelsFull'>('');
  const [refresh, setRefresh] = useState(0);
  const [revealModel, setRevealModel] = useState<string>();
  const [revealCatalog, setRevealCatalog] = useState<string>();
  const savedList = useRef<HTMLUListElement>(null);
  const discovery = useRef<HTMLElement>(null);
  const providerButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const renameButtons = useRef(new Map<string, HTMLButtonElement>());
  const [saving, setSaving] = useState(false);
  const credential = credentials.find(item => item.id === selected) ?? boundCredential(credentials, models.find(item => writingModelIdentity(item) === activeModel)) ?? credentials.find(item=>!item.disabled);
  const catalogOpen = !!credential && !credential.disabled && (!inSettings || showCatalog) && !adding;
  const browseCatalog = !inSettings || catalogOpen;
  const refreshing = catalog.status === 'refreshing';
  const room = Math.max(0, modelCap - models.length);
  const savedIds = useMemo(() => {
    if (!credential) return new Set<string>();
    return new Set(models.filter(item => credentialFor(credentials, item) === credential).map(item => item.model));
  }, [credentials, credential, models]);
  const visibleModels = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return catalog.models;
    return catalog.models.filter(item => item.id.toLowerCase().includes(query) || (item.label?.toLowerCase().includes(query) ?? false));
  }, [catalog.models, filter]);
  const addable = visibleModels.filter(item => !savedIds.has(item.id));
  const showSelection = addable.length > 0 || picked.length > 0;

  useLayoutEffect(() => {
    if (!visible || !revealModel) return;
    const button = savedList.current?.querySelector<HTMLButtonElement>('[data-reveal]');
    if (!button) return;
    const group = button.closest<HTMLDetailsElement>('details.api-saved-models');
    if (group) group.open = true;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'center' });
    setRevealModel(undefined);
  }, [visible, revealModel, models]);

  useLayoutEffect(() => {
    const panel = discovery.current;
    if (!visible || !catalogOpen || !panel || !revealCatalog || revealCatalog !== credential?.id) return;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
    setRevealCatalog(undefined);
  }, [visible, catalogOpen, revealCatalog, credential?.id]);

  useLayoutEffect(() => {
    if (adding && visible) providerButton.current?.focus({ preventScroll: true });
  }, [adding, visible]);

  useLayoutEffect(() => {
    if (rename && !credentials.some(item => item.revision === rename)) {
      setRename(undefined);
      setDestination('');
      setFailure('');
    }
  }, [credentials, rename]);

  useLayoutEffect(() => {
    setPicked([]); setFilter(''); setManual(false); setManualId('');
    setCatalog({ status: 'opening', models: [] });
  }, [profileId, credential?.id, credential?.key, credential?.provider, credential?.baseUrl,credential?.apiMode,credential?.authHeader,credential?.disabled]);

  useLayoutEffect(()=>{
    if (!visible) {setKey('');setDestination('');setRename(undefined);}
    // Keep this key's last successful list in place while reopening. Changes
    // to its owner, endpoint, protocol or credentials always clear it above.
    if (!visible || !browseCatalog) setCatalog(previous => ({status:'opening',models:previous.models}));
  },[visible,browseCatalog]);

  // Ignore stale discovery results after switching keys.
  useEffect(() => {
    if (!visible || !credential || credential.disabled || !browseCatalog) return;
    const operation = new AbortController();
    setFailure('');
    listModels({ provider: credential.provider, key: credential.key, apiMode:credential.apiMode,authHeader:credential.authHeader, ...(credential.baseUrl ? { baseUrl: credential.baseUrl } : {}) }, operation.signal)
      .then(found => {
        if (operation.signal.aborted) return;
        setCatalog({ status: 'idle', models: found });
        setPicked(current => current.filter(id => found.some(item => item.id === id)));
        // Only update capability metadata. Concurrent model assignments belong to their own tab.
        const byId = new Map(found.map(item => [item.id, item]));
        const refreshCapabilities = (item: WritingModel) => {
          if (item.credentialId !== credential.id || !byId.has(item.model) || !credentialFor([credential], item)) return item;
          const { effort, fast, anthropicMaxTokens } = byId.get(item.model)!;
          return JSON.stringify(item.effort) === JSON.stringify(effort) && item.fast===fast && item.anthropicMaxTokens === anthropicMaxTokens
            ? item : { ...item, effort, fast, anthropicMaxTokens };
        };
        if (models.some(item => refreshCapabilities(item) !== item)) {
          void writeApiSettings(profileId, prior => operation.signal.aborted ? prior :
            { ...prior, models: prior.models.map(refreshCapabilities) }).catch(() => { if (!operation.signal.aborted) setFailure('error'); });
        }
      })
      .catch(error => {
        if (operation.signal.aborted) return;
        setCatalog({ status: 'error', models: [], error: describeReplyFailure(error) });
      });
    return () => operation.abort();
  }, [visible, profileId, credential?.id, credential?.key, credential?.provider, credential?.baseUrl,credential?.apiMode,credential?.authHeader,credential?.disabled, refresh, browseCatalog]);

  function showDiscovery(id: string) {
    if (inSettings) setShowCatalog(true);
    setRevealCatalog(id);
  }

  function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = key.trim();
    if (!trimmed || savingKey) return;
    const normalized = provider === 'custom' ? normalizeBaseUrl(baseUrl) : undefined;
    if (provider === 'custom' && !normalized) { setFailure('baseUrlInvalid'); return; }
    if (containsCredential([label,normalized].join(' '),[trimmed,...credentials.map(row=>row.key)])) {setFailure('mcpSecret');return;}
    const next: Credential = { id: crypto.randomUUID(), provider,...protocolFieldsValue(new FormData(event.currentTarget)), key: trimmed, label: graphemePrefix(label.trim(), 60), ...(normalized ? { baseUrl: normalized } : {}) };
    setSavingKey(true);
    void persist(next).then(() => {
      setSelected(next.id); setLabel(''); setKey(''); setFailure(''); setAdding(false);
      showDiscovery(next.id);
    }).catch(keyFailure).finally(() => setSavingKey(false));
  }

  function closeRename(id: string) {
    setRename(undefined);setDestination('');
    if (failure === 'baseUrlInvalid') setFailure('');
    // Restore focus after the edit button remounts.
    requestAnimationFrame(() => renameButtons.current.get(id)?.focus());
  }

  function remove(item: StoredCredential) {
    if (inSettings && item.id === credential?.id) setShowCatalog(false);
    void removeAiKey(profileId, item.id, item.revision).catch(() => setFailure('error'));
    if (item.id === selected) setSelected(undefined);
  }

  function mergeModel(list: WritingModel[], choice: WritingModel) {
    const id = writingModelIdentity(choice);
    if (list.some(item => writingModelIdentity(item) === id)) return list;
    return [
      ...list.filter(item => item.credentialId || item.provider !== choice.provider || item.model !== choice.model || item.baseUrl !== choice.baseUrl),
      choice,
    ];
  }

  function apply(model: string) {
    if (!credential) return;
    if (containsCredential(model,credentials.map(row=>row.key))) {setFailure('mcpSecret');return;}
    const choice = modelChoice(credential, model, catalog);
    if (!choice.success) { setFailure('error'); return; }
    const next = mergeModel(models, choice.data);
    if (!writingModelList.safeParse(next).success) { setFailure('modelsFull'); return; }
    const id = writingModelIdentity(choice.data);
    saveAdded(next, id);
  }

  function addSelected() {
    if (!credential || !picked.length || saving) return;
    let next = models;
    let lastId: string | undefined;
    for (const model of picked) {
      if (savedIds.has(model)) continue;
      const choice = modelChoice(credential, model, catalog);
      if (!choice.success) { setFailure('error'); return; }
      next = mergeModel(next, choice.data);
      lastId = writingModelIdentity(choice.data);
    }
    if (next === models) { setPicked([]); return; }
    if (!writingModelList.safeParse(next).success) { setFailure('modelsFull'); return; }
    saveAdded(next, lastId);
  }

  function saveAdded(next: WritingModel[], lastId?: string) {
    const keep = activeModel && (activeModel.startsWith('mcp/') || next.some(item => writingModelIdentity(item) === activeModel && boundCredential(credentials, item))) ? activeModel : lastId;
    void saveModels(next, keep, false).then(ok => { if (ok) { setPicked([]); setManualId(''); setRevealModel(lastId); } });
  }

  async function saveModels(next: WritingModel[], id: string | undefined, close: boolean) {
    if (saving) return false;
    setSaving(true);
    try {
      await onSave(next, id);
      setFailure('');
      if (close) onDone?.();
      return true;
    } catch { onError(); return false; }
    finally { setSaving(false); }
  }

  function removeModel(id: string) {
    const next = models.filter(item => writingModelIdentity(item) !== id);
    const fallback = next.find(item => credentialFor(credentials, item));
    void saveModels(next, id === activeModel ? (fallback && writingModelIdentity(fallback)) : activeModel, false);
  }

  function togglePick(id: string, on: boolean) {
    if (savedIds.has(id)) return;
    setPicked(current => {
      if (!on) return current.filter(item => item !== id);
      if (current.includes(id)) return current;
      if (current.length >= room) { setFailure('modelsFull'); return current; }
      setFailure('');
      return [...current, id];
    });
  }

  function selectAddable() {
    const capacity = room - picked.length;
    if (capacity <= 0) { setFailure('modelsFull'); return; }
    const extra = addable.map(item => item.id).filter(id => !picked.includes(id)).slice(0, capacity);
    if (!extra.length) return;
    if (extra.length < addable.filter(item => !picked.includes(item.id)).length) setFailure('modelsFull');
    else setFailure('');
    setPicked(current => [...current, ...extra]);
  }

  const vaultInput = (item: Credential) => item.provider === 'deepseek'
    ? { id: item.id, disabled:item.disabled, provider: 'custom' as const, label: item.label, baseUrl: legacyDeepSeekBaseUrl, key: item.key }
    : { id: item.id, disabled:item.disabled, provider: item.provider as 'openai' | 'anthropic' | 'google' | 'custom', apiMode:item.apiMode,authHeader:item.authHeader,label: item.label, ...(item.baseUrl ? { baseUrl: item.baseUrl } : {}), key: item.key };
  const persist = (item: Credential, revision?: string) => saveAiKey(profileId, vaultInput(item), revision);
  const keyFailure = (error: unknown) => setFailure(error instanceof Error && error.message === 'AI_KEY_LIMIT' ? 'keyLimit' : 'error');

  const openingKey = inSettings && !credentials.length;
  const keyLabels = useMemo(() => credentialLabels(credentials), [credentials]);
  const keyName = (item: Credential) => keyLabels.get(item.id)?.name ?? credentialName(item);
  const modelDetails = useMemo(() => new Map(choices.map(choice => [choice.id, choice.displayDetail])), [choices]);
  const savedModels = models.length > 0 && <div className="writing-model-group">
    {!inSettings && <h3 id="writing-models-heading">{t.chooseModel}</h3>}
    <ul ref={savedList} className="writing-saved-models" aria-labelledby={inSettings ? 'api-saved-models-heading' : 'writing-models-heading'}>
      {models.map(item => {
        const id = writingModelIdentity(item);
        const key = boundCredential(credentials, item);
        const bound = key?.disabled ? undefined : key;
        const detail = key?.disabled ? t.keyDisabled : modelDetails.get(id) ?? t.missingKey;
        const source = bound && detail === credentialName(bound) && (inSettings ? item.baseUrl || writingProviderLabel[bound.provider]
          : !customLabel(bound) && (bound.baseUrl ? new URL(bound.baseUrl).host : writingProviderLabel[bound.provider]));
        return <li key={id}>
          <button className="button writing-saved-model" type="button" aria-current={bound && id === activeModel ? 'true' : undefined}
            data-reveal={id === revealModel || undefined} disabled={saving || !bound} onClick={() => void saveModels(models, id, true)}>
            <span dir="ltr">{item.model}</span><small>{source && <><bdi>{source}</bdi> · </>}<bdi>{detail}</bdi></small>
          </button>
          {bound && id === activeModel && <WritingIcon name="check"/>}
          <button className="button writing-icon-button" type="button" disabled={saving}
            aria-label={`${t.remove}: ${item.model} · ${detail}`} onClick={() => removeModel(id)}><WritingIcon name="trash"/></button>
        </li>;
      })}
    </ul>
  </div>;
  const probe=visible && <ModelProbe available={choices} activeModel={activeModel} locale={locale}/>;

  const error = failure && <p className="error" role="alert">
    {failure === 'keyLimit' ? api.keyLimit.replace('{count}', String(vaultKeyLimit)) : t[failure]}
  </p>;
  const available = credential && catalogOpen && <section id="writing-model-discover" className="writing-model-discover" ref={discovery} tabIndex={-1} aria-label={t.availableModels}>
      <div className="writing-model-source">
        <h3>{t.availableModels}</h3>
        <bdi>{keyName(credential)}</bdi>
        <p className="writing-model-endpoint" dir="ltr">{credential.provider === 'custom' && credential.baseUrl
          ? credential.baseUrl
          : credential.provider === 'openai' ? 'https://api.openai.com/v1' : credential.provider === 'anthropic' ? 'https://api.anthropic.com/v1' : 'https://generativelanguage.googleapis.com/v1beta'}</p>
        {catalog.models.length > 0 && <p className="writing-model-status" role="status"><WritingIcon name="check"/>{api.verified}</p>}
      </div>
      <div className="writing-actions writing-model-actions">
        <button type="button" className="button" disabled={refreshing} aria-busy={refreshing}
          onClick={() => {
            // A click during discovery shows progress for the same request.
            if (catalog.status === 'opening') {
              setCatalog(current => current.status === 'opening' ? { ...current, status: 'refreshing' } : current);
              return;
            }
            setCatalog({status:'refreshing',models:[]});
            setRefresh(value => value + 1);
          }}>{refreshing ? t.fetching : t.fetchModels}</button>
        {(catalog.models.length > 0 || catalog.status === 'opening') && <button type="button" className="button" aria-pressed={manual} onClick={() => setManual(value => !value)}>{manual ? t.availableModels : t.manualModel}</button>}
      </div>
      {(catalog.error || catalog.status === 'idle' && !catalog.models.length) &&
        <p className="error" role="alert">{catalog.error ? formatReplyFailure(catalog.error, locale, t.modelsUnavailable) : t.modelsUnavailable}</p>}
      {!manual && catalog.models.length > 0 && <>
        {catalog.models.length > 6 && <label className="writing-model-filter">
          {inSettings ? <WritingIcon name="search"/> : t.filterModels}
          <input autoComplete="off" dir="ltr" aria-label={t.filterModels} placeholder={inSettings ? t.filterModels : undefined} value={filter} maxLength={120} onChange={event => setFilter(event.target.value)}/>
        </label>}
        {showSelection && <div className="writing-actions writing-model-selection">
          <button type="button" className="button" disabled={picked.length >= room || !addable.some(item => !picked.includes(item.id))} onClick={selectAddable}>{t.selectAll}</button>
          <button type="button" className="button" disabled={!picked.length} onClick={() => setPicked([])}>{t.clearSelection}</button>
          {picked.length > 0 && <p className="writing-model-picked">{t.selectedCount.replace('{count}', String(picked.length))}</p>}
        </div>}
        {!visibleModels.length && <p className="writing-model-note" role="status">{t.noMatches}</p>}
        <ul className="writing-model-catalog" aria-label={t.availableModels}>
          {visibleModels.map(item => {
            const saved = savedIds.has(item.id);
            const checked = saved || picked.includes(item.id);
            const blocked = saved || (!checked && room <= picked.length);
            return <li key={item.id}>
              <label className="writing-model-option" data-disabled={blocked || undefined}>
                <input type="checkbox" checked={checked} disabled={saving || blocked} onChange={event => togglePick(item.id, event.target.checked)}/>
                <span dir="ltr">{item.label ?? item.id}</span>
                {saved ? <small>{t.modelSaved}</small> : item.label && item.label !== item.id ? <small dir="ltr">{item.id}</small> : null}
              </label>
            </li>;
          })}
        </ul>
        {showSelection && <button type="button" className="primary" disabled={saving || !picked.length} onClick={addSelected}>{t.addSelectedModels}</button>}
      </>}
      {(manual || !catalog.models.length && catalog.status !== 'opening') && <form autoComplete="off" className="writing-model-manual" onSubmit={event => { event.preventDefault(); apply(manualId.trim()); }}>
        <label>{t.manualModel}<input autoComplete="off" dir="ltr" required pattern="[a-zA-Z0-9._:\/\-]{1,120}" maxLength={120} value={manualId} onChange={event => { setManual(true); setManualId(event.target.value); }}/></label>
        <button className="primary" disabled={saving || !manualId.trim()}>{t.addModel}</button>
      </form>}
    </section>;

  const addKey = <button ref={addButton} type="button" className="button writing-add-credential" aria-expanded={adding} aria-controls={formId}
    disabled={savingKey || !!rename} onClick={() => {
      setAdding(value => !value); setFailure(''); setKey(''); setLabel('');
    }}><WritingIcon name="plus"/><span>{adding ? t.cancel : t.addKey}<span aria-hidden="true">{adding ? t.addKey : t.cancel}</span></span></button>;

  const keyForm = <form autoComplete="off" className="writing-model-form" onSubmit={add}
    onKeyDown={event => {
      if (!adding || event.defaultPrevented || event.key !== 'Escape' || isImeKey(event.nativeEvent) || savingKey) return;
      event.stopPropagation();
      setAdding(false); setKey(''); setFailure('');
      addButton.current?.focus();
    }}>
    <SettingsPicker floating variant={pickerVariant} menuAlign="end" triggerRef={providerButton} label={t.provider} value={provider}
      options={writingProviderOptions.map(value => ({ value, label: value === 'custom' ? t.customProvider : writingProviderLabel[value] }))}
      onChange={value => { setProvider(writingProvider.parse(value)); setBaseUrl(''); setKey(''); setFailure(''); }}/>
    {provider === 'custom' && <label>{t.baseUrl}<input autoComplete="off" dir="ltr" inputMode="url" placeholder="https://api.deepseek.com" required value={baseUrl}
      onChange={event => { setBaseUrl(event.target.value); if (failure === 'baseUrlInvalid') setFailure(''); }} onBlur={() => { if (baseUrl && !normalizeBaseUrl(baseUrl)) setFailure('baseUrlInvalid'); }}/></label>}
    <ProtocolFields key={provider} provider={provider} variant={pickerVariant}/>
    <label>{t.keyLabel}<input autoComplete="off" maxLength={60} value={label} onChange={event => setLabel(event.target.value)}/></label>
    <label>{t.aiKey}<input {...secretField} maxLength={4096} required value={key} onChange={event => setKey(event.target.value)}/></label>
    {!openingKey && <p className="writing-model-note">{t.keysLocal}</p>}
    <button className="primary" disabled={savingKey || !key.trim() || (provider === 'custom' && !normalizeBaseUrl(baseUrl))}>{t.addKey}</button>
  </form>;
  // The trigger stays outside the animated clip. Only the form folds, and its
  // contents remain inert until the closing transition has finished.
  const newKey = <DisclosurePanel id={formId} open={adding} className="api-new-key">
    {() => <FieldGroup>{keyForm}</FieldGroup>}
  </DisclosurePanel>;

  const editField = (caption: string, input: ReactNode) => inSettings ? <label>{caption}{input}</label> : input;
  const keys = <div className="writing-model-group api-key-group">
      {inSettings ? <div className="api-key-controls"><div className="api-key-heading">
        <h2 id="writing-keys-heading">{api.credentials}</h2>
        {addKey}
      </div>
      {openingKey && <p className="writing-model-note">{t.keysLocal}</p>}
      {newKey}
      </div> : credentials.length > 0 && <div className="api-key-heading">
        <h3 id="writing-keys-heading">{t.savedKeys}</h3>{addKey}
      </div>}
      {!inSettings && credentials.length > 0 && newKey}
      {adding && error}
      {credentials.length > 0 && <ul className="writing-credentials" aria-labelledby="writing-keys-heading">
        {credentials.map(item => <li key={item.id}><FieldGroup>
          <div className="writing-credential">
            {rename === item.revision
              ? <form autoComplete="off" className="writing-credential-rename" aria-label={`${t.editKey}: ${keyName(item)}`}
                aria-busy={savingKey || undefined}
                onKeyDown={event => { if (!event.defaultPrevented && event.key === 'Escape' && !isImeKey(event.nativeEvent)) { event.preventDefault(); event.stopPropagation(); closeRename(item.id); } }}
                onSubmit={event => {
                  event.preventDefault();
                  if (savingKey) return;
                  const form = new FormData(event.currentTarget);
                  const typed = graphemePrefix(String(form.get('label') ?? '').trim(), 60);
                  const typedKey = String(form.get('key') ?? '').trim();
                  const enabled = form.has('enabled');
                  // Keep bound models on the updated endpoint.
                  const editableEndpoint = item.provider === 'custom' || item.provider === 'deepseek';
                  let endpointChanged = false;
                  let updated: Credential = { ...item,...protocolFieldsValue(form),disabled:enabled?undefined:true,label: typed, key: typedKey || item.key };
                  if (editableEndpoint) {
                    const typedUrl = String(form.get('baseUrl') ?? '').trim();
                    const fallback = item.baseUrl || (item.provider === 'deepseek' ? legacyDeepSeekBaseUrl : '');
                    const normalized = normalizeBaseUrl(typedUrl || fallback);
                    if (!normalized) { setFailure('baseUrlInvalid'); return; }
                    endpointChanged = normalized !== normalizeBaseUrl(fallback);
                    if (endpointChanged && !typedKey && destination!==item.id+'@'+normalized) {
                      setDestination(item.id+'@'+normalized);
                      return;
                    }
                    updated = { ...updated, provider: 'custom', baseUrl: normalized };
                  }
                  if (containsCredential([typed,updated.baseUrl].join(' '),[updated.key,...credentials.map(row=>row.key)])) {
                    setFailure('mcpSecret'); return;
                  }
                  setSavingKey(true);
                  const save = typedKey || endpointChanged || updated.apiMode!==item.apiMode || updated.authHeader!==item.authHeader
                    ? persist(updated, item.revision) : renameAiKey(profileId, item.id, typed, enabled, item.revision);
                  void save.then(() => {
                    setFailure('');
                    closeRename(item.id);
                  }).catch(keyFailure).finally(() => setSavingKey(false));
                }}>
                {editField(t.keyLabel, <input autoComplete="off" name="label" aria-label={t.keyLabel}
                  placeholder={inSettings ? undefined : t.keyLabel} defaultValue={customLabel(item)} maxLength={60} autoFocus/>)}
                {(item.provider === 'custom' || item.provider === 'deepseek') && editField(t.baseUrl,
                  <input name="baseUrl" dir="ltr" inputMode="url" aria-label={t.baseUrl}
                    onChange={() => { if (failure === 'baseUrlInvalid') setFailure(''); }}
                    defaultValue={item.baseUrl || (item.provider === 'deepseek' ? legacyDeepSeekBaseUrl : '')}
                    placeholder="https://api.deepseek.com" maxLength={300} required autoComplete="off" spellCheck={false}/>)}
                <ProtocolFields key={item.id} provider={item.provider} initial={item} variant={pickerVariant}/>
                {editField(t.aiKey, <input {...secretField} name="key" aria-label={t.aiKey}
                  placeholder={inSettings ? undefined : t.aiKey} maxLength={4096}/>)}
                <p className="writing-model-note">{t.keepKey}</p>
                <label className="api-credential-enabled"><input name="enabled" type="checkbox" defaultChecked={!item.disabled}/>{t.enable}</label>
                {destination.startsWith(item.id+'@') && <p role="alert">{t.confirm} · {t.aiKey} <bdi>{keyName(item)}</bdi> → <bdi>{destination.slice(item.id.length+1)}</bdi></p>}
                <div className="writing-actions">
                  <button className="button" type="submit" disabled={savingKey}>{destination.startsWith(item.id+'@')?t.confirm:t.save}</button>
                  <button className="button" type="button" disabled={savingKey} onClick={() => closeRename(item.id)}>{t.cancel}</button>
                </div>
              </form>
              : <button type="button" className="button writing-credential-open" disabled={item.disabled}
                aria-pressed={inSettings ? undefined : !item.disabled && item.id === credential?.id}
                aria-label={inSettings ? `${item.disabled ? t.keyDisabled : t.availableModels}: ${keyName(item)}` : undefined}
                aria-expanded={inSettings ? catalogOpen && item.id === credential?.id : undefined}
                aria-controls={inSettings && catalogOpen && item.id === credential?.id ? 'writing-model-discover' : undefined}
                onClick={() => {
                  if (inSettings && catalogOpen && item.id === credential?.id) { setShowCatalog(false); return; }
                  setSelected(item.id); setAdding(false); setKey('');
                  if (inSettings) setShowCatalog(true);
                  else showDiscovery(item.id);
                }}>
                <span dir="auto">{customLabel(item) || (item.provider === 'custom' ? t.customProvider : writingProviderLabel[item.provider])}</span>
                <small>{item.baseUrl || (customLabel(item) && writingProviderLabel[item.provider])} {credentialSuffix(item)}{keyLabels.get(item.id)?.suffix}{item.disabled && ' · '+t.keyDisabled}</small>
                {inSettings && !item.disabled && <span className="api-disclosure-chevron" aria-hidden="true"/>}
              </button>}
            {rename !== item.revision && <>
              <button type="button" className="button writing-icon-button" aria-label={`${t.editKey}: ${keyName(item)}`} title={t.editKey} disabled={adding || savingKey || !!rename}
                ref={node => { const map = renameButtons.current; if (node) map.set(item.id, node); else map.delete(item.id); }}
                onClick={() => { setSelected(item.id); setDestination(''); setRename(item.revision); }}><WritingIcon name="rename"/></button>
              <button type="button" className="button writing-icon-button" title={t.remove} aria-label={`${t.remove}: ${keyName(item)}`} disabled={!!rename || adding || savingKey} onClick={() => remove(item)}><WritingIcon name="trash"/></button>
            </>}
          </div>
          {inSettings && item.id === credential?.id && available}
        </FieldGroup></li>)}
      </ul>}

      {!inSettings && <FieldGroup><div className="writing-model-group">
        {credentials.length === 0 && keyForm}{!adding && error}{available}
      </div></FieldGroup>}
    </div>;

  return <div className="writing-model-settings">
    {inSettings ? <>
      <section className="settings-card api-card api-keys" aria-labelledby="writing-keys-heading">
        {keys}
        {!adding && error}
      </section>
      {connections}
      <section className="settings-card api-card api-assignments" aria-labelledby="api-models-heading">
        <h2 id="api-models-heading">{api.modelAssignments}</h2>
        {assignments}
        {savedModels && <AnimatedDetails className="api-saved-models api-disclosure">
          <summary>
            <h3 id="api-saved-models-heading">{api.summary.saved}</h3>
            <span>{new Intl.NumberFormat(locale).format(models.length)}</span>
          </summary>
          {savedModels}
        </AnimatedDetails>}
        {probe}
      </section>
    </> : <>{savedModels}{probe}{keys}</>}
    <KeyBackup key={profileId} profileId={profileId} api={api} locale={locale} inSettings={inSettings} visible={visible} hasKeys={credentials.length > 0}/>
  </div>;
}
