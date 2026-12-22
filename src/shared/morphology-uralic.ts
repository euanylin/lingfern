import { asBase, attach, combine, part, type Category, type Part, type Step } from './morphology-engine';
import { inflect, regularAttachment } from './morphology-inflection';
import { analogousCells, compoundCells } from './morphology-word-formation';
import type { Cell, WordIndex } from './morphology-paradigms';

const fiCases:Record<string,RegExp>={
  Ine:/ss[äa]$/,Ela:/st[äa]$/,Ill:/(?:hin|siin|seen|h[aeiouyäö]n|[aeiouyäö]n)$/,
  Ade:/ll[äa]$/,Abl:/lt[äa]$/,All:/lle$/,Abe:/tt[äa]$/,Tra:/ksi$/,Ess:/n[äa]$/,
  Com:/neen$/,Par:/(?:t[äa]|[äa])$/,Gen:/n$/,Ins:/n$/,Nom:/t$/,Acc:/[tn]$/,
};
const huCases:Record<string,RegExp>={
  Ine:/b[ae]n$/,Ela:/b[óő]l$/,Ill:/b[ae]$/,Ade:/n[áé]l$/,Abl:/t[óő]l$/,All:/h[oeö]z$/,
  Sup:/[oeö]?n$/,Sub:/r[ae]$/,Del:/r[óő]l$/,Dat:/n[ae]k$/,Cau:/ért$/,Ter:/ig$/,
  Tra:/.[áé]$/,Ins:/.[ae]l$/,Ess:/(?:ként|[uü]l)$/,Acc:/[aeoö]?t$/,
};
const fiPoss:Record<string,string>={ni:'1s',si:'2s',mme:'1p',nne:'2p',nsa:'3',nsä:'3'};
const finnishPossession=(w:string)=>w.match(/(?:ni|si|mme|nne|ns[äa])$/)?.[0] ??
  (/([aeä])\1n$/.test(w)?w.slice(-2):undefined);
const caseName=(features:string)=>features.match(/Case=(\w+)/)?.[1]??'';
const possessive=(features:string)=>features.includes('Person[psor]');
const lowerVowel=(s:string)=>s.replace(/á$/,'a').replace(/é$/,'e');
const front=(s:string)=>!/[aáoóuú]/.test(s);
const plural=(s:string)=>s.includes('Number=Plur');
const cleanCase=(s:string)=>s.replace(/Case=\w+ ?/,'').trim();

function* finnishNouns(dict:WordIndex,host:string) {
  const direct=[...dict.cells(host,'N')];
  if(direct.length){yield* direct;return}
  for(const form of analogousCells(dict,host))if(form.pos==='N')yield form;
  yield* compoundCells(dict,host);
}

// Attested possessive forms in Hungarian can take an outer case.
// In Finnish the case precedes possession instead. Only extend a
// licensed inner form, and check vowel harmony on the actual host.
export function* stackedCells(dict:WordIndex,word:string):Generator<Cell>{
  if(dict.id==='hu') {
    for(const [name,pattern] of Object.entries(huCases)){
      const end=word.match(pattern)?.[0];
      if(!end || word.length<=end.length+1)continue;
      const host=word.slice(0,-end.length);
      if((name==='Ins'||name==='Tra') && end[0]!==('aeiouáéíóöőúüű'.includes(host.at(-1)!)?'v':host.at(-1)))continue;
      if(/[aoáóu]/.test(end.slice(name==='Ins'||name==='Tra'?1:0)) && front(host) ||
          /[eöéőü]/.test(end.slice(name==='Ins'||name==='Tra'?1:0)) && !front(host) && !end.endsWith('ért'))continue;
      for(const cell of dict.cells(lowerVowel(host),'N')){
        if(possessive(cell.features) && caseName(cell.features)==='Nom')
          yield {...cell,features:cell.features.replace('Case=Nom','Case='+name)};
      }
    }
  } else if(dict.id==='fi'){
    const ending=finnishPossession(word);
    if(!ending)return;
    const host=word.slice(0,-ending.length);
    if(ending.startsWith('ns') && front(host)!==ending.endsWith('ä'))return;
    const code=fiPoss[ending]??'3';
    const psor=' Person[psor]='+code[0]+(code.length===1?'':' Number[psor]='+(code[1]==='p'?'Plur':'Sing'));
    for(const cell of finnishNouns(dict,host)){
      const name=caseName(cell.features);
      if(!/^(?:Ine|Ela|Ade|Abl|All|Par|Ess|Abe)$/.test(name) || possessive(cell.features))continue;
      if(!fiPoss[ending] && name==='Par' && /([aä])\1$/.test(host))continue;
      yield {...cell,features:cell.features+psor};
    }
    if(fiPoss[ending]){
      // Illative and genitive -n disappear before a possessive suffix.
      for(const cell of finnishNouns(dict,host+'n')){
        const name=caseName(cell.features);
        if((name==='Ill' || name==='Gen' && plural(cell.features)) && !possessive(cell.features))
          yield {...cell,features:cell.features+psor};
      }
    }
  }
}

