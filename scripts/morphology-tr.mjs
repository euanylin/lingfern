// node scripts/morphology-tr.mjs /path/to/pinned/files [--check]
// Compile lexical evidence only. No network or benchmark data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {alphabet,beforeVowel,lower,markers,multiple,realize,syllabic,vowel} from '../src/shared/morphology-tr-forms.ts';
import sources from './morphology-tr-sources.json' with {type:'json'};

const [directory,mode]=process.argv.slice(2);
assert(directory && (!mode || mode==='--check'),'Pass a local source directory and optionally --check');
const rowsByFile={};
let accepted=0;
function read(name){
  const data=readFileSync(join(directory,name));
  assert.equal(createHash('sha256').update(data).digest('hex'),sources[name].sha256,name);
  const lines=data.toString('utf8').normalize('NFC').trimEnd().split(/\r?\n/);
  if(!name.endsWith('LICENSE'))rowsByFile[name]=lines.filter(line=>line.split('!')[0].trim()).length;
  return lines;
}
for(const name of ['TRmorph-LICENSE','TMorph-LICENSE']){
  read(name);
  assert.deepEqual(readFileSync(new URL('../public/licenses/turkish-morphology/'+name+'.txt',import.meta.url)),readFileSync(join(directory,name)));
}

const entries=new Map();
function store(word,pos,source,flags=[]){
  if(!alphabet.test(word) || !syllabic.test(word) || word.length<2 && !['o','a','i'].includes(word))return;
  accepted++;
  const key=word+'/'+pos;
  const entry=entries.get(key)??{word,pos,source:0,flags:new Set()};
  entry.source|=source;
  for(const flag of flags)entry.flags.add(flag);
  entries.set(key,entry);
}

// TRmorph's lexicon marks alternating consonants, exceptional palatal
// harmony, syncope, gemination and verb classes on the citation form.
for(const file of ['noun','adjective','verb','verb_la','adverb','pronoun','qwords','proper_noun','new-items']){
  for(const line of read('trmorph-'+file)){
    const fields=line.split('!')[0].split(';')[0].trim().split(/\s+/);
    if(fields.length!==2)continue;
    const [stem,tag]=fields;
    const pos=/^V(?:_|$)/.test(tag)?'V':/^N(?:time|family|comp)?$/.test(tag)?'N':
      /^(?:Adj(?:Ncomp)?|QAdj)$/.test(tag)?'Adj':/^(?:Adv(?:Time|Hep)?|QAdv)$/.test(tag)?'Adv':
      /^(?:PersPrn[123][sp]|Prn|PrnRfl|DemPrn|LocPrn|PrnBiri|PrnHicbiri|PPrnBirBir|QPrn(?:Loc|Pers)?)$/.test(tag)?'Pron':tag==='NP'?'Prop':null;
    if(!pos)continue;
    const flags=[];
    if(/\^p[AOU]/.test(stem))flags.push('front');
    if(/\^[ctpkg]$/.test(stem) && pos!=='Prop')flags.push('soft');
    if(stem.includes('@DEL@') && /[ıiuü]@DEL@\^?.$/.test(stem))flags.push('drop');
    if(stem.includes('@DUP@'))flags.push('double');
    if(stem.includes('@DELS@'))flags.push('noS');
    if(tag==='Ntime')flags.push('time');
    if(file==='verb_la')flags.push('la');
    if(tag.includes('_AorAr'))flags.push('aor');
    if(tag.includes('_Rfl'))flags.push('rfl');
    if(tag.includes('_Rcp'))flags.push('rcp');
    for(const flag of tag.split('_'))if(markers.includes(flag))flags.push(flag);
    let word=lower(stem.replaceAll('ˈ','').replace(/\^p([AOU])/g,'$1')
      .replaceAll('^c','ç').replace(/\^([tpkg])/g,'$1').replace(/@(?:DELS?|DUP)@/g,''));
    // Ncomp lists a compound without its obligatory final possessive.
    if(tag.endsWith('Ncomp') && alphabet.test(word)){
      word=beforeVowel(word,flags)+realize(word,vowel.test(word)?'sI':'I',flags.includes('front'));
      store(word,pos,1,['compound']);
    }else store(word,pos,1,flags);
  }
}

for(const [file,pos] of [['noun','N'],['verb','V'],['adj','Adj'],['poss_noun','N'],['proper_noun','Prop'],['all_geo','Prop']]){
  for(const line of read(file+'_roots.txt')){
    const fields=line.trim().split(/\s+/);
    if(fields.length!==2 || fields[0]!==fields[1].split(',')[0])continue;
    const word=lower(fields[0]);
    const flags=[];
    if(file==='poss_noun')flags.push('compound');
    // Only infer the regular multisyllabic -k alternation where the
    // morphophonological dictionary did not supply a class.
    const prior=entries.get(word+'/'+pos);
    if(!prior && (pos==='N'||pos==='Adj') && multiple.test(word) && /[aeıioöuü]k$/.test(word))flags.push('soft');
    store(word,pos,2,flags);
  }
}

// Keep only the dictionary's explicit, unanalyzed adverb readings.
for(const line of read('adverbs.txt')){
  const [word,entry]=line.trim().split(/\s+/);
  if(entry===word+',ADV')store(lower(word),'Adv',2);
}

for(const line of read('pronoun_root.txt')){
  const [word,entry]=line.trim().split(/\s+/);
  if(entry===word+',PRON')store(lower(word),'Pron',2);
}

// The second lexicon usually omits circumflexes. Carry the class across
// an attested spelling pair, keeping the two spellings distinct.
for(const {word,pos,flags} of entries.values()){
  if(!/[âîû]/.test(word))continue;
  const plain=word.replaceAll('â','a').replaceAll('î','i').replaceAll('û','u');
  const entry=entries.get(plain+'/'+pos);
  if(entry?.source===2)for(const flag of flags)entry.flags.add(flag);
}

const groups=new Map(), counts={};
for(const {word,pos,source,flags} of entries.values()){
  const key=[pos,source,[...flags].sort().join('.')].join(' ');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(word);
  counts[pos]=(counts[pos]??0)+1;
}
const rows=[...groups].map(([key,words])=>key+' '+words.sort().join(' ')).sort();
const raw=Buffer.from(JSON.stringify(rows));
const packed=deflateSync(raw,{level:9}).toString('base64');
const json=JSON.stringify({language:'tr',size:raw.length,packed})+'\n';
const out=new URL('../content/morphology-tr.json',import.meta.url);
if(mode==='--check')assert.equal(readFileSync(out,'utf8')===json,true,'Stale Turkish morphology data');
else writeFileSync(out,json);
const input=Object.values(rowsByFile).reduce((total,n)=>total+n,0);
console.log(JSON.stringify({rowsByFile,input,accepted,excluded:input-accepted,merged:accepted-entries.size,
  counts,entries:entries.size,groups:groups.size,raw:raw.length,packed:packed.length}));
