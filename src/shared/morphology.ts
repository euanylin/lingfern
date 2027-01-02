import { analyzeEnglishWord, englishEvidence, tryEnglishSegments } from './morphology-en';
import { analyzeFrenchWord, isFrenchWord } from './morphology-fr';
import * as it from './morphology-it';
import * as es from './morphology-es';
import * as pt from './morphology-pt';
import { picker as de } from './morphology-de';
import * as ru from './morphology-ru';
import * as pl from './morphology-pl';
import * as hu from './morphology-hu';
import * as fi from './morphology-fi';
import * as tr from './morphology-tr';
import * as vi from './morphology-vi';
import * as th from './morphology-th';
import * as ar from './morphology-ar';
import * as he from './morphology-he';
import * as fa from './morphology-fa';
import * as ta from './morphology-ta';
import * as hi from './morphology-hi';
import * as ur from './morphology-ur';
import * as ko from './morphology-ko';
import * as ja from './morphology-ja';
import * as zh from './morphology-zh';
import * as tl from './morphology-tl';
import * as sw from './morphology-sw';
import { turkishHint } from './morphology-tr-route';
import { id, ms, malindoLanguage, malindoSegments, contextHint } from './morphology-malindo';
import { paradigmOrder } from './morphology-paradigm-profiles';
import { dictionaryOrder } from './morphology-profiles';
import { analyzeMorphology, wordSample } from './morphology-input';
import type { WordOptions } from './morphology-engine';
import { wordContextLanguage } from './morphology-context';
import { resolveLanguage } from './tree-language';
import { alphabets, latinOrder, nativeOrder, nearbyLanguage } from './morphology-routes';
export { isEnglishWord } from './morphology-en';
export { exampleWord, morphologyView } from './morphology-view';

const additional={it,es,pt,de,ru,pl,hu,fi,id,ms,tr,tl,sw,zh,ja,ko,hi,ur,ta,fa,he,ar,vi,th};
function extra(code:string) {
  const primary=code.toLowerCase().split('-')[0];
  return Object.hasOwn(additional,primary)?additional[primary as keyof typeof additional]:undefined;
}

// Synchronous audits use the same lookup precedence as the browser. The
// browser imports individual modules through data/treeAnalyzers instead.
export function analyzeWord(input:string,options:WordOptions={convention:'standard'}) {
  const choice=options.language??'auto';
  if(choice!=='auto') {
    const analyze=extra(choice)?.analyze??(/^fr(?:-|$)/i.test(choice)?analyzeFrenchWord:analyzeEnglishWord);
    return analyze(input,options);
  }
  if (/^[[(]/.test(input.trim()))return analyzeEnglishWord(input,options);
  if (input.includes('+')) {
    const flat=input.replace(/[+\s⟨⟩-]/gu,'');
    const hint=resolveLanguage('auto',flat).language;
    const native=nativeOrder(flat,hint,options.context);
    for(const code of native){
      const trees=additional[code].analyze(input,options);
      if(trees[0].analysis?.reading)return trees;
    }
    if(native.length)return analyzeMorphology(input,options);
    if(/^[а-яё\p{M}+\s⟨⟩-]+$/iu.test(input))return ru.analyze(input,options);
    const english=tryEnglishSegments(input,options);
    if (english)return english;
    const french=analyzeFrenchWord(input,options);
    if(french[0].analysis?.reading)return french;
    for(const code of dictionaryOrder(input,undefined,true)){
      const result=additional[code].analyze(input,options);
      if(result[0].analysis?.reading)return result;
    }
    for(const code of paradigmOrder(input,undefined,true)){
      const result=additional[code].analyze(input,options);
      if(result[0].analysis?.reading)return result;
    }
    const malindo=malindoSegments(input,options);
    if(malindo)return malindo;
    const turkish=tr.analyze(input,options);
    if(turkish[0].analysis?.reading)return turkish;
    for(const code of latinOrder(input,hint,true)){
      const trees=additional[code].analyze(input,options);
      if(trees[0].analysis?.reading)return trees;
    }
    return french;
  }
  const sample=wordSample(input);
  const target=nearbyLanguage(sample,options.context);
  if(target && additional[target].recognizes(sample))return additional[target].analyze(input,options);
  const detected=resolveLanguage('auto',sample).language;
  const native=nativeOrder(sample,detected,options.context);
  if(native.length){
    const code=native.length===1?native[0]:native.find(code=>additional[code].recognizes(sample))??native[0];
    const trees=additional[code].analyze(input,options);
    // A script-only fallback still belongs to the selected adapter. Match
    // the session runner even when the lexicon has no analysis.
    for(const tree of trees)if(tree.analysis)tree.analysis.language=code;
    return trees;
  }
  if(options.context && /\p{L}\s+\p{L}/u.test(options.context)){
    const hint=contextHint(sample,options.context,wordContextLanguage(sample,options.context));
    const entry=extra(hint);
    if(!Object.hasOwn(alphabets,hint) && entry?.recognizes(sample))return entry.analyze(input,options);
    if(hint==='fr' && isFrenchWord(sample))return analyzeFrenchWord(input,options);
  }
  const english=englishEvidence(sample,options.convention);
  if(english===true)return analyzeEnglishWord(input,options);
  if(isFrenchWord(sample))return analyzeFrenchWord(input,options);
  if (!english) {
    const hint=detected;
    for (const code of dictionaryOrder(sample,hint)) {
      if(additional[code].recognizes(sample))return additional[code].analyze(input,options);
    }
    for (const code of paradigmOrder(sample,hint)) {
      if(additional[code].recognizes(sample))return additional[code].analyze(input,options);
    }
    const language=malindoLanguage(sample,hint);
    if(language)return additional[language].analyze(input,options);
    if(turkishHint(sample,hint) && tr.recognizes(sample) &&
      !(/^[a-z]+$/i.test(sample) && (id.recognizes(sample)||ms.recognizes(sample))))return tr.analyze(input,options);
    for(const code of latinOrder(sample,hint)){
      if(!additional[code].recognizes(sample))continue;
      if(/^[a-z]+$/i.test(sample) && (id.recognizes(sample)||ms.recognizes(sample)||tr.recognizes(sample)))break;
      return additional[code].analyze(input,options);
    }
    if(Object.hasOwn(alphabets,hint))return extra(hint)!.analyze(input,options);
  }
  return analyzeEnglishWord(input,options);
}
