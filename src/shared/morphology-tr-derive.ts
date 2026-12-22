import { multiple, vowel } from './morphology-tr-forms';
import { finite, glide } from './morphology-tr-finite';
import { nominal } from './morphology-tr-nominal';
import { merge, type Class, type Search, type State } from './morphology-tr-state';

type Derivation=readonly [pattern:string,pos:Class,weight:number,needsEntry?:boolean];
const nominalizers:Derivation[]=[
  ['CI','N',5],['lI','Adj',4],['sIz','Adj',6],['CIk','N',2,true],['lIk','N',7],
  ['lA','V',4,true],['lAn','V',3],['lAş','V',6],['sAl','Adj',3,true],
  ['CA','Adv',1,true],['DAş','N',3,true],['lI','N',1,true],
];

function derived(search:Search,state:State,[mark,pos,weight,needsEntry]:Derivation){
  const next=search.move(state,mark,{derive:true,pos,flags:mark.endsWith('k')?['soft']:[],spelling:glide(state,mark)});
  if(!next)return;
  const witness=search.index.words.get(next.word)?.find(entry=>entry.pos===pos);
  if(!witness && needsEntry)return;
  if(witness)next.flags=witness.flags;
  if(mark==='lA' && witness && !witness.flags.includes('la'))weight=-3;
  if((mark==='lAş'||mark==='lAn') && state.word.length<=2 && state.pos==='N')weight=-3;
  if(mark==='lAn' && !witness && next.word===search.target)weight=-4;
  if((mark==='Im' || mark==='m' || mark==='mAn') && witness && (witness.source&1))weight=-4;
  // A productive but unattested intermediate is allowed with a penalty.
  // In particular neither arbitrary short stems nor opaque lexical verbs
  // should routinely outrank a longer, attested host.
  next.score+=weight+(witness?2:-1)-(state.word.length<3?1.5:0);
  if(!witness)next.uncertain=true;
  return next;
}

function causative({word,flags}:State){
  if(flags.includes('CausAr'))return 'Ar';
  if(flags.includes('CausAt'))return 'At';
  if(flags.includes('CausArt'))return 'Art';
  if(flags.includes('CausIr'))return 'Ir';
  if(flags.includes('CausIt'))return 'It';
  if(flags.includes('CausDir'))return 'DIr';
  if(flags.includes('CausIrreg'))return;
  return vowel.test(word) || multiple.test(word) && /[lr]$/.test(word)?'t':'DIr';
}

function nonfinite(search:Search,state:State){
  const y=vowel.test(state.word)?'y':'';
  for(const [mark,pos,type] of [
    ['mAk','N','Inf'],['mA','N','Vnoun'],[y+'Iş','N','Vnoun'],
    [y+'An','Adj','Part'],['DIk','Adj','Part'],[y+'AcAk','Adj','Part'],['mIş','Adj','Part'],
    [y+'Ip','Adv','Conv'],[y+'ArAk','Adv','Conv'],[y+'IncA','Adv','Conv'],
    ['mAdAn','Adv','Conv'],[y+'AlI','Adv','Conv'],['DIkçA','Adv','Conv'],
  ] as const){
    const next=search.move(state,mark,{pos,changes:'VerbForm='+type,score:type==='Part'?-1:type==='Vnoun'?0:3,
      flags:mark==='DIk' || mark.endsWith('AcAk')?['soft']:[],spelling:glide(state,mark)});
    if(!next)continue;
    search.emit(next);
    if(pos!=='Adv')nominal(search,next);
  }
}

function potentialNoun(search:Search,state:State){
  const part=search.move(state,'Ir',{pos:'Adj',changes:'VerbForm=Part Aspect=Hab',score:1});
  if(!part)return;
  const noun=derived(search,part,['lIk','N',5]);
  if(noun)expand(search,noun);
}

