import { combine, part, root, type Category, type Edge, type Part } from './morphology-engine';
import { inflect } from './morphology-inflection';
import type { Cell, WordIndex } from './morphology-paradigms';

const verbParticles={
  de:/^(?:auseinander|zurück|weiter|wieder|zusammen|durch|nach|vorbei|vor|mit|ein|aus|auf|ab|an|zu|weg|fest)/,
  hu:/^(?:meg|vissza|össze|fel|föl|át|el|bele|be|ki|le|rá|oda|ide|szét|tovább|után)/,
};

function agentBase(dict:WordIndex,word:string) {
  if(dict.id==='de' && word.endsWith('er') && verbParticles.de.test(word) && dict.has(word,'N')){
    const base=word.slice(0,-2)+'en';
    if(dict.has(base,'V'))return base;
  }
  if(dict.id==='hu' && /[óő]$/.test(word) && (dict.has(word,'N') || dict.has(word,'Adj'))){
    const base=word.slice(0,-1);
    if(!dict.has(base,'V'))return;
    for(const cell of dict.cells(word,'V')){
      if(cell.base===base && cell.features==='VerbForm=Part Tense=Pres')return base;
    }
    // A missing participle can be inferred from a recorded derivation
    // of the verb. A short homograph by itself is insufficient.
    if(dict.derivations.get(base)?.some(edge=>edge.to==='V') &&
      (/[aáoóuú]/.test(base)?word.endsWith('ó'):word.endsWith('ő')))return base;
  }
}

// Extend only a typed, independently attested base. These are lower-ranked
// than a recorded relationship, even when the surface is an exact join.
export function productive(dict:WordIndex,w:string):Edge[] {
  const edges:Edge[]=[];
  const tryBase=(base:string,from:Category,to:Category,affix:string)=>{
    if((base.length>=3 || base.length===2 && dict.id==='hu' && from==='V') && dict.has(base,from))
      edges.push({base,from,to,affix,weight:3,inferred:true});
  };
  const {id}=dict;
  if(w.length<(id==='hu'?4:5))return edges;
  if(id==='hu'||id==='de'){
    const pref=verbParticles[id].exec(w)?.[0];
    if(pref && (!dict.has(w) || dict.has(w,'V')))tryBase(w.slice(pref.length),'V','V',pref+'-');
  }
  const negative={de:'un',ru:'не',pl:'nie',hu:'',fi:'epä'}[id];
  if(negative && w.startsWith(negative)){
    tryBase(w.slice(negative.length),'Adj','Adj',negative+'-');
  }
  const agent=agentBase(dict,w);
  if(agent){
    if(dict.has(w,'N'))tryBase(agent,'V','N',id==='de'?'-er':'-'+w.at(-1));
    if(id==='hu' && dict.has(w,'Adj'))tryBase(agent,'V','Adj','-'+w.at(-1));
  }
  if(id==='de'){
    const suffix=w.match(/(?:heit|keit|schaft|los|lich|bar|ung|in)$/)?.[0];
    if(suffix) {
      const base=w.slice(0,-suffix.length);
      if(suffix==='heit'||suffix==='keit'){
        tryBase(base,'Adj','N','-'+suffix);
        if(base.endsWith('losig'))tryBase(base.slice(0,-2),'Adj','N','-keit');
      }
      else if(suffix==='bar'||suffix==='ung')tryBase(base+'en','V',suffix==='bar'?'Adj':'N','-'+suffix);
      else if(base.length>=4){
        tryBase(base,'N',suffix==='schaft'||suffix==='in'?'N':'Adj','-'+suffix);
        if(suffix==='los' && base.endsWith('s'))tryBase(base.slice(0,-1),'N','Adj','-los');
      }
    }
  } else if(id==='ru'){
    const suffix=w.match(/(?:ость|тель|ние|о)$/)?.[0];
    if(suffix==='ость'||suffix==='о'){
      for(const ending of ['ый','ий','ой'])tryBase(w.slice(0,-suffix.length)+ending,'Adj',suffix==='о'?'Adv':'N','-'+suffix);
    } else if(suffix)tryBase(w.slice(0,-suffix.length)+'ть','V','N','-'+suffix);
    if(w.endsWith('ться'))tryBase(w.slice(0,-2),'V','V','-ся');
  } else if(id==='pl'){
    if(w.endsWith('ość'))for(const vowel of ['y','i'])tryBase(w.slice(0,-3)+vowel,'Adj','N','-ość');
    if(w.endsWith('anie'))tryBase(w.slice(0,-4)+'ać','V','N','-anie');
    if(w.endsWith('nie') || w.endsWith('wie'))tryBase(w.slice(0,-2)+'y','Adj','Adv','-ie');
    if(w.endsWith('owo'))tryBase(w.slice(0,-1)+'y','Adj','Adv','-o');
  } else if(id==='hu'){
    const suffix=w.match(/(?:ság|ség|talan|telen|atlan|etlen|tlan|tlen|ás|és)$/)?.[0];
    if(suffix){
      const base=w.slice(0,-suffix.length);
      // After a consonant, a short privative needs a recorded stem change.
      if(/^tl[ae]n$/.test(suffix) && !/[aáeéiíoóöőuúüű]$/.test(base))return edges;
      if(/[aáoóuú]/.test(base) && /[eé]/.test(suffix) || /[öőüű]/.test(base) && !/[aáoóuú]/.test(base) && /[aá]/.test(suffix))return edges;
      if(suffix==='ság'||suffix==='ség')tryBase(base,'Adj','N','-'+suffix);
      else if(suffix==='ás'||suffix==='és')tryBase(base,'V','N','-'+suffix);
      else tryBase(base,'N','Adj','-'+suffix);
    }
  } else {
    if(w.endsWith('sti')) {
      const stem=w.slice(0,-3);
      tryBase(stem,'Adj','Adv','-sti');
      if(stem.endsWith('se'))tryBase(stem.slice(0,-2)+'nen','Adj','Adv','-sti');
    }
    if(/(?:uus|yys)$/.test(w)){
      const stem=w.slice(0,-3);
      if(stem.endsWith('s'))tryBase(stem.slice(0,-1)+'nen','Adj','N','-'+w.slice(-3));
      if(/tt[oö]m$/.test(stem))tryBase(stem.slice(0,-4)+'t'+stem.at(-2)+'n','Adj','N','-'+w.slice(-3));
      for(const v of ['a','ä'])tryBase(stem+v,'Adj','N','-'+w.slice(-3));
    }
    if(w.endsWith('minen'))for(const v of ['a','ä'])tryBase(w.slice(0,-5)+v,'V','N','-minen');
  }
  return edges;
}

