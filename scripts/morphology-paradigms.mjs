// Offline morphology compiler. See public/licenses/paradigm-morphology for sources and credits.
// Exclude test data.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {unzipSync,zlibSync} from 'fflate';
import sources from './morphology-paradigms-sources.json' with {type:'json'};
import {finnishModels,russianCompounds,supplement,reviewedRelations,secondary} from './morphology-supplements.mjs';

const [dir,...args]=process.argv.slice(2);
const codes={de:'deu',ru:'rus',pl:'pol',hu:'hun',fi:'fin'};
assert(dir && args.every(s=>s==='--check'),
  'Usage: node scripts/morphology-paradigms.mjs <directory> [--check]');
const letters={de:/^[a-zäöüß]+$/,ru:/^[а-яё]+$/,pl:/^[a-ząćęłńóśźż]+$/,hu:/^[a-záéíóöőúüű]+$/,fi:/^[a-zåäöšž]+$/};
const attribution='Adapted by Lingfern from MorphyNet, UniMorph (including SGJP for pl) and, for hu and ru, SIGMORPHON 2022. CC BY-SA 3.0. See public/licenses/paradigm-morphology/README.md.';
const cases={
  NOM:'Nom',ACC:'Acc',GEN:'Gen',DAT:'Dat',ESS:'Loc',INS:'Ins',INST:'Ins',VOC:'Voc',
  PRT:'Par','IN+ESS':'Ine','IN+ALL':'Ill','IN+ABL':'Ela','AT+ESS':'Ade','AT+ALL':'All','AT+ABL':'Abl',
  'ON+ESS':'Sup','ON+ALL':'Sub','ON+ABL':'Del',FRML:'Ess',PRIV:'Abe',TRANS:'Tra',COM:'Com',
  PRP:'Cau',TERM:'Ter',BYWAY:'Ess',
};
const person={1:1,2:2,3:3};
const moods={IND:'Ind',SBJV:'Sub',COND:'Cnd',IMP:'Imp',POT:'Pot'};
const gender={MASC:'Masc',FEM:'Fem',NEUT:'Neut'};
const number={SG:'Sing',PL:'Plur'};
const aspect={PFV:'Perf',IPFV:'Imp'};
const voice={ACT:'Act',PASS:'Pass',MID:'Mid'};
const tenses={PST:'Past',PRS:'Pres',FUT:'Fut'};
const shortVowels={'á':'a','é':'e','í':'i','ó':'o','ő':'ö','ú':'u','ű':'ü'};
const inseparable=/^(?:be|emp|ent|er|ge|miss|ver|zer)$/;

function hungarianStem({segments,inflected,heads},known,base,word,pair,stem,affix) {
  // A compound has to be attested with this exact modifier and deverbal head.
  if(pair==='VN' && /^[óő]$/.test(affix) && stem.endsWith(base)){
    const left=stem.slice(0,-base.length);
    if(left && heads.has(left+' '+base+affix) && known(left,'N') && known(base,'V'))return {left};
  }
  const parts=segments.get(word);
  if(parts?.at(-1)!==affix || base[0]!==stem[0])return;
  if(pair==='NV' && affix==='ik' && base===stem &&
    parts.slice(0,-1).join(' ')===(segments.get(base)??[base]).join(' '))return {};
  if(parts.length!==2 || parts[0]!==base)return;
  const citation=pair[0]==='V'?base.replace(/ik$/,''):base;
  const shortened=citation.replace(/[áéíóőúű]/g,v=>shortVowels[v]);
  // Other stem alternations require the same boundary in an inflected training form.
  if(stem===shortened || pair==='VV' && inflected.has(base+' '+affix))return {};
}

