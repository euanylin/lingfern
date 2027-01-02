import { attach, part, root, searchMorphology, type Candidate, type Edge, type Part, type Step, type WordOptions, type WordRules } from './morphology-engine';
import { analyzeMorphology } from './morphology-input';
import { regularAttachment, russianPostfix } from './morphology-inflection';
import { createWordIndex, type Cell, type ParadigmCandidate, type ParadigmLanguage, type WordIndex, type WordPack } from './morphology-paradigms';
import { analogousCells, compoundCells, compoundTree, productive, splitCompound } from './morphology-word-formation';
import { finnishClitic, stackedCells, uralicAttachment } from './morphology-uralic';
import { rankParadigms } from './morphology-paradigm-rank';
import type { TreeDiagram } from './tree-diagram';

function variants(dict:WordIndex,word:string) {
  if(dict.id!=='ru' || !word.includes('е'))return [];
  // Standard Russian prose often omits the dots. Avoid the exponential
  // set of substitutions and prefer exact entries when they exist.
  const forms:string[]=[];
  for(let i=0;i<word.length && forms.length<6;i++)if(word[i]==='е')forms.push(word.slice(0,i)+'ё'+word.slice(i+1));
  return forms;
}

function hasEntry(dict:WordIndex,word:string):boolean {
  return dict.has(word) || dict.compounds.has(word) || !dict.cells(word).next().done;
}
function recognizes(dict:WordIndex,word:string) {
  if(hasEntry(dict,word) || !stackedCells(dict,word).next().done || !analogousCells(dict,word).next().done)return true;
  if(dict.id==='fi'){
    let clitic=finnishClitic(word);
    for(let i=0;i<2 && clitic;i++,clitic=finnishClitic(clitic.host)){
      if(hasEntry(dict,clitic.host) || !stackedCells(dict,clitic.host).next().done)return true;
    }
  }
  return variants(dict,word).some(s=>hasEntry(dict,s)) || !!splitCompound(dict,word) ||
    !compoundCells(dict,word).next().done || productive(dict,word).length>0;
}

function search(dict:WordIndex,input:string,explicit:boolean):ParadigmCandidate[] {
  const {id}=dict;
  const apply=(step:Step,base:Part,zero:boolean)=>id==='hu'||id==='fi'
    ? uralicAttachment(id,step,base,zero):regularAttachment(id,step,base,zero,dict);
  const extended:ParadigmCandidate[]=[];
  const found=searchMorphology(input,explicit,({word,pos,initial,steps,finish,resolve})=>{
    const edges:Edge[]=[];
    if(initial) {
      const inflection=({base,pos:tag,features}:Cell,inferred=false)=>{
        if(edges.some(e=>e.base===base && e.to===tag && e.features===features))return;
        edges.push({base,from:tag,to:tag,affix:'',features,inferred,weight:base===word?-3:inferred?5:8});
      };
      for(const cell of dict.cells(word))inflection(cell);
      for(const cell of stackedCells(dict,word))inflection(cell,true);
      if(!edges.length || id==='fi' && /(?:mpi|in)$/.test(word)){
        for(const cell of analogousCells(dict,word))inflection(cell,true);
        if(!edges.length && !dict.has(word))for(const cell of compoundCells(dict,word))inflection(cell,true);
      }
    }
    const pair=(!pos || pos==='N') && (!edges.some(e=>e.base!==word) || dict.compounds.has(word)) ? splitCompound(dict,word) : undefined;
    // Prefer an attested stem under the requested word, without hiding nested
    // compounds or Hungarian modifiers supported by a verb paradigm.
    const lexicalBase=pair && !pair.confirmed && steps[0]?.word===input && dict.has(word,'N') &&
      (id!=='hu' || dict.has(pair.left,'N'));
    if(pair)finish(compoundTree(dict,word,pair,resolve),pair.confirmed?15:lexicalBase?9:10,!pair.confirmed);
    const parents=dict.derivations.get(word)??[];
    for(const edge of parents)if(!pos || edge.to===pos)edges.push(edge);
    if(!parents.length && (edges.every(e=>e.base===word) ||
      id==='hu' && edges.some(e=>e.features==='VerbForm=Part Tense=Pres'))) {
      for(const edge of productive(dict,word))if(!pos || edge.to===pos)edges.push(edge);
    }
    // Expand a supported stem once, without changing the resolver used inside other compounds.
    const stems=(initial || steps[0]?.word===input) && dict.stems.get(word);
    if(stems)for(const edge of stems){
      if(pos && pos!==edge.to)continue;
      if(id==='de' && !input.includes(word))continue;
      const {base,from,left,affix}=edge;
      const head=left?word.slice(left.length):word;
      const derived=attach({word:head,edge},resolve(base,from)??root(base,from),false);
      const add=(extension:Part,bonus:number)=>{
        const tree=steps.reduceRight((stem,step)=>apply(step,stem,explicit),extension);
        extended.push({tree,extension,score:steps.reduce((n,{edge})=>n+edge.weight,bonus),uncertain:true});
      };
      if(!left)add(derived,edge.weight);
      else {
        add(compoundTree(dict,word,{left,right:head,link:'',surface:left},
          (form,tag)=>form===head?derived:resolve(form,tag)),15);
        // MorphyNet relates the compound to its verbal head. Keep the modifier in the stem
        // realization and show the full constituent analysis first.
        const verb=part(base,{form:base,pos:from,roles:'head',note:left+' + '+base});
        const lexical=attach({word,edge},verb,false);
        lexical.info.sources='MorphyNet';
        lexical.info.note=left+' + ('+base+' + '+affix+')';
        add(lexical,0);
      }
    }
    for(const tag of pos?[pos]:dict.tags){
      if(!dict.has(word,tag))continue;
      const ancestry=edges.some(edge=>edge.to===tag && !edge.features);
      // Keep a lexicalized reading as an alternative to longer paths.
      // Stop even when two upstream relations lead back to each other.
      if(ancestry || pair && tag==='N') {
        if(id==='hu' || !pair?.confirmed || !initial || tag!=='N')
          finish(root(word,tag),lexicalBase && tag==='N'?10:0,true);
      } else finish(root(word,tag),dict.hasForms(word,tag)?2:1);
    }
    return edges;
  },apply);
  return extended.length?found.concat(extended):found;
}

