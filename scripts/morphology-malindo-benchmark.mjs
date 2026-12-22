// Run at the repository root with Node 24. No network or real learning data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createServer} from 'vite';
import sources from './morphology-malindo-sources.json' with {type:'json'};

const flags=process.argv.slice(2);
const external=flags.find(s=>!s.startsWith('--'));
const languages=['id','ms'];
const pack=JSON.parse(readFileSync('content/morphology-malindo.json','utf8'));
function samples(language){
  const words=new Map();
  let section;
  const add=(word,oracle)=>{
    assert(!words.has(word),word);
    words.set(word,oracle);
  };
  for(const line of readFileSync('tests/fixtures/morphology-malindo.txt','utf8').split('\n')){
    if(!line || line.startsWith('#'))continue;
    if(line.startsWith('[')){
      const [group,set]=line.slice(1,-1).split(' ').toReversed();
      section=group==='common'||group===language?set??'complex':null;
    }else if(section==='complex'){
      const tokens=line.split(' '),features=[];
      while(tokens.at(-1).includes('=') && !tokens.at(-1).startsWith('='))features.unshift(tokens.pop());
      assert(tokens.length>=3 && tokens.length%2===1,line);
      add(tokens.at(-1).split('/')[0],{section,tokens,features});
    }else if(section){
      for(const word of line.split(' '))add(word,{section});
    }
  }
  for(const name of ['complex','simple','unknown'])assert.equal([...words.values()].filter(row=>row.section===name).length,name==='complex'?200:50);
  return words;
}

function path(tree){
  const [top]=tree.nodes;
  const byId=new Map(tree.nodes.map(node=>[node.id,node]));
  const walk=node=>{
    const label=node.morph.form+'/'+(node.morph.pos??'?');
    if(!node.children.length)return [label];
    assert.equal(node.children.length,2,node.label);
    const children=node.children.map(id=>byId.get(id));
    const affix=children.find(n=>n.morph.links?.length);
    assert(affix,node.label);
    const base=children.find(n=>n!==affix);
    assert(base.morph.roles.includes('base'),node.label);
    const [link]=affix.morph.links;
    assert.equal(link.target,base.id);
    const value=n=>n.morph.surface??n.morph.form;
    let mark=affix.label;
    if(affix.morph.roles==='circumfix'){
      assert.equal(link.relation,'around');
      assert.equal(link.range,'|'+value(base));
      assert.equal(value(affix).replace('-…-',value(base)),node.morph.form);
      mark=mark.replace('-…-','--');
    }else{
      assert.equal(children.map(value).join(''),node.morph.form);
      if(affix.morph.roles==='copy'){
        assert.equal(link.relation,'copies');
        mark=link.range==='full'?'R':link.range==='rhyming'?'R-echo':'R-part';
        if(mark==='R')assert.equal(affix.morph.form,base.morph.form);
      }else if(affix.morph.roles==='co-member'){
        assert.equal(link.relation,'coordinates');
      }else if(affix.morph.roles==='negator'){
        assert.equal(link.relation,'negates');
      }else{
        assert.equal(link.relation,'attaches');
        if(affix.morph.roles==='clitic')mark='='+affix.morph.form;
        else assert.equal(affix.morph.roles,affix===children[0]?'prefix':'suffix');
      }
    }
    return [...walk(base),mark,label];
  };
  return walk(top);
}

function matches(tree,expected) {
  const steps=path(tree);
  return steps.length===expected.tokens.length && expected.tokens.every((token,i)=>
    token===steps[i] || i===0 && token===steps[i].split('/')[0]) &&
    expected.features.every(feature=>tree.nodes[0].morph.features?.split(' ').includes(feature));
}

async function evaluate(language,analyze,wordLanguage) {
  const {createMalindoIndex}=await server.ssrLoadModule('/src/shared/morphology-malindo-index.ts');
  const index=createMalindoIndex(pack);
  const stats={language,listed:0,segmented:0,first:0,any:0,noTree:0,autoLanguage:0,autoFirst:0,autoShared:0,
    correctButOtherLabel:0,correctButWrongAutoTree:0,uncertain:0,simpleFalse:0,unknownFalse:0};
  for(const [word,oracle] of samples(language)){
    const results=analyze(word,{language,convention:'standard'});
    const best=results[0];
    if(oracle.section!=='complex'){
      if(best.nodes.length>1){
        stats[oracle.section+'False']++;
        if(flags.includes('--verbose'))console.log(language,oracle.section,word,path(best).join(' '));
      }
      continue;
    }
    if(index.get(word)?.some(row=>Number(row[0])&(language==='id'?1:2)))stats.listed++;
    const steps=path(best);
    // Check the segmentation separately from exact hierarchy, class and features.
    const signature=tokens=>[tokens[0].split('/')[0],...tokens.filter((_,i)=>i%2).sort()].join(' ');
    stats.segmented+=Number(signature(steps)===signature(oracle.tokens));
    const first=matches(best,oracle);
    stats.first+=Number(first);
    stats.any+=Number(results.some(item=>matches(item,oracle)));
    stats.noTree+=Number(best.nodes.length===1);
    stats.uncertain+=Number(best.analysis.uncertain);
    const auto=await wordLanguage('auto',word,'standard');
    const guessed=analyze(word,{language:'auto',convention:'standard'})[0];
    assert.equal(guessed.analysis.language,auto.language,word);
    stats.autoLanguage+=Number(auto.language===language);
    const same=languages.includes(auto.language) && matches(guessed,oracle);
    stats.autoFirst+=Number(same);
    stats.correctButOtherLabel+=Number(first && auto.language!==language);
    stats.correctButWrongAutoTree+=Number(first && !same);
    stats.autoShared+=Number(auto.language!==language && languages.includes(auto.language) && same);
    if(!first && flags.includes('--verbose'))console.log(language,oracle.tokens.join(' '),'->',path(best).join(' '));
  }
  console.log(JSON.stringify(stats));
  if(flags.includes('--check')){
    assert(stats.first>=170 && stats.any>=190 && stats.simpleFalse+stats.unknownFalse<=3,language);
  }
}

