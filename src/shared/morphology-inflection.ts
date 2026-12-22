import { asBase, attach, combine, part, zero, type Category, type Part, type Step } from './morphology-engine';
import type { ParadigmLanguage, WordIndex } from './morphology-paradigms';

// Rewrites used for dictionary compression often include changed stem
// letters. Recover an exponent independently, or keep a whole-word step.
export function inflect(base:Part,word:string,features:string,ending?:string,form=ending,operation='stem change') {
  const pos=base.info.pos as Category;
  if(!ending || !form || !word.endsWith(ending) || word.length<=ending.length) {
    return part(word,{form:word,pos,features,operation},asBase(base,true));
  }
  return attach({word,edge:{base:base.label,from:pos,to:pos,features,weight:0,affix:'-'+form,surface:ending}},base,false);
}

const irregular:Record<ParadigmLanguage,RegExp>={
  de:/^(?:sein|gut|viel)$/,ru:/^(?:человек|ребёнок|идти|хороший|плохой)$/,
  pl:/^(?:być|człowiek|dobry|zły|duży|mały|wielki)$/,hu:/^(?:van|jó)$/,fi:/^(?:olla|hyvä)$/,
};

function german(base:Part,word:string,f:string,dict?:WordIndex):Part {
  const form=base.label;
  if(base.info.pos==='N') {
    const plural=f.includes('Number=Plur');
    if(plural && f.includes('Case=Dat') && word.endsWith('n')) {
      const stem=word.slice(0,-1);
      const pluralStem=dict && [...dict.cells(stem,'N')].some(c=>c.base===form &&
        c.features.includes('Case=Nom') && c.features.includes('Number=Plur'));
      if(pluralStem) {
        const inner=stem===form?base:german(base,stem,'Number=Plur');
        return inflect(inner,word,f,'n');
      }
    }
    // A vowel change alone is not the addition of the final syllable.
    const simple=(w:string)=>w.replaceAll('ä','a').replaceAll('ö','o').replaceAll('ü','u');
    const ending=simple(word).startsWith(simple(form))?word.slice(form.length):word.match(/(?:nen|en|er|es|e|n|s)$/)?.[0];
    return inflect(base,word,f,ending);
  }
  if(base.info.pos==='Adj') {
    if(f.includes('Degree=Sup')) {
      const end=word.match(/e[nrms]?$/)?.[0];
      if(end){
        const stem=word.slice(0,-end.length);
        const suffix=stem.startsWith(form)?stem.slice(form.length):stem.match(/(?:est|st|t)$/)?.[0];
        return inflect(inflect(base,stem,f,suffix),word,f,end);
      }
    }
    return inflect(base,word,f,word.match(/(?:est(?:e[nrms]?)?|er|en|em|es|e)$/)?.[0]);
  }
  if(f.includes('VerbForm=Part')){
    if(f.includes('Tense=Pres'))return inflect(base,word,f,'end');
    const end=word.endsWith('en')?'en':/[dt]et$/.test(word)?'et':'t';
    // A separable particle precedes ge-. Keep both parts of the
    // discontinuous exponent attached to the same verb.
    const first=base.children[0]?.info;
    const boundary=first?.roles==='prefix' && first.form && word.startsWith(first.form+'ge')?first.form.length:0;
    const at=word.indexOf('ge',boundary);
    if(at>=0 && form.startsWith(word.slice(0,at)) && word.endsWith(end) &&
       word.length>at+2+end.length && (!form.startsWith(word.slice(0,at+2)) || /^(?:gehen|geben|gelten|geizen|geigen)$/.test(form.slice(at)))) {
      const stem=asBase(base,true);
      const prefix=word.slice(0,at),body=word.slice(at+2,-end.length);
      stem.info.surface=prefix+body;
      const exponent='ge-…-'+end;
      return combine(word,{form:word,pos:'V',operation:'circumfixation',features:f},stem,
        part(exponent,{form:exponent,roles:'circumfix',features:f}),'around',prefix+'|'+body,true);
    }
    return inflect(base,word,f,end);
  }
  if(f.includes('VerbForm=Inf'))return inflect(base,word,f);
  const ending=f.includes('Tense=Past') && /(?:ete|te)(?:st|n|t)?$/.test(word)
    ? word.match(/(?:ete|te)(?:st|n|t)?$/)?.[0] : word.match(/(?:est|st|et|en|e|t)$/)?.[0];
  if(f.includes('Tense=Past') && /Person=[13] Number=Sing/.test(f) && !word.endsWith('e'))return inflect(base,word,f);
  return inflect(base,word,f,ending);
}

