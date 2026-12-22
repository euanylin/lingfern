// Offline, from the repository root. No test data or network access.
// node scripts/morphology-dictionaries.mjs /path/to/sources [--check] [tl sw ...]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {createGunzip,deflateSync} from 'node:zlib';
import manifest from './morphology-dictionaries-sources.json' with {type:'json'};

const [directory,...args]=process.argv.slice(2);
const subset=args.filter(a=>a!=='--check');
assert(directory && subset.every(code=>Object.hasOwn(manifest,code)),'Expected source directory and optional language codes');

async function* lines({file,sha256}) {
  const path=join(directory,file),hash=createHash('sha256');
  for await (const chunk of createReadStream(path))hash.update(chunk);
  assert.equal(hash.digest('hex'),sha256,file);
  const stream=createReadStream(path);
  const input=file.endsWith('.gz') ? stream.pipe(createGunzip()) : stream;
  for await(const line of createInterface({input,crlfDelay:Infinity}))if(line)yield line;
}

const parts={noun:'N',verb:'V',adj:'Adj',adv:'Adv',pron:'Pron',num:'Num'};
const modules={tl:'tagalog',sw:'swahili',zh:'compounds',vi:'compounds',th:'compounds',
  ja:'japanese',ko:'korean',hi:'hindustani',ur:'hindustani',ta:'tamil',fa:'persian',ar:'arabic',he:'hebrew'};
const order=Object.values(parts);
for (const code of subset.length?subset:Object.keys(manifest)){
  const vocabulary=new Map(),facts=new Set();
  const pack={
    code,
    lemma(word,pos) {
      if(!word || !order.includes(pos))return;
      const tags=vocabulary.get(word)??new Set();
      tags.add(pos);
      vocabulary.set(word,tags);
    },
    record(...fields){
      assert(fields.length>=3 && fields.length<=16 && fields.every(field=>typeof field==='string' &&
        field.length<=160 && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(field)),JSON.stringify(fields));
      assert(fields[0] && fields[1]);
      facts.add(fields.join('\t'));
    },
  };
  const {compile}=await import('./morphology-dictionaries/'+modules[code]+'.mjs');
  const {entry,finish,raw,includeForm,extra,character}=compile(pack);
  let rows=0,used=0;
  for await(const line of lines(manifest[code])){
    rows++;
    if(raw){if(raw(line))used++;continue;}
    const item=JSON.parse(line.normalize('NFC'));
    if(character && item.lang_code===code && item.pos==='character'){
      if(character(item))used++;
      continue;
    }
    if(item.lang_code!==code || !Object.hasOwn(parts,item.pos) || !item.word || item.word.length>64)continue;
    if(!includeForm?.(item) && !item.senses?.some(s=>!s.tags?.some(t=>['form-of','alt-of','misspelling','romanization'].includes(t))))continue;
    if(entry(item,parts[item.pos]))used++;
  }
  if(manifest[code].extra){
    for await(const line of lines(manifest[code].extra)){
      rows++;
      if(extra(line.normalize('NFC')))used++;
    }
  }
  finish?.();
  // Both tables are queried by binary search in the browser. Use the same
  // UTF-16 ordering as string comparison, independent of the system locale.
  const lexemes=[...vocabulary].map(([word,set])=>word+'\t'+order.filter(p=>set.has(p)).join(' ')).sort();
  const records=[...facts].sort();
  const data=Buffer.from(JSON.stringify([lexemes,records]));
  assert(lexemes.length && records.length && data.length<=16*1024*1024,code+' '+data.length);
  const packed=deflateSync(data,{level:9}).toString('base64');
  assert(packed.length<=8*1024*1024);
  const json=JSON.stringify({language:code,size:data.length,packed})+'\n';
  const path=new URL('../content/morphology-'+code+'.json',import.meta.url);
  if(args.includes('--check'))assert(readFileSync(path,'utf8')===json,'Stale pack: '+code);
  else writeFileSync(path,json);
  const groups={};
  for(const row of records){const kind=row.split('\t')[1];groups[kind]=(groups[kind]??0)+1;}
  console.log(JSON.stringify({code,rows,used,lemmas:lexemes.length,records:records.length,groups,
    bytes:data.length,packed:packed.length,sha256:createHash('sha256').update(json).digest('hex')}));
}
