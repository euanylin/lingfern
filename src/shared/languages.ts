// Keep the static documentation reader independent of the application and its schema library.
export const languages = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'fr', 'es', 'de', 'pt', 'it', 'ru', 'ar', 'hi', 'id'] as const;
export type Language = typeof languages[number];
export const nativeNames: Record<Language, string> = {
  en: 'English', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', ja: '日本語', ko: '한국어',
  fr: 'Français', es: 'Español', de: 'Deutsch', pt: 'Português', it: 'Italiano',
  ru: 'Русский', ar: 'العربية', hi: 'हिन्दी', id: 'Bahasa Indonesia',
};

export function languageChoicesByName() {
  const english = new Intl.DisplayNames('en', { type: 'language', languageDisplay: 'standard' });
  return languages.map(value => ({ value, label: nativeNames[value], lang: value }))
    .sort((a, b) => english.of(a.value)!.localeCompare(english.of(b.value)!, 'en'));
}

export function browserLocale(preferences: readonly string[]): Language {
  for (const language of preferences) {
    if (/^zh(?:-|$)/i.test(language)) {
      try {
        const { script, region } = new Intl.Locale(language);
        if (script === 'Hans' || script === 'Hant') return `zh-${script}`;
        return region === 'TW' || region === 'HK' || region === 'MO' ? 'zh-Hant' : 'zh-Hans';
      } catch { continue; }
    }
    const code = language.toLowerCase().split('-')[0];
    const match = languages.find(item => item === code);
    if (match) return match;
  }
  return 'en';
}
