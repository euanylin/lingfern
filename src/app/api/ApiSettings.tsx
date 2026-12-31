import { useState } from 'react';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { agentLabel, apiFeatures, hasAgentAssignment, type ApiFeature } from '../../shared/apiSettings';
import { writingModelIdentity } from '../../shared/writingAi';
import { SettingsPicker } from '../SettingsPicker';
import { SettingsHeading } from '../SettingsNavigation';
import { copy } from '../i18n';
import { preventRepeatedEnter } from '../ime';
import { McpSettingsCard } from './AssistantMcp';
import { ModelSettings } from './ModelSettings';
import { chooseApiModel, credentialName, modelOption, saveApiModels, useApiSettings } from './useApiSettings';
import { boundCredential } from './credentials';
import { modelName } from './agent';
import { apiCopy } from './copy';
import '../writing/writing.css';
import '../writing/assistant.css';
import './api-fields.css';
import './api-settings.css';

const useDefault = 'default';

export function ApiSettings({ profileId, locale }: { profileId: string; locale: Locale }) {
  const api = useApiSettings(profileId);
  const t = messages('writing')[locale], labels = apiCopy[locale], app = copy[locale];
  const [saving, setSaving] = useState(false), [error, setError] = useState(false);
  const { reading, listening } = messages('firstRun_firstRunCopy')[locale];
  const names = { writing: t.title, reading, listening };
  const options = api.available.map(choice => modelOption(choice, api.available));
  function choose(feature: ApiFeature | undefined, value: string) {
    setSaving(true); setError(false);
    void chooseApiModel(profileId, feature, value === useDefault ? undefined : value, 'assignment', api.automatic)
      .catch(() => setError(true)).finally(() => setSaving(false));
  }

  function assignment(feature?: ApiFeature) {
    const id = feature ? api.value?.choices[feature] : api.modelId;
    const selected = api.available.find(model => model.id === id);
    const unpaired = !selected && agentLabel(id);
    const missing = id && !selected ? api.models.find(model => writingModelIdentity(model) === id) : undefined;
    const inactive = missing && (boundCredential(api.credentials,missing)?.disabled ? t.keyDisabled : t.missingKey);
    return <SettingsPicker floating menuTitle={t.chooseModel} key={feature ?? useDefault} label={feature ? names[feature] : labels.defaultModel}
      value={id ?? useDefault} disabled={saving || (!options.length && !missing && !unpaired)}
      display={selected ? modelName(selected.item) : unpaired || missing?.model}
      displayDetail={selected ? credentialName(selected.credential) : unpaired ? 'MCP' : inactive}
      options={[{ value: useDefault, label: feature ? labels.useDefault : t.chooseModel }, ...options]}
      onChange={value => choose(feature, value)}/>;
  }

  const assignable = !!(api.available.length || api.models.length || hasAgentAssignment(api.value));
  const assignments = <div className="api-defaults settings-group-list">
    {assignable ? <>{assignment()}{apiFeatures.map(assignment)}</> :
      <p className="writing-model-note">{labels.summary.choose}</p>}
  </div>;

  return <section className="settings-page api-settings api-fields" onKeyDownCapture={preventRepeatedEnter}>
    <SettingsHeading locale={locale} title={t.assistant}/>
    {(error || api.error) && <p role="alert" className="error">{t.error}</p>}
    {api.unavailable && <p role="alert" className="error">{labels.unavailableKeys}</p>}
    {!api.ready ? <p role="status">{app.loading}</p> : !api.error && <ModelSettings visible choices={api.available} profileId={profileId} locale={locale} api={labels} credentials={api.credentials} models={api.models} activeModel={api.modelId}
      assignments={assignments}
      connections={<McpSettingsCard locale={locale} profileId={profileId} api={api} t={t}/>}
      onSave={async (next, id) => { await saveApiModels(profileId, api.models, next, id); setError(false); }}
      onError={() => setError(true)}/>}
  </section>;
}