function candidates(dict:WordIndex,word:string,explicit:boolean,depth=0):Candidate[] {
  if(word.length>64)return [];
  const found=search(dict,word,explicit);
  if(dict.id==='ru' && /с[яь]$/.test(word))for(const candidate of found.slice()){
    const tree=russianPostfix(candidate.tree,dict);
    if(tree)found.push({...candidate,tree,score:candidate.score+1});
  }
  if(dict.id==='fi' && depth<2){
    const clitic=finnishClitic(word);
    if(clitic)for(const candidate of candidates(dict,clitic.host,explicit,depth+1)){
      if(!explicit && candidate.tree.info.operation==='zero inflection')continue;
      found.push({tree:clitic.attach(candidate.tree),score:candidate.score+4,uncertain:true});
    }
  }
  if(!found.length) {
    for(const form of variants(dict,word)){
      if(!hasEntry(dict,form))continue;
      for(const {tree,score} of search(dict,form,explicit)){
        const node={...tree,label:word,info:{...tree.info,form:word}};
        let at=0;
        node.children=tree.children.map(child=>{
          const spelling=child.info.surface??child.info.form??child.label;
          if(spelling==='∅')return child;
          const surface=word.slice(at,at+spelling.length);
          at+=spelling.length;
          return surface===spelling?child:{...child,info:{...child.info,surface}};
        });
        found.push({tree:node,score,uncertain:true});
      }
    }
  }
  return found;
}

// Each rewrite joins one licensed stem and suffix. Keep outer prefixes and endings intact.
function hungarianSpellings(dict:WordIndex,tokens:string[],results:Set<string>){
  const pending=[tokens];
  for(const parts of pending){
    const ending=parts.at(-1)!;
    const base=parts.slice(0,-1).join('');
    if(/^v(?:al|el|á|é)$/.test(ending) && /[^aáeéiíoóöőuúüű]$/.test(base))
      results.add(base+base.at(-1)+ending.slice(1));
    for(let i=0;i<parts.length-1;i++){
      let stem=parts[i];
      for(let j=i+1;j<parts.length;j++){
        const changes=dict.rewrites.get(stem+' '+parts[j]);
        if(changes)for(const form of changes){
          const next=[...parts.slice(0,i),form,...parts.slice(j+1)];
          results.add(next.join(''));
          if(next.length>1)pending.push(next);
          if(pending.length>=32)return;
        }
        stem+=parts[j];
      }
    }
  }
}