function grammar(id,tag) {
  // All 2,771 pairs with this truncated tag also carry a past
  // participle. Unlike an indicative past they have no number.
  if(id==='ru' && /^V;I?PFV\|PST;FIN$/.test(tag))return;
  const fields=tag.split(/[;|]/).filter(s=>s && s!=='-');
  const kind=fields[0];
  const pos=kind==='ADJ'?'J':kind==='ADV'?'R':kind?.startsWith('V')?'V':kind==='N'?'N':undefined;
  const has=k=>fields.includes(k);
  if(!pos || has('NEG') || has('IMPRS') || has('PSS4S') || has('PSS4P') ||
    (id==='hu' && (has('LGSPEC1') || has('LGSPEC2')) && pos!=='V'))return;
  const features=[];
  const push=(key,value)=>{if(value)features.push(key+'='+value)};
  const item=table=>table[fields.find(k=>Object.hasOwn(table,k))];
  const v=pos==='V', inf=has('NFIN'),part=has('V.PTCP'),nonfinite=part || inf || has('V.CVB') || has('V.MSDR');
  const num=item(number);
  if(v) {
    if(nonfinite) {
      push('VerbForm',inf?'Inf':part?'Part':has('V.CVB')?'Conv':'Vnoun');
      if(inf && id==='fi')push('InfForm',fields.find(k=>/^[1-5]$/.test(k)));
      if(inf && has('LGSPEC01'))push('PartType','Inf');
    } else push('Mood',item(moods)??'Ind');
    push('Tense',item(tenses));
    push('Aspect',item(aspect));
    push('Voice',item(voice));
    if(!nonfinite || (inf && id==='hu'))push('Person',item(person));
    if(id==='hu') {
      push('Definite',has('INDF')?'Ind':has('DEF')?'Def':undefined);
      if(has('LGSPEC3') || has('LGSPEC1'))push('Person[obj]','2');
    }
  }
  if(has('CMPR') || has('SPRL'))push('Degree',has('CMPR')?'Cmp':'Sup');
  if(has('LGSPEC1') && id==='ru')push('Variant','Short');
  const grammaticalCase=item(cases) ?? (id==='hu' && !v && fields.some(s=>s.startsWith('PSS'))?'Nom':undefined);
  push('Case',grammaticalCase);
  // SGJP lists several fully syncretic non-masculine personal plural
  // cells. The surface cannot tell feminine from neuter in that plural.
  if(id==='pl' && num==='Plur' && pos!=='N' && !has('V.MSDR')) {
    if(has('HUM'))push('Gender','Masc');
    if(has('HUM') || has('NHUM') || item(gender))push('Animacy',has('HUM')?'Hum':'Nhum');
  } else {
    push('Gender',item(gender));
    if(pos==='N'||(grammaticalCase==='Acc' && (num==='Plur'||has('MASC'))))
      push('Animacy',has('HUM')?'Hum':has('ANIM')?'Anim':has('INAN')?'Inan':undefined);
  }
  push('Number',num);
  const poss=fields.find(s=>/^PSS[123][SP]?$/.test(s));
  if(poss){
    push('Person[psor]',poss[3]);
    push('Number[psor]',poss[4]==='S'?'Sing':poss[4]==='P'?'Plur':undefined);
  }
  return [pos,features.join(' ')];
}

// SGJP shifts the present labels for -sz and -cie. Synthetic perfective non-past forms express
// the future.
function polish(word,tag,extra) {
  if(tag.startsWith('V;PRS;')) {
    if(word.endsWith('sz'))tag='V;PRS;2;SG';
    if(word.endsWith('cie'))tag='V;PRS;2;PL';
    if(extra==='PFV' || word.startsWith('będ'))tag=tag.replace('PRS','FUT');
  }
  return tag+';'+extra;
}

function spelling(base,word) {
  let n=0;
  while(n<base.length && base[n]===word[n])n++;
  return [base.slice(n),word.slice(n)];
}
const sort=set=>[...set].sort().join(' ');
const save=(name,value)=>{
  const file=new URL('../content/morphology-'+name+'.json',import.meta.url);
  const output=JSON.stringify(value)+'\n';
  if(args.includes('--check'))assert(readFileSync(file,'utf8')===output,name+' index differs');
  else writeFileSync(file,output);
  return Buffer.byteLength(output);
};

