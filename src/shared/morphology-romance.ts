import { asBase, attach, combine, part, root, searchMorphology, type Candidate, type Category, type Part, type Step, type WordOptions, type WordRules } from './morphology-engine';
import { persons } from './morphology-context';
import { analyzeMorphology } from './morphology-input';
import { createParadigms, unaccent, type RomanceLanguage } from './morphology-romance-lexicon';

type Paradigms=ReturnType<typeof createParadigms>;
const isVerb=(p:Part)=>p.info.pos==='V';
const posNames:Record<string,Category>={
  n:'N',noun:'N',nome:'N',nombre:'N',sostantivo:'N',sustantivo:'N',substantivo:'N',名词:'N',名詞:'N',
  v:'V',verb:'V',verbo:'V',动词:'V',動詞:'V',
  a:'Adj',adj:'Adj',adjective:'Adj',aggettivo:'Adj',adjetivo:'Adj',形容词:'Adj',形容詞:'Adj',
  adv:'Adv',adverb:'Adv',avverbio:'Adv',adverbio:'Adv',advérbio:'Adv',副词:'Adv',副詞:'Adv',
};
const articles:Record<RomanceLanguage,RegExp>={
  it:/^(?:il|la|lo|l|le|i|gli|un|uno|una|del|della|dei|delle|degli)$/,
  es:/^(?:el|la|los|las|un|uno|una|unos|unas|del)$/,
  pt:/^(?:o|a|os|as|um|uma|uns|umas|do|da|dos|das|no|na|nos|nas)$/,
};
const auxiliary=/^(?:ho|hai|ha|abbiamo|avete|hanno|sono|sei|siamo|siete|he|has|hemos|habéis|han|tenho|tens|tem|temos|têm)$/u;
const commonVerb=/^(?:essere|andare|avere|fare|potere|ser|ir|haber|estar|ter|dar|fazer|hacer|querer|vivir|viver)$/;
const accent=/[áéíóú]/u;

function agreement(it:boolean,{word,edge}:Step,base:Part,explicit:boolean):Part {
  const {features='',affix}=edge;
  const past=features.includes('VerbForm=Part Tense=Past');
  const plural=features.includes('Number=Plur'), feminine=features.includes('Gender=Fem');
  // Italian -e in comprate is cumulative. Spanish and Portuguese -as
  // represent two steps, each with an independently recoverable surface.
  if (!it && plural && word.endsWith('s') && (past || affix==='-as') && word!==edge.base) {
    const partial=affix.length>2?affix.slice(0,-1):'';
    const singular=agreement(it,{word:word.slice(0,-1),edge:{...edge,affix:partial,
      features:features.replace('Plur','Sing'),operation:partial?undefined:'stem change'}},base,explicit);
    return attach({word,edge:{...edge,affix:'-s',operation:undefined}},singular,explicit);
  }
  if (past && (plural || feminine) && /[aei]$/.test(word)) {
    const form=word.slice(0,-1)+'o';
    const exponent=affix?affix.slice(0,-1)+'o':'';
    const masculine=attach({word:form,edge:{...edge,affix:exponent,
      features:features.replace('Fem','Masc').replace('Plur','Sing'),operation:exponent?undefined:'stem change'}},base,explicit);
    return attach({word,edge:{...edge,affix:'-'+word.at(-1),operation:undefined}},masculine,explicit);
  }
  const value=attach({word,edge},base,explicit);
  if (['im-','ir-','il-','i-'].includes(affix)) value.children[0].info.form='in';
  return value;
}

