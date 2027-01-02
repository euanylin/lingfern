import { decodeWordPack, type WordPack } from './morphology-pack';
import type { Candidate, Category, Edge, Part } from './morphology-engine';

export type ParadigmLanguage = 'de' | 'ru' | 'pl' | 'hu' | 'fi';
export type { WordPack } from './morphology-pack';
type Inventory = { cells:string[]; rules:string[]; patterns:string[]; derivations:string[]; compounds:string[]; stems?:string[] };
type Edit = { drop:string; add:string; categories:number };
type Family = Map<Edit,string[]>;
export type Cell = { base:string; pos:Category; features:string };
export type ParadigmCandidate = Candidate & { extension?:Part };
type Stem = Edge & { left?:string };
const categories:Record<string,Category>={N:'N',J:'Adj',V:'V',R:'Adv'};
const tags=Object.values(categories);
const editTags=Array.from({length:1<<tags.length},(_,mask)=>tags.filter((_,i)=>mask & (1<<i)));
const invalid=()=>{throw Error('MORPH_DATA')};

export function unpack(id:ParadigmLanguage,pack:WordPack):Inventory {
  const data=decodeWordPack(id,pack) as Inventory;
  for(const key of ['cells','rules','patterns','derivations','compounds'] as const) {
    if(!Array.isArray(data?.[key]) || !data[key].length && key!=='compounds' ||
      data[key].some((s:unknown)=>typeof s!=='string' || !s))invalid();
  }
  return data;
}