function polarity(search:Search,state:State,ability=false){
  if(state.word===search.target)return;
  finite(search,state);
  if(ability)potentialNoun(search,state);
  nonfinite(search,state);
  const y=vowel.test(state.word)?'y':'';
  for(const mark of ['mA',y+'AmA',y+'Abil']){
    if(ability && mark!=='mA')continue;
    const positive=mark.endsWith('bil');
    const changes=positive?'Mood=Pot':mark==='mA'?'Polarity=Neg':'Mood=Pot Polarity=Neg';
    const next=search.move(state,mark,{changes,score:positive?4:2,spelling:glide(state,mark)});
    if(!next)continue;
    if(next.word===search.target){
      search.emit({...next,score:next.score-3,features:merge(next.features,'Mood=Imp Person=2 Number=Sing')});
    }else if(positive)polarity(search,next,true);
    else {
      // Possibility can scope over a negated action (-mA) or an
      // inability (-(y)AmA). Permit only one such outer modal.
      if(!ability){
        const possible=search.move(next,'yAbil',{changes:'Mood=Pot',score:3});
        if(possible)polarity(search,possible,true);
      }
      finite(search,next,true);
      nonfinite(search,next);
    }
  }
}

function verbal(search:Search,state:State,voices=0){
  if(state.word===search.target)return;
  polarity(search,state);
  const quick=search.move(state,vowel.test(state.word)?'yIver':'Iver',{changes:'Aspect=Rapid',score:1});
  if(quick){
    search.emit(quick);
    polarity(search,quick);
  }
  if(voices>=3)return;
  const {word,flags}=state;
  const endsVowel=vowel.test(word);
  const passive=endsVowel?'n':word.endsWith('l')?'In':'Il';
  const causal=causative(state);
  const options:[string,string][]=[];
  if(!state.features.includes('Voice=Pass')){
    options.push([passive,'Pass']);
    if(causal)options.push([causal,'Cau']);
  }
  if(!voices){
    if(flags.includes('rfl'))options.push([endsVowel?'n':'In','Rfl']);
    if(flags.includes('rcp'))options.push([endsVowel?'ş':'Iş','Rcp']);
  }
  for(const [mark,voice] of options){
    const next=search.move(state,mark,{changes:'Voice='+voice,score:voice==='Pass'||voice==='Cau'?2:-3,
      passive:voice==='Pass',uncertain:true});
    if(!next)continue;
    search.emit(next);
    verbal(search,next,voices+1);
    if(voice==='Cau'){
      const agent=derived(search,next,['ICI','N',2]);
      if(agent)expand(search,agent);
    }
  }
}

// Each chain has a bounded lexical phase, followed by a category-specific
// paradigm. Do not recursively strip arbitrary suffixes from unknown words.
export function expand(search:Search,state:State){
  const {pos,word,lexeme}=state;
  search.emit(state);
  if(word===search.target)return;
  if(pos==='V')verbal(search,state);
  else if(pos!=='Adv')nominal(search,state);
  if(state.depth>=4 || pos==='Pron' || pos==='Adv' || lexeme.pos==='Prop')return;
  if(pos==='V'){
    const y=vowel.test(word)?'y':'';
    const marks:Derivation[]=[[y+'ICI','N',4],[y+'ICI','Adj',2,true],[vowel.test(word)?'m':'Im','N',2,true],
      ['GI','N',2,true],['GIn','Adj',1,true],['mAn','N',2,true]];
    for(const rule of marks){
      const next=derived(search,state,rule);
      if(next)expand(search,next);
    }
  }else for(const rule of nominalizers){
    const [mark]=rule;
    if(pos==='Adj' && /^(?:CI|lI|sIz|DAş)$/.test(mark))continue;
    if(mark==='CA' && pos==='Adj'){
      const manner=derived(search,state,['CA','Adv',3]);
      if(manner)search.emit(manner);
      continue;
    }
    if(state.suffix && (mark==='lIk' && state.suffix.endsWith('k') || mark==='CI' && /^[cç][ıiuü]$/.test(state.suffix)))continue;
    const next=derived(search,state,rule);
    if(next)expand(search,next);
  }
}
