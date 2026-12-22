import { decodeWordPack, type WordPack } from './morphology-pack';
import { asBase, combine, part, root, type Candidate, type Part, type WordOptions, type WordRules } from './morphology-engine';
import { analyzeMorphology } from './morphology-input';

// The compiler sorts both tables by complete row. A trailing tab on
// the search key prevents a headword from matching a longer word.
function lowerBound(rows:string[],prefix:string){
  let lo=0,hi=rows.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(rows[mid]<prefix)lo=mid+1;
    else hi=mid;
  }
  return lo;
}
function* keys(rows:string[]) {
  let previous='';
  for(const row of rows){
    const key=row.slice(0,row.indexOf('\t'));
    if(key!==previous)yield key;
    previous=key;
  }
}
export function lexicalIndex(code:string,pack:WordPack) {
  const tables=decodeWordPack(code,pack);
  const invalid=():never=>{throw Error('MORPH_DATA')};
  if(!Array.isArray(tables) || tables.length!==2)return invalid();
  const [lexemes,rows]=tables;
  for(const group of tables){
    if(!Array.isArray(group)||!group.length||group.length>600000)return invalid();
    let last='';
    for(const row of group){
      if(typeof row!=='string'||row.length>1024||row<=last||/[\n\r\u0000]/u.test(row))return invalid();
      const cut=row.indexOf('\t');
      if(cut<1||cut>160)return invalid();
      if(group===lexemes){
        const tags=row.slice(cut+1);
        if(!/^(?:N|V|Adj|Adv|Num|Pron)(?: (?:N|V|Adj|Adv|Num|Pron))*$/.test(tags) ||
          last.startsWith(row.slice(0,cut+1)))return invalid();
      }else if(row.indexOf('\t',cut+1)<=cut+1)return invalid();
      last=row;
    }
  }
  const words={
    keys:()=>keys(lexemes),
    get(word:string):string|undefined{
      const key=word+'\t';
      const row=lexemes[lowerBound(lexemes,key)];
      return row?.startsWith(key)?row.slice(key.length):undefined;
    },
  };
  function matches(key:string){
    const result:string[]=[];
    for(let i=lowerBound(rows,key);i<rows.length && rows[i].startsWith(key);i++)result.push(rows[i].slice(key.length));
    return result;
  }
  const tags=(word:string)=>words.get(word)?.split(' ')??[];
  return {
    words,records:{keys:()=>keys(rows),get:(word:string)=>matches(word+'\t')},
    tags,
    has:(word:string,pos?:string)=>pos?tags(word).includes(pos):words.get(word)!==undefined,
    facts:(word:string,kind:string)=>matches(word+'\t'+kind+'\t').map(row=>row.split('\t')),
  };
}
export type Lexicon=ReturnType<typeof lexicalIndex>;

// The child's surface belongs to this operation, not to its own derivation.
export function realization(base:Part,surface:string,stem=true) {
  const node=asBase(base,stem);
  if(surface!==base.info.form)node.info.surface=surface;
  return node;
}
export function features(...groups:(string|undefined)[]){
  const terms=new Map<string,string>();
  for(const group of groups)if(group)for(const item of group.split(' '))if(item)terms.set(item.split('=')[0],item);
  return [...terms.values()].join(' ')||undefined;
}
type Exponent = {pos?:string; operation?:string; surface?:string; stem?:string; role?:string};
export function attach(base:Part,side:'prefix'|'suffix',form:string,word:string,local?:string,options:Exponent={}) {
  const {surface=form,pos=base.info.pos,role=side}=options;
  const operation=options.operation??(local && pos===base.info.pos?'inflection':'derivation');
  const prefix=side==='prefix';
  const mapped=options.stem??(prefix?word.slice(surface.length):word.slice(0,word.length-surface.length));
  if(!form || (prefix?surface+mapped:mapped+surface).normalize('NFC')!==word.normalize('NFC'))throw Error('MORPH_DATA');
  const stem=realization(base,mapped);
  const affix=part(prefix?form+'-':'-'+form,{form,surface,roles:role,features:local});
  const info={form:word,pos,operation,features:features(base.info.features,local)};
  return combine(word,info,prefix?affix:stem,prefix?stem:affix,'attaches',undefined,!prefix);
}

export function duplicate(base:Part,word:string,copy:string,before:boolean,range:string,pos:string,local?:string) {
  const repeated=part(copy,{form:copy,roles:'copy',features:local});
  const stem=asBase(base);
  return combine(word,{form:word,pos,operation:'reduplication',features:features(base.info.features,local)},
    before?repeated:stem,before?stem:repeated,'copies',range,!before);
}

export function compound(word:string,a:Part,b:Part,pos:string,direction:'left'|'right'|'both'|'unknown',uncertain=false):Part{
  const members=[a,b].map((p,i)=>{
    const head=direction==='both'||direction===(i?'right':'left');
    return {...p,info:{...p.info,roles:[p.info.roles,head?'head':'member'].filter(Boolean).join(', ')}};
  });
  const info={form:word,pos,operation:'compound',note:uncertain?'Possible compound':undefined};
  return direction==='unknown'?part(word,info,...members):combine(word,info,members[0],members[1],
    direction==='both'?'coordinates':'modifies',undefined,direction==='left');
}

