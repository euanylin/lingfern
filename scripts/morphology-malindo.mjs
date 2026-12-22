// Compile the checked dictionary locally. No network, model, or test fixtures.
// node scripts/morphology-malindo.mjs /path/to/pinned/files [--check]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {malindoWord, realizations} from '../src/shared/morphology-malindo-forms.ts';
import sources from './morphology-malindo-sources.json' with {type:'json'};

const [directory,mode]=process.argv.slice(2);
assert(directory && (!mode || mode==='--check'),'Pass a local source directory and optionally --check');
function read(name) {
  const data=readFileSync(join(directory,name));
  assert.equal(createHash('sha256').update(data).digest('hex'),sources[name].sha256,name);
  return data.toString('utf8').normalize('NFC').trimEnd().split(/\r?\n/);
}
const stats={};
function count(label){stats[label]=(stats[label]??0)+1}

// Independent evidence for Indonesian (1) and Standard Malay (2).
// The MALINDO source "Kamus" combines both dictionaries. It does not
// identify the language. A missing Wordnet entry is not a negative label.
const lexicon=new Map();
for(const [id,code] of [[1,'ind'],[2,'zsm']]){
  for(const line of read('wn-data-'+code+'.tab')){
    const [sense,field,word]=line.split('\t');
    if(field!==code+':lemma' || !malindoWord(word))continue;
    const pos={n:'N',v:'V',r:'Adv',a:'Adj',s:'Adj'}[sense.at(-1)];
    if(!pos)continue;
    if(!lexicon.has(word))lexicon.set(word,new Map());
    const tags=lexicon.get(word);
    tags.set(pos,(tags.get(pos)??0)|id);
  }
}
const mask=word=>[...lexicon.get(word)?.values()??[]].reduce((m,n)=>m|n,0);
const tags=(word,id)=>[...lexicon.get(word)??[]].filter(([,m])=>m&id).map(([pos])=>pos);
const list=words=>new Set(words.split(' '));
// Spelling-specific stems and productive families with incomplete wordnet
// coverage. Restrict the index to the two standard varieties in the menu.
const ind=list('sehat obat kualitas sepeda beda aktivitas universitas telepon kantor pikir coba');
const msa=list('sihat ubat kualiti basikal beza aktiviti universiti telefon khidmat fikir cuba');
const shared=list('ajar tanggungjawab kerjasama tahu kerja baca tulis sapu pukul lari tari nyanyi makan minum main tonton lelaki kasih perintah guna baik');
const pronouns=list('aku saya engkau kamu anda kita kami dia ia mereka beliau kalian');
const whole=list('kupu-kupu rama-rama kura-kura ubur-ubur laba-laba paru-paru oleh-oleh anai-anai biri-biri langit-langit');
function scope(base,word,source) {
  if(source==='Frogstory-David')return 1;
  if(source==='Melayu-Standard-Lisan')return 2;
  if(ind.has(base))return 1;
  if(msa.has(base))return 2;
  if(shared.has(base) || pronouns.has(word))return 3;
  return mask(word) || mask(base) || family.get(base) || 0;
}
const inventory=[];
const family=new Map(), plain=new Set();
for(const line of read('malindo_dic_2024.tsv')){
  const row=line.split('\t');
  const [key,base,word,p,s,c,r,source]=row;
  assert.equal(row.length,10);
  if(!/^(?:cc|ec)-\d+$/.test(key)){count('unchecked');continue}
  if(!['Kamus','Leipzig','Melayu-Standard-Lisan','Frogstory-David'].includes(source)){count('otherSource');continue}
  if(!malindoWord(word) || !malindoWord(base) || base.length<2){count('notSingle');continue}
  if(source==='Kamus' && base===word && p+s+c+r==='0000')plain.add(word);
  if(source==='Kamus' && word!==base && mask(word))family.set(base,(family.get(base)??0)|mask(word));
  inventory.push(row);
}

