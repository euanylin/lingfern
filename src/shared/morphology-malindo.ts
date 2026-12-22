import data from '../../content/morphology-malindo.json';
import type { Candidate, WordOptions, WordRules } from './morphology-engine';
import { analyzeMorphology } from './morphology-input';
import { languageBit, malindoWord, type MalindoLanguage } from './morphology-malindo-forms';
import { createMalindoIndex, readPath } from './morphology-malindo-index';
import { malindoContext } from './morphology-malindo-context';
import { segmentForms, segmentView } from './morphology-malindo-input';
import { clitics, pathTree, plural } from './morphology-malindo-steps';

let index:ReturnType<typeof createMalindoIndex>|undefined;
const dictionary=()=>index??=createMalindoIndex(data);
export function contextHint(source:string,context:string,hint:string) {
  return hint==='id'||hint==='ms'?malindoContext(source,context,hint,dictionary()):hint;
}
function candidates(word:string,language:MalindoLanguage,stage=0):Candidate[] {
  if(!malindoWord(word))return [];
  const entries=dictionary().get(word)??[];
  const paths=entries.filter(row=>Number(row[0])&languageBit[language]).map(readPath);
  // A spelling restricted to the other language must not re-enter as a
  // guessed clitic, e.g. Malay tetamu as Indonesian *teta + -mu.
  if(entries.length)return paths.map(pathTree);
  // Strip at most one particle and one pronoun. Never peel an ending from
  // a known simplex or generate an unattested host from guessed affixes.
  if(stage<2){
    const ending=word.match(stage?/ku$|mu$|nya$/:/lah$|kah$|ku$|mu$|nya$/)?.[0];
    if(ending && word.length>ending.length+1){
      const next=ending==='lah'||ending==='kah'?1:2;
      return candidates(word.slice(0,-ending.length),language,next).flatMap(item=>clitics(item,ending));
    }
  }
  if(stage<3 && word.includes('-')){
    const [a,b,other]=word.split('-');
    if(!other && a===b)return candidates(a,language,3).filter(c=>c.tree.info.pos==='N').map(plural);
  }
  return [];
}

const tags:Record<string,string>={pron:'Pron',pronoun:'Pron',noun:'N',n:'N',verb:'V',v:'V',adjective:'Adj',adj:'Adj',adverb:'Adv',adv:'Adv'};
function rank(word:string,choices:Candidate[],options:WordOptions) {
  const tag=options.pos?.trim().toLowerCase()??'';
  const preferred=Object.hasOwn(tags,tag)?tags[tag]:undefined;
  const words:string[]=options.context?.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g)??[];
  const prior=words[words.indexOf(word)-1];
  const context=/^(?:sebuah|seorang|seekor|para|banyak|beberapa)$/.test(prior)?'N':
    /^(?:sangat|amat|lebih|paling)$/.test(prior)?'Adj':/^(?:telah|sedang|akan|sudah)$/.test(prior)?'V':undefined;
  // Nouns quite often have an additional adjectival Wordnet reading.
  // Prefer nouns unless an attested superlative or common verb points
  // to a more likely sense. Never discard the other lexical categories.
  const basic=choices.length>1 && choices.every(c=>!c.tree.children.length);
  const primary=basic && dictionary().get('ter'+word)?.some(row=>row.includes(' Sup '))?'Adj':
    /^(?:minum|makan|pergi|baca|tulis|tidur|lari|main|kerja|tahu|dengar|lihat|masuk|jalan|nyanyi)$/.test(word)?'V':'N';
  return choices.map(({tree,score,uncertain})=>{
    const {pos,features,operation}=tree.info;
    const base=tree.children.find(p=>p.info.roles?.includes('base'));
    const name=base?.label??tree.label;
    const reading=[pos,name,features||operation].filter(Boolean).join(' · ');
    const priority=pos && pos===preferred?3:pos && pos===context?2:0;
    return {tree,reading,priority,score:score+Number(basic && pos===primary),uncertain};
  });
}

function analyzer(language:MalindoLanguage){
  const rules:WordRules={
    language,accepts:malindoWord,analyze:word=>candidates(word,language),rank,
    segmentForms,segmentView,allowHyphenatedSegments:true,preferSegmentForms:true,
    segmentRole:(role,actual)=>role==='suffix' && actual==='clitic',
  };
  return {
    recognizes:(word:string)=>!!candidates(word.trim().toLowerCase(),language).length,
    analyze:(text:string,options:WordOptions={language,convention:'standard'})=>analyzeMorphology(text,options,rules),
  };
}
export const id=analyzer('id');
export const ms=analyzer('ms');

// Called *after* the ten established analyzers. A shared spelling alone
// cannot establish a nationality. Keep a compatible language hint; use
// the same deterministic order in synchronous and browser analysis.
export function malindoLanguage(source:string,hint?:string) {
  const word=source.trim().toLowerCase();
  if(!malindoWord(word))return;
  const order:MalindoLanguage[]=hint==='ms'?['ms','id']:['id','ms'];
  for(const language of order){
    const choices=candidates(word,language);
    if(choices.some(c=>c.tree.children.length || hint===language))return language;
  }
}

export function malindoSegments(source:string,options:WordOptions) {
  for(const module of [id,ms]){
    const choices=module.analyze(source,options);
    if(choices[0].analysis?.reading)return choices;
  }
}
