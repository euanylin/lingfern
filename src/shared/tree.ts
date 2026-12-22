import { blankTree, maxChildren, maxDepth, maxLabel, maxNodes, maxRole, maxTreeSourceLength, orderedDependencyNodes, treeDiagramSchema, validTreeText, type TreeDiagram, type TreeForm } from './tree-diagram';
import { fixedDependencyMarkers, hasMatrixObjectAfterBareRelativeVerb, indexMovement, isAttestedParticiple, matrixVerbAfterBareRelativeObject, parseTaggedSentence, recoverClauseGrammar, recoverModelRelativeBoundary, sharedQuestion } from './tree-parse';
import {
  glossParts, joinFalseNegations, modelClauseMarkers, modelGerundLists, modelInterruptions, modelRestarts, proseListItem,
  reconcileGerundLists, reconcileInterruptions, reconcileModelClauses, reconcileQuestionPath, reconcileRestarts, refineModelAttachments, type ModelDependencyRow,
} from './tree-udpipe';
import { calendarDateHead, calendarMonth, clockWithMeridiem } from './tree-dates';
import { auxiliaryKey } from './tree-auxiliary';
import { attachPunctuation, liftFinalStop, separatePunctuation, prepareQuotations } from './tree-punctuation';
import { dependencyWords } from './tree-dependency-words';
import type { PosLookup } from './wordnet-pos';
import { isTraceLabel, labelIndex, movementIndexMark, movementPairs, nextIndex, normalizeMovementLabel, normalizeTreeInput, nullPronoun, silentFeature, supportsMovement, withIndex, withoutIndex, writtenGapSuffix } from './tree-movement';
import { inferTheory, localTheories } from './tree-theory';
import { copyLabel } from './tree-validation';
import { discourseAdverb, headIndex, isFiniteVerbPhrase, isQuotedWhQuestion, isReportingVerb, presentReportingAside, presentTree, phraseDependencies, questionTag, quotedReportingArguments, rowsToDependency, selectsFiniteClause, treebankLabels, type RawNode } from './tree-forms';
import { fallbackPos, fallbackVerbReadings } from './tree-lexicon';
import { dependencyReadings, syntaxReadings, type Reading } from './tree-ambiguity';
import { compareDependencies } from './tree-confidence';
import { acceptsModelQuestion, matchesQuestion, matchesQuestionDependency, matchesQuestionProjection, questionEvidence } from './tree-question-review';
import { columnArrow, columnLinks, displayMovements, displaySyntax, editableMovements, movementSteps, syntaxLeaves, writtenChains, writtenPairs } from './theory-view';
export { blankTree, isClearedTree, orderedDependencyNodes, treeDiagramSchema, treeFormRoot, treeForms, treeViews, type TreeDiagram, type TreeForm } from './tree-diagram';
export { estimateLabelWidth, labelLines, layoutTree, treeArrowPath, treeArrowPoints, treeEdgeLabelPoint, treePdf, treeSvg, type TreeLayout } from './tree-render';

type Raw = { label: string; children: Raw[]; writtenRole?: string };
// The built-in example must render identically before and after hydration.
export const exampleSentence = 'The man who caught the ball is my uncle';

export function exampleTree(form: TreeForm = 'constituency'): TreeDiagram {
  try { return drawTree(exampleSentence, form); } catch { return blankTree(form); }
}

function clone(diagram: TreeDiagram): TreeDiagram {
  return { ...diagram, nodes: diagram.nodes.map(node => ({ ...node, children: [...node.children] })) };
}

