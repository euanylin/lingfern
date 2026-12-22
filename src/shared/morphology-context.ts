import type { RomanceLanguage } from './morphology-romance-lexicon';
import { resolveLanguage } from './tree-language';

export const persons:Record<RomanceLanguage,Record<string,string>>={
  it:{io:'1s',tu:'2s',lui:'3s',lei:'3s',egli:'3s',noi:'1p',voi:'2p',loro:'3p',essi:'3p',esse:'3p'},
  es:{yo:'1s',tú:'2s',vos:'2s',él:'3s',ella:'3s',usted:'3s',nosotros:'1p',nosotras:'1p',vosotros:'2p',vosotras:'2p',ellos:'3p',ellas:'3p',ustedes:'3p'},
  pt:{eu:'1s',tu:'2s',ele:'3s',ela:'3s',você:'3s',nós:'1p',vós:'2p',eles:'3p',elas:'3p',vocês:'3p'},
};

// A Turkish sentence should disambiguate only a word it contains. Keep
// the apostrophe inside proper names and compare its two common shapes.
export function turkishContextWords(text:string):string[]{
  return text.normalize('NFC').toLocaleLowerCase('tr').replaceAll('’',"'").match(/\p{L}+(?:'\p{L}+)?/gu)??[];
}

// Short subjects disambiguate forms such as sono and fui. Require an
// adjacent, distinctive pronoun and a separate word hit in the caller.
export function wordContextLanguage(source:string,context:string) {
  const word=source.trim().normalize('NFC').toLowerCase();
  const words:string[]=context.normalize('NFC').toLowerCase().match(/\p{L}+/gu)??[];
  const subject=words[words.indexOf(word)-1];
  if (subject && !/^(?:tu|lui|esse|vos)$/.test(subject)) {
    for (const [language,subjects] of Object.entries(persons)) {
      if (Object.hasOwn(subjects,subject)) return language;
    }
    // Keep short shared tokens such as "my", "on", "du", "se" and "a"
    // out of the override. The caller still requires a lexical hit.
    if(/^(?:ich|wir|ihr|sie|er)$/.test(subject) ||
        /^(?:der|die|das|dem|den|im|beim|zum|vom|ein|eine|einem|einen)$/.test(subject) && /^\p{Lu}/u.test(source.trim()))return 'de';
    if(/^(?:я|он|она|мы|ты|они|вы|оно)$/.test(subject))return 'ru';
    if(/^(?:oni|wy|dzięki)$/.test(subject))return 'pl';
    if(/^(?:én|ő|ők)$/.test(subject))return 'hu';
    if(/^(?:minä|sinä|hän)$/.test(subject))return 'fi';
  }
  const language=resolveLanguage('auto',context).language;
  if(language==='tr'){
    const key=source.trim().normalize('NFC').toLocaleLowerCase('tr').replaceAll('’',"'");
    if(!turkishContextWords(context).includes(key))return 'und';
  }
  return language;
}
