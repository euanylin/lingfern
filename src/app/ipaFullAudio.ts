import { z } from 'zod';
import { fullVowels, fullConsonants, nonPulmonic, otherSymbolRows, affricates, tieBarExamples } from './fullIpa';
import { ipaSymbols } from './ipaTables';

// The reference and comparison charts differ only in their example rows.
const commonSounds = [
  ...fullVowels.flatMap(row => row.cells.flatMap(([, left, right]) => [left, right])),
  ...fullConsonants.flatMap(([, ...cells]) => cells.flat()),
  ...nonPulmonic.flatMap(([, rows]) => rows.map(([symbol]) => symbol)),
  ...otherSymbolRows.flatMap(([symbols]) => [...symbols]),
].filter(symbol => symbol !== null && symbol !== '—');
export const referenceSounds: readonly string[] = [...commonSounds, ...tieBarExamples.map(([ipa]) => ipa)];
export const chartSounds: readonly string[] = [...commonSounds, ...affricates.map(([ipa]) => ipa)];
export const englishSamples = new Set(ipaSymbols.filter(ipa => !chartSounds.includes(ipa)));
export const fullIpaSoundSymbols = [...chartSounds, ...englishSamples];

export const fullIpaAudioSchema = z.object({
  version: z.literal(1),
  entries: z.array(z.object({
    ipa: z.string().min(1),
    soundAudio: z.string().regex(/^\/ipa\/phonemes\/sound-\d{2,3}\.mp3$/),
  }).strict()).length(fullIpaSoundSymbols.length),
}).strict().refine(data => new Set(data.entries.map(entry => entry.ipa)).size === fullIpaSoundSymbols.length
  && data.entries.every(entry => fullIpaSoundSymbols.includes(entry.ipa)), 'Expected every independent sound in the full IPA chart');
