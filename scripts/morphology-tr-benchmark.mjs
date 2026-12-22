// Run offline from the repository root with Node 24.
// --check enforces the frozen score targets. --all also exercises the entire
// packed lexicon. --projections repeats every view for every sweep tree.
// External comparisons are separate from the fixed score.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';

const flags=process.argv.slice(2);
const fixture=readFileSync('tests/fixtures/morphology-tr.txt','utf8');
assert.equal(createHash('sha256').update(fixture).digest('hex'),'cf0519f0d287a658b0c5fef131526ad13b34ff3c95c486c8bad1d9a8fc5e5dc6');
function samples(){
  const rows=new Map();
  let group;
  function add(word,path,features=[]){
    assert(!rows.has(word),word);
    rows.set(word,{group,path,features});
  }
  for(const line of fixture.split('\n')){
    if(!line || line.startsWith('#'))continue;
    if(line.startsWith('['))group=line.slice(1,-1);
    else if(line.includes('/')){
      const [tokens,features]=line.split(' | ');
      const [word,...path]=tokens.split(' ');
      add(word,path,features?.split(' '));
    }else for(const word of line.split(' '))add(word);
  }
  for(const [name,n] of Object.entries({derivation:80,inflection:60,mixed:40,ambiguity:20,simple:50,unknown:50})){
    assert.equal([...rows.values()].filter(x=>x.group===name).length,n,name);
  }
  assert.equal(rows.size,300);
  return rows;
}

// Check every binary attachment including the *local* spelling, even
// when an outer suffix later changes an inner stem (e.g. geleceğ-im).
function path(tree){
  const ids=new Map(tree.nodes.map(node=>[node.id,node]));
  const visit=node=>{
    const {form,pos,operation}=node.morph;
    if(!node.children.length)return [form+'/'+pos];
    assert.equal(node.children.length,2,form);
    const [base,affix]=node.children.map(id=>ids.get(id));
    const a=base.morph,b=affix.morph;
    assert(a.roles.includes('base'),form);
    assert.equal(b.links.length,1);
    assert.equal(b.links[0].target,base.id);
    assert.equal(b.links[0].relation,'attaches');
    assert(['derivation','inflection','zero inflection'].includes(operation));
    if(operation!=='derivation')assert.equal(pos,a.pos);
    const parts=visit(base);
    if(operation==='zero inflection'){
      assert.equal(b.form,'∅');
      assert.equal(a.form,form);
    }else{
      assert.equal(b.roles,'suffix');
      assert.equal((a.surface??a.form)+(b.surface??b.form),form,form);
      parts.push(b.form+'/'+pos);
    }
    return parts;
  };
  return visit(ids.get(tree.root));
}

