import { maxChildren, maxDependencyOrder, maxDepth, maxLabel, maxNodes, orderedDependencyNodes, treeDiagramSchema, validTreeText, type TreeDiagram } from './tree-diagram';
import { compactExportStem } from './exportName';
import { auxiliaryKey, auxiliaryTags } from './tree-auxiliary';
import { dependencyHeader, hasArrow, treeInputHint } from './tree-notation';
import { isManualTrace, isTraceLabel, labelIndex, manualTracePrefix, movementIndexMark, movementPairs, nextIndex, normalizeMovementLabel, normalizeTreeInput, nullPronoun, silentFeature, supportsMovement, traceShape, withIndex, withoutIndex, writtenGapSuffix } from './tree-movement';
import { inferTheory, localTheories } from './tree-theory';
import { copyLabel } from './tree-validation';
import { columnArrow, columnLinks, displayMovements, displaySyntax, editableMovements, movementSteps, syntaxLeaves, writtenChains, writtenPairs } from './theory-view';

export const exampleSentence = 'The man who caught the ball is my uncle';

function clone(diagram: TreeDiagram): TreeDiagram {
  return { ...diagram, nodes: diagram.nodes.map(node => ({ ...node, children: [...node.children] })) };
}

export function freshId(nodes: { id: string }[], prefix: 'n' | typeof manualTracePrefix = 'n') {
  const used = new Set(nodes.map(node => node.id));
  for (let index = 1; index <= maxNodes; index++) if (!used.has(prefix + index)) return prefix + index;
  throw new Error('TREE_TOO_BIG');
}

// Compute depths iteratively to bound stack use.
function depths(diagram: TreeDiagram) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const result = new Map<string, number>();
  const stack: [string, number][] = [[diagram.root, 0]];
  while (stack.length) {
    const [id, depth] = stack.pop()!;
    if (result.has(id) || depth > maxDepth) continue;
    result.set(id, depth);
    for (const child of byId.get(id)?.children ?? []) stack.push([child, depth + 1]);
  }
  return result;
}

function subtreeHeight(diagram: TreeDiagram, id: string) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  let height = 0;
  const stack: [string, number][] = [[id, 0]];
  const seen = new Set<string>();
  while (stack.length) {
    const [current, depth] = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    height = Math.max(height, depth);
    for (const child of byId.get(current)?.children ?? []) stack.push([child, depth + 1]);
  }
  return height;
}

export function labelAllowed(label: string) {
  const next = normalizeMovementLabel(label);
  return Boolean(next) && next.length <= maxLabel && validTreeText(next);
}

/** Editable landing sites, including siblings. The renderer checks the resulting chain. */
export function movementTargets(diagram: TreeDiagram, id: string) {
  const allowed = new Set<string>();
  if (id === diagram.root) return allowed;
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const source = byId.get(id);
  if (!source) return allowed;
  const phrase = diagram.kind !== 'dependency';
  if (phrase && !supportsMovement(diagram)) return allowed;
  const empty = (label: string) => /^(?:t|∅)$/u.test(withoutIndex(label)) || isTraceLabel(label) || nullPronoun(label) || !!writtenGapSuffix(label);
  // A bare e or a copy would itself become a trace when indexed, leaving no antecedent.
  if (phrase && (empty(source.label) || traceShape.test(source.label))) return allowed;
  const index = labelIndex(source.label);
  // Two ordinary words may share a lexical subscript. Only extending
  // an existing chain would give its lower occurrences two antecedents.
  if (phrase && index !== undefined) {
    const group=diagram.nodes.filter(n=>n.id!==id && labelIndex(n.label)===index);
    if (group.some(n=>isTraceLabel(n.label) || nullPronoun(n.label)) &&
      group.some(n=>!isTraceLabel(n.label) && !nullPronoun(n.label))) return allowed;
  }
  const levels = depths(diagram);
  let height = 0;
  const blocked = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const current = stack.pop()!;
    blocked.add(current);
    height = Math.max(height, levels.get(current)! - levels.get(id)!);
    stack.push(...byId.get(current)!.children);
  }
  for (const node of diagram.nodes) {
    if (!blocked.has(node.id) && !node.children.includes(id) && !(phrase && empty(node.label))
      && levels.get(node.id)! + 1 + height <= maxDepth) allowed.add(node.id);
  }
  return allowed;
}

