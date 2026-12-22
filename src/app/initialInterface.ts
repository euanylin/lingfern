import { appearanceMode, paletteId, type PaletteId } from '../shared/palettes';
import { db, profiles, saveLanguage, settings, syncClocks, syncEvents } from '../data/db';
import { localeSchema, type Locale } from '../shared/locale';

export type NavDisplay = 'text' | 'icon' | 'both';
export const navDisplay = (value?: string): value is NavDisplay => value === 'text' || value === 'icon' || value === 'both';
export type InitialInterface = { locale: Locale; followBrowser?: true; theme: string; palette: PaletteId; desktopNavDisplay: NavDisplay; mobileNavDisplay: NavDisplay; hasTreeDraft?: true; writingProfileId?: string };
export const defaultInterface = (locale: Locale): InitialInterface => ({ locale, followBrowser: true, theme: 'system', palette: 'basic', desktopNavDisplay: 'text', mobileNavDisplay: 'both' });

export function applyInterfaceDisplay(locale: Locale, desktop: NavDisplay, mobile: NavDisplay, followBrowser = false) {
  const root = document.documentElement;
  root.dataset.desktopNav = desktop;
  root.dataset.mobileNav = mobile;
  try { localStorage.setItem('lingfern-interface-v1', JSON.stringify({ locale, desktop, mobile, followBrowser })); }
  catch { /* The profile remains authoritative when storage is unavailable. */ }
}

// Visiting a public document never creates a learning profile. This module is
// loaded by the reader only when the visitor explicitly changes the language.
export async function saveDocumentLanguage(value: Locale | 'browser') {
  await db.transaction('rw', profiles, settings, syncEvents, syncClocks, async () => {
    const selected = (await settings.get('activeProfile'))?.value;
    const profile = (selected ? await profiles.get(selected) : undefined) ?? await profiles.toCollection().first();
    if (profile) await saveLanguage(profile.id, value);
    else if (value === 'browser') await settings.delete('initialLocale');
    else await settings.put({ key: 'initialLocale', value: localeSchema.parse(value) });
  });
}

// Read presentation settings together before the first client paint; never save defaults.
export async function readInitialInterface(fallback: Locale, checkTreeDraft = false, writingEntry = false): Promise<InitialInterface> {
  return db.transaction('r', profiles, settings, async () => {
    const selected = (await settings.get('activeProfile'))?.value;
    const profile = (selected ? await profiles.get(selected) : undefined) ?? await profiles.toCollection().first();
    if (!profile) {
      const initial = localeSchema.safeParse((await settings.get('initialLocale'))?.value);
      return initial.success ? { ...defaultInterface(initial.data), followBrowser: undefined } : defaultInterface(fallback);
    }
    const [language, theme, desktop, mobile, palette, follow] = await settings.bulkGet(['locale', 'theme', 'desktopNavDisplay', 'mobileNavDisplay', 'palette', 'followBrowser'].map(key => `profile:${profile.id}:${key}`));
    const locale = localeSchema.safeParse(language?.value);
    return {
      locale: locale.success && follow?.value !== '1' ? locale.data : fallback,
      ...((!locale.success || follow?.value === '1') && { followBrowser: true as const }),
      theme: appearanceMode(theme?.value),
      palette: paletteId(palette?.value),
      desktopNavDisplay: navDisplay(desktop?.value) ? desktop.value : 'text',
      mobileNavDisplay: navDisplay(mobile?.value) ? mobile.value : 'both',
      ...(writingEntry && { writingProfileId: profile.id }),
      ...(checkTreeDraft && await settings.where(':id').equals(`profile:${profile.id}:treeDraft`).count() ? { hasTreeDraft: true } : {}),
    };
  });
}