// The input layer checks every requested boundary against a complete tree.
function segmentForms(dict:WordIndex,tokens:string[]){
  if(tokens.length>12)return [];
  const results=new Set<string>();
  for(let i=1;i<tokens.length;i++){
    const base=tokens.slice(0,i).join('');
    const ending=tokens.slice(i).join('');
    for(const pos of dict.tags)for(const {word} of dict.forms(base,pos)){
      if(word.endsWith(ending))results.add(word);
      if((dict.id==='de' || dict.id==='fi') && pos==='N' && i+1<tokens.length){
        let head=ending;
        for(let j=tokens.length-1;j>i;j--){
          head=head.slice(0,-tokens[j].length);
          if(word.endsWith(head))results.add(word+ending.slice(head.length));
        }
      }
    }
    if(dict.id==='de' && /^(?:er|ern|en|e|chen|lich)$/.test(ending)){
      results.add(base.replace(/au(?=[^aeiou]*$)|[aou](?=[^aeiou]*$)/,v=>({a:'ä',o:'ö',u:'ü',au:'äu'})[v]!)+ending);
    }
    const stem=base.replace(({de:/en$/,ru:/ый$|ий$|ой$|ть$|[ая]$/,pl:/[iya]$/,hu:/$./,fi:/[aä]$/})[dict.id],'');
    results.add(stem+ending);
    if(dict.id==='fi' && base.endsWith('nen'))results.add(base.slice(0,-3)+'s'+ending);
  }
  if(dict.id==='hu')hungarianSpellings(dict,tokens,results);
  return results;
}

// The shared engine indexes case-folded spellings. Restore the spelling
// of German nouns and their local surfaces without changing lookup keys.
function germanCase(tree:TreeDiagram,reconstructed:boolean) {
  const nodes=new Map(tree.nodes.map(n=>[n.id,n]));
  const upper=(s:string)=>s.slice(0,1).toUpperCase()+s.slice(1);
  for(const node of tree.nodes) {
    const m=node.morph;
    if(m?.form && m.pos==='N')node.label=m.form=upper(m.form);
  }
  if(reconstructed && tree.analysis && tree.nodes[0].morph?.pos==='N' && tree.analysis.original.toLowerCase()===tree.nodes[0].label.toLowerCase())
    tree.analysis.original=tree.nodes[0].label;
  for(const node of tree.nodes) {
    const m=node.morph;
    if(!m?.form || !['derivation','inflection','compound'].includes(m.operation??''))continue;
    let at=0;
    for(const id of node.children){
      const child=nodes.get(id)!.morph!;
      if(child.roles==='zero')continue;
      const surface=m.form.slice(at,at+(child.surface??child.form??'').length);
      at+=surface.length;
      if(surface!==child.form || child.surface)child.surface=surface;
    }
  }
}

export function paradigmAnalyzer(language:ParadigmLanguage,pack:WordPack) {
  let index:WordIndex|undefined;
  const getIndex=()=>index??=createWordIndex(language,pack);
  const accepts=(word:string)=>(language==='ru'?/^[а-яё]+$/u:/^\p{Script=Latin}+$/u).test(word);
  const rules:WordRules={
    language,accepts,
    indexed:language==='de'||language==='hu',
    preferSegmentForms:language==='de',
    segmentRole:(written,actual)=>written==='suffix' &&
      (language==='fi' && actual==='clitic' || language==='de' && actual==='linker'),
    segmentForms:tokens=>segmentForms(getIndex(),tokens),
    analyze:(word,explicit)=>accepts(word)?candidates(getIndex(),word,explicit):[],
    rank:(word,choices,options)=>rankParadigms(getIndex(),word,choices,options),
  };
  return {
    recognizes:(source:string)=>{
      const word=source.trim().normalize('NFC').toLowerCase();
      return word.length<=64 && accepts(word) && recognizes(getIndex(),word);
    },
    analyze(input:string,options:WordOptions={language,convention:'standard'},withStructures=false) {
      const capital=language==='de' && !/^[[(]/.test(input.trim()) && /\p{Lu}/u.test(input);
      const results=analyzeMorphology(input,options,capital?{...rules,
        rank:(word,choices,opt)=>rankParadigms(getIndex(),word,choices,opt,true)}:rules,withStructures);
      if(capital)for(const tree of results)germanCase(tree,/\+|→|->/.test(input));
      return results;
    },
  };
}
