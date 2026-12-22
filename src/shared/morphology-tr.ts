import data from '../../content/morphology-tr.json';
import type { Candidate, Part, WordOptions, WordRules } from './morphology-engine';
import { analyzeMorphology, wordSample } from './morphology-input';
import { alphabet, beforeVowel, lower, progressive, vowel, type Lexeme } from './morphology-tr-forms';
import { createTurkishIndex } from './morphology-tr-index';
import { initial, searchFor } from './morphology-tr-state';
import { turkishContextWords } from './morphology-context';
import { expand } from './morphology-tr-derive';
import type { TreeDiagram } from './tree-diagram';

let index:ReturnType<typeof createTurkishIndex>|undefined;
const dictionary=()=>index??=createTurkishIndex(data);

function accepts(word:string){
  const tokens=word.split(/['’]/);
  return word.length<=64 && tokens.length<=2 && tokens.every(token=>alphabet.test(token));
}

export function candidates(word:string,explicit=false):Candidate[]{
  if(!accepts(word))return [];
  const lexicon=dictionary();
  const search=searchFor(word,lexicon,explicit);
  const [name,ending]=word.split(/['’]/);
  if(ending){
    const source=lexicon.names.get(name);
    if(source)expand(search,initial({word:name,pos:'Prop',flags:[],source}));
  }else{
    const seen=new Set<Lexeme>();
    for(let i=word.length;i>0;i--){
      const key=word.slice(0,i);
      for(const lexeme of lexicon.words.get(key)??[])seen.add(lexeme);
      if(i<word.length)for(const lexeme of lexicon.alternates.get(key)??[])seen.add(lexeme);
    }
    for(const entry of seen)expand(search,initial(entry));
  }
  return search.found;
}

const tags:Record<string,string>={noun:'N',n:'N',verb:'V',v:'V',adjective:'Adj',adj:'Adj',adverb:'Adv',adv:'Adv',pron:'Pron',pronoun:'Pron'};
const possessors=['benim','senin','onun','bizim','sizin','onların'];
const subjects=['ben','sen','o','biz','siz','onlar'];
function agrees(features:string,person:number,suffix:string){
  return person>=0 && features.includes('Person'+suffix+'='+(person%3+1)) &&
    features.includes('Number'+suffix+'='+(person<3?'Sing':'Plur'));
}

function rank(word:string,choices:Candidate[],options:WordOptions){
  const tag=options.pos?.trim().toLowerCase()??'';
  const preferred=Object.hasOwn(tags,tag)?tags[tag]:undefined;
  const words=turkishContextWords(options.context??'');
  const prior=words[words.indexOf(word.replaceAll('’',"'"))-1];
  return choices.map(({tree,score,uncertain})=>{
    const {pos,features='',operation}=tree.info;
    let stem:Part=tree;
    while(stem.children.length)stem=stem.children[0];
    const context=agrees(features,possessors.indexOf(prior),'[psor]') || agrees(features,subjects.indexOf(prior),features.includes('Person[cop]')?'[cop]':'') ||
      prior==='bir' && pos==='N' || prior==='çok' && pos==='Adj';
    const priority=(pos && pos===preferred?2:0)+Number(context);
    // Prefer attested simple words over accidental case, imperative or
    // agreement endings. Productive, lexicalised derivations can win.
    if(!operation){
      score+=4;
      // A noun independently listed as a name by both lexicons is
      // stronger than an accidental case ending on a shorter stem.
      if(pos==='N' && dictionary().names.get(word)===3)score+=5;
    }
    if(pos==='Pron' && /^(?:ben|sen|o|biz|siz|bu|şu|kim|ne)$/.test(stem.label))score+=2;
    if(pos==='N' && !features.includes('Cop='))score+=0.3;
    const reading=[pos,stem.label,features||operation].filter(Boolean).join(' · ');
    return {tree,reading,score,priority,uncertain};
  });
}

// Try the licensed edits at written boundaries. The common engine then
// requires every supplied token and role to match the actual tree.
function* segmentForms(tokens:string[]){
  if(tokens.length<2 || tokens.length>13 || !tokens.every(item=>alphabet.test(item)))return;
  let [form]=tokens;
  for(const token of tokens.slice(1)){
    const entries=dictionary().words.get(form);
    const prog=token.endsWith('yor')?progressive(form,entries?.find(item=>item.pos==='V')?.flags??[]):undefined;
    if(prog?.[1]===token)form=prog[0];
    else if(vowel.test(token[0])){
      const change=entries?.find(item=>item.flags.some(flag=>['drop','soft','double'].includes(flag)));
      if(change)form=beforeVowel(form,change.flags);
      else if(/(?:[ae]cak|[ae]cek|[ltcdç][ıiuü]k)$/.test(form))form=beforeVowel(form,['soft']);
      else if(token==='a' && /^(ben|sen)$/.test(form))form=form[0]+'an';
    }else if(/^(ye|de)$/.test(form) && /^y/.test(token))form=form[0]+'i';
    form+=token;
  }
  yield form;
}

function segmentView(tree:TreeDiagram){
  const nodes=tree.nodes.map(n=>({...n,morph:{...n.morph}}));
  const map=new Map(nodes.map(n=>[n.id,n]));
  for(const node of nodes){
    const [base,ending]=node.children;
    if(!ending)continue;
    const right=map.get(ending)!;
    if(right.morph.roles==='zero')node.children=[base];
    else if(/^['’]/.test(right.morph.surface??'')){
      // The separator may be written on either side of the boundary.
      const left=map.get(base)!.morph;
      left.surface=(left.form??'')+right.morph.surface![0];
    }else if(/^[ıiuü]yor$/.test(right.morph.form??'') && map.get(base)!.morph.form?.endsWith(right.morph.form![0])){
      // Written oku + -yor and ok + -uyor share one licensed realization.
      right.morph.surface='yor';
    }else if(node.morph.surface && node.morph.surface!==node.morph.form){
      const left=map.get(base)!.morph;
      right.morph.surface=node.morph.surface.slice((left.surface??left.form??'').length);
    }
  }
  return {...tree,nodes};
}

const rules:WordRules={
  language:'tr',accepts,normalize:lower,analyze:candidates,rank,segmentForms,segmentView,
  allowApostropheSegments:true,
  stepView:tree=>tree.info.operation==='zero inflection'?tree.children[0]:tree,
};

export function recognizes(source:string){
  return !!candidates(lower(source.trim())).length;
}

export function analyze(input:string,options:WordOptions={language:'tr',convention:'standard'}){
  const results=analyzeMorphology(input,options,rules);
  // Diagram validation is language-neutral. Preserve the entered spelling
  // at the root and its two immediate realizations, even for I/İ or NFD.
  if(/^[[(]/.test(input.trim()))return results;
  for(const tree of results){
    if(tree.analysis && /→|->/.test(input))tree.analysis.original=wordSample(input);
    if(input.includes('+') && tree.analysis?.reading){
      const flat=input.replace(/[+\s⟨⟩-]/gu,'').normalize('NFC');
      const form=tree.analysis.original;
      if(flat===flat.toLocaleUpperCase('tr'))tree.analysis.original=form.toLocaleUpperCase('tr');
      else if(/^\p{Lu}\p{Ll}+$/u.test(flat))tree.analysis.original=form[0].toLocaleUpperCase('tr')+form.slice(1);
    }
    const text=tree.analysis?.original.normalize('NFC');
    const top=tree.nodes[0];
    if(!text || !top.morph || text===top.morph.form || lower(text)!==top.morph.form)continue;
    top.label=top.morph.form=text;
    if(top.children.length!==2)continue;
    const left=tree.nodes[1].morph!, right=tree.nodes.find(node=>node.id===top.children[1])!.morph!;
    const cut=(left.surface??left.form!).length;
    left.surface=text.slice(0,cut);
    if(right.roles!=='zero')right.surface=text.slice(cut);
  }
  return results;
}
