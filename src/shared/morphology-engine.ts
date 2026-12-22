import { treeDiagramSchema, type Analysis, type Morphology, type TreeDiagram } from './tree-diagram';

export type Category = 'N' | 'V' | 'Adj' | 'Adv';
export type Edge = {
  base: string; from: Category; to: Category; affix: string; weight: number;
  features?: string; operation?: string; surface?: string; inferred?: boolean;
};

export type Part = { label: string; info: Morphology; children: Part[]; references?: { from: number; to: number; relation: string; range?: string }[] };
export const part = (label: string, info: Morphology, ...children: Part[]): Part => ({ label, info, children });
export const root = (form: string, pos?: string, bound = false) => part(form, { form, pos, roles: bound ? 'root, bound' : 'root, free' });
export const asBase = (base: Part, stem = false): Part => ({
  ...base, info: { ...base.info, roles: [base.info.roles, 'base', stem && 'stem'].filter(Boolean).join(', ') },
});
export function combine(label: string, info: Morphology, a: Part, b: Part, relation: string, range?: string, reverse = false) {
  return { ...part(label, info, a, b), references: [{ from: reverse ? 1 : 0, to: reverse ? 0 : 1, relation, range }] };
}
function affix(word: string, base: Part, form: string, pos: string, position: 'prefix' | 'suffix', features?: string, surface?: string) {
  const stem = asBase(base, !!features);
  const prefix = position === 'prefix';
  const realization = surface ?? form;
  const mapped = prefix ? word.slice(realization.length) : word.slice(0, -realization.length);
  if (mapped !== base.label) stem.info.surface = mapped;
  const aff = part(prefix ? form + '-' : '-' + form, { form, roles: position, surface: realization, features });
  return combine(word, { form: word, pos, operation: features ? 'inflection' : 'derivation', features },
    prefix ? aff : stem, prefix ? stem : aff, 'attaches', undefined, !prefix);
}
export function diagram(tree: Part, analysis: Analysis): TreeDiagram {
  const nodes: TreeDiagram['nodes'] = [];
  const visit = (p: Part): string => {
    const id = 'n' + (nodes.length + 1);
    const node: TreeDiagram['nodes'][number] = { id, label: p.label, morph: { ...p.info }, children: [] };
    nodes.push(node);
    node.children = p.children.map(visit);
    for (const ref of p.references ?? []) {
      const from = nodes.find(item => item.id === node.children[ref.from])!.morph!;
      from.links = [...from.links ?? [], { target: node.children[ref.to], relation: ref.relation, range: ref.range }];
    }
    return id;
  };
  return treeDiagramSchema.parse({ root: visit(tree), nodes, analysis });
}

export function zero(base: Part, pos: string, explicit: boolean, features?: string) {
  const info = { form: base.label, pos, features, operation: features ? 'zero inflection' : 'conversion' };
  const stem = asBase(base, !!features);
  return explicit ? combine(base.label, info, stem, part('∅', { form: '∅', roles: 'zero', features }), 'attaches', undefined, true)
    : part(base.label, info, stem);
}

export type Candidate = { tree: Part; score: number; uncertain?: boolean };
export type Step = { word: string; edge: Edge };
type Path = { word: string; pos?: Category; steps: Step[] };

export function attach({word,edge}: Step, base: Part, explicit: boolean) {
  const {to,features,operation} = edge;
  if (operation === 'zero inflection') return zero(base,to,explicit,features);
  if (operation) return part(word,{form:word, pos:to, operation, features},asBase(base,true));
  const prefix = edge.affix.endsWith('-');
  const form = prefix ? edge.affix.slice(0,-1) : edge.affix.slice(1);
  return affix(word,base,form,to,prefix ? 'prefix' : 'suffix',features,edge.surface);
}

type Expansion = Path & {
  initial: boolean;
  resolve: (word: string, pos?: Category) => Part | undefined;
  finish: (base: Part, bonus: number, uncertain?: boolean, partial?: boolean) => void;
};

// Adapted from Crosstem's derived_from breadth-first traversal (MIT, see
// public/licenses/english-morphology). Keep the entire typed path, not just
// the winning root. Visited sets must be path-local: two readings can
// converge on exactly the same lexeme, e.g. both parses of "unlockable".
export function searchMorphology(input: string, explicit: boolean, expand: (path: Expansion) => Edge[],
  apply = attach, fallback?: (word: string, pos?: Category) => Candidate[]) {
  const memo = new Map<string, Candidate[]>();
  function search(form: string, expected?: Category, depth = 0): Candidate[] {
    if (depth > 8 || form.length > 64) return [];
    const key = form + ':' + (expected ?? '') + ':' + (depth === 0);
    if (memo.has(key)) return memo.get(key)!;
    const found: Candidate[] = [];
    const partial: Candidate[] = [];
    memo.set(key,found);
    const resolve = (base: string, pos?: Category) => search(base,pos,depth+1)[0]?.tree;
    const queue: Path[] = [{word:form, pos:expected, steps:[]}];
    for (const {word,pos,steps} of queue) {
      const finish = (base: Part, bonus: number, uncertain = false, incomplete = false) => {
        const tree = steps.reduceRight((stem,step) => apply(step,stem,explicit),base);
        const score = steps.reduce((value,{edge}) => value + edge.weight,bonus);
        const into = incomplete ? partial : found;
        into.push({ tree, score, uncertain: uncertain || steps.some(({edge}) => edge.inferred) });
      };
      const edges = expand({word,pos,steps,initial:!depth && !steps.length,resolve,finish});
      if (steps.length >= 12) continue;
      for (const edge of edges) {
        if (queue.length >= 96 || steps.some(step => step.word === edge.base)) continue;
        if (edge.inferred && steps.filter(step => step.edge.inferred).length >= 3) continue;
        queue.push({word:edge.base, pos:edge.from, steps:[...steps,{word,edge}]});
      }
    }
    if (!found.length && partial.length) found.push(...partial);
    if (!found.length && fallback) found.push(...fallback(form,expected));
    return found.sort((a,b) => b.score - a.score);
  }
  return search(input);
}

export type WordOptions = Pick<Analysis, 'convention' | 'context' | 'pos'> & { language?: string };
export type WordRules = {
  language: string;
  normalize?: (text:string) => string;
  accepts: (word: string) => boolean;
  extraInput?: (word:string) => boolean;
  analyze: (word: string, explicit: boolean) => Candidate[];
  segmentForms: (tokens: string[]) => Iterable<string>;
  preferSegmentForms?: boolean;
  allowHyphenatedSegments?: boolean;
  allowApostropheSegments?: boolean;
  // An overt written step can sit immediately inside zero agreement.
  stepView?: (tree: Part) => Part;
  // A discontinuous exponent may occupy two positions in written input.
  segmentView?: (tree: TreeDiagram) => TreeDiagram;
  segmentRole?: (written: string, actual?: string) => boolean;
  rank: (word: string, parts: Candidate[], options: WordOptions) => {
    tree: Part; reading: string; priority: number; score: number; uncertain?: boolean;
  }[];
};
