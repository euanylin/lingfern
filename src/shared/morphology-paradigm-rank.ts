import type { Category, Part, WordOptions, WordReading as Reading } from './morphology-engine';
import { maxRankedReadings } from './tree-diagram';
import type { ParadigmCandidate, ParadigmLanguage, WordIndex } from './morphology-paradigms';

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

type StemReading=Reading & { extension:Part };
const byPriority=(a:Reading,b:Reading)=>b.priority-a.priority || b.score-a.score;

export function rankParadigms(dict:WordIndex,word:string,choices:ParadigmCandidate[],options:WordOptions,capital=false) {
  const {id}=dict;
  const pos=posNames[options.pos?.trim().toLowerCase()??''];
  const sentence=options.context?.normalize('NFC')??'';
  const context=sentence.toLowerCase();
  const written=id==='de' && sentence?sentence.match(/\p{L}+|[.,:;!?]/gu):null;
  const tokens:string[]=written?written.map(t=>t.toLowerCase()):context.match(/\p{L}+/gu)??[];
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
  const scored:Reading[]=[],extended:StemReading[]=[];
  for(const choice of choices){
    const {tree,uncertain,extension}=choice;
    let score=choice.score;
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
      if(id==='hu' && features){
        const lemma=lexeme(tree)?.label;
        if(lemma==='van')priority+=4;
        if(lemma==='menik')priority-=2;
      }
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
    // Only qualify the additional reading so existing picker keys stay stable.
    const title=reading(tree,capital);
    const label=extension?.info.sources?extension.info.sources+' · '+extension.info.note+' · '+title:
      extension && extension!==tree?extension.children.map(c=>c.label).join(' + ')+' · '+title:title;
    const result={tree,reading:label,priority,score,uncertain:uncertain||!!pos && pos!==tag};
    if(extension)extended.push({...result,extension});
    else scored.push(result);
  }
  const ranked=scored.length>maxRankedReadings?reserveAlternatives(id,scored,!!pos || !!context || capital):scored;
  const standard=!capital && options.convention!=='zero';
  if(standard && ranked.length>1 && (id==='de' || id==='hu')){
    const head=index>=0?written?.[index+1]:undefined;
    const attributive=head && /e[rm]$/.test(word) && /^\p{Lu}/u.test(head) && (!pos || pos==='Adj');
    if(ranked.length<=maxRankedReadings)ranked.sort(byPriority);
    if(attributive)preferAgreement(dict,head.toLowerCase(),targetCase,ranked);
    else {
      const readings=ranked.length>maxRankedReadings?ranked.slice(0,maxRankedReadings):ranked;
      const preferred=id==='hu'?hungarianDefault(dict,word,readings,!!pos || !!context):
        !context && !pos && germanDefault(dict,word,readings);
      if(preferred)preferred.priority=readings[0].priority+1;
    }
  }
  return extended.length?includeStem(ranked,extended,id,pos,capital):ranked;
}

function expandsLeaf(tree:Part,extension:Part):boolean {
  return tree.children.length?tree.children.some(child=>expandsLeaf(child,extension)):
    tree.label===extension.label && tree.info.pos===extension.info.pos;
}

function includeStem(ranked:Reading[],extended:StemReading[],id:ParadigmLanguage,requested:Category|undefined,capital:boolean) {
  ranked.sort(byPriority);
  extended.sort(byPriority);
  // A lexical alternative can coexist with the zero-marked cells of the same noun.
  const option=id==='de'?extended.find(r=>r.extension===r.tree)??extended[0]:extended[0];
  const first=ranked[0]?.tree.info,{pos,features,operation}=option.tree.info;
  const visible=ranked.slice(0,maxRankedReadings);
  let at=ranked.length;
  if(!requested || requested===pos){
    if(requested){
      const other=visible.findIndex(r=>r.tree.info.pos!==requested);
      if(other>=0)at=other;
    }
    if(at>=maxRankedReadings && id==='de' && option.tree===option.extension &&
      !visible.some(r=>r.tree.info.pos===pos && r.tree.info.operation===operation)){
      // Exchange a repeated cell, keeping the first reading and every distinct feature bundle.
      for(let i=visible.length-1;i>0;i--){
        const spare=visible[i];
        const anchor=visible.slice(0,i).find(earlier=>
          spare.tree.info.features && earlier.reading===spare.reading || capital && !spare.tree.children.length &&
            !earlier.tree.info.features && earlier.tree.info.pos===spare.tree.info.pos);
        if(!anchor)continue;
        anchor.alternate=spare;
        ranked.push(...ranked.splice(i,1));
        at=maxRankedReadings-1;
        break;
      }
    }
    if(at<maxRankedReadings && first && first.pos===pos && first.features===features && operation!=='zero inflection' &&
      expandsLeaf(ranked[0].tree,option.extension) && (id==='hu' || first.operation==='derivation' || first.features))at=0;
  }
  ranked.splice(at,0,option);
  return ranked.concat(extended.filter(r=>r!==option)).map((r,i)=>({...r,priority:-i}));
}