export function moveConstituent(diagram: TreeDiagram, id: string, targetId: string) {
  if (!movementTargets(diagram, id).has(targetId)) return diagram;
  const next = clone(diagram);
  const parent = next.nodes.find(node => node.children.includes(id))!;
  const slot = parent.children.indexOf(id);
  if (diagram.kind === 'dependency') {
    parent.children.splice(slot, 1);
  } else {
    if (next.nodes.length >= maxNodes) throw new Error('TREE_TOO_BIG');
    const source = next.nodes.find(node => node.id === id)!;
    const suffix = writtenPairs(diagram).find(pair=>pair.antecedent===id)?.suffix;
    const config = localTheories(diagram).get(parent.id) ?? inferTheory(diagram);
    const upper = suffix ? {...source,label:source.label.slice(0,-suffix.length)} : source;
    const symbol = () => config?.mode === 'syntax' && config.movement === 'copy'
      ? copyLabel(next,upper,diagram.analysis?.original ?? '') : 't';
    const penn = suffix?.startsWith('-');
    let label: string;
    if (suffix) label = (penn ? '*T*' : symbol()) + suffix;
    else {
      const mark=labelIndex(source.label);
      const lexical=!source.children.length && mark!==undefined && !next.nodes.some(n=>
        labelIndex(n.label)===mark && (isTraceLabel(n.label) || nullPronoun(n.label)));
      const index = (lexical ? undefined : mark) ?? nextIndex(next.nodes.map(node => node.label));
      source.label = withIndex(source.label, index, lexical);
      label = withIndex(symbol(), index);
    }
    const trace = { id: freshId(next.nodes, manualTracePrefix), label, children: [] };
    next.nodes.push(trace);
    if (penn) {
      const wrapper = {id:freshId(next.nodes),label:'-NONE-',children:[trace.id]};
      next.nodes.push(wrapper);
      parent.children[slot] = wrapper.id;
    } else parent.children[slot] = trace.id;
  }
  next.nodes.find(node => node.id === targetId)!.children.unshift(id);
  return treeDiagramSchema.parse(next);
}

type MovementStep = { previous: TreeDiagram; analysisAdded?: boolean };

// Legacy traces have ordinary IDs. Reproduce the entire edit before treating one as manual.
function repeatsMove({ previous, analysisAdded }: MovementStep, diagram: TreeDiagram, head: string, trace: string, target?: string) {
  const added = previous.nodes.length;
  if (!target || previous.root !== diagram.root || diagram.nodes[added]?.id !== trace) return false;
  let replay: TreeDiagram;
  try { replay = moveConstituent(previous, head, target); }
  catch { return false; }
  const marker = replay.nodes[added];
  if (!marker || !isManualTrace(marker.id) || replay.nodes.length !== diagram.nodes.length) return false;
  const site = replay.nodes.find(node => node.children.includes(marker.id))!;
  site.children[site.children.indexOf(marker.id)] = trace;
  marker.id = trace;
  return JSON.stringify(replay) === JSON.stringify(analysisAdded ? { ...diagram, analysis: undefined } : diagram);
}

