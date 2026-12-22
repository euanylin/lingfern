import { eld } from 'eld/extrasmall';
import type { Analysis, TreeDiagram } from './tree-diagram';
import { fallbackPos } from './tree-lexicon';
import { syntaxTerminals } from './tree-validation';

export const analysisLanguages = ['en','zh','ja','ko','fr','de','it','es','pt','ar','tr','hi','id','ru','tl','sw','ms','vi','ur','fa','he','th','ta','fi','hu','pl'];
const detector = eld.newInstance();
detector.setLanguageSubset(analysisLanguages.filter(code=>code!=='id' && code!=='sw'));

// Single characters separated by tree boundaries often have no usable n-grams.
const scripts: [RegExp,string][] = [
  [/\p{Script=Hangul}/u,'ko'], [/\p{Script=Hiragana}|\p{Script=Katakana}/u,'ja'],
  [/\p{Script=Han}/u,'zh'], [/\p{Script=Devanagari}/u,'hi'], [/\p{Script=Thai}/u,'th'],
  [/\p{Script=Tamil}/u,'ta'], [/\p{Script=Hebrew}/u,'he'],
];

export function detectTreeLanguage(input:string) {
  const sample = input.slice(0,1000).normalize('NFC');
  const letters = sample.replace(/[^\p{L}]/gu,'');
  if (!letters) return 'en';
  const latin = letters.match(/\p{Script=Latin}/gu)?.length ?? 0;
  const result = detector.detect(sample);
  if (latin * 2 <= letters.length) {
    if (/\p{Script=Arabic}/u.test(letters)) {
      if (/[ٹڈڑںھہے]/u.test(letters)) return 'ur';
      return result.language === 'fa' || result.language === 'ur' ? result.language : 'ar';
    }
    for (const [pattern,language] of scripts) if (pattern.test(letters)) return language;
    // Scripts outside the manual menu should not be fed to the English parser.
    const broader = eld.detect(sample);
    if (/\p{Script=Cyrillic}/u.test(letters)) return broader.isReliable() ? broader.language : 'ru';
    return broader.language || 'und';
  }
  if (result.language === 'en') return 'en';
  const words = sample.toLowerCase().match(/\p{L}+/gu) ?? [];
  // ELD has Malay but no separate Indonesian or Swahili profiles.
  const swahili = /^(?:kiswahili|habari|watoto|kitabu|vitabu|shuleni|sana|nzuri|asante|mimi|yangu|(?:ni|u|a|tu|wa)(?:na|li|ta)[a-z]{3,})$/;
  if (words.filter(word=>swahili.test(word)).length >= 2) return 'sw';
  if (result.language === 'ms' && /\b(?:indonesia|karena|bisa|kantor|sedang|buku-buku)\b/iu.test(sample)) return 'id';
  // On short English inputs, check the same offline lexicon as the parser.
  if (words.length <= 8 && words.every(word=>/^(?:a|an|the|i|he|she|it|we|they|is|are|was|were)$/.test(word) || !!fallbackPos(word))) return 'en';
  if (result.isReliable()) return result.language;
  if (words.length >= 3) {
    const broader = eld.detect(sample);
    if (broader.isReliable() && !analysisLanguages.includes(broader.language)) return broader.language;
  }
  // Distinctive function words and greetings help with fragments below ELD's minimum.
  if (words[0] && words.length <= 4) {
    if (/^(?:je|nous|vous|bonjour|merci)$/.test(words[0])) return 'fr';
    if (/^(?:hola|gracias|ellos|ellas|nosotros)$/.test(words[0])) return 'es';
    if (/^(?:ich|wir|ihr|danke|hallo)$/.test(words[0])) return 'de';
  }
  // Avoid disabling the local English parser for names and short ambiguous phrases.
  if (result.language && /[^\p{ASCII}]/u.test(letters)) return result.language;
  return 'en';
}

export function selectedLanguage(info:Analysis) {
  return info.autoLanguage ? 'auto' : info.language;
}

export function resolveLanguage(choice:string, text:string) {
  const autoLanguage = choice === 'auto';
  return { autoLanguage, language:autoLanguage ? detectTreeLanguage(text) : choice };
}

export function diagramLanguage(tree:TreeDiagram, choice:string) {
  if (choice !== 'auto') return {language:choice,autoLanguage:false};
  const words = syntaxTerminals(tree).map(label=>label.split('|',1)[0]).join(' ');
  return resolveLanguage(choice,words);
}
