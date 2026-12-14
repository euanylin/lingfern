import { useEffect, useRef, useState } from 'react';
import { db, profiles, settings } from '../data/db';
import { languageOptions } from '../locales';
import type { IpaLanguage } from './ipaInventories';

// Keep the Settings order, with one Mandarin inventory for both Chinese scripts.
export const ipaLanguages = [...new Set(languageOptions.map(({ value }): IpaLanguage =>
  value === 'zh-Hans' || value === 'zh-Hant' ? 'zh' : value))];

// An unmarked reference chart still remembers a valid choice for Simple.
export type IpaPreferences = { primary: IpaLanguage; comparison?: IpaLanguage; reference?: boolean; marks: boolean; phonemesOnly?: boolean };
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

// Like the tree draft, this is a local, profile-scoped tool setting. Do not emit a new sync event.
export function useIpaPreferences(profileId: string, disabled: boolean) {
  const key = `profile:${profileId}:ipaChart`;
  const [value, setValue] = useState<IpaPreferences>();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const revision = useRef(0);
  useEffect(() => {
    if (disabled) return;
    let cancelled = false;
    void settings.get(key).then(row => {
      if (!cancelled) setValue(readIpaPreferences(row?.value));
    }, () => {
      if (!cancelled) { setValue(defaults); setError(true); }
    });
    return () => { cancelled = true; };
  }, [key, disabled]);

  function save(next: IpaPreferences) {
    if (!value || disabled || pending) return;
    const request = ++revision.current;
    setPending(true);
    setError(false);
    void db.transaction('rw', settings, profiles, async () => {
      const [active, profile] = await Promise.all([settings.get('activeProfile'), profiles.get(profileId)]);
      if (active?.value !== profileId || !profile) throw new Error('IPA_PROFILE_CHANGED');
      await settings.put({ key, value: JSON.stringify(next) });
    }).catch(() => {
      if (revision.current === request) setError(true);
    }).finally(() => {
      // A reload as soon as the selection appears must see the committed row.
      // On failure keep the requested value available for the existing retry.
      if (revision.current !== request) return;
      setValue(next);
      setPending(false);
    });
  }
  return { preferences: value ?? defaults, ready: !!value && !disabled, pending, error, save };
}
