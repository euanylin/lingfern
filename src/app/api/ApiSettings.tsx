import { useState } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { apiFeatures, type ApiFeature } from '../../shared/apiSettings';
import { writingModelIdentity } from '../../shared/writingAi';
import { SettingsPicker } from '../SettingsPicker';
import { SettingsHeading } from '../SettingsNavigation';
import { copy } from '../i18n';
import { ModelSettings } from './ModelSettings';
import { chooseApiModel, credentialName, saveApiModels, useApiSettings } from './useApiSettings';
import { apiCopy } from './copy';
import '../writing/writing.css';
import '../writing/assistant.css';
import './api-settings.css';

const useDefault = 'default';

export function ApiSettings({ profileId, locale }: { profileId: string; locale: Locale }) {
  const api = useApiSettings(profileId);
  const t = messages('writing')[locale], labels = apiCopy[locale], app = copy[locale];
  const [saving, setSaving] = useState(false), [error, setError] = useState(false);
  const { reading, listening } = messages('firstRun_firstRunCopy')[locale];
  const names = { writing: t.title, reading, listening };
  const options = api.available.map(({ item, id, credential }) => ({ value: id, label: item.model + ' · ' + credentialName(credential) }));
  function choose(feature: ApiFeature | undefined, value: string) {
    setSaving(true); setError(false);
    void chooseApiModel(profileId, feature, value === useDefault ? undefined : value).catch(() => setError(true)).finally(() => setSaving(false));
  }

  function assignment(feature?: ApiFeature) {
    const id = feature ? api.value?.choices[feature] : api.modelId;
    const selected = api.available.find(model => model.id === id);
    const missing = id && !selected ? api.models.find(model => writingModelIdentity(model) === id) : undefined;
    return <SettingsPicker menuTitle={t.chooseModel} key={feature ?? useDefault} label={feature ? names[feature] : labels.defaultModel}
      value={id ?? useDefault} disabled={saving || (!options.length && !missing)}
      display={selected?.item.model ?? missing?.model} displayDetail={selected ? credentialName(selected.credential) : missing && t.missingKey}
      options={[{ value: useDefault, label: feature ? labels.useDefault : t.chooseModel }, ...options]}
      onChange={value => choose(feature, value)}/>;
  }

  const assignments = <div className="api-defaults settings-group-list">
    {assignment()}
    {apiFeatures.map(assignment)}
  </div>;

  return <section className="settings-page api-settings">
    <SettingsHeading locale={locale} title="API" api/>
    {(error || api.error) && <p role="alert" className="error">{t.error}</p>}
    {api.unavailable && <p role="alert" className="error">{labels.unavailableKeys}</p>}
    {!api.ready ? <p role="status">{app.loading}</p> : !api.error && <ModelSettings visible profileId={profileId} t={t} api={labels} credentials={api.credentials} models={api.models} activeModel={api.modelId}
      assignments={assignments}
      onSave={async (next, id) => { await saveApiModels(profileId, api.models, next, id); setError(false); }}
      onError={() => setError(true)}/>}
  </section>;
}
