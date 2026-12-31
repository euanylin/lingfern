import { graphemePrefix } from './graphemes';
// The same sampling rules serve the synchronous tools and the worker-backed editor.
// Single characters separated by tree boundaries often have no usable n-grams.
const scripts: [RegExp,string][] = [
  [/\p{Script=Hangul}/u,'ko'], [/\p{Script=Hiragana}|\p{Script=Katakana}/u,'ja'],
  [/\p{Script=Han}/u,'zh'], [/\p{Script=Devanagari}/u,'hi'], [/\p{Script=Thai}/u,'th'],
  [/\p{Script=Tamil}/u,'ta'], [/\p{Script=Hebrew}/u,'he'],
];

export function languageSample(input:string) {
  const sample = graphemePrefix(input, 1000).normalize('NFC');
  const letters = sample.replace(/[^\p{L}]/gu,'');
  if (!letters) return 'en';
  const latin = letters.match(/\p{Script=Latin}/gu)?.length ?? 0;
  const nonLatin = latin * 2 <= [...letters].length;
  if (nonLatin) {
    if (/\p{Script=Arabic}/u.test(letters)) {
      if (/[ٹڈڑںھہے]/u.test(letters)) return 'ur';
    } else {
      for (const [pattern,language] of scripts) if (pattern.test(letters)) return language;
    }
  }
  const words = sample.toLowerCase().match(/\p{L}+/gu) ?? [];
  // ELD has Malay but no separate Indonesian or Swahili profiles.
  const swahili = /^(?:kiswahili|habari|watoto|kitabu|vitabu|shuleni|sana|nzuri|asante|mimi|yangu|(?:ni|u|a|tu|wa)(?:na|li|ta)[a-z]{3,})$/;
  const sw = words.filter(word=>swahili.test(word)).length >= 2;
  const id = /\b(?:indonesia|karena|bisa|kantor|sedang|buku-buku)\b/iu.test(sample);
  if (!nonLatin && !sw && !id && englishWords(words)) return 'en';
  return {sample,letters,nonLatin,words,sw,id};
}

export type LanguageSample = Exclude<ReturnType<typeof languageSample>,string>;

export function englishWords(words:string[], known?:(word:string)=>unknown) {
  return words.length <= 8 && words.every(word=>/^(?:a|an|the|i|he|she|it|we|they|is|are|was|were)$/.test(word) || !!known?.(word));
}
