import type { TreeDiagram } from './tree-diagram';
import { anchorMovements, columnArrow, isTraceLabel, labelIndex, movementPairs, movementPositions, nextIndex, nullPronoun, subscript, supportsMovement, withIndex, withoutIndex, writtenGapSuffix } from './tree-movement';
import { copyLabel, lowerCopy, silentNode } from './tree-validation';
import { initialDisplay, localTheories } from './tree-theory';

export { columnArrow };

// The order in a snapshot can differ from the order on the page.
export function syntaxLeaves(tree: TreeDiagram) {
  const byId = new Map(tree.nodes.map(node => [node.id,node]));
  const leaves: TreeDiagram['nodes'] = [];
  function visit(id: string) {
    const node = byId.get(id)!;
    if (node.children.length) node.children.forEach(visit);
    else leaves.push(node);
  }
  visit(tree.root);
  return leaves;
}

// Each explicit link is written on one leaf and addresses another leaf.
export function columnLinks(tree: TreeDiagram) {
  const leaves = syntaxLeaves(tree);
  return leaves.flatMap(node => {
    const suffix = columnArrow.exec(node.label);
    if (!suffix?.index) return [];
    const target = leaves[Number(suffix[2])-1];
    return target && node !== target ? [{node,target,direction:suffix[1]}] : [];
  });
}

export function labelScript(label: string) {
  const match = /^([^_^|]+?)(?:\\)?([_^])([\p{L}\p{M}\p{Nd}]+)$/u.exec(label);
  if (match) return { base: match[1], upper: match[2] === '^', text: match[3] };
}

// A drawing instruction overrides inference at its endpoints, except
// that the destination of an explicit hop can still be an intermediate gap.
function explicitEndpoints(tree:TreeDiagram) {
  const explicit=new Set<string>();
  const gap=(label:string)=>{
    const base=label.replace(columnArrow,'');
    return isTraceLabel(base) ? '_'+labelIndex(base) : writtenGapSuffix(base);
  };
  if (tree.nodes.some(n=>columnArrow.test(n.label))) {
    for (const {node,target,direction} of columnLinks(tree)) {
      explicit.add(node.id);
      const from=gap(node.label);
      if (direction!=='->' || !from || from!==gap(target.label)) explicit.add(target.id);
    }
  }
  return explicit;
}

// A preference for the next parse does not govern the current drawing.
// In a mixed tree each lower occurrence follows its own local projection.
function licensedPairs<T extends {trace:string; antecedent:string; suffix?:string}>(tree:TreeDiagram,pairs:T[]) {
  if (!pairs.length) return pairs;
  const local = localTheories(tree);
  const nodes = new Map(tree.nodes.map(node=>[node.id,node]));
  const parents = new Map(tree.nodes.flatMap(n=>n.children.map(id=>[id,n] as const)));
  const copies = new Map<string,string>();
  const explicit=explicitEndpoints(tree);
  return pairs.filter(({trace,antecedent,suffix})=>{
    const config = local.get(trace) ?? tree.analysis?.theory;
    const gap = nodes.get(trace)!;
    const upper = nodes.get(antecedent)!;
    if (explicit.has(trace) || !movementPositions(upper,gap,nodes,parents)) return false;
    const symbol = suffix ? gap.label.slice(0,-suffix.length) : withoutIndex(gap.label);
    const copy = symbol.startsWith('⟨');
    if (config?.mode==='syntax' && copy!==(config.movement==='copy')) return false;
    if (!copy) return true;
    const expected = copies.get(antecedent) ?? copyLabel(tree,
      suffix ? {...upper,label:upper.label.slice(0,-suffix.length)} : upper,tree.analysis?.original ?? '');
    copies.set(antecedent,expected);
    // Clipboard text writes lexical subscripts as model_3, whereas a
    // quoted lower copy can retain the original Unicode glyph model₃.
    return symbol===expected || symbol===expected.replace(/_([1-9]\d?)(?!\d)/gu,(_,n)=>subscript(Number(n)));
  });
}

export function displayMovements(tree:TreeDiagram, generated = false) {
  if (!supportsMovement(tree)) return [];
  if (generated) tree = anchorMovements(tree);
  const config = tree.analysis?.theory;
  const bare = config?.mode === 'syntax' ? config.lexical : tree.form === 'bare';
  return licensedPairs(tree,movementPairs(tree.nodes,tree.root,{bare}));
}