export function freshId(nodes: { id: string }[]) {
  const used = new Set(nodes.map(node => node.id));
  for (let index = 1; index <= maxNodes; index++) if (!used.has(`n${index}`)) return `n${index}`;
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
  if (phrase && empty(source.label)) return allowed;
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
    const trace = { id: freshId(next.nodes), label, children: [] };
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

export function cancelMovement(diagram: TreeDiagram, id: string) {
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
    // Automatic indices sit on a visible head, while the landing slot belongs to the phrase.
    const unit = head.children.length || auxiliary ? head
      : (lexicalHead || flatProjection) && wh >= 0 ? piedPiping ?? ancestry[wh]
        : projectedWh ?? (bare ? origin : lexicalHead || flatProjection ? ancestry.find(node => phraseLabel(node) === 'NP') ?? head : head);
    const penn = suffix?.startsWith('-') && site.label==='-NONE-';
    const wrap = site.id !== diagram.root && site.children.length === 1 && (penn ||
      (unit !== head || head.children.length > 0 && !!diagram.analysis?.original && !isWrittenTreeInput(diagram.analysis.original))
      && /^(?:NP|DP|PP|ADVP|AdvP|AP|ADJP)$/u.test(phraseLabel(site)));
    const landing = wrap ? site : trace;
    // Later edits may have placed the old site inside the moving subtree.
    if (containsNode(diagram, unit.id, site.id)) return { diagram, selected: id };
    if (depths(diagram).get(landing.id)! + subtreeHeight(diagram, unit.id) > maxDepth) throw new Error('TREE_TOO_BIG');
    const next = clone(diagram);
    const emptyOrigin = unit === head && auxiliary && origin !== site ? origin.id : undefined;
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
function writeLabel(label: string, role?: string, quoted = false) {
  if (label.includes('@') || role && (quoted || /[@\s]/u.test(role))) return quoteLabel(label) + '@' + (role ? quoteLabel(role) : '');
  const text = role ? `${label}@${role}` : label;
  return quoted || /[\s()[\]"]/u.test(text) ? quoteLabel(text) : text;
}

// A quoted base is one terminal. Put the script outside its quotes so that
// "the book"_1 is typeset as an indexed phrase rather than literal text.
function bracketLabel(label: string, role?: string, quoted = false) {
  if (label.includes('@') || role && /[@\s]/u.test(role)) return writeLabel(label, role, quoted);
  if (role) return quoteLabel(label + '@' + role);
  const script = /^([^_^|]+)([_^][\p{L}\p{M}\p{Nd}]+)$/u.exec(label);
  const base = script?.[1] ?? label;
  const literal = /^\d|^(?:->|<-|<>)|[_^]/u.test(base);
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
  const write = (id: string, quoted = false): string => {
    const node = byId.get(id)!;
    const morph = node.morph;
    if (node.children.length) {
      // Generated constituents are labelled by category. Keep user labels
      // and show the surface form on unary changes such as go → went.
      const category = morph?.pos && node.label === morph.form ? morph.pos : undefined;
      const label = category && node.children.length === 1 && byId.get(node.children[0])?.label !== node.label
        ? category + '|' + node.label : category ?? node.label;
      // Separate adjacent leaves even when "group consecutive words" is on.
      const terminal = (id: string) => byId.get(id)?.children.length === 0;
      const children = node.children.map((child,i,ids) =>
        write(child,!!markers && (terminal(ids[i-1]) || terminal(ids[i+1]))));
      const name = markers ? bracketLabel(label, node.role) : writeLabel(label, node.role);
      return '[' + name + ' ' + children.join(' ') + ']';
    }
    const marker = markers?.get(id);
    const label = markers ? bracketLabel(node.label, node.role, quoted || !!(marker && node.role)) : writeLabel(node.label,node.role);
    if (marker) return label + ' ' + marker;
    if (!node.role && !morph && id !== diagram.root) {
      const arrow = columnArrow.exec(node.label);
      if (arrow && arrow.index) return writeLabel(node.label.slice(0,arrow.index)) + ' ' + arrow[0].trim();
    }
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
  const tabular = ordered.some(node => /_| {2}/u.test(node.label) || /\s/u.test(node.role ?? ''));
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
function surfaceWords(diagram: TreeDiagram, lexicalTraceIndices?: ReadonlySet<number>) {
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
function fileNameStem(words: readonly string[], limit: number) {
  const cleaned = words
    .flatMap(word => word.split(/\s+/u))
    .map(word => word.replace(/[<>:"/\\|?*\p{C}]/gu, '').replace(/^[.-]+|[.-]+$/gu, ''))
    .filter(word => word && !punctuationOnly.test(word));
  const kept: string[] = [];
  for (const word of cleaned) {
    const clitic = /^(?:n't|['’])/u.test(word);
    if (clitic && kept.length) {
      const joined = [...kept.slice(0, -1), kept.at(-1)! + word];
      if (joined.join('-').length > limit) break;
      kept[kept.length - 1] += word;
      continue;
    }
    if (kept.length && [...kept, word].join('-').length > limit) break;
    kept.push(word);
  }
  return kept;
}

// Use the diagram's surface words without category labels.
export function treeFileName(diagram: TreeDiagram, fallback = 'syntax-tree', limit = 80) {
  const words = surfaceWords(diagram).map(word => word.split('|')[0]!);
  const kept = fileNameStem(words, limit);
  return kept.length > 1 ? kept.join('-') : fallback;
}

// Derive a fallback name from plain sentence input.
export function sentenceFileName(text: string, limit = 80) {
  const trimmed = text.trim();
  if (!trimmed || isWrittenTreeInput(trimmed)) return;
  const kept = fileNameStem(trimmed.split(/\s+/u), limit);
  return kept.length > 1 ? kept.join('-') : undefined;
}

function splitRole(label: string) {
  const arrow = columnArrow.exec(label);
  const match = /^(.*)@([^@\s]+)$/u.exec(arrow ? label.slice(0,arrow.index) : label);
  if (!match?.[1] || !match[2]) return { label };
  return { label: match[1] + (arrow?.[0] ?? ''), role: match[2] };
}

// Recognize a copied chain only when a trace/copy and its antecedent agree.
// Ordinary scripts (including repeated NP_1 labels) are not movement indices.
export function restoreWrittenMovements(tree: TreeDiagram) {
  type Entry = { node: TreeDiagram['nodes'][number]; label: string; index: number; trace: boolean };
  const entries = new Map<string,Entry>();
  for (const node of tree.nodes) {
    const text = node.label.replace(columnArrow,'');
    const match = /^([^|]+)_([1-9]\d?)(?=\||$)/u.exec(text);
    if (!match) continue;
    const index = Number(match[2]);
    const label = withIndex(match[1] + text.slice(match[0].length),index,true);
    entries.set(node.id,{node,label,index,trace:isTraceLabel(label)});
  }
  function restore(trace: Entry, head: Entry) {
    // The internal pair now supplies the edge, including on subsequent edits.
    head.node.label = head.label;
    trace.node.label = trace.label;
  }
  const explicit = new Set<string>();
  if (tree.nodes.some(node => columnArrow.test(node.label))) {
    const candidates: {from: Entry; to: Entry}[] = [];
    for (const {node,target,direction} of columnLinks(tree)) {
      explicit.add(node.id);
      const from = entries.get(direction === '<-' ? target.id : node.id);
      const to = entries.get(direction === '<-' ? node.id : target.id);
      // An incoming hop does not replace the intermediate gap's own
      // outgoing coindex. Its destination can still be a whole phrase.
      if (!(direction==='->' && from?.trace && to?.trace && from.index===to.index)) explicit.add(target.id);
      if (direction !== '<>' && from?.trace && to && !to.trace && from.index === to.index && !columnArrow.test(target.label))
        candidates.push({from,to});
    }
    if (candidates.length) {
      // Drop a redundant column instruction only if the inferred step
      // actually has both of its endpoints, including the next stop.
      const decoded = {...tree,nodes:tree.nodes.map(node=>{
        const entry = entries.get(node.id);
        return entry ? {...node,label:entry.label} : node;
      })};
      const visible = new Set(tree.nodes.map(node=>node.id));
      const steps = movementSteps(decoded,displayMovements(decoded),visible);
      for (const {from,to} of candidates) {
        if (steps.some(step=>step.trace===from.node.id && step.target===to.node.id)) restore(from,to);
      }
    }
  }
  // An explicit lexical link and a coindexed phrase can share a sentence.
  // Repeated category labels alone never license a movement.
  const heads = new Map<number,Entry | undefined>();
  for (const entry of entries.values()) {
    if (entry.trace || nullPronoun(entry.label)) continue;
    heads.set(entry.index,heads.has(entry.index) ? undefined : entry);
  }
  for (const trace of entries.values()) {
    const head = heads.get(trace.index);
    if ((trace.trace || nullPronoun(trace.label)) && head && !explicit.has(trace.node.id)
      && !columnArrow.test(head.node.label)) restore(trace,head);
  }
}

function assign(raw: Raw, form: TreeForm, writtenRoles = true): TreeDiagram {
  const nodes: TreeDiagram['nodes'] = [];
  const walk = (node: Raw, depth: number): string => {
    if (nodes.length >= maxNodes) throw new Error('TREE_TOO_BIG');
    if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
    const parts = writtenRoles && node.writtenRole === undefined ? splitRole(normalizeMovementLabel(node.label)) : { label: node.label, role: node.writtenRole };
    if (!parts.label || !validTreeText(parts.label)) throw new Error('TREE_PARSE');
    const slot = { id: `n${nodes.length + 1}`, label: parts.label, children: [] as string[], ...(parts.role ? { role: parts.role } : {}) };
    nodes.push(slot);
    slot.children = node.children.map(child => walk(child, depth + 1));
    return slot.id;
  };
  const tree = { root: walk(raw, 0), nodes, ...(form ? { form } : {}) };
  if (writtenRoles) {
    const marked = nodes.filter(n => columnArrow.test(n.label));
    if (marked.length && columnLinks(tree).length !== marked.length) throw new Error('TREE_PARSE_LINK');
  }
  // The written suffix is syntax, so check the stored length after decoding it.
  if (writtenRoles && nodes.some(node => /_[1-9]/u.test(node.label))) restoreWrittenMovements(tree);
  if (nodes.some(node => node.label.length > maxLabel)) throw new Error('TREE_PARSE');
  return treeDiagramSchema.parse(tree);
}

type BracketToken = string | { label: string; writtenRole?: string };
const tokenParts = (token: BracketToken) => typeof token === 'string' ? { label: token } : token;

function readQuoted(input: string, start: number) {
  let label = '', end = start + 1;
  for (;;) {
    const quote = input.indexOf('"', end);
    if (quote === -1) throw new Error('TREE_PARSE');
    label += input.slice(end, quote);
    end = quote + 1;
    if (input[end] !== '"') break;
    label += '"';
    end++;
  }
  if (!label) throw new Error('TREE_PARSE');
  return { label, end };
}

function scan(input: string) {
  const tokens: BracketToken[] = [];
  for (let index = 0; index < input.length;) {
    const char = input[index];
    if (/\s/u.test(char)) { index++; continue; }
    if ('()[]'.includes(char)) { tokens.push(char); index++; continue; }
    if (char === '"') {
      const field = readQuoted(input, index);
      index = field.end;
      if (input[index] === '_' || input[index] === '^') {
        const suffix = /^[_^][\p{L}\p{M}\p{Nd}]+/u.exec(input.slice(index));
        if (suffix) {
          field.label += suffix[0];
          index += suffix[0].length;
        }
      }
      // An external @ separates a literal label from an optional quoted edge role.
      if (input[index] === '@' && (!input[index + 1] || /[\s()[\]"]/u.test(input[index + 1]))) {
        index++;
        const role = input[index] === '"' ? readQuoted(input, index) : undefined;
        tokens.push({ label: field.label, writtenRole: role?.label ?? '' });
        if (role) index = role.end;
      } else tokens.push({ label: field.label });
      if (index < input.length && !/[\s()[\]]/u.test(input[index]))
        throw new Error(hasArrow.test(input.slice(index,index+2)) ? 'TREE_PARSE_LINK' : 'TREE_PARSE');
      continue;
    }
    let end = index + 1;
    while (end < input.length && !/[\s()[\]"]/u.test(input[end])) end++;
    tokens.push(input.slice(index, end));
    index = end;
  }
  return tokens;
}

const arrowToken = /^(?:->|<-|<>)[1-9]\d{0,3}$/u;
const hasArrow = /->|<-|<>/u;
type Grouping = { merge:boolean; optional?:boolean };
function readNode(tokens: BracketToken[], start: number, depth = 0, grouping?: Grouping): { node: Raw; next: number } {
  if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
  const token = tokens[start];
  if (!token || token === ')' || token === ']') throw new Error('TREE_PARSE');
  if (token !== '(' && token !== '[') return { node: { ...tokenParts(token), children: [] }, next: start + 1 };
  const close = token === '(' ? ')' : ']';
  const name = tokens[start + 1];
  if (!name || (typeof name === 'string' && '()[]'.includes(name))) throw new Error('TREE_PARSE');
  if (grouping && typeof name === 'string' && hasArrow.test(name)) throw new Error('TREE_PARSE_LINK');
  const children: Raw[] = [];
  let cursor = start + 2;
  while (tokens[cursor] !== close) {
    if (cursor >= tokens.length) throw new Error('TREE_PARSE');
    const item = tokens[cursor];
    if (!grouping || item === '[' || item === '(') {
      const child = readNode(tokens,cursor,depth+1,grouping);
      children.push(child.node);
      cursor = child.next;
      continue;
    }
    // A link terminates one leaf. Neither a constituent nor a second link
    // may serve as its source. Quotes delimit a single literal terminal.
    if (depth >= maxDepth) throw new Error('TREE_TOO_BIG');
    if (typeof item !== 'string') {
      children.push({...item,children:[]});
      cursor++;
    } else {
      const words: string[] = [];
      while (typeof tokens[cursor] === 'string') {
        const word = tokens[cursor] as string;
        if (/^[()[\]]$/u.test(word) || hasArrow.test(word)) break;
        words.push(word);
        cursor++;
      }
      if (!words.length) throw new Error(hasArrow.test(item) ? 'TREE_PARSE_LINK' : 'TREE_PARSE');
      const linked = arrowToken.test(String(tokens[cursor]));
      // In [S Kim saw Jo ->1] Jo is the source. In [NP the book ->1]
      // the multiword value is one terminal.
      const flat = /^(?:S|SQ|SINV|ROOT)$/u.test(tokenParts(name).label);
      const fixed = linked && !flat;
      if (!fixed && words.length > 1) grouping.optional = true;
      if (grouping.merge || fixed) children.push({label:words.join(' '),children:[]});
      else for (const label of words) children.push({label,children:[]});
    }
    const arrow = tokens[cursor];
    if (typeof arrow === 'string' && arrowToken.test(arrow)) {
      children.at(-1)!.label += ' ' + arrow;
      cursor++;
    }
  }
  const parts = tokenParts(name);
  if (grouping && token === '[' && typeof name === 'string') {
    // A subscript on the opening bracket names the constituent itself.
    parts.label = name.replace(/^_\{([^{}]+)\}$/u,'$1').replace(/^_(?=[A-Z])/u,'');
  }
  return { node: { ...parts, children }, next: cursor + 1 };
}

function parseBrackets(input: string, grouping?: Grouping) {
  const tokens = scan(input);
  if (grouping && tokens.some(token => token === (tokens[0] === '(' ? '[' : '('))) throw new Error('TREE_PARSE');
  // Some Penn-style treebank files enclose a single parse in an unlabelled
  // pair of parentheses. Never unwrap two sibling trees as one sentence.
  if (grouping && tokens[0] === '(' && tokens[1] === '(' && tokens.at(-1) === ')') {
    tokens.pop();
    tokens.shift();
  }
  const parsed = readNode(tokens, 0, 0, grouping);
  if (parsed.next !== tokens.length) throw new Error('TREE_PARSE');
  return parsed.node;
}

// Morphological labels may contain literal movement indices, @ and IPA
// modifier letters. Only the bracket grammar is shared with syntax.
export function readMorphologyBrackets(text: string) {
  if (text.length > maxTreeSourceLength || !/^[[(]/.test(text)) throw new Error('TREE_PARSE');
  const { nodes, root } = assign(parseBrackets(text), 'constituency', false);
  return { nodes, root };
}

const pennTokens = new Map([['-LRB-', '('], ['-RRB-', ')'], ['-LSB-', '['], ['-RSB-', ']'], ['-LCB-', '{'], ['-RCB-', '}'], ['``', '"'], ["''", '"']]);
function checkedTreeInput(input: string) {
  const text = normalizeTreeInput(input).trim();
  if (!text || text.length > maxTreeSourceLength || !validTreeText(text.replace(/[\t\r\n]/gu, ''))) throw new Error('TREE_PARSE');
  return text;
}

const modelSurface = (value: string) => normalizeTreeInput(value).replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/\s+/gu, ' ').trim();
const normalizedModelSource = (value: string) => normalizeTreeInput(value).replace(/\s+/gu, ' ').trim();

// The installed tokenizers separate established reductions and the learner spelling “alot”.
const joinedModelForms = new Set(['a|lot', 'can|not', 'du|nno', 'dun|no', 'gim|me', 'gon|na', 'got|ta', 'lem|me', 'out|ta', 'wan|na']);
const negativeStems = /^(?:ai|am|are|ca|can|could|dare|did|do|does|had|has|have|is|may|might|must|need|ought|sha|shall|should|was|were|wo|would)$/u;
const cliticStems = /^(?:i|you|he|she|it|we|they|that|this|there|here|who|where|what|when|how)$/u;
const letterAtEnd = /[\p{L}\p{M}]$/u;
const letterAtStart = /^[\p{L}\p{M}]/u;
const wordAtEnd = /[\p{L}\p{M}\p{N}]$/u;
const wordAtStart = /^[\p{L}\p{M}\p{N}]/u;
const subscriptAtEnd = /[₀-₉]$/u;
const subscriptAtStart = /^[₀-₉]/u;

function allowsModelWordSplit(source: string, boundary: number) {
  const left = /[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*$/u.exec(source.slice(0, boundary))?.[0].toLowerCase() ?? '';
  const right = /^[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/u.exec(source.slice(boundary))?.[0].toLowerCase() ?? '';
  return joinedModelForms.has(`${left}|${right}`)
    || negativeStems.test(left) && /^(?:n'?t)$/u.test(right)
    || cliticStems.test(left) && /^(?:d|ll|m|re|s|ve)$/u.test(right);
}

type ModelSurfaceOptions = {
  allowJoinedBoundary?: (next: number) => boolean;
  normalizeSubscripts?: boolean;
  pennQuotes?: ReadonlyMap<number, string>;
};

function matchesModelSurface(source: string, words: readonly string[], matched?: (index: number, spelling: string, joinedNext: boolean, offset: number) => void,
  { allowJoinedBoundary, normalizeSubscripts = false, pennQuotes }: ModelSurfaceOptions = {}) {
  const comparableText = (spelling: string) => {
    const text = modelSurface(spelling);
    return normalizeSubscripts ? text.replace(/[₀-₉]/gu, digit => digit.normalize('NFKC')) : text;
  };
  const surface = normalizedModelSource(source);
  const comparable = comparableText(surface);
  let at = 0;
  for (const [i, word] of words.entries()) {
    // A literal Penn quote in pasted text spans two characters. Keep it
    // only when the model emitted that exact mark at the source offset.
    const literal = pennQuotes?.get(i);
    const token = literal && surface.startsWith(literal, at) ? literal : comparableText(word);
    if (!token || !comparable.startsWith(token, at)) return false;
    const end = at + token.length;
    const next = surface.codePointAt(end);
    const joined = next !== undefined && next !== 32;
    if (joined) {
      const nextCharacter = String.fromCodePoint(next);
      const splitsSubscript = subscriptAtEnd.test(surface[end - 1]) && wordAtStart.test(nextCharacter)
        || wordAtEnd.test(token) && subscriptAtStart.test(nextCharacter);
      // Clitics can split inside a spelling. A lexical subscript stays with its word.
      const splitsWord = letterAtEnd.test(token) && letterAtStart.test(nextCharacter) && !allowsModelWordSplit(comparable, end);
      if ((splitsSubscript || splitsWord) && !allowJoinedBoundary?.(i + 1)) return false;
    }
    matched?.(i, surface.slice(at, end), joined, at);
    at = end;
    if (surface[at] === ' ') at++;
  }
  return at === surface.length;
}
const auxiliaryTags = new Map([
  ['am', 'VBP'], ['are', 'VBP'], ['were', 'VBD'], ['was', 'VBD'], ['is', 'VBZ'], ["'s", 'VBZ'],
  ['be', 'VB'], ['been', 'VBN'], ['being', 'VBG'], ['has', 'VBZ'], ['having', 'VBG'],
  ['does', 'VBZ'], ['did', 'VBD'], ['done', 'VBN'], ['doing', 'VBG'],
  ['will', 'MD'],
]);

type VerbSlot = 'finite' | 'base' | 'participle';

function auxiliarySlot(parent: Raw, index: number, inherited?: VerbSlot, implicitSubject = false): VerbSlot | undefined {
  const child = parent.children[index];
  if (!['AUX', 'AUXG', 'VP'].includes(child.label) && auxiliaryKey(child.children[0]?.label ?? '') !== "'d") return;
  const before = parent.children.slice(0, index);
  if (parent.label === 'S') {
    const subject = before.find(item => item.label === 'NP');
    if (subject) return inherited ?? (subject.children.some(item => item.label === 'PRP'
      && /^(?:i|he|she|we|they)$/iu.test(item.children[0]?.label ?? '')) ? 'finite' : undefined);
    const [aux, negation, complement] = child.children;
    if (aux?.label === 'AUX' && /^do$/iu.test(aux.children[0]?.label ?? '') && negation?.label === 'RB'
      && /^(?:not|n['’]t)$/iu.test(negation.children[0]?.label ?? '') && complement?.label === 'VP') return 'base';
    return implicitSubject ? 'finite' : undefined;
  }
  const inverted = parent.label === 'SQ' || parent.label === 'SINV';
  if (inverted && child.label === 'AUX' && !before.some(item => item.label === 'NP')) return 'finite';
  if (!inverted && parent.label !== 'VP') return;
  const selector = before.findLast(item => ['MD', 'TO', 'AUX', 'VB', 'VBD', 'VBZ', 'VBP', 'VBN'].includes(item.label));
  if (!selector) return inherited;
  const word = auxiliaryKey(selector.children[0]?.label ?? '');
  if (selector.label === 'MD' || selector.label === 'TO' || ['do', 'did', 'does'].includes(word)) return 'base';
  if (['have', 'has', 'had'].includes(word) || word === "'d" && selector.label === 'VBD'
    || /^(?:am|are|is|was|were|be|been|being)$/u.test(word) && child.label === 'VP') return 'participle';
}

function auxiliaryTag(word: string, slot?: VerbSlot, nextPredicate?: Raw) {
  const key = auxiliaryKey(word);
  if (key === 'had') return slot === 'finite' ? 'VBD' : slot === 'participle' ? 'VBN' : undefined;
  if (key === 'have' || key === 'do') return slot === 'finite' ? 'VBP' : slot === 'base' ? 'VB' : undefined;
  if (key === "'d" && slot === 'finite' && nextPredicate?.label === 'VP') {
    const head = nextPredicate.children.find(part => part.label !== 'ADVP' && part.label !== 'RB');
    const tag = head && ['AUX', 'AUXG'].includes(head.label) ? auxiliaryTag(head.children[0]?.label ?? '', 'participle') : head?.label;
    if (tag === 'VBN') return 'VBD';
  }
  return auxiliaryTags.get(key);
}

export function drawModelConstituency(source: string, brackets: string, form: TreeForm = 'constituency') {
  return modelPhrase(source,brackets,form,false).diagram;
}

function modelPhrase(source: string, brackets: string, form: TreeForm, candidates: boolean): ProjectedTree {
  const root = parseBrackets(checkedTreeInput(brackets));
  if (root.label !== 'S1' || root.children.length !== 1) throw new Error('TREE_PARSE');
  const words: string[] = [];
  const leaves: Raw[] = [];
  const pennQuotes = new Map<number, string>();
  const visit = (node: Raw, slot?: VerbSlot, atEnd = false, implicitSubject = false, nextPredicate?: Raw) => {
    // A closing mark alone cannot project a predicate or modifier.
    const only = node.children.length === 1 ? node.children[0] : undefined;
    if (atEnd && ['ADJP', 'ADVP', 'VP'].includes(node.label) && only?.label === '.'
      && only.children.length === 1 && /^[.!?。]+$/u.test(only.children[0].label)) {
      node.label = '.';
      node.children = only.children;
    }
    if (atEnd && ['ADJP', 'ADVP', 'VP'].includes(node.label) && only?.children.length === 1
      && only.children[0].label === '”' && !only.children[0].children.length) {
      node.label = "''";
      node.children = only.children;
    }
    const leaf = node.children.length === 1 && !node.children[0].children.length ? node.children[0] : undefined;
    // A fragment with stacked finite past verbs has lost the matrix predicate boundary.
    if (root.children[0].label === 'FRAG' && node.label === 'VP' && node.children.length === 2
      && node.children[0].label === 'VBD' && node.children[1].label === 'VP' && node.children[1].children[0]?.label === 'VBD') {
      throw new Error('TREE_PARSE');
    }
    if (!leaf) {
      if (!node.children.length || node.children.some(child => !child.children.length)) throw new Error('TREE_PARSE');
      const start = words.length;
      if (node.label === 'VP' && (slot === 'base' || slot === 'participle')
        && !node.children.some(child => /^(?:VB[DGNPZ]?|MD|TO|VP|AUXG?)$/u.test(child.label))) {
        // An overt selector disambiguates a homograph that the tagger placed inside its VP.
        const head = node.children.find(child => child.label !== 'ADVP' && child.label !== 'RB');
        const word = head?.children[0]?.label ?? '';
        if (head && /^(?:NN|JJ|RBR|RBS)$/u.test(head.label)) {
          if (slot === 'base' && fallbackVerbReadings.has(auxiliaryKey(word))) head.label = 'VB';
          if (slot === 'participle' && isAttestedParticiple(word)) head.label = 'VBN';
        }
      }
      node.children.forEach((child, index) => {
        // A finite complementizer licenses its own clause, independent of the outer VP.
        const marker = node.children[0];
        const finiteClause = child.label === 'S' && (node.label === 'S' && slot === 'finite' && node.children.some(part => part.label === 'CC')
          || node.label === 'SBAR' && (marker.label.startsWith('WH') || marker.label === 'S'
            || marker.label === 'IN' && /^(?:that|because|when|although|if|whether|than|while|since|unless|though)$/iu.test(marker.children[0]?.label ?? '')));
        const following = auxiliaryKey(child.children[0]?.label ?? '') === "'d"
          ? node.children.slice(index + 1).find(part => part.label !== 'ADVP' && part.label !== 'RB') : undefined;
        visit(child, finiteClause ? 'finite' : auxiliarySlot(node, index, slot, implicitSubject), atEnd && index === node.children.length - 1,
          finiteClause && node.label === 'SBAR' && (marker.label.startsWith('WH') || marker === child), following);
      });
      if (/^WH(?:NP|ADJP|ADVP|PP)$/u.test(node.label) && !words.slice(start).some(word => /[\p{L}\p{N}]/u.test(word))) throw new Error('TREE_PARSE');
      return;
    }
    if (/^["“”]$/u.test(pennTokens.get(leaf.label) ?? leaf.label) && /^[A-Z]/u.test(node.label) && !['PUNCT', 'SYM', 'NFP'].includes(node.label)) throw new Error('TREE_PARSE');
    if (leaf.label === '—' && /^VB[DGNPZ]?$/u.test(node.label)) throw new Error('TREE_PARSE');
    if (node.label === '-NONE-' || /^WH(?:NP|ADJP|ADVP|PP)$/u.test(node.label)) throw new Error('TREE_PARSE');
    if (node.label === 'AUX' || node.label === 'AUXG') {
      const tag = auxiliaryTag(leaf.label, slot, nextPredicate);
      if (!tag) throw new Error('TREE_PARSE');
      node.label = tag;
    } else if (nextPredicate && auxiliaryKey(leaf.label) === "'d") {
      node.label = auxiliaryTag(leaf.label, slot, nextPredicate) ?? node.label;
    }
    if (pennTokens.get(leaf.label) === '"') pennQuotes.set(words.length, leaf.label);
    leaf.label = pennTokens.get(leaf.label) ?? leaf.label;
    words.push(leaf.label);
    leaves.push(leaf);
  };
  const clause = root.children[0];
  visit(clause, clause.label === 'S' ? 'finite' : undefined, true);
  if (!matchesModelSurface(source, words, (i, spelling) => { leaves[i].label = spelling; }, { pennQuotes })) throw new Error('TREE_PARSE');
  const [nominal, question] = clause.children;
  const determiner = nominal?.children[0];
  if (clause.label === 'SBARQ' && nominal?.label === 'NP' && ['S', 'SQ'].includes(question?.label)
    && determiner?.label === 'DT' && /^(?:what|which|whose)$/iu.test(determiner.children[0]?.label ?? '')) {
    nominal.label = 'WHNP';
    determiner.label = /^whose$/iu.test(determiner.children[0].label) ? 'WP$' : 'WDT';
  }
  // A quoted vocative before a reporting clause forms one fronted fragment.
  const [open, name, comma, close, subject, predicate] = clause.children;
  const report = predicate?.children.find(part => /^VB/u.test(part.label));
  if (clause.label === 'S' && open?.label === '``' && name?.label === 'NP' && comma?.label === ','
    && close?.label === "''" && subject?.label === 'NP' && predicate?.label === 'VP'
    && isReportingVerb(report?.children[0]?.label.toLowerCase() ?? '')) {
    clause.children.splice(0, 4, { label: 'FRAG', children: [open, name, comma, close] });
  }
  liftFinalStop(clause);
  recoverClauseGrammar(clause);
  const annotated = recoverModelRelativeBoundary(source, clause) ?? indexMovement(clause, 'model');
  // An incompatible installed parse must allow the next local engine
  // (or the chart) to run. A matching token sequence alone is insufficient.
  if (!acceptsModelQuestion(annotated, source)) throw new Error('TREE_PARSE');
  const role = questionEvidence(source);
  return phraseViews(annotated,form,false,candidates,diagram => {
    if (!matchesQuestionProjection(diagram,role)) throw new Error('TREE_PARSE');
    if (form === 'xbar' || form === 'bare') {
      const literalTraceIndices = new Set(words.filter(isTraceLabel).map(word => labelIndex(word)!));
      if (!matchesModelSurface(source, surfaceWords(diagram, literalTraceIndices))) throw new Error('TREE_PARSE');
    }
  });
}

function parseOutline(input: string) {
  const rows = input.split(/\r?\n/).map(line => line.replace(/\s+$/u, '')).filter(line => line.trim()).map(line => {
    const indent = /^[ \t]*/u.exec(line)?.[0] ?? '';
    const label = line.slice(indent.length).trim();
    if (!label) throw new Error('TREE_PARSE');
    return { width: [...indent].reduce((sum, char) => sum + (char === '\t' ? 2 : 1), 0), label };
  });
  if (!rows.length || rows[0].width !== 0) throw new Error('TREE_PARSE');
  const root: Raw = { label: rows[0].label, children: [] };
  const stack = [{ width: 0, node: root }];
  for (const row of rows.slice(1)) {
    while (stack.length > 1 && row.width <= stack.at(-1)!.width) stack.pop();
    if (row.width <= stack.at(-1)!.width) throw new Error('TREE_PARSE');
    const node: Raw = { label: row.label, children: [] };
    stack.at(-1)!.node.children.push(node);
    stack.push({ width: row.width, node });
  }
  return root;
}

// Preserve written structure and use PTB II conventions for sentences.
const dependencyHeader = 'ID\tFORM\tHEAD\tDEPREL';
const prefixedBrackets = /^#[^\r\n]*[\r\n]+\s*[[(]/u;
const dependencyLine = /^(\d+)\s+(\S+)\s+(\d+)\s+(\S+)$/u;
const autoStart = /^(?:ID=[^\r\n]+\r?\n[ \t]*)?\(\s*<[LT](?=\s|>)/u;

function parseCcgAuto(text: string): Raw {
  // AUTO headers delimit categories that themselves contain parentheses and brackets.
  const header = /\s*\(\s*<([LT])\s+([^<>]+)>/yu;
  const close = /\s*\)/yu;
  let cursor = text.startsWith('ID=') ? text.indexOf('\n') + 1 : 0;
  let nodes = 0;
  const read = (depth: number): Raw => {
    if (++nodes > maxNodes || depth > maxDepth) throw new Error('TREE_TOO_BIG');
    header.lastIndex = cursor;
    const match = header.exec(text);
    if (!match) throw new Error('TREE_PARSE');
    cursor = header.lastIndex;
    const fields = match[2].trim().split(/\s+/u);
    const [category, first, second, word] = fields;
    if (!category || category.includes('|')) throw new Error('TREE_PARSE');
    let label = category;
    const children: Raw[] = [];
    if (match[1] === 'L') {
      if (fields.length !== 5 || !word || word.includes('|')) throw new Error('TREE_PARSE');
      label = `${word}|${category}`;
    } else {
      if (fields.length !== 3 || (second !== '1' && second !== '2')
          || (first !== '0' && !(first === '1' && second === '2'))) throw new Error('TREE_PARSE');
      children.push(read(depth + 1));
      if (second === '2') children.push(read(depth + 1));
    }
    close.lastIndex = cursor;
    if (!close.test(text)) throw new Error('TREE_PARSE');
    cursor = close.lastIndex;
    return { label, children };
  };
  const root = read(0);
  if (cursor !== text.length) throw new Error('TREE_PARSE');
  return root;
}

function walkTokenSpans(tree: Raw, visit: (node: Raw, start: number, end: number) => void) {
  let position = 0;
  const walk = (node: Raw) => {
    const start = position;
    if (node.children.length) node.children.forEach(walk);
    else if (!isTraceLabel(node.label)) position++;
    visit(node, start, position);
  };
  walk(tree);
}

const ccgCategory = (node: Raw) => node.label.slice(node.label.lastIndexOf('|') + 1);
const ccgWord = (node: Raw) => node.label.slice(0, node.label.lastIndexOf('|'));
const sentenceModifier = /^S(?:\[[^\]]+\])?\\S(?:\[[^\]]+\])?$/u;

type TextSpan = readonly [start: number, end: number];

function alignedTextSpans(source: string, words: readonly string[]) {
  const spans: TextSpan[] = [];
  if (matchesModelSurface(source, words, (_, spelling, _joined, offset) => {
    spans.push([offset, offset + spelling.length]);
  })) return spans;
}

function completeCcgSpan(root: Raw, spans: TextSpan[], start: number, end: number, accepts: (type: string) => boolean) {
  let match: Raw | undefined, unresolved = false;
  walkTokenSpans(root, (node, first, last) => {
    if (first === last) return;
    const from = spans[first]?.[0], to = spans[last - 1]?.[1];
    const type = ccgCategory(node);
    if (from >= start && to <= end && type === '?') unresolved = true;
    if (from === start && to === end && accepts(type)) match = node;
  });
  if (!unresolved) return match;
}

function completeQuoteBody(root: Raw, spans: TextSpan[], start: number, bodyEnd: number, punctuationEnd: number, accepts: (type: string) => boolean) {
  const plain = completeCcgSpan(root, spans, start, bodyEnd, accepts);
  if (plain) return { tree: plain, end: bodyEnd };
  // Some model derivations only reach the WH category after incorporating the question mark.
  if (punctuationEnd > bodyEnd) {
    const punctuated = completeCcgSpan(root, spans, start, punctuationEnd, accepts);
    if (punctuated) return { tree: punctuated, end: punctuationEnd };
  }
}

function readModelCcg(source: string, auto: string) {
  const root = parseCcgAuto(checkedTreeInput(auto));
  const words: string[] = [];
  const terminals: Raw[] = [];
  const visit = (node: Raw) => {
    if (node.children.length) { node.children.forEach(visit); return; }
    const word = ccgWord(node);
    words.push(pennTokens.get(word) ?? word);
    terminals.push(node);
  };
  visit(root);
  const spans: TextSpan[] = [];
  // Hol-CCG normalizes the digits before scoring. Restore their exact spelling from the source.
  if (!matchesModelSurface(source, words, (i, spelling, _, offset) => {
    terminals[i].label = spelling + '|' + ccgCategory(terminals[i]);
    words[i] = spelling;
    spans.push([offset, offset + spelling.length]);
  }, { normalizeSubscripts: true })) throw new Error('TREE_PARSE');
  return { root, words, terminals, spans };
}

type PreparedCcg = {
  diagram: TreeDiagram;
  readings?: Reading[];
  quoteRetry?: { text: string; convert(output: string): TreeDiagram | undefined };
};

const splitQuotation = /^([“"])([^“”"]+)([”"])([^“”"]+)([“"])([^“”"]+)([”"])$/u;

// A medial reporting clause interrupts one utterance. Parse the
// uninterrupted words first, then place the parenthetical back at an
// attested boundary. Never merge separate utterances or nominal titles.
function interruptedSpeech(source: string, pos?: PosLookup, dependency = false) {
  if (!/^(?:["“'‘]|\x60\x60)/u.test(source.trimStart())) return;
  const { text: normalized, marks } = prepareQuotations(normalizedModelSource(source));
  const parts = splitQuotation.exec(normalized);
  if (!parts) return;
  if (marks.length) {
    let at = 0;
    for (const i of [1, 3, 5, 7]) if (parts[i] !== '"') parts[i] = marks[at++];
    if (at !== marks.length || parts[1] !== parts[5] || parts[3] !== parts[7]) return;
  }
  const [, opening, first, closing, between, reopening, last, finalMark] = parts.map(part => part.trim());
  const innerComma = first.endsWith(','), outerComma = between.startsWith(',');
  if (innerComma === outerComma || !between.endsWith(',') || !/[.!?]$/u.test(last)
    || (opening === '"') !== (closing === '"') || (reopening === '"') !== (finalMark === '"')) return;
  const prefix = (innerComma ? first.slice(0, -1) : first).trim();
  const reportText = between.slice(Number(outerComma), -1).trim();
  if (!prefix || !reportText || /[.!?]$/u.test(prefix)) return;
  const text = prefix + ' ' + last;
  try {
    const chart = parseTaggedSentence(opening + text + finalMark + ' ' + reportText, pos, dependency);
    const speech = quotedReportingArguments(chart)?.speech;
    if (speech && chart.children[0] === speech && chart.children.length === 3) {
      return { chart, speech, opening, closing, reopening, finalMark, innerComma, outerComma, text, prefix };
    }
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
  }
}

function interruptedPhrase(source: string, pos: PosLookup | undefined, dependency: boolean) {
  const parts = interruptedSpeech(source, pos, dependency);
  if (!parts) return;
  const { chart, speech, closing, reopening, innerComma, outerComma, prefix, text } = parts;
  const words: string[] = [];
  const ends = new Map<Raw, number>();
  const body = { ...speech, children: speech.children.slice(1, -1) };
  walkTokenSpans(body, (node, start, end) => {
    if (!node.children.length && end > start) words.push(withoutIndex(node.label));
    ends.set(node, end);
  });
  const spans = alignedTextSpans(text, words);
  const boundary = spans?.findIndex(span => span[1] === prefix.length) ?? -1;
  if (boundary < 0) return;
  const mark = (label: string, word: string): Raw => ({ label, children: [{ label: word, children: [] }] });
  const aside = { label: 'PRN', children: [
    ...(innerComma ? [mark(',', ',')] : []), mark("''", closing), ...(outerComma ? [mark(',', ',')] : []),
    { label: chart.label, children: chart.children.slice(1) }, mark(',', ','), mark('``', reopening),
  ] };
  // The highest complete constituent ending here keeps the aside
  // outside the filler and preserves any gap in the resumed predicate.
  let parent = body;
  while (parent.children.length) {
    const at = parent.children.findIndex(child => (ends.get(child) ?? 0) > boundary);
    if (at < 0) return;
    if (ends.get(parent.children[at]) === boundary + 1) {
      parent.children.splice(at + 1, 0, aside);
      return { ...speech, children: [speech.children[0], ...body.children, speech.children.at(-1)!] };
    }
    parent = parent.children[at];
  }
}

function prepareInterruptedCcg(source: string, pos?: PosLookup): PreparedCcg | undefined {
  const parts = interruptedSpeech(source, pos);
  if (!parts) return;
  const { chart, speech, opening, closing, reopening, finalMark, innerComma, outerComma, prefix, text } = parts;
  const wh = isQuotedWhQuestion(speech);
  const punctuation = (word: string, starts = false): Raw => ({ label: word + (starts ? '|X/X' : '|X\\X'), children: [] });
  try {
    const report = presentReportingAside(chart);
    if (report?.label !== 'S') return;
    const aside: Raw = { label: 'S[par]', children: [
      ...(innerComma ? [punctuation(',')] : []), punctuation(closing),
      ...(outerComma ? [punctuation(',')] : []), report, punctuation(','), punctuation(reopening, true),
    ] };
    const join = (question: Raw, spans: TextSpan[]) => {
      // Attach at the largest constituent that ends at the interruption, preserving the derivation and word order.
      let anchor: Raw | undefined;
      walkTokenSpans(question, (node, start, end) => {
        if (end > start && spans[end - 1]?.[1] === prefix.length && ccgCategory(node) !== '?') anchor = node;
      });
      if (!anchor) return;
      const type = ccgCategory(anchor);
      const operand = /[/\\]/u.test(type) ? '(' + type + ')' : type;
      const host = { ...anchor };
      anchor.label = type;
      anchor.children = [host, { label: operand + '\\' + operand, children: [aside] }];
      return assign({ label: wh ? 'S[wq]' : question.label, children: [punctuation(opening, true), question, punctuation(finalMark)] }, 'ccg', false);
    };
    const question = presentTree({ ...speech, children: speech.children.slice(1, -1) }, 'ccg');
    const words: string[] = [];
    walkTokenSpans(question, node => { if (!node.children.length) words.push(ccgWord(node)); });
    const spans = alignedTextSpans(text, words);
    const diagram = spans && join(question, spans);
    if (!diagram) return;
    if (!wh) return { diagram };
    return { diagram, quoteRetry: { text, convert(output) {
      try {
        const model = readModelCcg(text, output);
        const body = completeCcgSpan(model.root, model.spans, 0, text.length, type => type === 'S[wq]');
        if (body) return join(body, model.spans);
      } catch { /* Keep the independently derived quote and report. */ }
    } } };
  } catch { /* Other quote patterns still use the standard parser. */ }
}

export function prepareModelCcg(source: string, auto: string, candidates = false): PreparedCcg {
  const model = readModelCcg(source, auto);
  // Hol-CCG sometimes leaves a subject argument open after the WH word
  // even when an overt nominative follows be. Retype that same argument
  // throughout the local derivation, preserving all lexical boundaries.
  const evidence = questionEvidence(source);
  if (evidence === 'predicate' && ccgCategory(model.terminals[0]).includes('S[wq]/(S[dcl]\\NP)')
    && model.terminals.some(leaf => ccgCategory(leaf) === '(S[dcl]\\NP)/NP' &&
      /^(?:am|are|is|was|were|['’]s|['’]re)$/iu.test(ccgWord(leaf)))) {
    const retype = (node: Raw) => {
      node.label = node.label.replaceAll('S[dcl]\\NP', 'S[q]/NP');
      // A modifier of the old open predicate must take and return
      // the new category, including on a clitic attached to the copula.
      const tag = ccgCategory(node);
      if (tag === '(S\\NP)/(S\\NP)' || tag === '(S\\NP)\\(S\\NP)')
        node.label = node.label.slice(0, -tag.length) + tag.replaceAll('S\\NP', 'S[q]/NP');
      node.children.forEach(retype);
    };
    retype(model.root);
  }
  const interrupted = prepareInterruptedCcg(source);
  if (interrupted) return interrupted;
  const original = () => {
    const project = (tree: Raw) => assign(tree,'ccg',false);
    const diagram = project(model.root);
    if (!matchesQuestionProjection(diagram,evidence)) throw new Error('TREE_PARSE');
    return {diagram,readings:candidates ? syntaxReadings(model.root,diagram,project) : undefined};
  };
  const closingMark = /^["“]/u.test(source.trimStart()) ? model.words.findIndex((word, i) => i > 0 && /^["”]$/u.test(word)) : -1;
  const modifier = (node: Raw) => sentenceModifier.test(ccgCategory(node));
  const mayMislabel = closingMark >= 0 && model.terminals.slice(closingMark + 1).some(modifier);
  const maySplitQuestion = /\?[?!]*\s*["”]/u.test(source);
  if (!mayMislabel && !maySplitQuestion) return original();

  let chart: RawNode;
  try { chart = parseTaggedSentence(source); } catch { return original(); }
  const args = quotedReportingArguments(chart);
  if (!args?.speech) return original();
  const wh = maySplitQuestion && isQuotedWhQuestion(args.speech);
  if (!mayMislabel && !wh) return original();
  // An embedded modifier inside a complex object is not evidence against its nominal head.
  let objectHead = args.object;
  while (objectHead?.children.length) objectHead = objectHead.children[headIndex(objectHead)];
  const words: string[] = [];
  const argumentSpans: TextSpan[] = [];
  let firstQuote = -1, afterQuote = 0;
  walkTokenSpans(chart, (node, start, end) => {
    if (!node.children.length && end > start) words.push(withoutIndex(node.label));
    if (node === args.speech) { firstQuote = start; afterQuote = end; }
    if (node === args.subject || node === objectHead) argumentSpans.push([start, end]);
  });
  const chartSpans = alignedTextSpans(source, words);
  if (!chartSpans || firstQuote < 0 || afterQuote - firstQuote < 3) return original();
  let lastBody = afterQuote - 2;
  while (lastBody > firstQuote && /^[.,:;!?]+$/u.test(words[lastBody])) lastBody--;
  if (lastBody <= firstQuote) return original();
  const quoteStart = chartSpans[firstQuote][0], quoteEnd = chartSpans[afterQuote - 1][1];
  const bodyStart = chartSpans[firstQuote + 1][0], bodyEnd = chartSpans[lastBody][1];
  const punctuationEnd = chartSpans[afterQuote - 2][1];
  const mislabelled = mayMislabel && argumentSpans.some(([start, end]) =>
    model.spans.some(([from, to], i) => from >= chartSpans[start][0] && to <= chartSpans[end - 1][1] && modifier(model.terminals[i])));
  const isWh = (type: string) => type === 'S[wq]';
  const fullBody = wh ? completeQuoteBody(model.root, model.spans, bodyStart, bodyEnd, punctuationEnd, isWh) : undefined;
  const split = wh && (!fullBody || ![quoteStart, bodyStart].some(start => completeCcgSpan(model.root, model.spans, start, quoteEnd, isWh)));
  if (!mislabelled && !split) return original();

  // Derive a complete report independently before attaching either model quote.
  let rule: Raw;
  try { rule = presentTree(chart, 'ccg'); } catch { return original(); }
  const ruleTerminals: Raw[] = [];
  let unresolved = false;
  walkTokenSpans(rule, node => {
    if (!node.children.length) ruleTerminals.push(node);
    if (node.label === '?') unresolved = true;
  });
  const ruleSpans = alignedTextSpans(source, ruleTerminals.map(ccgWord));
  if (unresolved || !ruleSpans) return original();
  const quote = completeCcgSpan(rule, ruleSpans, quoteStart, quoteEnd, type => ['S', 'S\\NP'].includes(type));
  const opening = ruleTerminals[ruleSpans.findIndex(([start]) => start === quoteStart)];
  const closing = ruleTerminals.map((terminal, i) => ({ terminal, start: ruleSpans[i][0], end: ruleSpans[i][1] }))
    .filter(({ start, end }) => start >= bodyEnd && end <= quoteEnd);
  if (!quote || !opening || ccgCategory(opening) !== 'X/X' || closing.some(({ terminal }) => ccgCategory(terminal) !== 'X\\X')) {
    return { diagram: assign(rule, 'ccg', false) };
  }
  const ruleType = quote.label;
  const compatible = (type: string) => type.replace(/\[[^\]]+\]/gu, '') === ruleType;
  const keepQuote = (body: Raw, end: number) => {
    const category = ccgCategory(body);
    let retained = { label: category, children: [opening, body] };
    for (const { terminal, start } of closing) {
      if (start >= end) retained = { label: category, children: [retained, terminal] };
    }
    quote.label = retained.label;
    quote.children = retained.children;
    return assign(rule, 'ccg', false);
  };
  const body = wh ? fullBody : completeQuoteBody(model.root, model.spans, bodyStart, bodyEnd, punctuationEnd, compatible);
  if (body && compatible(ccgCategory(body.tree))) return { diagram: keepQuote(body.tree, body.end) };
  const diagram = assign(rule, 'ccg', false);
  if (!split || ruleType !== 'S') return { diagram };
  const text = normalizedModelSource(source).slice(bodyStart, chartSpans[afterQuote - 1][0]).trimEnd();
  return { diagram, quoteRetry: { text, convert(output) {
    try {
      const retry = readModelCcg(text, output);
      if (!isWh(ccgCategory(retry.root))) return;
      const body = completeQuoteBody(retry.root, retry.spans, 0, bodyEnd - bodyStart, punctuationEnd - bodyStart, isWh);
      if (body) return keepQuote(body.tree, body.end + bodyStart);
    } catch { /* The validated rule tree remains the fallback. */ }
  } } };
}

export function drawModelCcg(source: string, auto: string) {
  return prepareModelCcg(source, auto).diagram;
}

type DependencyEngine = 'udpipe' | 'stanza';
export type ModelAnalysis = { source: string; form: TreeForm; output: string; isolatedQuote?: string; dependencyEngine?: DependencyEngine; baseline?: string };
type ProjectionSource = { basis?: TreeDiagram };
export type EnglishParser = 'tree-stanza' | 'tree-aj-bert' | 'tree-constituency' | 'tree-dependency' | 'tree-parser' | 'tree-hol-ccg' | 'rules';
export type ProjectedTree = ProjectionSource & {
  // Session-only provenance. Never put a local preference into the diagram or its export.
  parser?: EnglishParser;
  preferredParser?: EnglishParser;
  diagram: TreeDiagram; readings?: (Reading & ProjectionSource)[]; retryQuote?: string; retainedQuote?: boolean; uncertainCore?: boolean;
};

// Lexical bare labels discard the categories needed for later reanalysis.
// Carry the chosen parse alongside its projection, including each alternative.
function phraseViews(raw:RawNode,form:TreeForm,written:boolean,candidates:boolean,check?:(tree:TreeDiagram)=>void):ProjectedTree {
  const sources = candidates && (form === 'xbar' || form === 'bare') ? new Map<TreeDiagram,TreeDiagram>() : undefined;
  const project = (tree:RawNode) => {
    const input = !written && form !== 'ccg' && form !== 'dependency' ? treebankLabels(sharedQuestion(tree) ?? tree) : tree;
    const diagram = form === 'dependency' ? dependencyDiagram(tree,!written) : assign(presentTree(input,form),form,written);
    check?.(diagram);
    if (sources) sources.set(diagram,assign(input,'constituency',written));
    return diagram;
  };
  const diagram = project(raw);
  const readings = candidates && !written ? syntaxReadings(raw,diagram,project) : undefined;
  if (!sources) return {diagram,readings};
  return {diagram,basis:sources.get(diagram),readings:readings?.map(item=>({...item,basis:sources.get(item.diagram)}))};
}

export function projectTreeModel({ source, form, output, isolatedQuote, dependencyEngine, baseline }: ModelAnalysis): ProjectedTree {
  if (form === 'dependency') {
    const diagram = drawInstalledDependency(source, output, dependencyEngine);
    let comparison;
    if (dependencyEngine === 'stanza' && baseline) {
      // The first pass can have incompatible tokenisation or sentence breaks.
      // Never discard a valid enhanced tree because of the optional comparison.
      try { comparison = compareDependencies(diagram, drawConlluDependency(baseline)); }
      catch { /* No comparable first pass. */ }
    }
    return {diagram,readings:dependencyReadings(diagram, comparison?.heads), ...(comparison?.uncertainCore && { uncertainCore:true })};
  }
  if (form !== 'ccg') return modelPhrase(source,output,form,true);
  const { diagram, readings, quoteRetry } = prepareModelCcg(source, output, true);
  const withQuote = isolatedQuote && quoteRetry?.convert(isolatedQuote);
  return { diagram: withQuote || diagram, readings:withQuote ? undefined : readings, retryQuote: quoteRetry?.text, retainedQuote: Boolean(withQuote) };
}

function wrappedAdverb(lines: string[]) {
  const word = lines.length === 2 && /^\s+(\p{Ll}+)\s*$/u.exec(lines[1])?.[1];
  return word && fallbackPos(word)?.some(([part]) => part === 'adverb') ? word : undefined;
}

function hasWrappedAdverb(text: string, word: string | undefined) {
  if (!word) return false;
  try {
    const root = parseTaggedSentence(text);
    const predicate = root.children.find(isFiniteVerbPhrase);
    const modifier = predicate?.children.at(-1);
    return root.label === 'S' && root.children[0]?.label === 'NP' && modifier?.label === 'ADVP'
      && modifier.children.length === 1 && modifier.children[0].label === 'RB'
      && modifier.children[0].children[0]?.label === word;
  } catch { return false; }
}

function fixedTreeNotation(text: string) {
  const first = text.split('\n', 1)[0].trimEnd();
  return autoStart.test(text) || first === dependencyHeader
    || (dependencyLine.test(first) && text.split(/\r?\n/u).every(line => !line.trim() || dependencyLine.test(line.trim())));
}

export function hasFixedTreeForm(input: string) {
  return fixedTreeNotation(normalizeTreeInput(input).trim());
}

function writtenInputHint(text: string) {
  if (fixedTreeNotation(text) || prefixedBrackets.test(text)) return true;
  // A balanced editorial insertion followed by ordinary words is not
  // a complete bracket tree. Keep category labels, outlines, quoted
  // labels, links and standalone square-bracket structures explicit.
  if (/^[[(]/u.test(text) && !text.includes('\n')) {
    const note = /^(?:\(([^()[\]\r\n]+)\)|\[([^()[\]\r\n]+)\])[,;:]?[ \t]+\p{L}/u.exec(text);
    const body = (note?.[1] ?? note?.[2])?.trim();
    if (body && !/["→]|->/u.test(body)
      && (/^[IA]\s+\p{Ll}/u.test(body) || !/^(?:[A-Z][A-Z0-9$'-]*|[a-z][A-Z]+)(?=\s|$)/u.test(body))
      && (note?.[1] || /^(?:\d{1,3}|(?:the|an?|this|these|that|those|we|you|they|she|he|it|in|at|after|before)\b.*)$/iu.test(body))) return false;
  }
  // Prefer bracket notation unless the subject or punctuation indicates prose.
  const subject = /^\(\s*(?:i|you|he|she|it|we|they|the|a|an|this|that|these|those|my|your|his|her|our|their)\b/iu.test(text);
  const framedText = text.replace(/(?<=\))[”"]$/u, '');
  const leadingAside = /^\(\s*\p{L}+\s*\)\s+\p{L}/u.test(text)
    || /^\(\s*(?:see|compare|note|the|a|an|we|they|she|he)\s+[^)]*\)\s*(?:\(|[a-z])/iu.test(text) && !/^\(\s*[A-Z][A-Z0-9$-]*(?=\s|\()/u.test(text);
  // A sentence may finish inside a quotation before the closing
  // parenthesis. Keep a label with a single quoted terminal explicit.
  const sentenceStop = /(?:[.!?]\s*\)|\)\s*[.!?]+)$/u.test(framedText)
    || /^\(\s*\p{L}[\p{L}’'-]*[,;:]?\s+\p{L}[^()\n]*[.!?]["”’']+\s*\)$/u.test(framedText)
      && (/^\(\s*\p{Lu}\p{Ll}/u.test(text) || /[,:]\s*["“‘']/u.test(text));
  const proseParentheses = leadingAside || Boolean(proseListItem(text) || glossParts(text))
    || text.startsWith('(') && /\)\s*[.!?]*$/u.test(framedText) && (subject || sentenceStop
      && !/^\(\s*(?:[A-Z][A-Z0-9$-]*|"[^"]*")(?=\s|[()])/u.test(text));
  // Keep multi-level outlines explicit. A single lowercase continuation can wrap English prose.
  const lines = text.split(/\r?\n/u);
  const wrappedProse = /^(?:\p{Lu}\p{L}*|i|we|you|he|she|it|they|the|this|that|these|those|a|an|my|your|his|her|our|their)[ \t]+[^\r\n]+\r?\n[ \t]+\p{Ll}/u.test(text)
  if (wrappedProse && !lines.slice(1).every(line => /^\s+\p{Ll}+(?:\s+\p{L}|[.!?]+\s*$)/u.test(line))) {
    if (wrappedAdverb(lines)) return undefined;
    return true;
  }
  return text.startsWith('[') || (text.startsWith('(') && !proseParentheses) || (!wrappedProse && /\n[\t ]+\S/u.test(text));
}

// An indented single adverb may need a complete chart to distinguish prose from an outline.
export function writtenTreeInputHint(input: string) {
  return writtenInputHint(normalizeTreeInput(input).trim());
}

export function isWrittenTreeInput(input: string) {
  const text = normalizeTreeInput(input).trim();
  return writtenInputHint(text) ?? !hasWrappedAdverb(text, wrappedAdverb(text.split(/\r?\n/u)));
}

export function drawTree(input: string, form: TreeForm = 'constituency', pos?: PosLookup, phrases = false) {
  return projectTreeInput(input,form,pos,false,phrases).diagram;
}

function syntaxInput(input:string) {
  // Preserve typeset indices before compatibility normalization flattens
  // them into letters or digits. Keep ordinary sentence input untouched.
  return checkedTreeInput(/^\s*[[(]/u.test(input) ? input
    .replace(/(?<=[\p{L}′'⁰⟩∅])[ᵢⱼₖₗₘₙ](?=[\s\])"]|$)/gu, s=>'_'+s.normalize('NFKC'))
    .replace(/(?<=[\p{L}′'])⁰(?=[_\s\])₀-₉]|$)/gu,'^0')
    .replace(/(?<=[\p{L}′'⟩])([_^])\{([\p{L}\p{Nd}]+)\}/gu,'$1$2') : input);
}

export function bracketInput(input:string) {
  if (!/^\s*[[(]/u.test(input)) return false;
  const text = normalizeTreeInput(input).trim();
  return !fixedTreeNotation(text) && writtenInputHint(text) === true;
}

// Quoted terminals and arrow-bound phrases already have fixed boundaries.
// Only offer a different segmentation if its column references remain valid.
export function regroupBrackets(input:string, merge:boolean) {
  if (!/[\])]\s*$/u.test(input) || !bracketInput(input)) return;
  try {
    const grouping:Grouping = {merge};
    const raw = parseBrackets(syntaxInput(input),grouping);
    if (grouping.optional) return assign(raw,'constituency');
  } catch { /* An incomplete or invalid edit has no alternative yet. */ }
}

export function projectTreeInput(input: string, form: TreeForm = 'constituency', pos?: PosLookup, candidates = true, phrases = false): ProjectedTree {
  const text = syntaxInput(input);
  if (autoStart.test(text)) return {diagram:assign(parseCcgAuto(text), 'ccg', false)};
  if (prefixedBrackets.test(text)) throw new Error('TREE_PARSE');
  const dependency = parseDependency(text);
  if (dependency) return {diagram:dependency};
  const written = isWrittenTreeInput(text);
  if (!written && form === 'ccg') {
    const interrupted = prepareInterruptedCcg(text, pos);
    // The model retry callback cannot cross the analysis worker boundary.
    if (interrupted) return {diagram:interrupted.diagram};
  }
  const header = !written && form === 'dependency' ? discoursePrefix(text) : undefined;
  const body = header ? text.slice(header.length) : text;
  const raw = written ? text.startsWith('(') || text.startsWith('[') ? parseBrackets(text, {merge:phrases}) : parseOutline(text)
    : (form !== 'ccg' ? interruptedPhrase(body, pos, form === 'dependency') : undefined) ?? parseTaggedSentence(body, pos, form === 'dependency');
  const result = phraseViews(raw,form,written,candidates);
  if (!written) {
    const role = questionEvidence(body);
    if (!matchesQuestion(raw,role) || !matchesQuestionProjection(result.diagram,role)) result.uncertainCore = true;
  }
  if (!header) return result;
  const diagram = prependDependencyMarker(result.diagram, header);
  const readings = result.readings?.map(r => ({ ...r, diagram: r.diagram === result.diagram ? diagram : prependDependencyMarker(r.diagram, header) }));
  return { diagram, readings };
}

function dependencyDiagram(raw: RawNode, expandMarkers = false) {
  const source = rowsToDependency(phraseDependencies(raw));
  if (expandMarkers) attachPunctuation(source, 0, undefined, raw);
  const rows = expandMarkers ? dependencyWords(source, fixedDependencyMarkers) : source;
  if (rows.some(row => row.word.length > maxLabel)) throw new Error('TREE_PARSE');
  const rootIndex = Math.max(0, rows.findIndex(row => row.head < 0));
  const nodes = rows.map((row, index) => ({
    id: `n${index + 1}`,
    label: row.word,
    children: [] as string[],
    order: index + 1,
    ...(index === rootIndex ? {} : { role: row.role }),
  }));
  rows.forEach((row, index) => { if (row.head >= 0 && row.head !== index) nodes[row.head].children.push(nodes[index].id); });
  return treeDiagramSchema.parse({ kind: 'dependency', form: 'dependency', root: nodes[rootIndex].id, nodes });
}

function parseDependency(input: string) {
  const lines = input.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const tabular = lines[0] === dependencyHeader;
  if (tabular) lines.shift();
  if (!tabular && (!lines.length || lines.some(line => !dependencyLine.test(line)))) return;
  const rows = lines.map(line => {
    const fields = tabular ? line.split('\t') : dependencyLine.exec(line)!.slice(1);
    const [index, token, head, role] = fields;
    if (fields.length !== 4 || !/^\d+$/u.test(index) || !/^\d+$/u.test(head) || !role.trim()) throw new Error('TREE_PARSE');
    const word = tabular ? token : token.replaceAll('_', ' ').trim().replace(/\s+/gu, ' ');
    return { index: Number(index), word, head: Number(head), role };
  });
  return dependencyTreeFromRows(rows);
}

type DependencyRow = { index: number; word: string; head: number; role: string };

// The installed English model predates several English UD annotation conventions.
export function drawUdpipeDependency(source: string, input: string) {
  return conlluDependency(input, source, 'udpipe');
}

type MarkerWord = { label: string; role: 'discourse' | 'punct' | 'vocative'; parent?: number };
type DependencyMarker = { length: number; words: MarkerWord[] };

// A handle by itself is not evidence for a vocative. Require a new
// subject, subject-auxiliary inversion or an independent greeting.
function addressedClause(body: string) {
  const subject = /^(?:i|you|he|she|it|we|they)(?:['’](?:m|re|s|ve|ll|d))?[ \t]+\S/iu;
  if (subject.test(body) || /^(?:hello|hi|hey|please|thank[ \t]+you|let['’]s)\b/iu.test(body)) return true;
  const auxiliary = /^(?:(what|when|why|where|how)[ \t]+)?(?:(?:am|is|are|was|were|do|does|did|have|has|had|can|could|shall|should|will|would|may|might|must)(?:n['’]t)?|(?:ca|wo|sha)n['’]t)[ \t]+/iu.exec(body);
  return Boolean(auxiliary && (auxiliary[1] || subject.test(body.slice(auxiliary[0].length))));
}

// Keep the surface tokens and attach each addressee to its host clause.
// https://aclanthology.org/N18-1088/ §3
function discoursePrefix(source: string): DependencyMarker | undefined {
  const repost = /^(RT|MT)[ \t]+/u.exec(source);
  let length = repost?.[0].length ?? 0;
  if (source[length] !== '@') return;
  const handle = /@[\p{L}\p{N}_]+(?:[.@-][\p{L}\p{N}_]+)*/uy;
  const words: MarkerWord[] = [];
  while (source[length] === '@') {
    handle.lastIndex = length;
    const name = handle.exec(source)?.[0];
    if (!name || name.length > maxLabel) return;
    length += name.length;
    if (repost) {
      const colon = /^[ \t]*:[ \t]*(?=\S[^\r\n]*\p{L}|\p{L})/u.exec(source.slice(length));
      if (!colon) return;
      return { length: length + colon[0].length, words: [
        { label: repost[1], role: 'discourse' }, { label: name, role: 'discourse', parent: 0 }, { label: ':', role: 'punct', parent: 0 },
      ] };
    }
    const separator = /^(?:[ \t]*(,)[ \t]*|[ \t]+)/u.exec(source.slice(length));
    if (!separator) return;
    words.push({ label: name, role: 'vocative' });
    if (separator[1]) words.push({ label: ',', role: 'punct', parent: words.length - 1 });
    length += separator[0].length;
  }
  if (addressedClause(source.slice(length))) return { length, words };
}

function dependencyMarker(source: string): DependencyMarker | undefined {
  const prefix = proseListItem(source);
  if (!prefix) return discoursePrefix(source);
  const numeric = /^([([]?)(\d+)([)\]])$/u.exec(prefix[1]);
  const labels = numeric ? numeric.slice(1).filter(Boolean) : [prefix[1]];
  const head = numeric?.[1] ? 1 : 0;
  return {
    length: prefix[0].length,
    words: labels.map((label, i) => i === head ? { label, role: 'discourse' } : { label, role: 'punct', parent: head }),
  };
}

function prependDependencyMarker(diagram: TreeDiagram, { words }: DependencyMarker) {
  const nodes = words.map(({ label, role }, index) => ({
    id: `m${index}`, label, order: index + 1, role, children: [] as string[],
  }));
  const roots: string[] = [];
  words.forEach(({ parent }, i) => (parent === undefined ? roots : nodes[parent].children).push(nodes[i].id));
  const body = diagram.nodes.map(node => ({
    ...node, order: node.order! + words.length,
    children: node.id === diagram.root ? [...roots, ...node.children] : node.children,
  }));
  return treeDiagramSchema.parse({ ...diagram, nodes: [...nodes, ...body] });
}

export function dependencyModelInput(source: string) {
  const body = source.slice(dependencyMarker(source)?.length ?? 0);
  return separatePunctuation(body).replace(/(\bblood pressure\s+)(\d{2,3})\/(\d{2,3})\b/giu, '$1$2 / $3');
}

export function drawInstalledDependency(source: string, input: string, engine: DependencyEngine = 'udpipe') {
  const gloss = glossParts(source);
  if (gloss) {
    if (input.length > 200_000) throw new Error('TREE_TOO_BIG');
    const sections = input.trim().split(/\r?\n[ \t]*\r?\n/u);
    if (sections.length === gloss.length) return joinQualifiedDependency(gloss, sections, engine);
    const diagram = conlluDependency(input, source, engine);
    // A model root within the usage labels needs a separate gloss parse.
    const rootPosition = diagram.nodes.findIndex(node => node.id === diagram.root);
    const throughRoot = modelSurface(diagram.nodes.slice(0, rootPosition + 1).map(node => node.label).join('')).replace(/\s+/gu, '');
    const qualifiers = modelSurface(gloss.slice(0, -1).join('')).replace(/\s+/gu, '');
    if ((gloss.length > 2 || gloss.some(part => part.endsWith(':'))) && qualifiers.startsWith(throughRoot)) throw new Error('TREE_PARSE');
    return diagram;
  }
  const prefix = dependencyMarker(source);
  if (prefix) return prependDependencyMarker(conlluDependency(input, source.slice(prefix.length), engine), prefix);
  const diagram = conlluDependency(input, source, engine);
  const evidence = questionEvidence(source);
  if (!matchesQuestionDependency(diagram, evidence)) {
    // Recheck only disputed short copular frames. An independent chart
    // must supply both the right phrase gap and the matching UD edges.
    try {
      const raw = parseTaggedSentence(source, undefined, true);
      if (matchesQuestion(raw, evidence)) {
        const alternate = dependencyDiagram(raw, true);
        if (matchesQuestionDependency(alternate, evidence)) return alternate;
      }
    } catch { /* Retain the surface-validated graph if the chart is inconclusive. */ }
  }
  return diagram;
}

function joinQualifiedDependency(gloss: readonly string[], sections: readonly string[], engine: DependencyEngine) {
  const diagram = conlluDependency(sections.at(-1)!, gloss.at(-1)!, engine);
  const root = diagram.nodes.find(node => node.id === diagram.root)!;
  const prefix: TreeDiagram['nodes'] = [];
  for (const [index, part] of gloss.slice(0, -1).entries()) {
    const heading = conlluDependency(sections[index], part, engine);
    const offset = prefix.length;
    const ids = new Map(heading.nodes.map((node, i) => [node.id, `q${offset + i + 1}`]));
    root.children.splice(index, 0, ids.get(heading.root)!);
    for (const [i, node] of heading.nodes.entries()) {
      prefix.push({
        ...node,
        id: ids.get(node.id)!,
        order: offset + i + 1,
        children: node.children.map(child => ids.get(child)!),
        ...(node.id === heading.root ? { role: 'parataxis' } : {}),
      });
    }
  }
  for (const node of diagram.nodes) node.order = node.order! + prefix.length;
  return treeDiagramSchema.parse({ ...diagram, nodes: [...prefix, ...diagram.nodes] });
}

export function drawConlluDependency(input: string, source?: string) {
  return conlluDependency(input, source);
}

function conlluDependency(input: string, source?: string, engine?: DependencyEngine) {
  const automatic = engine !== undefined;
  if (input.length > 200_000) throw new Error('TREE_TOO_BIG');
  const rows: ModelDependencyRow[] = [];
  const surface: string[] = [];
  const temporalMarkers: number[] = [];
  let multiwordEnd = 0;
  for (const line of input.split(/\r?\n/u)) {
    if (!line || line.startsWith('#')) continue;
    const columns = line.split('\t');
    if (columns.length !== 10) throw new Error('TREE_PARSE');
    const [index, form, , , , , head, role] = columns;
    if (/^\d+\.\d+$/u.test(index)) continue;
    const range = /^(\d+)-(\d+)$/u.exec(index);
    if (range) {
      const start = Number(range[1]), end = Number(range[2]);
      if (start !== rows.length + 1 || start <= multiwordEnd || end <= start || end > maxNodes || !form) throw new Error('TREE_PARSE');
      surface.push(form);
      multiwordEnd = end;
      continue;
    }
    // Model rows are sequential and restart at one for each sentence.
    const id = rows.length + 1;
    if (index !== String(id) || !/^(?:0|[1-9]\d*)$/u.test(head) || !role || role === '_' || (head === '0') !== (role === 'root')) throw new Error('TREE_PARSE');
    if (id > multiwordEnd) surface.push(form);
    if (automatic && (['PROPN', 'NOUN'].includes(columns[3]) && calendarMonth(form) >= 0
      || clockWithMeridiem(rows.at(-1)?.word, form))) temporalMarkers.push(id - 1);
    rows.push({ index: id, word: normalizeTreeInput(form), pos: columns[3], tag: columns[4], lemma: columns[2], head: Number(head), role });
  }
  const joined = new Set<number>();
  const checkNegation = automatic && surface.length === rows.length && rows.some(row => row.word === 'nt' && row.lemma === 'not');
  const checkHyphen = automatic && surface.length === rows.length && surface.includes('-');
  const noteBoundary = (i: number, _word: string, joinedNext: boolean) => { if (joinedNext) joined.add(i); };
  // Explicitly imported CoNLL-U owns its token boundaries. Installed output can repair a false nt split.
  const allowJoinedBoundary = (next: number) => {
    if (!automatic) return true;
    if (surface.length !== rows.length || rows[next]?.lemma !== 'not') return false;
    return rows[next].word === 'nt' || /^n[\x60ʼ]t$/iu.test(rows[next].word) && negativeStems.test(rows[next - 1].word.toLowerCase());
  };
  if (rows.length < multiwordEnd || (source !== undefined && !matchesModelSurface(source, surface, checkNegation || checkHyphen ? noteBoundary : undefined, { allowJoinedBoundary }))) throw new Error('TREE_PARSE');
  if (rows.length > maxNodes) throw new Error('TREE_TOO_BIG');
  if (automatic) {
    const original = dependencyTreeFromRows(rows);
    let repairs;
    if (source && surface.length === rows.length) {
      recoverPrematureAuxiliary(source, rows);
      recoverRelativeDependency(source, rows);
      repairs = recoverModelClauseEdges(source, rows);
    }
    refineModelAttachments(rows);
    modernizeEnglishDependencies(rows, temporalMarkers);
    if (checkHyphen) for (const [i, row] of rows.entries()) {
      // Internal hyphens follow the modifier. A spaced dash, a numerical
      // range and a hyphen separating two independent units are distinct.
      if (row.word !== '-' || row.role !== 'punct' || !joined.has(i - 1) || !joined.has(i)) continue;
      const left = rows[i - 1], right = rows[i + 1];
      if (left.head === right.index && /^(?:compound|amod|advmod|nummod|obl:unmarked)$/u.test(left.role)
        && right.pos !== 'NUM') row.head = left.index;
    }
    attachPunctuation(rows, 1, checkHyphen && source ? joined : undefined, source, engine === 'stanza' ? 'paired' : 'all', isReportingVerb);
    // Keep the abandoned fragment local. Reattaching it before resolving
    // ordinary pauses can move unrelated clause or supplement commas.
    if (repairs) reconcileRestarts(rows, repairs.spans, repairs.edges);
    const converted = checkNegation ? joinFalseNegations(rows, joined) : rows;
    const originalMatches = () => source === undefined || matchesModelSurface(source, surface);
    if (checkNegation && source !== undefined && !matchesModelSurface(source, converted.map(row => row.word))) throw new Error('TREE_PARSE');
    try { return dependencyTreeFromRows(converted); }
    catch (error) {
      if (!(error instanceof Error) || error.message !== 'TREE_PARSE' || checkNegation && !originalMatches()) throw error;
      return original;
    }
  }
  return dependencyTreeFromRows(rows);
}

const temporalBoundary = /^(?:before|after|when|while|since|until|whenever|once)$/iu;
type DependencyWord = TreeDiagram['nodes'][number];

// A temporal PP has no subject of its own. Require all three parts of
// the following clause before reassigning a marker or a final predicate.
function includeTemporalClause(words: DependencyWord[], owner: DependencyWord, dependents: Set<string>) {
  for (const clause of words) {
    if (clause.role !== 'advcl' || !owner.children.includes(clause.id) || clause.order! <= owner.order!) continue;
    const parts = words.filter(part => clause.children.includes(part.id));
    const marker = parts.find(part => /^(?:mark|advmod)$/u.test(part.role ?? '') && temporalBoundary.test(part.label));
    if (!marker || marker.order! <= owner.order! || !parts.some(part => /^nsubj(?::pass)?$/u.test(part.role ?? '')
      && part.order! > marker.order! && part.order! < clause.order!)) continue;
    dependents.add(clause.id);
    dependents.add(marker.id);
    for (const part of parts) if (/^(?:nsubj|cop|aux)(?::|$)/u.test(part.role ?? '')) dependents.add(part.id);
  }
}

// A misclassified matrix verb can take an argument or even the
// predicate out of the inverted subject's relative clause. Recover
// only local edges with a relative operator or corroborating model
// evidence for an unmarked relative with its own overt subject.
function includeSubjectRelative(words: DependencyWord[], rows: ModelDependencyRow[], subject: DependencyWord,
  end: number, dependents: Set<string>) {
  const inside = words.slice(subject.order, end);
  for (const clause of inside) {
    if (clause.role !== 'acl:relcl' || !subject.children.includes(clause.id)) continue;
    const parts = inside.filter(part => clause.children.includes(part.id));
    const operator = parts.find(part => /^(?:who|whom|which|that)$/iu.test(part.label)
      && /^(?:nsubj(?::pass)?|obj)$/u.test(part.role ?? '') && part.order! < clause.order!);
    const localSubject = parts.find(part => /^nsubj(?::pass)?$/u.test(part.role ?? '') && part.order! < clause.order!);
    if (!localSubject) continue;
    const model = rows[clause.order! - 1];
    if (!operator && (model.role !== 'acl:relcl' || rows[localSubject.order! - 1].head !== clause.order)) continue;
    dependents.add(clause.id);
    for (const part of parts) if (/^(?:obj|nsubj|aux|cop)(?::|$)/u.test(part.role ?? '')) dependents.add(part.id);
    includeTemporalClause(words, clause, dependents);
  }
}

function recoverPrematureAuxiliary(source: string, rows: ModelDependencyRow[]) {
  // The tagger can treat an inverted subject and its predicate as one nominal phrase.
  const whOpening = /^(?:which|what|whose|whom|who)$/iu.test(rows[0]?.word ?? '')
    || /^where$/iu.test(rows[0]?.word ?? '') && rows.some(row => /^(?:from|to|at)$/u.test(row.lemma));
  const degree = /^how$/iu.test(rows[0]?.word ?? '') && /^(?:JJ|RB)/u.test(rows[1]?.tag ?? '')
    && rows.some(row => row.lemma === 'be') && rows.some(row => row.pos === 'ADP' || /^(?:to|that|when|before|after|since|until)$/u.test(row.lemma));
  const inverted = whOpening || degree || /[?？]/u.test(rows.at(-1)?.word ?? '');
  const auxiliary = inverted
    ? rows.find(row => row.tag === 'MD' || /^(?:VBD|VBP|VBZ)$/u.test(row.tag) && /^(?:have|be|do)$/u.test(row.lemma))
    : rows.find(row => /^['’]d$/iu.test(row.word) && !/^aux(?::pass)?$/u.test(row.role));
  if (!auxiliary) return;
  // Existential be has an overt expletive and an independent nominal associate.
  if (auxiliary.lemma === 'be' && auxiliary.head === 0 && rows.some(row => row.head === auxiliary.index
    && row.role === 'expl' && /^there$/iu.test(row.word))) return;
  const modelHead = rows[auxiliary.head - 1];
  const modelSubjects = rows.filter(row => row.head === auxiliary.head && /^nsubj(?::pass)?$/u.test(row.role));
  const frontedObject = inverted && rows.slice(0, auxiliary.index - 1).find(row => row.head === auxiliary.head && row.role === 'obj');
  const lower = rows[auxiliary.head];
  // A homographic past can be tagged as a participle, leaving the
  // fronted subject on the bridge verb and a second object below it.
  const lowerPast = whOpening && frontedObject && auxiliary.lemma === 'do' && modelHead?.role === 'root'
    && selectsFiniteClause(modelHead.lemma) && lower?.tag === 'VBN'
    && (lower.role === 'xcomp' && lower.head === modelHead.index || lower.role === 'case');
  const possibleLowerSubject = frontedObject && (lowerPast || rows.some(row => row.head === auxiliary.head && row.role === 'ccomp'
    && !rows.some(child => child.head === row.index && /^(?:nsubj|csubj)(?::|$)/u.test(child.role))));
  const possibleLowerObject = whOpening && rows.slice(0, auxiliary.index - 1).some(row =>
    row.head === auxiliary.head && /^(?:obj|nsubj)$/u.test(row.role))
    && rows.some(row => row.head === auxiliary.head && row.role === 'ccomp');
  const possibleGap = whOpening && rows.some(row => row.index > auxiliary.index
    && (row.lemma === 'to' || /^(?:IN|TO|RP|RB)$/u.test(row.tag) && (!rows[row.index]?.word.match(/^\p{L}/u)
      || /^(?:IN|TO)$/u.test(rows[row.index]?.tag ?? ''))
      || row.index > auxiliary.head && (/^(?:VB|VBG|VBP)$/u.test(row.tag)
        || row.role === 'obj' && rows.some(part => part.head === row.index && part.role === 'compound'))));
  const intact = /^aux(?::pass)?$/u.test(auxiliary.role) && modelHead?.pos === 'VERB' && modelSubjects.length === 1
    && modelSubjects[0].index > auxiliary.index && modelSubjects[0].index < modelHead.index;
  const checkBoundary = whOpening && rows.some(row => row.index > auxiliary.index
    && (temporalBoundary.test(row.word) || /^(?:who|whom|which|that)$/iu.test(row.word) && row.index < auxiliary.head));
  if (intact && !degree && !possibleLowerSubject && !possibleLowerObject && !checkBoundary && !possibleGap) return;
  let parsed: RawNode;
  let candidate: TreeDiagram;
  try {
    parsed = parseTaggedSentence(source, undefined, true);
    if (inverted && !['SQ', 'SBARQ'].includes(parsed.label) && !parsed.children.some(part => ['SQ', 'SBARQ'].includes(part.label))) return;
    candidate = dependencyDiagram(parsed, true);
  } catch { return; }
  const words = orderedDependencyNodes(candidate);
  if (words.length !== rows.length || words.some((node, index) => node.label !== rows[index].word)) return;
  const predicate = words.find(node => node.id === candidate.root)!;
  const subjects = words.filter(node => predicate.children.includes(node.id) && /^nsubj(?::pass)?$/u.test(node.role ?? ''));
  const subject = subjects[0];
  const expectedAuxiliary = words[auxiliary.index - 1];
  const oldRoot = rows.find(row => row.head === 0)!;
  if (lowerPast && frontedObject && predicate.order === modelHead.index && subjects.length === 1
    && subject.order! > auxiliary.index && subject.order! < modelHead.index) {
    // The chart must independently recover the same predicate, a
    // finite complement, its WH subject and its overt object. Do not
    // reinterpret an ordinary object-control or perception complement.
    const clause = words[lower.index - 1], wh = words[frontedObject.index - 1];
    const object = rows.find(row => row.index > lower.index && row.role === 'obj'
      && (lower.role === 'case' ? row.index === lower.head && row.head === modelHead.index : row.head === lower.index));
    if (!object || clause.role !== 'ccomp' || !predicate.children.includes(clause.id)
      || wh.role !== 'nsubj' || !clause.children.includes(wh.id)
      || words[object.index - 1].role !== 'obj' || !clause.children.includes(words[object.index - 1].id)) return;
    frontedObject.head = lower.index;
    frontedObject.role = 'nsubj';
    lower.head = modelHead.index;
    lower.role = 'ccomp';
    lower.tag = 'VBD';
    object.head = lower.index;
    return;
  }
  // In polar questions, distinguish existential be from a nominal
  // predicate. Confirm the postverbal noun in both analyses before
  // moving the root, and retain its internal modifiers and relatives.
  if (auxiliary.index === 1 && auxiliary.lemma === 'be' && inverted && subjects.length === 1) {
    const first = rows[rows[1]?.lemma === 'not' ? 2 : 1];
    const head = rows[predicate.order! - 1];
    const nominal = rows[subject.order! - 1];
    const existential = first === oldRoot && first.lemma === 'there' && auxiliary.role === 'cop' && auxiliary.head === first.index
      && head === auxiliary && words[first.index - 1].role === 'expl' && predicate.children.includes(words[first.index - 1].id)
      && nominal.index > first.index
      && nominal.head === first.index && nominal.role === 'nsubj';
    const copula = first === nominal && /^(?:this|that|these|those|it)$/iu.test(first.word) && head.pos === 'NOUN'
      && expectedAuxiliary.role === 'cop' && predicate.children.includes(expectedAuxiliary.id)
      && head.index > first.index && [first, auxiliary, head].includes(oldRoot)
      && rows.some(row => row.index > first.index && row.index < head.index && row.head === head.index
        && /^(?:det|nmod:poss)$/u.test(row.role) && predicate.children.includes(words[row.index - 1].id));
    if (existential || copula) {
      const frame = new Set([auxiliary, first, nominal, head]);
      if (oldRoot !== head && rows.some(row => row.head === oldRoot.index && !frame.has(row)
        && row.role !== 'punct' && row.lemma !== 'not')) return;
      for (const row of rows) {
        const word = words[row.index - 1];
        if (!frame.has(row) && !((row.role === 'punct' || row.lemma === 'not') && predicate.children.includes(word.id))) continue;
        row.head = row === head ? 0 : head.index;
        row.role = word.role ?? 'root';
      }
      return;
    }
  }
  if (!predicate.children.includes(expectedAuxiliary.id)) return;
  const heads = new Map(words.flatMap(node => node.children.map(child => [child, node.order!])));
  if ((whOpening || degree) && reconcileQuestionPath(rows, rows[0], words.map(word => ({
    head: heads.get(word.id) ?? 0, role: word.role ?? 'root',
  })))) return;
  if (subjects.length !== 1) return;
  const dependents = new Set([subject.id, expectedAuxiliary.id]);
  // In a predicative wh-question the two analyses can agree on both
  // nominals and the copula, yet disagree on which nominal is the head.
  // A stranded preposition belongs to the fronted predicate, even
  // when the model grouped it with the intervening subject.
  const stranded = whOpening && words.find(word => word.order! > subject.order! && word.role === 'case'
    && predicate.children.includes(word.id) && /^(?:IN|TO|RB|RP)$/u.test(rows[word.order! - 1].tag));
  const copular = whOpening && predicate.order! < auxiliary.index && auxiliary.index < subject.order!
    && expectedAuxiliary.role === 'cop' && (auxiliary.role === 'cop' || stranded && auxiliary === oldRoot);
  if (copular) {
    const fronted = rows[predicate.order! - 1];
    const nominal = rows[subject.order! - 1];
    if (!['NOUN', 'PROPN', 'PRON'].includes(nominal.pos) || fronted.role !== 'nsubj' && !(stranded && fronted === oldRoot)) return;
    if (stranded) {
      const prep = rows[stranded.order! - 1];
      if (![fronted.index, nominal.index, auxiliary.index].includes(prep.head)) return;
      dependents.add(stranded.id);
    }
    if (auxiliary === oldRoot) {
      if (fronted.head !== auxiliary.index || nominal.head !== auxiliary.index || nominal.role !== 'nsubj') return;
    } else {
      if (auxiliary.head !== nominal.index && auxiliary.head !== fronted.index) return;
      if (fronted.head !== nominal.index && nominal.head !== fronted.index) return;
    }
    includeSubjectRelative(words, rows, subject, words.length, dependents);
    // A detached temporal predicate is recoverable only when the
    // model kept the relative that the chart attaches the clause to.
    if (oldRoot !== nominal && !(stranded && (oldRoot === auxiliary || oldRoot === fronted))) {
      const temporal = words[oldRoot.index - 1];
      const owner = rows[(heads.get(temporal.id) ?? 0) - 1];
      if (temporal.role !== 'advcl' || owner?.head !== nominal.index || !/^acl(?::relcl)?$/u.test(owner.role)) return;
    }
  } else {
    if (subject.order! >= predicate.order! || (inverted ? subject.order! <= auxiliary.index : subject.order! >= auxiliary.index)
      || !/^aux(?::pass)?$/u.test(expectedAuxiliary.role ?? '')) return;
    if (whOpening && words.slice(0, auxiliary.index - 1).some(word => word.role === 'obj' && predicate.children.includes(word.id))) {
      includeTemporalClause(words, predicate, dependents);
      includeSubjectRelative(words, rows, subject, predicate.order! - 1, dependents);
    }
  }
  // Keep a well-formed model question if the chart found neither
  // a relative nor a temporal boundary to verify.
  if (intact && !possibleLowerSubject && !possibleLowerObject && dependents.size === 2) return;
  // An inverted WH phrase can be an object here or a subject of a selected clause.
  for (const wh of inverted && !copular ? words.slice(0, auxiliary.index - 1) : []) {
    const head = words[(heads.get(wh.id) ?? 0) - 1];
    if (whOpening && wh.role === 'obj' && head?.role === 'ccomp') {
      // Follow only selected clauses with their own overt subject. If the
      // tagger split off a temporal subject as a PP, restore that clause too.
      let owner = head;
      const path = [];
      while (owner?.role === 'ccomp' && words.some(item => owner.children.includes(item.id) && item.role === 'nsubj')) {
        path.push(owner);
        owner = words[(heads.get(owner.id) ?? 0) - 1];
      }
      if (owner === predicate && !rows.some(row => row.head === head.order && row.role === 'obj' && row.index !== wh.order)) {
        dependents.add(wh.id);
        for (const clause of path) {
          dependents.add(clause.id);
          for (const part of words.filter(item => clause.children.includes(item.id))) {
            if (part.role === 'nsubj' || part.role === 'mark') dependents.add(part.id);
          }
          includeTemporalClause(words, clause, dependents);
        }
      }
      continue;
    }
    if (!head || !predicate.children.includes(head.id) && head !== predicate) continue;
    if (head === predicate && /^(?:obj|iobj|obl|advmod)$/u.test(wh.role ?? '')
      || head.role === 'ccomp' && /^nsubj(?::pass)?$/u.test(wh.role ?? '')) {
      dependents.add(wh.id);
      if (head !== predicate) dependents.add(head.id);
    }
  }
  if (oldRoot.index !== predicate.order && !dependents.has(words[oldRoot.index - 1].id)) return;
  for (const row of rows) {
    const word = words[row.index - 1];
    const head = heads.get(word.id) ?? 0;
    if (word === predicate || dependents.has(word.id)
      || row.head === oldRoot.index && head === predicate.order && /^(?:punct|advmod|aux)(?::|$)/u.test(word.role ?? '')
      || row.head === subject.order && head === predicate.order && row.index > predicate.order! && word.role === 'advmod'
      || word.role === 'det' && dependents.has(words[head - 1]?.id)) {
      row.head = head;
      row.role = word.role ?? 'root';
    }
  }
}

function recoverRelativeDependency(source: string, rows: ModelDependencyRow[]) {
  const root = rows.find(row => row.head === 0)!;
  const nominal = ['NOUN', 'PROPN'].includes(root.pos) ? root
    : rows.find(row => row.head === root.index && row.role === 'nsubj' && ['NOUN', 'PROPN'].includes(row.pos));
  if (!nominal) return;
  const relative = rows.find(row => row.head === root.index && row.index > nominal.index && (row.role === 'acl:relcl'
    || row.role === 'advcl' && (root === nominal || row.index < root.index) && rows.some(marker => marker.head === row.index
      && marker.index > nominal.index && marker.index < row.index && /^(?:where|when)$/iu.test(marker.word))));
  if (!relative) return;
  const overt = rows.find(row => row.head === relative.index && /^(?:who|whom|which|that|where|when)$/iu.test(row.word));
  // In a contact relative the overt subject anchors the clause instead.
  const operator = overt ?? (root === nominal && relative.role === 'acl:relcl'
    ? rows.find(row => row.head === relative.index && row.role === 'nsubj'
      && row.index > nominal.index && row.index < relative.index) : undefined);
  if (!operator) return;

  // Check whether the local grammar separates a relative from the predicate UDPipe attached to it.
  let candidate: TreeDiagram;
  let matrixObject: boolean;
  let finiteTag: string | undefined;
  let perfect = false;
  try {
    const parsed = parseTaggedSentence(source, undefined, true);
    const predicate = parsed.children[1];
    const past = parsed.label === 'S' && parsed.children[0]?.label === 'NP' && predicate?.label === 'VP' && predicate.children[0]?.label === 'VBD';
    perfect = parsed.label === 'S' && parsed.children[0]?.label === 'NP' && predicate?.label === 'VP'
      && /^(?:has|have|had)$/iu.test(predicate.children[0]?.children[0]?.label ?? '')
      && predicate.children.some(part => part.label === 'VP' && part.children[0]?.label === 'VBN');
    const presentVerb = matrixVerbAfterBareRelativeObject(parsed);
    matrixObject = hasMatrixObjectAfterBareRelativeVerb(parsed);
    finiteTag = past ? 'VBD' : matrixObject ? 'VBZ' : presentVerb?.label;
    if (!past && !presentVerb && !matrixObject && !perfect) return;
    candidate = dependencyDiagram(parsed, true);
  } catch { return; }
  const words = orderedDependencyNodes(candidate);
  if (words.length !== rows.length || words.some((node, index) => node.label !== rows[index].word)) return;
  const subject = words[nominal.index - 1];
  const main = rows[words.findIndex(node => node.id === candidate.root)];
  const clause = rows[words.findIndex(node => node.role === 'acl:relcl' && subject.children.includes(node.id))];
  if (!clause || subject.role !== 'nsubj' || !words[main.index - 1].children.includes(subject.id)
    || !words[clause.index - 1].children.includes(words[operator.index - 1].id)
    || main.index <= clause.index || clause.index <= operator.index) return;

  const perfectBoundary = perfect && main.role === 'ccomp' && main.tag === 'VBN'
    && rows.some(row => row.head === main.index && row.role === 'aux' && /^(?:has|have|had)$/iu.test(row.word));
  // A syncretic past can look like a reduced relative on the last
  // noun. Require an independent object supported by both analyses.
  const embeddedObject = rows[main.head - 1];
  const finiteObject = finiteTag === 'VBD' && main.tag === 'VBN'
    && rows.some(row => row.head === main.index && row.role === 'obj' && row.index > main.index
      && words[row.index - 1].role === 'obj' && words[main.index - 1].children.includes(words[row.index - 1].id))
    && !rows.some(row => row.head === main.index && /^(?:nsubj|aux|mark)/u.test(row.role));
  const reduced = finiteObject && main.role === 'acl' && embeddedObject?.head === relative.index
    && embeddedObject.role === 'obj' && words[clause.index - 1].children.includes(words[embeddedObject.index - 1].id);
  const afterAside = finiteObject && rows[nominal.index]?.word === ',' && rows[main.index - 2]?.word === ','
    && (main.role === 'advcl' && main.head === relative.index || main.role === 'acl' && main.head === nominal.index);
  const misplacedMain = root === nominal && relative === clause && (reduced || afterAside
    || main.head === relative.index && (perfectBoundary || ['obj', 'xcomp', 'advmod', 'discourse'].includes(main.role)));
  if (!overt && (!misplacedMain || !finiteObject || words[operator.index - 1].role !== 'nsubj')) return;
  const swappedPredicates = root === nominal && relative === main && main.pos === 'NOUN' && clause.head === main.index && clause.tag === 'VBN';
  const misplacedRelative = root !== nominal && relative === clause && main === root;
  // A pied-piped operator can make the tagger promote the relative's subject instead of its predicate.
  const nominalRelativeHead = root === nominal && ['NOUN', 'PROPN'].includes(relative.pos) && relative.index < clause.index
    && clause.head === relative.index && clause.role === 'acl' && main.head === clause.index && main.role === 'xcomp'
    && words[relative.index - 1].role === 'nsubj' && words[clause.index - 1].children.includes(words[relative.index - 1].id)
    && words[operator.index - 1].role === 'obl' && rows.some(row => row.index < operator.index && row.head === operator.index && row.role === 'case');
  if (!misplacedMain && !swappedPredicates && !misplacedRelative && !nominalRelativeHead) return;
  if (matrixObject && (!misplacedMain || main.pos !== 'NOUN')) return;

  const heads = new Map(words.flatMap((node, index) => node.children.map(child => [child, index + 1])));
  for (const row of rows) {
    const word = words[row.index - 1];
    const head = heads.get(word.id) ?? 0;
    if (row === operator || row === main || row === nominal || row === clause || nominalRelativeHead && row === relative) {
      row.head = head;
      row.role = word.role ?? 'root';
      if (row === main && finiteTag && (finiteObject || ['NOUN', 'ADJ', 'ADV', 'INTJ'].includes(row.pos))) {
        row.pos = 'VERB';
        row.tag = finiteTag;
      }
    } else if (perfectBoundary && misplacedMain && row.head === main.index && row.role === 'nsubj'
      && row.index > clause.index && row.index < main.index && head === clause.index && word.role === 'obj') {
      row.head = head;
      row.role = 'obj';
    } else if ((misplacedMain || nominalRelativeHead) && row.head === nominal.index && row.role === 'punct' && head === main.index && /^[.!?]$/u.test(row.word)) {
      row.head = head;
    } else if (row.head === relative.index && (swappedPredicates && head === clause.index
      || matrixObject && head === main.index && row.role === 'obj'
      || row.index > main.index && head === main.index && ['advmod', 'obl', 'punct', 'compound:prt'].includes(row.role))) {
      row.head = head;
    } else if (row.head === main.index && row.index < main.index && row.role === 'compound'
      && head === clause.index && word.role === 'obj') {
      row.head = head;
      row.role = 'obj';
    }
  }
}

function recoverModelClauseEdges(source: string, rows: ModelDependencyRow[]) {
  const main = rows.find(row => row.head === 0)!;
  const tail = rows.at(-1)?.tag === '.' ? rows.at(-2) : rows.at(-1);
  const nounPredicate = main.pos === 'NOUN' && tail && discourseAdverb.test(tail.word)
    && rows[tail.index - 2]?.word === ',';
  const marker = rows.find((row, index) => index < main.index - 1 && /^as$/iu.test(row.word) && rows[index - 1]?.word === ',');
  const aside = marker && rows[marker.head - 1];
  const close = marker && rows.find(row => row.index > marker.index && row.index < main.index && row.word === ',');
  const host = aside && rows[aside.head - 1];
  const misplacedAside = aside && close && aside.index < close.index && host
    && ['nsubj', 'acl:relcl'].includes(host.role) && ['nmod', 'advcl'].includes(aside.role);
  const opener = rows[0].word;
  const closer = opener === '“' ? '”' : opener === '‘' ? '’' : opener === '"' || opener === "'" ? opener : undefined;
  const quotedEnd = closer && rows.find(row => row.index > 1 && row.word === closer);
  const attribution = quotedEnd && !rows.some(row => row.index > quotedEnd.index && /^["“”‘’']$/u.test(row.word))
    && rows.find(row => row.index > quotedEnd.index && row.pos === 'VERB'
      && (row === main || row.head === main.index && /^(?:conj|parataxis|advcl)$/u.test(row.role)) && isReportingVerb(row.lemma));
  const quote = quotedEnd && quotedEnd.index < main.index && isReportingVerb(main.word)
    && rows.find(row => row.index < quotedEnd.index && row.head === main.index && row.role === 'ccomp');
  const quoteArguments = quote ? rows.slice(1, quote.index - 1).filter(row =>
    row.head === main.index && ['nsubj', 'aux'].includes(row.role)) : [];
  const report = rows.find(row => row.pos === 'VERB' && rows[row.index]?.word === ','
    && (row === main || /^(?:acl:relcl|advcl|parataxis)$/u.test(row.role))
    && (isReportingVerb(row.lemma) || selectsFiniteClause(row.lemma)));
  const opening = report && rows.slice(0, report.index - 1).findLast(row => row.word === ',');
  const interruption = report && opening && rows.some(row => row.index > opening.index && row.index < report.index
    && row.head === report.index && row.role === 'nsubj');
  const markers = modelClauseMarkers(rows);
  const lists = modelGerundLists(rows);
  const pairs = modelInterruptions(rows);
  const restarts = modelRestarts(rows);
  const tagStart = rows.findLastIndex((row, i) => row.word === ',' && /^(?:MD|VB)/u.test(rows[i + 1]?.tag)
    && [i + 3, i + 4].some(end => end === rows.length || /^[.!?]$/u.test(rows[end]?.word)));
  if (tagStart < 1 && !restarts.length && !pairs.length && !markers.length && !lists.length && !nounPredicate
    && !misplacedAside && !quoteArguments.length && !interruption && !attribution) return;

  // Compare only analyses with exactly the same word boundaries.
  let parsed: RawNode;
  let candidate: TreeDiagram;
  try {
    parsed = parseTaggedSentence(source, undefined, true);
    if (parsed.label !== 'S' && !(attribution && parsed.label === 'SINV')) return;
    candidate = dependencyDiagram(parsed, true);
  } catch { return; }
  const words = orderedDependencyNodes(candidate);
  if (words.length !== rows.length || words.some((node, index) => node.label !== rows[index].word)) return;
  const heads = new Map(words.flatMap((node, index) => node.children.map(child => [child, index + 1])));
  const agrees = (row: ModelDependencyRow, head: number, role: string) => {
    const node = words[row.index - 1];
    return node.role === role && heads.get(node.id) === head;
  };

  // A complete fronted quotation is a complement even in reporting
  // inversion. Require both predicates and an independent speaker analysis
  // before reversing a model edge or reclassifying a postverbal object.
  // https://universaldependencies.org/u/dep/ccomp.html
  if (quotedEnd && attribution && words[attribution.index - 1].id === candidate.root
    && quotedReportingArguments(parsed)?.speech === parsed.children[0]) {
    const speech = rows.find(row => row.index < quotedEnd.index && agrees(row, attribution.index, 'ccomp'));
    const internalSubject = speech && rows.some(row => row.index < quotedEnd.index && row.head === speech.index
      && row.role === 'nsubj' && agrees(row, speech.index, 'nsubj'));
    // The speaker can be misattached as a second subject inside
    // the quote. Retain the independently confirmed internal subject.
    const speaker = rows.find(row => row.index > quotedEnd.index && agrees(row, attribution.index, 'nsubj')
      && (row.role === 'nsubj' && (row.head === attribution.index || internalSubject && row.head === speech?.index)
        || parsed.label === 'SINV' && row.role === 'obj' && row.head === attribution.index));
    // A locative or degree predicate may be tagged as a mere adverb
    // of the reporting verb. Require a subject and copula inside the
    // quotation as well as the same speech head in the chart.
    const predication = speech && speech.role === 'advmod' && internalSubject
      && rows.some(row => row.index < quotedEnd.index && row.head === speech.index && row.role === 'cop');
    const linked = speech && (speech === main || attribution === main && speech.head === main.index
      && (/^(?:ccomp|parataxis|conj|advcl)$/u.test(speech.role) || predication));
    const otherSpeaker = rows.some(row => row !== speaker && row.head === attribution.index && row.role.startsWith('nsubj'));
    if (speech && linked && speaker && !otherSpeaker) {
      attribution.head = 0;
      attribution.role = 'root';
      speaker.head = attribution.index;
      speaker.role = 'nsubj';
      speech.head = attribution.index;
      speech.role = 'ccomp';
      for (const row of rows.slice(1, quotedEnd.index - 1)) {
        const subject = rows[row.head - 1];
        if (row.role === 'cop' && subject?.role === 'nsubj' && subject.head === speech.index
          && agrees(subject, speech.index, 'nsubj') && agrees(row, speech.index, 'cop')) row.head = speech.index;
      }
    }
  }

  if (interruption && report && opening) {
    const matrix = rows[words.findIndex(word => word.id === candidate.root)];
    const closing = rows[report.index];
    // Both commas and the full reporting clause must agree. A model
    // ccomp may be the interrupted main predicate, never a random child.
    if ((matrix === main || report === main && matrix.head === report.index && matrix.role === 'ccomp')
      && agrees(report, matrix.index, 'parataxis') && agrees(opening, report.index, 'punct') && agrees(closing, report.index, 'punct')) {
      if (matrix !== main) { matrix.head = 0; matrix.role = 'root'; }
      report.head = matrix.index;
      report.role = 'parataxis';
      opening.head = closing.head = report.index;
      for (const row of rows) {
        if (row.head !== report.index || row.index >= opening.index && row.index <= closing.index) continue;
        const word = words[row.index - 1];
        if (heads.get(word.id) === matrix.index && word.role && /^(?:punct|nsubj|obj|aux)(?::|$)/u.test(word.role)) {
          row.head = matrix.index;
          row.role = word.role;
        }
      }
    }
  }
  const edges = words.map(word => ({ head: heads.get(word.id) ?? 0, role: word.role ?? 'root' }));
  if (lists.length) reconcileGerundLists(rows, lists, edges);
  // A chart terminal may expand into multiple dependency words. Locate
  // the tag in the aligned dependency rows, not by counting tree leaves.
  if (tagStart > 0) walkTokenSpans(parsed, node => {
    const tag = questionTag(node);
    const operator = rows[tagStart + 1];
    if (!tag || tag.operator.children[0]?.label !== operator.word || edges[tagStart + 1].role !== 'parataxis') return;
    const end = tagStart + tag.parts.length + 1;
    if (end > rows.length || end < rows.length && !/^[.!?]$/u.test(rows[end].word)
      || !edges.slice(tagStart + 2, end).every(edge => edge.head === operator.index)) return;
    // Bare "do it" and "have it" can introduce another imperative.
    if (tag.parts.length === 2 && /^(?:do|have|be)$/iu.test(operator.word) && /^it$/iu.test(rows[tagStart + 2].word)) return;
    const inside = (id: number) => id > tagStart && id <= end;
    const outside = rows.filter(row => !inside(row.index) && inside(row.head));
    const host = rows[edges[tagStart + 1].head - 1];
    if (!host || host.index > tagStart || outside.some(row => row !== host && row.role !== 'punct'
      && !(/^(?:nsubj|ccomp)$/u.test(row.role) && agrees(row, host.index, row.role)))) return;
    // A different personal subject can signal a separate short question.
    if (tag.parts.length === 2 && rows.some(row => row.index <= tagStart && row.head === host.index
      && row.role === 'nsubj' && row.tag === 'PRP' && row.word.toLowerCase() !== rows[tagStart + 2].word.toLowerCase())) return;
    // The tag subject may have taken over the root or a quoted ccomp.
    // Lift only that link, leaving the internal clause analysis intact.
    const anchor = edges[host.index - 1];
    const suffix = rows.slice(tagStart, end);
    if (inside(main.index) || inside(host.head)) {
      if (!(inside(main.index) && anchor.head === 0 || anchor.role === 'ccomp' && suffix.some(row =>
        row.head === anchor.head && row.role === anchor.role))) return;
      if (!inside(host.head) && !outside.some(row => row.role === 'nsubj')) return;
      Object.assign(host, anchor);
    } else if (host.head !== anchor.head) return;
    for (const row of suffix) Object.assign(row, edges[row.index - 1]);
    for (const row of outside) if (row !== host && agrees(row, host.index, row.role)) row.head = host.index;
  });
  const edits = restarts.length ? { spans: restarts, edges } : undefined;
  if (pairs.length) reconcileInterruptions(rows, pairs, edges);
  if (words[main.index - 1].id !== candidate.root) return edits;
  if (markers.length) reconcileModelClauses(rows, markers, edges);
  if (nounPredicate && agrees(tail, main.index, 'advmod')) {
    const predicate = parsed.children.find(isFiniteVerbPhrase);
    const verb = predicate?.children.find(part => /^VB/u.test(part.label) && part.children[0]?.label === main.word);
    const subject = rows.find(row => row.index < main.index && row.head === main.index
      && row.role === 'compound' && agrees(row, main.index, 'nsubj'));
    if (verb && subject) {
      main.pos = 'VERB';
      main.tag = verb.label;
      subject.role = 'nsubj';
      for (const row of rows) {
        if (row.head === main.index && row.role === 'det' && agrees(row, subject.index, 'det')) row.head = subject.index;
      }
    }
  }
  if (misplacedAside && marker && aside && close && agrees(aside, main.index, 'advcl') && agrees(marker, aside.index, 'mark')) {
    aside.head = main.index;
    aside.role = 'advcl';
    marker.role = 'mark';
    for (const comma of [rows[marker.index - 2], close]) {
      if (agrees(comma, aside.index, 'punct')) comma.head = aside.index;
    }
  }
  if (quote && quotedEnd && quoteArguments.length && agrees(quote, main.index, 'ccomp')) {
    for (const row of quoteArguments) if (agrees(row, quote.index, row.role)) row.head = quote.index;
    for (const row of rows.slice(quote.index, quotedEnd.index - 1)) {
      if (row.head === quote.index && row.role === 'advcl' && row.tag === 'VB'
        && rows[row.index - 2]?.word.toLowerCase() === 'to' && agrees(row, quote.index, 'xcomp')) row.role = 'xcomp';
    }
  }
  return edits;
}

function modernizeEnglishDependencies(rows: ModelDependencyRow[], temporalMarkers: number[]) {
  for (const row of rows) {
    row.role = row.role.replace(/^(obl|nmod):(?:tmod|npmod)$/u, '$1:unmarked');
    if (row.role === 'mark' && row.pos === 'ADV' && /^(?:when|where|whenever|wherever)$/iu.test(row.word)) row.role = 'advmod';
  }
  // Move external edges only for a connected date or clock expression.
  for (const marker of temporalMarkers) {
    const prior = rows[marker - 1]?.word;
    const clock = clockWithMeridiem(prior, rows[marker].word);
    const start = clock || /^\d{1,2}(?:st|nd|rd|th)?$/iu.test(prior ?? '') ? marker - 1 : marker;
    const words = rows.slice(start, start + (clock ? 2 : 4)).map(row => row.word);
    for (let length = words.length; length >= 2; length--) {
      const day = calendarDateHead(words.slice(0, length));
      if (day === undefined) continue;
      const components = rows.slice(start, start + length);
      const ids = new Set(components.map(row => row.index));
      const outside = components.filter(row => !ids.has(row.head));
      if (outside.length !== 1 || outside[0].word === ',' || components.some(row => row !== outside[0]
        && !(clock && row.index === marker + 1 && row.role === 'advmod')
        && !['nummod', 'compound', 'nmod', 'nmod:unmarked', 'flat', 'appos', 'punct'].includes(row.role))) continue;
      // A malformed disconnected cycle must still reach the normal validation path.
      if (components.some(row => {
        let ancestor = row;
        for (let i = 0; ancestor !== outside[0] && i < length; i++) ancestor = rows[ancestor.head - 1];
        return ancestor !== outside[0];
      })) continue;
      const head = components[day], previous = outside[0];
      if (head !== previous) {
        for (const row of rows) if (row.head === previous.index && !ids.has(row.index)) row.head = head.index;
        head.head = previous.head;
        head.role = previous.role;
      }
      for (const row of components) if (row !== head) {
        const punctuation = row.word === ',';
        row.head = punctuation ? components.at(-1)!.index : head.index;
        row.role = punctuation ? 'punct' : 'nmod:unmarked';
      }
      break;
    }
  }
}

function dependencyTreeFromRows(rows: DependencyRow[]) {
  if (rows.length > maxNodes) throw new Error('TREE_TOO_BIG');
  if (rows.some(({ word, role }) => !word.trim() || word.length > maxLabel || role.length > maxRole || !validTreeText(word) || /\p{C}/u.test(role))) throw new Error('TREE_PARSE');
  if (rows.some(row => !Number.isInteger(row.index) || row.index < 1 || row.index > 999_999 || !Number.isInteger(row.head) || row.head < 0 || row.head > 999_999)) throw new Error('TREE_PARSE');
  const id = new Map(rows.map((row, position) => [row.index, `n${position + 1}`]));
  if (id.size !== rows.length || rows.some(row => row.head === row.index)) throw new Error('TREE_PARSE');
  const roots = rows.filter(row => row.head === 0);
  if (roots.length !== 1 || rows.some(row => row.head !== 0 && !id.has(row.head))) throw new Error('TREE_PARSE');
  const nodes = rows.map(row => ({ id: id.get(row.index)!, label: row.word, children: [] as string[], order: row.index, ...(row.head ? { role: row.role } : {}) }));
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const row of rows) if (row.head) byId.get(id.get(row.head)!)!.children.push(id.get(row.index)!);
  try { return treeDiagramSchema.parse({ kind: 'dependency', form: 'dependency', root: id.get(roots[0].index)!, nodes }); }
  catch (error) { if (error instanceof Error && error.message === 'TREE_TOO_BIG') throw error; throw new Error('TREE_PARSE'); }
}
