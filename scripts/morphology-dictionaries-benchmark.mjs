// Node 24 from the project root. Optional --check, --verbose, --session,
// --context (synthetic language cues), --index (walk all words), --projections (project every indexed tree).
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import hashes from '../tests/fixtures/morphology-hashes.json' with {type:'json'};

const args=process.argv.slice(2);
const subset=args.filter(x=>!x.startsWith('--'));
const v=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom'});
const load=file=>v.ssrLoadModule('/src/'+file+'.ts');
const [{analyzeWord},{wordLanguage,createTreeAnalyzerSession},{createTreeAnalysis},{morphologyFrameworks,theoryPresets},
  {convertTheory},{treeDiagramSchema},{diagnose},{lexicalIndex}]=await Promise.all(['shared/morphology','data/treeAnalyzers',
    'data/treeAnalysis','shared/tree-theory','shared/theory-conversion','shared/tree-diagram','shared/tree-validation','shared/morphology-dictionary'].map(load));
const session=createTreeAnalyzerSession(createTreeAnalysis());
const normal=t=>JSON.parse(JSON.stringify(t));
const regions={tl:'tl-PH',sw:'sw-KE',zh:'zh-Hant-TW',ja:'ja-JP',ko:'ko-KR',hi:'hi-IN',ta:'ta-IN',
  fa:'fa-IR',ur:'ur-PK',ar:'ar-SA',he:'he-IL',vi:'vi-VN',th:'th-TH'};

// Neutral carrier frames exercise routing, not natural sentence comprehension.
const frames={tl:'Ang salita ay “#”.',sw:'Neno la Kiswahili ni “#”.',zh:'这个词是“#”。',ja:'これは「#」という言葉です。',
  ko:'이 단어는 “#”입니다.',hi:'यह शब्द है “#”।',ta:'இந்த சொல் “#”.',ur:'یہ لفظ ہے “#”۔',fa:'این کلمه «#» است.',
  ar:'هذه كلمة «#».',he:'המילה היא ״#״.',vi:'Tôi viết từ “#”.',th:'คำนี้คือ “#”'};

function validate(tree,source,stats,project) {
  const byId=new Map(tree.nodes.map(n=>[n.id,n]));
  assert.equal(tree.analysis.original,source);
  assert.equal(byId.get(tree.root).morph.form.normalize('NFC'),source.normalize('NFC'),source);
  function visit(id,other){
    const {children,morph:m}=byId.get(id);
    const {form,pos,roles,links=[]}=m;
    for(const {target,relation,range} of links){
      assert.equal(target,other,form);
      if(['copies','inside','around','interleaves'].includes(relation))assert(range,form);
      const host=byId.get(target).morph;
      if(relation==='inside')assert.equal(range.split('|').join(''),host.form,source);
      if(relation==='around')assert.equal(range.split('|').join('-…-'),form,source);
      if(relation==='interleaves')assert(range.startsWith(form+' ↔ '),source);
      if(relation==='copies')assert(range===host.form||range==='initial '+form,source);
    }
    if(!children.length){
      if(['prefix','suffix','infix','clitic','zero','copy','pattern','circumfix'].includes(roles)){
        assert.equal(links.length,1,form);
        const relation={copy:'copies',infix:'inside',pattern:'interleaves',circumfix:'around'}[roles]??'attaches';
        assert.equal(links[0].relation,relation,form);
        return {prefix:form+'-',suffix:'-'+form,infix:'<'+form+'>',clitic:'='+form,copy:'*'+form,
          zero:'∅',pattern:'@'+form,circumfix:'&'+form}[roles];
      }
      return (pos||'?')+':'+form;
    }
    assert(children.length<=2,form);
    const [a,b]=children;
    if(b && ['derivation','inflection','compound','cliticisation'].includes(m.operation)){
      const actual=children.map(child=>{
        const info=byId.get(child).morph;
        return info.surface??info.form;
      }).join('');
      assert.equal(actual.normalize('NFC'),form.normalize('NFC'),source+' at '+form);
    }
    return (pos||'?')+'('+visit(a,b)+(b?','+visit(b,a):'')+')';
  }
  const shape=visit(tree.root);
  const invalid=view=>diagnose(view).filter(issue=>issue.kind!=='interpretation'||issue.code==='surface-alternation');
  assert.deepEqual(invalid(tree),[],source+' '+shape);
  stats.trees++;
  if(project)for(const framework of morphologyFrameworks){
    const result=convertTheory(tree,{mode:'morphology',framework});
    const decoded=treeDiagramSchema.parse(normal(result));
    assert.deepEqual(invalid(decoded),[],source+' '+framework);
    assert.equal(decoded.analysis.original,source);
    assert.equal(JSON.stringify(convertTheory(decoded,theoryPresets.traditional).nodes),JSON.stringify(tree.nodes),source+' '+framework);
    stats.views++;
  }
  return shape;
}