export function reverseMovement(diagram: TreeDiagram, id: string, isWrittenTreeInput: (input: string) => boolean, step?: MovementStep) {
  const selected = diagram.nodes.find(node => node.id === id);
  const links = editableMovements(diagram);
  const pair = links.find(p=>p.antecedent===id || p.trace===id);
  if (!selected || !pair) return { diagram, selected: id };
  const suffix = 'suffix' in pair ? pair.suffix : undefined;
  const strip = (label:string) => suffix ? label.slice(0,-suffix.length) : withoutIndex(label);
  const targets = new Set(links.filter(p=>p.antecedent===pair.antecedent).map(p=>p.trace));
  const traces = diagram.nodes.filter(node => targets.has(node.id));
  const controlled = diagram.nodes.some(node=>nullPronoun(node.label) &&
    ('index' in pair ? labelIndex(node.label)===pair.index : node.label.endsWith(pair.suffix)));
  const head = diagram.nodes.find(node=>node.id===pair.antecedent)!;
  if (head.id !== diagram.root
    && traces.length && traces.every(trace => !trace.children.length && trace.id !== diagram.root)) {
    if (id === head.id && traces.length > 1) throw new Error('TREE_CHOOSE_TRACE');
    const trace = id === head.id ? traces[0] : selected;
    const site = diagram.nodes.find(node => node.children.includes(trace.id))!;
    const parents = new Map(diagram.nodes.flatMap(node => node.children.map(child => [child, node.id] as const)));
    const ancestry: TreeDiagram['nodes'] = [];
    const byId = new Map(diagram.nodes.map(node => [node.id, node]));
    for (let origin = byId.get(parents.get(head.id) ?? ''); origin && origin.id !== diagram.root;
      origin = byId.get(parents.get(origin.id) ?? '')) ancestry.push(origin);
    const origin = ancestry[0];
    const phraseLabel = (node: TreeDiagram['nodes'][number]) => node.label.split('|', 1)[0].replace(/_\d+$/u,'');
    const wh = ancestry.findIndex(node => /^(?:WHNP|WHPP|WHADVP|WHADJP|WhP)$/u.test(phraseLabel(node)));
    const auxiliary = origin && /^(?:C|T|I|V|Aux)(?:\^0|⁰)?$/u.test(phraseLabel(origin)) && origin.children.length === 1;
    const lexicalHead = origin?.children.length === 1 && /^(?:NNP?S?|WP\$?|WDT|WRB|N|Wh|Adv|Det|D)$/u.test(origin.label);
    const flatProjection = diagram.form === 'ast' || diagram.form === 'feature';
    const whBoundary = ancestry.findIndex((node, at) => at > wh && /^(?:S|SQ|SBARQ?|CP)$/u.test(phraseLabel(node)));
    const piedPiping = ancestry.slice(wh + 1, whBoundary < 0 ? undefined : whBoundary).find(node => /^(?:WH)?PP$/u.test(phraseLabel(node)));
    const word = strip(head.label);
    const projectedWh = diagram.form === 'xbar' && /^(?:who|whom|which|what|whose|where|when|why|how)$/iu.test(word)
      ? ancestry.slice(0,whBoundary < 0 ? undefined : whBoundary).findLast(node=>/^(?:NP|DP|PP|AP|AdvP)$/u.test(phraseLabel(node))) : undefined;
    const bare = diagram.form === 'bare' && origin && origin.children.length > 1 && traces.length === 1
      && (/^(?:who|whom|which|what|whose|where|when|why|how)$/iu.test(word)
        || word === origin.label && !auxiliaryTags.has(auxiliaryKey(word)));
    // Only inferred movements may need to move the whole phrase with the indexed head.
    const manual = isManualTrace(trace.id) || !!step && repeatsMove(step, diagram, head.id, trace.id, parents.get(head.id));
    const unit = manual || head.children.length || auxiliary ? head
      : (lexicalHead || flatProjection) && wh >= 0 ? piedPiping ?? ancestry[wh]
        : projectedWh ?? (bare ? origin : lexicalHead || flatProjection ? ancestry.find(node => phraseLabel(node) === 'NP') ?? head : head);
    const penn = suffix?.startsWith('-') && site.label==='-NONE-';
    const wrap = site.id !== diagram.root && site.children.length === 1 && (penn ||
      !manual && (unit !== head || head.children.length > 0 && !!diagram.analysis?.original && !isWrittenTreeInput(diagram.analysis.original))
      && /^(?:NP|DP|PP|ADVP|AdvP|AP|ADJP)$/u.test(phraseLabel(site)));
    const landing = wrap ? site : trace;
    // Later edits may have placed the old site inside the moving subtree.
    if (containsNode(diagram, unit.id, site.id)) return { diagram, selected: id };
    if (depths(diagram).get(landing.id)! + subtreeHeight(diagram, unit.id) > maxDepth) throw new Error('TREE_TOO_BIG');
    const next = clone(diagram);
    const emptyOrigin = !manual && unit === head && auxiliary && origin !== site ? origin.id : undefined;
    next.nodes = next.nodes.filter(node => node.id !== trace.id && (!wrap || node.id !== site.id) && node.id !== emptyOrigin);
    for (const node of next.nodes) {
      node.children = node.children.filter(child => child !== unit.id && child !== emptyOrigin).map(child => child === landing.id ? unit.id : child);
      if (node.id === head.id && traces.length === 1 && !controlled) node.label = strip(node.label);
    }
    return { diagram: treeDiagramSchema.parse(next), selected: unit.id };
  }
  // Unrelated subscripts and incomplete chains have no movement to undo.
  return { diagram, selected: id };
}

