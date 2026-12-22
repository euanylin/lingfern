import data from '../../content/morphology-ko.json';
import {root,type Candidate,type Part} from './morphology-engine';
import {attach,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';

// A contracted past vowel and final ㅆ share a Hangul block. Expose the
// citation ending, while keeping the composable trailing jamo as its surface.
const coda=(s:string)=>(s.charCodeAt(s.length-1)-0xac00)%28;
const vowel=(s:string)=>Math.floor((s.charCodeAt(s.length-1)-0xac00)/28)%21;
function replaceFinal(s:string,final:number){
  return s.slice(0,-1)+String.fromCharCode(s.charCodeAt(s.length-1)-coda(s)+final);
}
function pastEnding(lemma:string,connective:string){
  return lemma.endsWith('하다')?'였':[0,9].includes(vowel(connective))?'았':'었';
}
const cases:[string,string,string?][]=[
  ['이','Case=Nom','C'],['가','Case=Nom','V'],['을','Case=Acc','C'],['를','Case=Acc','V'],
  ['은','Topic=Yes','C'],['는','Topic=Yes','V'],['의','Case=Gen'],['에','Case=Loc'],
  ['한테','Case=Dat'],['에게','Case=Dat'],['에서','Case=Abl'],['와','Case=Com','V'],['과','Case=Com','C'],
  ['으로','Case=Ins','R'],['로','Case=Ins','L'],['도','Focus=Add'],['만','Focus=Lim'],['까지','Case=Ter'],
  ['부터','Case=Abl'],['에게서','Case=Abl'],['께','Case=Dat Honorific=Yes'],
];
function fits(stem:string,condition?:string){
  if(!stem)return false;
  const jong=coda(stem);
  switch(condition){
    case 'V':return jong===0;
    case 'C':return jong!==0;
    case 'L':return jong===0||jong===8;
    case 'R':return jong!==0&&jong!==8;
    default:return true;
  }
}

function korean(word:string,lex:Lexicon):Candidate[]{
  if(word.length<2 || word.length>32)return [];
  const result:Candidate[]=[];
  function nouns(form:string){
    const bases:Part[]=[];
    if(form.endsWith('들')&&lex.has(form.slice(0,-1),'N'))
      bases.push(attach(root(form.slice(0,-1),'N'),'suffix','들',form,'Number=Plur'));
    for(const p of ['N','Pron','Num'])if(lex.has(form,p))bases.push(root(form,p));
    return bases;
  }
  if(word.endsWith('들'))for(const tree of nouns(word))if(tree.children.length)result.push({tree,score:30});
  for(const [ending,features,condition] of cases)if(word.endsWith(ending)){
    const form=word.slice(0,-ending.length);
    if(!fits(form,condition))continue;
    const bases=nouns(form);
    // Locative and dative particles can end in a topic/focus particle.
    if(['은','는','도','만'].includes(ending)){
      for(const [inner,local,rule] of cases){
        if(!/^(?:에|에게|에서|한테|에게서|까지|부터|으로|로|께)$/.test(inner)||!form.endsWith(inner))continue;
        const host=form.slice(0,-inner.length);
        if(fits(host,rule))for(const noun of nouns(host))bases.push(attach(noun,'suffix',inner,form,local));
      }
    }
    for(const tree of bases)result.push({
      tree:attach(tree,'suffix',ending,word,features),score:24+ending.length+(tree.children.length?6:0),
    });
  }
  function predicates(lemma:string){
    return lex.tags(lemma).filter(p=>p==='V'||p==='Adj').map(pos=>root(lemma,pos));
  }
  function honorifics(form:string):Part[]{
    const found:Part[]=[];
    if(!form.endsWith('시'))return found;
    for(const ending of ['으시','시']){
      if(!form.endsWith(ending))continue;
      const stem=form.slice(0,-ending.length);
      if(!fits(stem,ending==='시'?'V':'R'))continue;
      for(const lemma of [stem+'다',...(!coda(stem)&&ending==='시'?[replaceFinal(stem,8)+'다']:[])]){
        for(const p of predicates(lemma))found.push(attach(p,'suffix',ending,form,'Honorific=Yes'));
      }
    }
    return found;
  }
  function past(form:string){
    const entries:Candidate[]=[];
    if(coda(form)!==20)return entries;
    const connective=replaceFinal(form,0);
    for(const [lemma,pos] of lex.facts(connective,'connective')){
      const ending=pastEnding(lemma,connective);
      const visible=form.endsWith(ending)&&form.length>1?ending:'ᆻ';
      const tree=attach(root(lemma,pos),'suffix',ending,form,'Tense=Past',{surface:visible,stem:visible==='ᆻ'?connective:undefined});
      entries.push({tree,score:44+(pos==='V'?1:0)+(lemma.endsWith('하다')?2:0)});
    }
    if(connective.endsWith('셔')){
      for(const p of honorifics(form.slice(0,-1)+'시')){
        const tree=attach(p,'suffix','었',form,'Tense=Past',{surface:'ᆻ',stem:connective});
        entries.push({tree,score:52});
      }
    }
    return entries;
  }
  const endings:[string,string,string?][]=[
    ['다','Mood=Ind'],['습니다','Polite=Form','R'],['어요','Polite=Form'],['지만','VerbForm=Conv'],
    ['고','VerbForm=Conv'],['으면','Mood=Cnd','R'],['면','Mood=Cnd','L'],['는데','VerbForm=Conv'],
    ['거나','VerbForm=Conv'],['네요','Polite=Form Mood=Mir'],['죠','Polite=Form'],['지','VerbForm=Conv'],
    ['구나','Mood=Mir'],['던','VerbForm=Part'],['을','VerbForm=Part Tense=Fut','R'],
    ['는','VerbForm=Part Tense=Pres'],['기','VerbForm=Vnoun'],
    ['습니까','Polite=Form Mood=Int','R'],['어','Polite=Infm'],
    ['더니','VerbForm=Conv'],['느냐','Mood=Int'],['니','Mood=Int'],['냐','Mood=Int'],
    ['으려고','Mood=Purp','R'],['려고','Mood=Purp','L'],['으니까','VerbForm=Conv','R'],
    ['니까','VerbForm=Conv','L'],['면서','VerbForm=Conv','L'],['으면서','VerbForm=Conv','R'],
    ['자','Mood=Hort'],['는다','Tense=Pres Mood=Ind','R'],['고요','Polite=Form VerbForm=Conv'],
  ];
  for(const [ending,features,condition] of endings)if(word.endsWith(ending)){
    const stem=word.slice(0,-ending.length);
    if(!fits(stem,condition))continue;
    if(!['기','는','을','는다','자','려고','으려고'].includes(ending)){
      for(const {tree,score} of past(stem))result.push({tree:attach(tree,'suffix',ending,word,features),score});
    }
    // Plain -아/어 and polite -아요/어요 require a licensed connective.
    // Here they can only follow a prefinal past or modal exponent.
    const vowelEnding=ending==='어요'||ending==='어';
    const bases=vowelEnding?[]:honorifics(stem);
    if(!vowelEnding&&ending!=='다')bases.push(...predicates(stem+'다'));
    if(/^(?:는|는데|네요|니|니까|느냐)$/.test(ending)){
      if(coda(stem)===8)continue;
      if(!coda(stem))bases.push(...predicates(replaceFinal(stem,8)+'다'));
    }
    if(stem.endsWith('겠')){
      const plain=stem.slice(0,-1);
      for(const p of [...predicates(plain+'다'),...honorifics(plain)])
        bases.push(attach(p,'suffix','겠',stem,'Mood=Pot'));
    }
    for(const p of bases){
      if(['는','는데','는다','느냐','자','려고','으려고'].includes(ending)&&p.info.pos!=='V')continue;
      if(['는','는데','는다','느냐','으려고','려고','자'].includes(ending)&&p.info.features?.includes('Mood=Pot'))continue;
      const local=p.info.features?.includes('Mood=Pot')?features.replace('Mood=Int','SentenceType=Int'):features;
      const bonus=p.info.features?.includes('Honorific=Yes')?4:0;
      result.push({tree:attach(p,'suffix',ending,word,local),score:32+bonus+(p.info.pos==='V'?1:0)});
    }
  }
  // A final ㄴ or ㅂ is written in the preceding syllable. In both
  // paradigms a lexical final ㄹ can drop at the same boundary.
  for(const [ending,jong,affix,local] of [
    ['니다',17,'ㅂ니다','Polite=Form'],['니까',17,'ㅂ니까','Polite=Form Mood=Int'],
    ['다',4,'ㄴ다','Tense=Pres Mood=Ind'],
  ] as const)if(word.endsWith(ending)){
    const contracted=word.slice(0,-ending.length);
    if(coda(contracted)!==jong)continue;
    const plain=replaceFinal(contracted,0);
    for(const p of [...predicates(plain+'다'),...predicates(replaceFinal(plain,8)+'다'),...honorifics(plain)]){
      if(jong===4&&p.info.pos!=='V')continue;
      const surface=String.fromCharCode(0x11a7+jong)+ending;
      const score=lex.has(word)&&jong===4?8:p.info.features?.includes('Honorific=Yes')?43:39;
      result.push({tree:attach(p,'suffix',affix,word,local,{surface,stem:plain}),score});
    }
  }
  // The productive honorific sequence -(으)시- + -어요 has both
  // contracted realizations -(으)세요 and -(으)셔요.
  if(word.endsWith('세요')||word.endsWith('셔요')){
    const base=word.slice(0,-2);
    for(const p of honorifics(base+'시')){
      const tree=attach(p,'suffix','어요',word,'Polite=Form',{surface:word.slice(-2)});
      result.push({tree,score:48});
    }
  }
  for(const extra of ['요','서',''])if(word.endsWith(extra)){
    const connective=word.slice(0,word.length-extra.length);
    for(const [lemma,pos] of lex.facts(connective,'connective')){
      const ending=lemma.endsWith('하다')?'여':[0,9].includes(vowel(connective))?'아':'어';
      const surface=connective.length>1&&connective.endsWith(ending)?ending:'';
      const connected=attach(root(lemma,pos),'suffix',ending,connective,'VerbForm=Conv',{surface});
      const tree=extra?attach(connected,'suffix',extra,word,extra==='요'?'Polite=Form':'VerbForm=Conv'):connected;
      result.push({tree,score:extra?37:18});
    }
  }
  return result;
}
function segmentForms([lemma,tense,...rest]:string[],lex:Lexicon){
  if(!['았','었','였'].includes(tense))return [];
  return lex.facts(lemma,'conjugation').flatMap(([form])=>
    pastEnding(lemma,form)===tense&&!coda(form)?[replaceFinal(form,20)+rest.join('')]:[]);
}
export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'ko',accepts:w=>alphabets.ko.test(w),candidates:korean,segmentForms,
});
