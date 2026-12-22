import { decodeWordPack, type WordPack } from './morphology-pack';
import type { Category, Edge } from './morphology-engine';

export type ParadigmLanguage = 'de' | 'ru' | 'pl' | 'hu' | 'fi';
export type { WordPack } from './morphology-pack';
type Inventory = { cells:string[]; rules:string[]; patterns:string[]; derivations:string[]; compounds:string[] };
type Edit = { drop:string; add:string };
type Family = Map<Edit,string[]>;
export type Cell = { base:string; pos:Category; features:string };
const categories:Record<string,Category>={N:'N',J:'Adj',V:'V',R:'Adv'};
const tags=Object.values(categories);
const invalid=()=>{throw Error('MORPH_DATA')};

export function unpack(id:ParadigmLanguage,pack:WordPack):Inventory {
  const data=decodeWordPack(id,pack) as Inventory;
  for(const key of ['cells','rules','patterns','derivations','compounds'] as const) {
    if(!Array.isArray(data?.[key]) || !data[key].length && key!=='compounds' ||
      data[key].some((s:unknown)=>typeof s!=='string' || !s))invalid();
  }
  return data;
}

// Spelling changes are shared by many lemmas. Reverse only changes matching
// the final letters, then check membership in that exact lemma's paradigm.
// An edit is *not* a morpheme boundary (Haus → Häuser changes the vowel).
export function createWordIndex(id:ParadigmLanguage,pack:WordPack) {
  const data=unpack(id,pack);
  const entries:Record<Category,Map<string,Family>>={N:new Map(),V:new Map(),Adj:new Map(),Adv:new Map()};
  const endings=new Map<string,Map<string,Edit>>();
  const derivations=new Map<string,Edge[]>();
  const compounds=new Map<string,string[]>();
  const rules=data.rules.map(row=>{
    const [drop,add,index,extra]=row.split('\t');
    const features=data.cells[parseInt(index,36)];
    if(extra!==undefined || !/^[0-9a-z]+$/.test(index) || !features || features.length>200 || !/^\p{L}*$/u.test(drop+add))invalid();
    if(!endings.has(add))endings.set(add,new Map());
    const changes=endings.get(add)!;
    if(!changes.has(drop))changes.set(drop,{drop,add});
    return {edit:changes.get(drop)!,features};
  });
  for(const row of data.patterns){
    const [key,words,extra]=row.split('\t');
    if(!words || extra!==undefined || !/^[NVJR](?: [0-9a-z]+)*$/.test(key))invalid();
    const [tag,...ids]=key.split(' ');
    const family:Family=new Map();
    for(const index of ids){
      const rule=rules[parseInt(index,36)];
      if(!rule)invalid();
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
    }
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
        for(const pos of tags) {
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
  return {id,tags,has,cells,forms,derivations,compounds};
}
export type WordIndex=ReturnType<typeof createWordIndex>;