async function compile(id) {
  const code=codes[id], de=id==='de',ru=id==='ru',pl=id==='pl',hu=id==='hu',fi=id==='fi';
  const valid=word=>word.length<=48 && letters[id].test(word);
  const inputs={};
  const stats={invalid:0,excluded:0,corrections:0,derivations:0,unconfirmed:0,inflections:0};
  async function read(name,columns,visit) {
    assert(!/\.dev\.|\.test\./.test(name));
    const path=join(dir,name);
    const data=readFileSync(path);
    inputs[name]=createHash('sha256').update(data).digest('hex');
    assert.equal(inputs[name],sources[name].sha256,name);
    // Process the large Polish table in bounded chunks. Never extract
    // archive paths to the filesystem or evaluate commands from filenames.
    let tail='';
    const consume=chunk=>{
      const lines=(tail+chunk).split('\n');
      tail=lines.pop();
      for(const line of lines) {
        if(!line || line==='\r') continue;
        const row=line.replace(/\r$/,'').normalize('NFC').split('\t');
        assert.equal(row.length,columns,name+' column count');
        visit(...row);
      }
    };
    if(name.endsWith('.xz')){
      const xz=spawn('xz',['-dc','--',path],{stdio:['ignore','pipe','inherit']});
      const exit=new Promise((resolve,reject)=>{xz.once('error',reject);xz.once('close',resolve)});
      for await(const chunk of xz.stdout.setEncoding('utf8'))consume(chunk);
      assert.equal(await exit,0,'Cannot decompress '+name);
    } else if(name.endsWith('.zip')) {
      const file='rus.inflectional.v1.tsv';
      const raw=unzipSync(data,{filter:r=>r.name===file && r.originalSize===137083813})[file];
      assert(raw);
      consume(new TextDecoder('utf-8',{fatal:true}).decode(raw));
    } else {
      const decoder=new TextDecoder('utf-8',{fatal:true});
      for(let start=0;start<data.length;start+=65536)
        consume(decoder.decode(data.subarray(start,start+65536),{stream:true}));
      consume(decoder.decode());
    }
    if(tail)consume('\n');
  }
  const paradigms={N:new Map(),V:new Map(),J:new Map(),R:new Map()};
  const groups=new Map(),bundles=new Map(),cache=new Map();
  const cells=[],rules=[];
  const profiles=new Map();
  function observe(w) {
    if(ru)return;
    const word='^'+w+'$';
    for(let i=0;i+2<word.length;i++){
      const part=word.slice(i,i+3);
      profiles.set(part,(profiles.get(part)??0)+1);
    }
  }
  function lemma(base,pos) {
    let family=paradigms[pos].get(base);
    if(!family){
      paradigms[pos].set(base,family=new Set());
      observe(base);
    }
    return family;
  }
  function store(base,word,pos,features){
    const family=lemma(base,pos);
    if(!features)return;
    let feature=bundles.get(features);
    if(feature===undefined) {
      feature=cells.length.toString(36);
      bundles.set(features,feature);
      cells.push(features);
    }
    const [drop,add]=spelling(base,word);
    const key=[drop,add,feature].join('\t');
    let rule=groups.get(key);
    if(rule===undefined){
      rule=rules.length.toString(36);
      groups.set(key,rule);
      rules.push(key);
    }
    if(!family.has(rule)) {
      family.add(rule);
      stats.inflections++;
      observe(word);
    }
  }
  const particles=new Map();
  function inflect(base,word,tag,extra) {
    base=base.trim();word=word.trim();
    if(de){
      base=base.toLowerCase();word=word.toLowerCase();
      if(tag==='ADJ;SPRL' && /^am [a-zäöüß]+ten$/.test(word)){
        // Retain the word from the adverbial "am …sten" and the endings
        // possible on that same superlative stem. No case guessed here.
        for(const end of ['e','er','es','em','en'])store(base,word.slice(3,-2)+end,'J','Degree=Sup');
        return;
      }
      // Recover a missing prefix only from the infinitive of the same paradigm.
      if(tag.startsWith('V')){
        if(tag==='V;NFIN' && base!==word && base.endsWith(word))particles.set(base,base.slice(0,-word.length));
        if(tag==='V;NFIN;LGSPEC01'){
          const at=word.indexOf('zu',1);
          if(at>0 && word.slice(0,at)+word.slice(at+2)===base)particles.set(base,base.slice(0,at));
        }
        const particle=particles.get(base);
        if(particle && word.endsWith(' '+particle))word=word.slice(0,-particle.length-1);
        if(particle && !word.startsWith(particle)){
          if(tag==='V.PTCP;PST' && inseparable.test(particle) && word.startsWith('ge') && !base.startsWith(particle+'ge')){
            // A prefixed verb can be strong even when its simple counterpart is weak.
            word=base==='erlöschen'?'erloschen':particle+word.slice(2);
          }else word=particle+word;
          stats.corrections++;
        }
      }
      if(tag.startsWith('N;') && base.length-word.length>2 && !word.startsWith(base.slice(0,2))){
        stats.excluded++;return;
      }
    }
    if(ru && base.endsWith('ъ')) {
      base=base.slice(0,-1);word=word.replace(/ъ$/,'');stats.corrections++;
    }
    if(!valid(base)||!valid(word)){stats.invalid++;return}
    if(pl) {
      // Keep affirmative forms in every case. Neither an empty SGJP slot nor lexical nie-
      // establishes negation.
      if(tag.includes('NEG') || /^V\.PTCP;ACT;SG;(?:ACC|NOM|VOC);NEUT;$/.test(tag) && word.startsWith('nie')){
        stats.excluded++;return;
      }
      const corrected=polish(word,tag,extra);
      if(corrected!==tag+';'+extra)stats.corrections++;
      tag=corrected;
    }
    if(!cache.has(tag))cache.set(tag,grammar(id,tag));
    const parsed=cache.get(tag);
    if(!parsed){stats.excluded++;return}
    // The old dative -e survives in e.g. zu Hause. The regular modern
    // dative can also be identical to the citation form (mit dem Haus).
    if(de && parsed[0]==='N' && word===base+'e' && parsed[1].includes('Case=Dat') &&
       parsed[1].includes('Number=Sing') && !parsed[1].includes('Gender=Fem')){
      store(base,base,...parsed);
    }
    store(base,word,...parsed);
  }
  if(de)await read('deu',3,inflect);
  if(pl)await read('pol.xz',4,inflect);
  if(ru) {
    await read('rus.inflectional.v1.zip',4,inflect);
    // Incomplete paradigms are common. Backfill missing spellings only,
    // without duplicating richer bundles lacking in the second source.
    const seen=new Map();
    await read('rus',3,(base,word,tag)=>{
      const pos=tag.startsWith('ADJ')?'J':tag[0];
      const family=paradigms[pos]?.get(base);
      if(family && !seen.has(family)) {
        seen.set(family,new Set([...family].map(index=>{
          const [drop,add]=rules[parseInt(index,36)].split('\t');
          return base.slice(0,base.length-drop.length)+add;
        })));
      }
      if(!seen.get(family)?.has(word))inflect(base,word,tag);
    });
  }
  if(hu){
    await read('hun',3,inflect);
    const seen=new Set(paradigms.N.keys());
    await read('hu.inflectional.segmentation.v1.tsv',4,(b,w,t)=>{
      if(t.includes('PSS') || t.includes('CMPR') || t.includes('SPRL') || !seen.has(b) && t.startsWith('N'))inflect(b,w,t);
    });
  }
  if(fi){
    const possessives=new Set();
    await read('fin.1',3,(base,word,tag)=>{
      // Some possessive examples cite the declined form as the lemma.
      // Compose these from the attested case form at analysis time.
      if(!tag.includes('PSS') || tag.split(';').length===2){
        if(tag.startsWith('N;PSS') && base!==word)possessives.add(word);
        inflect(base,word,tag);
        if(tag.startsWith('N;') && finnishModels.has(base)) {
          for(const [noun,stem,cut] of finnishModels.get(base)){
            assert(word.startsWith(base.slice(0,cut)));
            const ending=word.slice(cut);
            inflect(noun,stem+(noun==='vuosi'?ending.replaceAll('ä','a'):ending),tag);
          }
        }
      }
    });
    // A possessive (e.g. taloni) may also be listed as its own citation
    // form with only identity NOM/ACC rows. Keep real homonym paradigms.
    for(const word of possessives){
      const family=paradigms.N.get(word);
      if(family && [...family].every(i=>rules[parseInt(i,36)].startsWith('\t\t'))){
        paradigms.N.delete(word);stats.excluded+=family.size;stats.inflections-=family.size;
      }
    }
    await read('fin.2',3,inflect);
    const seen={N:new Set(paradigms.N.keys()),J:new Set(paradigms.J.keys())};
    await read('fin.inflectional.v1.tsv',4,(b,w,t,split)=>{
      const pos=t.startsWith('ADJ')?'J':t.startsWith('N')?'N':undefined;
      if(pos && !seen[pos].has(b) && (split!=='-' || b===w))inflect(b,w,t);
    });
  }
  supplement(id,store);
  const evidence=new Set(),compounds=new Map(),simple=new Set();
  const training={segments:new Map(),inflected:new Set(),heads:new Set()};
  const linked=[...russianCompounds];
  if(hu||ru)await read(code+'.word.train.tsv',3,(word,split,type)=>{
    if(!valid(word))return;
    const parts=split.split(' @@');
    if(type==='000' && word===split)simple.add(word);
    if(hu && type==='010')training.segments.set(word,parts);
    if(hu && parts.length>2){
      if(type==='110')training.inflected.add(parts[0]+' '+parts[1]);
      if(type==='101' && word.startsWith(parts[0]+parts[1]))training.heads.add(parts[0]+' '+parts[1]);
    }
    if(ru && (type==='001' && parts.length===2 || type==='101' && parts.length===3) && parts.every(valid))
      linked.push([word,parts[0],parts[1]]);
    if(parts.length!==2 || !parts.every(valid))return;
    const [left,right]=parts;
    if(type==='010')evidence.add(left+' '+right);
    if(type==='001' && word===left+right && paradigms.N.has(left) && paradigms.N.has(right))
      compounds.set(word,left+' '+right);
  });

  const relations=new Map(),seen=new Set();
  const known=(word,pos)=>paradigms[pos].has(word);
  const rows=[],stems=[];
  function relation(base,word,from,to,affix,position='suffix') {
    if(de){
      const lower=base===base.toLowerCase();
      base=base.toLowerCase();word=word.toLowerCase();affix=affix.toLowerCase();
      if(lower && from==='N') {
        if(known(base,'V') && (to==='V' || /^(?:er|ung|bar|end)$/.test(affix)))from='V';
        else if(known(base,'J') && !known(base,'N'))from='J';
      }
    }
    if(hu && from==='R' && /^(?:ság|ség)$/.test(affix) && known(base,'J'))from='J';
    if(hu && position==='prefix' && to==='V' && known(base,'V'))from='V';
    if(pl && from==='J' && to==='N' && /^(?:ek|ka|ko|ik)$/.test(affix) && known(base,'N') && !known(base,'J'))from='N';
    if(fi && from==='N' && known(base,'J') && /^(?:la|lä|us|ys|uus|yys)$/.test(affix))from='J';
    if(!valid(base)||!valid(word)||!valid(affix)||base.length<2||base===word||
        !/^[NVJR]{2}$/.test(from+to)||!['prefix','suffix'].includes(position)){stats.invalid++;return}
    const prefix=position==='prefix';
    let surface=affix;
    if(fi && !prefix && !word.endsWith(affix)) {
      // MorphyNet cites back-vowel affixes even in front-vowel words.
      surface=affix.replaceAll('a','ä').replaceAll('o','ö').replaceAll('u','y');
    }
    if(de && !prefix && from==='N' && to==='N' && /^(?:s|es|en|n|er)$/.test(affix) &&
        word.startsWith(base+affix) && word.length>base.length+affix.length+2) {
      const right=word.slice(base.length+affix.length);
      if(known(right,'N'))compounds.set(word,base+' '+right);
      return;
    }
    if(prefix?word!==affix+base:!word.endsWith(surface)||word.length<=surface.length+1) {stats.excluded++;return}
    if(!prefix) {
      const stem=word.slice(0,-surface.length);
      const [drop,add]=spelling(base,stem);
      const blockedIk=hu && affix==='ik' && from+to==='NV' && known(word,'V') && !known(base,'V');
      const secondaryStem=de && from+to==='NN' && affix==='en' && base===stem?{}:
        hu && (base.length-drop.length<2 || blockedIk) && hungarianStem(training,known,base,word,from+to,stem,affix);
      if(secondaryStem)stems.push({base,word,from,to,affix,...secondaryStem});
      const alternate=ru && base[0]?.replace('е','ё')===stem[0]?.replace('е','ё') && (base[1]===stem[1] || base.endsWith('йцо')) ||
        pl && /as$/.test(base) && stem===base.slice(0,-2)+'eś';
      if((base.length-drop.length<2 && stem!==base && !de && !alternate) || Math.max(drop.length,add.length)>7) {stats.excluded++;return}
    }
    // Plural and superlative cells occasionally occur as derivations.
    if(ru && from==='V' && to==='V' && affix.length>=5 && /(?:ать|ить|ять)$/.test(affix) && word.endsWith(affix) && known(affix,'V')) {
      // A perfective partner is not a stem plus another full infinitive.
      stats.excluded++;return;
    }
    if(ru && (base.endsWith('ъ') || word.endsWith('ъ') || affix==='ь' || prefix && base===affix) ||
        pl && from==='N' && (to==='N' && affix==='a' && /[iy]$/.test(base) ||
          to==='J' && /^[iy]$/.test(affix) && known(word,to) && !word.startsWith(base)) ||
        fi && from+to==='NN' && word===base.slice(0,-1) ||
        hu && !prefix && from+to==='VV' && /^(?:eszik|iszik)$/.test(base) && !/^(?:het|hat|tet|tat|ogat)$/.test(affix) ||
        hu && !prefix && from+to==='NN' && /^(?:ember|gyermek|gyerek)$/.test(base) && !/^(?:ke|cse|ség|ár)$/.test(affix) ||
        hu && to==='V' && affix==='ik' && known(word,'V') && !known(base,'V') ||
        hu && !prefix && from+to==='VV' && /^(?:van|vagy)$/.test(base) && affix!=='het' ||
        hu && (from+to==='NN' && /^(?:k|ak|ok|ek|ök)$/.test(affix) || prefix && affix==='leg' && base.endsWith('bb')) ||
        de && from+to==='NN' && !prefix && /^(?:n|en|s|es)$/.test(affix)) {stats.excluded++;return}
    if(fi && from==='N' && known(base,'V') && (!known(base,'N') || /^(?:ja|jä|minen|maton|mus|mys)$/.test(affix)))from='V';
    const inferred=!known(base,from) && !known(word,to) && !simple.has(base) &&
      !evidence.has(prefix?affix+' '+base:base+' '+affix);
    const cited=prefix?affix+'-':'-'+surface;
    const key=base+' '+word+' '+from+to+' '+cited;
    if(seen.has(key))return;
    seen.add(key);
    rows.push({base,word,from,to,cited,inferred});
  }
  await read(code+'.derivational.v1.tsv',6,relation);
  for(const row of reviewedRelations[id]??[])relation(...row.split(' '));
  for(const {base,word,from,to,cited,inferred} of rows){
    lemma(base,from);
    lemma(word,to);
    const [drop,add]=cited.endsWith('-')?['',cited.slice(0,-1)]:spelling(base,word);
    const flag=secondary.has(base+' '+word)?'!':inferred?'?':'';
    const key=[from+to+flag,drop,add,cited].join('\t');
    if(!relations.has(key))relations.set(key,[]);
    relations.get(key).push(base);
    stats.derivations++;
    if(flag)stats.unconfirmed++;
  }
  // Require an attested Russian compound and noun pair before dropping a citation ending for a
  // linking vowel.
  if(ru)for(const [sample,left,right] of linked) {
    if(!known(left,'N') || !known(right,'N'))continue;
    const stem=left.replace(/[аяоеьй]$/,''),link=sample[stem.length];
    if(!stem || !/^[ое]$/.test(link))continue;
    const word=stem+link+right;
    const family=paradigms.N.get(word);
    if(!family || word===left+right)continue;
    if(sample!==word && ![...family].some(index=>{
      const [drop,add]=rules[parseInt(index,36)].split('\t');
      return word.slice(0,word.length-drop.length)+add===sample;
    }))continue;
    compounds.set(word,[left,right,link].join(' '));
  }
  // Check both lexemes after collecting the ordinary relations. A training root can supply
  // a missing citation form, but never a new inflectional paradigm.
  const supported=new Set();
  for(const {base,word,from,to,affix,left} of stems){
    if(!known(word,to) || !known(base,from) && !simple.has(base))continue;
    lemma(base,from);
    supported.add([from+to,base,word,affix,left].filter(Boolean).join(' '));
  }
  const forms=new Map();
  for(const [tag,lexicon] of Object.entries(paradigms)) {
    for (const [word,indices] of lexicon) {
      const key=indices.size?tag+' '+sort(indices):tag;
      if(!forms.has(key))forms.set(key,[]);
      forms.get(key).push(word);
    }
  }
  const grouped=map=>[...map].map(([key,list])=>key+'\t'+sort(list));
  const data={cells,rules,patterns:grouped(forms),derivations:grouped(relations),
    compounds:[...compounds].map(([word,pair])=>word+' '+pair).sort()};
  if(supported.size)data.stems=[...supported].sort();
  // All five paradigms fit in the offline cache without expanding millions
  // of individual word forms. Only the chosen language is inflated.
  const raw=Buffer.from(JSON.stringify(data));
  const packed=Buffer.from(zlibSync(raw,{level:9})).toString('base64');
  const bytes=save(id,{attribution,language:id,inputs,size:raw.length,packed});
  console.log(id,{...stats,lemmas:[...forms.values()].reduce((n,list)=>n+list.length,0),
    patterns:forms.size,rules:rules.length,cells:cells.length,compounds:compounds.size,stems:supported.size,bytes});
  return profiles;
}

const profiles=new Map();
for(const id of Object.keys(codes)) {
  const profile=await compile(id);
  if(id!=='ru')profiles.set(id,profile);
}
if(profiles.size===4){
  const languages=['de','pl','hu','fi'];
  const all=new Set(languages.flatMap(id=>[...profiles.get(id).keys()]));
  const grams=[...all].sort().map(part=>part+languages.map(id=>{
    const count=profiles.get(id).get(part)??0;
    return count?Math.min(35,1+Math.floor(Math.log2(count))).toString(36):'0';
  }).join('')).join(' ');
  console.log('Lookup profiles',save('paradigm-profiles',{attribution,grams}));
}