// An isolated Wordnet gloss may have several classes or omit a stem
// altogether. Use other checked forms only in the same language. Require
// the attested stem and its exact forward spelling for all three cues.
const usage={Act:new Map(),Sup:new Map(),Rpl:new Map()};
const attested=new Map();
function remember(map,key,mask) {
  map.set(key,(map.get(key)??0)|mask);
}
for(const [,base,word,p,s,c,r,source,stem] of inventory){
  const mask=scope(base,word,source);
  if(!mask)continue;
  remember(attested,base+' '+word,mask);
  const stems=stem.split('@');
  if(/^(?:meN|di)-/.test(p))for(const host of stems)remember(attested,base+' '+host,mask);
  if(s+c!=='00' || !stems.includes(base))continue;
  const mark=p==='meN-' && r==='0'?'Act':p==='ter-' && r==='0'?'Sup':
    p==='0' && r==='R-penuh' && !whole.has(word)?'Rpl':undefined;
  if(!mark || !realizations(base,mark).some(item=>item.word===word))continue;
  remember(usage[mark],base,mask);
}

function category(base,mark,id) {
  const options=tags(base,id);
  const first=(...order)=>order.find(p=>options.includes(p))??options[0]??'?';
  if(mark==='Act' || mark==='Pass')return 'V';
  if(mark==='Sup')return 'Adj';
  // A Wordnet sense of a spelling does not necessarily have the class
  // selected by this derivation (basikal "bicycle" may also be a verb).
  if(/^(?:basikal|sepeda|tanggungjawab)$/.test(base))return 'N';
  if(/^(?:ada|tahu|juang|lari|main|nyanyi|tari)$/.test(base))return 'V';
  if(!options.length && (usage.Act.get(base)&id) && /^(?:peN-|peN--an|pe--an|per--an|-an|ter-|ber-)$/.test(mark))return 'V';
  if(mark==='ter-')return first('V','Adj','N');
  if(options.includes('Adj') && mark==='per--an' && (usage.Sup.get(base)&id))return 'Adj';
  if(options.includes('N') && !options.includes('V') && (usage.Rpl.get(base)&id) && !(usage.Sup.get(base)&id) &&
    (mark==='ke--an' || mark==='-kan' || mark==='-i'))return 'N';
  if(mark==='R' && options.includes('V'))return 'V';
  if(mark==='tidak'||mark==='tak')return first('Adj','V','N');
  if(mark==='ke--an' || mark==='se-' || mark==='se--nya')return first('Adj','V','N');
  if(mark==='-kan' || mark==='-i' || mark==='per--i' || mark==='per--kan')return first('Adj','V','N');
  if(mark==='-an' || mark==='peN-' || mark==='peN--an' || mark==='per--an' || mark==='ber-')return first('V','N','Adj');
  if(mark==='Rpl')return 'N';
  return first('N','V','Adj');
}

function result(mark,prev,word,id) {
  if(['Act','Pass','-kan','-i','per--i','per--kan','per-','di-','ber--kan','ber--an'].includes(mark))return 'V';
  if(['pe-','peN-','-an','per--an','peN--an','ke--an','pe--an','Rpl'].includes(mark))return 'N';
  if(mark==='Sup')return 'Adj';
  if(mark==='se--nya')return 'Adv';
  const parts=tags(word,id);
  if(['meN-','ber-','ter-'].includes(mark)){
    if(parts.includes('V'))return 'V';
    return parts.includes('Adj')?'Adj':'V';
  }
  if(mark==='Rpart')return parts.includes('N')?'N':prev;
  if(mark==='R' && prev==='?' && parts.includes('N'))return 'N';
  if(mark==='R' || mark==='tidak' || mark==='tak')return prev;
  return parts.includes(prev)?prev:parts[0]??prev;
}

// Each key stores one forward-realisable path. Shared paths take one row;
// different POS evidence, derivations and homographs remain separate.
const records=new Map();
function add(id,key,path,grade) {
  const word=path.at(-1).split('/')[0];
  if(!malindoWord(word))return;
  const name=path.join(' ');
  if(!records.has(name))records.set(name,new Map());
  const byLanguage=records.get(name);
  if((byLanguage.get(id)?.grade??0)<grade)byLanguage.set(id,{key,id,grade});
}
const field=(word,pos)=>word+'/'+pos;
const form=entry=>entry.split('/')[0];
function paths(base,marks,word,stems,id) {
  // Never accept an apparent segmentation unless every forward edit
  // reproduces its recorded surface and any marked voice stem.
  const found=[];
  const from=category(base,marks[0]==='R' && marks[1]?marks[1]:marks[0],id);
  function next(at,host,pos,path) {
    if(at===marks.length){
      if(host===word)found.push(path);
      return;
    }
    const mark=marks[at];
    if((mark==='Act'||mark==='Pass') && !stems.includes(host))return;
    for(const realization of realizations(host,mark)){
      const value=realization.word;
      if(value.length>word.length || at===marks.length-1 && value!==word)continue;
      const nextMark=marks[at+1];
      const to=nextMark==='Act'||nextMark==='Pass'?'V':
        nextMark==='tidak' && tags(value,id).length?category(value,nextMark,id):result(mark,pos,value,id);
      next(at+1,value,to,[...path,mark,field(value,to)]);
    }
  }
  next(0,base,from,[field(base,from)]);
  return found;
}

