import { category, type Branch, type ProjectionBuilder } from './projection';
import { clauseCategory } from './tree-conformance';
import type { TreeDiagram } from './tree-diagram';
import { movementPairs, withoutIndex } from './tree-movement';
import { isPunctuation } from './tree-punctuation';
import { silentNode } from './tree-validation';

// A finished GB or Minimalist tree may be the only available source.
// Only omit a single, direct VP-internal subject occurrence bound in
// this clause. Leave object gaps, raising and multi-step chains intact.
export function omitInternalSubjects(source:TreeDiagram,root:Branch) {
  const pairs=movementPairs(source.nodes,source.root);
  if (!pairs.length) return;
  const subjects=new Map<string,string | null>();
  for (const {antecedent,trace} of pairs) subjects.set(antecedent,subjects.has(antecedent) ? null : trace);
  function visit(node:Branch) {
    node.children.forEach(visit);
    if (!clauseCategory.test(category(node))) return;
    const core=node.children.find(n=>/^[TI][′']?$/u.test(category(n)) && n.children.length>1) ?? node;
    const predicate=core.children.find(n=>/^(?:VP|vP|VoiceP)$/u.test(category(n)));
    const trace=predicate?.children[0];
    if (!predicate || !trace || trace.children.length || trace.role || predicate.children.length<2) return;
    const subject=node.children.find(n=>subjects.get(n.id)===trace.id && /^(?:NP|DP|ConjP)$/u.test(category(n)));
    if (!subject) return;
    predicate.children.shift();
    subject.label=withoutIndex(subject.label);
  }
  visit(root);
}

// Accept compact analyses such as [NP 私] and [VP [NP 本] 読む].
// An unlabelled sibling is a recoverable head only when it is unique.
export function expandHeads(tree:TreeDiagram, {root,make}:ProjectionBuilder) {
  const tags:Record<string,string>={NOUN:'N',VERB:'V',PRON:'PRP',PROPN:'NNP',DET:'Det',ADJ:'A',ADV:'Adv',ADP:'P',CCONJ:'Conj'};
  const heads:Record<string,RegExp>={N:/^(?:NNP?S?|PRP)$/u,V:/^VB[DGNZP]?$/u,A:/^JJ[RS]?$/u,Adv:/^RB[RS]?$/u,P:/^(?:IN|TO)$/u};
  if (tree.analysis?.language.split('-')[0]==='zh') Object.assign(tags,{PN:'PRP',NR:'NNP',VV:'V',VC:'V',VE:'V',AS:'Asp',PU:'PUNCT'});
  function expand(node:Branch) {
    if (!node.children.length) return;
    node.children.forEach(expand);
    const cat=withoutIndex(node.label);
    if (Object.hasOwn(tags,cat)) node.label=node.label.replace(cat,tags[cat]);
    if ((cat==='TP' || cat==='IP') && node.children.some(n=>/^(?:VP|AP|ADJP)$/u.test(n.label)) &&
      !node.children.some(n=>withoutIndex(n.label).startsWith(cat[0]))) node.label=node.label.replace(cat,'S');
    if (!/^(?:N|V|Adv|A|P)(?:P|[′'])$/u.test(cat)) return;
    const head=cat.slice(0,-1);
    // An AdvP modifier is not the A head of an AP such as [AP [AdvP 很] 帅].
    if (node.children.some(n=>{
      const label=withoutIndex(n.label).replace(/(?:⁰|\^0)$/u,'');
      return n.children.length && ([head,head+'P',head+'′',head+"'"].includes(label) || heads[head].test(label));
    })) return;
    const words=node.children.filter(n=>!n.children.length && !isPunctuation(n.label) && !silentNode(n,node));
    if (words.length===1) node.children[node.children.indexOf(words[0])]=make(head,words);
  }
  expand(root);
}
