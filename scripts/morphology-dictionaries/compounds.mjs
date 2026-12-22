import { formations } from './formation.mjs';

// Product vocabulary and formation evidence come from different fields.
// In particular, projecting a simplified spelling cannot transfer a
// character-level partition unless all the aligned positions are known.
const han=/^[\p{Script=Han}]+$/u;
const soundAndMeaning=new Set(['phono-semantic matching','psm']);
const formed=new Set(['bor','bor+','borrowing','learned borrowing','translit',...soundAndMeaning]);
function chinese({lemma,record}){
  const frequencies=new Map(),verbs=new Set(),nouns=new Set(),simplified=new Map();
  const matches=new Set(),extended=new Set();
  function count(word){
    const characters=[...word];
    if(characters.length!==2)return;
    for(const [i,character] of characters.entries()){
      const positions=frequencies.get(character)??[new Set(),new Set()];
      positions[i].add(characters[1-i]);
      frequencies.set(character,positions);
    }
  }
  return {character(item){
    if(!han.test(item.word)||[...item.word].length!==1)return false;
    const verb=item.senses.some(s=>s.tags?.some(t=>t==='transitive'||t==='intransitive') ||
      s.glosses?.some(g=>/^to [a-z]/i.test(g)) && !s.tags?.some(t=>['archaic','dialectal','obsolete','form-of'].includes(t)));
    const nominal=item.senses.some(s=>s.glosses?.some(g=>!/^to [a-z]/i.test(g)&&g.includes('(Classifier:')));
    if(verb)verbs.add(item.word);
    if(nominal)nouns.add(item.word);
    return verb||nominal;
  },entry(item,pos){
    if(!han.test(item.word) || item.word.length>10)return false;
    const forms=new Set([item.word,...(item.forms??[]).filter(f=>f.tags?.includes('Simplified-Chinese') && han.test(f.form) &&
      f.form.length===item.word.length).map(f=>f.form)]);
    const categories=item.senses.flatMap(s=>s.categories??[]).map(c=>c.name??c);
    // "Terms with ... manual transliterations" records editorial metadata.
    // It says nothing about whether the Chinese word is a transcription.
    const templates=(item.etymology_templates??[]).filter(({args})=>args['1']==='zh');
    const matching=categories.includes('Chinese phono-semantic matchings') ||
      templates.some(({name})=>soundAndMeaning.has(name));
    const opaque=categories.some(c=>/^Chinese (?:transliterations|phonetic loans|reduplicative binomes)(?: |$)/i.test(c)) ||
      templates.some(({name,args:a})=>
        (formed.has(name)&&!soundAndMeaning.has(name)&&!['ja','ko','zh','lzh'].includes(a['2'])) ||
        (['ety','etymon'].includes(name)&&/^:bor/.test(a['2'])&&!/^ja:/.test(a['3'])));
    const pair=categories.some(c=>/antonymous compounds|synonymous compounds|coordinative compounds/i.test(c));
    for(const form of forms){
      if(form!==item.word && [...form].length===[...item.word].length){
        const original=[...item.word];
        for(const [i,c] of [...form].entries())if(c!==original[i]){
          const variants=simplified.get(original[i])??new Map();
          variants.set(c,(variants.get(c)??0)+1);
          simplified.set(original[i],variants);
        }
      }
      lemma(form,pos);
      const chars=[...form];
      if(pos==='N'&&chars.length>2)extended.add(chars.slice(0,2).join(''));
      if(!opaque&&matching&&pos==='N'&&chars.length===2)matches.add(form);
      else if(opaque||matching)record(form,'opaque',pos);
      else count(form);
      if(pair)record(form,'coordinate',pos);
    }
    return true;
  },finish(){
    // A sound-and-meaning match may have a second, synchronic analysis
    // when the complete noun is also used at the start of longer entries.
    for(const word of matches)record(word,extended.has(word)?'matching':'opaque','N');
    for(const [pos,units] of [['V',verbs],['N',nouns]])for(const unit of units){
      lemma(unit,pos);
      for(const [variant,count] of simplified.get(unit)??[])if(count>=1)lemma(variant,pos);
    }
    for(const [character,[left,right]] of frequencies){
      if(left.size>=3 || right.size>=3)record(character,'positions',String(left.size),String(right.size));
    }
  }};
}
const syllable='[a-zđăâêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]+';
const vietnamese=new RegExp('^'+syllable+'(?: '+syllable+'){0,4}$','u');
const thai=/^[ก-ฮเ-ไ][ก-ฺเ-ไ็-๎]*$/u;
function southeast({code,lemma,record}){
  const vi=code==='vi',separator=vi?' ':'',valid=vi?vietnamese:thai;
  const aligned=new Map(),pending=[];
  const note=(unit,source)=>{
    const readings=aligned.get(unit)??new Set();
    readings.add(source);
    aligned.set(unit,readings);
  };
  function pair(word,pos,kind,left,right){
    if(!left||!right||left+separator+right!==word)return;
    record(word,'pair',pos,kind,left,right);
  }
  return {entry(item,pos){
    const word=item.word.toLowerCase();
    if(word.length>50||!valid.test(word)||!vi&&word.includes('ๆ'))return false;
    lemma(word,pos);
    const templates=(item.etymology_templates??[]).map(t=>t.name==='com+'?{...t,name:'com'}:t);
    if(!vi&&pos==='N'){
      // Only retain independently named botanical classifiers. Most Thai
      // noun classifiers do not license a corresponding compound.
      for(const {name,args} of item.head_templates??[])if(name==='th-noun'){
        for(const head of [args['1'],args['2']])if((head==='ดอก'||head==='ต้น')&&!word.startsWith(head))
          record(word,'classifier',head);
      }
    }
    const pieces=word.split(' ');
    for(const {name,args:a} of templates){
      const language=a['1'];
      if(vi&&name==='vi-etym-sino'){
        const roots=[];
        for(let i=1;a[i];i+=2)roots.push(a[i]);
        if(roots.length===pieces.length && roots.every(u=>han.test(u)&&[...u].length===1)){
          roots.forEach((r,i)=>note(pieces[i],r));
          if(roots.length===2)pair(word,pos,'sino',...pieces);
        }else if(pieces.length===2&&roots.length===1&&han.test(roots[0])&&[...roots[0]].length===2)
          pending.push([word,pos,pieces,[...roots[0]]]);
      }
      if(vi && pieces.length===2 && (name==='vi-etym-redup'||name==='reduplication'&&language===code)){
        const base=a['2']?.toLowerCase();
        const index=pieces.indexOf(base);
        if(index>=0)record(word,'repeat',pos,base,pieces[1-index],String(1-index));
      }
      if(language===code && (formed.has(name)||name==='der'&&!['vi','zh','ltc','th'].includes(a['2']))){
        record(word,'loan',pos);
      }
    }
    for(const parts of formations({...item,etymology_templates:templates},code)){
      if(parts.length!==2)continue;
      const [a,b]=parts.map(p=>p.replace(/^-|-$/g,'').toLowerCase());
      pair(word,pos,parts[0].endsWith('-')?'prefix':'compound',a,b);
    }
    return true;
  },finish(){
    for(const [word,pos,parts,han] of pending)if(parts.every((p,i)=>aligned.get(p)?.has(han[i])))
      pair(word,pos,'sino',...parts);
  }};
}
export function compile(pack){
  return pack.code==='zh'?chinese(pack):southeast(pack);
}