export function renameNode(diagram: TreeDiagram, id: string, label: string) {
  const next = diagram.analysis?.mode === 'morphology' ? label.trim() : normalizeMovementLabel(label);
  if (diagram.nodes.find(node => node.id === id)?.label === next) return diagram;
  return treeDiagramSchema.parse({ ...diagram, root: diagram.root, nodes: diagram.nodes.map(node => node.id === id ? { ...node, label: next } : node) });
}

export function addChild(diagram: TreeDiagram, parentId: string, label = 'X') {
  const next = clone(diagram);
  const parent = next.nodes.find(node => node.id === parentId);
  if (!parent || next.nodes.length >= maxNodes || parent.children.length >= maxChildren) throw new Error('TREE_TOO_BIG');
  if ((depths(diagram).get(parentId) ?? 0) + 1 > maxDepth) throw new Error('TREE_TOO_BIG');
  const id = freshId(next.nodes);
  parent.children.push(id);
  const order = diagram.kind === 'dependency' ? Math.max(0, ...next.nodes.map(node => node.order ?? 0)) + 1 : undefined;
  next.nodes.push({ id, label, children: [], ...(order !== undefined ? { order, role: 'dep' } : {}) });
  // Compact sparse imported positions only when the next one would exceed the schema.
  if (order !== undefined && order > maxDependencyOrder) return withDependencyOrder(next, orderedDependencyNodes(next));
  return treeDiagramSchema.parse(next);
}

export function addSibling(diagram: TreeDiagram, id: string, label = 'X') {
  const next = clone(diagram);
  const parent = next.nodes.find(node => node.children.includes(id));
  if (!parent || next.nodes.length >= maxNodes || parent.children.length >= maxChildren) throw new Error('TREE_TOO_BIG');
  if ((depths(diagram).get(parent.id) ?? 0) + 1 > maxDepth) throw new Error('TREE_TOO_BIG');
  const sibling = freshId(next.nodes);
  parent.children.splice(parent.children.indexOf(id) + 1, 0, sibling);
  const node = { id: sibling, label, children: [], ...(diagram.kind === 'dependency' ? { role: 'dep' } : {}) };
  next.nodes.push(node);
  if (diagram.kind === 'dependency') {
    const ordered = orderedDependencyNodes(diagram);
    ordered.splice(ordered.findIndex(item => item.id === id) + 1, 0, node);
    return withDependencyOrder(next, ordered);
  }
  return treeDiagramSchema.parse(next);
}

export function removeNode(diagram: TreeDiagram, id: string) {
  if (id === diagram.root || !diagram.nodes.some(node => node.id === id)) return diagram;
  return removeSubtrees(diagram, [id]);
}

export function removeSubtrees(diagram: TreeDiagram, ids: string[]) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const drop = new Set<string>();
  const queue = [...ids];
  while (queue.length) {
    const current = queue.pop()!;
    if (current === diagram.root || drop.has(current) || !byId.has(current)) throw Error('TREE_REFERENCE');
    drop.add(current);
    queue.push(...byId.get(current)!.children);
  }
  return treeDiagramSchema.parse({
    ...diagram,
    root: diagram.root,
    nodes: diagram.nodes.filter(node => !drop.has(node.id)).map(node => ({
      ...node, children: node.children.filter(child => !drop.has(child)),
      ...(node.morph?.links && { morph: { ...node.morph, links: node.morph.links.filter(link => !drop.has(link.target)) } }),
    })),
  });
}

export function moveNode(diagram: TreeDiagram, id: string, direction: -1 | 1) {
  if (diagram.kind === 'dependency') return moveDependency(diagram, id, direction);
  const next = clone(diagram);
  const parent = next.nodes.find(node => node.children.includes(id));
  if (!parent) return diagram;
  const index = parent.children.indexOf(id), target = index + direction;
  if (target < 0 || target >= parent.children.length) return diagram;
  [parent.children[index], parent.children[target]] = [parent.children[target], parent.children[index]];
  return treeDiagramSchema.parse(next);
}

function moveDependency(diagram: TreeDiagram, id: string, direction: -1 | 1) {
  const ordered = orderedDependencyNodes(diagram);
  const index = ordered.findIndex(node => node.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return diagram;
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  return withDependencyOrder(diagram, ordered);
}

function withDependencyOrder(diagram: TreeDiagram, ordered: TreeDiagram['nodes']) {
  const positions = new Map(ordered.map((node, index) => [node.id, index + 1]));
  return treeDiagramSchema.parse({ ...diagram, nodes: diagram.nodes.map(node => ({ ...node, order: positions.get(node.id) })) });
}

function containsNode(diagram: TreeDiagram, id: string, target: string) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const stack = [id];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop()!;
    if (current === target) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(byId.get(current)?.children ?? []));
  }
  return false;
}