// Keep the original binder for editing and coindexing. Only the drawn
// destination changes when a chain has an intervening visible landing site.
export function movementSteps<T extends {trace:string; antecedent:string}>(
  tree:TreeDiagram, pairs:readonly T[], visible:{has(id:string):boolean},
) {
  const steps = pairs.filter(p => visible.has(p.trace) && visible.has(p.antecedent))
    .map(p => ({...p, target:p.antecedent}));
  if (new Set(steps.map(p => p.antecedent)).size === steps.length) return steps;

  // Use the source hierarchy even when the view flattens bars or aligns
  // leaves. A unary wrapper such as [T t₂] occupies one slot in T′.
  const parents = new Map(tree.nodes.flatMap(n => n.children.map(id => [id,n] as const)));
  const coordination = new Set<string>();
  for (const node of tree.nodes) {
    if (/^(?:ConjP|Conj[′']|CoordP|CONJP)$/u.test(node.label)) coordination.add(node.id);
    if (/^(?:CC|Conj|and|or|but|nor)$/iu.test(node.label)) {
      const parent=parents.get(node.id);
      if (parent) coordination.add(parent.id);
    }
  }
  const chains = new Map<string, Map<string,string | null>>();
  for (const {trace,antecedent} of steps) {
    const sites = chains.get(antecedent) ?? new Map<string,string | null>();
    chains.set(antecedent,sites);
    let site = parents.get(trace);
    // Preserve distinct clausal and verbal positions in abbreviated
    // trees like [TP [T t₂] [VP [V t₂]]], even without an overt object.
    while (site?.children.length===1 && !/^(?:CP|TP|IP|vP|VP|S|SQ)$/u.test(site.label)) site=parents.get(site.id);
    // A one-word conjunct can consist of a single gap. It cannot be
    // the next stop for an extraction from the other conjunct.
    if (!site || coordination.has(site.id)) continue;
    // Equally placed gaps have no intrinsic order, even if one of them
    // is written inside an extra nominal wrapper.
    sites.set(site.id,sites.has(site.id) ? null : trace);
  }
  for (const step of steps) {
    const sites = chains.get(step.antecedent)!;
    for (let site = parents.get(step.trace); site; site = parents.get(site.id)) {
      const next = sites.get(site.id);
      if (next && next !== step.trace) {
        step.target = next;
        break;
      }
    }
  }
  return steps;
}

// Retain the author's symbols. Only a trace and a single matching binder
// license a link. Penn function tags and ordinary repeated labels stay intact.
export function writtenChains(tree: TreeDiagram) {
  return licensedPairs(tree,writtenPairs(tree));
}

export function writtenPairs(tree: TreeDiagram) {
  if (!supportsMovement(tree)) return [];
  const binders = new Map<string,string | null>();
  const gaps: {trace:string; suffix:string}[] = [];
  const nulls = new Set(tree.nodes.filter(n=>n.label === '-NONE-').flatMap(n=>n.children));
  const explicit=explicitEndpoints(tree);
  for (const node of tree.nodes) {
    if (explicit.has(node.id)) continue;
    const match = /(_[a-z]|-[1-9]\d*)$/u.exec(node.label);
    if (!match || !match.index) continue;
    const suffix = match[1], base = node.label.slice(0,match.index);
    if (base === 'PRO' || base === 'pro') continue;
    const penn = suffix.startsWith('-');
    if (penn ? base === '*T*' : /^(?:t|e|∅|⟨[^⟩]+⟩)$/u.test(base)) {
      if (!node.children.length && (!penn || nulls.has(node.id))) gaps.push({trace:node.id,suffix});
    } else if (!penn || node.children.length && /^[A-Z]/u.test(base)) {
      binders.set(suffix,binders.has(suffix) ? null : node.id);
    }
  }
  return gaps.flatMap(({trace,suffix})=>{
    const antecedent = binders.get(suffix);
    return antecedent ? [{trace,antecedent,suffix}] : [];
  });
}

// Editing may have invalidated the height or the spelling of a copy.
// Keep an unambiguous chain available for undo even before it is repaired.
export function editableMovements(tree: TreeDiagram) {
  if (!supportsMovement(tree)) return [];
  return [...movementPairs(tree.nodes,tree.root,{bare:tree.form==='bare'}), ...writtenPairs(tree)];
}

// Projection uses numeric indices internally. Only change a private
// graph, and keep the spelling needed to restore handwritten chains.
export function indexWrittenPairs(tree:TreeDiagram, pairs:ReturnType<typeof writtenPairs>) {
  const suffixes=new Map<number,string>();
  if (!pairs.length) return suffixes;
  const nodes=new Map(tree.nodes.map(n=>[n.id,n]));
  const labels=tree.nodes.map(n=>n.label);
  const indices=new Map<string,number>();
  for (const {trace,antecedent,suffix} of pairs) {
    const upper=nodes.get(antecedent)!;
    const lower=nodes.get(trace)!;
    let index=indices.get(antecedent);
    if (!index) {
      index=nextIndex(labels);
      upper.label=withIndex(upper.label.slice(0,-suffix.length),index,true);
      indices.set(antecedent,index);
      suffixes.set(index,suffix);
      labels.push(upper.label);
    }
    lower.label=withIndex(suffix.startsWith('-') ? 't' : lower.label.slice(0,-suffix.length),index);
  }
  return suffixes;
}

const compoundHead = /^([A-Za-z]+)\^0(?=_(?:\d+|[a-z])$|[₀-₉]+$)/u;
const stackedIndex = /^([^|]+)_([1-9]\d?)(?=\|)/u;
export function displaySyntax(tree:TreeDiagram, generated = false, {numbering = true} = {}) {
  return syntaxProjection(tree,generated,numbering && tree.analysis?.display?.style?.numbering ? 'apply' : 'skip').view;
}

// Inspect the same categories the renderer would number, before adding any
// display-only indices. Hidden nodes and lexical labels cannot form a group.
export function syntaxProjection(tree:TreeDiagram, generated:boolean, numbering:'apply'|'skip'|'inspect' = 'inspect') {
  if (tree.analysis?.mode === 'morphology' || tree.kind === 'dependency') return {view:tree,canNumber:false};
  if (generated) tree = anchorMovements(tree);
  if (numbering === 'skip' && !tree.analysis?.display && !tree.nodes.some(n => columnArrow.test(n.label) || compoundHead.test(n.label) || stackedIndex.test(n.label))) return {view:tree,canNumber:false};
  const prefs = tree.analysis?.display ?? initialDisplay;
  const byId = new Map(tree.nodes.map(node => [node.id,node]));
  const linked = new Set(prefs.indices && prefs.unary ? [] :
    displayMovements(tree,generated).flatMap(p => [p.antecedent,p.trace]));
  const written = new Map<string,string>();
  if (!generated && (!prefs.indices || !prefs.unary || !prefs.empty)) {
    for (const {trace,antecedent,suffix} of writtenChains(tree)) {
      written.set(trace,suffix);
      written.set(antecedent,suffix);
      linked.add(antecedent);
    }
  }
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
    const suffix = written.get(id);
    let label = node.label;
    if (!prefs.indices) {
      if (suffix) label = label.slice(0,-suffix.length);
      else if (linked.has(id)) label = withoutIndex(label);
    }
    label = label.replace(columnArrow,'') || label;
    // The single-line script renderer cannot span feature rows. Typeset
    // the first row only, leaving the stored label and movement pairs alone.
    label = label.replace(stackedIndex,(_,base,index) => base + subscript(Number(index)));
    if (node.children.length) {
      // A numbered head has two scripts, e.g. V^0_2. Keep the head mark
      // in the base so the normal subscript renderer can place the index.
      label = label.replace(compoundHead,'$1⁰');
      label = label.replace(/^([A-Za-z]+)[′'](?=[₀-₉]*$)/u,'$1' + (prefs.prime === 'ascii' ? "'" : '′'));
      if (prefs.heads && /^(?:[NVADvPCTI]|Adv|Neg|Voice|Mod|Asp|Poss|Num|Agr|Deg|Pred)(?:[₀-₉]+)?$/u.test(label)) {
        label = label.replace(/^[A-Za-z]+/u,'$&⁰');
      }
    }
    visible.set(id,{...node,label,children});
    return [node.id];
  }
  show(tree.root);
  let canNumber = false;
  if (numbering !== 'skip') {
    // Number repeated visible categories in reading order, without making
    // the numbers part of the source or inferring new movement pairs.
    const groups = new Map<string, TreeDiagram['nodes']>();
    function number(id: string) {
      const node = visible.get(id)!;
      if (!node.children.length) return;
      if (!labelScript(node.label) && !/[₀-₉]/u.test(node.label) && !linked.has(id)) {
        const group = groups.get(node.label) ?? [];
        group.push(node);
        groups.set(node.label, group);
      }
      node.children.forEach(number);
    }
    number(tree.root);
    // In monochrome, NP_1 and a movement-labelled NP₁ look identical.
    // Reserve coindices even when hidden, so toggling them cannot change
    // the numbering of an otherwise unchanged group.
    const reserved = new Set<number>();
    if (numbering === 'apply') for (const {label,children} of tree.nodes) {
      const mark = children.length || isTraceLabel(label) || nullPronoun(label)
        ? labelIndex(label) ?? Number(/_(\d+)(?:\||$)/u.exec(label)?.[1])
        : Number(writtenGapSuffix(label)?.slice(1));
      if (mark) reserved.add(mark);
    }
    for (const group of groups.values()) if (group.length > 1) {
      canNumber = true;
      if (numbering === 'inspect') break;
      let ordinal = 0;
      for (const node of group) {
        do { ordinal++; } while (reserved.has(ordinal));
        if (node.label.includes('|')) node.label = node.label.replace('|',subscript(ordinal) + '|');
        else node.label += '_' + ordinal;
      }
    }
  }
  return {view:{...tree,nodes:tree.nodes.flatMap(node => visible.get(node.id) ?? [])},canNumber};
}
