import { treeDiagramSchema, type TreeDiagram } from './tree-diagram';
import { drawTree, treeText } from './tree';
import { projectionBuilder } from './projection';
import { morphologyProjection } from './morphology-projection';
import { syntaxProjection } from './syntax-projection';
import { theoryConflict, type TreeTheory } from './tree-theory';
import { movementPairs, withoutIndex, withIndex } from './tree-movement';
import { surfaceNodes, syntaxTerminals, validateTransition } from './tree-validation';
import { subtreeIds } from './structure-edits';

type Graph = NonNullable<TreeDiagram['basis']>;
const same = (a:unknown,b:unknown) => JSON.stringify(a) === JSON.stringify(b);

function project(source: Graph, theory: TreeTheory, existing?: TreeDiagram) {
  const builder = projectionBuilder(source,existing);
  const root = theory.mode === 'syntax' ? syntaxProjection(builder,theory,source.analysis?.language ?? 'en')
    : morphologyProjection(builder,theory);
  const graph = builder.flatten(root);
  for (const node of graph.nodes) delete node.localTheory;
  const index = new Map(graph.nodes.map(node => [node.id,node]));
  if (theory.mode === 'morphology') {
    for (const node of graph.nodes) {
      if (node.morph?.links) {
        const links = node.morph.links.filter(link => index.has(link.target));
        if (links.length) node.morph.links = links;
        else delete node.morph.links;
      }
    }
  } else {
    for (const pair of movementPairs(graph.nodes,graph.root,{explicitOnly:true})) {
      const lower = index.get(pair.trace)!;
      const upper = index.get(pair.antecedent)!;
      const text = syntaxTerminals({...graph,root:upper.id}).join(' ') || withoutIndex(upper.label);
      const copy = '⟨' + text.replace(/[|⟩]/gu,' ').slice(0,180) + '⟩';
      lower.label = withIndex(theory.movement === 'copy' ? copy : 't',pair.index);
    }
  }
  return graph;
}

// A pre-projected board can use a retained parse, or recover a short legacy
// parse only if it reproduces the live diagram. Keep the overt token IDs.
function nativeBasis(tree:TreeDiagram): Graph | undefined {
  const {form,analysis} = tree;
  if ((form !== 'xbar' && form !== 'bare') || !analysis || analysis.mode !== 'syntax') return;
  let neutral = tree.basis;
  try {
    if (!neutral && analysis.language === 'en' && analysis.original.length <= 500 && analysis.original.split(/\s+/u).length <= 48) {
      neutral = drawTree(analysis.original);
    }
    if (!neutral || neutral.form !== 'constituency') return;
    const shown = drawTree(treeText(neutral),form);
    if (tree.root !== shown.root || shown.nodes.length !== tree.nodes.length) return;
    const index = new Map(tree.nodes.map(node=>[node.id,node]));
    if (shown.nodes.some(node=>{
      const current = index.get(node.id);
      return !current || node.label !== current.label || !same(node.children,current.children);
    })) return;
    const visible = surfaceNodes(tree), source = surfaceNodes(neutral);
    if (visible.length !== source.length || visible.some((node,i)=>node.label !== source[i].label)) return;
    const ids = new Map(source.map((node,i)=>[node.id,visible[i].id]));
    if (!ids.has(neutral.root) && !visible.some(node=>node.id===tree.root)) ids.set(neutral.root,tree.root);
    let serial = 0;
    for (const node of neutral.nodes) {
      if (ids.has(node.id)) continue;
      const current=index.get(node.id);
      if (current?.label===node.label && current.children.length && current.id!==tree.root) ids.set(node.id,current.id);
      else {
        let id;
        do { id='b'+(++serial).toString(36); } while(index.has(id));
        ids.set(node.id,id);
      }
    }
    const nodes = neutral.nodes.map(node=>{
      const id = ids.get(node.id)!;
      const role = index.get(id)?.role ?? node.role;
      return {...node,id,children:node.children.map(child=>ids.get(child)!),...(role && {role})};
    });
    if (tree.nodes.some(node=>node.role && !nodes.some(after=>after.id===node.id))) return;
    return {root:ids.get(neutral.root)!,nodes,form:'constituency',analysis};
  } catch { return; }
}

