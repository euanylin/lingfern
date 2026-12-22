// Independent local comparisons only. See docs/tree-analyzers.md.
// Neither the packages nor the evaluation corpora are used to build a pack.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createServer} from 'vite';

const [directory,reference]=process.argv.slice(2);
assert(directory,'Supply a local folder of pinned test data');
const checksums={
  tur:'4ae44f4b039c344f7078d8073b968b0d67133d1e9d7e653ce8aba5ed24387957',
  'tr_boun-ud-dev.conllu':'b3531bb26337b3ef258796e6948d2c3469e71704613b9373cd87f341409e2d8d',
  'tr_boun-ud-test.conllu':'c7f234f6a7c1b7025f8cab9025239286836e971b653fb1dd3f266a84ac74dbeb',
};
const fold=s=>s.normalize('NFC').toLocaleLowerCase('tr');
const clean=s=>fold(s).replace(/['’]/gu,'');
const words=new Map();
const counts={};
function add(word,entry){
  if(!words.has(word))words.set(word,[]);
  if(entry)words.get(word).push(entry);
}
function lines(file){
  const raw=readFileSync(join(directory,file));
  assert.equal(createHash('sha256').update(raw).digest('hex'),checksums[file]);
  return raw.toString('utf8').trimEnd().split(/\r?\n/);
}
const tagMap={N:'N',V:'V',ADJ:'Adj',NOUN:'N',PROPN:'N',VERB:'V',ADV:'Adv',PRON:'Pron'};
function count(name){counts[name]=(counts[name]??0)+1}

for(const row of lines('tur')){
  const [base,word,tags]=row.split('\t');
  if(!word)continue;
  count('allUniMorph');
  if(/\s/.test(word)){count('multiword');continue}
  count('single');
  if(!/^[a-zğşüçöıİâîû]+$/iu.test(word))count('otherSpelling');
  const fields=tags.split(';');
  const pos=tagMap[fields[0]];
  const lemma=pos==='V'?fold(base).replace(/m[ae]k$/,''):fold(base);
  add(word,{set:'UniMorph',lemma,pos,fields});
}
const unique=words.size;
for(const split of ['dev','test']){
  for(const line of lines('tr_boun-ud-'+split+'.conllu')){
    const [id,word,base,tag,,fields]=line.split('\t');
    if(!/^\d+$/.test(id))continue;
    count(split+'Tokens');
    if(!Object.hasOwn(tagMap,tag))continue;
    count(split+'SupportedPOS');
    if(!/^[a-zğşüçöıİâîû]+(?:['’][a-zğşüçöıİâîû]+)?$/iu.test(word))count(split+'OtherSpelling');
    add(word,{set:split,lemma:fold(base),pos:tagMap[tag],fields:fields.split('|')});
  }
}
let section;
for(const line of readFileSync('tests/fixtures/morphology-tr.txt','utf8').trim().split('\n')){
  if(!line || line.startsWith('#'))continue;
  if(line.startsWith('[')){section=line.slice(1,-1);continue}
  for(const word of line.includes('/')?[line.split(' ')[0]]:line.split(' ')){
    add(word,{set:'fixed',pos:section,fields:[]});
  }
}
if(reference==='--words'){
  process.stdout.write([...words.keys()].sort().join('\n')+'\n');
  process.exit(0);
}

// Match the lemma at a correctly typed node. A lexical lemma can itself
// be the product of several derivations. Measure terminal cuts separately.
function describe(tree){
  const parsed=!!tree.analysis.reading;
  const lemmas=new Set();
  const features=Object.fromEntries((tree.nodes[0].morph.features??'').split(' ').map(f=>f.split('=')));
  const cuts=[];
  if(parsed){
    for(const node of tree.nodes){
      if(node.morph.pos)lemmas.add(fold(node.morph.form)+'/'+node.morph.pos);
      if(node.children.length){
        const base=tree.nodes.find(n=>n.id===node.children[0]).morph;
        cuts.unshift(clean(base.surface??base.form).length);
      }
    }
  }
  return {parsed,lemmas,features,cuts:cuts.join(',')};
}
function matches({pos,fields},form){
  const f=form.features;
  const has=x=>fields.includes(x);
  const number=has('PL')?'Plur':'Sing';
  if(pos==='N' && !fields.some(x=>x.startsWith('ARGNO'))){
    const name=fields.find(x=>['ACC','GEN','DAT','LOC','NOM','ABL'].includes(x));
    const ps=fields.find(x=>x.startsWith('PSS'));
    if(name && (f.Case??'Nom').toUpperCase()!==name)return false;
    if((f.Number??'Sing')!==number || !!ps!==!!f['Person[psor]'])return false;
    if(ps && (f['Person[psor]']!==ps[3] || f['Number[psor]']!==(ps[4]==='P'?'Plur':'Sing')))return false;
    return !f.Cop && !f.Person;
  }
  if(has('NFIN'))return f.VerbForm==='Inf';
  const arg=fields.find(x=>x.startsWith('ARGNO'));
  const person=arg?.[5]??fields.find(x=>/^[123]$/.test(x));
  const agreement=arg?(arg[6]==='P'?'Plur':'Sing'):number;
  if(person && ((f['Person[cop]']??f.Person)!==person || (f['Number[cop]']??f.Number)!==agreement))return false;
  if(has('NEG')!==(f.Polarity==='Neg'))return false;
  if(has('PROG') && f.Aspect!=='Prog' || has('HAB') && f.Aspect!=='Hab')return false;
  if(has('INFR') && f.Evident!=='Nfh' || has('OBLIG') && f.Mood!=='Nec' || has('IMP') && f.Mood!=='Imp')return false;
  if(has('FUT') && f.Tense!=='Fut' || has('PST') && !has('OBLIG') && f.Tense!=='Past')return false;
  return true;
}

function referenceCuts(word,entries){
  const result=new Set();
  for(const entry of entries){
    if(!entry)continue;
    const pieces=entry.split('|')[1].split(' ');
    let end=0;
    const offsets=pieces.map(s=>end+=clean(s).length);
    if(offsets.pop()===clean(word).length)result.add(offsets.join(','));
  }
  return result;
}
const oracle=new Map();
if(reference){
  for(const row of readFileSync(reference,'utf8').trimEnd().split('\n')){
    const [word,...entries]=row.split('\t');
    assert(words.has(word) && !oracle.has(word),word);
    oracle.set(word,referenceCuts(word,entries));
  }
  assert.equal(oracle.size,words.size);
}
const metrics={},boundary={},examples={};
const v=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom'});
try{
  const {analyze}=await v.ssrLoadModule('/src/shared/morphology-tr.ts');
  const {diagnose}=await v.ssrLoadModule('/src/shared/tree-validation.ts');
  for(const [word,rows] of words){
    // Keep malformed tokens in the denominator. Rejecting punctuation
    // that is not legal single-word input counts as a non-analysis.
    let trees=[];
    try{trees=analyze(word)}
    catch(error){
      if(error.message!=='MORPH_INPUT')throw error;
      count('invalidInput');
    }
    const forms=trees.length?trees.map(describe):[{parsed:false,lemmas:new Set(),features:{},cuts:''}];
    for(const tree of trees){
      const errors=diagnose(tree).filter(x=>x.kind!=='interpretation'||x.code==='surface-alternation');
      assert.deepEqual(errors,[],word);
      count('trees');
    }
    const ref=oracle.get(word);
    const sets=new Set();
    for(const row of rows){
      const set=row.set==='fixed'?(['unknown','simple'].includes(row.pos)?'controls':'complex'):row.set;
      sets.add(set);
      if(row.set==='fixed')continue;
      const key=set+'-'+row.pos;
      const s=metrics[key]??={n:0,analyzed:0,lemma1:0,lemmaAny:0};
      const lemma=row.lemma+'/'+row.pos;
      s.n++;
      if(forms[0].parsed)s.analyzed++;
      if(forms[0].lemmas.has(lemma))s.lemma1++;
      if(forms.some(t=>t.lemmas.has(lemma)))s.lemmaAny++;
      if(set==='UniMorph'){
        const i=forms.findIndex(t=>t.lemmas.has(lemma) && matches(row,t));
        s.feature1=(s.feature1??0)+Number(i===0);
        s.featureAny=(s.featureAny??0)+Number(i>=0);
      }
    }
    if(ref)for(const set of sets){
      const s=boundary[set]??={n:0,analyzed:0,comparable:0,first:0,any:0};
      s.n++;
      if(forms[0].parsed)s.analyzed++;
      if(!ref.size)continue;
      s.comparable++;
      const i=forms.findIndex(t=>t.parsed && ref.has(t.cuts));
      if(i===0)s.first++;
      if(i>=0)s.any++;
      if(i!==0 && (examples[set]??=[]).length<6)examples[set].push([word,forms[0].cuts,[...ref],i+1]);
    }
  }
  console.log(JSON.stringify({counts,unique,words:words.size,metrics,boundary,examples}));
}finally{await v.close()}
