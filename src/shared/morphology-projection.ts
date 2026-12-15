import type { Branch, ProjectionBuilder } from './projection';
import type { MorphologyTheory } from './tree-theory';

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
const functional = (features?: string) => {
  if (features?.includes('Number=')) return 'Num';
  if (features?.includes('Degree=')) return 'Deg';
  if (features?.includes('Tense=')) return 'T';
  if (features?.includes('Case=')) return 'Case';
  if (features?.includes('Aspect=')) return 'Asp';
  return 'Infl';
};

// Word-based modes encode an operation on a base; a realization is not
// necessarily a segment. Only source-supported boundaries become items.
export function morphologyProjection(builder: ProjectionBuilder, config: MorphologyTheory) {
  const {root,make} = builder;
  const {framework} = config;
  function distributed(node: Branch): Branch {
    const tag = category(node.morph?.pos);
    if (!node.children.length) {
      if (!tag || !node.morph?.roles?.split(', ').some(role=>role==='root' || role==='head') || node.morph.operation) return node;
      const root = make('√' + terminal(node).toUpperCase(),[],node);
      root.morph = {...node.morph,pos:undefined,roles:'root'};
      const head = make(tag + ' ∅');
      head.morph = {roles:'categoriser',operation:'zero'};
      const phrase = make(tag+'P',[root,head]);
      phrase.morph = {form:terminal(node),pos:node.morph.pos,operation:'categorisation'};
      return phrase;
    }
    const parts = node.children.map(distributed);
    const exponentAt = node.children.findIndex(affix);
    const inflected = inflection(node);
    const name = inflected ? functional(node.morph?.features) : tag;
    if (!name) return {...node,children:parts};
    if (exponentAt >= 0 && parts.length === 2) {
      const source = parts[exponentAt];
      const changesClass = node.morph?.pos !== node.children[1-exponentAt]?.morph?.pos;
      const head = inflected || changesClass ? name : 'Mod';
      const exponent = source.morph?.surface || terminal(source);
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
      if (framework === 'lexeme' && node.morph?.pos) return {...node,label:terminal(node).toUpperCase()};
      return node;
    }
    const bases = node.children.filter(item => !affix(item));
    const exponent = node.children.find(affix);
    if (!bases.length) return node;
    const kind = node.morph?.operation ?? 'formation';
    const inputs = bases.map(derive);
    const expression = exponent ? exponent.label : kind;
    const output = terminal(node);
    if (framework === 'process') {
      return {...node,children:inputs,morph:{...node.morph,operation:expression + ' → ' + output}};
    }
    if (framework === 'lexeme') {
      const rule = [bases.map(item => item.morph?.pos || '?').join('+'), node.morph?.pos || '?'].join(' → ');
      return {...node,label:inflection(node) ? output : output.toUpperCase(), children:inputs,
        morph:{...node.morph,operation:inflection(node) ? cell(node) : rule + ' · ' + expression}};
    }
    return {...node,children:inputs};
  }
  if (framework === 'distributed') return distributed(root);
  if (framework === 'paradigm') {
    const stem = inflection(root) && root.children.find(node => !affix(node)) || root;
    const lexeme = make(terminal(stem).toUpperCase());
    lexeme.morph = {form:terminal(stem),roles:'lexeme',pos:stem.morph?.pos};
    const position = make(inflection(root) ? cell(root) : '?');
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
