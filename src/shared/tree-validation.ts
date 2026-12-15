import { orderedDependencyNodes, treeDiagramSchema, type TreeDiagram } from './tree-diagram';
import { isTraceLabel, labelIndex, movementPairs, withoutIndex } from './tree-movement';
import { headDirection, theoryConflict } from './tree-theory';

type Node = TreeDiagram['nodes'][number];
export type Diagnostic = {
  node:string; kind:'data'|'constraint'|'interpretation'|'variant'|'notation'; code:string;
};
const label = (node?: Node) => node ? withoutIndex(node.label).split('|')[0].replace(/⁰$/u,'') : '';
const punct = /^(?:PUNCT|[.,:;?!]|\x60\x60|'')$/u;
const bars = /^[A-Za-z]+[′']$/u;
export const lowerCopy = (name:string) => /^⟨[^⟩]+⟩[₀-₉]+$/u.test(name);
export const silentNode = (node: Node, parent?: Node) => !node.children.length && (
  isTraceLabel(node.label) || /^(?:∅(?:CAUSE)?|Ø|ε|\*[^*]*\*)$/u.test(label(node))
  || /^(?:T\[(?:past|pres|inf|modal)\]|C\[∅\])$/u.test(node.label)
  || /^(?:pro|PRO)$/.test(label(node)) && (!!labelIndex(node.label) || /^(?:S|NP|DP|TP|IP|vP|VP|-NONE-)$/.test(label(parent)))
  || ['T','I'].includes(label(parent)) && /^(?:past|pres|inf|modal)$/u.test(label(node))
);
export function surfaceNodes(tree: TreeDiagram) {
  if (tree.kind === 'dependency') return orderedDependencyNodes(tree);
  const map = new Map(tree.nodes.map(n => [n.id,n]));
  const paired = new Set(movementPairs(tree.nodes,tree.root,{explicitOnly:true,bare:tree.form==='bare'}).map(p => p.antecedent));
  const words:Node[] = [];
  function visit(node: Node, parent?: Node) {
    if (node.children.length) node.children.forEach(id => visit(map.get(id)!,node));
    else if (!silentNode(node,parent)) words.push(paired.has(node.id) ? {...node,label:withoutIndex(node.label)} : node);
  }
  visit(map.get(tree.root)!);
  return words;
}
export function syntaxTerminals(tree:TreeDiagram) {
  return surfaceNodes(tree).map(n=>n.label);
}
const normalized = (text:string) => text.normalize('NFC').replace(/[’‘]/gu,"'").replace(/[\s\u200b]+/gu,'');
const wordForm = (node:Node) => node.morph?.form ?? node.label.replace(/^-|-$/gu,'');
const surface = (node:Node) => node.morph?.surface ?? wordForm(node);
const segmented = (input:string) => /^(?:[[(]|# Lingfern)|[\n→+]|->/u.test(input);

export function diagnose(tree: TreeDiagram): Diagnostic[] {
  const valid = treeDiagramSchema.safeParse(tree);
  if (!valid.success) return [{node:tree?.root ?? '',kind:'data',code:valid.error.issues[0].message}];
  const map = new Map(tree.nodes.map(n => [n.id,n]));
  const parent = new Map(tree.nodes.flatMap(n => n.children.map(id => [id,n] as const)));
  const root = map.get(tree.root)!;
  const findings: Diagnostic[] = [];
  function flag(node:Node, kind:Diagnostic['kind'], code:string) { findings.push({node:node.id,kind,code}); }
  const analysis = tree.analysis, globalTheory = analysis?.theory;
  const original = analysis?.original.trim();
  if (analysis?.uncertain) flag(root,'interpretation','uncertain-reading');
  if (globalTheory && theoryConflict(globalTheory)) flag(root,'constraint','theory-conflict');
  if (analysis?.mode === 'morphology') {
    if (original && !segmented(original) && normalized(wordForm(root)).toLowerCase() !== normalized(original).toLowerCase()) {
      flag(root,'constraint','word-form');
    }
    const framework = globalTheory?.framework ?? 'morpheme';
    for (const node of tree.nodes) {
      const m = node.morph;
      if (!m) continue;
      const kids = node.children.map(id => map.get(id)!);
      const siblings = parent.get(node.id)?.children;
      for (const link of m.links ?? []) {
        if (framework === 'morpheme' && link.relation === 'attaches' && !siblings?.includes(link.target)) flag(node,'constraint','attachment-base');
        if (link.relation === 'copies' && !link.range) flag(node,'interpretation','copy-range');
      }
      if (framework === 'distributed' && node.label.startsWith('√') && m.pos) flag(node,'constraint','categorised-root');
      if (framework !== 'morpheme' || kids.length !== 2) continue;
      const [left,right] = kids;
      if (left.morph?.roles === 'suffix' || right.morph?.roles === 'prefix') flag(node,'constraint','affix-order');
      if (m.form && ['derivation','inflection','compound'].includes(m.operation ?? '') && kids.every(k => k.morph?.form)) {
        const realized = kids.map(surface).join('').replace(/[∅Ø]/gu,'');
        if (normalized(realized) !== normalized(m.form)) flag(node,'interpretation','surface-alternation');
      }
      const base = left.morph?.roles === 'prefix' ? right : left;
      if (m.operation === 'inflection' && base.morph?.pos && m.pos && base.morph.pos !== m.pos) flag(node,'variant','inflection-category');
      if (m.operation === 'derivation' && base.morph?.operation === 'inflection') flag(node,'interpretation','derivation-outside-inflection');
      if (analysis.language === 'en' && right.morph?.roles === 'suffix') {
        const expects:Record<string,string[]> = {ness:['Adj'],able:['V','N'],ly:['Adj','N'],ation:['V'],ment:['V']};
        const key = wordForm(right);
        if (Object.hasOwn(expects,key) && base.morph?.pos && !expects[key].includes(base.morph.pos)) flag(right,'interpretation','selection');
      }
    }
    return findings;
  }
  if (tree.kind === 'dependency') {
    if (new Set(tree.nodes.map(n => n.order)).size !== tree.nodes.length) flag(root,'data','token-order');
    return findings;
  }
  if (original && !segmented(original) && normalized(syntaxTerminals(tree).join('')) !== normalized(original)) flag(root,'interpretation','source-alignment');
  const pairs = movementPairs(tree.nodes,tree.root,{explicitOnly:true});
  const antecedents = new Set(pairs.map(p => p.antecedent)), traces = new Set(pairs.map(p => p.trace));
  const counts = new Map<number,number>();
  const local = new Map<string,NonNullable<Node['localTheory']>>();
  if (tree.nodes.some(n => n.localTheory)) {
    function inherit(node:Node, parentTheory?:Node['localTheory']) {
      const current = node.localTheory ?? parentTheory;
      if (node.localTheory && theoryConflict(node.localTheory)) flag(node,'constraint','theory-conflict');
      if (current) local.set(node.id,current);
      for (const id of node.children) inherit(map.get(id)!,current);
    }
    inherit(root);
  }
  for (const node of tree.nodes) {
    const index = labelIndex(node.label);
    if (index && !isTraceLabel(node.label) && label(node) !== 'PRO') counts.set(index,(counts.get(index) ?? 0)+1);
  }
  for (const node of tree.nodes) {
    const cat = label(node);
    const theory = local.get(node.id) ?? globalTheory;
    const index = labelIndex(node.label);
    if (isTraceLabel(node.label) && !traces.has(node.id)) flag(node,'constraint','dangling-trace');
    if (index && cat === 'PRO' && !counts.get(index)) flag(node,'interpretation','unresolved-control');
    if (index && antecedents.has(node.id) && counts.get(index)! > 1) flag(node,'interpretation','multiple-antecedents');
    if (!node.children.length) continue;
    const children = node.children.map(id => map.get(id)!).filter(child => !punct.test(label(child)));
    const labels = children.map(label);
    // Relabelling a flat determiner + noun or subject + VP leaves the
    // requested head absent. Preserve independent conventions on other trees.
    if (cat === 'DP' && labels.some(l => /^(?:Det|DT|PRP\$)$/u.test(l)) && labels.some(l => /^(?:NNP?S?|N|NP|N[′'])$/u.test(l))
      && !labels.some(l => /^D[′']?$/.test(l))) flag(node,'constraint','dp-head');
    if (['TP','IP','CP'].includes(cat) && labels.some(l => ['NP','DP'].includes(l)) && labels.includes('VP')
      && !labels.some(l => l.startsWith(cat[0]))) flag(node,'constraint','clause-head');
    if (theory?.mode !== 'syntax') continue;
    if (theory.branching === 'binary' && children.length > 2) flag(node,'constraint','binary-branching');
    if (theory.projection === 'bare' && bars.test(cat)) flag(node,'constraint','bar-in-bare');
    if (cat === 'DP' && !theory.dp) flag(node,'variant','dp-in-np-analysis');
    if (cat === 'DP' && theory.dp && !labels.some(l => /^D[′']?$/.test(l)) && !children.some(c => silentNode(c,node))
      && !findings.some(f => f.node === node.id && f.code === 'dp-head')) flag(node,'constraint','dp-head');
    if (['TP','IP','CP','vP'].includes(cat) && !labels.some(l => l === cat[0] || l === cat[0]+'′' || l === cat[0]+"'")) flag(node,'interpretation','functional-head');
    if (cat === 'VP' && labels.filter(l => l === 'NP' || l === 'DP').length > 1) flag(node,'interpretation','argument-frame');
    if (theory.projection === 'full' && /^(?:[NVPACDTI]|Adv|v)P$/.test(cat) && !labels.some(b => bars.test(b) && b.slice(0,-1) === cat.slice(0,-1))
      && !children.some(c => silentNode(c,node))) flag(node,'variant','missing-intermediate');
    if (bars.test(cat)) {
      const head = cat.slice(0,-1);
      if (!labels.some(l => l === head || l === cat)) flag(node,'interpretation','projection-head');
      if (cat.endsWith("'")) flag(node,'notation','ascii-prime');
      if (children.length !== 2 || !labels.includes(head) || labels.includes(cat)) continue;
      const direction = headDirection(theory,head+'P',analysis?.language ?? 'en');
      if (direction && labels.indexOf(head) !== Number(direction === 'final')) flag(node,'interpretation','head-direction');
    }
  }
  return findings;
}

// Tolerate pre-existing defects on a partial or manually edited board.
export function validateTransition(before:TreeDiagram, after:TreeDiagram, generating = false) {
  const checked = treeDiagramSchema.parse(after);
  const hard = (d:Diagnostic) => d.kind === 'data' || d.kind === 'constraint';
  const prior = new Set(generating ? [] : diagnose(before).filter(hard).map(d => d.node + ':' + d.code));
  const problems = diagnose(checked);
  for (const d of problems) {
    if (hard(d) && !prior.has(d.node + ':' + d.code)) throw Error(d.code === 'dangling-trace' ? 'TREE_LINK' : 'TREE_RULE');
  }
  if (checked.analysis?.mode !== 'morphology') {
    const original = checked.analysis?.original;
    const actual = syntaxTerminals(checked);
    const matchesSource = original && !segmented(original) && normalized(actual.join('')) === normalized(original);
    if (generating) {
      if (!matchesSource) throw Error('TREE_YIELD');
    } else {
      const previous = syntaxTerminals(before);
      const unchanged = previous.length === actual.length && previous.every((word,i) => word === actual[i]);
      if (!unchanged && (!matchesSource || normalized(previous.join('')) === normalized(original!))) throw Error('TREE_YIELD');
    }
  }
  return checked;
}
