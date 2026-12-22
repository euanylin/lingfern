import { vowel } from './morphology-tr-forms';
import { predicate } from './morphology-tr-finite';
import type { Search, State } from './morphology-tr-state';

const pronounN=/^(?:o|bu|şu)$/;
const persons=['1','2','3','1','2','3'].map((p,i)=>'Person[psor]='+p+' Number[psor]='+(i<3?'Sing':'Plur'));
const nominalCases=['Acc','Gen','Dat','Loc','Abl','Ins','Equ'];
const consonant=['I','In','A','DA','DAn','lA','CA'];
const finalVowel=['yI','nIn','yA','DA','DAn','ylA','CA'];
const withN=['nI','nIn','nA','nDA','nDAn','ylA','nCA'];

function cases(search:Search,state:State,link=false,relative=false){
  if(state.word===search.target)return;
  const {word,pos}=state;
  const pronoun=pos==='Pron';
  const n=link || state.flags.includes('compound') || pronoun && (pronounN.test(word) ||
    /^(?:hepsi|kimisi|birbiri|biri|hiçbiri|kaçı|öteki|kendi|beriki)$/.test(word));
  const forms=n?withN:vowel.test(word)?finalVowel:consonant;
  for(let i=0;i<forms.length;i++){
    const name=nominalCases[i];
    let mark=forms[i], spelling:string[]|undefined;
    if(name==='Gen'){
      if(pronoun && /^(?:ben|biz)$/.test(word))mark='Im';
      if(word==='su')mark='yIn';
    }
    if(pronoun && word==='ne' && name==='Gen')mark='yIn';
    if(pronoun && name==='Dat' && /^(?:ben|sen)$/.test(word))spelling=[word[0]+'an','a'];
    if(pronoun && name==='Ins'){
      if(pronounN.test(word))mark='nInlA';
      if(/^(ben|biz)$/.test(word))mark='ImlA';
      if(/^(sen|siz)$/.test(word))mark='InlA';
    }
    const ambiguousGenitive=name==='Gen' && state.suffix==='n' && state.changes?.includes('Person[psor]=2');
    const form=search.move(state,mark,{changes:'Case='+name,score:(i<2?3:i===6?-2:2)+(n?2:0)-(ambiguousGenitive?2:0),spelling});
    if(!form)continue;
    search.emit(form);
    if(form.word===search.target)continue;
    predicate(search,form);
    if(!relative && (name==='Loc'||name==='Gen')){
      const rel=search.move(form,'ki',{pos:'Adj',derive:true,score:3});
      if(rel){
        search.emit(rel);
        nominal(search,rel,true);
      }
    }
  }
}

function possess(search:Search,state:State,many:boolean,relative:boolean){
  const {word,flags}=state;
  if(state.word===search.target || flags.includes('compound'))return;
  const high=vowel.test(word)?'':'I';
  const third=vowel.test(word) && !flags.includes('noS')?'sI':'I';
  const forms=word==='su'?['yIm','yIn','yI','yImIz','yInIz','lArI']:
    [high+'m',high+'n',third,high+'mIz',high+'nIz','lArI'];
  for(let i=0;i<forms.length;i++){
    if(i===5 && many)continue;
    const thirdPerson=i===2 || i===5;
    const form=search.move(state,forms[i],{changes:persons[i],score:i===5?0:thirdPerson?1.5:1});
    if(!form)continue;
    search.emit(form);
    if(form.word===search.target)continue;
    cases(search,form,thirdPerson,relative);
    predicate(search,form);
  }
}

// Number → possessor → case. A case-marked form can be relativised
// once with -ki, which opens another nominal domain (e.g. -de-ki-ler).
export function nominal(search:Search,state:State,relative=false){
  if(state.word===search.target)return;
  cases(search,state,relative,relative);
  const pronoun=state.pos==='Pron';
  if(!relative && state.flags.includes('time')){
    const mark=/^(?:dün|bugün)$/.test(state.word)?'kü':'ki';
    const rel=search.move(state,mark,{pos:'Adj',derive:true,score:4});
    if(rel){
      search.emit(rel);
      nominal(search,rel,true);
    }
  }
  if(!pronoun || /^(?:kendi|birbir|kim|ne)$/.test(state.word))possess(search,state,false,relative);
  predicate(search,state);
  if(state.lexeme.pos==='Prop' || pronoun && /^(?:ben|sen|bizler|sizler)$/.test(state.word))return;
  const buffer=pronoun && pronounN.test(state.word)?'n':'';
  const many=search.move(state,buffer+'lAr',{changes:'Number=Plur',score:4});
  if(!many)return;
  search.emit(many);
  if(many.word===search.target)return;
  cases(search,many,false,relative);
  if(!pronoun)possess(search,many,true,relative);
  predicate(search,many);
}