// Follow hierplane's sibling reordering and reparenting rules.
export function canDropNode(diagram: TreeDiagram, fromId: string, toId: string) {
  if (!fromId || !toId || fromId === toId || fromId === diagram.root || containsNode(diagram, fromId, toId)) return false;
  const parent = diagram.nodes.find(node => node.children.includes(fromId));
  if (!parent || parent.id === toId) return false;
  if (parent.children.includes(toId)) return true;
  const target = diagram.nodes.find(node => node.id === toId);
  if (!target || target.children.length >= maxChildren) return false;
  // Reparenting must not push the moved subtree past the depth bound.
  return (depths(diagram).get(toId) ?? 0) + 1 + subtreeHeight(diagram, fromId) <= maxDepth;
}

export function reorderTo(diagram: TreeDiagram, id: string, targetId: string) {
  if (!canDropNode(diagram, id, targetId)) return diagram;
  const next = clone(diagram);
  const parent = next.nodes.find(node => node.children.includes(id));
  if (!parent?.children.includes(targetId)) return diagram;
  const from = parent.children.indexOf(id), to = parent.children.indexOf(targetId);
  const [moved] = parent.children.splice(from, 1);
  parent.children.splice(to, 0, moved);
  if (diagram.kind === 'dependency') {
    const ordered = orderedDependencyNodes(diagram);
    const target = ordered.findIndex(node => node.id === targetId);
    const [word] = ordered.splice(ordered.findIndex(node => node.id === id), 1);
    ordered.splice(target, 0, word);
    return withDependencyOrder(next, ordered);
  }
  return treeDiagramSchema.parse(next);
}

export function reparentNode(diagram: TreeDiagram, id: string, nextParentId: string) {
  if (!canDropNode(diagram, id, nextParentId)) return diagram;
  const next = clone(diagram);
  const current = next.nodes.find(node => node.children.includes(id));
  const target = next.nodes.find(node => node.id === nextParentId);
  if (!current || !target || current.children.includes(nextParentId)) return diagram;
  current.children = current.children.filter(child => child !== id);
  target.children.push(id);
  return treeDiagramSchema.parse(next);
}