const v=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom'});
try{
  const load=file=>v.ssrLoadModule('/src/'+file+'.ts');
  const [{analyzeWord},{wordLanguage},{convertTheory},{morphologyFrameworks,theoryPresets},{diagnose},{treeDiagramSchema},
    {createTurkishIndex}]=await Promise.all(['shared/morphology','data/treeAnalyzers','shared/theory-conversion',
      'shared/tree-theory','shared/tree-validation','shared/tree-diagram','shared/morphology-tr-index'].map(load));
  const index=createTurkishIndex(JSON.parse(readFileSync('content/morphology-tr.json','utf8')));
  const read=(word,convention='standard',language='tr')=>analyzeWord(word,{language,convention});
  const checked={trees:0,projections:0};
  function verify(tree,word,project){
    assert.equal(tree.analysis.original,word);
    assert.equal(tree.nodes[0].morph.form,word);
    const invalid=view=>diagnose(view).filter(e=>e.kind!=='interpretation'||e.code==='surface-alternation');
    assert.deepEqual(invalid(tree),[],word);
    const parts=path(tree);
    checked.trees++;
    if(project)for(const framework of morphologyFrameworks){
      const view=convertTheory(tree,{mode:'morphology',framework});
      const copy=treeDiagramSchema.parse(JSON.parse(JSON.stringify(view)));
      assert.deepEqual(invalid(copy),[],word+' '+framework);
      assert.equal(copy.analysis.original,word);
      assert.equal(JSON.stringify(convertTheory(copy,theoryPresets.traditional).nodes),JSON.stringify(tree.nodes),word+' '+framework);
      checked.projections++;
    }
    return parts;
  }

  const stats={},misses=[];
  for(const [word,{group,path:expected,features}] of samples()){
    const totals=stats[group]??={n:0,analyzed:0,baseListed:0,segments:0,first:0,any:0,autoTr:0,autoFirst:0,autoAny:0,split:0};
    totals.n++;
    const trees=read(word);
    const standard=trees.map(t=>verify(t,word,true));
    for(const t of read(word,'zero'))verify(t,word,true);
    if(trees[0].analysis.reading)totals.analyzed++;
    if(trees[0].nodes.length>1)totals.split++;
    const language=(await wordLanguage('auto',word,'standard')).language;
    const auto=read(word,'standard','auto');
    if(language==='tr')totals.autoTr++;
    assert.equal(auto[0].analysis.language,language,word);
    if(!expected)continue;
    const [stem,pos]=expected[0].split('/');
    if(index.words.get(stem)?.some(item=>item.pos===pos))totals.baseListed++;
    const bare=parts=>parts.map(s=>s.split('/')[0]).join(' ');
    const correct=(tree,parts)=>parts.join(' ')===expected.join(' ') &&
      features.every(f=>(tree.nodes[0].morph.features??'').split(' ').includes(f));
    const rank=trees.findIndex((t,i)=>correct(t,standard[i]));
    if(bare(standard[0])===bare(expected))totals.segments++;
    if(rank===0)totals.first++;
    if(rank>=0)totals.any++;
    if(language==='tr'){
      assert.deepEqual(auto.map(t=>t.nodes),trees.map(t=>t.nodes),word);
      if(rank===0)totals.autoFirst++;
      if(rank>=0)totals.autoAny++;
    }
    if(rank!==0 || language!=='tr')misses.push({word,language,rank:rank<0?null:rank+1,first:standard[0]});
  }
  const complex=Object.values(stats).slice(0,4);
  const sum=field=>complex.reduce((total,row)=>total+row[field],0);
  const score={first:sum('first'),any:sum('any'),autoFirst:sum('autoFirst'),autoAny:sum('autoAny'),split:stats.simple.split+stats.unknown.split};
  console.log(JSON.stringify({stats,score,checked}));
  if(flags.includes('--verbose'))console.log(JSON.stringify({misses}));
  if(flags.includes('--all') || flags.includes('--projections')){
    const counts={};
    function check(word,kind,convention){
      counts[kind]=(counts[kind]??0)+1;
      const trees=read(word,convention);
      assert(trees[0].analysis.reading,word);
      assert(trees.length<=6 && new Set(trees.map(t=>t.analysis.reading)).size===trees.length,word);
      for(const tree of trees)verify(tree,word,flags.includes('--projections') || counts[kind]%137===0);
    }
    // Independent surface generators, one plural-possessive-ablative,
    // one witnessed past-plural and one locative per applicable stem.
    const last=word=>word.match(/[aeıioöuüâîû](?=[^aeıioöuüâîû]*$)/)?.[0];
    const loc=word=>/[fstkçşhp]$/.test(word)?'t':'d';
    for(const convention of ['standard','zero']){
      for(const [word,lexemes] of index.words){
        check(word,'base',convention);
        for(const {pos,flags} of lexemes){
          const front=flags.includes('front')||/[eiöüî]/.test(last(word));
          if(pos==='N')check(word+(front?'lerimizden':'larımızdan'),'nominal',convention);
          if(pos==='V'){
            const round=/[oöuüû]/.test(last(word));
            check(word+loc(word)+(round?(front?'ü':'u'):(front?'i':'ı'))+'k','past',convention);
          }
        }
      }
      for(const word of index.names.keys())check(word+"'"+loc(word)+(/[eiöüî]/.test(last(word))?'e':'a'),'proper',convention);
    }
    console.log(JSON.stringify({counts,checked}));
  }
  if(flags.includes('--check'))assert(score.first>=170 && score.any>=190 && score.split<=3,JSON.stringify(score));
}finally{await v.close()}
