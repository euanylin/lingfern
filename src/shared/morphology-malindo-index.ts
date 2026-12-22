import { decodeWordPack, type WordPack } from './morphology-pack';
import { malindoWord, realizations } from './morphology-malindo-forms';

function invalid():never {throw Error('MORPH_DATA')}

function item(value:string) {
  const [word,tag,extra]=value.split('/');
  if(!malindoWord(word) || extra!==undefined || !['N','V','Adj','Adv','Pron','Conj','?'].includes(tag))invalid();
  return {word,pos:tag==='?'?undefined:tag};
}

// Entries are base-first. A single entry may have evidence in either
// lexicon or both. Verify all references and edits before exposing the map.
export function readPath(row:string) {
  const fields=row.split(' ');
  const [scope,grade,ref,first]=fields;
  if(fields.length<4 || fields.length>18 || fields.length%2 || !/^[123]$/.test(scope) ||
    !/^[123]$/.test(grade) || !/^(?:cc|ec)-\d+$/.test(ref))invalid();
  const base=item(first), steps=[];
  let word=base.word;
  for(let i=4;i<fields.length;i+=2) {
    const mark=fields[i], target=item(fields[i+1]);
    const surface=realizations(word,mark).find(x=>x.word===target.word);
    if(!surface || target.word.length<=word.length)invalid();
    steps.push({...target,mark,surface});
    word=target.word;
  }
  return {scope:Number(scope),grade:Number(grade),ref,base,steps,word};
}

export function createMalindoIndex(pack:WordPack) {
  const rows=decodeWordPack('malindo',pack);
  if(!Array.isArray(rows) || !rows.length)invalid();
  // Retain compact strings rather than a tree object per form. Build new
  // Parts for each candidate so edits cannot leak into other readings.
  const byWord=new Map<string,string[]>();
  for(const row of rows){
    if(typeof row!=='string' || row.length>512)invalid();
    const {word}=readPath(row);
    const found=byWord.get(word);
    if(found)found.push(row);
    else byWord.set(word,[row]);
  }
  return byWord;
}
