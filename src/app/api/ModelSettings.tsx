import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { modelCap, legacyDeepSeekBaseUrl, normalizeBaseUrl, writingModel, writingModelList, writingModelIdentity, writingProvider, writingProviderLabel, writingProviderOptions, type WritingModel, type WritingProvider } from '../../shared/writingAi';
import { mergeAiKeys, openAiKeys, sealAiKeys, removeAiKey, renameAiKey, saveAiKey, savedAiKeysBlob } from '../../data/aiVault';
import { writeApiSettings } from '../../data/apiSettings';
import { listModels, providerFailureText } from './provider';
import { SettingsPicker } from '../SettingsPicker';
import { WritingIcon } from '../writing/WritingIcon';
import { secretFieldProps } from '../writing/secretField';
import type { WritingCopy } from '../writing/copy';

import { credentialFor, credentialName, customLabel, type Credential } from './useApiSettings';
import { downloadTextFile } from '../downloadTextFile';
import type { ApiCopy } from './copy';

type Catalog = { status: 'idle' | 'loading' | 'error'; error?: string; models: Awaited<ReturnType<typeof listModels>> };

const modelChoice = (credential: Credential, model: string, catalog: Catalog) => writingModel.safeParse({
  effort: catalog.models.find(item => item.id === model)?.effort,
  anthropicMaxTokens: catalog.models.find(item => item.id === model)?.anthropicMaxTokens,
  provider: credential.provider, model, credentialId: credential.id, ...(credential.baseUrl ? { baseUrl: credential.baseUrl } : {}),
});