function reserveAlternatives(id:ParadigmLanguage,ranked:Reading[],focused:boolean) {
  // Limit syncretic case readings to leave room for other supported categories unless context
  // rules them out.
  ranked.sort(byPriority);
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
    // A participle can take both stem slots before a finite verb of the same spelling.
    if(ranked[0].tree.info.features?.startsWith('VerbForm=Part')){
      for(const entry of unique.slice(0,maxRankedReadings)){
        if(entry.tree.info.features?.startsWith('Mood='))entry.alternate=variants.find(v=>v.reading===entry.reading);
      }
    }
  }
  const represented=new Set(ranked.slice(0,4).map(r=>r.tree.info.pos));
  const alternatives:typeof ranked=[];
  const cutoff=focused?ranked[0].priority-3:0;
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

function preferAgreement(dict:WordIndex,head:string,targetCase:string|undefined,readings:Reading[]) {
  const nouns=[...dict.cells(head,'N')];
  const priority=readings[0].priority+1,lemmas=new Set<string>();
  // Homonymous noun cases can fill the picker before the first agreeing adjective.
  for(const entry of readings){
    const {tree}=entry;
    const {pos,features}=tree.info;
    if(pos!=='Adj' || !features?.includes('Case=') || targetCase && !features.includes('Case='+targetCase))continue;
    const lemma=tree.children[0]?.label;
    if(!lemma || lemmas.has(lemma))continue;
    const agreement=features.split(' ');
    if(!nouns.some(noun=>agreement.every(f=>noun.features.includes(f))))continue;
    lemmas.add(lemma);
    entry.priority=priority;
  }
}

function relationalAdjective(dict:WordIndex,stem:Part) {
  if(stem.children.length)return stem.children[0].info.pos==='V';
  const word=stem.label;
  for(let i=3;i<=word.length-3;i++){
    if(!dict.has(word.slice(0,i),'N'))continue;
    const head=word.slice(i);
    if(dict.derivations.has(head))continue;
    if(dict.has(head,'Adj'))return true;
    if(head.endsWith('end'))for(const cell of dict.cells(head,'V')){
      if(cell.features==='VerbForm=Part Tense=Pres')return true;
    }
  }
  return false;
}

function germanDefault(dict:WordIndex,word:string,readings:Reading[]) {
  const [first]=readings;
  const {pos,features}=first.tree.info;
  const stem=first.tree.children[0];
  // Umlaut and the extra dative -n jointly support a plural, even beside a bare infinitive.
  if(!stem && (pos==='V' || pos==='N') && /[äöü].*n$/.test(word)){
    const dative=readings.find(({tree})=>{
      const plural=tree.children[0];
      const base=plural?.children[0];
      if(tree.info.pos!=='N' || !tree.info.features?.startsWith('Case=Dat') ||
        plural?.info.features!=='Number=Plur' || !base)return false;
      const stem=plural.label.slice(0,base.label.length);
      return stem!==base.label && stem.replace(/[äöü]/g,v=>({ä:'a',ö:'o',ü:'u'})[v]!)===base.label;
    });
    if(dative)return dative;
  }
  if(pos==='V'){
    if(features==='VerbForm=Part Tense=Pres')
      return readings.find(({tree,uncertain})=>!uncertain && tree.info.pos==='V' &&
        tree.info.operation==='derivation' && tree.children[1]?.label==='-end');
    // After a sibilant, the second person can share -t with a participle.
    if(features==='VerbForm=Part Tense=Past' && stem && !stem.children.length && /[sßxz]t$/.test(word))
      return readings.find(({tree})=>tree.info.features==='Mood=Ind Tense=Pres Person=2 Number=Sing' && tree.children[0]?.label===stem.label);
    if(first.uncertain)return readings.find(({tree,uncertain})=>!uncertain && tree.info.pos==='N' && tree.info.operation==='derivation');
  }
  // Prefer overt number only when the inflected readings agree on a plural noun.
  if(pos==='N' && !stem && readings.every(({tree})=>tree.info.pos==='N' &&
    (!tree.info.features || tree.info.operation==='zero inflection' || tree.info.features.includes('Number=Plur'))))
    return readings.find(({tree})=>tree.info.operation==='inflection' && tree.info.features?.includes('Case=Nom'));
  if(pos!=='Adj' || !features || !stem)return;
  // With no head, prefer the impersonal reading of a strong dative in -em.
  if(word.endsWith('em') && features.startsWith('Case=Dat')){
    const neuter=readings.filter(({tree})=>tree.info.pos==='Adj' &&
      tree.info.features==='Case=Dat Gender=Neut Number=Sing');
    return neuter.find(({tree})=>tree.children[0]?.label+'em'===word)??neuter[0];
  }
  // A recorded inflection has firmer support than a guessed prefix inside its stem.
  if(first.uncertain && stem.info.operation==='derivation' && !dict.derivations.has(stem.label))
    return readings.find(({tree})=>tree.info.pos==='Adj' && tree.info.features===features &&
      tree.children[0]?.label===stem.label && !tree.children[0].children.length);
  // Prefer agreement without an assumed gender for attributive -er. Keep distinct comparatives.
  if(word===stem.label+'er' && (features.includes('Gender=') || features==='Degree=Cmp' && relationalAdjective(dict,stem)))
    return readings.find(({tree})=>tree.info.pos==='Adj' && tree.children[0]?.label===stem.label &&
      tree.info.features?.includes('Case=') && !tree.info.features.includes('Gender='));
}