type Compound={left:string;right:string;link:string;surface:string;confirmed?:boolean;tag?:Category;features?:string};
function modifier(dict:WordIndex,text:string) {
  const de=dict.id==='de';
  if(de && /(?:er|en|e|s|n)$/.test(text)){
    const link=text.match(/(?:ens|es|s|er|en|n|e)$/)![0];
    const stem=text.slice(0,-link.length);
    if(stem.length>=3 && dict.has(stem,'N') && /s$/.test(link))return {left:stem,surface:stem,link};
    // The first constituent may contain a regular plural, including
    // umlaut, as in Bücherregal. Require a real plural of that noun.
    for(const cell of dict.cells(text,'N')) {
      if(cell.base.length<3 || cell.base===text || !cell.features.includes('Case=Nom') || !cell.features.includes('Number=Plur'))continue;
      if(text.startsWith(cell.base))return {left:cell.base,surface:cell.base,link:text.slice(cell.base.length)};
      return {left:cell.base,surface:stem,link};
    }
  }
  if(dict.has(text,'N'))return {left:text,surface:text,link:''};
  if(dict.id==='hu' && agentBase(dict,text))
    return {left:text,surface:text,link:''};
  if(de && text.endsWith('en') && dict.has(text.slice(0,-2),'Adj'))return {left:text.slice(0,-2),surface:text,link:''};
  if(dict.id==='fi' && text.endsWith('n'))for(const {base,features} of dict.cells(text,'N')){
    if(base!==text && features.includes('Case=Gen') && features.includes('Number=Sing') && !features.includes('psor'))
      return {left:base,surface:text,link:'',features};
  }
}

// Block accidental noun splits in loans and lexicalized words. Explicit pairs and derivations
// take priority.
const opaque={
  de:/^(?:schriftsteller|uniform|metall|karton|kartoffel|karbon|barbar|bonbon|biotop|erlass|diakon)$/,
  hu:/^(?:villamos|kalapács|ligatúra|operatőr|irodalom|kegyelem|szemérem)$/,
  fi:/^(?:palaveri|harakiri|karavaani)$/,
};

