import data from '../../content/morphology-tl.json';
import { asBase, combine, part, root, type Candidate, type Part } from './morphology-engine';
import { attach, dictionaryLanguage, duplicate, type Lexicon } from './morphology-dictionary';

// Roots can enter several voices, nominalisations and property constructions.
// Keep a category-neutral stem until a construction licenses its output.
const onset=/^[aeiou]/;
const plain=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300\u0301\u0302\u0304]/gu,'').normalize('NFC');
function first(stem:string) {
  const onset=stem.match(/^([^aeiou]?)[^aeiou]?([aeiou])/);
  return onset?onset[1]+onset[2]:'';
}
function partial(word:string) {
  for(const n of [1,2]){
    const stem=word.slice(n),cv=word.slice(0,n);
    if(stem.length>2 && first(stem)===cv)return [stem,cv];
  }
}
function copied(stem:string,cv:string,local?:string){
  return duplicate(root(stem,'Root'),cv+stem,cv,true,'initial '+cv,'V',local);
}
function insert(base:Part,affix:string,at:number,local:string) {
  const before=base.label.slice(0,at),after=base.label.slice(at);
  const form=before+affix+after;
  if(!at)return attach(base,'prefix',affix,form,local,{pos:'V'});
  const exponent=part('⟨'+affix+'⟩',{form:affix,roles:'infix',features:local});
  return combine(form,{form,pos:'V',operation:'infixation',features:local},asBase(base),exponent,'inside',before+'|'+after,true);
}
function around(stem:string,form:string,left:string,right:string,pos:string) {
  const label=left+'-…-'+right;
  return combine(form,{form,pos,operation:'circumfixation'},asBase(root(stem,'Root')),
    part(label,{form:label,roles:'circumfix'}),'around',left+'|'+right,true);
}
const prefixes=['nakapag','makapag','ipinag','ipag','magpa','nagpa','maki','naki','naka','maka','mag','nag','pag','ma','na','pa','ka','i'];

