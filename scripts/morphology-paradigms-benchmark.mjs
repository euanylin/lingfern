// Offline structural, lexical and held-out segmentation checks. The
// compiler never imports this module or reads these evaluation files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {createServer} from 'vite';
import {checkTree,evaluate} from './morphology-checks.mjs';
import sources from './morphology-paradigms-sources.json' with {type:'json'};

const args=process.argv.slice(2);
const languages=['de','ru','pl','hu','fi'];
const selected=args.filter(s=>languages.includes(s));
const file=args.find(s=>!s.startsWith('--')&&!languages.includes(s));
assert(args.filter(s=>s.startsWith('--')).every(x=>['--check','--evaluation','--review','--verbose','--index','--projections'].includes(x)));
if(file)assert(selected.length===1,'Specify one language for an external comparison');

// Independent of our tag converter. Compare the overlapping fields in
// two other noun tables, including words missing from the compiled pack.
function compareNouns(id,index,data){
  const fields={SG:'Number=Sing',PL:'Number=Plur',NOM:'Case=Nom',ACC:'Case=Acc',DAT:'Case=Dat',
    GEN:'Case=Gen',INS:'Case=Ins',ESS:'Case=Loc',VOC:'Case=Voc'};
  const letters=id==='de'?/^[a-zäöüß]{1,48}$/:/^[a-ząćęłńóśźż]{1,48}$/;
  const counts={id,total:0,lemma:0,spelling:0,caseNumber:0};
  const seen=new Set();
  for(const line of data.split('\n')){
    const [lemma,surface,tags]=line.trim().split('\t');
    if(!/^N[;|]/.test(tags))continue;
    const base=id==='de'?lemma.toLowerCase():lemma,word=id==='de'?surface.toLowerCase():surface;
    const bundle=tags.split(/[;|]/).map(tag=>fields[tag]).filter(Boolean).sort();
    if(!letters.test(base) || !letters.test(word) || bundle.length!==2 ||
      !bundle[0].startsWith('Case=') || !bundle[1].startsWith('Number='))continue;
    const key=[base,word,...bundle].join(' ');
    if(seen.has(key))continue;
    seen.add(key);
    counts.total++;
    if(!index.has(base,'N'))continue;
    counts.lemma++;
    const matches=[...index.cells(word,'N')].filter(c=>c.base===base);
    if(matches.length)counts.spelling++;
    if(matches.some(c=>bundle.every(f=>c.features.split(' ').includes(f))))counts.caseNumber++;
  }
  console.log('Dictionary overlap only',JSON.stringify(counts));
}

async function external(id,analyze,load){
  const name=basename(file);
  const nouns=id==='de' && name==='deu.inflectional.v1.tsv' || id==='pl' && name==='pol';
  assert(nouns || (id==='ru' && name.startsWith('rus.') || id==='hu' && name.startsWith('hun.')) && /word\.(?:dev|test\.gold)\.tsv$/.test(name));
  const data=readFileSync(file);
  assert.equal(createHash('sha256').update(data).digest('hex'),sources[name].sha256);
  if(nouns){
    const {createWordIndex}=await load('morphology-paradigms');
    const pack=JSON.parse(readFileSync('content/morphology-'+id+'.json','utf8'));
    return compareNouns(id,createWordIndex(id,pack),data.toString('utf8').normalize('NFC'));
  }
  const counts={id,total:0,first:0,any:0,unknown:0};
  for(const line of data.toString('utf8').trimEnd().split('\n')){
    const [word,gold]=line.split('\t');
    if(!(id==='ru'?/^[а-яё]+$/:/^[a-záéíóöőúüű]+$/).test(word))continue;
    const trees=analyze(word);
    const leaves=trees.map(t=>t.nodes.filter(n=>!n.children.length).map(n=>n.label.replace(/^-|-$/g,'')).join(' @@'));
    counts.total++;
    counts.first+=Number(leaves[0]===gold);
    counts.any+=Number(leaves.includes(gold));
    counts.unknown+=Number(!trees[0].analysis.reading);
  }
  console.log('Leaf sequences only. No evidence of POS, hierarchy or independent sources.',counts);
}

export function vocabulary(data){
  const words=new Set();
  const rules=data.rules.map(row=>row.split('\t'));
  for(const row of data.patterns) {
    const [key,list]=row.split('\t');
    const family=key.split(' ').slice(1).map(index=>rules[parseInt(index,36)]);
    for(const base of list.split(' ')){
      words.add(base);
      for(const [drop,add] of family) {
        assert(base.endsWith(drop),base);
        words.add(base.slice(0,base.length-drop.length)+add);
      }
    }
  }
  for(const pair of data.compounds)words.add(pair.split(' ')[0]);
  return words;
}

async function sweep(id,analyze,load) {
  const {unpack}=await load('morphology-paradigms');
  const data=unpack(id,JSON.parse(readFileSync('content/morphology-'+id+'.json','utf8')));
  const projections=args.includes('--projections');
  const [{morphologyFrameworks,theoryPresets},{convertTheory},{diagnose},{treeDiagramSchema}]=
    await Promise.all(['tree-theory','theory-conversion','tree-validation','tree-diagram'].map(load));
  const all=vocabulary(data);
  const stats={id,words:0,trees:0,unknown:0,single:0,zero:0,projections:0};
  let i=0;
  const sample=new Set(data.compounds.map(pair=>pair.split(' ')[0]));
  for(const word of all){
    if(projections && ++i%619!==0 && !sample.has(word))continue;
    const convention=projections && stats.words%2===0?'zero':'standard';
    const results=analyze(word,{language:id,convention});
    assert(results.length && results.length<=6,word);
    assert.equal(new Set(results.map(t=>t.analysis.reading)).size,results.length,word);
    stats.words++;
    if(!results[0].analysis.reading)stats.unknown++;
    if(results[0].nodes.length===1)stats.single++;
    for(const tree of results) {
      stats.trees++;
      checkTree(word,tree);
      if(!projections)continue;
      if(tree.nodes.some(n=>n.morph.roles==='zero'))stats.zero++;
      for(const framework of morphologyFrameworks){
        const output=convertTheory(tree,{mode:'morphology',framework});
        assert.deepEqual(diagnose(output).filter(x=>x.kind==='constraint'||x.kind==='data'),[],word+' '+framework);
        assert.equal(output.nodes[0].morph.form,word);
        const restored=convertTheory(treeDiagramSchema.parse(JSON.parse(JSON.stringify(output))),theoryPresets.traditional);
        assert.deepEqual(JSON.parse(JSON.stringify(restored.nodes)),JSON.parse(JSON.stringify(tree.nodes)));
        stats.projections++;
      }
    }
  }
  console.log(JSON.stringify(stats));
  assert.equal(stats.unknown,0,'Entries with no readings');
}

if(import.meta.main){
  const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
  try{
    const load=name=>server.ssrLoadModule('/src/shared/'+name+'.ts');
    const {wordLanguage}=await server.ssrLoadModule('/src/data/treeAnalyzers.ts');
    for(const id of selected.length?selected:languages){
      const {analyze}=await load('morphology-'+id);
      if(file)await external(id,analyze,load);
      else if(args.includes('--index') || args.includes('--projections'))await sweep(id,analyze,load);
      else await evaluate(id,analyze,wordLanguage,args);
    }
  }finally{await server.close()}
}
