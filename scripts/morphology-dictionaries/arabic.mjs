// Camel Morph MSA v1.0. Retain the three compatibility tables rather
// than expanding the Cartesian product of affixes and consonantal stems.
const bare=s=>s.replace(/[\u064b-\u0652\u0670#]/gu,'').replaceAll('ٱ','ا');
const fold=s=>bare(s).replace(/[أإآ]/gu,'ا').replaceAll('ى','ي').replaceAll('ة','ه');
const valid=s=>/^[ء-غف-ي]{1,32}$/u.test(s);
const id=s=>String(Number(s.slice(1)));
function pieces(bw){
  const segments=[];
  for(const item of bw.split('+')){
    const [surface,kind='']=item.split('/');
    const text=bare(surface);
    if(!valid(text))continue;
    const role=kind==='DET'?'D':kind==='PREP'?'P':kind.includes('CONJ')||kind==='CONNEC_PART'?'C':
      kind.includes('FUT')?'F':kind.includes('NEG')?'N':kind.includes('QUES')?'Q':
      kind.startsWith('IV')&&!kind.includes('SUFF')?'I':
      kind.startsWith('POSS_PRON')?'G':kind.includes('SUFF_DO')?'O':kind==='STEM'?'X':'S';
    segments.push(role+text);
  }
  return segments.join('.');
}

export function compile({lemma,record}){
  const edges=new Map();
  let section='';
  return {extra(line){
    // Independent closed-class readings. A lexicalized adposition or
    // adverb may also be analyzed as a declinable noun in Camel Morph.
    const item=JSON.parse(line);
    const tag=({prep:'Prep',adv:'Adv',conj:'Conj',pron:'Pron',particle:'Part',det:'Det'})[item.pos];
    if(!tag || !item.senses?.some(s=>!s.tags?.some(t=>t==='form-of'||t==='alt-of')))return false;
    const word=bare(item.word);
    if(!valid(word))return false;
    const spellings=(item.forms??[]).filter(f=>f.tags?.includes('canonical')&&bare(f.form)===word);
    if(spellings.length)for(const f of spellings)record(word,'fixed',tag,f.form);
    else record(word,'fixed',tag,item.word);
    return true;
  },raw(line){
    if(line.startsWith('###')){
      section=line.replaceAll('#','');
      return false;
    }
    if(section.startsWith('TABLE ')){
      const [a,b]=line.trim().split(/\s+/);
      const key='#'+section.slice(-2)+id(a);
      const list=edges.get(key)??new Set();
      list.add(id(b));edges.set(key,list);
      return true;
    }
    if(!['PREFIXES','SUFFIXES','STEMS'].includes(section))return false;
    const [key,category,spec]=line.split('\t');
    if(key&&!valid(key))return false;
    const d=Object.create(null);
    for(const token of spec.split(' ')){
      const cut=token.indexOf(':');
      if(cut>0)d[token.slice(0,cut)]=token.slice(cut+1);
    }
    const surface=d.diac.normalize('NFC').replaceAll('ٱ','ا').replaceAll('#','');
    if(fold(surface)!==key)return false;
    const group=id(category);
    if(section==='PREFIXES'||section==='SUFFIXES'){
      const prefix=section==='PREFIXES';
      const grammar=[d.per,d.gen||d.form_gen,d.num||d.form_num,d.cas,d.mod,d.stt].map(a=>a?.length===1?a:'-').join('');
      const segments=pieces(d.bw);
      record((prefix?'#p':'#s')+key,'a',group,surface,grammar,segments,d.enc0??'',d.enc1??'');
      return true;
    }
    const citation=bare(d.lex.split('-')[0]).replace(/_\d+$/,'');
    if(!valid(citation)||!key)return false;
    const pos=({verb:'V',noun:'N',adj:'Adj',adj_comp:'Adj',adj_num:'Num',noun_num:'Num'})[d.pos];
    if(!pos){
      if(d.pos==='noun_prop')return false;
      const tag=d.pos.startsWith('pron')?'Pron':d.pos==='adv'?'Adv':d.pos==='prep'?'Prep':'Part';
      record(bare(surface),'fixed',tag,surface);
      return true;
    }
    const root=d.root?.replaceAll('.','')??'';
    const pattern=(d.pattern??'').normalize('NFC').replaceAll('ٱ','ا');
    const validRoot=valid(root)&&root.length>=2&&root.length<=5&&/[1-5]/.test(pattern)&&
      /^[1-5ء-غف-ي\u064b-\u0652\u0670]+$/u.test(pattern) &&
      fold(pattern.replace(/[1-5]/g,n=>root[Number(n)-1]??''))===key;
    lemma(citation,pos);
    const grammar=[d.asp,d.vox,d.gen,d.num].map(a=>a?.length===1?a:'-').join('');
    const probability=Number(d.pos_lex_logprob);
    record(key,'stem',group,pos,surface,citation,validRoot?root:'',validRoot?pattern:'',
      grammar,String(Number.isFinite(probability)?Math.round(probability*10):-160));
    return true;
  },finish(){
    for(const [key,groups] of edges){
      const values=[...groups].sort((a,b)=>Number(a)-Number(b));
      for(let i=0;i<values.length;i+=36)record(key,'set',values.slice(i,i+36).join('.'));
    }
  }};
}