// Prefer the order whose intermediate is a checked form of this very
// root or its transitive stem. A reduplicant or a free negator need not
// occur separately. Unsupported orders can be shown only as tentative.
function missingHost(base,path,id) {
  for(let i=1;i<path.length-2;i+=2) {
    if(/^(?:R|Pair|Echo|tak|tidak)/.test(path[i]))continue;
    // A superlative homograph is not evidence of a verbal host.
    if(path[i]==='ter-' && /^-(?:i|kan)$/.test(path[i+2]) && (usage.Sup.get(base)&id))return true;
    if(!(attested.get(base+' '+form(path[i+1]))&id))return true;
  }
  return false;
}

function templates(base,word,p,s,c,r,stems) {
  let pre=p==='0'?[]:p.split('+');
  const end=s==='0'?'':s;
  if(pre.length>2 || end && !['-kan','-i','-an'].includes(end))return [];
  const outer=pre[0];
  const voice=(outer==='meN-' || outer==='di-') && stems.some(t=>t!==word);
  const voiceMark=outer==='meN-'?'Act':'Pass';
  if(voice)pre=pre.slice(1);
  if(outer==='ter-' && stems.includes(base) && !end && r==='0')pre=['Sup'];
  const patterns=[];
  if(c!=='0'){
    if(end)return [];
    if(pre.length>1)return pre[0]==='tidak' && pre[1]==='se-' && c==='ke--an'?[['se-','tidak',c]]:[];
    patterns.push([...pre,c]);
    if(pre.length && !['tak','tidak'].includes(pre[0]))patterns.push([c,...pre]);
  } else if(pre[0]==='per-' && (end==='-kan'||end==='-i')) {
    // Record both exponents on the same stem, without claiming an
    // independently attested intermediate such as *perjuang.
    patterns.push(['per-'+end]);
  } else {
    patterns.push([...pre.toReversed(),...(end?[end]:[])]);
    if(pre.length && end)patterns.push([end,...pre.toReversed()]);
  }
  if(voice)for(const row of patterns)row.push(voiceMark);
  if(r==='0')return patterns;
  if(r==='R-separa')return patterns.map(row=>['Rpart',...row]);
  if(r==='R-penuh'){
    const rows=[];
    for(const marks of patterns){
      if(marks.length && word.includes('-') && word.split('-')[0]===word.split('-')[1]){
        rows.push([...marks,stems.includes(word.split('-')[0])?'Rpl':'R']);
      } else rows.push([!marks.length && stems.includes(base)?'Rpl':'R',...marks]);
    }
    return rows;
  }
  if(r==='R-ritma' || r==='R-ritma_mjmk'){
    const mark=r==='R-ritma'?'Echo':'Pair';
    const [left,right,extra]=word.split('-');
    if(!right || extra)return [];
    return patterns.map(row=>[base===right?mark+'L:'+left:mark+':'+right,...row]);
  }
  return [];
}
function store(id,key,path,stems,lemma,grade) {
  add(id,key,path,grade);
  const voice=path.at(-2);
  if(voice!=='Act' && voice!=='Pass')return;
  const bare=path.slice(0,-2);
  const stem=form(bare.at(-1));
  if(!stems.includes(stem))return;
  // The bare form and di- passive share this transitive stem. Do not
  // extrapolate from intransitive meN-, or invent an active allomorph.
  if(bare.length>1)add(id,key,bare,1);
  const passive='di'+stem;
  if(voice==='Act' && !plain.has(passive))add(id,key,[...bare,'Pass',field(passive,'V')],1);
  if(voice==='Pass'){
    for(const {word} of realizations(stem,'Act')){
      if(lemma.includes(word))add(id,key,[...bare,'Act',field(word,'V')],1);
    }
  }
}
for(const [key,base,word,p,s,c,r,source,stem,lemma] of inventory) {
  const scopeMask=scope(base,word,source);
  if(!scopeMask){count('noLocaleEvidence');continue}
  // Certain productive forms can be present in only one Wordnet even
  // when the stem is established in both. A reading extended from the
  // other lexicon stays tentative and below a registered spelling.
  const regular=p==='0' && s==='-an' && c==='0' ||
    p==='ter-' && s==='0' && stem===base || p==='tidak' && c==='ke--an';
  // Full nominal repetition remains productive when the repeated form is
  // listed in just one lexicon. Require both noun readings and the plural
  // stem. Lexicalised repetitions and partial copies cannot use this rule.
  const plural=p+s+c==='000' && r==='R-penuh' && stem.split('@').includes(base) &&
    word===base+'-'+base && lexicon.get(base)?.get('N')===3 && !whole.has(word);
  const extend=(regular && r==='0' || plural) && source==='Kamus' && mask(base)===3 && !ind.has(base) && !msa.has(base);
  const ids=[1,2].filter(id=>id&scopeMask || extend);
  const grade=key.startsWith('cc-')?3:2;
  if(pronouns.has(word) && !p.startsWith('meN-')){
    for(const id of ids)add(id,key,[field(word,'Pron')],grade);
    count('pronoun');continue;
  }
  if(p+s+c+r==='0000' || whole.has(word)){
    if(word!==base && !whole.has(word))continue;
    for(const id of ids){
      const classes=word==='tetapi'?['Conj']:tags(word,id);
      for(const pos of new Set(whole.has(word)?['N']:classes))add(id,key,[field(word,pos)],grade);
    }
    count('simple');continue;
  }
  if(plain.has(word) && grade<3){count('lexicalCollision');continue}
  if(/-(?:nya|lah|kah|mu|ku|tah)$/i.test(s)){
    // Resolve clitics only on independently licensed hosts at query time.
    count('clitic');continue;
  }
  const stems=stem.split('@'), lemmas=lemma.split('@');
  const patterns=templates(base,word,p,s,c,r,stems);
  let kept=false;
  for(const id of ids){
    const options=patterns.flatMap(marks=>paths(base,marks,word,stems,id));
    const supported=options.filter(path=>!missingHost(base,path,id));
    for(const path of supported.length?supported:options){
      store(id,key,path,stems,lemmas,(id&scopeMask) && supported.length?grade:1);
      // ber- can license a stative predicate as well as a verb. A
      // Wordnet adjective reading alone does not settle that choice.
      if(path.length===3 && path[1]==='ber-' && path.at(-1).endsWith('/Adj') && tags(base,id).includes('N')){
        add(id,key,[path[0],path[1],field(word,'V')],1);
      }
      kept=true;
    }
  }
  count(kept?'analyzed':'unresolved');
}

