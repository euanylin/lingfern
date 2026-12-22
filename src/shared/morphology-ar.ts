import data from '../../content/morphology-ar.json';
import {root,type Candidate,type Part} from './morphology-engine';
import {attach,dictionaryLanguage,features,type Lexicon} from './morphology-dictionary';
import {bare,clusters,compatible,patternTree} from './morphology-pointed';
import {alphabets} from './morphology-routes';

// Lookup spelling only. Do not use it as a display value, and do not drop
// hamza, ta marbuta or supplied short vowels in the compatibility check.
const key=(s:string)=>bare(s).replace(/[أإآٱ]/gu,'ا').replaceAll('ى','ي').replaceAll('ة','ه');
const sun=/[تثدذرزسشصضطظلن]/;
function matches(actual:string,model:string,article:number){
  const a=actual.replaceAll('ٱ','ا');
  if(a===model)return true;
  const plain=bare(model),given=bare(a);
  if(plain.length!==given.length)return false;
  if(plain!==given && ![...plain].every((c,i)=>given[i]===c||given[i]==='ا'&&/[أإآ]/.test(c)))return false;
  if(a===given)return true;
  const spelling=clusters(model);
  if(article){
    if(sun.test(given[article]))spelling[article]+='ّ';
    else if(given[article-1]==='ل')spelling[article-1]+='ْ';
    if(article===2&&given[0]==='ا')spelling[0]+='َ';
  }
  return compatible(a,spelling.map((s,i)=>given[i]+s.slice(1)).join('').normalize('NFC'));
}

const numbers:Record<string,string>={s:'Sing',p:'Plur',d:'Dual'};
const genders:Record<string,string>={m:'Masc',f:'Fem'};
const cases:Record<string,string>={a:'Acc',g:'Gen',n:'Nom'};
function agreement(person:string,gender:string,num:string,scope=''){
  return [/[123]/.test(person)&&'Person'+scope+'='+person,
    genders[gender]&&'Gender'+scope+'='+genders[gender],
    numbers[num]&&'Number'+scope+'='+numbers[num]].filter(Boolean).join(' ');
}
function pronoun(code:string,possessive:boolean){
  const [p,g,n]=code.split('_')[0];
  return agreement(p,n?g:'',n||g,possessive?'[psor]':'[obj]');
}
const grammar:Record<string,string>={
  D:'Definite=Def',P:'Adp=Yes',C:'Conj=Yes',N:'Polarity=Neg',F:'Tense=Fut',Q:'Question=Yes',
};
type Segment={role:string; form:string; surface:string};
function segments(spec:string,units:string[]):Segment[]{
  if(!units.length)return [];
  const out:Segment[]=[];
  let at=0;
  for(const piece of spec.split('.')){
    if(piece.length<2)continue;
    const role=piece[0],form=piece.slice(1);
    const surface=units.slice(at,at+form.length).join('');
    if(!surface)return [];
    out.push({role,form,surface});
    at+=form.length;
  }
  if(at!==units.length)return [];
  return out;
}
function add(tree:Part,s:Segment,prefix:boolean,local?:string){
  const clitic='PCGONFQ'.includes(s.role);
  const word=prefix?s.surface+tree.label:tree.label+s.surface;
  return attach(tree,prefix?'prefix':'suffix',s.form,word,local||grammar[s.role],{
    operation:clitic?'cliticisation':'inflection',role:clitic?'clitic':undefined,surface:s.surface,
  });
}

type Combination={prefix:string[];stem:string[];suffix:string[];i:number;j:number;pointed:string};
function build(units:string[],{prefix,stem,suffix,i,j,pointed}:Combination):Candidate|undefined{
  const [,pos,,lemma,radicals,pattern,codes,frequency]=stem;
  const [, ,a,pre]=prefix,[, ,b,post,pron,pron2]=suffix;
  const before=segments(pre,units.slice(0,i)),after=segments(post,units.slice(j));
  if(i&&!before.length||j<units.length&&!after.length)return;
  const verb=pos==='V',aspect=codes[0],voice=codes[1];
  const verbal=aspect==='i'?a:b;
  const inflection=verb?agreement(verbal[0],verbal[1],verbal[2]):
    agreement('',genders[codes[2]]?codes[2]:b[1],numbers[codes[3]]?codes[3]:b[2]);
  const tense=aspect==='p'?'Tense=Past Aspect=Perf':aspect==='i'?'Aspect=Imp':'Mood=Imp';
  const definite=pre.includes('D');
  const statedCase=cases[b[3]] && (b[2]==='d'||/[ًٌٍَُِ]$/u.test(units[j-1])||pre.includes('P'));
  const properties=verb?features(tense,voice==='p'?'Voice=Pass':'Voice=Act',inflection):
    features(inflection,statedCase?'Case='+cases[b[3]]:undefined,post.includes('G')?'State=Cons':undefined);
  const form=units.slice(i,j).join('');
  const treeBase=radicals?patternTree(form,pos,radicals,pattern,lemma,properties):root(form,pos);
  treeBase.info.features=properties;
  treeBase.info.note=lemma+' · '+pointed;
  if(radicals)treeBase.children[1].label=pattern.replace(/[12345]/g,n=>'فعللم'[Number(n)-1]);
  let tree=treeBase;
  const internal=before.filter(s=>s.role==='I'||s.role==='X');
  for(const s of internal.reverse())tree=add(tree,s,true,inflection);
  let seenObject=false;
  for(const s of after){
    const object=s.role==='G'||s.role==='O';
    const info=object?pronoun(seenObject?pron2:pron,s.role==='G'):inflection;
    if(object)seenObject=true;
    tree=add(tree,s,false,info);
  }
  for(const s of [...before].reverse())if(s.role!=='I'&&s.role!=='X')tree=add(tree,s,true);
  if(tree.label!==units.join(''))return;
  // The three tables license the path. Keep inflectional variants distinct
  // while preferring common lemmas and analyses with fewer free clitics.
  const log=Math.max(-160,Number(frequency));
  const simple=pattern && /^[1-5\p{M}اوي]+$/u.test(pattern) && !pattern.slice(0,-1).includes('ّ');
  const score=48+log/13+(radicals?4:0)+(simple?2:0)+(verb?voice==='a'?4:0:pos==='N'?3:0)+
    (definite?7:0)+(pre.includes('C')?1:0)+(pre.includes('P')?1:0)+
    (verb&&aspect==='p'&&post.includes('S')?4:0)+(verb&&aspect==='i'&&internal.length?3:0)+
    (verb&&aspect==='c'?-4:0)+(verb&&verbal[0]==='1'?1:0)-
    (seenObject&&verb?3:0)-(pre.includes('S')?4:0)-(internal.length?0:before.length*0.4);
  return {tree,score};
}

