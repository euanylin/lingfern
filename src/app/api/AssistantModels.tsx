import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { writeApiSettings } from '../../data/apiSettings';
import { effectiveApiModel } from '../../shared/apiSettings';
import type { Locale } from '../../shared/locale';
import type { EffortOptions } from '../../shared/writingAi';
import { SettingsPicker } from '../SettingsPicker';
import type { WritingCopy } from '../writing/copy';
import { WritingIcon } from '../writing/WritingIcon';
import { AgentSettings } from './AgentSettings';
import { FastMode } from './FastMode';
import { modelLabel, modelName } from './agent';
import { apiCopy, levelName } from './copy';
import { ModelSettings } from './ModelSettings';
import { credentialName, useApiSettings } from './useApiSettings';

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

  function changeEffort(level: string) {
    if (!selectedModel || api.switching || level === selectedEffort) return;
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

  return { ...api, profileId, selectedModel, selectedEffort, savedEffort, changeEffort, onError };
}

type AssistantModels = ReturnType<typeof useAssistantModels>;

export function AssistantModelSettings({ api, locale, t, visible, onDone }: {
  api: AssistantModels; locale: Locale; t: WritingCopy; visible: boolean; onDone: () => void;
}) {
  const [error, setError] = useState(false);
  useLayoutEffect(() => { if (!visible) setError(false); }, [visible]);
  return <div className="writing-chat-settings" hidden={!visible}>
    {visible && <AgentSettings locale={locale} key={api.profileId} api={api} t={t} onDone={onDone}/>}
    <ModelSettings visible={visible} choices={api.available} profileId={api.profileId} locale={locale} api={apiCopy[locale]} credentials={api.credentials}
      models={api.models} activeModel={api.active?.id} onSave={(next, id) => api.persistModel(id, next)}
      onDone={onDone} onError={() => setError(true)}/>
    {api.unavailable && <p className="error" role="alert">{apiCopy[locale].unavailableKeys}</p>}
    {(error || api.error) && <p className="error" role="alert">{t.error}</p>}
  </div>;
}