// An assistant or text import may supply the finished projection alone.
// Recover an English parse only when every label and ordered edge matches.
function matchingBasis(tree:Graph, previous:TreeTheory):Graph | undefined {
  const info = tree.analysis;
  if (previous.mode !== 'syntax' || info?.language !== 'en' || !info.original ||
    info.original.length > 500 || info.original.split(/\s+/u).length > 48 || /^[[(#]/u.test(info.original)) return;
  try {
    const source = {...drawTree(info.original),analysis:{...info,theory:undefined}};
    const reconstructed = project(source,previous);
    if (tree.nodes.length !== reconstructed.nodes.length) return;
    const expected = new Map(reconstructed.nodes.map(n => [n.id,n]));
    const live = new Map(tree.nodes.map(n => [n.id,n]));
    const matched = new Map<string,Graph['nodes'][number]>();
    function matches(a:string,b:string):boolean {
      const actual = live.get(a)!, candidate = expected.get(b)!;
      if (actual.localTheory || actual.label !== candidate.label || actual.children.length !== candidate.children.length) return false;
      matched.set(b,actual);
      return actual.children.every((child,i) => matches(child,candidate.children[i]));
    }
    if (!matches(tree.root,reconstructed.root)) return;
    const ids = new Map<string,string>();
    let serial = 0;
    for (const node of source.nodes) {
      const current = matched.get(node.id);
      let id = current?.id;
      if (!id) do { id = 'b' + (++serial).toString(36); } while (live.has(id));
      ids.set(node.id,id);
    }
    for (const [id,node] of matched) if (!ids.has(id) && (node.role || node.order !== undefined)) return;
    const nodes = source.nodes.map(node => {
      const current = matched.get(node.id);
      return {...node,id:ids.get(node.id)!,children:node.children.map(child => ids.get(child)!),
        ...(current?.role && {role:current.role}),...(current?.order !== undefined && {order:current.order})};
    });
    return {...source,root:ids.get(source.root)!,nodes};
  } catch { return; }
}

// Compare the children visible through generated layers. A manual insertion
// or reattachment is transferable only if the old edge list is unambiguous.
function reconcile(source:Graph,old:TreeDiagram,current:Graph) {
  const original = new Map(source.nodes.map(node => [node.id,node]));
  const shown = new Map(old.nodes.map(node => [node.id,node]));
  const actual = new Map(current.nodes.map(node => [node.id,node]));
  const retained = new Set(original.keys());
  for (const node of current.nodes) {
    const before = shown.get(node.id);
    if (!before || !original.has(node.id) && (node.label !== before.label || node.role !== before.role)) {
      if (original.has(node.id)) return;
      retained.add(node.id);
    }
  }
  function children(index:typeof shown, id:string):string[] {
    const visible = index === shown ? original : retained;
    return index.get(id)!.children.flatMap(child => visible.has(child) ? [child] : children(index,child));
  }
  for (const node of current.nodes) {
    if (!retained.has(node.id)) continue;
    const before = shown.get(node.id);
    const entry = original.get(node.id);
    if (!entry) {
      source.nodes.push({...node,children:children(actual,node.id)});
      continue;
    }
    if (!before) return;
    const from = children(shown,node.id), to = children(actual,node.id);
    if (!same(from,to)) {
      if (same(entry.children,from)) entry.children = to;
      else {
        const start = entry.children.indexOf(from[0]);
        if (start < 0 || !from.every((id,i)=>id===entry.children[start+i])) return;
        entry.children.splice(start,from.length,...to);
      }
    }
    if (before.label !== node.label) entry.label = node.label;
    if (before.role !== node.role) entry.role = node.role;
  }
  source.nodes = source.nodes.filter(n=>!shown.has(n.id) || actual.has(n.id));
  const restored = treeDiagramSchema.safeParse(source);
  if (restored.success && same(syntaxTerminals(restored.data),syntaxTerminals(current))) return restored.data;
}

// Merge manual changes into the source by stable ID before re-projecting.
function basisFor(tree: TreeDiagram) {
  const {basis,...current} = tree;
  const previous = tree.analysis?.theory;
  if (!previous && (tree.form==='xbar' || tree.form==='bare')) {
    const source = nativeBasis(tree);
    if (source) return source;
    if (tree.form==='bare') throw Error('TREE_MODE');
  }
  if (!previous) return current;
  if (!basis) return matchingBasis(current,previous) ?? current;
  const old = treeDiagramSchema.parse({...basis,...project(basis,previous)});
  if (old.root !== current.root) return current;
  if (same(old.nodes,current.nodes)) return basis;
  if (previous.mode==='syntax') return reconcile(structuredClone(basis),old,current) ?? current;
  if (old.nodes.length !== tree.nodes.length) return current;
  const shown = new Map(old.nodes.map(node => [node.id,node]));
  const source = structuredClone(basis);
  const original = new Map(source.nodes.map(node => [node.id,node]));
  for (const node of current.nodes) {
    const before = shown.get(node.id);
    if (!before || !same(node.children,before.children)) return current;
    if (same(node,before)) continue;
    const entry = original.get(node.id);
    if (!entry) return current;
    if (before.label !== node.label) entry.label = node.label;
    if (before.role !== node.role) entry.role = node.role;
    if (!same(node.morph,before.morph)) entry.morph = node.morph;
  }
  return source;
}

export function convertible(tree: TreeDiagram) {
  return tree.kind !== 'dependency' && (!tree.form || ['constituency','xbar','bare'].includes(tree.form));
}

export function convertConstituent(input:TreeDiagram, id:string, config:TreeTheory) {
  const tree = treeDiagramSchema.parse(input);
  if (!convertible(tree) || tree.analysis?.mode !== 'syntax' || config.mode !== 'syntax') throw Error('TREE_MODE');
  if (theoryConflict(config)) throw Error('TREE_RULE');
  const branch = subtreeIds(tree,id);
  if (branch.size === 1 || id === tree.root) throw Error('TREE_SCOPE');
  const parent = tree.nodes.find(n => n.children.includes(id))!;
  const members = tree.nodes.filter(n => branch.has(n.id));
  const next = project({root:id,nodes:members,analysis:tree.analysis},config,tree);
  next.nodes[0].localTheory = config;
  parent.children[parent.children.indexOf(id)] = next.root;
  tree.nodes = tree.nodes.flatMap(node => node.id === id ? next.nodes : branch.has(node.id) ? [] : [node]);
  return {next:validateTransition(input,tree),root:next.root};
}
export function convertTheory(input: TreeDiagram, theory: TreeTheory, persist = true): TreeDiagram {
  const tree = treeDiagramSchema.parse(input);
  if (!convertible(tree) || tree.analysis?.mode !== theory.mode) throw Error('TREE_MODE');
  if (theoryConflict(theory)) throw Error('TREE_RULE');
  const basis = basisFor(tree);
  const native = tree.form==='xbar' || tree.form==='bare' ? tree.form : undefined;
  const analysis = {...tree.analysis,theory,...(persist && {preference:theory}),...(native && {parsedAs:native})};
  const raw = {...basis,analysis:{...basis.analysis!,language:analysis.language}};
  const converted = project(raw,theory);
  const next = {...tree, ...converted, basis:raw, analysis,
    ...(native && {form:'constituency' as const})};
  return validateTransition(tree,next);
}
