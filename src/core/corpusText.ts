import type { Lesson } from '../shared/content';

export function local(en: string, hans: string, hant: string): Lesson['goal'] {
  return { en, 'zh-Hans': hans, 'zh-Hant': hant };
}

export const english = (en: string) => local(en, en, en);