function candidates(word:string,lex:Lexicon){
  const results:Candidate[]=[];
  const has=(stem:string)=>stem.length>=2 && (lex.has(stem)||lex.facts(stem,'family').length>0);
  const aspects=lex.facts(word,'aspect');
  const push=(tree:Part,score:number,inferred=false)=>{
    const match=aspects.some(([,asp])=>tree.info.features?.includes('Aspect='+asp));
    const simplex=inferred && lex.has(word,'N') && !lex.has(word,tree.info.pos);
    results.push({tree,score:simplex?8:score+(match?4:0),uncertain:inferred&&!match});
  };
  // First recover the base without the infix, then undo initial CV
  // reduplication. The infix splits the copy, not the original root.
  for(const [mark,voice] of [['um','Voice=Act'],['in','Focus=Patient'],['ni','Focus=Patient']]){
    const at=word.startsWith(mark)?0:1;
    if(word.slice(at,at+2)!==mark || mark==='ni' && (at!==0 || !/^[lrwy]/.test(word.slice(2))))continue;
    const bare=word.slice(0,at)+word.slice(at+2);
    if(mark!=='ni' && onset.test(bare)!==(at===0))continue;
    const cv=partial(bare);
    if(cv && has(cv[0]))push(insert(copied(cv[0],cv[1]),mark,at,voice+' Aspect=Imp'),35,true);
    if(has(bare)){
      const attested=lex.facts(bare,'family').some(([m])=>m.replaceAll('-','')===mark);
      push(insert(root(bare,'Root'),mark,at,voice+' Aspect=Perf'),attested?31:19,!attested);
      if(mark==='um')push(insert(root(bare,'Root'),mark,at,voice+' VerbForm=Inf'),16,true);
    }
  }
  const cv=partial(word);
  if(cv && has(cv[0])){
    const attested=lex.facts(cv[0],'family').some(([m])=>m==='-um-'||m==='um-');
    push(copied(cv[0],cv[1],'Voice=Act Aspect=Prosp'),attested?25:15,!attested);
  }
  for(const prefix of prefixes){
    if(!word.startsWith(prefix))continue;
    const marked=word[prefix.length]==='-';
    const bare=word.slice(prefix.length+Number(marked));
    if(marked && !onset.test(bare))continue;
    const surface=prefix+(marked?'-':'');
    const copy=partial(bare);
    const realis=/^n/.test(prefix);
    const actor=/^(?:[mn](?:ag|aka|aki))/.test(prefix);
    if(copy && has(copy[0]) && (actor||/^(?:ma|na|i|ipag|ipinag)$/.test(prefix))){
      const local=(prefix[0]==='i'?'Focus=Patient':'Voice=Act')+' Aspect='+(realis||prefix==='ipinag'?'Imp':'Prosp');
      push(attach(copied(copy[0],copy[1]),'prefix',prefix,word,local,{pos:'V',surface}),33,true);
    }
    if(!has(bare))continue;
    const attested=lex.facts(bare,'family').some(([m])=>m===prefix+'-' || realis && m==='m'+prefix.slice(1)+'-');
    if(actor || prefix==='na' || prefix==='ma' && lex.has(word,'V')){
      push(attach(root(bare,'Root'),'prefix',prefix,word,'Voice=Act '+(realis?'Aspect=Perf':'VerbForm=Inf'),{pos:'V',surface}),attested?29:17,!attested);
    }
    if(prefix==='ma')push(attach(root(bare,'Root'),'prefix',prefix,word,undefined,{pos:'Adj',surface}),lex.has(word,'Adj')?32:14,!attested);
  }
  for(const [pre,end] of [['ka','han'],['ka','an'],['pag','an'],['pag','han'],['pang','an']]){
    if(!word.startsWith(pre)||!word.endsWith(end))continue;
    const stem=word.slice(pre.length,-end.length);
    if(has(stem))push(around(stem,word,pre,end,'N'),lex.has(word,'N')?27:15,true);
  }
  // Morphologically attested lexical formations, including o → u.
  for(const [kind,stem,pos,a,b] of lex.records.get(word).map(r=>r.split('\t'))){
    if(kind==='around')push(around(stem,word,a,b,pos),31);
    if(kind==='left' && word.startsWith(a) && !(pos==='V' && /^(?:um|mag|ma|maki|maka)$/.test(a))){
      push(attach(root(stem,'Root'),'prefix',a,word,undefined,{pos,surface:word.slice(0,-stem.length)}),24);
    }
    if(kind==='right' && word.endsWith(a))push(attach(root(stem,'Root'),'suffix',a,word,undefined,{pos}),24);
  }
  for(const end of ['hin','in','an','han']){
    if(!word.endsWith(end))continue;
    const bare=word.slice(0,-end.length),copy=partial(bare);
    for(const stem of new Set([copy?.[0]??bare,(copy?.[0]??bare).replace(/u([^aeiou]?)$/,'o$1')])){
      if(!has(stem))continue;
      const base=copy?copied(stem,copy[1]):root(stem,'Root');
      const local=(end.endsWith('in')?'Focus=Patient':'Focus=Loc')+(copy?' Aspect=Prosp':' VerbForm=Inf');
      push(attach(base,'suffix',end,word,local,{pos:'V'}),copy?21:11,true);
    }
  }
  // A locative while the patient voice is overt, e.g. sulat → sulatan
  // → susulatan → sinusulatan. Only an attested derived host can reopen.
  for(const [lemma,aspect] of aspects){
    if(lemma===word)continue;
    for(const [stem,pos,suffix] of lex.facts(lemma,'right')){
      if(pos!=='V'||!suffix.endsWith('an'))continue;
      const base=attach(root(stem,'Root'),'suffix',suffix,lemma,undefined,{pos});
      const initial=first(lemma);
      const copied=aspect!=='Perf' && initial
        ?duplicate(base,initial+lemma,initial,true,'initial '+initial,'V'):base;
      const local='Focus=Loc Aspect='+aspect;
      const expanded=aspect==='Prosp'?{...copied,info:{...copied.info,features:local}}:
        insert(copied,'in',onset.test(copied.label)?0:1,local);
      if(expanded.label===word)push(expanded,34);
    }
    // Some forms are attested only as a cell of a particular verb.
    // Avoid fabricating a morpheme boundary in a non-reversible stem.
    if(!results.some(c=>c.tree.info.features?.includes('Aspect='+aspect))){
      const stem=asBase(root(lemma,'V'));
      stem.info.surface=word;
      push(part(word,{form:word,pos:'V',operation:'stem change',features:'Aspect='+aspect},stem),9,true);
    }
  }
  return results;
}

const analyzer=dictionaryLanguage(data,{
  language:'tl',accepts:w=>/^[a-zñ]+(?:-[a-zñ]+)*$/u.test(w),normalize:plain,candidates,
  *segmentForms(tokens){
    const [stem,marker]=tokens;
    if(tokens.length===2 && (marker==='um'||marker==='in'))yield stem.slice(0,1)+marker+stem.slice(1);
    if(tokens.length>1 && onset.test(tokens[1]))yield stem+'-'+tokens.slice(1).join('');
  },
});
export const {analyze,recognizes}=analyzer;