// Reverse only suffix edits in the lemma's paradigm. A vowel change in Häuser does not mark a
// morpheme boundary.
export function createWordIndex(id:ParadigmLanguage,pack:WordPack) {
  const data=unpack(id,pack);
  const entries:Record<Category,Map<string,Family>>={N:new Map(),V:new Map(),Adj:new Map(),Adv:new Map()};
  const endings=new Map<string,Map<string,Edit>>();
  const derivations=new Map<string,Edge[]>();
  const compounds=new Map<string,string[]>();
  const stems=new Map<string,Stem[]>();
  const rewrites=new Map<string,Set<string>>();
  function rememberSpelling(base:string,affix:string,word:string) {
    // Never infer a missing compound modifier from a head alone.
    if(id!=='hu' || word.slice(0,-affix.length).endsWith(base))return;
    const key=base+' '+affix;
    if(!rewrites.has(key))rewrites.set(key,new Set());
    rewrites.get(key)!.add(word);
  }
  const rules=data.rules.map(row=>{
    const [drop,add,index,extra]=row.split('\t');
    const features=data.cells[parseInt(index,36)];
    if(extra!==undefined || !/^[0-9a-z]+$/.test(index) || !features || features.length>200 || !/^\p{L}*$/u.test(drop+add))invalid();
    if(!endings.has(add))endings.set(add,new Map());
    const changes=endings.get(add)!;
    if(!changes.has(drop))changes.set(drop,{drop,add,categories:0});
    return {edit:changes.get(drop)!,features};
  });
  for(const row of data.patterns){
    const [key,words,extra]=row.split('\t');
    if(!words || extra!==undefined || !/^[NVJR](?: [0-9a-z]+)*$/.test(key))invalid();
    const [tag,...ids]=key.split(' ');
    const bit=1<<tags.indexOf(categories[tag]);
    const family:Family=new Map();
    for(const index of ids){
      const rule=rules[parseInt(index,36)];
      if(!rule)invalid();
      rule.edit.categories|=bit;
      if(!family.has(rule.edit))family.set(rule.edit,[]);
      family.get(rule.edit)!.push(rule.features);
    }
    const lookup=entries[categories[tag]];
    for(const word of words.split(' ')) {
      if(!/^\p{L}{1,64}$/u.test(word) || lookup.has(word))invalid();
      lookup.set(word,family);
    }
  }
  for(const row of data.derivations){
    const [pair,drop,add,affix,bases,extra]=row.split('\t');
    if(!bases || extra!==undefined || !/^[NVJR]{2}[?!]?$/.test(pair) || !/^(?:-\p{L}+|\p{L}+-)$/u.test(affix))invalid();
    const from=categories[pair[0]],to=categories[pair[1]];
    const prefix=affix.endsWith('-'),inferred=pair.length===3;
    for(const base of bases.split(' ')){
      const word=prefix?add+base:base.slice(0,base.length-drop.length)+add;
      if(!base.endsWith(drop)||!entries[from].has(base)||!entries[to].has(word)||word===base||
        (prefix?add!==affix.slice(0,-1):!word.endsWith(affix.slice(1))))invalid();
      let paths=derivations.get(word);
      if(!paths)derivations.set(word,paths=[]);
      paths.push({base,from,to,affix,inferred,weight:pair.endsWith('!')?-20:inferred?4:7});
      if(!prefix && id==='hu')rememberSpelling(base,affix.slice(1),word);
    }
  }
  if(data.stems!==undefined && (!Array.isArray(data.stems) || id!=='de' && id!=='hu'))invalid();
  for(const row of data.stems??[]){
    if(typeof row!=='string')invalid();
    const [pair,base,word,affix,left,extra]=row.split(' ');
    if(extra!==undefined || !/^[NVJR]{2}$/.test(pair) || !base || !word || !affix ||
      !/^\p{L}{2,48}$/u.test(base) || !/^\p{L}+$/u.test(affix) || !word.endsWith(affix) ||
      word.length-affix.length<2 || base===word)invalid();
    const from=categories[pair[0]],to=categories[pair[1]];
    if(!entries[from].has(base) || !entries[to].has(word) ||
      id==='de' && (pair!=='NN' || affix!=='en' || word!==base+affix) ||
      left!==undefined && (id!=='hu' || pair!=='VN' || !/^[óő]$/.test(affix) ||
        !entries.N.has(left) || word!==left+base+affix))invalid();
    const paths=stems.get(word)??[];
    if(paths.some(edge=>edge.base===base && edge.from===from && edge.to===to && edge.affix==='-'+affix))invalid();
    paths.push({base,from,to,affix:'-'+affix,left,weight:7});
    stems.set(word,paths);
    if(!left)rememberSpelling(base,affix,word);
  }
  for(const row of data.compounds){
    const [word,left,right,link,extra]=row.split(' ');
    if(!left || !right || extra!==undefined || !/^\p{L}{1,64}$/u.test(word))invalid();
    if(link!==undefined){
      if(id!=='ru' || !/^[ое]$/.test(link) || left.replace(/[аяоеьй]$/,'')+link+right!==word)invalid();
      compounds.set(word,[left,right,link]);
    }else{
      if(!word.startsWith(left) || !word.endsWith(right) || left.length+right.length>word.length)invalid();
      compounds.set(word,[left,right]);
    }
  }
  function* cells(word:string,expected?:Category):Generator<Cell> {
    for(let n=word.length;n>=0;n--){
      const changes=endings.get(word.slice(n));
      if(!changes)continue;
      const stem=word.slice(0,n);
      for(const edit of changes.values()) {
        const base=stem+edit.drop;
        // Most edits occur in a single part of speech. Preserve the dictionary's tag order.
        for(const pos of editTags[edit.categories]) {
          if(expected && pos!==expected)continue;
          const list=entries[pos].get(base)?.get(edit);
          if(list)for(const features of list)yield {base,pos,features};
        }
      }
    }
  }
  function* forms(base:string,pos:Category) {
    const family=entries[pos].get(base);
    if(family)for(const [edit,features] of family) {
      yield {word:base.slice(0,base.length-edit.drop.length)+edit.add,features};
    }
  }
  const has=(word:string,pos?:Category)=>pos?entries[pos].has(word):tags.some(tag=>entries[tag].has(word));
  const hasForms=(word:string,pos:Category)=>!!entries[pos].get(word)?.size;
  return {id,tags,has,hasForms,cells,forms,derivations,compounds,stems,rewrites};
}
export type WordIndex=ReturnType<typeof createWordIndex>;
