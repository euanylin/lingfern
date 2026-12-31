import type { Candidate, Category, Part, WordOptions } from './morphology-engine';
import type { ParadigmLanguage } from './morphology-paradigms';

const posNames:Record<string,Category>={
  n:'N',noun:'N',nomen:'N',substantiv:'N',существительное:'N',rzeczownik:'N',főnév:'N',substantiivi:'N',名词:'N',名詞:'N',
  v:'V',verb:'V',глагол:'V',czasownik:'V',ige:'V',verbi:'V',动词:'V',動詞:'V',
  a:'Adj',adj:'Adj',adjective:'Adj',adjektiv:'Adj',прилагательное:'Adj',przymiotnik:'Adj',melléknév:'Adj',adjektiivi:'Adj',形容词:'Adj',形容詞:'Adj',
  adv:'Adv',adverb:'Adv',adverbio:'Adv',наречие:'Adv',przysłówek:'Adv',határozószó:'Adv',adverbi:'Adv',副词:'Adv',副詞:'Adv',
};
const subjects:Record<ParadigmLanguage,Record<string,string>>={
  de:{ich:'1s',du:'2s',er:'3s',es:'3s',wir:'1p',ihr:'2p',sie:'3'},
  ru:{я:'1s',ты:'2s',он:'3sm',она:'3sf',оно:'3sn',мы:'1p',вы:'2p',они:'3p'},
  pl:{ja:'1s',ty:'2s',on:'3sm',ona:'3sf',ono:'3sn',my:'1p',wy:'2p',oni:'3p',one:'3p'},
  hu:{én:'1s',te:'2s',ő:'3s',mi:'1p',ti:'2p',ők:'3p'},
  fi:{minä:'1s',sinä:'2s',hän:'3s',me:'1p',te:'2p',he:'3p'},
};
const governed:Partial<Record<ParadigmLanguage,Record<string,string>>>={
  de:{mit:'Dat',bei:'Dat',dem:'Dat',aus:'Dat',nach:'Dat',von:'Dat',zum:'Dat',zu:'Dat',seit:'Dat',außer:'Dat',
    ohne:'Acc',für:'Acc',durch:'Acc',gegen:'Acc',um:'Acc',des:'Gen',wegen:'Gen',trotz:'Gen',während:'Gen',statt:'Gen'},
  ru:{без:'Gen',от:'Gen',для:'Gen',нет:'Gen',из:'Gen',до:'Gen',у:'Gen',к:'Dat',по:'Dat',над:'Ins',с:'Ins',перед:'Ins',о:'Loc',об:'Loc',в:'Loc',на:'Loc'},
  pl:{bez:'Gen',do:'Gen',dla:'Gen',od:'Gen',ku:'Dat',dzięki:'Dat',przed:'Ins',z:'Ins',w:'Loc',o:'Loc',na:'Loc'},
};
const germanArticle=/^(?:der|die|das|den|dem|des|ein(?:e|er|en|em|es)?)$/;
const germanAuxiliary=/^(?:haben|habe|hast|hat|habt|hatte(?:n|t|st)?|sein|bin|bist|ist|sind|seid|war(?:en|st|t)?)$/;

function germanPerfect(tokens:string[],index:number){
  if(germanAuxiliary.test(tokens[index+1]))return true;
  for(let i=index-1;i>=0;i--){
    if(/^(?:[.,:;!?]|aber|denn|doch|oder|und|weil|dass|wenn)$/.test(tokens[i]))break;
    if(germanAuxiliary.test(tokens[i]))return true;
  }
  return false;
}

function reading(tree:Part,capital:boolean) {
  const {pos,features,operation}=tree.info;
  const bases=tree.children.filter(p=>p.info.pos).map(p=>capital && p.info.pos==='N'?
    p.label[0].toUpperCase()+p.label.slice(1):p.label);
  const title=[pos,...bases,features||operation].filter(Boolean).join(' · ');
  // The picker omits long undifferentiated titles. Keep the full feature
  // bundle on the nodes and use its values for the compact description.
  if(title.length<=80 || !features)return title;
  const values=features.replace(/\b(?:Gender|Case|Number|Mood|Tense|Voice|VerbForm|Aspect|Animacy|Degree)=/g,'');
  return [pos,...bases,values].join(' · ');
}

