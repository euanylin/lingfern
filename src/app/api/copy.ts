import { messages } from '../../locales';
import type { WritingCopy } from '../writing/copy';

export const apiCopy = messages('api');
export type ApiCopy = typeof apiCopy.en;

export function levelName(t: WritingCopy, level: string) {
  const key = level.toLowerCase() === 'none' ? 'off' : level.toLowerCase();
  return Object.hasOwn(t.effortLevels, key)
    ? t.effortLevels[key as keyof WritingCopy['effortLevels']] : level || t.effortDefault;
}