export function ModelSettings({ visible, profileId, t, api, credentials, models, activeModel, assignments, onSave, onDone, onError }: {
  visible: boolean; profileId: string;
  t: WritingCopy; api: ApiCopy; credentials: Credential[];
  models: WritingModel[]; activeModel?: string; assignments?: ReactNode;
  onSave: (models: WritingModel[], activeModel?: string) => Promise<void>;
  onDone?: () => void; onError: () => void;
}) {
  const inSettings = Boolean(assignments);
  const secretField = secretFieldProps();
  const [adding, setAdding] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [provider, setProvider] = useState<WritingProvider>('openai');
  const [label, setLabel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [key, setKey] = useState('');
  const [selected, setSelected] = useState<string>();
  const [rename, setRename] = useState<string>();
  const [manual, setManual] = useState(false);
  const [manualId, setManualId] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [catalog, setCatalog] = useState<Catalog>({ status: 'idle', models: [] });
  const [failure, setFailure] = useState('');
  const [vault, setVault] = useState<'idle' | 'busy' | 'prepared' | 'restored' | 'error'>('idle');
  const [passphrase, setPassphrase] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [revealModel, setRevealModel] = useState<string>();
  const [revealCatalog, setRevealCatalog] = useState<string>();
  const savedList = useRef<HTMLUListElement>(null);
  const discovery = useRef<HTMLElement>(null);
  const providerButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const renameButtons = useRef(new Map<string, HTMLButtonElement>());
  const [saving, setSaving] = useState(false);
  const credential = credentials.find(item => item.id === selected) ?? credentialFor(credentials, models.find(item => writingModelIdentity(item) === activeModel)) ?? credentials[0];
  const catalogOpen = !!credential && (!inSettings || showCatalog) && !adding;
  const browseCatalog = !inSettings || catalogOpen;
  const discoveryFailure = (error: unknown) => providerFailureText(error, t, t.modelsUnavailable);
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

  useEffect(() => {
    setPicked([]); setFilter(''); setManual(false); setManualId('');
  }, [profileId, credential?.id, credential?.key, credential?.provider, credential?.baseUrl]);

  // Ignore stale discovery results after switching keys.
  useEffect(() => {
    if (!visible || !credential || !browseCatalog) return;
    const operation = new AbortController();
    setCatalog({ status: 'loading', models: [] });
    setFailure('');
    listModels({ provider: credential.provider, key: credential.key, ...(credential.baseUrl ? { baseUrl: credential.baseUrl } : {}) }, operation.signal)
      .then(found => {
        if (operation.signal.aborted) return;
        setCatalog({ status: 'idle', models: found, error: found.length ? undefined : t.modelsUnavailable });
        setPicked(current => current.filter(id => found.some(item => item.id === id)));
        // Only update capability metadata. Concurrent model assignments belong to their own tab.
        const byId = new Map(found.map(item => [item.id, item]));
        const refreshCapabilities = (item: WritingModel) => {
          if (item.credentialId !== credential.id || !byId.has(item.model) || !credentialFor([credential], item)) return item;
          const { effort, anthropicMaxTokens } = byId.get(item.model)!;
          return JSON.stringify(item.effort) === JSON.stringify(effort) && item.anthropicMaxTokens === anthropicMaxTokens
            ? item : { ...item, effort, anthropicMaxTokens };
        };
        if (models.some(item => refreshCapabilities(item) !== item)) {
          void writeApiSettings(profileId, prior => operation.signal.aborted ? prior :
            { ...prior, models: prior.models.map(refreshCapabilities) }).catch(() => { if (!operation.signal.aborted) setFailure(t.error); });
        }
      })
      .catch(error => {
        if (operation.signal.aborted) return;
        setCatalog({ status: 'error', models: [], error: discoveryFailure(error) });
      });
    return () => operation.abort();
  }, [visible, profileId, credential?.id, credential?.key, credential?.provider, credential?.baseUrl, refresh, browseCatalog]);

  function showDiscovery(id: string) {
    if (inSettings) setShowCatalog(true);
    setRevealCatalog(id);
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const trimmed = key.trim();
    if (!trimmed || savingKey) return;
    const normalized = provider === 'custom' ? normalizeBaseUrl(baseUrl) : undefined;
    if (provider === 'custom' && !normalized) { setFailure(t.baseUrlInvalid); return; }
    const next: Credential = { id: crypto.randomUUID(), provider, key: trimmed, label: label.trim().slice(0, 60), ...(normalized ? { baseUrl: normalized } : {}) };
    setSavingKey(true);
    void persist(next).then(() => {
      setSelected(next.id); setLabel(''); setKey(''); setFailure(''); setAdding(false);
      showDiscovery(next.id);
    }).catch(() => setFailure(t.error)).finally(() => setSavingKey(false));
  }

  function closeRename(id: string) {
    setRename(undefined);
    // Restore focus after the edit button remounts.
    requestAnimationFrame(() => renameButtons.current.get(id)?.focus());
  }

  function remove(item: Credential) {
    if (inSettings && item.id === credential?.id) setShowCatalog(false);
    void removeAiKey(profileId, item.id).catch(() => setFailure(t.error));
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
    const choice = modelChoice(credential, model, catalog);
    if (!choice.success) { setFailure(t.error); return; }
    const next = mergeModel(models, choice.data);
    if (!writingModelList.safeParse(next).success) { setFailure(t.modelsFull); return; }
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
      if (!choice.success) { setFailure(t.error); return; }
      next = mergeModel(next, choice.data);
      lastId = writingModelIdentity(choice.data);
    }
    if (next === models) { setPicked([]); return; }
    if (!writingModelList.safeParse(next).success) { setFailure(t.modelsFull); return; }
    saveAdded(next, lastId);
  }

  function saveAdded(next: WritingModel[], lastId?: string) {
    const keep = activeModel && next.some(item => writingModelIdentity(item) === activeModel && credentialFor(credentials, item)) ? activeModel : lastId;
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
      if (current.length >= room) { setFailure(t.modelsFull); return current; }
      setFailure('');
      return [...current, id];
    });
  }

  function selectAddable() {
    const capacity = room - picked.length;
    if (capacity <= 0) { setFailure(t.modelsFull); return; }
    const extra = addable.map(item => item.id).filter(id => !picked.includes(id)).slice(0, capacity);
    if (!extra.length) return;
    if (extra.length < addable.filter(item => !picked.includes(item.id)).length) setFailure(t.modelsFull);
    else setFailure('');
    setPicked(current => [...current, ...extra]);
  }

  const vaultInput = (item: Credential) => item.provider === 'deepseek'
    ? { id: item.id, provider: 'custom' as const, label: item.label, baseUrl: legacyDeepSeekBaseUrl, key: item.key }
    : { id: item.id, provider: item.provider as 'openai' | 'anthropic' | 'google' | 'custom', label: item.label, ...(item.baseUrl ? { baseUrl: item.baseUrl } : {}), key: item.key };
  const persist = (item: Credential) => saveAiKey(profileId, vaultInput(item));

  async function backUp() {
    if (vault === 'busy' || !passphrase.trim()) return;
    setVault('busy');
    try {
      const sealed = await sealAiKeys(profileId, passphrase);
      downloadTextFile('lingfern-api-keys.json', JSON.stringify(sealed), 'application/json');
      setVault('prepared');
    } catch { setVault('error'); }
  }

  async function restore(file?: File) {
    if (vault === 'busy' || !passphrase.trim()) return;
    setVault('busy');
    try {
      if (file && file.size > 256_000) throw new Error('API_BACKUP_SIZE');
      const blob = file ? JSON.parse(await file.text()) : await savedAiKeysBlob(profileId);
      if (!blob) { setVault('error'); return; }
      const payload = await openAiKeys(passphrase, blob);
      await mergeAiKeys(profileId, payload);
      setVault('restored');
    } catch { setVault('error'); }
  }

  const Heading = inSettings ? 'h2' : 'h3';
  const openingKey = inSettings && !credentials.length && !adding;
  const savedModels = models.length > 0 && <div className="writing-model-group">
    {!inSettings && <h3 id="writing-models-heading">{t.chooseModel}</h3>}
    {onDone && <p className="writing-model-note">{t.chooseModelHint}</p>}
    <ul ref={savedList} className="writing-saved-models" aria-labelledby={inSettings ? 'api-saved-models-heading' : 'writing-models-heading'}>
      {models.map(item => {
        const id = writingModelIdentity(item);
        const bound = credentialFor(credentials, item);
        const detail = bound ? credentialName(bound) : t.missingKey;
        const source = bound && (inSettings ? item.baseUrl || writingProviderLabel[bound.provider]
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

  const error = failure && <p className="error" role="alert">{failure}</p>;
  const available = credential && catalogOpen && <section id="writing-model-discover" className="writing-model-discover" ref={discovery} tabIndex={-1} aria-label={t.availableModels}>
      <div className="writing-model-source">
        <h3>{t.availableModels}</h3>
        <bdi>{credentialName(credential)}</bdi>
        <p className="writing-model-endpoint" dir="ltr">{credential.provider === 'custom' && credential.baseUrl
          ? credential.baseUrl
          : credential.provider === 'openai' ? 'https://api.openai.com/v1' : credential.provider === 'anthropic' ? 'https://api.anthropic.com/v1' : 'https://generativelanguage.googleapis.com/v1beta'}</p>
        {catalog.status === 'idle' && catalog.models.length > 0 && <p className="writing-model-status" role="status"><WritingIcon name="check"/>{api.verified}</p>}
      </div>
      <div className="writing-actions writing-model-actions">
        <button type="button" className="button" disabled={catalog.status === 'loading'} aria-busy={catalog.status === 'loading'}
          onClick={() => setRefresh(value => value + 1)}>{catalog.status === 'loading' ? t.fetching : t.fetchModels}</button>
        {catalog.models.length > 0 && <button type="button" className="button" aria-pressed={manual} onClick={() => setManual(value => !value)}>{manual ? t.availableModels : t.manualModel}</button>}
      </div>
      {catalog.error && <p className="error" role="alert">{catalog.error}</p>}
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
      {(manual || catalog.models.length === 0) && <form autoComplete="off" className="writing-model-manual" onSubmit={event => { event.preventDefault(); apply(manualId.trim()); }}>
        <label>{t.manualModel}<input autoComplete="off" dir="ltr" required pattern="[a-zA-Z0-9._:\/\-]{1,120}" maxLength={120} value={manualId} onChange={event => { setManual(true); setManualId(event.target.value); }}/></label>
        <button className="primary" disabled={saving || !manualId.trim()}>{t.addModel}</button>
      </form>}
    </section>;

  const addKey = <button ref={addButton} type="button" className="button writing-add-credential" aria-expanded={adding} aria-controls={adding ? 'writing-new-credential' : undefined}
    disabled={savingKey || !!rename} onClick={() => {
      setAdding(!adding); setFailure(''); setKey(''); setLabel('');
      if (!adding) requestAnimationFrame(() => providerButton.current?.focus());
    }}><WritingIcon name={adding ? 'close' : 'plus'}/>{adding ? t.cancel : t.addKey}</button>;

  const keyForm = (adding || (!inSettings && !credentials.length)) && <form autoComplete="off" id="writing-new-credential" className="writing-model-form" onSubmit={add}
    onKeyDown={event => {
      if (!inSettings || event.key !== 'Escape' || savingKey) return;
      event.stopPropagation();
      setAdding(false); setKey(''); setFailure('');
      addButton.current?.focus();
    }}>
    <SettingsPicker variant={inSettings ? 'setting' : 'field'} triggerRef={providerButton} label={t.provider} value={provider}
      options={writingProviderOptions.map(value => ({ value, label: value === 'custom' ? t.customProvider : writingProviderLabel[value] }))}
      onChange={value => { setProvider(writingProvider.parse(value)); setBaseUrl(''); setKey(''); setFailure(''); }}/>
    {provider === 'custom' && <label>{t.baseUrl}<input autoComplete="off" dir="ltr" inputMode="url" placeholder="https://api.deepseek.com" required value={baseUrl}
      onChange={event => { setBaseUrl(event.target.value); if (failure === t.baseUrlInvalid) setFailure(''); }} onBlur={() => { if (baseUrl && !normalizeBaseUrl(baseUrl)) setFailure(t.baseUrlInvalid); }}/></label>}
    <label>{t.keyLabel}<input autoComplete="off" maxLength={60} value={label} onChange={event => setLabel(event.target.value)}/></label>
    <label>{t.aiKey}<input {...secretField} maxLength={4096} required value={key} onChange={event => setKey(event.target.value)}/></label>
    <p className="writing-model-note">{t.keysLocal}</p>
    <button className="primary" disabled={savingKey || !key.trim() || (provider === 'custom' && !normalizeBaseUrl(baseUrl))}>{t.addKey}</button>
  </form>;

  const editField = (caption: string, input: ReactNode) => inSettings ? <label>{caption}{input}</label> : input;
  const keys = <div className="writing-model-group">
      {inSettings ? <div className="api-key-heading">
        <h2 id="writing-keys-heading">{api.credentials}</h2>
        {addKey}
      </div> : credentials.length > 0 && <h3 id="writing-keys-heading">{t.savedKeys}</h3>}
      {openingKey && <p className="writing-model-note">{t.keysLocal}</p>}
      {inSettings && keyForm}
      {credentials.length > 0 && <ul className="writing-credentials" aria-labelledby="writing-keys-heading">
        {credentials.map(item => <li key={item.id}>
          <div className="writing-credential" data-current={item.id === credential?.id && (!inSettings || catalogOpen) || undefined}>
            {rename === item.id
              ? <form autoComplete="off" className="writing-credential-rename" aria-label={`${t.editKey}: ${credentialName(item)}`}
                aria-busy={savingKey || undefined}
                onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeRename(item.id); } }}
                onSubmit={event => {
                  event.preventDefault();
                  if (savingKey) return;
                  const form = new FormData(event.currentTarget);
                  const typed = String(form.get('label') ?? '').trim().slice(0, 60);
                  const typedKey = String(form.get('key') ?? '').trim();
                  // Keep bound models on the updated endpoint.
                  const editableEndpoint = item.provider === 'custom' || item.provider === 'deepseek';
                  let endpointChanged = false;
                  let updated: Credential = { ...item, label: typed, key: typedKey || item.key };
                  if (editableEndpoint) {
                    const typedUrl = String(form.get('baseUrl') ?? '').trim();
                    const fallback = item.baseUrl || (item.provider === 'deepseek' ? legacyDeepSeekBaseUrl : '');
                    const normalized = normalizeBaseUrl(typedUrl || fallback);
                    if (!normalized) { setFailure(t.baseUrlInvalid); return; }
                    endpointChanged = normalized !== normalizeBaseUrl(fallback);
                    updated = { ...updated, provider: 'custom', baseUrl: normalized };
                  }
                  setSavingKey(true);
                  const save = typedKey || endpointChanged ? persist(updated) : renameAiKey(profileId, item.id, typed);
                  void save.then(() => {
                    setFailure('');
                    closeRename(item.id);
                  }).catch(() => setFailure(t.error)).finally(() => setSavingKey(false));
                }}>
                {editField(t.keyLabel, <input autoComplete="off" name="label" aria-label={t.keyLabel}
                  placeholder={inSettings ? undefined : t.keyLabel} defaultValue={customLabel(item)} maxLength={60} autoFocus/>)}
                {(item.provider === 'custom' || item.provider === 'deepseek') && editField(t.baseUrl,
                  <input name="baseUrl" dir="ltr" inputMode="url" aria-label={t.baseUrl}
                    defaultValue={item.baseUrl || (item.provider === 'deepseek' ? legacyDeepSeekBaseUrl : '')}
                    placeholder="https://api.deepseek.com" maxLength={300} required autoComplete="off" spellCheck={false}/>)}
                {editField(t.aiKey, <input {...secretField} name="key" aria-label={t.aiKey}
                  placeholder={inSettings ? undefined : t.aiKey} maxLength={4096}/>)}
                <p className="writing-model-note">{t.keepKey}</p>
                <div className="writing-actions">
                  <button className="button" type="submit" disabled={savingKey}>{t.save}</button>
                  <button className="button" type="button" disabled={savingKey} onClick={() => closeRename(item.id)}>{t.cancel}</button>
                </div>
              </form>
              : <button type="button" className="button writing-credential-open"
                aria-pressed={inSettings ? undefined : item.id === credential?.id}
                aria-label={inSettings ? `${t.availableModels}: ${credentialName(item)}` : undefined}
                aria-expanded={inSettings ? catalogOpen && item.id === credential?.id : undefined}
                aria-controls={inSettings && catalogOpen && item.id === credential?.id ? 'writing-model-discover' : undefined}
                onClick={() => {
                  if (inSettings && catalogOpen && item.id === credential?.id) { setShowCatalog(false); return; }
                  setSelected(item.id); setAdding(false); setKey(''); showDiscovery(item.id);
                }}>
                <span dir="auto">{customLabel(item) || (item.provider === 'custom' ? t.customProvider : writingProviderLabel[item.provider])}</span>
                <small>{item.baseUrl || (customLabel(item) && writingProviderLabel[item.provider])} ····{item.key.slice(-4)}</small>
                {inSettings && <span className="api-disclosure-chevron" aria-hidden="true"/>}
              </button>}
            {rename !== item.id && <>
              <button type="button" className="button writing-icon-button" aria-label={`${t.editKey}: ${credentialName(item)}`} title={t.editKey} disabled={adding || savingKey || !!rename}
                ref={node => { const map = renameButtons.current; if (node) map.set(item.id, node); else map.delete(item.id); }}
                onClick={() => { setSelected(item.id); setRename(item.id); }}><WritingIcon name="rename"/></button>
              <button type="button" className="button writing-icon-button" aria-label={`${t.remove}: ${credentialName(item)}`} onClick={() => remove(item)}><WritingIcon name="trash"/></button>
            </>}
          </div>
          {inSettings && item.id === credential?.id && available}
        </li>)}
      </ul>}

      {!inSettings && <>{credentials.length > 0 && addKey}{keyForm}</>}
    </div>;

  return <div className="writing-model-settings">
    {inSettings ? <>
      <section className="settings-card api-card" aria-labelledby="writing-keys-heading">
        {keys}
        {error}
      </section>
      <section className="settings-card api-card" aria-labelledby="api-models-heading">
        <h2 id="api-models-heading">{api.modelAssignments}</h2>
        {assignments}
        {savedModels && <div className="api-saved-models">
          <h3 id="api-saved-models-heading">{t.models}</h3>
          {savedModels}
        </div>}
      </section>
    </> : <>{savedModels}{keys}{error}{available}</>}
    <section className={inSettings ? 'writing-model-sync settings-card api-card' : 'writing-model-sync'} aria-labelledby="writing-model-sync-heading">
      <Heading id="writing-model-sync-heading">{api.vaultBackup}</Heading>
      <div className="writing-model-sync-body">
        <p className="writing-model-note">{api.vaultHint}</p>
        <label>{t.passphrase}<input {...secretField} maxLength={200} value={passphrase} aria-description={t.passphraseHint}
          disabled={vault === 'busy'} onChange={event => { setPassphrase(event.target.value); setVault('idle'); }}/></label>
        <div className="writing-actions">
          <button type="button" className="button" disabled={vault === 'busy' || !passphrase.trim()} aria-busy={vault === 'busy'} onClick={() => void backUp()}>{inSettings && <WritingIcon name="download"/>}{api.exportKeys}</button>
          <label className="button writing-file">{inSettings && <WritingIcon name="upload"/>}{api.importKeys}<input type="file" accept=".json" disabled={vault === 'busy' || !passphrase.trim()} onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
            if (file) void restore(file);
          }}/></label>
          <button type="button" className="button" disabled={vault === 'busy' || !passphrase.trim()} onClick={() => void restore()}>{inSettings && <WritingIcon name="restore"/>}{api.restoreLegacy}</button>
        </div>
        {(vault === 'prepared' || vault === 'restored') && <p role="status" className="writing-model-status">{vault === 'prepared' ? api.keysPrepared : t.keysRestored}</p>}
        {vault === 'error' && <p role="alert" className="error">{t.error}</p>}
      </div>
    </section>
  </div>;
}