export function rankParadigms(id:ParadigmLanguage,word:string,choices:Candidate[],options:WordOptions,capital=false) {
  const pos=posNames[options.pos?.trim().toLowerCase()??''];
  const context=options.context?.normalize('NFC').toLowerCase()??'';
  const tokens:string[]=context.match(id==='de'?/\p{L}+|[.,:;!?]/gu:/\p{L}+/gu)??[];
  const index=tokens.indexOf(word);
  let end=index<0?tokens.length:index;
  if(id==='de' && index<0)while(end && !/\p{L}/u.test(tokens[end-1]))end--;
  const prior=tokens[end-1]??'';
  // A preposition can govern a noun across its article and an adjective.
  const articleAt=id==='de' && !germanArticle.test(prior) && /e[nrms]?$/.test(prior)?end-2:end-1;
  const determiner=id==='de' && germanArticle.test(tokens[articleAt])?tokens[articleAt]:'';
  const definiteObject=id==='hu' && index>=0 && /^(?:a|az)$/.test(tokens[index+1]??'');
  const perfect=id==='de' && !!context && germanPerfect(tokens,end) &&
    choices.some(c=>c.tree.info.features?.includes('VerbForm=Part Tense=Past'));
  const subject=perfect?undefined:subjects[id][prior];
  const article=!!determiner ||
    id==='hu' && /^(?:a|az|egy)$/.test(prior) ||
    id==='pl' && /^(?:ten|ta|to|te|ci|tych|tego|tym)$/.test(prior) ||
    id==='ru' && /^(?:этот|эта|эти|этой|тот|та|те)$/.test(prior) ||
    id==='fi' && /^(?:tämä|tuo|nämä|nuo|ne)$/.test(prior);
  const targetCase=governed[id]?.[determiner||prior] ?? (determiner && governed.de?.[tokens[articleAt-1]]);
  const plural=/plural|复数|複數|множественное|monikko|többes|liczba mnoga/.test(context) ||
    article && /^(?:te|ci|tych|эти|те|nämä|nuo|ne)$/.test(prior);
  let ranked=choices.map(({tree,score,uncertain})=>{
    const {pos:tag,features='',operation}=tree.info;
    const match=(key:string,value:string)=>features.includes(key+'='+value);
    let priority=pos?pos===tag?80:-80:0;
    // Prefer an attested noun over a rare inflection unless POS, context or the zero convention
    // overrides it.
    if(!tree.children.length && tag==='N' && (score===2 || score===1 && id==='fi'))priority+=4;
    if(operation==='zero inflection')priority+=options.convention==='zero'?8:-6;
    const stem=tree.children.find(p=>p.info.pos);
    if(tag==='V') {
      if(subject) {
        priority+=17;
        if(match('Person',subject[0]))priority+=12;
        if(subject[1] && match('Number',subject[1]==='p'?'Plur':'Sing'))priority+=8;
        if(subject[2] && match('Gender',subject[2]==='f'?'Fem':subject[2]==='m'?'Masc':'Neut'))priority+=5;
      }
      if(match('Mood','Ind'))priority+=2;
      if(match('Mood','Imp'))priority+=context.endsWith('!')?12:-2;
      if(match('VerbForm','Part')){
        // Inseparable German verbs also form their past participle without ge-.
        const inseparable=id==='de' && /^(?:be|emp|ent|er|ge|miss|ver|zer)/.test(stem?.label??'');
        if(perfect && match('Tense','Past'))priority+=16;
        else if(operation==='circumfixation')priority+=5;
        else priority+=inseparable || id==='de' && match('Tense','Pres')?3:1;
      }
      // Active Polish participles can also be lexical adjectives or
      // nouns. Prefer the attested verbal analysis of a bare -ący form.
      if(id==='pl' && match('VerbForm','Part') && match('Voice','Act') && /ąc[yae]$/.test(word))priority+=4;
      if(id==='hu' && match('VerbForm','Part') && match('Tense','Pres') && /[óő]$/.test(word))priority+=4;
      if(match('VerbForm','Vnoun'))priority-=2;
      if(definiteObject && match('Definite','Def'))priority+=5;
      if(id==='de' && !capital && !features && /en$/.test(word))priority+=5;
      if(id==='de' && !capital && stem && /^(?:sein|haben|werden|können|dürfen|müssen|wollen|sollen|mögen)$/.test(stem.label))priority+=4;
      if(id==='hu' && stem?.label==='van')priority+=4;
      if(id==='hu' && stem?.label==='menik')priority-=2;
      if(id==='fi' && match('Mood','Cnd'))priority+=2;
    }
    if(tag==='N'){
      if(article)priority+=13;
      if(capital)priority+=4;
      if(operation==='compound')priority+=2;
      if(determiner && match('Number','Plur')){
        if(determiner==='die')priority+=3;
        if(!targetCase && (determiner==='den' && match('Case','Dat') || determiner==='der' && match('Case','Gen')))priority+=4;
      }
      if(id==='de' && operation==='inflection' && match('Number','Plur'))priority+=2;
      if(id==='ru' && operation==='suppletion')priority+=3;
      if(id==='pl' && match('Animacy','Anim'))priority+=1;
      if(id==='fi' && operation==='derivation' && word.endsWith('minen'))priority+=3;
      if((id==='fi' || id==='hu' && !match('Case','Nom')) &&
        features.includes('Person[psor]') && operation==='inflection')priority+=3;
    }
    if(tag==='Adj' && features.includes('Degree='))priority+=5;
    if(id==='de' && tag==='Adj' && !uncertain && operation==='derivation' && tree.children[1]?.label==='-end')priority+=4;
    if(tag==='Adj' && features.includes('Case=') && (id==='pl' && /(?:[yi]mi|[yi]ch|ego|emu|ej)$/.test(word)
      || id==='ru' && /(?:[ыи]ми|[ыи]х|[ое]го|[ое]му)$/.test(word)))priority+=3;
    if(tag==='Adv' && operation==='derivation')priority+=2;
    if(targetCase && match('Case',targetCase))priority+=16;
    if(match('Case','Nom') && operation!=='zero inflection')priority+=1;
    if(match('Number','Plur') && plural)priority+=9;
    if(id==='de' && !features && tag==='N' && /(?:heit|keit|ung|schaft|nis)$/.test(word))priority+=3;
    // For deverbal -er nouns a verbal source is stronger than a homograph.
    if(id==='de' && tag==='N'){
      const noun=features?stem:tree;
      if(noun?.children[1]?.label==='-er' && noun.children[0].info.pos==='V')score+=3;
    }
    return {tree,reading:reading(tree,capital),priority,score,uncertain:uncertain||!!pos && pos!==tag};
  });
  if(ranked.length<=6)return ranked;
  // Limit syncretic case readings to leave room for other supported categories unless context
  // rules them out.
  ranked.sort((a,b)=>b.priority-a.priority || b.score-a.score);
  const variants:typeof ranked=[];
  if(id==='de' && ranked[0].tree.info.features){
    // Keep alternate stem structures for the top reading and reserve room for other cases.
    const seen=new Set<string>();
    const unique=ranked.filter(r=>{
      if(!r.tree.info.features)return true;
      const stem=r.reading===ranked[0].reading?r.tree.children.find(p=>p.info.pos):undefined;
      const key=r.reading+' '+(stem?.info.operation??'');
      if(seen.has(key)){
        variants.push(r);
        return false;
      }
      seen.add(key);
      return true;
    });
    ranked=unique.concat(variants);
  }
  const represented=new Set(ranked.slice(0,4).map(r=>r.tree.info.pos));
  const alternatives:typeof ranked=[];
  const cutoff=pos || context || capital?ranked[0].priority-3:0;
  for(const choice of ranked.slice(4)){
    if(choice.priority<cutoff || alternatives.length===2)break;
    if(choice.score<=0 || represented.has(choice.tree.info.pos))continue;
    represented.add(choice.tree.info.pos);
    alternatives.push(choice);
  }
  if(!alternatives.length && !variants.length)return ranked;
  const remaining=ranked.slice(4).filter(r=>!alternatives.includes(r));
  return [...ranked.slice(0,4),...alternatives,...remaining].map((r,i)=>({...r,priority:-i}));
}