// The compact class numbers are independent in each table. Both the
// stem and the prefix constrain the suffix, even when a slot is empty.
const table=new Map<string,Set<string>>();
const affixes=new Map<string,string[][]>();
function arabic(word:string,lex:Lexicon):Candidate[]{
  if(word.length>60)return [];
  const units=clusters(word),n=units.length;
  if(n>30 || !n)return [];
  const result:Candidate[]=[];
  const plain=bare(word),lookup=key(word);
  const marked=word!==plain;
  for(const [pos,spelling] of lex.facts(plain,'fixed'))if(matches(word,spelling,0))
    result.push({tree:root(word,pos),score:66});
  function allowed(set:string,target:string){
    let values=table.get(set);
    if(!values){
      values=new Set(lex.facts(set,'set').flatMap(([list])=>list.split('.')));
      table.set(set,values);
    }
    return values.has(target);
  }
  function affix(code:string){
    let list=affixes.get(code);
    if(!list){
      list=lex.facts(code,'a');
      if(list.length)affixes.set(code,list);
    }
    return list;
  }
  const winners=new Map<string,Candidate & {family:string}>();
  for(let i=0;i<=Math.min(7,n-1);i++){
    const starts=affix('#p'+lookup.slice(0,i));
    if(!starts.length)continue;
    for(let j=n;j>i&&j>=n-8;j--){
      const stems=lex.facts(lookup.slice(i,j),'stem');
      if(!stems.length)continue;
      const ends=affix('#s'+lookup.slice(j));
      if(!ends.length)continue;
      for(const stem of stems){
        const endings=ends.filter(s=>allowed('#BC'+stem[0],s[0]));
        if(!endings.length)continue;
        for(const prefix of starts){
          if(!allowed('#AB'+prefix[0],stem[0]))continue;
          for(const suffix of endings){
            if(!allowed('#AC'+prefix[0],suffix[0]))continue;
            const pointed=(prefix[1]+stem[2]+suffix[1]).normalize('NFC');
            if(!matches(word,pointed,prefix[3].includes('D')?i:0))continue;
            const entry=build(units,{prefix,stem,suffix,i,j,pointed});
            if(!entry)continue;
            // Case and mood vowels invisible in this input must not occupy
            // the six slots at the expense of a different lemma or voice.
            const k=[stem[1],stem[3],stem[5],entry.tree.info.features,prefix[3],suffix[3]].join('|');
            const previous=winners.get(k);
            if(!previous || previous.score<entry.score){
              const family=[stem[1],stem[3],stem[6][1],prefix[3],suffix[3]].join('|');
              winners.set(k,{...entry,family});
            }
          }
        }
      }
    }
  }
  // In an unvocalized word, several agreement cells can be identical.
  // Give different lemmas and voices a chance before repeating a family.
  const families=new Set<string>();
  for(const item of [...winners.values()].sort((x,y)=>y.score-x.score)){
    if(winners.size>6 && families.has(item.family))item.score-=3;
    families.add(item.family);
    result.push(item);
  }
  if(!marked&&!result.length)for(const pos of lex.tags(word))result.push({tree:root(word,pos),score:9,uncertain:true});
  return result;
}

export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'ar',accepts:w=>alphabets.ar.test(w),simple:false,candidates:arabic,
  context(word,tree,sentence){
    const i=sentence.indexOf(word);
    if(i<0)return 0;
    const left=bare(sentence.slice(0,i)).trim().split(/\s+/).at(-1)??'';
    if(tree.info.pos==='N' && /^(?:عن|في|على|هذه|هذا|من|إلى|كل|بعض)$/.test(left))return 4;
    if(tree.info.pos==='V' && /^(?:هو|هي|لقد|قد|لم|سوف)$/.test(left))return 4;
    return 0;
  },
});
