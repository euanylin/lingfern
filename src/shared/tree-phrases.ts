import { maxLabel, type TreeDiagram } from './tree-diagram';
import { anchorMovements, labelIndex, withIndex, withoutIndex } from './tree-movement';
import { silentNode } from './tree-validation';
import { columnArrow, displayMovements } from './theory-view';

type Node = TreeDiagram['nodes'][number];
const category = (node:Node) => withoutIndex(node.label).split('|',1)[0];
const phrase = /^(?:NP|DP|WHNP|QP|ADJP|AP|ADVP|AdvP|PP|WHPP|WHADJP|WHADVP|VP|NOM)(?:[-=].*)?$/u;
const boundary = /^(?:S|SBARQ?|SQ|SINV|CP|TP|IP|VP|vP|CONJP|CC|CoordP|ROOT|FRAG)(?:[-=].*)?$/u;
const punctuation = /^[\p{P}\p{S}]+$/u;

// Keep the original parser result available for changing styles or theories.
// The independent theory basis may be a different tree (e.g. bare merge).
export function expandedSyntax(tree:TreeDiagram):TreeDiagram {
  if (!tree.phraseSource) return tree;
  const {phraseSource,...rest} = tree;
  return {...rest,nodes:phraseSource.nodes};
}

// A label edit outside a folded phrase belongs to both versions. If the user
// edits the phrase itself or changes the topology, keep the edited tree as
// written. The previous parser result remains available through undo.
export function retainPhraseEdits(before:TreeDiagram, next:TreeDiagram):TreeDiagram {
  if (!next.phraseSource) return next;
  const {phraseSource,...manual} = next;
  if (!before.phraseSource || next.nodes.length !== before.nodes.length) return manual;
  const originals = new Map(phraseSource.nodes.map(n=>[n.id,n]));
  for (const [i,node] of next.nodes.entries()) {
    const old = before.nodes[i];
    if (old.id !== node.id || old.children.join() !== node.children.join() || old.role !== node.role ||
      old.order !== node.order || old.localTheory !== node.localTheory) return manual;
    if (node.label === old.label) continue;
    const original = originals.get(node.id);
    if (!original || original.label !== old.label) return manual;
    originals.set(node.id,{...original,label:node.label});
  }
  return {...manual,phraseSource:{...phraseSource,nodes:[...originals.values()]}};
}

// Run after the parser has resolved attachments and movement. Work on the
// chosen analysis, including installed parsers and alternative readings.
export function generatePhrases(input:TreeDiagram):TreeDiagram {
  const tree = anchorMovements(expandedSyntax(input));
  const style = tree.analysis?.display?.style;
  if (tree.analysis?.mode !== 'syntax' || tree.kind === 'dependency' || !(style?.triangles || style?.phrases)) return tree;
  if (tree.nodes.some(node=>columnArrow.test(node.label))) return tree;
  const byId = new Map(tree.nodes.map(n=>[n.id,n]));
  const moved = new Map(displayMovements(tree,true).map(pair=>[pair.antecedent,pair.index]));
  const changed = new Map<string,Node>();
  const removed = new Set<string>();

  // Multi-line feature and CCG labels keep their annotations on separate rows.
  function combine(words:Node[]) {
    const rows = words.map(n=>(moved.has(n.id) ? withoutIndex(n.label) : n.label).split('|'));
    const text = Array.from({length:Math.max(...rows.map(r=>r.length))},(_,i)=>
      rows.map(r=>r[i] ?? '').join(' ').trim()).join('|');
    return text.length <= maxLabel ? text : undefined;
  }
  function fold(id:string, words:Node[], branches:string[]) {
    const text = combine(words);
    if (!text) return false;
    const heads = words.filter(n=>moved.has(n.id));
    if (heads.length > 1 || (heads.length && !/^(?:NP|DP|WHNP|NOM)$/u.test(category(byId.get(id)!)))) return false;
    // A moved "Which₁ book" becomes "Which book₁". Reuse the head ID so
    // each original trace still points to the same indexed constituent.
    const keep = heads[0]?.id ?? branches[0];
    const label = heads.length ? withIndex(text,moved.get(keep)!,true) : text;
    if (label.length > maxLabel) return false;
    function discard(child:string) {
      if (child !== keep) removed.add(child);
      byId.get(child)!.children.forEach(discard);
    }
    branches.forEach(discard);
    changed.set(keep,{id:keep,label,children:[]});
    const parent = changed.get(id) ?? byId.get(id)!;
    const children = [...parent.children];
    children.splice(children.indexOf(branches[0]),branches.length,keep);
    changed.set(id,{...parent,children});
    return true;
  }

  // A null span cannot be absorbed by a parent. Never merge across a clause,
  // an attachment site, punctuation, a silent category or separate chains.
  function visit(id:string,parent?:Node): Node[] | null {
    const node = byId.get(id)!;
    const name = category(node);
    const protectedNode = !!(node.role || node.localTheory || (labelIndex(node.label) && !moved.has(id)));
    if (!node.children.length) return protectedNode || silentNode(node,parent) || punctuation.test(name) ? null : [node];
    const spans = node.children.map(child=>visit(child,node));
    const bare = tree.form === 'bare' && id !== tree.root && node.children.every(child=>!byId.get(child)!.children.length);
    const candidate = phrase.test(name) || bare;
    const words = spans.every(span=>span !== null) ? spans.flat() : null;
    const complex = node.children.some(child=>{
      const part = byId.get(child)!;
      return part.children.length && (boundary.test(category(part)) ||
        (/^V(?:P|['′])$/u.test(name) && phrase.test(category(part))) || /^(?:PP|WHPP)$/u.test(category(part)));
    });
    if (candidate && words && words.length > 1 && !complex && fold(id,words,node.children)) return null;
    // A noun with a PP or relative modifier may still have a contiguous
    // determiner/adjective/head sequence. Keep the modifier as a sister.
    if (candidate && style?.phrases) {
      let start = 0;
      for (let i=0;i<=spans.length;i++) {
        const part = byId.get(node.children[i]);
        if (spans[i]?.length === 1 && part && !(part.children.length && (phrase.test(category(part)) || boundary.test(category(part))))) continue;
        if (i-start >= 2) fold(id,spans.slice(start,i).flatMap(span=>span!),node.children.slice(start,i));
        start = i+1;
      }
    }
    if (protectedNode || moved.has(id) || boundary.test(name) || complex || changed.has(id)) return null;
    return words;
  }
  visit(tree.root);
  if (!changed.size) return tree;
  return {...tree, nodes:tree.nodes.filter(n=>!removed.has(n.id)).map(n=>changed.get(n.id) ?? n),
    phraseSource:{root:tree.root,nodes:tree.nodes}};
}
