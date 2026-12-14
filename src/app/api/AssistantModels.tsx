import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { writeApiSettings } from '../../data/apiSettings';
import { effectiveApiModel } from '../../shared/apiSettings';
import type { Locale } from '../../shared/locale';
import type { EffortOptions, WritingModel } from '../../shared/writingAi';
import { SettingsPicker } from '../SettingsPicker';
import type { WritingCopy } from '../writing/copy';
import { WritingIcon } from '../writing/WritingIcon';
import { apiCopy } from './copy';
import { ModelSettings } from './ModelSettings';
import { chooseApiModel, credentialName, saveApiModels, useApiSettings } from './useApiSettings';

const addModel = 'add-model';

// Writing, structure trees and artwork use the Writing assignment, falling back to the profile default.
export function useAssistantModels(profileId: string, onError: () => void, enabled = true) {
  const api = useApiSettings(profileId, 'writing', enabled);
  const selectedModel = api.active?.id ?? '';
  const effort = api.active?.item.effort;
  const savedEffort = api.value?.writingEffort?.modelId === selectedModel ? api.value.writingEffort.level : '';
  const [effortUpdate, setEffortUpdate] = useState<{ modelId: string; level: string; saved?: boolean }>();
  const effortChoice = effortUpdate?.modelId === selectedModel ? effortUpdate.level : savedEffort;
  const selectedEffort = effort?.levels.includes(effortChoice) ? effortChoice : '';
  useLayoutEffect(() => {
    if (effortUpdate && (effortUpdate.modelId !== selectedModel ||
      (effortUpdate.saved && (effortUpdate.level === savedEffort || effortUpdate.level !== selectedEffort)))) setEffortUpdate(undefined);
  }, [effortUpdate, selectedModel, savedEffort, selectedEffort]);

  // Wait for the live query before enabling the new model.
  const [switching, setSwitching] = useState(false);
  useLayoutEffect(() => { setSwitching(false); }, [api.active?.id]);

  async function persistModel(id: string | undefined, next?: WritingModel[]) {
    if (id !== api.active?.id) setSwitching(true);
    try {
      if (next) await saveApiModels(profileId, api.models, next, id, 'writing');
      else await chooseApiModel(profileId, 'writing', id);
    } catch (error) {
      setSwitching(false);
      throw error;
    }
  }

  function changeEffort(level: string) {
    if (!selectedModel || switching || level === selectedEffort) return;
    const update = { modelId: selectedModel, level };
    setEffortUpdate(update);
    void writeApiSettings(profileId, prior => effectiveApiModel(prior, 'writing') !== selectedModel ? prior : {
      ...prior, writingEffort: level ? update : undefined,
    }).then(result => {
      const saved = (result.writingEffort?.level ?? '') === level;
      setEffortUpdate(current => current === update ? (saved ? { ...update, saved } : undefined) : current);
    }).catch(() => {
      setEffortUpdate(current => current === update ? undefined : current);
      onError();
    });
  }

  return { ...api, profileId, switching, persistModel, selectedModel, selectedEffort, savedEffort, changeEffort, onError };
}

type AssistantModels = ReturnType<typeof useAssistantModels>;

export function AssistantModelSettings({ api, locale, t, visible, onDone }: {
  api: AssistantModels; locale: Locale; t: WritingCopy; visible: boolean; onDone: () => void;
}) {
  const [error, setError] = useState(false);
  useLayoutEffect(() => { if (!visible) setError(false); }, [visible]);
  return <div className="writing-chat-settings" hidden={!visible}>
    <ModelSettings visible={visible} profileId={api.profileId} t={t} api={apiCopy[locale]} credentials={api.credentials}
      models={api.models} activeModel={api.active?.id} onSave={(next, id) => api.persistModel(id, next)}
      onDone={onDone} onError={() => setError(true)}/>
    {api.unavailable && <p className="error" role="alert">{apiCopy[locale].unavailableKeys}</p>}
    {(error || api.error) && <p className="error" role="alert">{t.error}</p>}
  </div>;
}