function audit(trees,source,stats,project){
  assert(trees.length>=1 && trees.length<=6);
  assert.equal(new Set(trees.map(t=>t.analysis.reading)).size,trees.length,source);
  return trees.map(tree=>validate(tree,source,stats,project));
}
async function compare(word,language,convention,stats){
  const plan=await session.morphology(language,word,{convention});
  assert(plan.run,language+' '+word);
  const actual=await plan.run(new AbortController().signal);
  const sync=analyzeWord(word,{language,convention});
  assert.deepEqual(normal(actual),normal(sync),language+' '+word);
  stats.calls++;
}
try{
  for(const code of subset.length?subset:Object.keys(hashes)){
    const fixture=readFileSync('tests/fixtures/morphology-'+code+'.txt','utf8');
    assert.equal(createHash('sha256').update(fixture).digest('hex'),hashes[code]);
    const set=new Set(),groups={},errors=[],misrouted=[],splits=[];
    const stats={trees:0,views:0,calls:0};
    const inContext={language:0,first:0,top6:0,manualFirstMissed:0};
    const contextMisses=[];
    const result={complex:0,first:0,top6:0,auto:0,autoFirst:0,autoTop6:0,controls:0,split:0};
    for(const line of fixture.trimEnd().split('\n')){
      if(!line||line[0]==='#')continue;
      const [group,word,expected,features='']=line.split('\t');
      assert(!set.has(word),word);
      set.add(word);
      const part=groups[group]??={n:0,first:0,top6:0,auto:0,split:0};
      part.n++;
      const read=(convention,language=code)=>analyzeWord(word,{language,convention});
      const trees=read('standard');
      const shapes=audit(trees,word,stats,true);
      audit(read('zero'),word,stats,true);
      if(args.includes('--session'))for(const convention of ['standard','zero']){
        for(const language of [code,regions[code],'auto'])await compare(word,language,convention,stats);
      }
      if(!expected){
        result.controls++;
        if(trees[0].nodes.length>1){splits.push({word,shape:shapes[0]});part.split++;result.split++;}
        continue;
      }
      const hit=(t,shape)=>shape===expected && (!features||
        features.split(' ').every(f=>(t.nodes[0].morph.features??'').split(' ').includes(f)));
      const rank=trees.findIndex((t,i)=>hit(t,shapes[i]));
      result.complex++;
      if(rank===0){result.first++;part.first++;}
      if(rank>=0){result.top6++;part.top6++;}
      if(rank!==0)errors.push({word,rank,expected,features,actual:shapes,got:trees.map(t=>t.nodes[0].morph.features)});
      if(args.includes('--context')){
        const context=frames[code].replace('#',word);
        const plan=await session.morphology('auto',word,{convention:'standard',context});
        const {language}=plan.resolved;
        const contextual=await plan.run(new AbortController().signal);
        const sync=analyzeWord(word,{language:'auto',convention:'standard',context});
        assert.deepEqual(normal(contextual),normal(sync),code+' '+word+' in context');
        stats.calls++;
        if(language===code){
          inContext.language++;
          const current=contextual.findIndex(tree=>hit(tree,validate(tree,word,stats,false)));
          if(current===0)inContext.first++;
          if(current>=0)inContext.top6++;
        }else{
          if(rank===0)inContext.manualFirstMissed++;
          contextMisses.push({word,language});
        }
      }
      const {language}=await wordLanguage('auto',word,'standard');
      if(language===code){
        result.auto++;part.auto++;
        assert.deepEqual(normal(read('standard','auto').map(t=>t.nodes)),normal(trees.map(t=>t.nodes)),word);
        if(rank===0)result.autoFirst++;
        if(rank>=0)result.autoTop6++;
      }else misrouted.push({word,language,rank});
    }
    assert.equal(result.complex,200);
    assert.equal(result.controls,100);
    assert.equal(groups.simple.n,50);
    assert.equal(groups.challenge.n,50);
    result.manualFirstMissed=misrouted.filter(x=>x.rank===0).length;
    console.log(JSON.stringify({code,result,stats,groups,...args.includes('--context')&&{inContext},
      ...args.includes('--verbose')&&{errors,misrouted,splits,contextMisses}}));
    if(args.includes('--check') && (result.first<170||result.top6<190||result.split>3))process.exitCode=1;
    if(args.includes('--index')||args.includes('--projections')){
      const pack=JSON.parse(readFileSync('content/morphology-'+code+'.json','utf8'));
      const {words,records}=lexicalIndex(code,pack);
      const index={forms:0,trees:0,views:0,complex:0,unknown:0};
      for(const word of new Set([...words.keys(),...records.keys()])){
        if(word.startsWith('#'))continue;
        index.forms++;
        for(const convention of ['standard','zero']){
          const trees=analyzeWord(word,{language:code,convention});
          if(trees.some(tree=>tree.nodes.length>1))index.complex++;
          if(!trees[0].analysis.reading)index.unknown++;
          audit(trees,word,index,args.includes('--projections')||index.forms%113===0);
        }
      }
      console.log(JSON.stringify({code,index}));
    }
  }
}finally{session.dispose();await v.close()}