// Search longer constituents first and require lexical evidence on both
// sides. A linker belongs to the compound, not to the right noun.
export function splitCompound(dict:WordIndex,word:string,nested=true):Compound|undefined {
  const known=dict.compounds.get(word);
  if(known){
    const [left,right,link=word.slice(left.length,-right.length)]=known;
    return {left,right,link,surface:word.slice(0,-right.length-link.length),confirmed:true};
  }
  const de=dict.id==='de';
  if(dict.id!=='de' && dict.id!=='fi' && dict.id!=='hu' || word.length<(de?6:dict.id==='fi'?7:8))return;
  if(opaque[dict.id].test(word))return;
  if(dict.derivations.has(word))return;
  // A recorded verb licenses an agent reading before an accidental
  // second noun (ausstellen + -er, könyvel + -ő).
  if(agentBase(dict,word))return;
  for(let n=word.length-3;n>=3;n--){
    const right=word.slice(n);
    if(!dict.has(right,'N'))continue;
    const left=modifier(dict,word.slice(0,n));
    if(!left)continue;
    if(de){
      if(/^(?:kon|dia)$/.test(left.left) || /^(?:ern|ren)$/.test(right) ||
        right==='ion' && /[stx]ion$/.test(word))continue;
      // Don't take the first letter of a complete head as a linker:
      // Bahn + Steig, Blut + Egel. Recorded linking forms were handled above.
      if(left.link && dict.has(left.surface,'N') && dict.has(left.link+right,'N'))continue;
    }else if(n<4 || right.length<4 && !left.features && !dict.has(word,'N') ||
      dict.id==='fi' && (right==='ani' || right==='ismi'))continue;
    return {...left,right};
  }
  // Require two independently attested words for a truncated nominal
  // modifier (Schul-buch), verb stem (Schreib-tisch) or adjective.
  if(de)for(let n=word.length-(dict.has(word,'N')?3:4);n>=4;n--){
    const right=word.slice(n),surface=word.slice(0,n);
    if(!dict.has(right,'N'))continue;
    if(dict.has(surface,'Adj'))return {left:surface,surface,link:'',right,tag:'Adj'};
    const verb=surface+'en',noun=surface+'e';
    if(dict.has(verb,'V') && (!dict.has(noun,'N') || dict.derivations.get(noun)?.some(e=>e.base===verb)))
      return {left:verb,surface,link:'',right,tag:'V'};
    if(dict.has(noun,'N'))return {left:noun,surface,link:'',right,tag:'N'};
  }
  // Allow a multiword modifier, but only with a bounded second lookup
  // which must itself have two independently licensed constituents.
  if(de && nested && word.length>=12 && !dict.has(word))for(let n=word.length-4;n>=7;n--){
    const right=word.slice(n);
    if(!dict.has(right,'N'))continue;
    const text=word.slice(0,n);
    for(const link of text.endsWith('s')?['s','']:['']){
      const left=text.slice(0,text.length-link.length);
      if(splitCompound(dict,left,false))return {left,surface:left,link,right};
    }
  }
}

export function compoundTree(dict:WordIndex,word:string,pair:Compound,resolve:(word:string,pos?:Category)=>Part|undefined) {
  const {left,right,surface,link}=pair;
  const tag=pair.tag??(!dict.has(left,'N') && dict.has(left,'Adj')?'Adj':'N');
  const first=resolve(left,tag)??root(left,tag);
  const last=resolve(right,'N')??root(right,'N');
  const modifier=pair.features?inflect(first,surface,pair.features,'n'):
    {...first,info:{...first.info,surface:surface!==left?surface:undefined}};
  const head={...last,info:{...last.info,roles:[last.info.roles,'head'].filter(Boolean).join(', ')}};
  const info={form:word,pos:'N',operation:'compound'};
  if(!link)return combine(word,info,modifier,head,'modifies');
  return {...part(word,info,modifier,part('-'+link+'-',{form:link,roles:'linker'}),head),references:[
    {from:0,to:2,relation:'modifies'},{from:1,to:0,relation:'links'},{from:1,to:2,relation:'links'},
  ]};
}

export function* compoundCells(dict:WordIndex,word:string):Generator<Cell>{
  const min=dict.id==='de'?3:4;
  if(dict.id!=='de' && dict.id!=='fi' || word.length<min*2)return;
  for(let n=word.length-min;n>=min;n--){
    const left=word.slice(0,n),right=word.slice(n);
    const part=modifier(dict,left);
    if(!part)continue;
    for(const cell of dict.cells(right,'N')){
      const base=left+cell.base;
      if(cell.base.length>=(part.features?3:min) && cell.base!==right && (dict.has(base,'N') || splitCompound(dict,base)))
        yield {...cell,base};
    }
  }
}