function levelName(t: WritingCopy, level: string) {
  const key = level.toLowerCase() === 'none' ? 'off' : level.toLowerCase();
  return Object.hasOwn(t.effortLevels, key)
    ? t.effortLevels[key as keyof WritingCopy['effortLevels']] : level || t.effortDefault;
}

// Track the pointer continuously without storing intermediate choices. Keep
// the native range's discrete keyboard and assistive-technology controls.
function useEffortSlider(current: number, count: number, commit: (index: number) => void) {
  const gesture = useRef<{ id: number; origin: number; span: number; start: number; offset: number } | null>(null);
  const [preview, setPreview] = useState<{ position: number; moving: boolean }>();
  const steps = Math.max(1, count - 1);
  function track(event: PointerEvent<HTMLInputElement>, release = false) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    const position = Math.max(0, Math.min(1, (event.clientX - drag.origin - drag.offset) / drag.span));
    const closest = Math.round(position * steps);
    if (release) {
      gesture.current = null;
      setPreview(undefined);
      if (closest !== current) commit(closest);
    } else {
      const moving = Math.abs(event.clientX - drag.start) > 2;
      setPreview({ position: moving ? position : closest / steps, moving });
    }
  }
  function cancel(event: PointerEvent<HTMLInputElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    gesture.current = null;
    setPreview(undefined);
  }
  return {
    position: preview?.position ?? current / steps, moving: preview?.moving,
    index: preview ? Math.round(preview.position * steps) : current,
    input: {
      min: 0, max: steps, step: 1,
      onPointerDown(event: PointerEvent<HTMLInputElement>) {
        if (!event.isPrimary || event.button !== 0 || matchMedia('(forced-colors: active)').matches) return;
        event.preventDefault();
        const input = event.currentTarget;
        const rect = input.getBoundingClientRect();
        const style = getComputedStyle(input);
        const half = parseFloat(style.getPropertyValue('--thumb')) / 2;
        const rtl = style.direction === 'rtl';
        const origin = rtl ? rect.right - half : rect.left + half;
        const span = Math.max(1, rect.width - 2 * half) * (rtl ? -1 : 1);
        const distance = event.clientX - (origin + current / steps * span);
        input.focus({ preventScroll: true });
        input.setPointerCapture(event.pointerId);
        gesture.current = { id: event.pointerId, origin, span, start: event.clientX, offset: Math.abs(distance) <= half ? distance : 0 };
        track(event);
      },
      onPointerMove: (event: PointerEvent<HTMLInputElement>) => track(event),
      onPointerUp: (event: PointerEvent<HTMLInputElement>) => track(event, true),
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!gesture.current) commit(event.currentTarget.valueAsNumber);
      },
    },
  };
}

