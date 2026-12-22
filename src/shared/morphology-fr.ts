import { attach, combine, part, root, searchMorphology, type Candidate, type Category, type Part, type Step, type WordOptions, type WordRules } from './morphology-engine';
import { analyzeMorphology } from './morphology-input';
import { frenchCompound, frenchEdges, frenchEntry, frenchSegmentForms } from './morphology-fr-lexicon';
export { isFrenchWord } from './morphology-fr-lexicon';

function agreement({word,edge}: Step, base: Part, explicit: boolean): Part {
  const {features,affix} = edge;
  if (features && affix) {
    const plural = features.includes('Number=Plur') && word.endsWith('s');
    const participle = features.includes('VerbForm=Part Tense=Past');
    const feminine = features.includes('Gender=Fem');
    // Gender and number after an overt participle or feminine adjective
    // have their own layers. A finite ending such as -ons remains one item.
    if (plural && affix.length > 2 && (participle || feminine && affix === '-es') ||
        participle && feminine && !plural && word.endsWith('e')) {
      const inner = word.slice(0,-1);
      const remaining = affix.slice(0,-1);
      const stem = agreement({word:inner,edge:{...edge,
        affix:remaining.length > 1 ? remaining : '',
        operation:remaining.length > 1 ? undefined : 'stem change',
        features:plural ? features.replace('Plur','Sing') : features.replace('Fem','Masc'),
      }},base,explicit);
      return attach({word,edge:{...edge,affix:plural ? '-s' : '-e'}},stem,explicit);
    }
  }
  const result = attach({word,edge},base,explicit);
  if (['im-','ir-','il-'].includes(affix)) result.children[0].info.form = 'in';
  return result;
}

function french(word:string, explicit:boolean) {
  return searchMorphology(word,explicit,({word,pos,steps,initial,finish})=>{
    const pair = frenchCompound(word);
    if (pair && (!pos || pos === 'N')) {
      const left = root(pair.left,pair.pos), right = root(pair.right,'N');
      const spelling = word.slice(0,-pair.right.length);
      if (pair.left !== spelling) left.info.surface = spelling;
      finish(combine(word,{form:word,pos:'N',operation:'compound'},left,right,'combines with'),10);
    }
    const entry = frenchEntry(word);
    const edges = frenchEdges(word,pos,initial);
    // With two nominal candidates (lance, lancer), spelling alone cannot
    // decide the direction. Keep the verb intact as a competing base.
    const conversions = edges.filter(e=>e.inferred && e.to === 'V' && /^-(er|ir)$/.test(e.affix));
    if (conversions.length) {
      const direct = conversions.some(e=>e.base + e.affix.slice(1) === word);
      const ambiguous = steps.some(step=>!step.edge.features) || steps.length && !direct && entry?.tags.includes('N');
      finish(root(word,'V'),ambiguous ? 12 : 1,true);
    }
    // An independent headword can coincide with an inflection (avions)
    // or have a different category from a derivation of the same spelling.
    for (const tag of entry?.tags ?? []) {
      if (pos && tag !== pos || pair && tag === 'N' || edges.some(e=>!e.features && e.to === tag)) continue;
      const node = root(word,tag);
      finish(node,entry?.simple ? 3 : 1,initial && !entry?.simple);
    }
    if (entry?.simple && !entry.tags.length) finish(part(word,{form:word}),2,true);
    return edges;
  },agreement);
}

const posNames: Record<string,Category> = {
  n:'N',nom:'N',noun:'N',substantif:'N',名词:'N',名詞:'N',v:'V',verb:'V',verbe:'V',动词:'V',動詞:'V',
  a:'Adj',adj:'Adj',adjectif:'Adj',adjective:'Adj',形容词:'Adj',形容詞:'Adj',
  adv:'Adv',adverbe:'Adv',adverb:'Adv',副词:'Adv',副詞:'Adv',
};
const persons: Record<string,string> = {je:'1',j:'1',tu:'2',il:'3',elle:'3',on:'3',nous:'1',vous:'2',ils:'3',elles:'3'};

// Short grammatical labels keep the contrasting person visible in the
// candidate picker. The original features remain on the constituent.
function readingFor(tree:Part) {
  const {pos,features,operation} = tree.info;
  if (!features) return [pos,operation].filter(Boolean).join(' · ') || tree.label;
  const {Person,Number:count,Gender,Mood,Tense,VerbForm} = Object.fromEntries(features.split(' ').map(x=>x.split('=')));
  const agreement = (Person || Gender || '') + (count === 'Plur' ? 'PL' : count === 'Sing' ? 'SG' : '');
  const cell = [Mood || VerbForm,Tense].filter(Boolean).join('.');
  return [pos,agreement,cell,tree.children[0]?.label].filter(Boolean).join(' · ');
}

