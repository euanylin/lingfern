import data from '../../content/morphology-ja.json';
import {root,type Candidate,type Part} from './morphology-engine';
import {attach,compound,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';

type Column='a'|'i'|'e'|'o'|'t';
type Conjugation='ichidan'|'godan'|'irregular';
type Stem={tree:Part; group:Conjugation; score:number};
const rows:Record<string,string>={
  う:'わいえおっ',く:'かきけこい',ぐ:'がぎげごい',す:'さしせそし',つ:'たちてとっ',
  ぬ:'なにねのん',ぶ:'ばびべぼん',む:'まみめもん',る:'らりれろっ',
};
const voiced=/[ぐぬぶむ]$/;
const index={a:0,i:1,e:2,o:3,t:4};
function realize(lemma:string,group:Conjugation,col:Column){
  if(group==='ichidan')return lemma.slice(0,-1);
  if(group==='irregular'){
    if(lemma==='来る')return '来';
    if(lemma==='くる')return col==='a'||col==='o'?'こ':'き';
    return lemma.slice(0,-2)+'し';
  }
  if(col==='t' && /(?:行く|いく|ゆく)$/.test(lemma))return lemma.slice(0,-1)+'っ';
  return lemma.slice(0,-1)+rows[lemma.at(-1)!]?.[index[col]];
}

function japanese(word:string,lex:Lexicon,outer=true):Candidate[]{
  const result:Candidate[]=[];
  if(word.length<2 || word.length>30)return result;
  function verbs(surface:string,col:Column,budget=2):Stem[]{
    if(!surface)return [];
    const found:Stem[]=[];
    function offer(tree:Part,group:Conjugation,score:number){
      if(realize(tree.label,group,col)!==surface)return;
      found.push({tree,group,score:score+(lex.facts(tree.label,'common').length?11:0)});
    }
    if(surface==='来')offer(root('来る','V'),'irregular',31);
    if(surface==='こ'||surface==='き')offer(root('くる','V'),'irregular',29);
    if(surface.endsWith('し')){
      const noun=surface.slice(0,-1);
      if(!noun)offer(root('する','V'),'irregular',33);
      else if(lex.facts(noun,'suru').length)offer(attach(root(noun,'N'),'suffix','する',noun+'する',undefined,{pos:'V'}),'irregular',32);
    }
    const possible=[surface+'る',...Object.keys(rows).map(end=>surface.slice(0,-1)+end)];
    for(const lemma of new Set(possible)){
      if(lemma==='来る'||lemma==='する'||lemma==='くる'||lemma.length<2)continue;
      for(const [group] of lex.facts(lemma,'v'))offer(root(lemma,'V'),group as Conjugation,21);
    }
    if(budget>0){
      for(const entry of extended(surface+'る',budget-1))offer(entry.tree,'ichidan',entry.score);
      for(const form of ['られる','させる','れる','せる']){
        if(!surface.endsWith(form.slice(0,-1)))continue;
        for(const stem of voice(surface+'る',form,budget-1))offer(stem.tree,'ichidan',stem.score);
      }
    }
    return found;
  }
  function connective(text:string,budget:number){
    const ending=text.slice(-1);
    if(text.length<2||ending!=='て'&&ending!=='で')return [];
    return verbs(text.slice(0,-1),'t',budget).filter(s=>voiced.test(s.tree.label)===(ending==='で')).map(({tree,score})=>({
      tree:attach(tree,'suffix','て',text,'VerbForm=Conv',{surface:ending}),score,
    }));
  }
  // て/で + いる is itself an ichidan predicate. The same analyzer can
  // then compose its negative, past and polite forms without flattening.
  function extended(full:string,budget:number):Candidate[]{
    if(/(?:て|で)いる$/.test(full)){
      return connective(full.slice(0,-2),budget).map(({tree,score})=>({
        tree:attach(tree,'suffix','いる',full,'Aspect=Prog VerbForm=Fin'),score:score+9,
      }));
    }
    if(!/[えけげせてねべめれ]る$/.test(full))return [];
    const items:Candidate[]=[];
    for(const {tree,group,score} of verbs(full.slice(0,-1),'e',0)){
      if(group!=='godan')continue;
      // A lexical ichidan verb may coincide with a potential. Retain it.
      items.push({tree:attach(tree,'suffix','る',full,'Mood=Pot'),score:lex.has(full,'V')?8:score-2,uncertain:true});
    }
    return items;
  }
  function voice(full:string,form:string,budget:number):Stem[]{
    const base=full.slice(0,-form.length),long=form.length===3,pass=form.endsWith('れる');
    const inputs=verbs(base,'a',budget);
    // する has the independent irrealis forms さ-れる and さ-せる.
    if(base.endsWith('さ'))inputs.push(...verbs(base.slice(0,-1)+'し','a',0).filter(s=>s.group==='irregular'));
    const found:Stem[]=[];
    for(const {tree,group,score} of inputs){
      const suru=group==='irregular'&&tree.label.endsWith('する');
      if(suru?!base.endsWith('さ')||long:long!==(group!=='godan'))continue;
      if(tree.info.features?.includes('Voice=') && (!pass || !tree.info.features.includes('Voice=Cau')))continue;
      found.push({tree:attach(tree,'suffix',form,full,pass?'Voice=Pass':'Voice=Cau'),group:'ichidan',score:score+4});
      if(pass&&long&&!tree.info.features?.includes('Voice='))
        found.push({tree:attach(tree,'suffix',form,full,'Mood=Pot'),group:'ichidan',score:score+2});
    }
    return found;
  }
  function add(tree:Part,score:number){result.push({tree,score});}
  function complete(base:Part,first:string,full:string,local:string,score:number,outer?:[string,string]){
    const tree=attach(base,'suffix',first,full,local);
    add(outer?attach(tree,'suffix',outer[0],word,outer[1]):tree,score);
  }
  if(word.endsWith('る'))result.push(...extended(word,1));
  if(word.endsWith('ください')){
    for(const {tree,score} of connective(word.slice(0,-4),1))
      add(attach(tree,'suffix','ください',word,'Mood=Imp Polite=Form VerbForm=Fin'),score+10);
  }
  if(outer){
    const layers:[string,string,RegExp][]=[
      ['でした','Polite=Form Tense=Past',/ません$/],
      ['です','Polite=Form',/(?:ない|たい|かった)$/],
      ['でしょう','Polite=Form Mood=Prsm',/[うくぐすつぬぶむるたいだ]$/],
      ['だろう','Mood=Prsm',/[うくぐすつぬぶむるたいだ]$/],
    ];
    for(const [ending,local,allowed] of layers)if(word.endsWith(ending)){
      const inner=word.slice(0,-ending.length);
      if(!allowed.test(inner))continue;
      const bases=japanese(inner,lex,false);
      if(lex.facts(inner,'v').length)bases.push({tree:root(inner,'V'),score:21});
      if(lex.facts(inner,'adj').length)bases.push({tree:root(inner,'Adj'),score:23});
      for(const {tree,score} of bases)if(['Adj','V'].includes(tree.info.pos!))
        add(attach(tree,'suffix',ending,word,local),score+6);
    }
  }
  if(word.endsWith('する')&&lex.facts(word.slice(0,-2),'suru').length)
    add(attach(root(word.slice(0,-2),'N'),'suffix','する',word,undefined,{pos:'V'}),44);
  for(const form of ['られる','させる','れる','せる'])if(word.endsWith(form)){
    for(const stem of voice(word,form,1))add(stem.tree,stem.score+2);
  }
  const rules:[string,Column,string,string,string?,string?][]=[
    ['ない','a','ない','Polarity=Neg'],['なかった','a','ない','Polarity=Neg','た','Tense=Past'],
    ['なくて','a','ない','Polarity=Neg','て','VerbForm=Conv'],
    ['ます','i','ます','Polite=Form'],['ました','i','ます','Polite=Form','た','Tense=Past'],
    ['ません','i','ます','Polite=Form','ん','Polarity=Neg'],['ましょう','i','ます','Polite=Form','う','Mood=Vol'],
    ['たい','i','たい','Mood=Des'],['たかった','i','たい','Mood=Des','た','Tense=Past'],
    ['ば','e','ば','Mood=Cnd'],['れば','i','れば','Mood=Cnd'],
    ['う','o','う','Mood=Vol'],['よう','i','よう','Mood=Vol'],
  ];
  for(const [ending,col,form,feature,outer,next] of rules)if(word.endsWith(ending)){
    const stem=word.slice(0,-ending.length);
    for(const {tree,group,score} of verbs(stem,col)){
      if((col==='e'||col==='o')&&group!=='godan')continue;
      if((ending==='れば'||ending==='よう')&&group==='godan')continue;
      complete(tree,form,stem+form,feature,score+10,outer?[outer,next!]:undefined);
    }
  }
  for(const ending of ['たくない','たくなかった'])if(word.endsWith(ending)){
    const host=word.slice(0,-ending.length);
    for(const {tree,score} of verbs(host,'i')){
      const desired=attach(tree,'suffix','たい',host+'たい','Mood=Des');
      complete(desired,'ない',host+'たくない','Polarity=Neg',score+12,ending==='たくない'?undefined:['た','Tense=Past']);
    }
  }
  if(/[ただ]ら$/.test(word)){
    const surface=word.slice(-2);
    for(const {tree,score} of verbs(word.slice(0,-2),'t')){
      if(voiced.test(tree.label)!==surface.startsWith('だ'))continue;
      add(attach(tree,'suffix','たら',word,'Mood=Cnd',{surface}),score+6);
    }
  }
  const ending=word.at(-1)!;
  if('たてだで'.includes(ending)){
    const past='ただ'.includes(ending);
    for(const {tree,score} of verbs(word.slice(0,-1),'t')){
      if(voiced.test(tree.label)!=='だで'.includes(ending))continue;
      add(attach(tree,'suffix',past?'た':'て',word,past?'Tense=Past':'VerbForm=Conv',{surface:ending}),score+5);
    }
  }
  for(const ending of ['かった','くない','くなかった','くて','く','ければ','さ']){
    if(!word.endsWith(ending))continue;
    const stem=word.slice(0,-ending.length),lemma=stem+'い';
    if(!lex.facts(lemma,'adj').length)continue;
    const base=root(lemma,'Adj');
    if(ending.includes('な'))complete(base,'ない',stem+'くない','Polarity=Neg',49,ending.endsWith('た')?['た','Tense=Past']:undefined);
    else if(ending==='さ')add(attach(base,'suffix','さ',word,undefined,{pos:'N'}),34);
    else {
      const [form,features]=ending==='かった'?['た','Tense=Past']:ending==='ければ'?['ば','Mood=Cnd']:
        ending==='くて'?['て','VerbForm=Conv']:['く','VerbForm=Adv'];
      add(attach(base,'suffix',form,word,features),46);
    }
  }
  if(word.length>=3 && lex.has(word,'N') && !result.length){
    for(let i=1;i<word.length;i++){
      const a=word.slice(0,i),b=word.slice(i);
      if(!lex.has(a,'N')||!lex.has(b,'N'))continue;
      if(!/^\p{Script=Han}+$/u.test(word) && !/[学者員店館駅機所]$/.test(word))continue;
      result.push({tree:compound(word,root(a,'N'),root(b,'N'),'N','right',true),score:14+Math.min(i,b.length),uncertain:true});
    }
  }
  return result;
}

function segmentForms([lemma,...steps]:string[],lex:Lexicon) {
  let full=lemma;
  const known=lex.facts(lemma,'v')[0]?.[0];
  let group:Conjugation=['する','来る','くる'].includes(lemma)?'irregular':known as Conjugation;
  for(const step of steps){
    if(step==='た'&&full.endsWith('ない'))full=full.slice(0,-1)+'かった';
    else if(step==='た'&&full.endsWith('ます'))full=full.slice(0,-1)+'した';
    else if(lex.facts(full,'adj').length)full=full.slice(0,-1)+(step==='た'?'かった':'く'+step);
    else if(group){
      const col=/^(た|て)$/.test(step)?'t':/^(ない|れる|せる|られる|させる)$/.test(step)?'a':'i';
      full=realize(full,group,col)+(col==='t'&&voiced.test(full)?step==='た'?'だ':'で':step);
      group='ichidan';
    }else full+=step;
  }
  return [full];
}
export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'ja',accepts:w=>alphabets.ja.test(w),candidates:(w,lex)=>japanese(w,lex),segmentForms,
  context(word,tree,sentence){
    const i=sentence.indexOf(word);
    if(i<0)return 0;
    const before=sentence.slice(0,i).trim();
    const base=tree.children[0]?.label;
    if(base==='行く' && /(?:に|へ|まで)$/.test(before))return 4;
    if(base==='行う' && before.endsWith('を'))return 4;
    return 0;
  },
});
