import data from '../../content/morphology-ta.json';
import {root,type Candidate,type Part} from './morphology-engine';
import {attach,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';

// A Tamil vowel sign replaces the final pulli. Keep the vowel in the
// exponent and store its dependent spelling separately on the child.
const cases:Record<string,[string,string][]>={
  Acc:[['ஐ','ை']],Loc:[['இல்','ில்'],['இடம்','ிடம்']],Ins:[['ஆல்','ால்']],
  Gen:[['இன்','ின்'],['உடைய','ுடைய']],Voc:[['ஏ','ே']],Dat:[['உக்கு','ுக்கு'],['க்கு','க்கு']],
  Ben:[['உக்காக','ுக்காக'],['க்காக','க்காக']],Abl:[['இலிருந்து','ிலிருந்து']],
  Com:[['ஓடு','ோடு'],['உடன்','ுடன்']],
};
const finite:[string,string,string][]=[
  ['ஏன்','ேன்','Person=1 Number=Sing'],['ஆய்','ாய்','Person=2 Number=Sing'],
  ['ஆன்','ான்','Person=3 Number=Sing Gender=Masc'],['ஆள்','ாள்','Person=3 Number=Sing Gender=Fem'],
  ['ஆர்','ார்','Person=3 Number=Sing Honorific=Yes'],['ஓம்','ோம்','Person=1 Number=Plur'],
  ['ஈர்கள்','ீர்கள்','Person=2 Number=Plur'],['ஆர்கள்','ார்கள்','Person=3 Number=Plur'],
];
const markers:Record<string,string[]>={
  Pres:['க்கிற்','கிற்'],Fut:['ப்ப்','வ்','ப்'],Past:['த்த்','ந்த்','ட்ட்','ன்ற்','ண்ட்','ற்ற்','த்','ட்','ற்','இன்'],
};
function pluralBase(lemma:string,plural:string):Part|undefined{
  const ending=['கள்','க்கள்','ங்கள்','ர்கள்','ர்','மார்'].find(e=>plural.endsWith(e)&&e.length<plural.length);
  if(!ending)return;
  return attach(root(lemma,'N'),'suffix',ending,plural,'Number=Plur');
}

// With no recorded paradigm, admit the regular -am alternation only for
// a marked noun. Do not fill holes in a singular-only or irregular table.
function regularNoun(word:string,lex:Lexicon):Part|undefined{
  function citation(stem:string){
    const lemma=stem+'ம்';
    if(lex.facts(lemma,'class').some(([key])=>key==='am'))return lemma;
  }
  if(word.endsWith('ங்கள்')){
    const lemma=citation(word.slice(0,-'ங்கள்'.length));
    if(lemma)return pluralBase(lemma,word);
  }
  for(const [c,endings] of Object.entries(cases)){
    if(c==='Voc')continue;
    for(const [form,surface] of endings){
      if(!/^\p{M}/u.test(surface)||!word.endsWith(surface))continue;
      const stem=word.slice(0,-surface.length);
      const plural=stem.endsWith('ங்கள');
      if(!plural&&!stem.endsWith('த்த'))continue;
      const lemma=citation(stem.slice(0,-(plural?'ங்கள':'த்த').length));
      if(!lemma)continue;
      const base=plural?pluralBase(lemma,stem+'்'):root(lemma,'N');
      if(base)return attach(base,'suffix',form,word,(plural?'':'Number=Sing ')+'Case='+c,{surface});
    }
  }
}

function tamil(word:string,lex:Lexicon):Candidate[]{
  const out:Candidate[]=[];
  if(word.length>44 || word.length<2)return out;
  function nominal(key:string,variant?:string){
    for(const [lemma] of lex.facts(key,'plural')){
      if(variant&&lemma!==variant)continue;
      const tree=pluralBase(lemma,word);
      if(tree)out.push({tree,score:45,uncertain:!!variant});
    }
    for(const [lemma,plural,c] of lex.facts(key,'case')){
      if(variant&&(!plural||lemma!==variant))continue;
      const base=plural?pluralBase(lemma,variant?lemma+'கள்':plural):root(lemma,'N');
      const ending=cases[c]?.find(([,surface])=>word.endsWith(surface)&&word.length>surface.length);
      if(!base||!ending)continue;
      const [form,surface]=ending;
      const tree=attach(base,'suffix',form,word,(plural?'':'Number=Sing ')+'Case='+c,{surface});
      out.push({tree,score:plural?51:47,uncertain:!!variant});
    }
  }
  nominal(word);
  // Allow a retained final l before the Tamil plural suffix only when the same stem, number and
  // case are attested with the regular alternation.
  const lateral=word.lastIndexOf('ல்கள');
  if(!out.length&&lateral>=3){
    const lemma=word.slice(0,lateral+2);
    if(lex.has(lemma,'N'))nominal(word.slice(0,lateral)+'ற'+word.slice(lateral+1),lemma);
  }
  for(const [ending,sign,person] of finite){
    if(!word.endsWith(sign))continue;
    const stem=word.slice(0,-sign.length);
    for(const [lemma,time] of lex.facts(stem,'tense')){
      const marker=markers[time]?.find(m=>stem.endsWith(m==='இன்'?'ின':m.slice(0,-1)));
      if(!marker)continue;
      const surface=marker==='இன்'?'ின்':marker;
      if(stem.length+1<=surface.length)continue;
      const base=attach(root(lemma,'V'),'suffix',marker,stem+'்','Tense='+time,{surface});
      const tree=attach(base,'suffix',ending,word,person,{surface:sign});
      out.push({tree,score:54});
    }
  }
  if(!out.length&&!lex.has(word)){
    const tree=regularNoun(word,lex);
    if(tree)out.push({tree,score:30,uncertain:true});
  }
  return out;
}

// Forward spellings are proposals only. The ordinary analyzer must still
// find the same lemma, endings and order in a known inflection class.
function segmentForms([base,...steps]:string[]){
  let value=base;
  for(const form of steps){
    const sign=[...finite,...Object.values(cases).flat()].find(([m])=>form===m)?.[1];
    if(form==='கள்' && value.endsWith('ம்'))value=value.slice(0,-2)+'ங்கள்';
    else if(sign){
      const stem=value.endsWith('ம்')?value.slice(0,-2)+'த்த':value.endsWith('்')?value.slice(0,-1):value;
      value=stem+sign;
    }else value+=form;
  }
  return [value];
}
export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'ta',accepts:w=>alphabets.ta.test(w),candidates:tamil,segmentForms,
});
