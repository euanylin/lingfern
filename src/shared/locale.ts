import { z } from 'zod';
import { browserLocale, languages } from './languages.ts';
export { browserLocale };

export const localeSchema = z.enum(languages);
export type Locale = z.infer<typeof localeSchema>;
export type ContentLocale = 'zh-Hans' | 'zh-Hant' | 'en';

export function contentLocale(locale: Locale): ContentLocale {
  return locale === 'zh-Hans' || locale === 'zh-Hant' ? locale : 'en';
}

export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function requestLocale(acceptLanguage: string | null): Locale {
  const preferences = (acceptLanguage ?? '').slice(0, 4096).split(',').slice(0, 32).flatMap(value => {
    const match = /^\s*(\*|[a-z]{1,8}(?:-[a-z0-9]{1,8})*)\s*(?:;\s*q=(0(?:\.\d{1,3})?|1(?:\.0{1,3})?))?\s*$/i.exec(value);
    const quality = Number(match?.[2] ?? 1);
    return match ? [{ language: match[1], quality }] : [];
  }).sort((a, b) => b.quality - a.quality);
  // A wildcard cannot override an explicit weight for the default language.
  const explicitEnglish = preferences.some(item => item.language.toLowerCase() === 'en');
  return browserLocale(preferences.flatMap(({ language, quality }) => {
    if (!quality || language === '*' && explicitEnglish) return [];
    return [language === '*' ? 'en' : language];
  }));
}