const quoteLabel = (value: string) => '"' + value.replaceAll('"', '""') + '"';
// An explicit @ keeps the reader from splitting the label or merging its spaces.
const explicitRole = (label: string, role?: string) => /@|\s{2}/u.test(label) || !!role && /[@\s]/u.test(role);
function writeLabel(label: string, role?: string, quoted = false) {
  if (explicitRole(label, role) || role && quoted) return quoteLabel(label) + '@' + (role ? quoteLabel(role) : '');
  const text = role ? `${label}@${role}` : label;
  return quoted || hasArrow.test(text) || /[\s()[\]"]|^_(?:[A-Z]|\{[^{}]+\}$)/u.test(text) ? quoteLabel(text) : text;
}

// Put indices outside quoted terminals so "the book"_1 displays as an indexed phrase.
function bracketLabel(label: string, role?: string, quoted = false) {
  if (explicitRole(label, role)) return writeLabel(label, role, quoted);
  if (role) return quoteLabel(label + '@' + role);
  const script = /^([^_^|]+)([_^][\p{L}\p{M}\p{Nd}]+)$/u.exec(label);
  const base = script?.[1] ?? label;
  const literal = /^\d|[_^]/u.test(base);
  return writeLabel(base,undefined,quoted || literal) + (script?.[2] ?? '');
}

export function treeText(diagram: TreeDiagram) {
  if (diagram.kind === 'dependency') return dependencyText(diagram);
  return bracketText(diagram);
}

// Ordinals distinguish repeated labels on the canvas. They must not become
// syntactic coindices when a bracketed tree is read back.
export function treeClipboardText(diagram: TreeDiagram, generated = true) {
  if (diagram.kind === 'dependency' || diagram.analysis?.mode === 'morphology') return treeText(diagram);
  const view = displaySyntax(diagram,generated,{numbering:false});
  const markers = new Map<string,string>();
  const required = new Map<string,number | string>();
  if (supportsMovement(diagram) && diagram.analysis?.display?.arrows) {
    const columns = new Map(syntaxLeaves(view).map((node,i) => [node.id,i+1]));
    const visible = new Set(view.nodes.map(node => node.id));
    function mark(id: string, direction: string, target: string) {
      const column = columns.get(target);
      if (column && columns.has(id)) markers.set(id,direction + column);
    }
    const pairs = [...displayMovements(diagram,generated), ...(!generated ? writtenChains(diagram) : [])];
    const steps = movementSteps(diagram,pairs,visible);
    // Flattening a projection can turn two successive positions into
    // siblings. Spell out only the hops the pasted hierarchy would lose.
    const flattened = view.nodes.length!==diagram.nodes.length && steps.some(p=>p.target!==p.antecedent)
      ? new Map(movementSteps(view,pairs,visible).map(p=>[p.trace,p.target])) : undefined;
    for (const step of steps) {
      const {trace,antecedent,target} = step;
      if (target!==antecedent && flattened && flattened.get(trace)!==target) mark(trace,'->',target);
      if ('suffix' in step) {
        if (!diagram.analysis.display.indices) {
          required.set(trace,step.suffix);
          required.set(antecedent,step.suffix);
        }
        continue;
      }
      if (columns.has(antecedent) && columns.has(trace)) {
        if (target === antecedent || !diagram.analysis.display.indices) mark(trace,'->',target);
      }
      // A column addresses a word, never a constituent. Keep the coindex
      // on the phrase and its gaps even if the canvas hides the indices.
      else if (!diagram.analysis.display.indices) {
        required.set(antecedent,step.index);
        required.set(trace,step.index);
      }
    }
    // Renumber explicit destinations if an earlier leaf is now hidden.
    if (diagram.nodes.some(node => columnArrow.test(node.label))) {
      for (const {node,direction,target} of columnLinks(diagram)) mark(node.id,direction,target.id);
    }
  }
  const nodes = view.nodes.map(node => {
    const needed = required.get(node.id);
    let label = typeof needed === 'number' ? withIndex(node.label,needed,true) : node.label + (needed ?? '');
    // Use ordinary script notation for lexical suffixes too. Otherwise
    // re-pasting CO₂ and H₂ as a written tree would link them by index.
    const index = movementIndexMark(label);
    if (index) label = label.slice(0,index.offset) + '_' + index.index + label.slice(index.offset + index.text.length);
    label = label.replace(/⁰$/u,'^0');
    return {...node,label};
  });
  return bracketText({...view,nodes},markers);
}

function bracketText(diagram: TreeDiagram, markers?: Map<string,string>) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const terminal = (id?: string) => !!id && byId.get(id)?.children.length === 0;
  const write = (id: string, previous?: string, next?: string): string => {
    const node = byId.get(id)!;
    const morph = node.morph;
    if (node.children.length) {
      // Generated constituents are labelled by category. Keep user labels
      // and show the surface form on unary changes such as go → went.
      const category = morph?.pos && node.label === morph.form ? morph.pos : undefined;
      const label = category && node.children.length === 1 && byId.get(node.children[0])?.label !== node.label
        ? category + '|' + node.label : category ?? node.label;
      const children = node.children.map((child,i,ids) => write(child,ids[i-1],ids[i+1]));
      const name = markers ? bracketLabel(label, node.role) : writeLabel(label, node.role);
      return '[' + name + ' ' + children.join(' ') + ']';
    }
    const marker = markers?.get(id);
    if (!marker && !morph && id !== diagram.root) {
      // A link can merge its source with the preceding words even when grouping is off.
      const arrow = columnArrow.exec(node.label);
      if (arrow?.index) return writeLabel(node.label.slice(0,arrow.index),node.role,terminal(previous)) + ' ' + arrow[0].trim();
    }
    const label = markers
      ? bracketLabel(node.label, node.role, terminal(previous) || terminal(next) || !!(marker && node.role))
      : writeLabel(node.label,node.role);
    if (marker) return label + ' ' + marker;
    const role = morph?.roles?.split(',')[0].trim();
    const tag = morph?.pos || (role && role[0].toUpperCase() + role.slice(1));
    if (tag) return `[${writeLabel(tag)} ${label}]`;
    return id === diagram.root ? `[${label}]` : label;
  };
  return write(diagram.root);
}

// Presentation metadata belongs to the saved diagram, not the bracket grammar.
export { treeText as treeSource };