const entries=[];
for(const [path,byLanguage] of records){
  const [first,second]=byLanguage.values();
  if(second && first.key===second.key && first.grade===second.grade)entries.push([3,first.grade,first.key,path].join(' '));
  else for(const {key,id,grade} of byLanguage.values())entries.push([id,grade,key,path].join(' '));
}
entries.sort();
const raw=Buffer.from(JSON.stringify(entries));
const packed=deflateSync(raw,{level:9}).toString('base64');
const json=JSON.stringify({language:'malindo',size:raw.length,packed})+'\n';
const out=new URL('../content/morphology-malindo.json',import.meta.url);
if(mode==='--check')assert(readFileSync(out,'utf8')===json,'Stale Malay/Indonesian morphology data');
else writeFileSync(out,json);
for(const [code,bit] of [['id',1],['ms',2]]){
  const all=new Set(), typed=new Set(), generated=new Set();
  for(const [path,byLanguage] of records){
    const record=byLanguage.get(bit);
    if(!record)continue;
    const word=form(path.split(' ').at(-1));
    all.add(word);
    if(path.includes(' '))typed.add(word);
    if(record.grade===1)generated.add(word);
  }
  console.log(code,{forms:all.size,complex:typed.size,withInferredPath:generated.size});
}
console.log({stats,paths:entries.length,raw:raw.length,packed:packed.length});
