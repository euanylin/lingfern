import data from '../../content/morphology-he.json';
import {asBase,root,part,type Candidate,type Part} from './morphology-engine';
import {attach,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {bare,clusters,compatible,patternTree} from './morphology-pointed';
import {alphabets} from './morphology-routes';

const sex=(g:string)=>g==='f'?' Gender=Fem':g==='m'?' Gender=Masc':'';
const endings:Record<string,string>={'1s':'תי','1p':'נו','2s':'ת','2pm':'תם','2pf':'תן','3sf':'ה','3p':'ו'};
const medial=(w:string)=>w.replace(/[ךםןףץ]/g,ch=>'כמנפצ'['ךםןףץ'.indexOf(ch)]);
const finite:Record<string,string>={p:'Tense=Past',n:'Tense=Pres',f:'Tense=Fut',i:'Mood=Imp'};
function predicate(form:string,fields:string[]):Candidate|undefined{
  const [lemma,spelling,bin,radicals,time,num,g,person]=fields;
  if(!compatible(form,spelling))return;
  const local=finite[time]+' Number='+(num==='p'?'Plur':'Sing')+sex(g)+(person?' Person='+person:'')+
    (bin?' Binyan='+bin:'');
  const units=clusters(form),word=bare(form);
  const stem=radicals&&bin?patternTree(lemma,'V',radicals,bin,lemma):root(lemma,'V');
  let tree:Part|undefined;
  if(time==='p'){
    const ending=endings[person+num+g]??endings[person+num];
    if(ending && word.endsWith(ending) && word.length>ending.length)
      tree=attach(stem,'suffix',ending,form,local,{surface:units.slice(-ending.length).join('')});
  }else if(time==='f' && /^[אתינ]/.test(word)&&units.length>1){
    const suf=num==='p'&&word.endsWith('נה')?'נה':num==='p'&&word.endsWith('ו')?'ו':
      num==='s'&&person==='2'&&g==='f'&&word.endsWith('י')?'י':'';
    const first=suf&&word.length>suf.length+1?units.slice(0,-suf.length).join(''):form;
    tree=attach(stem,'prefix',word[0],first,local,{surface:units[0]});
    if(first!==form)tree=attach(tree,'suffix',suf,form,local,{surface:units.slice(-suf.length).join('')});
  }else if(time==='n'||time==='i'){
    const ending=time==='i'?num==='p'?'ו':g==='f'?'י':'':num==='p'?(g==='m'?'ים':'ות'):g==='f'?word.slice(-1):'';
    if(ending&&word.endsWith(ending)&&word.length>ending.length && (ending.length>1||/[תיוה]/.test(ending)))
      tree=attach(stem,'suffix',ending,form,local,{surface:units.slice(-ending.length).join('')});
  }
  if(!tree)tree=radicals&&bin?patternTree(form,'V',radicals,bin,lemma,local):
    part(form,{form,pos:'V',operation:'stem change',features:local},asBase(stem,true));
  tree.info.note=spelling;
  // A pointed text resolves the binyan. For ordinary plene spelling,
  // prefer the head with a surviving (possibly allomorphic) lexical stem.
  const aligned=word.startsWith(medial(lemma).replace(/ה$/u,'')) && lemma.length>=3;
  const transparent=tree.info.operation==='inflection';
  const score=(time==='p'?40:time==='f'?33:time==='n'?29:25)+(radicals?2:0)+
    (aligned?3:0)+(transparent?10:0)+(bin==="Pa'al"?1:0);
  return {tree,score};
}

function hebrew(word:string,lex:Lexicon):Candidate[]{
  const units=clusters(word);
  if(!units.length||units.length>30)return [];
  const result:Candidate[]=[];
  function bases(form:string,definite:boolean){
    const readings:Candidate[]=[],key=bare(form);
    // After a definite article a dagesh may belong to the article, even
    // when it is absent in the citation noun.
    const check=definite?form.replace(/^([א-ת][\p{M}]*?)\u05bc/u,'$1'):form;
    if(!definite)for(const fields of lex.facts(key,'v')){
      const entry=predicate(form,fields);
      if(entry)readings.push(entry);
    }
    for(const [lemma,spelling,pos,g] of lex.facts(key,'plural')){
      if(!compatible(check,spelling))continue;
      const ending=key.slice(-2);
      const tree=attach(root(lemma,pos),'suffix',ending,form,'Number=Plur'+sex(g),{surface:clusters(form).slice(-2).join('')});
      tree.info.note=spelling;
      const unchanged=key.slice(0,-2)===medial(lemma);
      readings.push({tree,score:(pos==='N'?52:40)+(unchanged?3:0)});
    }
    for(const pos of lex.tags(key)){
      if(definite && pos!=='N'&&pos!=='Adj')continue;
      const canon=lex.facts(key,'head').filter(([p])=>p===pos);
      const match=canon.find(([,spelling])=>compatible(check,spelling));
      if(/\p{M}/u.test(check)&&!match)continue;
      const tree=root(form,pos);
      if(match){
        tree.info.note=match[1];
        if(match[2])tree.info.features=sex(match[2]).trim();
      }
      readings.push({tree,score:pos==='N'?49:20});
    }
    return readings;
  }
  const initials=[/ו/,/[ש]/,/[בכלמ]/,/ה/];
  for(let n=0;n<Math.min(5,units.length);n++){
    const prefixes=units.slice(0,n),tail=units.slice(n).join('');
    let at=-1;
    if(prefixes.some(s=>{
      at=initials.findIndex((slot,i)=>i>at&&slot.test(s[0]));
      return at<0;
    }))break;
    if(n && bare(tail).length<2)break;
    const definite=prefixes.at(-1)?.[0]==='ה';
    if(definite&&prefixes.length>1 && /[בכל]/.test(prefixes.at(-2)![0]))continue;
    for(const entry of bases(tail,definite)){
      if(prefixes.some(p=>/[בכלמ]/.test(p[0])) && entry.tree.info.pos==='V')continue;
      let tree=entry.tree;
      for(let i=n-1;i>=0;i--){
        const form=prefixes[i][0],surface=prefixes[i];
        const value=form==='ה'?'Definite=Def':form==='ו'?'Conj=Yes':form==='ש'?'Rel=Yes':'Prep='+form;
        const affix=form==='ה';
        tree=attach(tree,'prefix',form,surface+tree.label,value,affix?{surface}:{role:'clitic',operation:'cliticisation',surface});
      }
      const bonus=definite?21:0;
      result.push({tree,score:entry.score+bonus-3*n,uncertain:n>0&&!definite});
    }
  }
  return result;
}

export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'he',accepts:w=>alphabets.he.test(w),candidates:hebrew,simple:false,
  context(word,tree,sentence){
    const start=sentence.indexOf(word);
    if(start<0)return 0;
    const before=sentence.slice(0,start).trim();
    if(tree.info.pos==='V' && /(?:^|\s)(?:היא|הוא|אני|הם|אנחנו)$/.test(before))return 3;
    if(tree.info.pos==='N' && /(?:^|\s)(?:את|של|יש|מצאתי)$/.test(before))return 3;
    return 0;
  },
});
