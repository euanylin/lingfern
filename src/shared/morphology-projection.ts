import type { Branch, ProjectionBuilder } from './projection';
import type { MorphologyTheory } from './tree-theory';
import { alphabets } from './morphology-routes';

const category = (pos?: string) => {
  if (!pos) return;
  if (/^(?:n|noun)$/i.test(pos)) return 'n';
  if (/^(?:v|verb)$/i.test(pos)) return 'v';
  if (/^(?:a|adj|adjective)$/i.test(pos)) return 'a';
  if (/^adv$/i.test(pos)) return 'adv';
};
const affix = (node: Branch) => /(?:pre|suf|in|circum)fix|exponent/.test(node.morph?.roles ?? '');
const terminal = (node: Branch) => node.morph?.form ?? node.label;
const cell = (node: Branch) => node.morph?.features || node.morph?.operation || 'form';
const inflection = (node: Branch) => /inflection|suppletion|alternation|ablaut|stem change/.test(node.morph?.operation ?? '') || !!node.morph?.features;
const functional = (features: string | undefined, romance: boolean) => {
  // A finite Romance ending can realise mood, tense, person and number
  // together. A single Number feature does not exhaust its function.
  if (romance && features?.includes('Mood=')) return 'Infl';
  if (romance && features?.includes('Gender=Fem Number=Sing')) return 'Agr';
  if (romance && features?.includes('VerbForm=Part') && features.includes('Gender=Masc Number=Sing')) return 'Part';
  if (features?.includes('Number=')) return 'Num';
  if (features?.includes('Degree=')) return 'Deg';
  if (features?.includes('Tense=')) return 'T';
  if (features?.includes('Case=')) return 'Case';
  if (features?.includes('Aspect=')) return 'Asp';
  return 'Infl';
};