async function sweep(language,analyze,load){
  const [{createMalindoIndex},{morphologyFrameworks,theoryPresets},{convertTheory},{diagnose},{treeDiagramSchema}]=await Promise.all(
    ['morphology-malindo-index','tree-theory','theory-conversion','tree-validation','tree-diagram'].map(load));
  const {malindoLanguage}=await server.ssrLoadModule('/src/data/treeAnalyzers/malindo.ts');
  const stats={language,words:0,complex:0,candidates:0,checks:0,projections:0};
  const bit=language==='id'?1:2;
  for(const [word,entries] of createMalindoIndex(pack)){
    if(!entries.some(row=>Number(row[0])&bit))continue;
    stats.words++;
    for(const convention of ['standard','zero']){
      const items=analyze(word,{language,convention});
      assert(items.length && items.length<=6,word);
      assert.equal(new Set(items.map(item=>item.analysis.reading)).size,items.length);
      if(convention==='standard'){
        stats.complex+=Number(items[0].nodes.length>1);
        stats.candidates+=items.length;
        // The browser's cheap routing filter must not hide a complex form.
        if(items.some(tree=>tree.nodes.length>1))assert(await malindoLanguage(word),word);
      }
      for(const tree of items){
        assert.equal(tree.analysis.original,word);
        assert(tree.analysis.reading,word);
        assert.equal(tree.nodes[0].morph.form,word);
        path(tree);
        stats.checks++;
        if(!flags.includes('--projections') && stats.words%138!==(convention==='standard'?0:1))continue;
        for(const framework of morphologyFrameworks){
          const output=convertTheory(tree,{mode:'morphology',framework});
          assert.deepEqual(diagnose(output).filter(x=>x.kind==='constraint'||x.kind==='data'||x.kind==='variant'),[],word+' '+framework);
          const stored=treeDiagramSchema.parse(JSON.parse(JSON.stringify(output)));
          const restored=convertTheory(stored,theoryPresets.traditional);
          assert.deepEqual(JSON.parse(JSON.stringify(restored.nodes)),JSON.parse(JSON.stringify(tree.nodes)),word);
          stats.projections++;
        }
      }
    }
  }
  console.log(JSON.stringify(stats));
}

function input(directory,name) {
  const raw=readFileSync(join(directory,name));
  assert.equal(createHash('sha256').update(raw).digest('hex'),sources[name].sha256,name);
  return raw.toString('utf8').normalize('NFC').trimEnd().split(/\r?\n/);
}

// UniMorph and MALINDO partly share dictionary sources. UniMorph lemmas
// can be intermediate stems. Compare only the annotated fields, separately
// from the acceptance samples, without training on this reference.
function compare(directory,analyze){
  const stats={table:'ind',uniqueForms:0,analyzed:0,rootOrStem:0,category:0};
  const forms=new Map();
  for(const line of input(directory,'ind')){
    const [base,word,tags]=line.split('\t');
    if(!forms.has(word))forms.set(word,[]);
    const pos={N:'N',V:'V',ADJ:'Adj',ADV:'Adv'}[tags.split(';')[0]];
    if(pos)forms.get(word).push({base,pos});
  }
  for(const [word,readings] of forms){
    const items=analyze(word,{language:'id',convention:'standard'});
    const host=(tree,item)=>tree.nodes.some(n=>n.morph.form===item.base && n.morph.roles?.includes('base'));
    stats.uniqueForms++;
    stats.analyzed+=Number(items.some(t=>t.nodes.length>1));
    stats.rootOrStem+=Number(items.some(t=>readings.some(r=>host(t,r))));
    stats.category+=Number(items.some(t=>readings.some(r=>host(t,r)&&t.nodes[0].morph.pos===r.pos)));
  }
  console.log(JSON.stringify(stats));
  const rows=input(directory,'malindo_dic_2024.tsv');
  for(const language of languages){
    const totals={language,table:'checked MALINDO',simple:0,split:0,complex:0,firstRoot:0,anyRoot:0,whole:0};
    for(const line of rows){
      const [id,base,word,p,s,c,r]=line.split('\t');
      if(!/^(?:cc|ec)-/.test(id)|| !/^[a-z]+(?:-[a-z]+)*$/.test(word))continue;
      const trees=analyze(word,{language,convention:'standard'});
      if(p+s+c+r==='0000'){
        totals.simple++;
        totals.split+=Number(trees[0].nodes.length>1);
      }else{
        totals.complex++;
        const root=t=>t.nodes.length>1 && path(t)[0].split('/')[0]===base;
        totals.whole+=Number(trees[0].nodes.length===1);
        totals.firstRoot+=Number(root(trees[0]));
        totals.anyRoot+=Number(trees.some(root));
      }
    }
    console.log(JSON.stringify(totals));
  }
}

const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
  const load=name=>server.ssrLoadModule('/src/shared/'+name+'.ts');
  const {analyzeWord}=await load('morphology');
  const {wordLanguage}=await server.ssrLoadModule('/src/data/treeAnalyzers.ts');
  if(external)compare(external,analyzeWord);
  else for(const language of languages){
    if(flags.includes('--index')||flags.includes('--projections'))await sweep(language,analyzeWord,load);
    else await evaluate(language,analyzeWord,wordLanguage);
  }
}finally{await server.close()}