function dependencyText(diagram: TreeDiagram) {
  const ordered = orderedDependencyNodes(diagram);
  const index = new Map(ordered.map((node, position) => [node.id, position + 1]));
  const heads = new Map(diagram.nodes.flatMap(node => node.children.map(child => [child, index.get(node.id)] as const)));
  // Tabular fields preserve literal underscores, spaces and multiword relation labels.
  const tabular = ordered.some(({ label, role }) => /_| {2}|[^\S ]/u.test(label) || normalizeTreeInput(label) !== label
    || role && (/\s/u.test(role) || normalizeTreeInput(role) !== role));
  const lines = ordered.map(node => {
    const head = heads.get(node.id) ?? 0;
    const word = tabular ? node.label : node.label.replaceAll(' ', '_');
    return [index.get(node.id), word, head, node.role ?? (head ? 'dep' : 'root')].join(tabular ? '\t' : ' ');
  });
  return (tabular ? [dependencyHeader, ...lines] : lines).join('\n');
}

export function parentId(diagram: TreeDiagram, id: string) {
  return diagram.nodes.find(node => node.children.includes(id))?.id;
}

// Words in surface order: a phrase tree reads its leaves, a dependency tree its ordered words.
export function surfaceWords(diagram: TreeDiagram, lexicalTraceIndices?: ReadonlySet<number>) {
  if (diagram.kind === 'dependency') return orderedDependencyNodes(diagram).map(node => node.label);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const syntacticTrace = (label: string) => isTraceLabel(label) && !lexicalTraceIndices?.has(labelIndex(label)!);
  const linked = new Set(movementPairs(diagram.nodes, diagram.root, { bare: diagram.form === 'bare' })
    .flatMap(pair => syntacticTrace(byId.get(pair.trace)!.label) ? [pair.antecedent] : []));
  const words: string[] = [];
  const walk = (id: string, parent?: string) => {
    const node = byId.get(id);
    if (!node) return;
    // Omit traces and strip movement indices from their antecedents.
    if (!node.children.length) {
      if (silentFeature(node.label, parent) || syntacticTrace(node.label)) return;
      words.push(linked.has(id) ? withoutIndex(node.label) : node.label);
      return;
    }
    for (const child of node.children) walk(child, node.label);
  };
  walk(diagram.root);
  return words;
}

const punctuationOnly = /^[^\p{L}\p{N}]+$/u;

// Rejoin clitics before forming a hyphenated filename.
function fileNameStem(words: readonly string[], limit = Infinity) {
  const cleaned = words
    .flatMap(word => word.split(/\s+/u))
    .map(word => word.replace(/[<>:"/\\|?*\p{C}]/gu, '').replace(/^[.-]+|[.-]+$/gu, ''))
    .filter(word => word && !punctuationOnly.test(word));
  const kept: string[] = [];
  let length = 0;
  for (const word of cleaned) {
    const clitic = kept.length > 0 && /^(?:n't|['’])/u.test(word);
    length += word.length + (kept.length && !clitic ? 1 : 0);
    if (length > limit) break;
    if (clitic) kept[kept.length - 1] += word;
    else kept.push(word);
  }
  return kept;
}

function diagramFileWords(diagram: TreeDiagram, limit?: number) {
  return fileNameStem(surfaceWords(diagram).map(word => word.split('|')[0]!), limit);
}

// Use the diagram's surface words without category labels.
export function treeFileName(diagram: TreeDiagram, fallback = 'syntax-tree', limit = 80) {
  const kept = diagramFileWords(diagram, limit);
  return kept.length > 1 ? kept.join('-') : fallback;
}

// Derive a fallback name from plain sentence input.
export function proseFileName(text: string, limit = 80) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const kept = fileNameStem(trimmed.split(/\s+/u), limit);
  return kept.length > 1 ? kept.join('-') : undefined;
}

// Only automatic download names use this compact budget. History titles and
// typed names retain the dialog's 80-character allowance.
export function treeExportFileName(diagram: TreeDiagram, source: string, candidate = '') {
  const suffix = candidate ? '-' + candidate.slice(0, 5) : '';
  let words = diagramFileWords(diagram);
  if (words.length < 2 && treeInputHint(source) === false) {
    const sentence = fileNameStem(source.split(/\s+/u));
    if (sentence.length > 1) words = sentence;
  }
  return compactExportStem(words, { fallback: 'syntax-tree', suffix, separator: '-', minWords: 2 });
}
