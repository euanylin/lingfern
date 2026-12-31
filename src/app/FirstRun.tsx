import { keyboardClick } from './cardInteraction';
import { replacePageHistory } from './pageHistory';
import { messages } from '../locales';
import { languageChoices } from './i18n';
import { topicSchema } from '../shared/content';
import { useEffect, useId, useRef, useState } from 'react';
import { savePreferences } from '../data/db';
import { initialPreferences, type Preferences } from '../shared/preferences';
import type { Locale } from '../shared/content';
import { SettingsPicker } from './SettingsPicker';

export const firstRunCopy = messages('firstRun_firstRunCopy');
const purposes = ['daily-life', 'study', 'work', 'travel', 'pleasure'] as const;
const themes = topicSchema.options;
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const lastStep = 3;
export function FirstRun({ profileId, initial, locale, followBrowser, onLocale, onSaved, onComplete }: { profileId: string; initial?: Preferences; locale: Locale; followBrowser: boolean; onLocale: (locale: string) => Promise<void>; onSaved: (value: Preferences, open: boolean) => void; onComplete: (keyboard: boolean) => void }) {
  const [value, setValue] = useState<Preferences>(() => {
    if (!initial) return initialPreferences;
    // Legacy unfinished drafts can point to the retired trial step.
    if (!initial.completed) return { ...initial, step: Math.min(lastStep, initial.step) };
    const edit = typeof window !== 'undefined' ? window.history.state?.firstRunEdit : undefined;
    const step = edit?.profileId === profileId && Number.isInteger(edit.step) && edit.step >= 0 && edit.step <= lastStep ? edit.step : 0;
    return { ...initial, step };
  });
  const before = useRef(value), languageChanged = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stepChanged, setStepChanged] = useState(false);
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const live = useRef(true);
  const localeFocus = useRef<HTMLElement | null>(null);
  const t = firstRunCopy[locale];
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { heading.current?.focus({ preventScroll: !stepChanged }); }, [value.step, stepChanged]);
  useEffect(() => {
    if (!busy && localeFocus.current) { localeFocus.current.focus(); localeFocus.current = null; }
  }, [busy]);
  async function changeLocale(locale: string) {
    localeFocus.current = heading.current?.closest('.first-run')?.querySelector<HTMLElement>('.setting-trigger') ?? null;
    setBusy(true); setFailed(false);
    try { await onLocale(locale); languageChanged.current = true; } catch { setFailed(true); } finally { setBusy(false); }
  }
  async function move(step: number, skip = false, keyboard = false) {
    setBusy(true); setFailed(false);
    const finished = step > lastStep;
    const next = { ...value, step: Math.min(lastStep, step), completed: value.completed || finished };
    if (skip && value.step === 1) delete next.purpose;
    if (skip && value.step === 2) next.interests = [];
    if (skip && value.step === 3) { delete next.reading; delete next.listening; }
    try {
      const saved = await savePreferences(profileId, next.completed ? { ...next, step: lastStep } : next, locale, followBrowser,
        { before: before.current, skip, language: languageChanged.current });
      languageChanged.current = false;
      onSaved(saved, live.current);
      // A late save must not undo navigation away from setup.
      if (!live.current) return;
      if (saved.completed) {
        replacePageHistory({ ...history.state, firstRunEdit: finished ? null : { profileId, step: next.step } }, location.href);
      }
      before.current = { ...saved, step: next.step };
      setStepChanged(true); setValue(before.current);
      if (finished) onComplete(keyboard);
    } catch { if (live.current) setFailed(true); } finally { if (live.current) setBusy(false); }
  }
  return <section className="first-run">
    <div className="first-run-top"><button className="back-button" aria-label={t.back} disabled={busy || value.step === 0} onClick={() => void move(value.step - 1)}><span dir="ltr" aria-hidden="true">←</span></button><span>{t.step.replace('{n}', String(value.step + 1))}</span><button className="button" disabled={busy} onClick={event => void move(value.step + 1, true, keyboardClick(event.nativeEvent))}>{t.skip}</button></div>
    <h1 id={headingId} ref={heading} tabIndex={-1}>{t.headings[value.step]}</h1>
    <fieldset key={value.step} disabled={busy} aria-labelledby={headingId} className="first-run-choices" data-step-changed={stepChanged || undefined}>
      {value.step === 0 && <SettingsPicker menuAlign="start" label={t.headings[0]} value={followBrowser ? 'browser' : locale} options={languageChoices(locale)} onChange={value => void changeLocale(value)}/>}
      {value.step === 1 && [undefined, ...purposes].map((purpose, index) => <label className="option" key={purpose ?? 'none'}><input type="radio" name="purpose" checked={value.purpose === purpose} onChange={() => setValue({ ...value, purpose })}/><span>{index === 0 ? t.unsure : t.purposes[index - 1]}</span></label>)}
      {value.step === 2 && <><p className="muted">{t.interestLimit} · {value.interests.length}/5</p>{themes.map((theme, index) => <label className="option" key={theme}><input type="checkbox" disabled={!value.interests.includes(theme) && value.interests.length >= 5} checked={value.interests.includes(theme)} onChange={event => setValue({ ...value, interests: event.target.checked ? [...value.interests, theme] : value.interests.filter(item => item !== theme) })}/><span>{t.themes[index]}</span></label>)}</>}
      {value.step === 3 && <>{(['reading', 'listening'] as const).map(skill => <fieldset key={skill}><legend>{t[skill]}</legend>{[undefined, ...levels].map((level, index) => <label className="option" key={level ?? 'none'}><input type="radio" name={skill} checked={value[skill] === level} onChange={() => setValue({ ...value, [skill]: level })}/><span>{level ? `${level} · ${t.levels[index - 1]}` : t.unsure}</span></label>)}</fieldset>)}</>}
    </fieldset>
    <button className="primary" disabled={busy} onClick={event => void move(value.step + 1, false, keyboardClick(event.nativeEvent))}>{value.step === lastStep ? t.today : t.next}</button>{failed && <p role="alert" className="error">{t.error}</p>}
  </section>;
}
