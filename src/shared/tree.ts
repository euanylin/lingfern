import { deflateSync } from 'fflate';
import { z } from 'zod';
import { tidyTreeLayout, type TidyInput } from './tidy-tree';
import { fixedDependencyMarkers, indexMovement, parseTaggedSentence } from './tree-parse';
import { isReportingVerb } from './tree-ranking';
import { glossParts, joinFalseNegations, proseListItem, refineModelAttachments, type ModelDependencyRow } from './tree-udpipe';
import { calendarDateHead, calendarMonth } from './tree-dates';
import { auxiliaryKey } from './tree-auxiliary';
import type { PosLookup } from './wordnet-pos';
import { isTraceLabel, labelIndex, movementPairs, nextIndex, normalizeMovementLabel, normalizeTreeInput, withIndex, withoutIndex } from './tree-movement';
import { presentTree, phraseDependencies, rowsToDependency, type RawNode, type TreeForm } from './tree-forms';
export type { TreeForm } from './tree-forms';

// Bound memory use and recursion for imported trees.
const maxNodes = 5000;
const maxChildren = maxNodes;
const maxDepth = 1000;
const maxLabel = 200;
const maxRole = 80;
const nodeHeight = 44;
const gapX = 16;
const gapY = 28;
const pad = 20;
const labelSchema = z.string().trim().min(1).max(maxLabel).regex(/^[^\p{C}]+$/u);
const roleSchema = z.string().trim().min(1).max(maxRole).regex(/^[^\p{C}]+$/u);
const nodeIdSchema = z.string().regex(/^[a-z0-9]{1,10}$/);
const nodeSchema = z.object({
  id: nodeIdSchema,
  label: labelSchema,
  children: z.array(nodeIdSchema).max(maxChildren),
  role: roleSchema.optional(),
  order: z.number().int().min(0).max(999999).optional(),
}).strict();

export const treeForms = ['constituency', 'dependency', 'xbar', 'bare', 'tag', 'cst', 'ast', 'ccg', 'feature'] as const;

export const treeDiagramSchema = z.object({
  nodes: z.array(nodeSchema).min(1).max(maxNodes),
  root: nodeIdSchema,
  kind: z.enum(['phrase', 'dependency']).optional(),
  form: z.enum(treeForms).optional(),
}).strict().superRefine((diagram, ctx) => {
  const byId = new Map<string, z.infer<typeof nodeSchema>>();
  for (const node of diagram.nodes) {
    if (byId.has(node.id)) { ctx.addIssue({ code: 'custom', message: 'Duplicate tree node' }); return; }
    byId.set(node.id, node);
  }
  if (!byId.has(diagram.root)) { ctx.addIssue({ code: 'custom', message: 'Missing tree root' }); return; }
  const parent = new Set<string>();
  for (const node of diagram.nodes) {
    for (const child of node.children) {
      if (!byId.has(child) || parent.has(child) || child === diagram.root) { ctx.addIssue({ code: 'custom', message: 'Invalid tree link' }); return; }
      parent.add(child);
    }
  }
  const reached = new Set<string>();
  const walk = (id: string, depth: number): boolean => {
    if (depth > maxDepth) { ctx.addIssue({ code: 'custom', message: 'Tree too deep' }); return false; }
    if (reached.has(id)) { ctx.addIssue({ code: 'custom', message: 'Cyclic tree' }); return false; }
    reached.add(id);
    return byId.get(id)!.children.every(child => walk(child, depth + 1));
  };
  if (!walk(diagram.root, 0) || reached.size !== diagram.nodes.length) ctx.addIssue({ code: 'custom', message: 'Disconnected tree' });
});
export type TreeDiagram = z.infer<typeof treeDiagramSchema>;
export const treeFormRoot: Record<TreeForm, string> = {
  constituency: 'S',
  dependency: 'ROOT',
  xbar: 'TP',
  bare: 'v',
  tag: 'S',
  cst: 'S',
  ast: 'S',
  ccg: 'S',
  feature: 'S|HEAD ?',
};
function carry(diagram: Pick<TreeDiagram, 'kind' | 'form'>) {
  return { ...(diagram.kind ? { kind: diagram.kind } : {}), ...(diagram.form ? { form: diagram.form } : {}) };
}
type Raw = { label: string; children: Raw[]; writtenRole?: string };
type TreePoint = { x: number; y: number };
export type TreeLayout = {
  width: number;
  height: number;
  nodes: { id: string; label: string; x: number; y: number; width: number; height: number }[];
  edges: { x1: number; y1: number; x2: number; y2: number; label?: string; bend?: number; level?: number; arrow?: boolean }[];
};

const round = (value: number) => Math.round(value * 100) / 100;

export function treeEdgeLabelPoint(edge: TreeLayout['edges'][number]): TreePoint {
  return {
    x: round((edge.x1 + edge.x2) / 2),
    y: round(edge.bend ? Math.min(edge.y1, edge.y2) - edge.bend * .72 : (edge.y1 + edge.y2) / 2),
  };
}

export function labelLines(label: string) {
  const lines = label.split('|').map(line => line.trim()).filter(Boolean);
  return lines.length > 1 ? lines : [label];
}

// Fixed ASCII advances keep server and browser layouts aligned.
const textWidths = [4, 6, 9, 11, 11, 16, 12, 5, 7, 7, 8, 11, 5, 8, 5, 5, 11, 8, 10, 11, 11, 11, 11, 10, 11, 11, 5, 5, 11, 11, 11, 9, 15, 12, 11, 12, 12, 10, 10, 12, 12, 5, 9, 11, 10, 14, 12, 13, 11, 13, 11, 11, 11, 12, 11, 16, 12, 11, 11, 7, 5, 7, 11, 10, 8, 9, 10, 9, 10, 10, 7, 10, 10, 10, 5, 5, 10, 5, 15, 10, 10, 10, 10, 7, 9, 7, 10, 9, 13, 9, 9, 9, 7, 5, 7, 11];

