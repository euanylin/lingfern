import type { Locale } from '../shared/content';
import { languageOptions, messages } from '../locales';
import { docsLabels } from '../locales/docs';
import { browserLocale } from '../shared/locale';
export const copy = messages('app');
export const progressCopy = messages('i18n_progressCopy');
export function initialLocale(): Locale {
  return browserLocale(navigator.languages.length ? navigator.languages : [navigator.language]);
}

export function languageChoices(locale: Locale) {
  return [{ value: 'browser', label: docsLabels[locale].automatic }, ...languageOptions];
}