function rank(word:string, parts:Candidate[], options:WordOptions) {
  const pos = posNames[options.pos?.trim().toLowerCase() ?? ''];
  const context = options.context?.normalize('NFC').toLowerCase().trim() ?? '';
  const tokens: string[] = context.match(/\p{L}+/gu) ?? [];
  const at = tokens.indexOf(word);
  const before = at >= 0 ? tokens.slice(0,at) : tokens;
  const subject = before.at(-1) ?? '';
  const person = persons[subject];
  const plural = /^(nous|vous|ils|elles|les|des|mes|tes|ses|nos|vos|leurs|ces|deux|plusieurs)$/.test(subject);
  const noun = /^(le|la|l|un|une|du|les|des|mon|ma|mes|tes|ses|nos|vos|leurs|ce|ces|deux|plusieurs)$/.test(subject);
  const feminine = /^(la|une|ma|ta|sa|cette)$/.test(subject);
  const subjunctive = /^(que|qu)$/.test(before.at(-2) ?? '') || /subjonctif|subjunctive|虚拟式/.test(context);
  const imperative = /impératif|imperative|祈使/.test(context) || !before.length && context.endsWith('!');
  const participle = /^(ai|as|a|avons|avez|ont|suis|es|est|sommes|êtes|sont|avoir|être)$/.test(subject);
  return parts.map(({tree,score,uncertain})=>{
    const {pos:tag,operation,features=''} = tree.info;
    const match = (key:string,value:string) => features.includes(key + '=' + value);
    let priority = pos ? tag === pos ? 50 : -50 : 0;
    if (!operation && tag === 'N') priority += /[sxz]$/.test(word) ? 3 : 1;
    if (!operation && tag === 'V') priority += 1;
    if (!operation && tag === 'V' && /(?:er|ir|re)$/.test(word)) priority++;
    if (features && tag === 'V' && ['être','avoir','aller','faire'].includes(tree.children[0]?.label)) priority += 3;
    if (tag === 'V' && match('Person','1') && word.endsWith('ons')) priority += 2;
    if (tag === 'N' && operation === 'inflection' && match('Number','Plur')) priority++;
    if (tag === 'Adj' && operation === 'derivation' && /[ai]ble$/.test(word)) priority += 2;
    const nominal = operation === 'inflection' ? tree.children[0] : tree;
    if (tag === 'N' && nominal?.info.operation === 'derivation' &&
        nominal.children[0].info.pos === 'V' && /^-(euse|eur|rice|ant|ante)$/.test(nominal.children[1].label)) priority += 2;
    if (tag === 'Adj' && operation === 'inflection' && (match('Gender','Fem') ||
        /^(noir|jaune|vert|rouge|blanc|bleu|gris|violet|brun)s?$/.test(word))) priority += 2;
    if (match('VerbForm','Part') && match('Tense','Past') && (match('Gender','Fem') ||
        /[éui]s$/.test(word) && !parts.some(candidate=>candidate.tree.info.features?.includes('Mood=Ind')))) priority += 2;
    if (person) {
      if (tag === 'V') priority += 12;
      if (match('Person',person)) priority += 8;
    }
    if (noun && tag === 'N') priority += 12;
    if (plural && match('Number','Plur') || (noun || person) && !plural && match('Number','Sing')) priority += 6;
    if (feminine && match('Gender','Fem')) priority += 4;
    if (participle && match('VerbForm','Part')) priority += 12;
    if (match('Mood','Sub')) priority += subjunctive ? 7 : -2;
    if (match('Mood','Imp')) priority += imperative ? 14 : -3;
    if (match('Tense','Imp') && /imparfait|imperfect/.test(context)) priority += 4;
    const reading = readingFor(tree);
    return {tree,reading,priority,score,uncertain:uncertain || !!pos && pos !== tag};
  });
}

const frenchRules: WordRules = {
  language:'fr', accepts:word=>/^[\p{Script=Latin}\p{M}'’-]+$/u.test(word),
  analyze:french, segmentForms:frenchSegmentForms, rank,
};

export function analyzeFrenchWord(input: string, options: WordOptions = {convention:'standard',language:'fr'}) {
  return analyzeMorphology(input,options,frenchRules);
}