export function estimateLabelWidth(label: string) {
  let widest = 0;
  for (const line of label.split('|')) {
    let width = 0;
    for (const char of line.trim()) {
      const code = char.codePointAt(0) ?? 0;
      width += code >= 32 && code <= 126 ? textWidths[code - 32] : 16;
    }
    widest = Math.max(widest, width);
  }
  return Math.max(nodeHeight, widest + 32);
}

export function blankTree(form: TreeForm = 'constituency'): TreeDiagram {
  const label = treeFormRoot[form];
  return treeDiagramSchema.parse({
    root: 'n1',
    form,
    ...(form === 'dependency' ? { kind: 'dependency' as const } : {}),
    nodes: [{ id: 'n1', label, children: [], ...(form === 'dependency' ? { order: 0 } : {}) }],
  });
}

export function isClearedTree(diagram: TreeDiagram, source: string, form: TreeForm) {
  return !source.trim() && diagram.nodes.length === 1 && diagram.nodes[0].label === treeFormRoot[form];
}

// The built-in example must render identically before and after hydration.
export const exampleSentence = 'The man who caught the ball is my uncle';

export function exampleTree(form: TreeForm = 'constituency'): TreeDiagram {
  try { return drawTree(exampleSentence, form); } catch { return blankTree(form); }
}

function clone(diagram: TreeDiagram): TreeDiagram {
  return {
    root: diagram.root,
    ...carry(diagram),
    nodes: diagram.nodes.map(node => ({
      id: node.id,
      label: node.label,
      children: [...node.children],
      ...(node.role ? { role: node.role } : {}),
      ...(node.order !== undefined ? { order: node.order } : {}),
    })),
  };
}

function freshId(nodes: { id: string }[]) {
  const used = new Set(nodes.map(node => node.id));
  for (let index = 1; index <= maxNodes; index++) if (!used.has(`n${index}`)) return `n${index}`;
  throw new Error('TREE_TOO_BIG');
}

// Depth of every node, computed without recursion so very deep trees stay safe.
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
  return Boolean(next) && next.length <= maxLabel && !/\p{C}/u.test(next);
}

/** Legal landing sites for the whole subtree, including sibling nodes. */
export function movementTargets(diagram: TreeDiagram, id: string) {
  const allowed = new Set<string>();
  if (id === diagram.root) return allowed;
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const source = byId.get(id);
  if (!source) return allowed;
  const phrase = diagram.kind !== 'dependency';
  const empty = (label: string) => label === 't' || isTraceLabel(label);
  if (phrase && empty(source.label)) return allowed;
  const index = labelIndex(source.label);
  // Extending a legacy pair of overt nodes would give the new trace two antecedents.
  if (phrase && index !== undefined && diagram.nodes.some(node =>
    node.id !== id && labelIndex(node.label) === index && !isTraceLabel(node.label))) return allowed;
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
    const index = labelIndex(source.label) ?? nextIndex(next.nodes.map(node => node.label));
    source.label = withIndex(source.label, index);
    const trace = { id: freshId(next.nodes), label: withIndex('t', index), children: [] };
    next.nodes.push(trace);
    parent.children[slot] = trace.id;
  }
  next.nodes.find(node => node.id === targetId)!.children.unshift(id);
  return treeDiagramSchema.parse(next);
}

export function cancelMovement(diagram: TreeDiagram, id: string) {
  const selected = diagram.nodes.find(node => node.id === id);
  const index = selected && labelIndex(selected.label);
  if (index === undefined) return { diagram, selected: id };
  const chain = diagram.nodes.filter(node => labelIndex(node.label) === index);
  const heads = chain.filter(node => !isTraceLabel(node.label));
  const traces = chain.filter(node => isTraceLabel(node.label));
  const head = heads[0];
  if (diagram.kind !== 'dependency' && heads.length === 1 && head.id !== diagram.root
    && traces.length && traces.every(trace => !trace.children.length && trace.id !== diagram.root)) {
    if (id === head.id && traces.length > 1) throw new Error('TREE_CHOOSE_TRACE');
    const trace = id === head.id ? traces[0] : selected!;
    const site = diagram.nodes.find(node => node.children.includes(trace.id))!;
    // Later edits may have placed the old site inside the moving subtree.
    if (containsNode(diagram, head.id, site.id)) return { diagram, selected: id };
    if (depths(diagram).get(site.id)! + 1 + subtreeHeight(diagram, head.id) > maxDepth) throw new Error('TREE_TOO_BIG');
    const next = clone(diagram);
    next.nodes = next.nodes.filter(node => node.id !== trace.id);
    for (const node of next.nodes) {
      node.children = node.children.filter(child => child !== head.id).map(child => child === trace.id ? head.id : child);
      if (node.id === head.id && traces.length === 1) node.label = withoutIndex(node.label);
    }
    return { diagram: treeDiagramSchema.parse(next), selected: head.id };
  }
  // Ambiguous legacy annotations have no recoverable landing site.
  return { diagram: treeDiagramSchema.parse({ ...diagram, nodes: diagram.nodes.map(node =>
    labelIndex(node.label) === index ? { ...node, label: withoutIndex(node.label) } : node) }), selected: id };
}

export function renameNode(diagram: TreeDiagram, id: string, label: string) {
  const next = normalizeMovementLabel(label);
  return treeDiagramSchema.parse({ ...carry(diagram), root: diagram.root, nodes: diagram.nodes.map(node => node.id === id ? { ...node, label: next } : node) });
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
  const order = diagram.kind === 'dependency' ? Math.max(0, ...next.nodes.map(node => node.order ?? 0)) + 1 : undefined;
  next.nodes.push({ id: sibling, label, children: [], ...(order !== undefined ? { order, role: 'dep' } : {}) });
  return treeDiagramSchema.parse(next);
}

