import data from '../../content/morphology-fa.json';
import {root,asBase,part,type Candidate,type Part} from './morphology-engine';
import {attach,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';

const join='\u200c';
const normalize=(s:string)=>s.normalize('NFC').replace(/[\u064b-\u0652\u0670]/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const persons=['م','ی','','یم','ید','ند'];
const owners=['م','ت','ش','مان','تان','شان'];
// Exclude the free-standing Persian copula from single-word analysis.
const copulas=['ام','ای','','ایم','اید','اند'];
function plural(word:string,lex:Lexicon){
  const trees:Part[]=[];
  for(const form of ['ها','ان','یان','گان']){
    if(!word.endsWith(form))continue;
    const marked=word.endsWith(join+form),suffix=marked?join+form:form;
    const base=word.slice(0,-suffix.length)+(form==='گان'?'ه':'');
    if(!lex.has(base,'N'))continue;
    if(form!=='ها'&&!lex.facts(word,'plural').some(([s])=>s===base))continue;
    trees.push(attach(root(base,'N'),'suffix',form,word,'Number=Plur',{surface:suffix}));
  }
  return trees;
}
function persian(word:string,lex:Lexicon):Candidate[]{
  if(word.length<2||word.length>50)return [];
  const result:Candidate[]=[];
  for(const tree of plural(word,lex))result.push({tree,score:51});
  for(const [base] of lex.facts(word,'plural')){
    if(lex.has(base,'N')&&!result.some(r=>r.tree.children[0].label===base))result.push({
      tree:part(word,{form:word,pos:'N',operation:'stem change',features:'Number=Plur'},asBase(root(base,'N'),true)),
      score:lex.has(word,'N')?8:26,uncertain:true,
    });
  }
  for(const [i,owner] of owners.entries())if(word.endsWith(owner)){
    const raw=word.slice(0,-owner.length);
    const candidates=[raw];
    if(raw.endsWith('ی')&&/[او]ی$/u.test(raw))candidates.push(raw.slice(0,-1));
    if(i<3 && raw.endsWith(join+'ا'))candidates.push(raw.slice(0,-2));
    if(i>=3 && raw.endsWith(join))candidates.push(raw.slice(0,-1));
    for(const form of candidates){
      const nouns=plural(form,lex);
      if(lex.has(form,'N'))nouns.push(root(form,'N'));
      for(const noun of nouns){
        if(noun.info.features==='Number=Plur' && form.endsWith('ها')&&form===raw)continue;
        const features='Person[psor]='+(i%3+1)+' Number[psor]='+(i<3?'Sing':'Plur');
        const tree=attach(noun,'suffix',owner,word,features,{role:'clitic',operation:'cliticisation',surface:word.slice(form.length)});
        result.push({tree,score:noun.children.length?57:lex.has(word)?12:28});
      }
    }
  }
  for(const form of ['تر','ترین'])if(word.endsWith(form)){
    const suffix=word.endsWith(join+form)?join+form:form;
    const stem=word.slice(0,-suffix.length);
    if(lex.has(stem,'Adj'))result.push({
      tree:attach(root(stem,'Adj'),'suffix',form,word,form==='تر'?'Degree=Cmp':'Degree=Sup',{surface:suffix}),score:37,
    });
  }
  // A joined present copula selects a participle, not a possessive
  // suffix on a guessed noun. The negative attaches to the participle.
  for(const [i,copula] of copulas.entries()){
    if(!copula||!word.endsWith('ه'+join+copula))continue;
    const participle=word.slice(0,-copula.length-1);
    for(const neg of ['', 'ن']){
      if(!participle.startsWith(neg))continue;
      const stem=participle.slice(neg.length,-1);
      for(const [lemma] of lex.facts(stem,'past')){
        let host=attach(root(lemma,'V'),'suffix','ه',stem+'ه','VerbForm=Part');
        if(neg)host=attach(host,'prefix',neg,participle,'Polarity=Neg');
        const local='VerbForm=Fin Aspect=Perf Tense=Pres Person='+(i%3+1)+' Number='+(i<3?'Sing':'Plur');
        const tree=attach(host,'suffix',copula,word,local,{role:'clitic',operation:'cliticisation',surface:join+copula});
        result.push({tree,score:57});
      }
    }
  }
  for(const tense of ['past','present'])for(const [i,person] of persons.entries()){
    const suffix=tense==='present'&&i===2?'د':person;
    if(!word.endsWith(suffix))continue;
    const body=word.slice(0,word.length-suffix.length);
    const info='Tense='+(tense==='past'?'Past':'Pres')+' Person='+(i%3+1)+' Number='+(i<3?'Sing':'Plur');
    for(const prefix of ['', 'ن','می','می'+join,'نمی','نمی'+join,...tense==='present'?['ب']:[]]){
      if(!body.startsWith(prefix))continue;
      const stem=body.slice(prefix.length);
      if(!stem)continue;
      for(const [lemma] of lex.facts(stem,tense)){
        const neg=prefix.startsWith('ن'),marker=prefix.slice(neg?1:0);
        let tree=root(lemma,'V');
        if(marker)tree=attach(tree,'prefix',marker==='ب'?'ب':'می',marker+stem,marker==='ب'?'Mood=Sub':'Aspect=Imp',{surface:marker});
        if(neg)tree=attach(tree,'prefix','ن',body,'Polarity=Neg');
        if(suffix)tree=attach(tree,'suffix',suffix,word,info);
        else if(prefix)tree.info.features+=' '+info;
        else tree=part(word,{form:word,pos:'V',operation:'inflection',features:info},asBase(tree,true));
        const prefixed=prefix==='ن'&&lex.facts(body,tense).length;
        const score=prefixed?39:prefix?58:lex.has(word,'N')?11:tense==='past'&&suffix?43:22;
        result.push({tree,score,uncertain:tense==='present'&&!prefix});
      }
    }
  }
  return result;
}
export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'fa',normalize,accepts:w=>alphabets.fa.test(w),candidates:persian,simple:16,
  extraInput(w,lex){
    return w.length<=50&&w.includes(join)&&alphabets.fa.test(w)&&(lex.has(w)||persian(w,lex).length>0);
  },
  segmentForms(tokens){
    const [stem,suffix]=tokens;
    if(tokens.length===3&&suffix==='ه'&&copulas.includes(tokens[2])&&stem.endsWith('ن'))
      return [stem.slice(0,-1)+'ه'+join+tokens[2]];
    if(tokens.length===2&&['ها','تر','ترین'].includes(suffix))return [stem+join+suffix];
    if(tokens.length>1&&tokens[0]==='می')return ['می'+join+tokens.slice(1).join('')];
    return [];
  },
});
