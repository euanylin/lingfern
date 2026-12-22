import {root,zero,type Candidate} from './morphology-engine';
import {attach,dictionaryLanguage,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';
import type {WordPack} from './morphology-pack';

const hindi={
  infinitive:'ना',habitual:'त', agreement:['ा','ी','े','ीं'], directF:'ें',oblique:'ों',vocative:'ो',
  feminine:'ी',short:'ि',long:'ा',longPlural:'याँ',longOblique:'यों',shortVocative:'यो',
};
const urdu={
  infinitive:'نا',habitual:'ت', agreement:['ا','ی','ے','یں'],directF:'یں',oblique:'وں',vocative:'و',
  feminine:'ی',short:'',long:'ا',longPlural:'یاں',longOblique:'یوں',shortVocative:'یو',
};
const genders=['Masc','Fem','Masc','Fem'];
const numbers=['Sing','Sing','Plur','Plur'];
const bundle=(gender:string,number:string,c?:string)=>
  [gender&&'Gender='+gender,number&&'Number='+number,c&&'Case='+c].filter(Boolean).join(' ');
const normUrdu=(s:string)=>s.normalize('NFC').replace(/[\u064b-\u0652\u0670]/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک');

export function hindustani(language:'hi'|'ur',data:WordPack){
  const hi=language==='hi';
  const endings=hi?hindi:urdu;
  const {infinitive,habitual,agreement,directF,oblique,vocative,feminine,short,long,longPlural,longOblique,shortVocative}=endings;
  const masculine=hi?[long]:[long,'ہ'];
  const nominal=[longPlural,longOblique,shortVocative,directF,oblique,vocative,agreement[2],feminine,
    ...(hi?['एँ','ओं','ए','ओ']:[])];
  function candidates(word:string,lex:Lexicon,explicit:boolean){
    const result:Candidate[]=[];
    if(word.length<=1||word.length>40)return result;
    const hasGender=(w:string,g:string)=>lex.facts(w,'gender').some(([tag])=>tag===g);
    function noun(lemma:string,gender:string,number:string,c:string,ending:string,score:number,adj=false){
      if(!ending||ending.length>=word.length||!word.endsWith(ending))return;
      const tree=attach(root(lemma,adj?'Adj':'N'),'suffix',ending,word,bundle(gender,number,c));
      result.push({tree,score:score+(c==='Dir'?3:0)+(number==='Plur'&&gender==='Masc'?1:0),uncertain:score<30});
    }
    // Keep the oblique singular beside a homophonous direct plural. The
    // inflection is a single cumulative exponent, not two invented affixes.
    for(const type of ['nom','adj']){
      for(const [lemma,gender,num,c] of lex.facts(word,type)){
        const ending=nominal.find(e=>word.endsWith(e) &&
          (![longPlural,longOblique,shortVocative].includes(e)||lemma.endsWith(feminine)||hi&&lemma.endsWith('ई')));
        if(ending)noun(lemma,gender,num,c,ending,42,type==='adj');
      }
    }
    for(const [end,c] of [[longPlural,'Dir'],[longOblique,'Obl'],[shortVocative,'Voc']]){
      if(!word.endsWith(short+end))continue;
      const lemma=word.slice(0,-(short+end).length)+feminine;
      if(hasGender(lemma,'Fem'))noun(lemma,'Fem','Plur',c,end,27);
    }
    for(const [end,c] of [[directF,'Dir'],[oblique,'Obl'],[vocative,'Voc'],[agreement[2],'Dir']]){
      if(!word.endsWith(end))continue;
      const stem=word.slice(0,-end.length);
      if(end!==agreement[2])for(const [gender] of lex.facts(stem,'gender')){
        if(end===directF && gender!=='Fem' || stem.endsWith(feminine)&&gender==='Fem')continue;
        if(c!=='Dir' && gender==='Masc' && masculine.some(last=>stem.endsWith(last)))continue;
        noun(stem,gender,'Plur',c,end,26);
      }
      if(end!==directF)for(const a of masculine)if(hasGender(stem+a,'Masc')){
        noun(stem+a,'Masc','Plur',c,end,27);
        if(end===agreement[2])noun(stem+a,'Masc','Sing','Obl',end,26);
      }
    }
    if(explicit && lex.has(word,'N') && hasGender(word,'Masc') && !masculine.some(end=>word.endsWith(end))){
      result.push({tree:zero(root(word,'N'),'N',true,bundle('Masc','Plur','Dir')),score:8,uncertain:true});
    }
    for(const [i,end] of agreement.entries())if(word.endsWith(end)){
      const stem=word.slice(0,-end.length);
      if((i===1||i===2)&&lex.has(stem+long,'Adj'))noun(stem+long,genders[i],numbers[i],'Dir',end,29,true);
      if(stem.endsWith(habitual)){
        const lemma=stem.slice(0,-habitual.length)+infinitive;
        if(lex.has(lemma,'V')){
          const base=attach(root(lemma,'V'),'suffix',habitual,stem,'Aspect=Hab');
          result.push({tree:attach(base,'suffix',end,word,bundle(genders[i],numbers[i])),score:48});
          if(i===2)result.push({tree:attach(base,'suffix',end,word,bundle('Masc','Sing','Obl')),score:42});
        }
      }
      if(!hi){
        const possible=[stem+infinitive,...stem.endsWith('ی')?[stem.slice(0,-1)+infinitive]:[]];
        for(const lemma of possible)if(lex.has(lemma,'V')&&!/^(کرنا|ہونا|دینا|لینا|جانا)$/.test(lemma))
          result.push({tree:attach(root(lemma,'V'),'suffix',end,word,'Aspect=Perf '+bundle(genders[i],numbers[i])),score:23,uncertain:true});
      }
    }
    for(const [lemma,sex,num,c] of lex.facts(word,'pfv')){
      const end=['ीं','े','ी','ा','ए','ई','ईं'].find(e=>word.endsWith(e)&&e.length<word.length);
      if(!end)continue;
      result.push({tree:attach(root(lemma,'V'),'suffix',end,word,'Aspect=Perf '+bundle(sex,num,c)),score:c==='Obl'?31:34});
    }
    for(const [lemma,sex,num] of lex.facts(word,'fut')){
      const ending=['गा','गे','गी'].find(e=>word.endsWith(e));
      if(!ending)continue;
      const stem=word.slice(0,-ending.length);
      const marker=['ूँ','ऊँ','ो','ओ','ें','एँ','े','ए'].find(e=>stem.endsWith(e)&&stem.length>e.length);
      const person=marker==='ूँ'||marker==='ऊँ'?'1':marker==='ो'||marker==='ओ'?'2':'';
      const base=marker?attach(root(lemma,'V'),'suffix',marker,stem,'Number='+num+(person?' Person='+person:'')):root(lemma,'V');
      result.push({tree:attach(base,'suffix',ending,word,'Tense=Fut '+bundle(sex,num)),score:46});
    }
    for(const [end,features] of hi?[['कर','VerbForm=Conv'],['के','VerbForm=Conv'],['ने','VerbForm=Inf Case=Obl'],
      ['ना','VerbForm=Inf Gender=Masc Number=Sing'],['नी','VerbForm=Inf Gender=Fem Number=Sing']]:
      [['نے','VerbForm=Inf Case=Obl'],['نا','VerbForm=Inf'],['نی','VerbForm=Inf Gender=Fem Number=Sing']]){
      if(!word.endsWith(end)||word.length===end.length)continue;
      const stem=word.slice(0,-end.length),lemma=stem+infinitive;
      if(!lex.has(lemma,'V'))continue;
      const base=end===infinitive?root(stem,'V',true):root(lemma,'V');
      result.push({tree:attach(base,'suffix',end,word,features),score:24});
    }
    return result;
  }
  // A dictionary headword outranks a mechanically possible nonfinite
  // homograph. The POS hint can still select that verb reading.
  return dictionaryLanguage(data,{language,simple:25,accepts:w=>alphabets[language].test(w),
    normalize:hi?undefined:normUrdu,candidates,
    segmentForms(tokens){
      const [lemma,...steps]=tokens;
      return [lemma.endsWith(infinitive)?lemma.slice(0,-infinitive.length)+steps.join(''):
        lemma.endsWith(feminine)?lemma.slice(0,-1)+short+steps.join(''):
        hi&&lemma.endsWith('ई')?lemma.slice(0,-1)+'इ'+steps.join(''):lemma.slice(0,-1)+steps.join('')];
    },
    context(word,tree,context){
      const i=context.indexOf(word);
      if(i===-1)return 0;
      if(/^\s+(?:को|में|पर|से|का|के|की|تک|کو|میں|پر|سے|کا|کے|کی)(?:\s|$)/u.test(context.slice(i+word.length)))
        return tree.info.features?.includes('Case=Obl')?3:0;
      return 0;
    },
  });
}