const russianAdjective=/(?:ого|его|ому|ему|ыми|ими|ой|ый|ий|ые|ие|ое|ее|ая|яя|ую|юю|ом|ем|ым|им|ых|их|ей|ою|ею)$/;
const polishAdjective=/(?:iego|ego|iemu|emu|imi|ymi|ich|ych|im|ym|iej|ej|ie|i|y|a|ą|e)$/;

function participle(id:'pl'|'ru',base:Part,word:string,features:string) {
  const end=word.match(id==='ru'?russianAdjective:polishAdjective)?.[0];
  if(!end)return inflect(base,word,features);
  const stem=word.slice(0,-end.length);
  const past=features.includes('Tense=Past'),passive=features.includes('Voice=Pass');
  const exponent=stem.match(id==='pl'?(passive?/(?:on|en|n|t)$/:/ąc$/):passive?
    past?/(?:енн|ённ|нн|т)$/:/(?:ем|им|ом)$/:
    past?/(?:вш|ш)$/:/(?:ущ|ющ|ащ|ящ)$/)?.[0];
  if(!exponent)return inflect(base,word,features,end);
  const part=inflect(base,stem,features.split(' Case=')[0],exponent);
  return inflect(part,word,features,end);
}

function polishVerbalNoun(base:Part,word:string,features:string,dict:WordIndex) {
  const bundle=features.split(' Case=')[0];
  for(const {word:lemma,features:cells} of dict.forms(base.label,'V')){
    if(!cells.some(cell=>cell.startsWith(bundle+' Case=Nom ') && cell.includes('Number=Sing')))continue;
    const form=inflect(base,lemma,lemma===word?features:bundle,lemma.match(/(?:nie|cie)$/)?.[0]);
    if(lemma===word)return form;
    return inflect(form,word,features,word.match(/(?:ami|ach|om|em|a|u)$/)?.[0]);
  }
  return inflect(base,word,features);
}

// A reflexive postfix follows the finite ending. Keep the lexical path
// through the reflexive infinitive and add a surface-oriented analysis
// only if both the active verb and that exact paradigm cell exist.
export function russianPostfix(tree:Part,dict:WordIndex) {
  const word=tree.label,{features,operation}=tree.info;
  if(operation!=='stem change' || !features?.includes('Voice=Mid') || !/с[яь]$/.test(word))return;
  const base=tree.children[0];
  if(base.children[1]?.label!=='-ся')return;
  const verb=base.children[0],finite=word.slice(0,-2);
  const active=features.replace('Voice=Mid','Voice=Act');
  if([...dict.cells(finite,'V')].some(cell=>cell.base===verb.label && cell.features===active)){
    const stem={...verb,info:{...verb.info,roles:verb.info.roles?.replace(/(?:, )?base$/,'')||undefined}};
    return inflect(slavic('ru',stem,finite,active),word,features,word.slice(-2),'ся');
  }
}

