import { asBase, combine, part, root, type Candidate, type Part } from './morphology-engine';
import { affixName, realizations } from './morphology-malindo-forms';
import { readPath } from './morphology-malindo-index';

type Step=ReturnType<typeof readPath>['steps'][number];
function attach(base:Part, {mark,word,pos,surface}:Step):Part {
  const {left,right,body}=surface;
  const affix=affixName(mark);
  const features=mark==='Act'||mark==='Pass'?'Voice='+mark:mark==='Sup'?'Degree=Sup':
    mark==='Rpl'?'Number=Plur':undefined;
  const stem=asBase(base,!!features);
  if(body!==base.label)stem.info.surface=body;
  if(mark==='tidak' || mark==='tak'){
    // These are free negators written together only within the complex
    // form. Do not turn them into ordinary, productive prefixes.
    return combine(mark+' '+base.label,{form:word,pos,operation:'negation'},
      part(mark,{form:mark,roles:'negator'}),stem,'negates');
  }
  if(mark.startsWith('Pair')){
    const label=mark.split(':')[1];
    const other=part(label,{form:label,roles:'co-member',surface:left||right});
    return combine(word,{form:word,pos,operation:'compound'},
      left?other:stem,left?stem:other,'coordinates','rhyming',!left);
  }
  if(mark.startsWith('R') || mark.startsWith('Echo')){
    const range=mark==='Rpart'?'initial consonant + e':mark.startsWith('Echo')?'rhyming':'full';
    const form=left?left.replace(/-$/,''):right.slice(1);
    const copy=part(form,{form,roles:'copy',surface:left||right,features});
    return combine(word,{form:word,pos,features,operation:'reduplication'},
      left?copy:stem,left?stem:copy,'copies',range,!left);
  }
  if(affix.includes('--')){
    // Keep the lexical exponent separate from its spelling. For example
    // peN-…-an on tulis is pen-…-an around the surface stem ulis.
    const form=affix.replace('--','-…-');
    stem.info.surface=body;
    return combine(word,{form:word,pos,operation:'circumfixation'},stem,
      part(form,{form,roles:'circumfix',surface:left+'-…-'+right}),'around','|'+body,true);
  }
  const exponent=part(affix,{form:affix.replace('-',''),surface:left||right,
    roles:left?'prefix':'suffix',features});
  return combine(word,{form:word,pos,features,operation:features?'inflection':'derivation'},
    left?exponent:stem,left?stem:exponent,'attaches',undefined,!left);
}

export function pathTree(path:ReturnType<typeof readPath>):Candidate {
  const {base,steps,ref,grade}=path;
  let tree=root(base.word,base.pos);
  for(const step of steps){
    tree=attach(tree,step);
    tree.info.sources='MALINDO '+ref;
  }
  if(!steps.length)tree.info.sources='MALINDO '+ref;
  const uncertain=grade===1 || !base.pos || steps.some(s=>!s.pos || /^per--(?:i|kan)$/.test(s.mark));
  const lexical=!steps.length && /^(?:mereka|tetapi|beruang|beras|terapi|perahu|beringin)$/.test(path.word);
  const verbalStem=steps.at(-1)?.mark==='ter-' && /^-(?:i|kan)$/.test(steps.at(-2)?.mark??'');
  return {tree,score:grade*10+(lexical || verbalStem?2:Number(!!steps.length)),uncertain};
}

export function plural(base:Candidate):Candidate {
  const [surface]=realizations(base.tree.label,'Rpl');
  return {tree:attach(base.tree,{word:surface.word,pos:'N',mark:'Rpl',surface}),score:base.score-3,uncertain:true};
}

// A pronoun and an emphatic/interrogative particle can stack, in that
// order. A written -nya is not sufficient to decide between a possessor,
// a determiner and an object. Preserve those readings in isolation.
export function clitics(host:Candidate, ending:string):Candidate[] {
  const {tree}=host;
  const {pos,features}=tree.info;
  const form=tree.label+ending;
  const particle=ending==='lah'||ending==='kah';
  const options:string[]=[];
  if(particle)options.push(ending==='kah'?'PartType=Int':'PartType=Emp');
  else if(pos==='N' || pos==='V'){
    const role=pos==='N'?'psor':features==='Voice=Pass'?'agent':'obj';
    const person=ending==='ku'?'1':ending==='mu'?'2':'3';
    options.push('Person['+role+']='+person+(person==='3'?'':' Number['+role+']=Sing'));
    if(ending==='nya' && pos==='N')options.push('Definite=Def');
  }
  return options.map((bundle,i)=>{
    const full=[features,bundle].filter(Boolean).join(' ');
    const exponent=part('-'+ending,{form:ending,surface:ending,roles:'clitic',features:bundle});
    const result=combine(form,{form,pos,operation:'cliticisation',features:full},asBase(tree),
      exponent,'attaches',undefined,true);
    return {tree:result,score:host.score-2-i,uncertain:true};
  });
}