function search(language:RomanceLanguage,dict:Paradigms,input:string,explicit:boolean) {
  return searchMorphology(input,explicit,({word,pos,initial,finish,steps})=>{
    const pair=dict.compounds.get(word);
    if (pair && (!pos || pos==='N')) {
      const left=root(pair.left,pair.first), right=root(pair.right,pair.last);
      const spelling=word.slice(0,-pair.right.length);
      if (spelling!==pair.left)left.info.surface=spelling;
      finish(combine(word,{form:word,pos:'N',operation:'compound'},left,right,'combines with'),13);
    }
    const entry=dict.entries.get(word), edges=dict.edges(word,pos,initial);
    const tags=entry?.tags??[];
    for(const tag of tags) {
      if (pos && tag!==pos || pair && tag==='N')continue;
      const parents=edges.filter(e=>!e.features && e.to===tag);
      if (parents.length) {
        // A dictionary headword can have its own sense. After isolating
        // an outer derivation, retain that reading alongside its ancestry.
        // A verb-derived adjective used as a nominalization base need
        // not imply the verb is active in the selected sense.
        const outer=steps.at(-1)?.edge;
        const standalone=outer && !outer.features && (!outer.affix.endsWith('-') || /^(?:i[lnmr]?|des|dis)-$/.test(outer.affix));
        if (steps.length>=2 && steps[0].edge.operation!=='zero inflection' && standalone) {
          const adjective=tag==='Adj' && parents.some(e=>e.from==='V');
          const participle=adjective && parents.some(e=>/^-[ai](?:to|do)$/.test(e.affix));
          const lexical=entry?.simple || tags.length>1 || participle || parents.every(e=>e.inferred);
          if(lexical || adjective)finish(root(word,tag),lexical?12:2,true);
        }
        continue;
      }
      finish(root(word,tag),entry?.simple?3:1,initial && !entry?.simple);
    }
    if (entry?.simple && !entry.tags.length) finish(part(word,{form:word}),2,true);
    return edges;
  },(step,base,zero)=>agreement(language==='it',step,base,zero));
}

// A clitic needs an independently licensed host. Portuguese also permits
// enclisis with a finite indicative (escreveu-nos, compraram-no).
function portugueseHosts(surface:string,pronoun:string) {
  if (/^l[oa]s?$/.test(pronoun)) {
    // Final r, s or z falls before lo/la. Preserve the accent of pôr.
    const stem=surface.replace(/[áêô]$/u,unaccent);
    const forms=[surface+'s',stem+'z'];
    if (/[áêiíô]$/.test(surface))forms.push(surface==='pô'?'pôr':stem+'r');
    return forms;
  }
  if (pronoun==='nos' && surface.endsWith('mo'))return [surface+'s'];
  const nasal=/(?:m|ão|õe)$/.test(surface);
  if (pronoun!=='nos' && /^n[oa]s?$/.test(pronoun) && !nasal)return [];
  if (/^[oa]s?$/.test(pronoun) && (nasal || /[rsz]$/.test(surface)))return [];
  return [surface];
}

function clitics(language:RomanceLanguage,dict:Paradigms,word:string,explicit:boolean) {
  const match=language==='pt' ? /^(.+?)-(me|te|se|lhe|lhes|nos|vos|[ln]?[oa]s?)$/.exec(word):
    language==='es'?/^(.+?)(me|te|se|nos|os)?(l[oa]s?|les?|me|te|se|nos|os)$/.exec(word):
    /^(.+?)(me|te|se|ce|ve|glie)?(l[oaie]|mi|ti|ci|vi|si|ne|gli)$/.exec(word);
  if(!match || match[1].length<2)return [];
  const surface=match[1], pronouns=match.slice(2).filter(Boolean);
  if (pronouns.length===2 && !/^(?:l[aoie]s?|ne)$/.test(pronouns[1])) return [];
  const bases=new Set(language==='pt'?portugueseHosts(surface,pronouns[0]):[surface]);
  if(language==='es') {
    if(accent.test(surface)) bases.add(surface.replace(/[áéíóú]/gu,s=>unaccent(s)));
    if (pronouns[0]==='nos' && surface.endsWith('mo')) bases.add(surface.slice(0,-2).replace(/[áéíóú]/gu,s=>unaccent(s))+'mos');
  } else if(language==='it') {
    if(surface.endsWith('r'))bases.add(surface+'e');
    const short=surface.replace(/^(da|di|fa|sta|va)(.)$/,(_,verb,final)=>final===pronouns[0][0]?verb:surface);
    if (short!==surface || pronouns[0].startsWith('gli')) {
      bases.add(short==='da'?'dà':short==='di'?'dì':short);
    }
  }
  const forms:Candidate[]=[];
  for(const host of bases) {
    if(!dict.has(host))continue;
    for(const item of search(language,dict,host,explicit)) {
      const {tree}=item;
      const features=tree.info.features;
      const finite=language==='pt' && features?.startsWith('Mood=Ind') && !features.includes('Tense=Fut');
      if (!isVerb(tree) || features && !finite && !/Mood=Imp|VerbForm=Ger|VerbForm=Inf/.test(features)) continue;
      if (!tree.info.features && !(language==='it'?/(?:re|rre)$/:/[aáeiíoô]r$/).test(host))continue;
      let base=tree;
      let form=surface;
      for(const [i,pronoun] of pronouns.entries()) {
        const clitic=(language==='pt'?'-':'')+pronoun;
        const middle=i===0 && pronouns.length===2;
        // Spanish dame and darse gain written stress only after the
        // second clitic. Italian mi/ti/etc. surface as me/te before lo.
        const joined=middle && language==='es' && (!tree.info.features || /^(?:da|di|ve|pon|ten|haz|sal)$/u.test(host))?host:form;
        const ending=middle && language==='it' ? (pronoun==='glie'?'gli':pronoun.replace(/e$/,'i')) : clitic;
        const head=asBase(base);
        if(joined!==base.label)head.info.surface=joined;
        const label=joined+ending;
        const pronounForm=language==='pt' && /^([ln])[ao]s?$/.test(pronoun) && pronoun!=='nos'
          ? pronoun.slice(1) : ending.replace(/^-/u,'');
        base=combine(label,{form:label,pos:'V',operation:'cliticisation',features:tree.info.features},
          head,part('-'+ending.replace(/^-/u,''),{form:pronounForm,pos:'Pron',roles:'clitic',surface:ending}),'attaches',undefined,true);
        form+=clitic;
      }
      if(form===word)forms.push({tree:base,score:item.score+6,uncertain:true});
    }
  }
  return forms;
}

