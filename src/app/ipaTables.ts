import { z } from 'zod';

// Table data: IPA (2026), adapted by Lingfern, CC BY-SA 4.0; see docs/ipa-classification.md.
export const officialIpaChart = 'https://www.internationalphoneticassociation.org/IPAcharts/IPA_charts_EI/IPA_charts_EI.html';
// Validate the English catalogue independently of the detailed chart's layout.
export const ipaSymbols: readonly string[] = [
  'i', 'u', 'ɪ', 'ʊ', 'ə', 'ɛ', 'ʌ', 'ɔ', 'æ', 'ɑ',
  'ɝ', 'ɚ', 'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'oʊ',
  'p', 'b', 't', 'd', 'k', 'ɡ', 'm', 'n', 'ŋ',
  'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h', 'tʃ', 'dʒ', 'ɹ', 'j', 'w', 'l',
];

const entrySchema = z.object({ ipa: z.string().min(1), group: z.enum(['vowel', 'consonant']), category: z.enum(['simple-vowel', 'rhotic-vowel', 'diphthong', 'stop', 'fricative', 'affricate', 'nasal', 'approximant']), voicing: z.enum(['voiceless', 'voiced']).optional(), pair: z.string().optional(), example: z.string().min(1), before: z.string(), bold: z.string().min(1), after: z.string(), transcription: z.string().min(1), audio: z.string().regex(/^\/ipa\/audio\/(?:v2\/)?[a-z]+\.mp3$/), soundAudio: z.string().regex(/^\/ipa\/phonemes\/sound-\d{2}\.mp3$/) }).strict().refine(entry => entry.before + entry.bold + entry.after === entry.example);
export const ipaChartSchema = z.object({ accent: z.string(), reviewStatus: z.string(), entries: z.array(entrySchema).length(ipaSymbols.length) }).strict().refine(chart => new Set(chart.entries.map(entry => entry.ipa)).size === ipaSymbols.length && chart.entries.every(entry => ipaSymbols.includes(entry.ipa)), 'Expected the complete English sound inventory');
export type EnglishEntry = z.infer<typeof entrySchema>;
