import { useEffect, useRef, useState } from 'react';
import { db, profiles, settings } from '../data/db';
import { languageOptions } from '../locales';
import type { IpaLanguage } from './ipaInventories';

// Keep the Settings order, with one Mandarin inventory for both Chinese scripts.
export const ipaLanguages = [...new Set(languageOptions.map(({ value }): IpaLanguage =>
  value === 'zh-Hans' || value === 'zh-Hant' ? 'zh' : value))];

// An unmarked reference chart still remembers a valid choice for Simple.
type IpaPreferences = { primary: IpaLanguage; comparison?: IpaLanguage; reference?: boolean; marks: boolean; phonemesOnly?: boolean };
const defaults: IpaPreferences = { primary: 'en', marks: true };
const isLanguage = (value: unknown): value is IpaLanguage => ipaLanguages.some(language => language === value);

export function readIpaPreferences(value?: string): IpaPreferences {
  if (!value || value.length > 256) return defaults;
  try {
    const stored = JSON.parse(value);
    if (!isLanguage(stored?.primary)) return defaults;
    const preferences = { primary: stored.primary, marks: stored.marks !== false, phonemesOnly: stored.phonemesOnly === true || undefined };
    if (stored.reference === true) return { ...preferences, reference: true };
    return {
      ...preferences,
      comparison: isLanguage(stored.comparison) && stored.comparison !== stored.primary ? stored.comparison : undefined,
    };
  } catch { return defaults; }
}

export function selectLanguages(current: IpaPreferences, selected: string[], detailed: boolean): IpaPreferences {
  const { marks, phonemesOnly } = current;
  if (detailed && !selected.length) return { primary: current.primary, marks, phonemesOnly, reference: true };
  const [primary, second] = selected;
  if (!isLanguage(primary) || selected.length > (detailed ? 2 : 1)) return current;
  const comparison = detailed ? second : current.comparison;
  return { primary, marks, phonemesOnly, comparison: isLanguage(comparison) && comparison !== primary ? comparison : undefined };
}

type IpaChange = { selected: string[]; detailed: boolean } | { marks: boolean; phonemesOnly: boolean };
function applyChange(current: IpaPreferences, change: IpaChange): IpaPreferences {
  return 'selected' in change ? selectLanguages(current, change.selected, change.detailed) : { ...current, ...change };
}

// IPA preferences stay on this device.
export function useIpaPreferences(profileId: string, disabled: boolean) {
  const key = `profile:${profileId}:ipaChart`;
  const [value, setValue] = useState<IpaPreferences>();
  const [error, setError] = useState<'read' | 'write'>();
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState(false);
  const revision = useRef(0);
  const unsaved = useRef<IpaChange[]>([]);
  useEffect(() => {
    if (disabled) return;
    const request = ++revision.current;
    unsaved.current = [];
    setError(undefined);
    setValue(undefined);
    setPending(false);
    void settings.get(key).then(row => {
      if (revision.current === request) setValue(readIpaPreferences(row?.value));
    }, () => {
      if (revision.current === request) setError('read');
    });
    return () => { revision.current++; };
  }, [key, disabled, reload]);

  function save(change?: IpaChange) {
    if (!value || disabled || pending) return;
    const request = ++revision.current;
    const changes = change ? [...unsaved.current, change] : unsaved.current;
    setPending(true);
    setError(undefined);
    void db.transaction('rw', settings, profiles, async () => {
      const [active, profile, row] = await Promise.all([settings.get('activeProfile'), profiles.get(profileId), settings.get(key)]);
      if (active?.value !== profileId || !profile) throw new Error('IPA_PROFILE_CHANGED');
      // Replay only this tab's edits against the latest selection, including on retry.
      const next = changes.reduce(applyChange, readIpaPreferences(row?.value));
      await settings.put({ key, value: JSON.stringify(next) });
      return next;
    }).then(next => {
      if (revision.current !== request) return;
      unsaved.current = [];
      setValue(next);
    }, () => {
      if (revision.current !== request) return;
      unsaved.current = changes;
      if (change) setValue(applyChange(value, change));
      setError('write');
    }).finally(() => {
      if (revision.current !== request) return;
      setPending(false);
    });
  }
  function retry() {
    if (disabled || pending) return;
    if (error === 'read') setReload(previous => previous + 1);
    else if (error === 'write') save();
  }
  return { preferences: value ?? defaults, ready: (!!value || error === 'read') && !disabled, pending, error, save, retry };
}