function finnish(base:Part,word:string,f:string):Part {
  if(f.includes('Degree=Cmp'))return inflect(base,word,f,'mpi');
  if(f.includes('Degree=Sup'))return inflect(base,word,f,'in');
  if(possessive(f)) {
    const end=finnishPossession(word);
    const host=end && word.slice(0,-end.length);
    const restored=host && (['Gen','Ill'].includes(caseName(f))?host+'n':host);
    const inner=restored && caseName(f) && restored!==base.label?finnish(base,restored,f.split(' Person[psor]')[0]):base;
    return inflect(inner,word,f,end);
  }
  const name=caseName(f);
  let end=fiCases[name]?.exec(word)?.[0];
  if(name==='Par' && !plural(f) && word.startsWith(base.label))end=word.slice(base.label.length);
  if(plural(f) && name==='Gen')end=word.match(/(?:den|ten|en|n)$/)?.[0];
  if(plural(f) && end && !['Nom','Acc'].includes(name)){
    const inner=word.slice(0,-end.length);
    // talo-i-ssa, kirja → kirjo-i-ssa, talo-j-en. The oblique
    // plural stem need not be an independent word.
    if(/[ij]$/.test(inner) && inner.length>1) {
      const stem=inflect(base,inner,'Number=Plur',inner.at(-1));
      return inflect(stem,word,f,end);
    }
  }
  return inflect(base,word,f,end);
}

function hungarian(base:Part,word:string,f:string):Part {
  if(f.includes('Degree=Sup') && word.startsWith('leg')) {
    const inner=hungarian(base,word.slice(3),f.replace('Degree=Sup','Degree=Cmp'));
    return attach({word,edge:{base:inner.label,from:'Adj',to:'Adj',weight:0,affix:'leg-',features:f}},inner,false);
  }
  if(f.includes('Degree=Cmp'))return inflect(base,word,f,base.label==='jó' && word==='jobb'?'bb':
    word.startsWith(base.label)?word.slice(base.label.length):word.match(/[aeoö]?bb$/)?.[0]);
  const name=caseName(f);
  if(name && name!=='Nom'){
    let end=huCases[name]?.exec(word)?.[0];
    if((name==='Acc'||name==='Sup') && word.startsWith(base.label) && word.length===base.label.length+1)end=word.at(-1);
    if(end) {
      const host=lowerVowel(word.slice(0,-end.length));
      const inner=host && (plural(f)||possessive(f))?hungarian(base,host,cleanCase(f)):base;
      const form=name==='Ins'||name==='Tra'?'v'+end.slice(1):end;
      return inflect(inner,word,f,end,form);
    }
  }
  if(possessive(f) && plural(f)){
    const pieces=word.match(/((?:j?[aeoö])?i)(m|d|nk|t[oöe]k|k)?$/);
    if(pieces){
      const personal=pieces[2]??'';
      const stem=word.slice(0,word.length-personal.length);
      const ending=stem.startsWith(base.label)?stem.slice(base.label.length):pieces[1];
      const inner=inflect(base,stem,personal?'Number=Plur':f,ending);
      return personal?inflect(inner,word,f,personal):inner;
    }
  }
  const end=word.startsWith(base.label)?word.slice(base.label.length):
    word.match(possessive(f)?/(?:[aeoö]?m|[aeoö]?d|j?[ae]|[uü]nk|j?[uü]k|[aoeö]?t[oeö]k)$/:/[aeoö]?k$/)?.[0];
  return inflect(base,word,f,end);
}