export function removeNode(diagram: TreeDiagram, id: string) {
  if (id === diagram.root) return diagram;
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const drop = new Set<string>();
  const walk = (current: string) => { drop.add(current); for (const child of byId.get(current)?.children ?? []) walk(child); };
  walk(id);
  return treeDiagramSchema.parse({
    ...carry(diagram),
    root: diagram.root,
    nodes: diagram.nodes.filter(node => !drop.has(node.id)).map(node => ({ ...node, children: node.children.filter(child => !drop.has(child)) })),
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

export function orderedDependencyNodes(diagram: TreeDiagram) {
  return [...diagram.nodes].sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || left.id.localeCompare(right.id));
}

function moveDependency(diagram: TreeDiagram, id: string, direction: -1 | 1) {
  const ordered = orderedDependencyNodes(diagram);
  const index = ordered.findIndex(node => node.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return diagram;
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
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

// Drop rules follow hierplane: a sibling drop reorders, any other drop reparents.
// A node cannot land on itself, its parent, or its own descendant.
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

function writeLabel(label: string, role?: string) {
  const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
  if (label.includes('@') || role && /[@\s]/u.test(role)) return quote(label) + '@' + (role ? quote(role) : '');
  const text = role ? `${label}@${role}` : label;
  return /[\s()[\]"]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function treeText(diagram: TreeDiagram) {
  if (diagram.kind === 'dependency') return dependencyText(diagram);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const write = (id: string): string => {
    const node = byId.get(id)!;
    const label = writeLabel(node.label, node.role);
    return node.children.length ? `[${label} ${node.children.map(write).join(' ')}]` : label;
  };
  const text = write(diagram.root);
  const root = byId.get(diagram.root)!;
  return !root.children.length && (root.role || root.label !== treeFormRoot[diagram.form ?? 'constituency']) ? `[${text}]` : text;
}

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

// A view can draw a feature where a word would be: T carries a tense feature (`past`) when no
// auxiliary raised, and an empty complementizer is `∅`. Neither belongs to the sentence.
const tenseFeatures = new Set(['past', 'pres', 'inf', 'modal']);
const isFeature = (label: string, parent: string | undefined) => label === '∅' || /^(?:T\[(?:past|pres|inf|modal)\]|C\[∅\])$/u.test(label) || (parent === 'T' && tenseFeatures.has(label));

// Words in surface order: a phrase tree reads its leaves, a dependency tree its ordered words.
function surfaceWords(diagram: TreeDiagram) {
  if (diagram.kind === 'dependency') return orderedDependencyNodes(diagram).map(node => node.label);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const linked = new Set(movementPairs(diagram.nodes, diagram.root).flatMap(pair => [pair.antecedent, pair.trace]));
  const words: string[] = [];
  const walk = (id: string, parent?: string) => {
    const node = byId.get(id);
    if (!node) return;
    // A movement trace is not a word of the sentence, and a moved constituent's index is notation.
    if (!node.children.length) {
      if (isFeature(node.label, parent) || isTraceLabel(node.label)) return;
      words.push(linked.has(id) ? withoutIndex(node.label) : node.label);
      return;
    }
    for (const child of node.children) walk(child, node.label);
  };
  walk(diagram.root);
  return words;
}

const punctuationOnly = /^[^\p{L}\p{N}]+$/u;

// Words become a hyphenated file stem, dropping characters a filename cannot hold. A clitic such
// as `'s` or `n't` is its own token in a drawing, so it rejoins the word it belongs to.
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

// A saved or exported diagram is named after its own sentence: every word in surface order, joined
// by hyphens. Presented views carry a category after a bar (`the|Det`), so only the word is kept.
export function treeFileName(diagram: TreeDiagram, fallback = 'syntax-tree', limit = 80) {
  const words = surfaceWords(diagram).map(word => word.split('|')[0]!);
  const kept = fileNameStem(words, limit);
  return kept.length > 1 ? kept.join('-') : fallback;
}

// The sentence that was typed, when the field holds words rather than brackets or an outline.
export function sentenceFileName(text: string, limit = 80) {
  const trimmed = text.trim();
  if (!trimmed || isWrittenTreeInput(trimmed)) return;
  const kept = fileNameStem(trimmed.split(/\s+/u), limit);
  return kept.length > 1 ? kept.join('-') : undefined;
}

export function layoutTree(diagram: TreeDiagram, measure: (label: string) => number = estimateLabelWidth): TreeLayout {
  if (diagram.kind === 'dependency') return layoutDependency(diagram, measure);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const build = (id: string): TidyInput => {
    const node = byId.get(id)!;
    const lines = labelLines(node.label);
    return {
      id,
      width: Math.max(nodeHeight, ...lines.map(measure)),
      height: lines.length === 1 ? nodeHeight : lines.length * 18 + 16,
      children: node.children.map(build),
    };
  };
  const { placed, bounds } = tidyTreeLayout(build(diagram.root), gapX, gapY);
  const dx = pad - bounds.left, dy = pad - bounds.top;
  const nodes: TreeLayout['nodes'] = diagram.nodes.map(node => {
    const { x, y, width, height } = placed.get(node.id)!;
    return {
      id: node.id,
      label: node.label,
      x: round(x + dx),
      y: round(y + dy),
      width,
      height,
    };
  });
  const byLayout = new Map(nodes.map(node => [node.id, node]));
  const edges: TreeLayout['edges'] = diagram.nodes.flatMap(node => node.children.map(childId => {
    const parent = byLayout.get(node.id)!, child = byLayout.get(childId)!, linked = byId.get(childId)!;
    return { x1: round(parent.x + parent.width / 2), y1: round(parent.y + parent.height), x2: round(child.x + child.width / 2), y2: round(child.y), ...(linked.role ? { label: linked.role } : {}) };
  }));
  return { width: Math.ceil(bounds.right + dx + pad), height: Math.ceil(bounds.bottom + dy + pad), nodes, edges };
}

// Dependency arcs follow displaCy: one level per distinct span, so longer arcs sit higher.
function layoutDependency(diagram: TreeDiagram, measure: (label: string) => number): TreeLayout {
  const ordered = orderedDependencyNodes(diagram);
  const index = new Map(ordered.map((node, position) => [node.id, position]));
  const widths = ordered.map(node => Math.max(nodeHeight, measure(node.label)));
  const centers: number[] = [];
  let cursor = pad;
  ordered.forEach((_, position) => { centers.push(cursor + widths[position] / 2); cursor += widths[position] + gapX; });
  const arcs = diagram.nodes.flatMap(node => node.children.map(childId => {
    const dependent = index.get(childId)!;
    return { head: index.get(node.id)!, dependent, role: ordered[dependent].role };
  }));
  const spans = [...new Set(arcs.map(arc => Math.abs(arc.dependent - arc.head)))].sort((left, right) => left - right);
  const levels = new Map(spans.map((span, index) => [span, index + 1]));
  const step = 20, base = 12;
  const top = Math.max(nodeHeight, pad + (spans.length + 1) * step);
  const nodes = ordered.map((node, position) => ({ id: node.id, label: node.label, x: round(centers[position] - widths[position] / 2), y: top, width: widths[position], height: nodeHeight }));
  const edges = arcs.map(arc => {
    const level = levels.get(Math.abs(arc.dependent - arc.head))!;
    return {
      x1: round(centers[arc.head]), y1: top,
      x2: round(centers[arc.dependent]), y2: top,
      bend: base + level * step,
      level,
      arrow: true,
      ...(arc.role ? { label: arc.role } : {}),
    };
  });
  return { width: Math.ceil(cursor - gapX + pad), height: top + nodeHeight + pad, nodes, edges };
}

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

function concatBytes(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

// Helvetica-Bold advances for U+0020 through U+007E, in thousandths of an em.
const helveticaBold = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

export type TreePdfLabel = { width: number; height: number; cssWidth: number; cssHeight: number; rgb: Uint8Array } | null;

function pdfHex(value: string) {
  const bytes = [0xfe, 0xff];
  for (const char of value) {
    const code = char.codePointAt(0)!;
    const encoded = code > 0xffff ? [0xd800 + ((code - 0x10000) >> 10), 0xdc00 + ((code - 0x10000) & 0x3ff)] : [code];
    for (const unit of encoded) bytes.push(unit >> 8, unit & 0xff);
  }
  return `<${bytes.map(byte => byte.toString(16).padStart(2, '0')).join('')}>`;
}

function pdfLiteral(value: string) {
  return `(${value.replace(/[\\()]/g, char => `\\${char}`)})`;
}

// Embed bitmap labels with their original text for PDF readers.
export function treePdf(layout: TreeLayout, labels: TreePdfLabel[], edgeLabels: TreePdfLabel[] = []) {
  if (labels.length !== layout.nodes.length || layout.width < 1 || layout.height < 1) throw new Error('TREE_EXPORT');
  const fontSize = 16;
  // Fit all drawing operations within the 14,400-point page limit.
  const scale = Math.min(1, 14400 / Math.max(layout.width, layout.height));
  const pageWidth = Math.min(14400, Math.ceil(layout.width * scale));
  const pageHeight = Math.min(14400, Math.ceil(layout.height * scale));
  const flip = layout.height;
  const images: { name: string; label: Exclude<TreePdfLabel, null> }[] = [];
  const drawing = [`q`, ...(scale < 1 ? [`${scale} 0 0 ${scale} 0 0 cm`] : []), `1 1 1 rg`, `0 0 ${layout.width} ${layout.height} re`, `f`, `0 0 0 RG`, `1.5 w`, `1 J`];
  for (const edge of layout.edges) {
    const y1 = round(flip - edge.y1), y2 = round(flip - edge.y2);
    if (!edge.bend) { drawing.push(`${edge.x1} ${y1} m`, `${edge.x2} ${y2} l`, `S`); continue; }
    const cx = (edge.x1 + edge.x2) / 2, cy = Math.min(edge.y1, edge.y2) - edge.bend, py = round(flip - cy);
    const c1x = round(edge.x1 + (cx - edge.x1) * 2 / 3), c1y = round(y1 + (py - y1) * 2 / 3);
    const c2x = round(edge.x2 + (cx - edge.x2) * 2 / 3), c2y = round(y2 + (py - y2) * 2 / 3);
    drawing.push(`${edge.x1} ${y1} m`, `${c1x} ${c1y} ${c2x} ${c2y} ${edge.x2} ${y2} c`, `S`);
  }
  const printable = (value: string) => [...value].every(char => { const code = char.charCodeAt(0); return code >= 32 && code <= 126; });
  layout.edges.forEach(edge => {
    if (!edge.arrow) return;
    const [tip, left, right] = treeArrowPoints(edge);
    drawing.push('0 0 0 rg', `${tip.x} ${round(flip - tip.y)} m`, `${left.x} ${round(flip - left.y)} l`,
      `${right.x} ${round(flip - right.y)} l`, 'h', 'f', '0 0 0 RG');
  });
  function drawLabel(text: string, lines: string[], image: TreePdfLabel | undefined, x: number, y: number, size: number) {
    if (image) {
      if (image.width < 1 || image.height < 1 || image.cssWidth < 1 || image.cssHeight < 1 || image.rgb.length !== image.width * image.height * 3) throw new Error('TREE_EXPORT');
      const name = `Im${images.length}`;
      images.push({ name, label: image });
      const left = round(x - image.cssWidth / 2);
      const bottom = round(flip - y - image.cssHeight / 2);
      drawing.push(`/Span << /ActualText ${pdfHex(text)} >> BDC`, 'q', `${image.cssWidth} 0 0 ${image.cssHeight} ${left} ${bottom} cm`, `/${name} Do`, 'Q', 'EMC');
      return;
    }
    for (const [index, line] of lines.entries()) {
      if (!printable(line)) throw new Error('TREE_EXPORT');
      const width = [...line].reduce((sum, char) => sum + helveticaBold[char.charCodeAt(0) - 32], 0) * size / 1000;
      const left = round(x - width / 2);
      const baseline = round(flip - y - (index - (lines.length - 1) / 2) * 18 - size * 0.25);
      drawing.push('BT', `/F1 ${size} Tf`, '0 0 0 rg', `1 0 0 1 ${left} ${baseline} Tm`, `${pdfLiteral(line)} Tj`, 'ET');
    }
  }
  layout.edges.forEach((edge, index) => {
    if (!edge.label) return;
    const { x, y } = treeEdgeLabelPoint(edge);
    drawLabel(edge.label, [edge.label], edgeLabels[index], x, y, 12);
  });
  layout.nodes.forEach((node, index) => {
    drawLabel(node.label, labelLines(node.label), labels[index], node.x + node.width / 2, node.y + node.height / 2, fontSize);
  });
  drawing.push(`Q`);
  const encoded = new TextEncoder();
  const content = encoded.encode(`${drawing.join('\n')}\n`);
  const xobjects = images.map((image, index) => `/${image.name} ${6 + index} 0 R`).join(' ');
  const objects = [
    encoded.encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encoded.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    encoded.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> /XObject << ${xobjects} >> >> >>`),
    concatBytes([encoded.encode(`<< /Length ${content.length} >>\nstream\n`), content, encoded.encode('endstream')]),
    encoded.encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'),
    ...images.map(image => {
      const bytes = deflateSync(image.label.rgb);
      return concatBytes([encoded.encode(`<< /Type /XObject /Subtype /Image /Width ${image.label.width} /Height ${image.label.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${bytes.length} >>\nstream\n`), bytes, encoded.encode('\nendstream')]);
    }),
  ];
  const header = encoded.encode('%PDF-1.4\n');
  let cursor = header.length;
  const offsets: number[] = [];
  const body = objects.map((object, index) => {
    offsets.push(cursor);
    const wrapped = concatBytes([encoded.encode(`${index + 1} 0 obj\n`), object, encoded.encode('\nendobj\n')]);
    cursor += wrapped.length;
    return wrapped;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`), `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${cursor}\n%%EOF`].join('');
  return concatBytes([header, ...body, encoded.encode(xref)]);
}

export function treeArrowPoints(edge: TreeLayout['edges'][number]): [TreePoint, TreePoint, TreePoint] {
  const base = round(edge.y2 - 8);
  const half = 4.5;
  return [{ x: edge.x2, y: edge.y2 }, { x: round(edge.x2 - half), y: base }, { x: round(edge.x2 + half), y: base }];
}

export function treeArrowPath(edge: TreeLayout['edges'][number]) {
  const [tip, left, right] = treeArrowPoints(edge);
  return `M ${tip.x} ${tip.y} L ${left.x} ${left.y} L ${right.x} ${right.y} Z`;
}

export function treeSvg(layout: TreeLayout, colors: { line: string }) {
  const mark = (edge: TreeLayout['edges'][number]) => edge.bend
    ? `<path d="M ${edge.x1} ${edge.y1} Q ${round((edge.x1 + edge.x2) / 2)} ${round(Math.min(edge.y1, edge.y2) - edge.bend)} ${edge.x2} ${edge.y2}" fill="none" stroke="${escapeXml(colors.line)}" stroke-width="1.5"/>`
    : `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${escapeXml(colors.line)}" stroke-width="1.5"/>`;
  const arrows = layout.edges.filter(edge => edge.arrow)
    .map(edge => `<path d="${treeArrowPath(edge)}" fill="#000" stroke="none"/>`).join('');
  const lines = layout.edges.map(mark).join('');
  const relations = layout.edges.filter(edge => edge.label).map(edge => {
    const { x, y } = treeEdgeLabelPoint(edge);
    return `<text x="${x}" y="${y}" fill="#000" font-family="system-ui,sans-serif" font-size="12" font-weight="600" text-anchor="middle" dominant-baseline="central">${escapeXml(edge.label!)}</text>`;
  }).join('');
  const labels = layout.nodes.map(node => {
    const x = round(node.x + node.width / 2), y = round(node.y + node.height / 2), lines = labelLines(node.label);
    const open = `<text x="${x}" y="${y}" fill="#000" font-family="system-ui,sans-serif" font-size="16" font-weight="600" text-anchor="middle" dominant-baseline="central">`;
    if (lines.length === 1) return `${open}${escapeXml(node.label)}</text>`;
    const start = y - (lines.length - 1) * 9;
    return `${open}${lines.map((line, index) => `<tspan x="${x}" y="${round(start + index * 18)}">${escapeXml(line)}</tspan>`).join('')}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">${lines}${arrows}${relations}${labels}</svg>`;
}

function splitRole(label: string) {
  const match = /^(.*)@([^@\s]+)$/u.exec(label);
  if (!match?.[1] || !match[2]) return { label };
  return { label: match[1], role: match[2] };
}

function assign(raw: Raw, form: TreeForm, writtenRoles = true): TreeDiagram {
  const nodes: TreeDiagram['nodes'] = [];
  const walk = (node: Raw, depth: number): string => {
    if (nodes.length >= maxNodes) throw new Error('TREE_TOO_BIG');
    if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
    const parts = writtenRoles && node.writtenRole === undefined ? splitRole(normalizeMovementLabel(node.label)) : { label: node.label, role: node.writtenRole };
    if (!parts.label || parts.label.length > maxLabel || /\p{C}/u.test(parts.label)) throw new Error('TREE_PARSE');
    const slot = { id: `n${nodes.length + 1}`, label: parts.label, children: [] as string[], ...(parts.role ? { role: parts.role } : {}) };
    nodes.push(slot);
    slot.children = node.children.map(child => walk(child, depth + 1));
    return slot.id;
  };
  return treeDiagramSchema.parse({ root: walk(raw, 0), nodes, ...(form ? { form } : {}) });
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
      // An external @ separates a literal label from an optional quoted edge role.
      if (input[index] === '@' && (!input[index + 1] || /[\s()[\]"]/u.test(input[index + 1]))) {
        index++;
        const role = input[index] === '"' ? readQuoted(input, index) : undefined;
        tokens.push({ label: field.label, writtenRole: role?.label ?? '' });
        if (role) index = role.end;
      } else tokens.push({ label: field.label });
      continue;
    }
    let end = index + 1;
    while (end < input.length && !/[\s()[\]"]/u.test(input[end])) end++;
    tokens.push(input.slice(index, end));
    index = end;
  }
  return tokens;
}

function readNode(tokens: BracketToken[], start: number, depth = 0): { node: Raw; next: number } {
  if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
  const token = tokens[start];
  if (!token || token === ')' || token === ']') throw new Error('TREE_PARSE');
  if (token !== '(' && token !== '[') return { node: { ...tokenParts(token), children: [] }, next: start + 1 };
  const close = token === '(' ? ')' : ']';
  const name = tokens[start + 1];
  if (!name || (typeof name === 'string' && '()[]'.includes(name))) throw new Error('TREE_PARSE');
  const children: Raw[] = [];
  let cursor = start + 2;
  while (tokens[cursor] !== close) {
    if (cursor >= tokens.length) throw new Error('TREE_PARSE');
    const child = readNode(tokens, cursor, depth + 1);
    children.push(child.node);
    cursor = child.next;
  }
  return { node: { ...tokenParts(name), children }, next: cursor + 1 };
}

function parseBrackets(input: string) {
  const tokens = scan(input);
  const parsed = readNode(tokens, 0);
  if (parsed.next !== tokens.length) throw new Error('TREE_PARSE');
  return parsed.node;
}

const pennTokens = new Map([['-LRB-', '('], ['-RRB-', ')'], ['-LSB-', '['], ['-RSB-', ']'], ['-LCB-', '{'], ['-RCB-', '}'], ['``', '"'], ["''", '"']]);
function checkedTreeInput(input: string) {
  const text = normalizeTreeInput(input).trim();
  if (!text || text.length > 200_000 || /\p{C}/u.test(text.replace(/[\t\r\n]/gu, ''))) throw new Error('TREE_PARSE');
  return text;
}

const modelSurface = (value: string) => normalizeTreeInput(value).replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/\s+/gu, ' ').trim();

function matchesModelSurface(source: string, words: readonly string[], matched?: (index: number, spelling: string, joinedNext: boolean) => void) {
  const surface = normalizeTreeInput(source).replace(/\s+/gu, ' ').trim();
  const comparable = modelSurface(surface);
  let at = 0;
  for (const [i, word] of words.entries()) {
    const token = modelSurface(word);
    if (!token || !comparable.startsWith(token, at)) return false;
    matched?.(i, surface.slice(at, at + token.length), at + token.length < surface.length && surface[at + token.length] !== ' ');
    at += token.length;
    if (surface[at] === ' ') at++;
  }
  return at === surface.length;
}
const auxiliaryTags = new Map([
  ['am', 'VBP'], ['are', 'VBP'], ['were', 'VBD'], ['was', 'VBD'], ['is', 'VBZ'], ["'s", 'VBZ'],
  ['be', 'VB'], ['been', 'VBN'], ['being', 'VBG'], ['has', 'VBZ'], ['having', 'VBG'],
  ['does', 'VBZ'], ['did', 'VBD'], ['done', 'VBN'], ['doing', 'VBG'],
]);

type VerbSlot = 'finite' | 'base' | 'participle';

function auxiliarySlot(parent: Raw, index: number, inherited?: VerbSlot, relativeSubject = false): VerbSlot | undefined {
  const child = parent.children[index];
  if (child.label !== 'AUX' && child.label !== 'VP') return;
  const before = parent.children.slice(0, index);
  if (parent.label === 'S') {
    const subject = before.find(item => item.label === 'NP');
    if (subject) return inherited ?? (subject.children.some(item => item.label === 'PRP'
      && /^(?:i|he|she|we|they)$/iu.test(item.children[0]?.label ?? '')) ? 'finite' : undefined);
    const [aux, negation, complement] = child.children;
    if (aux?.label === 'AUX' && /^do$/iu.test(aux.children[0]?.label ?? '') && negation?.label === 'RB'
      && /^(?:not|n['’]t)$/iu.test(negation.children[0]?.label ?? '') && complement?.label === 'VP') return 'base';
    return relativeSubject ? 'finite' : undefined;
  }
  const inverted = parent.label === 'SQ' || parent.label === 'SINV';
  if (inverted && child.label === 'AUX' && !before.some(item => item.label === 'NP')) return 'finite';
  if (!inverted && parent.label !== 'VP') return;
  const selector = before.findLast(item => ['MD', 'TO', 'AUX', 'VB', 'VBD', 'VBZ', 'VBP', 'VBN'].includes(item.label));
  if (!selector) return inherited;
  const word = auxiliaryKey(selector.children[0]?.label ?? '');
  if (selector.label === 'MD' || selector.label === 'TO' || ['do', 'did', 'does'].includes(word)) return 'base';
  if (['have', 'has', 'had'].includes(word)) return 'participle';
}

function auxiliaryTag(word: string, slot?: VerbSlot) {
  const key = auxiliaryKey(word);
  if (key === 'had') return slot === 'finite' ? 'VBD' : slot === 'participle' ? 'VBN' : undefined;
  if (key === 'have' || key === 'do') return slot === 'finite' ? 'VBP' : slot === 'base' ? 'VB' : undefined;
  return auxiliaryTags.get(key);
}

export function drawModelConstituency(source: string, brackets: string, form: TreeForm = 'constituency') {
  const root = parseBrackets(checkedTreeInput(brackets));
  if (root.label !== 'S1' || root.children.length !== 1) throw new Error('TREE_PARSE');
  const words: string[] = [];
  const leaves: Raw[] = [];
  const visit = (node: Raw, slot?: VerbSlot, atEnd = false, relativeSubject = false) => {
    // A closing quotation mark alone cannot project a predicate or modifier.
    const only = node.children.length === 1 ? node.children[0] : undefined;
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
      node.children.forEach((child, index) => {
        // A finite complementizer licenses its own clause, independent of the outer VP.
        const marker = node.children[0];
        const finiteClause = child.label === 'S' && (node.label === 'S' && slot === 'finite' && node.children.some(part => part.label === 'CC')
          || node.label === 'SBAR' && (marker.label.startsWith('WH') || marker.label === 'S'
            || marker.label === 'IN' && /^(?:that|because|when|although|if|whether|than|while|since|unless|though)$/iu.test(marker.children[0]?.label ?? '')));
        visit(child, finiteClause ? 'finite' : auxiliarySlot(node, index, slot, relativeSubject), atEnd && index === node.children.length - 1,
          node.label === 'SBAR' && marker.label === 'WHNP' && child.label === 'S');
      });
      if (/^WH(?:NP|ADJP|ADVP|PP)$/u.test(node.label) && !words.slice(start).some(word => /[\p{L}\p{N}]/u.test(word))) throw new Error('TREE_PARSE');
      return;
    }
    if (/^["“”]$/u.test(pennTokens.get(leaf.label) ?? leaf.label) && /^[A-Z]/u.test(node.label) && !['PUNCT', 'SYM', 'NFP'].includes(node.label)) throw new Error('TREE_PARSE');
    if (node.label === '-NONE-' || /^WH(?:NP|ADJP|ADVP|PP)$/u.test(node.label)) throw new Error('TREE_PARSE');
    if (node.label === 'AUX' || node.label === 'AUXG') {
      const tag = auxiliaryTag(leaf.label, slot);
      if (!tag) throw new Error('TREE_PARSE');
      node.label = tag;
    }
    leaf.label = pennTokens.get(leaf.label) ?? leaf.label;
    words.push(leaf.label);
    leaves.push(leaf);
  };
  const clause = root.children[0];
  visit(clause, clause.label === 'S' ? 'finite' : undefined, true);
  if (!matchesModelSurface(source, words, (i, spelling) => { leaves[i].label = spelling; })) throw new Error('TREE_PARSE');
  // A quoted vocative before a reporting clause forms one fronted fragment.
  const [open, name, comma, close, subject, predicate] = clause.children;
  const report = predicate?.children.find(part => /^VB/u.test(part.label));
  if (clause.label === 'S' && open?.label === '``' && name?.label === 'NP' && comma?.label === ','
    && close?.label === "''" && subject?.label === 'NP' && predicate?.label === 'VP'
    && isReportingVerb(report?.children[0]?.label.toLowerCase() ?? '')) {
    clause.children.splice(0, 4, { label: 'FRAG', children: [open, name, comma, close] });
  }
  const annotated = indexMovement(root.children[0], 'model');
  const diagram = assign(presentTree(annotated, form), form, false);
  if ((form === 'xbar' || form === 'bare') && !matchesModelSurface(source, surfaceWords(diagram))) throw new Error('TREE_PARSE');
  return diagram;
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

// Brackets and outlines keep the written structure. A sentence follows PTB II conventions.
// Numbered head rows stay dependency trees, projective or crossing.
const dependencyHeader = 'ID\tFORM\tHEAD\tDEPREL';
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

export function drawModelCcg(source: string, auto: string) {
  const root = parseCcgAuto(checkedTreeInput(auto));
  const words: string[] = [];
  const visit = (node: Raw) => {
    if (node.children.length) { node.children.forEach(visit); return; }
    const split = node.label.indexOf('|');
    const word = node.label.slice(0, split);
    const surface = pennTokens.get(word) ?? word;
    node.label = surface + node.label.slice(split);
    words.push(surface);
  };
  visit(root);
  if (!matchesModelSurface(source, words)) throw new Error('TREE_PARSE');
  return assign(root, 'ccg', false);
}

export function isWrittenTreeInput(input: string) {
  const text = normalizeTreeInput(input).trim();
  if (autoStart.test(text) || text.split('\n', 1)[0].trimEnd() === dependencyHeader) return true;
  // Closed-class subjects and sentence punctuation distinguish prose from category-labelled trees.
  // shortcut: ambiguous bare labels retain bracket syntax; add explicit input modes if prose must override them.
  const subject = /^\(\s*(?:i|you|he|she|it|we|they|the|a|an|this|that|these|those|my|your|his|her|our|their)\b/iu.test(text);
  const framedText = text.replace(/(?<=\))[”"]$/u, '');
  const leadingAside = /^\(\s*(?:see|compare|note|the|a|an|we|they|she|he)\s+[^)]*\)\s*(?:\(|[a-z])/iu.test(text) && !/^\(\s*[A-Z][A-Z0-9$-]*(?=\s|\()/u.test(text);
  const proseParentheses = leadingAside || Boolean(proseListItem(text) || glossParts(text)) || text.startsWith('(') && /\)\s*[.!?]*$/u.test(framedText) && (subject || (/(?:[.!?]\s*\)|\)\s*[.!?]+)$/u.test(framedText)
    && !/^\(\s*(?:[A-Z][A-Z0-9$-]*|"[^"]*")(?=\s|[()])/u.test(text)));
  // Keep multi-level outlines explicit. A single lowercase continuation can wrap English prose.
  const wrappedProse = /^(?:the|a|an|this|that|these|those|my|your|his|her|our|their|i|we|you|he|she|it|they)[ \t]+[^\r\n]+\r?\n[ \t]+/iu.test(text)
    && /^[^\r\n]+\r?\n[ \t]+[a-z][^\r\n]*[.!?]$/u.test(text);
  return text.startsWith('[') || (text.startsWith('(') && !proseParentheses) || (!wrappedProse && /\n[\t ]+\S/u.test(text))
    || (Boolean(text) && text.split(/\r?\n/u).every(line => !line.trim() || dependencyLine.test(line.trim())));
}

export function drawTree(input: string, form: TreeForm = 'constituency', pos?: PosLookup) {
  const text = checkedTreeInput(input);
  if (autoStart.test(text)) return assign(parseCcgAuto(text), 'ccg', false);
  const dependency = parseDependency(text);
  if (dependency) return dependency;
  const written = isWrittenTreeInput(text);
  const raw = written ? text.startsWith('(') || text.startsWith('[') ? parseBrackets(text) : parseOutline(text) : parseTaggedSentence(text, pos, form === 'dependency');
  if (form === 'dependency') return dependencyDiagram(raw, !written);
  return assign(presentTree(raw, form), form, written);
}

function dependencyDiagram(raw: RawNode, expandMarkers = false) {
  const source = rowsToDependency(phraseDependencies(raw));
  const rows: typeof source = [];
  const starts = source.map(row => {
    const start = rows.length;
    const [word, ...rest] = expandMarkers && fixedDependencyMarkers.has(row.word.toLowerCase()) ? row.word.split(' ') : [row.word];
    rows.push({ ...row, word }, ...rest.map(word => ({ word, head: start, role: 'fixed' })));
    return start;
  });
  source.forEach((row, i) => { if (row.head >= 0) rows[starts[i]].head = starts[row.head]; });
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
  return conlluDependency(input, source, true);
}

export function dependencyModelInput(source: string) {
  const body = source.slice(proseListItem(source)?.[0].length ?? 0);
  return body.replace(/(?<=[\p{L}\p{N}])—(?=[\p{L}\p{N}])/gu, ' — ')
    .replace(/(\bblood pressure\s+)(\d{2,3})\/(\d{2,3})\b/giu, '$1$2 / $3');
}

export function drawInstalledDependency(source: string, input: string) {
  const gloss = glossParts(source);
  if (gloss) {
    if (input.length > 200_000) throw new Error('TREE_TOO_BIG');
    const sections = input.trim().split(/\r?\n[ \t]*\r?\n/u);
    if (sections.length === gloss.length) return joinQualifiedDependency(gloss, sections);
    const diagram = drawUdpipeDependency(source, input);
    // A model root within the usage labels needs a separate gloss parse.
    const rootPosition = diagram.nodes.findIndex(node => node.id === diagram.root);
    const throughRoot = modelSurface(diagram.nodes.slice(0, rootPosition + 1).map(node => node.label).join('')).replace(/\s+/gu, '');
    const qualifiers = modelSurface(gloss.slice(0, -1).join('')).replace(/\s+/gu, '');
    if ((gloss.length > 2 || gloss.some(part => part.endsWith(':'))) && qualifiers.startsWith(throughRoot)) throw new Error('TREE_PARSE');
    return diagram;
  }
  const prefix = proseListItem(source);
  if (!prefix) return drawUdpipeDependency(source, input);
  const diagram = drawUdpipeDependency(source.slice(prefix[0].length), input);
  const marker = prefix[1];
  const numeric = /^(\(?)(\d+)\)$/u.exec(marker);
  const labels = numeric ? [numeric[1], numeric[2], ')'].filter(Boolean) : [marker];
  const middle = numeric?.[1] ? 1 : 0;
  const nodes = labels.map((label, index) => ({
    id: `m${index}`, label, order: index + 1, role: index === middle ? 'discourse' : 'punct',
    children: index === middle ? labels.flatMap((_, i) => i === middle ? [] : [`m${i}`]) : [],
  }));
  for (const node of diagram.nodes) node.order = node.order! + labels.length;
  diagram.nodes.find(node => node.id === diagram.root)!.children.unshift(`m${middle}`);
  return treeDiagramSchema.parse({ ...diagram, nodes: [...nodes, ...diagram.nodes] });
}

function joinQualifiedDependency(gloss: readonly string[], sections: readonly string[]) {
  const diagram = drawUdpipeDependency(gloss.at(-1)!, sections.at(-1)!);
  const root = diagram.nodes.find(node => node.id === diagram.root)!;
  const prefix: TreeDiagram['nodes'] = [];
  for (const [index, part] of gloss.slice(0, -1).entries()) {
    const heading = drawUdpipeDependency(part, sections[index]);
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
  return conlluDependency(input, source, false);
}

function conlluDependency(input: string, source: string | undefined, legacyEnglish: boolean) {
  if (input.length > 200_000) throw new Error('TREE_TOO_BIG');
  const rows: ModelDependencyRow[] = [];
  const surface: string[] = [];
  const monthPositions: number[] = [];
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
    if (legacyEnglish && ['PROPN', 'NOUN'].includes(columns[3]) && calendarMonth(form) >= 0) monthPositions.push(id - 1);
    rows.push({ index: id, word: normalizeTreeInput(form), pos: columns[3], tag: columns[4], lemma: columns[2], head: Number(head), role });
  }
  const joined = new Set<number>();
  const checkNegation = legacyEnglish && surface.length === rows.length && rows.some(row => row.word === 'nt' && row.lemma === 'not');
  const noteBoundary = (i: number, _word: string, joinedNext: boolean) => { if (joinedNext) joined.add(i); };
  if (rows.length < multiwordEnd || (source !== undefined && !matchesModelSurface(source, surface, checkNegation ? noteBoundary : undefined))) throw new Error('TREE_PARSE');
  if (rows.length > maxNodes) throw new Error('TREE_TOO_BIG');
  if (legacyEnglish) {
    const original = dependencyTreeFromRows(rows);
    refineModelAttachments(rows);
    modernizeEnglishDependencies(rows, monthPositions);
    try { return dependencyTreeFromRows(checkNegation ? joinFalseNegations(rows, joined) : rows); }
    catch (error) {
      if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
      return original;
    }
  }
  return dependencyTreeFromRows(rows);
}

function modernizeEnglishDependencies(rows: ModelDependencyRow[], monthPositions: number[]) {
  for (const row of rows) {
    row.role = row.role.replace(/^(obl|nmod):(?:tmod|npmod)$/u, '$1:unmarked');
    if (row.role === 'mark' && row.pos === 'ADV' && /^(?:when|where|whenever|wherever)$/iu.test(row.word)) row.role = 'advmod';
  }
  // Rehead a connected calendar expression as a unit. Its external governor and
  // attached preposition follow the new head. Separate dates keep their own scope.
  for (const month of monthPositions) {
    const start = /^\d{1,2}(?:st|nd|rd|th)?$/iu.test(rows[month - 1]?.word ?? '') ? month - 1 : month;
    const words = rows.slice(start, start + 4).map(row => row.word);
    for (let length = words.length; length >= 2; length--) {
      const day = calendarDateHead(words.slice(0, length));
      if (day === undefined) continue;
      const components = rows.slice(start, start + length);
      const ids = new Set(components.map(row => row.index));
      const outside = components.filter(row => !ids.has(row.head));
      if (outside.length !== 1 || outside[0].word === ',' || components.some(row => row !== outside[0]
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
  if (rows.some(({ word, role }) => !word.trim() || word.length > maxLabel || role.length > maxRole || /\p{C}/u.test(`${word}${role}`))) throw new Error('TREE_PARSE');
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
