import { maxDepth, maxNodes, type TreeDiagram } from './tree-diagram';
import { labelIndex, nextIndex, withIndex, withoutIndex } from './tree-movement';

type Node = TreeDiagram['nodes'][number];
export type Branch = Omit<Node,'children'> & {children: Branch[]};
export const category = (part?: Branch) => part ? withoutIndex(part.label).split('|')[0].replace(/⁰$/u,'') : '';
export function word(part?: Branch) {
  while (part?.children.length) part = part.children[0];
  return category(part).toLowerCase();
}

// All operations here run on a private, validated graph. New IDs are
// deterministic so the same source can be compared across projections.
export function projectionBuilder(tree: TreeDiagram, existing?: TreeDiagram) {
  const index = new Map(tree.nodes.map(node => [node.id,{...structuredClone(node),children:[] as Branch[]}]));
  for (const node of tree.nodes) index.get(node.id)!.children = node.children.map(id => index.get(id)!);
  let cursor = 0;
  const reserved = existing && new Set(existing.nodes.map(n => n.id));
  const labels = (existing ?? tree).nodes.map(n => n.label);
  function make(label: string, children: Branch[] = [], original?: Branch): Branch {
    if (original) {
      const suffix = original.label.slice(category(original).length).replace(/^⁰/u,'');
      return {...original,label:label + suffix,children};
    }
    let id;
    do { id = 'p' + (++cursor).toString(36); } while (index.has(id) || reserved?.has(id));
    if (cursor > 6 * maxNodes) throw Error('TREE_TOO_BIG');
    return {id,label,children};
  }
  function coindex(antecedent: Branch, symbol = 't') {
    const mark = labelIndex(antecedent.label) ?? nextIndex(labels);
    if (!labelIndex(antecedent.label)) {
      antecedent.label = withIndex(antecedent.label,mark);
      labels.push(antecedent.label);
    }
    return make(withIndex(symbol,mark));
  }
  function flatten(root: Branch) {
    const nodes: Node[] = [];
    const seen = new Set<string>();
    function visit(node: Branch, depth: number) {
      if (depth > maxDepth || seen.size >= maxNodes) throw Error('TREE_TOO_BIG');
      if (seen.has(node.id)) throw Error('TREE_CYCLE');
      seen.add(node.id);
      nodes.push({...node,children:node.children.map(item => item.id)});
      node.children.forEach(child => visit(child,depth+1));
    }
    visit(root,0);
    return {root:root.id,nodes};
  }
  return {root:index.get(tree.root)!,make,coindex,flatten};
}
export type ProjectionBuilder = ReturnType<typeof projectionBuilder>;