function verb(fi:boolean,base:Part,word:string,f:string):Part {
  if(f.includes('VerbForm=') || f.includes('Voice=Pass')) {
    // The citation ending -ik of e.g. dolgozik is absent in dolgozó.
    // Preserve the actual participial stem separately from the lemma.
    if(!fi && f.includes('VerbForm=Part') && f.includes('Tense=Pres') && /[óő]$/.test(word))
      return inflect(base,word,f,word.at(-1));
    const ending=word.startsWith(base.label)?word.slice(base.label.length):word.match(fi?/(?:t[äa][äa]n|tiin|n[uy]t|m[äa]ss[äa]|m[äa][äa]n|m[äa]st[äa])$/:/ni$/)?.[0];
    return inflect(base,word,f,ending);
  }
  if(!fi) {
    if(f.includes('Tense=Past')){
      // Only expose the tense marker when an independently identifiable
      // stem remains. A final t in e.g. lát is part of the stem.
      const stem=base.label.replace(/ik$/,'');
      const ending=word.startsWith(stem) && word.slice(stem.length).match(
        /^([oeö]tt|tt|t)([ae]l[ae]k|[ae]m|[áé]l|[uü]nk|[ae]t[oe]k|[ae]k|[ae]d|[ae]|[uü]k|[áé]t[oe]k|[áé]k)?$/);
      if(ending){
        const [,marker,person]=ending;
        const past=inflect(base,stem+marker,person?'Tense=Past':f,marker);
        return person?inflect(past,word,f,person):past;
      }
    }
    const ending=word.startsWith(base.label)?word.slice(base.label.length):word.match(/(?:[ouüöe]nk|[oeö]k|[aeoö]m|[aeoö]d|n[ae]k|sz|t[eoö]k|[jt]?[áé]k|j?[ae])$/)?.[0];
    return inflect(base,word,f,ending);
  }
  const person=f.match(/Person=(\d)/)?.[1];
  const ending=plural(f)?person==='1'?'mme':person==='2'?'tte':word.match(/v[äa]t$/)?.[0]:person==='1'?'n':person==='2'?'t':undefined;
  const host=ending && word.endsWith(ending)?word.slice(0,-ending.length):word;
  const tense=f.includes('Mood=Cnd')?'isi':f.includes('Tense=Past')?'i':f.includes('Mood=Pot')?'ne':'';
  if(tense && host.endsWith(tense)){
    const stem=inflect(base,host,host===word?f:cleanPerson(f),tense);
    return host===word?stem:inflect(stem,word,f,ending);
  }
  return inflect(base,word,f,ending);
}
const cleanPerson=(features:string)=>features.replace(/ Person=\d Number=\w+/,'');
export function uralicAttachment(id:'fi'|'hu',step:Step,base:Part,explicit:boolean) {
  const {word,edge:{features,from}}=step;
  if(!features || base.label===word || /^(?:olla|van|hyvä)$/.test(base.label) && !word.startsWith(base.label.slice(0,2)))
    return regularAttachment(id,step,base,explicit);
  if(from==='V')return verb(id==='fi',base,word,features);
  return id==='fi'?finnish(base,word,features):hungarian(base,word,features);
}

export function finnishClitic(word:string) {
  const suffix=word.match(/(?:kin|kaan|kään|k[oö]|h[äa]n|p[äa])$/)?.[0];
  if(!suffix)return;
  const host=word.slice(0,-suffix.length);
  if(host.length<3 || suffix!=='kin' && front(host)!==/[äö]/.test(suffix))return;
  return {host,attach:(base:Part)=>{
    const pos=base.info.pos as Category;
    return combine(word,{form:word,pos,features:base.info.features,operation:'cliticisation'},asBase(base),
      part('-'+suffix,{form:suffix,roles:'clitic'}),'attaches',undefined,true);
  }};
}
