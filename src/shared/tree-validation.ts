import { graphemePrefix } from './graphemes';
import { orderedDependencyNodes, treeDiagramSchema, type TreeDiagram } from './tree-diagram';
import { columnArrow, isTraceLabel, labelIndex, movementPairs, normalizeTreeInput, nullPronoun, silentFeature, withoutIndex, writtenGapSuffix } from './tree-movement';
import { headDirection, localTheories, theoryConflict } from './tree-theory';
import { isPunctuation } from './tree-punctuation';

type Node = TreeDiagram['nodes'][number];
export function dependencyIssue(tree:TreeDiagram) {
  for (const [i,node] of orderedDependencyNodes(tree).entries()) {
    const root=node.id===tree.root;
    if (node.order!==i+1 || (root ? node.role && node.role!=='root' : !node.role || node.role.toLowerCase()==='root' || node.role==='_'))
      return 'Node '+node.id+' — Use contiguous order from 1. Give every dependent a non-root role.';
  }
}

type Diagnostic = {
  node:string; kind:'data'|'constraint'|'interpretation'|'variant'|'notation'; code:string;
};
type Labeled = {label:string;children:readonly unknown[]};
const label = (node?: Labeled) => node ? withoutIndex(node.label).split('|')[0].replace(/⁰$/u,'') : '';
const bars = /^[A-Za-z]+[′']$/u;
// With indices hidden, the clipboard can use a column address alone.
// The silent end must stay out of any larger phrase containing it.
export const lowerCopy = (name:string) => name.startsWith('⟨') && (/^⟨[^⟩]+⟩[₀-₉]+$/u.test(name) ||
  !!writtenGapSuffix(name) || columnArrow.test(name) && /^⟨[^⟩]+⟩$/u.test(name.replace(columnArrow,'')));
export const silentNode = (node: Labeled, parent?: Labeled) => !node.children.length && (
  isTraceLabel(node.label) || lowerCopy(node.label) || /^(?:∅(?:CAUSE)?|Ø|ε|\*[^*]*\*|(?:t|e|∅|pro|PRO)_[a-z])$/u.test(label(node))
  || columnArrow.test(node.label) && (!!writtenGapSuffix(node.label) || /^(?:t|e|∅)$/u.test(node.label.replace(columnArrow,'')))
  || parent?.label === '-NONE-' && /^\*T\*-[1-9]\d*$/u.test(node.label)
  || silentFeature(node.label, label(parent))
  // A tagged lexical item (pro|N) or the noun in a simplified NP
  // with a determiner (a pro) is pronounced. Retain explicit control.
  || /^(?:pro|PRO)$/.test(label(node)) && (!!labelIndex(node.label) || !node.label.includes('|')
    && (/^(?:S|TP|IP|vP|VP|-NONE-)$/.test(label(parent))
      || /^(?:NP|DP)$/.test(label(parent)) && parent?.children.length === 1))
);
export function surfaceNodes(tree: TreeDiagram) {
  if (tree.kind === 'dependency') return orderedDependencyNodes(tree);
  const map = new Map(tree.nodes.map(n => [n.id,n]));
  const paired = new Set(movementPairs(tree.nodes,tree.root,{bare:tree.form==='bare'}).map(p => p.antecedent));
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
export function diagramSample(tree:TreeDiagram) {
  // Ignore movement suffixes when identifying the language of the terminals.
  return syntaxTerminals(tree).map(label=>label.replace(columnArrow,'').split('|',1)[0]).join(' ');
}
export function copyLabel(tree:TreeDiagram, upper:Node, original:string) {
  const tokens=syntaxTerminals({...tree,root:upper.id});
  const joined=tokens.join('');
  const text=(!upper.children.length ? withoutIndex(upper.label)
    : original.includes(joined) ? joined : tokens.join(' ')) || withoutIndex(upper.label);
  return '⟨'+graphemePrefix(text.replace(/[|⟩]/gu,' '), 180).replace(/[\u200c\u200d]$/u, '')+'⟩';
}
function pronouncedWords(tree:TreeDiagram) {
  const labels=syntaxTerminals(tree);
  if (tree.form!=='feature' && tree.form!=='ccg') return labels;
  // Preserve the stored word|category for editing. The word itself can
  // contain a bar. Only ignore the final annotation for source checks.
  return labels.map(label=>label.lastIndexOf('|')>0 ? label.slice(0,label.lastIndexOf('|')) : label);
}
const normalized = (text:string) => text.normalize('NFC').replace(/[’‘]/gu,"'").replace(/[\s\u200b]+/gu,'');
function matchesOriginal(tree:TreeDiagram, words:string[], original:string, generating=false) {
  const actual = normalized(words.join(''));
  let source=original;
  // The simplified tree omits punctuation. Never discard extra output,
  // or remove an apostrophe, hyphen or decimal point inside a word.
  if (actual!==normalized(source) && tree.form==='ast') {
    source=original.replace(/(?<![\p{L}\p{N}])\p{P}|\p{P}(?![\p{L}\p{N}])|[，。！？、；：،؛؟]/gu,'');
  }
  if (actual!==normalized(source)) return false;
  if (!generating || !/\s/u.test(source)) return true;
  // Tokenization may split a word into clitics, but a single model leaf
  // must not swallow multiple space-delimited words.
  const boundaries=new Set<number>();
  let offset=0;
  for (const word of words) boundaries.add(offset+=normalized(word).length);
  offset=0;
  return source.trim().split(/\s+/u).every(item=>boundaries.has(offset+=normalized(item).length));
}
export function checkGeneratedWords(tree:TreeDiagram) {
  if (tree.analysis?.mode==='syntax' && !matchesOriginal(tree,pronouncedWords(tree),tree.analysis.original,true)) throw Error('TREE_YIELD');
}
// Local tokenizers can join multiword expressions or split unspaced text.
// Compare the pronounced surface in order, retaining punctuation within words.
export function checkLocalSyntax(tree:TreeDiagram, original:string) {
  const comparable = (text:string)=>normalized(normalizeTreeInput(text)).replace(/[“”]/gu,'"');
  const actual = comparable(pronouncedWords(tree).join(''));
  if (actual===comparable(original)) return;
  if (tree.form==='ast') {
    let offset=0;
    const source = normalizeTreeInput(original).replace(/[“”]/gu,'"').replace(/[‘’]/gu,"'");
    for (const {0:char,index} of source.matchAll(/[^\s\u200b]/gu)) {
      if (actual.startsWith(char,offset)) offset+=char.length;
      else if (!/\p{P}/u.test(char) ||
          /[-'.]/u.test(char) && /[\p{L}\p{N}]/u.test(source[index-1] ?? '') && /[\p{L}\p{N}]/u.test(source[index+1] ?? '')) {
        throw Error('TREE_YIELD');
      }
    }
    if (offset===actual.length) return;
  }
  throw Error('TREE_YIELD');
}
const wordForm = (node:Node) => node.morph?.form ?? node.label.replace(/^-|-$/gu,'');
export const matchesWordForm = (node:Node, original:string) => normalized(wordForm(node)).toLowerCase() === normalized(original).toLowerCase();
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
    if (original && !segmented(original) && !matchesWordForm(root,original)) {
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
  if (original && !segmented(original) && !matchesOriginal(tree,pronouncedWords(tree),original)) flag(root,'interpretation','source-alignment');
  const pairs = movementPairs(tree.nodes,tree.root,{bare:tree.form==='bare'});
  const antecedents = new Set(pairs.map(p => p.antecedent)), traces = new Set(pairs.map(p => p.trace));
  const counts = new Map<number,number>();
  const local = localTheories(tree);
  for (const node of tree.nodes) {
    if (node.localTheory && theoryConflict(node.localTheory)) flag(node,'constraint','theory-conflict');
    const index = labelIndex(node.label);
    if (index && !isTraceLabel(node.label) && !nullPronoun(node.label)) counts.set(index,(counts.get(index) ?? 0)+1);
  }
  for (const node of tree.nodes) {
    const cat = label(node);
    const theory = local.get(node.id) ?? globalTheory;
    const index = labelIndex(node.label);
    if (isTraceLabel(node.label) && !traces.has(node.id)) flag(node,'constraint','dangling-trace');
    if (index && cat === 'PRO' && !counts.get(index)) flag(node,'interpretation','unresolved-control');
    if (index && antecedents.has(node.id) && counts.get(index)! > 1) flag(node,'interpretation','multiple-antecedents');
    if (!node.children.length) continue;
    const children = node.children.map(id => map.get(id)!).filter(child => !isPunctuation(label(child)));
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
    // A relative or PP can adjoin outside an independently indexed
    // nominal. The lower projection is checked for its own D and bar.
    const nominalAdjunction = (cat === 'DP' || cat === 'NP') && children.length === 2 && labels[0] === cat
      && children[0].children.length > 0 && ['CP','SBAR','PP'].includes(labels[1]);
    if (cat === 'DP' && theory.dp && !nominalAdjunction && !labels.some(l => /^D[′']?$/.test(l)) && !children.some(c => silentNode(c,node))
      && !findings.some(f => f.node === node.id && f.code === 'dp-head')) flag(node,'constraint','dp-head');
    if (['TP','IP','CP','vP'].includes(cat) && !labels.some(l => l === cat[0] || l === cat[0]+'′' || l === cat[0]+"'")) flag(node,'interpretation','functional-head');
    if (cat === 'VP' && labels.filter(l => l === 'NP' || l === 'DP').length > 1) flag(node,'interpretation','argument-frame');
    if (theory.projection === 'full' && !nominalAdjunction && /^(?:[NVPACDTI]|Adv|v)P$/.test(cat) && !labels.some(b => bars.test(b) && b.slice(0,-1) === cat.slice(0,-1))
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

// A projection can start on a partial board. Assistant results must satisfy
// the complete set of hard constraints, even on an already damaged draft.
export function validateTransition(before:TreeDiagram, after:TreeDiagram, mode:'projection'|'assistant'|'generate'='projection') {
  const checked = treeDiagramSchema.parse(after);
  const hard = (d:Diagnostic) => d.kind === 'data' || d.kind === 'constraint';
  const prior = new Set(mode==='projection' ? diagnose(before).filter(hard).map(d => d.node + ':' + d.code) : []);
  const problems = diagnose(checked);
  for (const d of problems) {
    if (hard(d) && !prior.has(d.node + ':' + d.code)) throw Error(d.code === 'dangling-trace' ? 'TREE_LINK' : 'TREE_RULE');
  }
  if (checked.analysis?.mode !== 'morphology') {
    const original = checked.analysis?.original;
    const actual = pronouncedWords(checked);
    const matchesSource = original && !segmented(original.replace(/\n/gu,' ')) && matchesOriginal(checked,actual,original,mode==='generate');
    if (mode==='generate') {
      if (!matchesSource) throw Error('TREE_YIELD');
    } else {
      const previous = pronouncedWords(before);
      const unchanged = previous.length === actual.length && previous.every((word,i) => word === actual[i]);
      if (!unchanged && (!matchesSource || matchesOriginal(before,previous,original!))) throw Error('TREE_YIELD');
    }
  }
  return checked;
}
