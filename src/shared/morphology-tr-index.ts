import { decodeWordPack, type WordPack } from './morphology-pack';
import { alphabet, beforeVowel, categories, markers, progressive, syllabic, type Lexeme, type Marker, type Pos } from './morphology-tr-forms';

function invalid():never { throw Error('MORPH_DATA') }
export function createTurkishIndex(pack:WordPack) {
  const rows=decodeWordPack('tr',pack);
  if(!Array.isArray(rows) || !rows.length || rows.length>512)invalid();
  const words=new Map<string,Lexeme[]>();
  const alternates=new Map<string,Lexeme[]>();
  // Names enter the analysis only at an explicit apostrophe. A place
  // name homograph cannot license a new common noun or derived verb.
  const names=new Map<string,number>();
  function insert(map:Map<string,Lexeme[]>,key:string,entry:Lexeme){
    const list=map.get(key);
    if(list)list.push(entry);
    else map.set(key,[entry]);
  }
  let size=0;
  for(const row of rows){
    if(typeof row!=='string' || row.length>1024*1024)invalid();
    const [tag,scope,labels,...items]=row.split(' ');
    const pos=tag as Pos,source=Number(scope);
    if(!categories.includes(pos) || !/^[123]$/.test(scope) || !items.length || labels.length>128)invalid();
    const flags:Marker[]=labels?labels.split('.') as Marker[]:[];
    if(flags.some(flag=>!markers.includes(flag)) || flags.length!==new Set(flags).size)invalid();
    for(const word of items){
      if(++size>200000 || !alphabet.test(word) || !syllabic.test(word))invalid();
      if(pos==='Prop'){
        if(names.has(word))invalid();
        names.set(word,source);
        continue;
      }
      if(words.get(word)?.some(item=>item.pos===pos))invalid();
      const entry={word,pos,flags,source};
      insert(words,word,entry);
      // These are search keys only. The next suffix still has to license
      // the change and reproduce the entire spelling.
      const variants=new Set([beforeVowel(word,flags)]);
      if(pos==='V')variants.add(progressive(word,flags)[0]);
      if(pos==='Pron' && /^(ben|sen)$/.test(word))variants.add(word[0]+'an');
      for(const key of variants)if(key && key!==word)insert(alternates,key,entry);
    }
  }
  if(!words.size || !names.size)invalid();
  return {words,alternates,names};
}
export type TurkishIndex=ReturnType<typeof createTurkishIndex>;