function EffortPanel({ api, t, model, effort, showChoices }: {
  api: AssistantModels; t: WritingCopy; model: string; effort: EffortOptions; showChoices: () => void;
}) {
  const { selectedEffort, switching, changeEffort } = api;
  const levels = [...new Set(effort.levels)];
  // An unadvertised default is a separate stop. Never infer a provider
  // parameter from a translated label or silently set an explicit level.
  const preferred = levels.indexOf(effort.defaultLevel ?? '');
  if (preferred < 0) levels.unshift('');
  const current = selectedEffort ? levels.indexOf(selectedEffort) : Math.max(0, preferred);
  const slider = useEffortSlider(current, levels.length, index => changeEffort(levels[index]));
  const level = levels[slider.index];
  const label = levelName(t, level);
  const valueText = !selectedEffort && slider.index === current && level ? t.effortDefault + ' · ' + label : label;
  const restore = t.restore + ' · ' + t.effortDefault;
  return <div className="writing-model-effort" role="group" aria-label={t.effort}>
    <button type="button" className="writing-effort-heading" data-initial-focus="" aria-label={t.chooseModel}
      aria-description={model} aria-haspopup="listbox" aria-disabled={switching} title={model}
      onClick={() => { if (!switching) showChoices(); }}
      onKeyDown={event => {
        if (!switching && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault(); showChoices();
        }
      }}>
      <bdi>{label}</bdi>
      <span><bdi>{model}</bdi><WritingIcon name="chevron"/></span>
    </button>
    <div className="writing-effort-slider" data-dragging={slider.moving || undefined} style={{ '--effort-progress': slider.position } as CSSProperties}>
      <div className="writing-effort-track" aria-hidden="true">
        <div className="writing-effort-stops">{levels.map(key => <span key={key}/>)}</div>
        <span className="writing-effort-thumb"/>
      </div>
      <input type="range" {...slider.input} value={slider.index}
        aria-label={t.effort} aria-valuetext={valueText}
        disabled={switching || levels.length === 1}/>
    </div>
    <button type="button" className="writing-effort-reset" aria-label={restore} title={restore}
      aria-disabled={!selectedEffort || switching} onClick={() => changeEffort('')}>
      <WritingIcon name="restore"/>
    </button>
  </div>;
}

export function AssistantModelPicker({ api, t, disabled, trigger, onOpen }: {
  api: AssistantModels; t: WritingCopy; disabled: boolean; trigger: RefObject<HTMLButtonElement | null>; onOpen: () => void;
}) {
  const { available: availableModels, selectedModel, savedEffort, switching } = api;
  const effort = api.active?.item.effort;
  function chooseModel(value: string) {
    if (value === addModel) { onOpen(); return; }
    if (value !== selectedModel && availableModels.some(({ id }) => id === value)) {
      void api.persistModel(value).catch(api.onError);
    }
  }

  const options = useMemo(() => [...availableModels.map(({ item, id, credential }) => ({
    value: id, keepOpen: Boolean(item.effort),
    label: availableModels.some(other => other.id !== id && other.item.model === item.model)
      ? item.model + ' · ' + credentialName(credential) : item.model,
  })), { value: addModel, label: t.addModel }], [availableModels, t.addModel]);
  const model = options.find(option => option.value === selectedModel)?.label ?? t.chooseModel;
  const detail = effort?.levels.includes(savedEffort) ? levelName(t, savedEffort) : '';
  useLayoutEffect(() => {
    const button = trigger.current;
    const row = button?.parentElement;
    const name = button?.querySelector('bdi');
    const badge = button?.querySelector<HTMLElement>('.setting-trigger-detail');
    if (!row || !button || !name || !badge) return;
    const fit = () => {
      // Use actual glyph widths, including translated labels and zoom.
      // The omitted detail remains the button's accessible description.
      const spacing = button.offsetWidth - name.parentElement!.offsetWidth;
      badge.toggleAttribute('data-omitted', name.offsetWidth + badge.scrollWidth + spacing > row.clientWidth);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row); observer.observe(name); observer.observe(badge);
    return () => observer.disconnect();
  }, [trigger, model, detail]);
  if (!availableModels.length) return <button type="button" ref={trigger} disabled={disabled} className="button writing-add-model" aria-label={t.addModel} title={t.addModel} onClick={onOpen}>
    <WritingIcon name="sliders"/><span>{t.addModel}</span>
  </button>;
  return <SettingsPicker variant="field" floating triggerRef={trigger} label={t.chooseModel} disabled={disabled} pending={switching}
    value={selectedModel} display={model} displayDetail={detail || undefined}
    options={options} menuTitle={t.chooseModel} overview={effort && {
      back: t.back,
      render: showChoices => <EffortPanel key={selectedModel} api={api} t={t} model={model} effort={effort} showChoices={showChoices}/>,
    }} onChange={chooseModel}/>;
}
