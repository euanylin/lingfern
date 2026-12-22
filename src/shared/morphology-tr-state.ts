import { asBase, combine, part, root, zero, type Candidate, type Part } from './morphology-engine';
import { beforeVowel, multiple, realize, vowel, type Lexeme, type Marker, type Pos } from './morphology-tr-forms';
import type { TurkishIndex } from './morphology-tr-index';

export type Class=Exclude<Pos,'Prop'>;
export type State={
  lexeme:Lexeme; word:string; pos:Class; flags:readonly Marker[]; features:string;
  previous?:State; host?:string; suffix?:string; changes?:string;
  operation?:'derivation'|'inflection'; score:number; depth:number; uncertain?:boolean;
};
type Options={
  pos?:Class; derive?:boolean; changes?:string; score?:number;
  flags?:readonly Marker[]; spelling?:string[]; uncertain?:boolean;
  // Verb syncope occurs before a passive, not in every vowel environment.
  passive?:boolean;
};
export type Search={
  target:string;
  index:TurkishIndex;
  move:(base:State,pattern:string,options?:Options)=>State|undefined;
  emit:(state:State,agreement?:string)=>void;
};

const sources=['','TRmorph','Turkish Morphology Lexicon','TRmorph · Turkish Morphology Lexicon'];
function build(state:State):Part {
  if(!state.previous){
    const tree=root(state.word,state.pos);
    tree.info.sources=sources[state.lexeme.source];
    if(state.features)tree.info.features=state.features;
    return tree;
  }
  const stem=asBase(build(state.previous),state.operation==='inflection');
  if(state.host!==state.previous.word)stem.info.surface=state.host;
  const suffix=state.suffix!;
  const affix=part('-'+suffix,{form:suffix,roles:'suffix',surface:state.word.slice(state.host!.length),features:state.changes});
  return combine(state.word,{form:state.word,pos:state.pos,operation:state.operation,features:state.features||undefined},
    stem,affix,'attaches',undefined,true);
}

export function merge(features:string,changes:string){
  if(!features || !changes)return features||changes;
  // In a nominal predicate the number of the noun and agreement on
  // the copula can differ. Keep both in the cumulative paradigm cell.
  if((features.includes('Cop=Yes') || changes.includes('Cop=Yes')) &&
    features.includes('Number=') && changes.includes('Person=')){
    changes=changes.replace('Person=','Person[cop]=').replace('Number=','Number[cop]=');
  }
  const fields=new Map<string,string>();
  for(const field of (features+' '+changes).split(' '))fields.set(field.split('=')[0],field);
  return [...fields.values()].join(' ');
}

export function initial(lexeme:Lexeme):State {
  const {word,pos,flags,source}=lexeme;
  return {lexeme,word,pos:pos==='Prop'?'N':pos,flags,features:pos==='Prop'?'Proper=Yes':'',
    depth:0,score:(source&1?10:6)+(source===3?1:0)+Math.min(5,word.length)*0.6+(multiple.test(word)?1:0)};
}

// Traverse only prefixes of the requested form. A nonmatching final
// consonant/vowel is allowed solely for a licensed *next* alternation.
// No generated form becomes a dictionary entry.
export function searchFor(target:string,index:TurkishIndex,explicit:boolean){
  const found:Candidate[]=[];
  let transitions=0;
  function move(base:State,pattern:string,options:Options={}):State|undefined{
    if(++transitions>12000 || base.depth>=12 || base.word.length>target.length)return;
    const {word,flags}=base;
    const marker=base.lexeme.pos==='Prop' && !base.depth?target[word.length]:'';
    const suffix=options.spelling?.[1]??realize(word,pattern,flags.includes('front'));
    const changesStem=!marker && vowel.test(suffix[0]) &&
      (options.passive || base.pos!=='V' || !flags.includes('drop'));
    const host=options.spelling?.[0]??(changesStem?beforeVowel(word,flags):word);
    const next=host+marker+suffix;
    if(next.length>target.length || !target.startsWith(host+marker))return;
    const pos=options.pos??base.pos;
    const nextFlags=options.flags??[];
    if(!target.startsWith(next) && !(next.length<target.length &&
      ((nextFlags.includes('soft') && target.startsWith(beforeVowel(next,nextFlags))) ||
        (pos==='V' && /[ae]$/.test(next) && target.startsWith(next.slice(0,-1))))))return;
    const derive=options.derive || pos!==base.pos;
    const features=merge(derive && base.pos!=='V'?'':base.features,options.changes??'');
    if(features.length>178)return;
    return {lexeme:base.lexeme,previous:base,word:next,host,suffix,pos,features,flags:nextFlags,
      operation:derive?'derivation':'inflection',changes:options.changes,
      uncertain:base.uncertain || options.uncertain,score:base.score+(options.score??0),depth:base.depth+1};
  }
  function emit(state:State,agreement?:string){
    if(state.word!==target || found.length>=96)return;
    let tree=build(state);
    if(agreement){
      const features=merge(state.features,agreement);
      if(features.length>200)return;
      if(explicit){
        tree=zero(tree,state.pos,true,agreement);
        tree.info.features=features;
      }else tree.info.features=features;
    }
    found.push({tree,score:state.score,uncertain:state.uncertain});
  }
  return {target,index,move,emit,found};
}
