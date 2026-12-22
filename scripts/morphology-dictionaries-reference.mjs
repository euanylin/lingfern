// Offline coverage diagnostics only. None of these reference corpora feed
// the compiler. Run from the root with directories for UD/WIST and UniMorph.
// Emits aggregate counts only. No source sentences, words or trees are saved.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createServer} from 'vite';
import manifest from './morphology-dictionaries-reference.json' with {type:'json'};

const [udDir,umDir,...subset]=process.argv.slice(2);
assert(udDir && umDir,'Provide directories for UD/WIST and UniMorph');
const pilot={tl:'lumiliban',sw:'amefua',zh:'对接点 對接點 买卖 葡萄 沙发 学校',ja:'会わない 学校',ko:'무너졌다',
  hi:'किताबों',ta:'மரங்களில்',fa:'کتاب‌ها کتابها',ur:'کتابوں',ar:'كتب',he:'אבדה',vi:'máy bay',th:'โรงเรียน'};
function lines(dir,{file,sha256}){
  const data=readFileSync(join(dir,file));
  assert.equal(createHash('sha256').update(data).digest('hex'),sha256,file);
  return data.toString('utf8').normalize('NFC').split(/\r?\n/);
}
const ordinary=/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*(?:(?<=[sS])['’])?$/u;
const upos={NOUN:'N',VERB:'V',ADJ:'Adj',ADV:'Adv',PRON:'Pron',NUM:'Num'};
const uni={N:'N',V:'V',ADJ:'Adj',ADV:'Adv',PRO:'Pron',NUM:'Num'};
const labels={SG:'Number=Sing',DU:'Number=Dual',PL:'Number=Plur',PST:'Tense=Past',FUT:'Tense=Fut',
  MASC:'Gender=Masc',FEM:'Gender=Fem',ACT:'Voice=Act',PASS:'Voice=Pass',NEG:'Polarity=Neg',
  '1':'Person=1','2':'Person=2','3':'Person=3'};
const relevant=/^(?:Number|Tense|Voice|Person|Case|Gender|Polarity)=\w+$/;
const withoutPoints=(code,word)=>['ar','he','fa','ur'].includes(code)?word.replace(/\p{M}/gu,''):word;
const normalize=(code,word)=>withoutPoints(code,word.normalize('NFC').toLowerCase());
function heldOut(code){
  const manual=readFileSync('tests/fixtures/morphology-'+code+'.txt','utf8').split('\n')
    .filter(s=>s && !s.startsWith('#')).map(s=>s.split('\t')[1]);
  const probes=code==='vi'?[pilot.vi]:pilot[code].split(' ');
  const excluded=new Set([...manual,...probes].map(word=>normalize(code,word)));
  return word=>excluded.has(normalize(code,word));
}

function collect(rows,code,isUM,bare=false){
  const forms=new Map();
  const segments={converted:0,other:0};
  function add(form,pos,lemma,features){
    if(!pos||!form||form==='_'||form.length>200)return;
    const valid=ordinary.test(form)||!isUM&&['th','vi','fa'].includes(code)&&/^[\p{L}\p{M}\u200c ]+$/u.test(form);
    if(!valid)return;
    const word=bare?withoutPoints(code,form):form;
    if(!word)return;
    const entries=forms.get(word)??[];
    const key=lemma&&lemma!=='_'?normalize(code,lemma):'';
    const tags=features.sort().join(' ');
    if(!entries.some(x=>x.pos===pos&&x.lemma===key&&x.tags===tags))entries.push({pos,lemma:key,tags});
    forms.set(word,entries);
  }
  for(const row of rows){
    if(!row||row.startsWith('#'))continue;
    const parts=row.split('\t');
    if(isUM){
      const [lemma,word,tag]=parts;
      if(parts.length!==3||!word||!lemma||!tag)continue;
      const [pos,...traits]=tag.split(';');
      add(word,uni[pos.split('.')[0]]??pos,lemma,traits.map(t=>labels[t]).filter(Boolean));
    }else{
      const [id,word,lemma,pos,xpos,features]=parts;
      if(!/^\d+$/.test(id)||!upos[pos])continue;
      // Korean GSD often stores a sequence of morphemes in the lemma
      // field. Only convert a single lexical base plus particles/endings.
      let base=lemma;
      if(code==='ko'&&base.includes('+')){
        const [head,...tail]=xpos.split('+');
        const first=base.split('+')[0];
        if(/^(?:VV|VA)$/.test(head)&&tail.every(t=>t.startsWith('E')))base=first+'다';
        else if(/^(?:NN[GPB]|NP|NR)$/.test(head)&&tail.every(t=>t.startsWith('J')))base=first;
        else base='';
        if(base)segments.converted++;
        else segments.other++;
      }
      add(word,upos[pos],base,(features||'').split('|').filter(f=>relevant.test(f)));
    }
  }
  return {forms,segments};
}

function description(code,tree){
  const lemmas=new Set();
  for(const {morph:m} of tree.nodes){
    if(m.pos && m.form)lemmas.add(normalize(code,m.form));
    if(code==='ar'&&m.note?.includes(' · '))lemmas.add(normalize(code,m.note.split(' · ')[0]));
  }
  const root=tree.nodes[0].morph;
  return {pos:root.pos,traits:new Set(root.features?.split(' ')),lemmas};
}
const sameLemma=(tree,row)=>tree.pos===row.pos&&tree.lemmas.has(row.lemma);
const fullMatch=(tree,row)=>sameLemma(tree,row)&&row.tags.split(' ').every(t=>tree.traits.has(t));

function audit(code,forms,analyze,unlimited,alphabet,held){
  const stats={total:forms.size,excluded:0,otherWriting:0,eligible:0,invalid:0,recognized:0,structured:0,
    pos1:0,posAny:0,distinctLemma:0,lemmaPos1:0,lemmaPosAny:0,traits:0,traits1:0,traitsAny:0,
    six:0,overSix:0,lemmaPosBelowSix:0,traitsBelowSix:0};
  for(const [word,refs] of forms){
    if(held(word)){stats.excluded++;continue}
    if(!alphabet.test(word)){stats.otherWriting++;continue}
    stats.eligible++;
    const distinct=refs.filter(r=>r.lemma&&r.lemma!==normalize(code,word));
    const tagged=distinct.filter(r=>r.tags);
    if(distinct.length)stats.distinctLemma++;
    if(tagged.length)stats.traits++;
    let trees;
    try{trees=analyze(word)}catch(e){
      if(e.message!=='MORPH_INPUT')throw e;
      stats.invalid++;continue;
    }
    if(trees[0].analysis?.reading)stats.recognized++;
    if(trees.some(t=>t.nodes.length>1))stats.structured++;
    const choices=trees.map(t=>description(code,t));
    if(refs.some(r=>r.pos===choices[0].pos))stats.pos1++;
    if(choices.some(c=>refs.some(r=>r.pos===c.pos)))stats.posAny++;
    const lemma=choices.findIndex(c=>distinct.some(r=>sameLemma(c,r)));
    const tag=choices.findIndex(c=>tagged.some(r=>fullMatch(c,r)));
    if(lemma===0)stats.lemmaPos1++;
    if(lemma>=0)stats.lemmaPosAny++;
    if(tag===0)stats.traits1++;
    if(tag>=0)stats.traitsAny++;
    if(trees.length!==6)continue;
    stats.six++;
    if(!unlimited)continue;
    const all=unlimited(word);
    assert.equal(JSON.stringify(trees),JSON.stringify(all.slice(0,6)));
    if(all.length<=6)continue;
    stats.overSix++;
    const remainder=all.slice(6).map(t=>description(code,t));
    if(lemma<0 && remainder.some(c=>distinct.some(r=>sameLemma(c,r))))stats.lemmaPosBelowSix++;
    if(tag<0 && remainder.some(c=>tagged.some(r=>fullMatch(c,r))))stats.traitsBelowSix++;
  }
  return stats;
}

// Word-internal dependencies are not constituency trees. Compare the
// top-level cut only when both child spans can be connected in the gold
// dependency graph, and evaluate an asserted modifier direction separately.
function chinese(rows,analyze,held){
  const words=new Map();
  for(const block of rows.join('\n').trim().split(/\n\s*\n/)){
    const parts=block.split('\n').map(line=>line.trim().split(/\s+/));
    const word=parts.map(row=>row[1]).join('');
    if(parts.length<2 || !/^\p{Script=Han}+$/u.test(word)||[...word].length!==parts.length)continue;
    const arcs=parts.map(([i,,to])=>[+i-1,+to-1]).filter(([,to])=>to>=0);
    if(arcs.length!==parts.length-1)continue;
    const options=words.get(word)??[];
    options.push(arcs);
    words.set(word,options);
  }
  const groups={};
  for(const [word,analyses] of words){
    const key=[...word].length===2?'two':'long';
    const s=groups[key]??={total:0,excluded:0,eligible:0,binary:0,connected:0,directed:0,correctSide:0};
    s.total++;
    if(held(word)){s.excluded++;continue}
    s.eligible++;
    const tree=analyze(word)[0];
    const top=tree.nodes[0];
    if(top.children.length!==2)continue;
    const [left,right]=top.children.map(id=>tree.nodes.find(n=>n.id===id));
    if(left.morph.form+right.morph.form!==word)continue;
    s.binary++;
    const offset=[...left.morph.form].length;
    const crosses=analyses.map(arcs=>arcs.filter(([a,b])=>(a<offset)!==(b<offset))).filter(list=>list.length===1);
    if(!crosses.length)continue;
    s.connected++;
    const head=[left,right].find(n=>n.morph.roles?.includes('head'));
    if(head && [left,right].some(n=>n.morph.links?.some(link=>link.relation==='modifies'&&link.target===head.id))){
      s.directed++;
      if(crosses.some(([[,b]])=>(b<offset)===(head===left)))s.correctSide++;
    }
  }
  return groups;
}

const options={configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:'custom'};
const browser=await createServer(options);
// A separate evaluation instance counts compatible Arabic readings hidden
// below the UI cap. Each prefix of six must be identical to production.
const diagnostic=await createServer({...options,plugins:[{name:'audit-candidate-limit',enforce:'pre',transform(text,id){
  if(!id.endsWith('/shared/morphology-input.ts'))return;
  const cap='if (results.length === 6) break;';
  assert(text.includes(cap));
  return text.replace(cap,'');
}}]});
try{
  const {alphabets}=await browser.ssrLoadModule('/src/shared/morphology-routes.ts');
  for(const code of subset.length?subset:Object.keys(manifest.ud)){
    const module='/src/shared/morphology-'+code+'.ts';
    const {analyze}=await browser.ssrLoadModule(module);
    const unlimited=code==='ar'?(await diagnostic.ssrLoadModule(module)).analyze:undefined;
    const held=heldOut(code);
    const compare=(rows,um,bare)=>{
      const {forms,segments}=collect(rows,code,um,bare);
      const report=audit(code,forms,analyze,unlimited,alphabets[code],held);
      if(code==='ko'&&!um)report.segmentedRows=segments;
      return report;
    };
    const ud=compare(lines(udDir,manifest.ud[code]),false,false);
    console.log(JSON.stringify({code,ud}));
    if(code==='zh')console.log(JSON.stringify({code,wist:chinese(lines(udDir,manifest.wist),analyze,held)}));
    if(!manifest.unimorph[code])continue;
    const rows=lines(umDir,manifest.unimorph[code]);
    console.log(JSON.stringify({code,unimorph:compare(rows,true,false)}));
    if(code==='ar')console.log(JSON.stringify({code,unpointed:compare(rows,true,true)}));
  }
}finally{await Promise.all([browser.close(),diagnostic.close()])}
