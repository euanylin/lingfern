import { multiple, progressive, vowel } from './morphology-tr-forms';
import type { Search, State } from './morphology-tr-state';

const singular='Number=Sing', plural='Number=Plur';
const persons=['1','2','3','1','2','3'].map((p,i)=>'Person='+p+' '+(i<3?singular:plural));
const past=['m','n','','k','nIz','lAr'];
const optative=['yIm','sIn','','lIm','sInIz','lAr'];
const imperative=['','','sIn','','In','sInlAr'];
const nonpast=['Im','sIn','','Iz','sInIz','lAr'];

function agree(search:Search,state:State,series:string[],omitPlural=false){
  if(state.word===search.target){
    search.emit(state,persons[2]);
    return;
  }
  for(let i=0;i<series.length;i++){
    if(!series[i] || omitPlural && i===5)continue;
    const buffer=series===nonpast && (i===0 || i===3) && vowel.test(state.word)?'y':'';
    const form=search.move(state,buffer+series[i],{changes:persons[i],score:2});
    if(form)search.emit(form);
  }
}

// Secondary TAM and copular endings share the same past/conditional
// agreement series. Third plural may precede a secondary TAM suffix.
function secondary(search:Search,state:State,pluralFirst=false,nominal=false){
  const buffer=vowel.test(state.word)?'y':'';
  for(const [mark,feature] of [['DI','Tense=Past'],['sA','Mood=Cnd'],['mIş','Evident=Nfh']]){
    if(!nominal && mark==='sA' && state.changes==='Mood=Cnd')continue;
    const changes=(nominal?'Cop=Yes ':'')+feature+(state.features.includes('Tense=Fut') && mark==='DI'?' Aspect=Prosp':'');
    const form=search.move(state,buffer+mark,{changes,score:nominal?0:2});
    if(!form)continue;
    if(pluralFirst)search.emit(form);
    else agree(search,form,mark==='mIş'?nonpast:past);
  }
}

function whileClause(search:Search,state:State){
  const form=search.move(state,vowel.test(state.word)?'yken':'ken',{pos:'Adv',changes:'VerbForm=Conv',score:3});
  if(form)search.emit(form);
}

function tense(search:Search,state:State,series=nonpast){
  agree(search,state,series);
  if(state.word===search.target)return;
  secondary(search,state);
  if(series===nonpast)whileClause(search,state);
  const many=search.move(state,'lAr',{changes:persons[5],score:1});
  if(many)secondary(search,many,true);
  const assertive=search.move(state,'DIr',{changes:'Mood=Gen'});
  if(assertive)search.emit(assertive,persons[2]);
}

export function predicate(search:Search,state:State){
  if(state.word.length>=search.target.length)return;
  secondary(search,state,false,true);
  whileClause(search,state);
  const copula=search.move(state,'DIr',{changes:'Cop=Yes Mood=Gen',score:1});
  if(copula)agree(search,copula,nonpast);
  // Unmarked nominal predicates share endings with possessive forms.
  // Keep the copular reading, but prefer a lexical nominal analysis.
  for(const i of [0,1,3,4]){
    const y=(i===0 || i===3) && vowel.test(state.word)?'y':'';
    const form=search.move(state,y+nonpast[i],{changes:'Cop=Yes '+persons[i],score:-2});
    if(form)search.emit(form);
  }
}

export function aorist(state:State){
  const {word,flags}=state;
  if(vowel.test(word))return 'r';
  if(flags.includes('aor'))return 'Ar';
  if(multiple.test(word) || /^(al|bil|bul|dur|gel|gör|kal|ol|öl|san|var|ver|vur)$/.test(word))return 'Ir';
  return 'Ar';
}

// The irregular short verbs use di-/yi- before certain y-initial
// exponents. The conditional, negative and ordinary past retain de-/ye-.
export function glide(state:State,ending:string){
  if(state.word==='de' && /^yI(?:p|ncA|ş|n|ver)/.test(ending))return;
  if((state.word==='de' || state.word==='ye') && ending.startsWith('y')){
    return [state.word[0]+'i',ending.replaceAll('A','e').replaceAll('I','i')];
  }
}

export function finite(search:Search,state:State,negative=false){
  const {word,flags}=state;
  const y=vowel.test(word)?'y':'';
  for(const [mark,feature] of [['DI','Tense=Past'],['sA','Mood=Cnd'],['mIş','Tense=Past Evident=Nfh'],
    ['Iyor','Aspect=Prog Tense=Pres'],['mAktA','Aspect=Prog Tense=Pres'],[y+'AcAk','Tense=Fut'],['mAlI','Mood=Nec'],
    [negative?'z':aorist(state),'Aspect=Hab'],[y+'A','Mood=Opt']]){
    const future=feature==='Tense=Fut', opt=feature==='Mood=Opt';
    const form=search.move(state,mark,{changes:feature,score:opt?-3:mark.length<2?1:4,flags:future?['soft']:[],
      spelling:mark==='Iyor'?progressive(word,flags):glide(state,mark)});
    if(!form)continue;
    if(state.suffix && mark==='r' && /^l[ae]$/.test(state.suffix))form.score-=5;
    if(mark==='z'){
      agree(search,form,['','sIn','','','sInIz','lAr']);
      secondary(search,form);
      whileClause(search,form);
      const many=search.move(form,'lAr',{changes:persons[5]});
      if(many)secondary(search,many,true);
    }else if(opt)agree(search,form,optative);
    else tense(search,form,mark==='DI'||mark==='sA'?past:nonpast);
  }
  if(negative){
    for(const i of [0,3]){
      const form=search.move(state,i?'yIz':'m',{changes:'Aspect=Hab '+persons[i],score:3});
      if(form)search.emit(form);
    }
  }
  for(const i of [2,4,5]){
    const mark=(i===4?y:'')+imperative[i];
    const form=search.move(state,mark,{changes:'Mood=Imp '+persons[i],spelling:glide(state,mark)});
    if(form)search.emit(form);
  }
  const polite=search.move(state,y+'InIz',{changes:'Mood=Imp '+persons[4],spelling:glide(state,y+'InIz')});
  if(polite)search.emit(polite);
}
