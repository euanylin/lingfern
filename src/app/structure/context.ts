import { diagnose } from '../../shared/tree-validation';
import type { TreeDiagram } from '../../shared/tree-diagram';
import type { TreeIssue } from '../../shared/tree-agent';

type ChildSlice = {node:string;offset:number;total:number};
type TreeContext = {
  tree:Omit<TreeDiagram,'basis'>; diagnostics:ReturnType<typeof diagnose>; input?:string;
  partial?:true; totalNodes?:number; slices?:ChildSlice[];
};
export function treeContext(snapshot:TreeDiagram, selected:string, source:string):TreeContext {
  const {root,kind,form,analysis,nodes} = snapshot;
  if (!nodes.some(node=>node.id===selected)) throw Error('TREE_REFERENCE');
  // Previous projection sources and inactive saved works stay on the device.
  const tree = {root,kind,form,analysis,nodes};
  const diagnostics = diagnose(snapshot).slice(0,24);
  const input = source && source !== analysis?.original ? source.slice(0,8000) : undefined;
  if (JSON.stringify(tree).length <= 68_000) return {tree,diagnostics,input};
  const byId = new Map(nodes.map(node => [node.id,node]));
  const parents = new Map(nodes.flatMap(node => node.children.map(child => [child,node.id] as const)));
  const ids = new Set([selected,root]);
  const path = new Map<string,string>();
  let id = selected;
  while (parents.has(id)) {
    const parent = parents.get(id)!;
    path.set(parent,id);
    id = parent;
    ids.add(id);
  }
  let budget = 53_000;
  const excerpt:typeof nodes = [];
  const slices:ChildSlice[] = [];
  for (const key of ids) {
    const node = byId.get(key);
    if (!node) continue;
    const next = path.get(key);
    const start = Math.max(0,(next ? node.children.indexOf(next) : 0)-40);
    const item = node.children.length <= 80 ? node : {...node,children:node.children.slice(start,start+80)};
    const text = JSON.stringify(item);
    if (text.length > budget) break;
    excerpt.push(item);
    if (item !== node) slices.push({node:key,offset:start,total:node.children.length});
    budget -= text.length+1;
    item.children.forEach(child => ids.add(child));
  }
  if (!excerpt.some(n => n.id === selected)) throw Error('CONTEXT');
  return {tree:{...tree,nodes:excerpt,analysis:analysis && {...analysis,original:analysis.original.slice(0,4000)}},
    diagnostics,input,partial:true,totalNodes:nodes.length,...(slices.length && {slices})};
}

export function pendingIssues(items: (TreeIssue & {applied?:boolean})[]) {
  return items.flatMap((issue,i) => issue.applied || !issue.edits.length ? []
    : [{choice:i+1,node:issue.node,reason:issue.reason.slice(0,240),severity:issue.severity}]).slice(0,24);
}