function hungarianDefault(dict:WordIndex,word:string,readings:Reading[],focused:boolean) {
  const [first]=readings;
  if(!focused){
    const {pos,features}=first.tree.info;
    if(pos==='N' && !first.tree.children.length){
      const possessives=readings.filter(r=>r.tree.info.pos==='N' && r.tree.info.features?.includes('Person[psor]'));
      if(possessives.length===1){
        const noun=possessives[0].tree;
        const verb=readings.find(r=>pairedConjugation(dict,r,noun));
        if(verb)return verb;
      }
    }
    if(first.uncertain && features){
      // An explicit derivative outranks an inflection projected from a shorter word.
      const recorded=readings.find(({tree,uncertain})=>!uncertain && tree.info.operation==='derivation' &&
        (tree.info.pos==='Adv' || tree.info.pos==='V' && pos==='V'));
      if(recorded)return recorded;
    }
    if(pos==='V' && features?.includes('Tense=Past')){
      const stem=lexeme(first.tree);
      // Prefer a directly recorded past in -ott/-ett/-ött over a derivation followed by -t.
      if(stem?.children[0]?.info.pos==='V' && /^-[oeö]t$/.test(stem.children[1]?.label))
        return readings.find(({tree,uncertain})=>!uncertain && tree.info.features===features &&
          lexeme(tree)?.label===stem.children[0].label);
    }
  }
  if(first.tree.info.operation!=='compound')return;
  const pair=dict.compounds.get(word);
  const noun=readings.find(({tree})=>tree.info.pos==='N' && !tree.children.length);
  if(!pair || !noun || dict.forms(word,'N').next().done)return;
  // Keep the lexical noun first if a short constituent has no regular plural stem.
  for(const part of pair){
    if(part.length>=3)continue;
    const stem=part.replace(/a$/,'á').replace(/e$/,'é');
    const plurals=[...dict.forms(part,'N')].filter(f=>f.features.includes('Case=Nom Number=Plur'));
    if(plurals.length && plurals.every(f=>!f.word.startsWith(stem)))return noun;
  }
}

// Resolve a shared possessive and verbal ending only when both conjugations
// independently attest the same person and number on this stem.
function pairedConjugation(dict:WordIndex,{tree,uncertain}:Reading,noun:Part) {
  const f=tree.info.features,base=tree.children[0]?.label;
  if(uncertain || tree.info.pos!=='V' || !base || base!==noun.children[0]?.label ||
    !f?.startsWith('Mood=Ind Tense=Pres'))return false;
  const person=f.match(/Person=(\d) Definite=(Ind|Def) Number=(Sing|Plur)/);
  if(!person || !noun.info.features?.includes('Person[psor]='+person[1]+' Number[psor]='+person[3]))return false;
  const other=f.replace('Definite='+person[2],person[2]==='Ind'?'Definite=Def':'Definite=Ind');
  for(const {word,features} of dict.forms(base,'V'))if(word!==tree.label && features.includes(other))return true;
  return false;
}

function lexeme(tree:Part):Part|undefined {
  let node:Part|undefined=tree;
  while(node?.info.features)node=node.children.find(child=>child.info.pos);
  return node;
}