function reading(tree:Part) {
  const {pos,operation,features}=tree.info;
  if (!features) return [pos,operation].filter(Boolean).join(' · ')||tree.label;
  const {Person,Number:count,Gender,Mood,Tense,VerbForm}=Object.fromEntries(features.split(' ').map(x=>x.split('=')));
  const cell=[Mood??VerbForm,Tense].filter(Boolean).join('.');
  const person=(Person||Gender||'')+(count==='Plur'?'PL':count==='Sing'?'SG':'');
  return [pos,person,cell,tree.children[0]?.label].filter(Boolean).join(' · ');
}

function rank(language:RomanceLanguage,dict:Paradigms,word:string,choices:Candidate[],options:WordOptions) {
  const pos=posNames[options.pos?.trim().toLowerCase()??''];
  const context=options.context?.normalize('NFC').trim().toLowerCase()??'';
  const tokens:string[]=context.match(/\p{L}+/gu)??[];
  const index=tokens.indexOf(word);
  const prior=index<0?tokens:tokens.slice(0,index);
  const subject=prior.at(-1)??'', person=persons[language][subject];
  const article=articles[language].test(subject);
  const feminine=/^(?:la|le|una|las|unas|a|as|uma|umas|da|das)$/.test(subject);
  const plural=/^(?:le|gli|i|las|los|unos|unas|os|as|uns|umas|dos|das)$/.test(subject);
  const marker=prior.at(person?-2:-1)??'';
  const subjunctive=/^(?:che|que)$/.test(marker) || language==='pt' && /^(?:quando|se)$/.test(marker) ||
    /subjuntivo|congiuntivo|subjunctive|虚拟式/u.test(context);
  const imperative=(!prior.length && context.endsWith('!'))||/imperativo|imperative|祈使/u.test(context);
  const past=/\b(?:ayer|anoche|ieri|ontem|passato|pasado|pretérito|yesterday)\b|过去式/u.test(context);
  const motion=/^(?:a|al|alla|para|à|ao|até)$/.test(tokens[index+1]??'');
  const crowded=choices.length>6 && new Set(choices.filter(({tree})=>isVerb(tree) && tree.info.features)
    .map(({tree})=>tree.children[0]?.label)).size>1;
  return choices.map(({tree,score,uncertain})=>{
    const {pos:tag,features='',operation}=tree.info;
    const stem=tree.children[0]?.label??'';
    const has=(key:string)=>features.includes(key);
    let priority=pos?(pos===tag?80:-80):0;
    if (tag==='N') {
      if (article)priority+=26;
      if (operation==='compound')priority+=4;
      if (operation==='inflection' && has('Number=Plur'))priority+=language==='it' && word.endsWith('a')?6:2;
      if (language==='es' && word.endsWith('os') && stem.endsWith('e'))priority-=2;
      if (!operation && !person && !auxiliary.test(subject)) {
        const nominalEnding=language==='it' ? /[ae]$/.test(word) && !/bile$/.test(word) : /a$/.test(word);
        priority+=nominalEnding?5:1;
      }
      if (operation==='derivation' && /(?:tor[ei]|dor|zione|ción|ção|idad|idade|ità)$/.test(word))priority+=3;
    }
    if (tag==='Adv' && word.endsWith('mente')) priority+=6;
    if (tag==='Adj' && (has('Gender=Fem') || operation==='derivation')) priority+=1;
    if (language==='es' && tag==='Adj' && word.endsWith('ces') && stem.endsWith('z'))priority+=4;
    if (tag==='Adj' && operation==='derivation' && /(?:bile|ale)$/.test(word)) priority+=5;
    if (tag==='Adj' && has('Number=Plur') && !article &&
        !/(?:dor|tore|ista|ante|ino|ico)$/.test(stem) && (has('Gender=Fem') || /(?:e|il|le)$/.test(stem))) priority+=3;
    if (tag==='V') {
      if (person) {
        priority+=20;
        if(has('Person='+person[0]))priority+=9;
        if(has('Number='+(person[1]==='p'?'Plur':'Sing')))priority+=6;
      }
      if (has('VerbForm=Part')) {
        if(auxiliary.test(subject))priority+=24;
        if(has('Tense=Past'))priority+=has('Number=Plur')?5:2;
      }
      if (has('VerbForm=Ger'))priority+=3;
      if (has('VerbForm=Inf'))priority+=/^(para|por|de|sem|ao)$/.test(marker)?22:-2;
      if (has('Mood=Sub'))priority+=subjunctive?14:-2;
      if (has('Mood=Imp'))priority+=imperative?21:-4;
      if (has('Mood=Ind') && has('Tense=Past'))priority+=past?8:-1;
      if (has('Tense=Pqp'))priority+=/mais-que-perfeito|pluperfect/.test(context)?10:-2;
      if (has('Mood=Cnd') && /condicional|condizionale|conditional/.test(context))priority+=8;
      if (commonVerb.test(stem))priority+=3;
      // Reserve space for more cells of an attested verb when several
      // competing lemmas would overflow the six-choice picker.
      if (crowded && dict.entries.get(stem)?.simple)priority+=3;
      if (stem==='ir' && motion)priority+=10;
      if (stem==='ser' && !motion)priority+=1;
      if (!features && /(?:re|[aei]r)$/.test(word))priority+=2;
      if (operation==='cliticisation')priority+=word.includes('-') || accent.test(word) ? 5:-5;
      if (operation==='cliticisation' && language==='pt' && !features && /-l[oa]s?$/.test(word))priority+=4;
    }
    if (article && (tag==='N'||tag==='Adj')) {
      if (feminine && has('Gender=Fem'))priority+=2;
      if (plural && has('Number=Plur'))priority+=5;
      if (!plural && has('Number=Plur'))priority-=4;
    }
    return {tree,reading:reading(tree),priority,score,uncertain:uncertain||!!pos&&pos!==tag};
  });
}

export function romanceAnalyzer(language:RomanceLanguage,data:Parameters<typeof createParadigms>[1]) {
  const dict=createParadigms(language,data);
  const rules:WordRules={
    language,accepts:word=>/^[\p{Script=Latin}\p{M}'’-]+$/u.test(word),
    segmentForms:dict.segmentForms,
    analyze(word,explicit) {
      if(word.length>64)return [];
      return [...search(language,dict,word,explicit),...clitics(language,dict,word,explicit)];
    },
    rank:(word,choices,options)=>rank(language,dict,word,choices,options),
  };
  function recognizes(source:string) {
    const word=source.trim().normalize('NFC').toLowerCase();
    return word.length<=64 && (dict.has(word) || !!clitics(language,dict,word,false).length);
  }
  function analyze(input:string,options:WordOptions={language,convention:'standard'}) {
    return analyzeMorphology(input,options,rules);
  }
  return {analyze,recognizes};
}
