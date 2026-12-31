import data from '../../content/morphology-sw.json';
import { root, zero, type Candidate, type Part } from './morphology-engine';
import { attach, dictionaryLanguage, type Lexicon } from './morphology-dictionary';

const subjects=['ni','u','a','tu','m','wa'];
const negative=['si','hu','ha','hatu','ham','hawa'];
const objects=['ni','ku','m','tu','wa','wa'];
const classes:Record<string,number>={u:3,i:4,li:5,ya:6,ki:7,vi:8,zi:10,ku:15,pa:16,mu:18};
const times:Record<string,string>={na:'Tense=Pres',li:'Tense=Past',ta:'Tense=Fut',me:'Aspect=Perf',
  ki:'Mood=Cnd',ka:'Tense=Past Aspect=Cons',nge:'Mood=Cnd',ngali:'Mood=Cnd Tense=Past'};
const negTimes:Record<string,string>={ku:'Tense=Past',ja:'Aspect=Perf',ta:'Tense=Fut'};
const agree=(i:number,slot='')=>'Person'+slot+'='+(i%3+1)+' Number'+slot+'='+(i<3?'Sing':'Plur');
const vowel=/^[aeiou]/;
const short=/^(?:la|ja|fa|wa|nywa|pa|cha)$/;
const extensions:[string,string][]=[['w','Voice=Pass'],['iw','Voice=Pass'],['ew','Voice=Pass'],['ish','Voice=Cau'],
  ['esh','Voice=Cau'],['ik','Voice=Mid'],['ek','Voice=Mid'],['an','Voice=Rcp'],['i','Voice=Appl'],['e','Voice=Appl']];

function verbs(stem:string,lex:Lexicon):Part[] {
  const found:Part[]=[];
  if(lex.has(stem,'V'))found.push(root(stem,'V'));
  if(stem.endsWith('a'))for(const [extension,feature] of extensions){
    if(!stem.endsWith(extension+'a'))continue;
    const base=stem.slice(0,-extension.length-1)+'a';
    if(base.length<3 || !lex.has(base,'V'))continue;
    if(/^[ie]/.test(extension) && (/[eo][^aeiou]*a$/.test(base)!==extension.startsWith('e')))continue;
    found.push(attach(root(base,'V'),'suffix',extension,stem,feature,{surface:extension+'a',operation:'derivation'}));
  }
  return found;
}
function candidates(word:string,lex:Lexicon,explicit:boolean) {
  const out:Candidate[]=[];
  for(const [stem,prefix,cl,lemma] of lex.facts(word,'class')){
    const features='NounClass=Bantu'+cl+' Number='+(+cl%2?'Sing':'Plur');
    const tree=prefix?attach(root(stem,'N',true),'prefix',prefix,word,features):
      explicit?zero(root(lemma,'N'),'N',true,features):{...root(word,'N'),info:{form:word,pos:'N',features,roles:'root'}};
    out.push({tree,score:30});
  }
  if(word.endsWith('ni') && lex.has(word.slice(0,-2),'N')){
    const host=word.slice(0,-2);
    const base=lex.facts(host,'class').length?candidates(host,lex,explicit)[0].tree:root(host,'N');
    out.push({tree:attach(base,'suffix','ni',word,'Case=Loc'),score:23});
  }
  if(word.startsWith('ku') || word.startsWith('kw')){
    const stem=word.slice(2);
    if(word.startsWith('ku')||vowel.test(stem))for(const tree of verbs(stem,lex)){
      out.push({tree:attach(tree,'prefix','ku',word,'VerbForm=Inf',{surface:word.slice(0,2)}),score:25});
    }
  }
  // Bound the search to a single subject, TAM slot and object. A short
  // stem can retain ku- after certain tense markers (e.g. anakula).
  function finite(subject:string,agreement:string,negative:boolean,personal:boolean){
    if(!word.startsWith(subject))return;
    const after=word.slice(subject.length);
    for(const [tam,feat] of Object.entries(negative?negTimes:times)){
      if(!after.startsWith(tam))continue;
      const tail=after.slice(tam.length);
      const add=(stem:Part,bonus:number)=>{
        const marked=attach(stem,'prefix',tam,tam+tail,feat);
        const tree=attach(marked,'prefix',subject,word,agreement+(negative?' Polarity=Neg':''));
        out.push({tree,score:bonus+(personal?30:24)});
      };
      for(const stem of verbs(tail,lex))add(stem,stem.children.length?2:3);
      if(tail.startsWith('ku') && short.test(tail.slice(2)) && /^(?:na|li|ta|me|nge|ngali)$/.test(tam) && lex.has(tail.slice(2),'V')){
        const stem=root(tail.slice(2),'V');
        stem.info.surface=tail;
        add(stem,5);
      }
      for(const [mark,local] of [...objects.map((o,i)=>[o,agree(i,'[obj]')]),['mw',agree(2,'[obj]')],['ji','Reflex=Yes'],
        ...Object.entries(classes).map(([a,n])=>[a,'NounClass[obj]=Bantu'+n])]){
        if(!tail.startsWith(mark))continue;
        const base=tail.slice(mark.length);
        if(mark==='mw' && !vowel.test(base) || mark==='m' && vowel.test(base))continue;
        for(const stem of verbs(base,lex))add(attach(stem,'prefix',mark,tail,local),local.includes('Person')?2:1);
      }
    }
    const ending=negative?'i':'e';
    if(after.endsWith(ending) && after.length>=2){
      const base=after.slice(0,-1)+'a';
      if(lex.has(base,'V')){
        const stem=attach(root(base,'V'),'suffix',ending,after,negative?'Tense=Pres':'Mood=Sub');
        out.push({tree:attach(stem,'prefix',subject,word,agreement+(negative?' Polarity=Neg':'')),score:negative?21:lex.has(word)?7:14});
      }
    }
  }
  subjects.forEach((sub,i)=>finite(sub,agree(i),false,true));
  negative.forEach((sub,i)=>finite(sub,agree(i),true,true));
  for(const [prefix,n] of Object.entries(classes))finite(prefix,'NounClass=Bantu'+n,false,false);
  if(word.startsWith('hu'))for(const stem of verbs(word.slice(2),lex))out.push({tree:attach(stem,'prefix','hu',word,'Aspect=Hab'),score:18});
  for(const stem of verbs(word,lex))if(stem.children.length)out.push({tree:stem,score:11,uncertain:true});
  return out;
}
const analyzer=dictionaryLanguage(data,{language:'sw',accepts:w=>/^[a-z]+(?:'[a-z]+)?$/u.test(w),candidates,
  normalize:s=>s.normalize('NFC').toLowerCase().replaceAll('’',"'"),
  context(word,tree,context){
    const words:string[]=context.toLowerCase().match(/[a-z']+/g)??[];
    const index=words.indexOf(word);
    if(index<0 || index+1>=words.length)return 0;
    const next=words[index+1];
    const local=tree.info.features;
    const obj=['mimi','wewe','yeye','sisi','ninyi','wao'].indexOf(next);
    return obj>=0 && local?.includes(agree(obj,'[obj]'))?2:0;
  },
  *segmentForms(tokens){
    const last=tokens.at(-1);
    if(last==='i'||last==='e')yield tokens.slice(0,-1).join('').replace(/a$/,'')+last;
  },
});
export const {analyze,recognizes}=analyzer;