// Word-based modes encode an operation on a base; a realization is not
// necessarily a segment. Only source-supported boundaries become items.
export function morphologyProjection(builder: ProjectionBuilder, config: MorphologyTheory, language = 'en') {
  const {root,make} = builder;
  const romance = /^(?:fr|it|es|pt)(?:-|$)/i.test(language);
  const paradigms=/^(?:de|ru|pl|hu|fi)(?:-|$)/i.test(language);
  const personalInfinitive=/^pt(?:-|$)/i.test(language);
  const turkish=/^tr(?:-|$)/i.test(language);
  const upper=(word:string)=>turkish?word.toLocaleUpperCase('tr'):word.toUpperCase();
  const malindo=/^(?:id|ms)(?:-|$)/i.test(language);
  const local=Object.hasOwn(alphabets,language.split('-')[0].toLowerCase());
  const clitic=(node:Branch)=>(local || malindo || /^(?:it|es|pt|fi)(?:-|$)/i.test(language)) && node.morph?.operation==='cliticisation';
  const exponentOf=(node:Branch)=>affix(node) || turkish && node.morph?.roles==='zero' ||
    local && /^(?:clitic|copy|zero|pattern)$/.test(node.morph?.roles??'') ||
    malindo && (node.morph?.roles==='clitic' || node.morph?.roles==='copy' || node.morph?.roles==='negator');
  const {framework} = config;
  function inflectionHead(node:Branch) {
    const features=node.morph?.features;
    if(turkish || local){
      const layer=node.children.find(exponentOf)?.morph?.features??features;
      if(layer?.includes('Person[psor]='))return 'Poss';
      if(layer?.includes('Case='))return 'Case';
      if(layer?.includes('Person=') || local && layer?.includes('Person[obj]='))return 'Agr';
      if(layer?.includes('Voice=') || local && layer?.includes('Focus='))return 'Voice';
      if(layer?.includes('Polarity=Neg'))return 'Neg';
      if(layer?.includes('VerbForm=Part'))return 'Part';
      if(layer?.includes('Aspect='))return 'Asp';
      if(layer?.includes('Mood='))return 'Mood';
      return functional(layer,false);
    }
    if(malindo && features?.includes('Voice='))return 'Voice';
    if(paradigms && features) {
      const inner=node.children.find(child=>child.morph?.pos)?.morph?.features;
      if(features.includes('Person[psor]') && !inner?.includes('Person[psor]'))return 'Poss';
      if(features.includes('Voice=Mid') && inner?.includes('Voice=Act'))return 'Voice';
      if(features.includes('Degree='))return 'Deg';
      if(features.includes('Case='))return 'Case';
      if(features.includes('Mood=') || features.includes('Person='))return 'Infl';
      if(features.includes('VerbForm=Part'))return 'Part';
    }
    return functional(features,romance);
  }
  function distributed(node: Branch): Branch {
    const tag = category(node.morph?.pos);
    if (!node.children.length) {
      if (!tag || !node.morph?.roles?.split(', ').some(role=>role==='root' || role==='head') || node.morph.operation) return node;
      const root = make('√' + upper(terminal(node)),[],node);
      root.morph = {...node.morph,pos:undefined,roles:'root'};
      const head = make(tag + ' ∅');
      head.morph = {roles:'categoriser',operation:'zero'};
      const phrase = make(tag+'P',[root,head]);
      phrase.morph = {form:terminal(node),pos:node.morph.pos,operation:'categorisation'};
      return phrase;
    }
    const parts = node.children.map(distributed);
    // Keep the pronoun distinct from the host's finite ending. Otherwise
    // both enclitics of dámelo would repeat the same inflectional head.
    const attached=clitic(node);
    const exponentAt = node.children.findIndex(item=>exponentOf(item) || attached && item.morph?.roles==='clitic');
    const inflected = attached || inflection(node);
    const name = attached?'Cl':personalInfinitive && node.morph?.features?.includes('VerbForm=Inf')?'Infl':
      inflected ? inflectionHead(node) : tag;
    if (!name) return {...node,children:parts};
    if (exponentAt >= 0 && parts.length === 2) {
      const source = parts[exponentAt];
      const changesClass = node.morph?.pos !== node.children[1-exponentAt]?.morph?.pos;
      const head = inflected || changesClass ? name : 'Mod';
      // The surface can start with a joiner or a Hangul final. It
      // belongs at a word boundary, never at the edge of a display label.
      const spelling=source.morph?.surface;
      const exponent=local && spelling && /(?:^\u200c|\u200c$|^[\u11a8-\u11c2])/u.test(spelling)
        ?terminal(source):spelling || terminal(source);
      source.label = head + ' ↔ ' + exponent;
      source.morph = {...source.morph,roles:inflected ? 'functional head' : changesClass ? 'categoriser' : 'modifier',
        links:[{target:parts[1-exponentAt].id,relation:'selects'}]};
    } else if (inflected && parts.length === 1) {
      const head = make(name);
      head.morph = {roles:'functional head',features:node.morph?.features};
      parts.push(head);
    }
    const result = make(name+'P',parts,node);
    result.morph = {...node.morph,operation:node.morph?.operation === 'compound' ? 'compound' : 'Vocabulary Insertion',
      surface:node.morph?.surface ?? terminal(node)};
    return result;
  }
  function derive(node: Branch): Branch {
    if (!node.children.length) {
      if (framework === 'lexeme' && node.morph?.pos) return {...node,label:upper(terminal(node))};
      return node;
    }
    const bases = node.children.filter(item => !exponentOf(item));
    const exponent = node.children.find(exponentOf);
    if (!bases.length) return node;
    const kind = node.morph?.operation ?? 'formation';
    const inputs = bases.map(derive);
    const expression = exponent?.morph?.roles==='copy' && (malindo || local) ? 'reduplication' : exponent ? exponent.label : kind;
    const output = terminal(node);
    if (framework === 'process') {
      return {...node,children:inputs,morph:{...node.morph,operation:expression + ' → ' + output}};
    }
    if (framework === 'lexeme') {
      const rule = [bases.map(item => item.morph?.pos || '?').join('+'), node.morph?.pos || '?'].join(' → ');
      return {...node,label:inflection(node) ? output : upper(output), children:inputs,
        morph:{...node.morph,operation:inflection(node) ? cell(node) : rule + ' · ' + expression}};
    }
    return {...node,children:inputs};
  }
  if (framework === 'distributed') return distributed(root);
  if (framework === 'paradigm') {
    let stem = root;
    const pronouns:string[]=[];
    while (inflection(stem) || clitic(stem)) {
      if(clitic(stem))pronouns.unshift(...stem.children.filter(n=>n.morph?.roles==='clitic').map(n=>n.label));
      const base = stem.children.find(node=>!exponentOf(node));
      if (!base) break;
      stem = base;
      if (!romance && !paradigms && !malindo && !turkish && !local) break;
    }
    const lexeme = make(upper(terminal(stem)));
    lexeme.morph = {form:terminal(stem),roles:'lexeme',pos:stem.morph?.pos};
    const position = make([inflection(root) ? cell(root) : pronouns.length && romance?'VerbForm=Inf':'?',...pronouns].join(' · '));
    position.morph = {roles:'paradigm cell',links:[{target:lexeme.id,relation:'realises'}]};
    return {...root,children:[lexeme,position],morph:{...root.morph,operation:'Word and Paradigm'}};
  }
  if (framework === 'arrangement' && root.children.length) {
    const segments: Branch[] = [];
    function collect(node: Branch) {
      if (!node.children.length || node.children.length === 1 || (node.morph?.links ?? []).some(l => ['inside','copies','interleaves','around'].includes(l.relation))) {
        segments.push(node);
      } else node.children.forEach(collect);
    }
    if (root.children.length === 1) return root;
    root.children.forEach(collect);
    return {...root,children:segments,morph:{...root.morph,operation:'Item and Arrangement'}};
  }
  if (framework === 'lexeme' || framework === 'process') return derive(root);
  return root;
}
