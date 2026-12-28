import { eld } from 'eld/extrasmall';
import type { LanguageSample } from './tree-language-sample';

export const analysisLanguages = ['en','zh','ja','ko','fr','de','it','es','pt','ar','tr','hi','id','ru','tl','sw','ms','vi','ur','fa','he','th','ta','fi','hu','pl'];
const detector = eld.newInstance();
detector.setLanguageSubset(analysisLanguages.filter(code=>code!=='id' && code!=='sw'));

export function detectSample({sample,letters,nonLatin,words,sw,id}: LanguageSample, english:boolean) {
  const result = detector.detect(sample);
  if (nonLatin) {
    if (/\p{Script=Arabic}/u.test(letters)) return result.language === 'fa' || result.language === 'ur' ? result.language : 'ar';
    // Scripts outside the manual menu should not be fed to the English parser.
    const broader = eld.detect(sample);
    if (/\p{Script=Cyrillic}/u.test(letters)) return broader.isReliable() ? broader.language : 'ru';
    return broader.language || 'und';
  }
  if (result.language === 'en') return 'en';
  if (sw) return 'sw';
  if (result.language === 'ms' && id) return 'id';
  if (english) return 'en';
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
