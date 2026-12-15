import type { TreeDiagram } from './tree-diagram';
import { movementPairs, withoutIndex } from './tree-movement';
import { lowerCopy, silentNode } from './tree-validation';
import type { TreeLayout } from './tree-render';

export function displaySyntax(tree:TreeDiagram) {
  if (!tree.analysis?.display || tree.analysis.mode !== 'syntax' || tree.kind === 'dependency') return tree;
  const prefs = tree.analysis.display;
  const byId = new Map(tree.nodes.map(node => [node.id,node]));
  const linked = new Set(movementPairs(tree.nodes,tree.root).flatMap(p => [p.antecedent,p.trace]));
  const visible = new Map<string,TreeDiagram['nodes'][number]>();
  function show(id:string,parent?:TreeDiagram['nodes'][number]):string[] {
    const node = byId.get(id)!;
    const root = id === tree.root;
    if (!root && ((!prefs.copies && lowerCopy(node.label)) || !prefs.empty && silentNode(node,parent) && !lowerCopy(node.label))) return [];
    const children = node.children.flatMap(child => show(child,node));
    if (node.children.length && !root) {
      if (!children.length) return [];
      const bar = /^[A-Za-z]+[′'](?:[₀-₉]+)?$/u.test(node.label);
      if (bar && !prefs.intermediate || !prefs.unary && node.children.length === 1 && !linked.has(id)) return children;
    }
    let label = !prefs.indices && linked.has(id) ? withoutIndex(node.label) : node.label;
    if (node.children.length) {
      label = label.replace(/^([A-Za-z]+)[′'](?=[₀-₉]*$)/u,'$1' + (prefs.prime === 'ascii' ? "'" : '′'));
      if (prefs.heads && /^(?:[NVADvPCTI]|Adv|Neg|Voice|Mod|Asp|Poss|Num|Agr|Deg|Pred)(?:[₀-₉]+)?$/u.test(label)) {
        label = label.replace(/^[A-Za-z]+/u,'$&⁰');
      }
    }
    visible.set(id,{...node,label,children});
    return [node.id];
  }
  show(tree.root);
  return {...tree,nodes:tree.nodes.flatMap(node => visible.get(node.id) ?? [])};
}

export function addMovementArrows(layout: TreeLayout, tree:TreeDiagram) {
  if (!tree.analysis?.display?.arrows || tree.kind === 'dependency' || tree.analysis.mode !== 'syntax') return layout;
  const index = new Map(layout.nodes.map(node => [node.id,node]));
  let i = 0, extent = layout.height;
  for (const {antecedent,trace} of movementPairs(tree.nodes,tree.root,{explicitOnly:true})) {
    const from = index.get(trace), to = index.get(antecedent);
    if (!from || !to) continue;
    const y1 = from.y+from.height, y2 = to.y+to.height;
    const bottom = layout.height + 26 + 18 * (i++ % 5);
    const control = bottom*2-(y1+y2)/2;
    const peak = (control-y1)/(2*control-y1-y2);
    extent = Math.max(extent,(1-peak)**2*y1+2*peak*(1-peak)*control+peak**2*y2);
    layout.edges.push({x1:from.x+from.width/2,y1,x2:to.x+to.width/2,y2,arrow:true,bend:Math.min(y1,y2)-control});
  }
  if (i) layout.height = Math.ceil(extent) + 24;
  return layout;
}