// A recorded derived lemma can lack its own inflection table. Use only
// productive, explicitly constrained classes, never a generic suffix strip.
export function* analogousCells(dict:WordIndex,word:string):Generator<Cell> {
  const {id}=dict;
  if(id==='de'||id==='hu'){
    const particle=verbParticles[id].exec(word)?.[0];
    if(particle)for(const cell of dict.cells(word.slice(particle.length),'V')){
      const base=particle+cell.base;
      if(base!==word && (dict.has(base,'V') || productive(dict,base).some(e=>e.to==='V')))yield {...cell,base};
    }
  }
  if(id==='de' && /(?:heit|keit|schaft|ung|in[n])en$/.test(word)){
    const base=word.slice(0,word.endsWith('innen')?-3:-2);
    if(dict.has(base,'N') || productive(dict,base).some(e=>e.to==='N'))
      for(const name of ['Nom','Acc','Gen','Dat'])yield {base,pos:'N',features:'Case='+name+' Gender=Fem Number=Plur'};
  }
  if(id==='de' && /ere[nrms]?$/.test(word)){
    // Only extend an attested comparative. The attributive ending alone
    // does not identify a unique case, gender or declension class.
    const comparative=word.replace(/e[nrms]?$/,'');
    for(const cell of dict.cells(comparative,'Adj'))if(cell.features==='Degree=Cmp')yield cell;
  }
  if(id==='ru' && /ост(?:и|ью|ей|ям|ями|ях)$/.test(word)) {
    const stem=word.slice(0,word.lastIndexOf('ост'));
    const base=stem+'ость';
    if(dict.has(base,'N'))for(const cell of dict.cells('скор'+word.slice(stem.length),'N'))
      if(cell.base==='скорость')yield {...cell,base};
  }
  if(id==='ru' && /(?:ив|н|ат|ов|л|р)ее$/.test(word)){
    const base=word.slice(0,-2)+'ый';
    if(dict.has(base,'Adj'))yield {base,pos:'Adj',features:'Degree=Cmp'};
  }
  if(id==='hu'){
    const m=word.match(/^(.+?(ság|ség|ás|és))(.+)$/);
    if(m && (dict.has(m[1],'N') || productive(dict,m[1]).some(e=>e.to==='N'))){
      const model=({ság:'szabadság',ség:'egészség',ás:'írás',és:'kérdés'} as Record<string,string>)[m[2]];
      for(const cell of dict.cells(model+m[3],'N'))if(cell.base===model)yield {...cell,base:m[1]};
    }
  }
  if(id==='fi'){
    const model=(stem:string,base:string,example:string,len:number)=>{
      const form=example.slice(0,len)+word.slice(stem.length);
      return [...dict.cells(form,'N')].filter(c=>c.base===example).map(c=>({...c,base}));
    };
    const agent=word.match(/^(.+[aeiouyäö]j)[äaioö]/)?.[1];
    if(agent)for(const [end,example] of agent.endsWith('ij')?
      [['ä','tekijä'],['a','lukija']]:[['ä','kääntäjä'],['a','opettaja']]){
      if(dict.has(agent+end,'N'))yield* model(agent,agent+end,example,example.length-1);
    }
    const nominal=word.match(/^(.+?)mis/)?.[1];
    if(nominal && dict.has(nominal+'minen','N'))yield* model(nominal,nominal+'minen','lukeminen',4);
    const abstract=word.match(/^(.+?[uy])(?:de|te|tt|ksi)/)?.[1];
    if(abstract && dict.has(abstract+'s','N')){
      const example=abstract.endsWith('u')?'kauneus':'hyvyys';
      yield* model(abstract,abstract+'s',example,example.length-1);
    }
    if(/(?:mpi|in)$/.test(word) && dict.has(word,'Adj')){
      const cmp=word.endsWith('mpi');
      const stem=word.slice(0,cmp?-3:-2);
      const stems=cmp?[stem,...(stem.endsWith('e')?[stem.slice(0,-1)+'a',stem.slice(0,-1)+'ä']:[])]:[stem,stem+'e',stem+'a',stem+'ä',stem+'i'];
      for(const s of stems)for(const cell of dict.cells(s+'n','Adj')){
        if(cell.base!==word && cell.features.includes('Case=Gen') && cell.features.includes('Number=Sing'))
          yield {...cell,features:'Degree='+(cmp?'Cmp':'Sup')+' Case=Nom Number=Sing'};
      }
    }
  }
}