const posNames=new Map([['noun','n'],['verb','v'],['adjective','adj'],['adverb','adv'],['名词','n'],['动词','v'],['形容词','adj'],['副词','adv']]);
export type DictionarySpec={
  language:string;
  accepts:(word:string)=>boolean;
  candidates:(word:string,lex:Lexicon,explicit:boolean)=>Candidate[];
  // Optional language-local spelling permissions. Never relax the common word guard.
  extraInput?:(word:string,lex:Lexicon)=>boolean;
  segmentForms?:(tokens:string[],lex:Lexicon)=>Iterable<string>;
  context?:(word:string,tree:Part,context:string)=>number;
  recognize?:(word:string,candidates:Candidate[],lex:Lexicon)=>boolean;
  simple?:number|false;
  normalize?:(s:string)=>string;
};
function citation(tree:Part):string {
  const base=tree.children.find(t=>t.info.roles?.split(', ').includes('base'));
  return base?citation(base):tree.info.form??tree.label;
}

export function dictionaryLanguage(pack:WordPack,spec:DictionarySpec) {
  const {language,accepts,simple=10}=spec;
  let index:Lexicon|undefined;
  const lex=()=>index??=lexicalIndex(language,pack);
  const normalize=spec.normalize??((s:string)=>s.normalize('NFC').toLowerCase());
  function candidates(word:string,explicit:boolean) {
    if(!accepts(word) || word.length>80)return [];
    const dictionary=lex();
    const found=spec.candidates(word,dictionary,explicit);
    if(simple!==false)for(const pos of dictionary.tags(word))found.push({tree:root(word,pos),score:simple});
    // Independent inverse paths sometimes reconstruct the exact same tree.
    const seen=new Set<string>();
    return found.sort((a,b)=>b.score-a.score).filter(({tree})=>{
      if(tree.info.form!==word)throw Error('MORPH_DATA');
      if(found.length===1)return true;
      const key=JSON.stringify(tree);
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
  }
  const rules:WordRules={
    language,accepts,normalize,analyze:candidates,
    extraInput:spec.extraInput?(s)=>spec.extraInput!(normalize(s),lex()):undefined,
    allowHyphenatedSegments:true,allowApostropheSegments:true,
    segmentForms(tokens){
      if(tokens.length>14 || tokens.some(t=>!t || t.length>64))return [];
      return spec.segmentForms?.(tokens,lex())??[];
    },
    stepView:tree=>tree.info.operation==='zero inflection'?tree.children[0]:tree,
    rank(word,options,hints){
      const tag=hints.pos?.toLowerCase().trim()??'';
      const preferred=posNames.get(tag)??tag;
      return options.map(({tree,score,uncertain})=>{
        const {pos,features,operation}=tree.info;
        const matched=!!preferred && preferred===pos?.toLowerCase();
        const context=hints.context?spec.context?.(word,tree,hints.context.normalize('NFC'))??0:0;
        const memberTypes=operation==='compound'?tree.children.map(c=>c.info.pos).join('+'):undefined;
        const reading=[pos,citation(tree),features||operation,memberTypes].filter(Boolean).join(' · ');
        return {tree,score,priority:(matched?10:0)+context,reading,uncertain:uncertain||!!preferred&&!matched};
      });
    },
  };
  return {
    recognizes(source:string){
      const word=normalize(source.trim());
      const found=candidates(word,false);
      return found.length>0 && (spec.recognize?.(word,found,lex())??true);
    },
    analyze(input:string,options:WordOptions={language,convention:'standard'}){
      const results=analyzeMorphology(input,options,rules);
      if(/^[[(]/.test(input.trim()))return results;
      for(const tree of results){
        const text=tree.analysis?.original.normalize('NFC');
        const top=tree.nodes[0];
        if(!text || !top.morph || text===top.morph.form || normalize(text)!==top.morph.form)continue;
        top.label=top.morph.form=text;
        if(top.children.length!==2)continue;
        const left=tree.nodes[1].morph!,right=tree.nodes.find(n=>n.id===top.children[1])!.morph!;
        const a=left.surface??left.form??'',b=right.surface??right.form??'';
        if(a+b===normalize(text)){
          // A vowel point belongs to the preceding letter. Matching on a
          // folded spelling must not shift an affix boundary in the source.
          let cut=a.length;
          while(cut<text.length && normalize(text.slice(0,cut)).length<a.length)cut++;
          while(cut<text.length && normalize(text.slice(cut,cut+1))==='')cut++;
          if(normalize(text.slice(0,cut))===a && normalize(text.slice(cut))===b){
            left.surface=text.slice(0,cut);
            right.surface=text.slice(cut);
          }
        }
      }
      return results;
    },
  };
}