// Track the pointer continuously without storing intermediate choices. Keep
// the native range's discrete keyboard and assistive-technology controls.
function useEffortSlider(current: number, count: number, commit: (index: number) => void) {
  const gesture = useRef<{ id: number; origin: number; span: number; start: number; offset: number; index: number; moving: boolean } | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<number>();
  const steps = Math.max(0, count - 1);
  const index = preview ?? current;
  const position = steps ? Math.max(0, index) / steps : .5;
  function reset() {
    gesture.current = null;
    rail.current?.removeAttribute('data-dragging');
    rail.current?.style.removeProperty('--effort-progress');
    setPreview(undefined);
  }
  function track(event: PointerEvent<HTMLInputElement>, release = false) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    const position = Math.max(0, Math.min(1, (event.clientX - drag.origin - drag.offset) / drag.span));
    const closest = Math.round(position * steps);
    if (release) {
      reset();
      if (closest !== current) commit(closest);
    } else {
      // Only crossing a stop changes the label or accessible range value.
      // Between stops, move the visual track without rendering the menu.
      if (!drag.moving && Math.abs(event.clientX - drag.start) > 2) {
        drag.moving = true;
        rail.current?.setAttribute('data-dragging','');
      }
      if (drag.moving) rail.current?.style.setProperty('--effort-progress', String(position));
      if (closest !== drag.index) {
        drag.index = closest;
        setPreview(closest);
      }
    }
  }
  function cancel(event: PointerEvent<HTMLInputElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    reset();
  }
  return {
    rail, position, index,
    input: {
      min: 0, max: steps, step: 1,
      onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (current >= 0 || !['Home','End','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageUp','PageDown','Enter',' '].includes(event.key)) return;
        event.preventDefault();
        commit(event.key === 'End' ? steps : 0);
      },
      onPointerDown(event: PointerEvent<HTMLInputElement>) {
        if (gesture.current || !event.isPrimary || event.button !== 0 || matchMedia('(forced-colors: active)').matches) return;
        event.preventDefault();
        const input = event.currentTarget;
        const rect = input.getBoundingClientRect();
        const style = getComputedStyle(input);
        const half = parseFloat(style.getPropertyValue('--thumb')) / 2;
        const rtl = style.direction === 'rtl';
        const origin = rtl ? rect.right - half : rect.left + half;
        const span = Math.max(1, rect.width - 2 * half) * (rtl ? -1 : 1);
        const distance = current < 0 ? Infinity : event.clientX - (origin + position * span);
        input.focus({ preventScroll: true });
        input.setPointerCapture(event.pointerId);
        gesture.current = { id: event.pointerId, origin, span, start: event.clientX, offset: Math.abs(distance) <= half ? distance : 0, index:current, moving:false };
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
  api: AssistantModels; t: WritingCopy; model: string; effort?: EffortOptions; showChoices: () => void;
}) {
  const { selectedEffort, switching, changeEffort } = api;
  const levels = [...new Set(effort?.levels)];
  // With no advertised default, leave the track unselected until an explicit choice.
  const current = levels.indexOf(selectedEffort || effort?.defaultLevel || '');
  const slider = useEffortSlider(current, levels.length, index => changeEffort(levels[index]));
  const level = levels[slider.index] ?? '';
  const label = levelName(t, level);
  const valueText = !selectedEffort && slider.index === current && level ? t.effortDefault + ' · ' + label : label;
  const restore = t.restore + ' · ' + t.effortDefault;
  return <div className="writing-model-effort" role="group" aria-label={effort ? t.effort : t.fastMode}>
    <FastMode api={api} t={t}/>
    <button type="button" className="writing-effort-heading" data-initial-focus="" aria-label={t.chooseModel}
      aria-description={model} aria-haspopup="listbox" aria-disabled={switching} title={model}
      onClick={() => { if (!switching) showChoices(); }}
      onKeyDown={event => {
        if (!switching && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault(); showChoices();
        }
      }}>
      <bdi>{effort ? label : t.fastMode}</bdi>
      <span><bdi>{model}</bdi><WritingIcon name="chevron"/></span>
    </button>
    {effort && <><div className="writing-effort-slider" data-unset={slider.index<0 || undefined} style={{ '--effort-progress': slider.position } as CSSProperties}>
      <div className="writing-effort-track" ref={slider.rail} aria-hidden="true">
        <span className="writing-effort-fill"/>
        <div className="writing-effort-stops">{levels.map(key => <span key={key}/>)}</div>
        <span className="writing-effort-thumb"/>
      </div>
      <input type="range" {...slider.input} value={Math.max(0,slider.index)}
        aria-label={t.effort} aria-valuetext={valueText} title={levels.map(level=>levelName(t,level)).join(' · ')}
        disabled={switching || levels.length === 1 && current >= 0}/>
    </div>
    <button type="button" className="writing-effort-reset" aria-label={restore} title={restore}
      aria-disabled={!selectedEffort || switching} onClick={() => changeEffort('')}>
      <WritingIcon name="restore"/>
    </button></>}
  </div>;
}

export function AssistantModelPicker({ api, t, disabled, trigger, onOpen }: {
  api: AssistantModels; t: WritingCopy; disabled: boolean; trigger: RefObject<HTMLButtonElement | null>; onOpen: () => void;
}) {
  const { available: availableModels, selectedModel, savedEffort, switching } = api;
  const effort = api.active?.item.effort?.levels.length ? api.active.item.effort : undefined;
  function chooseModel(value: string) {
    if (value === addModel) { onOpen(); return; }
    if (value !== selectedModel && availableModels.some(({ id }) => id === value)) {
      void api.persistModel(value).catch(api.onError);
    }
  }

  const options = useMemo(() => [...availableModels.map(({ item, id, credential }) => ({
    value: id, keepOpen: Boolean(item.effort?.levels.length || item.fast),
    label: item.provider==='mcp'?modelLabel(item,availableModels)
      : availableModels.some(other=>other.id!==id && modelName(other.item)===item.model)
        ? item.model+' · '+credentialName(credential) : item.model,
  })), { value: addModel, label: t.addModel }], [availableModels, t.addModel]);
  const model = options.find(option => option.value === selectedModel)?.label ?? t.chooseModel;
  const detail = [api.fast && t.fastMode,effort?.levels.includes(savedEffort) && levelName(t, savedEffort)].filter(Boolean).join(' · ');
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
    onOpen={api.session ? api.discovery.check : undefined}
    value={selectedModel} display={model} displayDetail={detail || undefined}
    options={options} menuTitle={t.chooseModel} overview={(effort || api.active?.item.fast) && {
      back: t.back,
      render: showChoices => <EffortPanel key={JSON.stringify([selectedModel,effort])} api={api} t={t} model={model} effort={effort} showChoices={showChoices}/>,
    }} onChange={chooseModel}/>;
}
