import { useState } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { apiFeatures, type ApiFeature } from '../../shared/apiSettings';
import { SettingsPicker } from '../SettingsPicker';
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

  const assignments = <div className="api-defaults">
    <div className="settings-group-list">
      <SettingsPicker label={labels.defaultModel} value={api.modelId ?? useDefault}
        disabled={saving || !options.length} options={[{ value: useDefault, label: t.chooseModel }, ...options]} onChange={value => choose(undefined, value)}/>
      {apiFeatures.map(feature => <SettingsPicker key={feature} label={names[feature]}
        value={api.value?.choices[feature] ?? useDefault} disabled={saving || !options.length}
        options={[{ value: useDefault, label: labels.useDefault }, ...options]} onChange={value => choose(feature, value)}/>)}
    </div>
  </div>;

  return <section className="settings-page api-settings">
    <div className="api-heading">
      <a className="about-back back-button" href="/settings" aria-label={app.settings}><span dir="ltr" aria-hidden="true">←</span></a>
      <h1 dir="ltr">API</h1>
    </div>
    {(error || api.error) && <p role="alert" className="error">{app.saveError}</p>}
    <ModelSettings visible profileId={profileId} t={t} api={labels} credentials={api.credentials} models={api.models} activeModel={api.modelId}
      assignments={assignments}
      onSave={async (next, id) => { await saveApiModels(profileId, api.models, next, id); setError(false); }}
      onError={() => setError(true)}/>
  </section>;
}