function slavic(id:'ru'|'pl',base:Part,word:string,f:string):Part {
  const ru=id==='ru';
  const isVerb=base.info.pos==='V';
  if(isVerb && f.includes('VerbForm=Part') && (ru || f.includes('Case=')))return participle(id,base,word,f);
  if(ru && f.includes('Voice=Mid') && base.children[1]?.label==='-ся')return inflect(base,word,f);
  if(base.info.pos==='Adj') {
    if(!ru && f.includes('Degree=Sup') && word.startsWith('naj')){
      const form=word.slice(3),features=f.replace('Degree=Sup','Degree=Cmp');
      const inner=irregular.pl.test(base.label) && !form.startsWith(base.label.slice(0,2))
        ? inflect(base,form,features,undefined,undefined,'suppletion')
        : slavic(id,base,form,features);
      const tag=base.info.pos as Category;
      return attach({word,edge:{base:inner.label,from:tag,to:tag,affix:'naj-',weight:0,features:f}},inner,false);
    }
    const ending=ru?russianAdjective:f.includes('Degree=Cmp')?/(?:iejsz|ejsz|sz)(?:ego|emu|ymi|ych|ym|y|a|ą|e|ej)$/:polishAdjective;
    return inflect(base,word,f,word.match(ending)?.[0]);
  }
  if(!isVerb) {
    const plural=f.includes('Number=Plur');
    const ending=ru?
      plural?/(?:ами|ями|ьми|ам|ям|ах|ях|ов|ев|ёв|ей|а|я|и|ы)$/:
        /(?:ою|ею|ом|ем|ём|ой|ей|ёй|ью|а|я|о|е|у|ю|и|ы)$/:
      plural?/(?:ami|ach|om|mi|ów|owie|a|y|i|e)$/:
        /(?:owi|iem|em|ie|a|ą|ę|e|i|y|o|u)$/;
    // Genitive plural can have a zero ending despite a changed stem.
    if(plural && f.includes('Case=Gen') && base.label.startsWith(word))return inflect(base,word,f);
    return inflect(base,word,f,word.match(ending)?.[0]);
  }
  if(!ru && f.includes('Mood=Cnd')){
    const end=word.match(/by(?:m|ś|śmy|ście)?$/)?.[0];
    if(end){
      const past=slavic(id,base,word.slice(0,-end.length),'VerbForm=Part');
      return inflect(past,word,f,end);
    }
  }
  const pattern=ru?
    f.includes('VerbForm=Conv')?/(?:вши|ши|в|я|а)(?:ся|сь)?$/:
      f.includes('Tense=Past')?/(?:ли|ла|ло|л)(?:ся|сь)?$/:
        /(?:ете|ите|ёте|ешь|ёшь|ишь|ем|ём|им|ут|ют|ат|ят|ит|ет|ёт|йте|й|и|у|ю)(?:ся|сь)?$/:
    f.includes('Tense=Past') || f.includes('VerbForm=Part')?
      /(?:li|ły|ła|ło|ł)(?:ście|śmy|em|eś|m|ś)?$/:
      /(?:cie|my|sz|ją|ą|ę|m|j|i|e)$/;
  return inflect(base,word,f,word.match(pattern)?.[0]);
}

export function regularAttachment(id:ParadigmLanguage,step:Step,base:Part,explicit:boolean,dict?:WordIndex):Part {
  const {word,edge:{features,from}}=step;
  if(!features)return attach(step,base,explicit);
  if(word===base.label)return zero(base,from,explicit,features);
  if(id==='de' && from==='Adj' && features==='Degree=Cmp' && /ere[nrms]?$/.test(word)){
    const end=word.match(/e[nrms]?$/)![0];
    const comparative=word.slice(0,-end.length);
    if(dict && [...dict.cells(comparative,'Adj')].some(c=>c.base===base.label && c.features===features)){
      const stem=regularAttachment(id,{...step,word:comparative},base,explicit,dict);
      return inflect(stem,word,features,end);
    }
  }
  if(irregular[id].test(base.label) && !word.startsWith(base.label.slice(0,2)) &&
    !(id==='pl' && features.includes('Degree=Sup')))
    return inflect(base,word,features,undefined,undefined,'suppletion');
  if(id==='de')return german(base,word,features,dict);
  if(id==='pl' && dict && features.includes('VerbForm=Vnoun'))return polishVerbalNoun(base,word,features,dict);
  if(id==='ru'||id==='pl')return slavic(id,base,word,features);
  return inflect(base,word,features);
}
