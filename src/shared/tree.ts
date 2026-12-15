import { blankTree, maxChildren, maxDepth, maxLabel, maxNodes, maxRole, maxTreeSourceLength, orderedDependencyNodes, treeDiagramSchema, treeForms, type TreeDiagram, type TreeForm } from './tree-diagram';
import { fixedDependencyMarkers, hasMatrixObjectAfterBareRelativeVerb, indexMovement, isAttestedParticiple, matrixVerbAfterBareRelativeObject, parseTaggedSentence, recoverClauseGrammar, recoverModelRelativeBoundary } from './tree-parse';
import { glossParts, joinFalseNegations, proseListItem, refineModelAttachments, type ModelDependencyRow } from './tree-udpipe';
import { calendarDateHead, calendarMonth } from './tree-dates';
import { auxiliaryKey } from './tree-auxiliary';
import type { PosLookup } from './wordnet-pos';
import { isTraceLabel, labelIndex, movementPairs, nextIndex, normalizeMovementLabel, normalizeTreeInput, withIndex, withoutIndex } from './tree-movement';
import { discourseAdverb, headIndex, isFiniteVerbPhrase, isQuotedWhQuestion, isReportingVerb, presentReportingAside, presentTree, phraseDependencies, quotedReportingArguments, rowsToDependency, type RawNode } from './tree-forms';
import { fallbackPos, fallbackVerbReadings } from './tree-lexicon';
import { dependencyReadings, syntaxReadings, type Reading } from './tree-ambiguity';
export { blankTree, isClearedTree, orderedDependencyNodes, treeDiagramSchema, treeFormRoot, treeForms, type TreeDiagram, type TreeForm } from './tree-diagram';
export { estimateLabelWidth, labelLines, layoutTree, treeArrowPath, treeArrowPoints, treeEdgeLabelPoint, treePdf, treeSvg, type TreeLayout, type TreePdfLabel } from './tree-render';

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
    const parents = new Map(diagram.nodes.flatMap(node => node.children.map(child => [child, node.id] as const)));
    const ancestry: TreeDiagram['nodes'] = [];
    const byId = new Map(diagram.nodes.map(node => [node.id, node]));
    for (let origin = byId.get(parents.get(head.id) ?? ''); origin && origin.id !== diagram.root;
      origin = byId.get(parents.get(origin.id) ?? '')) ancestry.push(origin);
    const origin = ancestry[0];
    const phraseLabel = (node: TreeDiagram['nodes'][number]) => node.label.split('|', 1)[0];
    const wh = ancestry.findIndex(node => /^(?:WHNP|WHPP|WHADVP|WHADJP|WhP)$/u.test(phraseLabel(node)));
    const auxiliary = origin && /^(?:C|T|V)$/u.test(origin.label) && origin.children.length === 1;
    const lexicalHead = origin?.children.length === 1 && /^(?:NNP?S?|WP\$?|WDT|WRB|N|Wh|Adv)$/u.test(origin.label);
    const flatProjection = diagram.form === 'ast' || diagram.form === 'feature';
    const whBoundary = ancestry.findIndex((node, at) => at > wh && /^(?:S|SQ|SBARQ?|CP)$/u.test(phraseLabel(node)));
    const piedPiping = ancestry.slice(wh + 1, whBoundary < 0 ? undefined : whBoundary).find(node => phraseLabel(node) === 'PP');
    const word = withoutIndex(head.label);
    const bare = diagram.form === 'bare' && origin && origin.children.length > 1 && traces.length === 1
      && (/^(?:who|whom|which|what|whose|where|when|why|how)$/iu.test(word)
        || word === origin.label && !auxiliaryTags.has(auxiliaryKey(word)));
    // Automatic indices sit on a visible head, while the landing slot belongs to the phrase.
    const unit = head.children.length || auxiliary ? head
      : (lexicalHead || flatProjection) && wh >= 0 ? piedPiping ?? ancestry[wh]
        : bare ? origin : lexicalHead || flatProjection ? ancestry.find(node => phraseLabel(node) === 'NP') ?? head : head;
    const wrap = unit !== head && site.id !== diagram.root && site.children.length === 1 && /^(?:NP|PP|ADVP|AP|ADJP)$/u.test(phraseLabel(site));
    const landing = wrap ? site : trace;
    // Later edits may have placed the old site inside the moving subtree.
    if (containsNode(diagram, unit.id, site.id)) return { diagram, selected: id };
    if (depths(diagram).get(landing.id)! + subtreeHeight(diagram, unit.id) > maxDepth) throw new Error('TREE_TOO_BIG');
    const next = clone(diagram);
    const emptyOrigin = unit === head && auxiliary && origin !== site ? origin.id : undefined;
    next.nodes = next.nodes.filter(node => node.id !== trace.id && (!wrap || node.id !== site.id) && node.id !== emptyOrigin);
    for (const node of next.nodes) {
      node.children = node.children.filter(child => child !== unit.id && child !== emptyOrigin).map(child => child === landing.id ? unit.id : child);
      if (node.id === head.id && traces.length === 1) node.label = withoutIndex(node.label);
    }
    return { diagram: treeDiagramSchema.parse(next), selected: unit.id };
  }
  // A damaged trace chain has no safe landing site. Plain legacy label pairs still unlink.
  if (traces.length && diagram.kind !== 'dependency') return { diagram, selected: id };
  return { diagram: treeDiagramSchema.parse({ ...diagram, nodes: diagram.nodes.map(node =>
    labelIndex(node.label) === index ? { ...node, label: withoutIndex(node.label) } : node) }), selected: id };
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
    const morph = node.morph;
    if (node.children.length) {
      // Generated constituents are labelled by category. Keep user labels
      // and show the surface form on unary changes such as go → went.
      const category = morph?.pos && node.label === morph.form ? morph.pos : undefined;
      const label = category && node.children.length === 1 && byId.get(node.children[0])?.label !== node.label
        ? category + '|' + node.label : category ?? node.label;
      return `[${writeLabel(label, node.role)} ${node.children.map(write).join(' ')}]`;
    }
    const label = writeLabel(node.label, node.role);
    const role = morph?.roles?.split(',')[0].trim();
    const tag = morph?.pos || (role && role[0].toUpperCase() + role.slice(1));
    if (tag) return `[${writeLabel(tag)} ${label}]`;
    return id === diagram.root ? `[${label}]` : label;
  };
  return write(diagram.root);
}

export function treeSource(diagram: TreeDiagram) {
  const body = treeText(diagram);
  const { form } = diagram;
  return diagram.kind !== 'dependency' && form && form !== 'constituency' && form !== 'dependency'
    ? `# Lingfern tree ${form}\n${body}` : body;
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

// Tense features and empty complementizers take no surface-word position.
const tenseFeatures = new Set(['past', 'pres', 'inf', 'modal']);
const isFeature = (label: string, parent: string | undefined) => label === '∅' || /^(?:T\[(?:past|pres|inf|modal)\]|C\[∅\])$/u.test(label) || (parent === 'T' && tenseFeatures.has(label));

// Words in surface order: a phrase tree reads its leaves, a dependency tree its ordered words.
function surfaceWords(diagram: TreeDiagram, lexicalTraceIndices?: ReadonlySet<number>) {
  if (diagram.kind === 'dependency') return orderedDependencyNodes(diagram).map(node => node.label);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const syntacticTrace = (label: string) => isTraceLabel(label) && !lexicalTraceIndices?.has(labelIndex(label)!);
  const linked = new Set(movementPairs(diagram.nodes, diagram.root, { explicitOnly: true, bare: diagram.form === 'bare' })
    .flatMap(pair => syntacticTrace(byId.get(pair.trace)!.label) ? [pair.antecedent] : []));
  const words: string[] = [];
  const walk = (id: string, parent?: string) => {
    const node = byId.get(id);
    if (!node) return;
    // Omit traces and strip movement indices from their antecedents.
    if (!node.children.length) {
      if (isFeature(node.label, parent) || syntacticTrace(node.label)) return;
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
  if (!text || text.length > maxTreeSourceLength || /\p{C}/u.test(text.replace(/[\t\r\n]/gu, ''))) throw new Error('TREE_PARSE');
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

type ModelSurfaceOptions = { allowJoinedBoundary?: (next: number) => boolean; normalizeSubscripts?: boolean };

function matchesModelSurface(source: string, words: readonly string[], matched?: (index: number, spelling: string, joinedNext: boolean, offset: number) => void,
  { allowJoinedBoundary, normalizeSubscripts = false }: ModelSurfaceOptions = {}) {
  const comparableText = (spelling: string) => {
    const text = modelSurface(spelling);
    return normalizeSubscripts ? text.replace(/[₀-₉]/gu, digit => digit.normalize('NFKC')) : text;
  };
  const surface = normalizedModelSource(source);
  const comparable = comparableText(surface);
  let at = 0;
  for (const [i, word] of words.entries()) {
    const token = comparableText(word);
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
  const visit = (node: Raw, slot?: VerbSlot, atEnd = false, implicitSubject = false, nextPredicate?: Raw) => {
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
    leaf.label = pennTokens.get(leaf.label) ?? leaf.label;
    words.push(leaf.label);
    leaves.push(leaf);
  };
  const clause = root.children[0];
  visit(clause, clause.label === 'S' ? 'finite' : undefined, true);
  if (!matchesModelSurface(source, words, (i, spelling) => { leaves[i].label = spelling; })) throw new Error('TREE_PARSE');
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
  recoverClauseGrammar(clause);
  const annotated = recoverModelRelativeBoundary(source, clause) ?? indexMovement(clause, 'model');
  return phraseViews(annotated,form,false,candidates,diagram => {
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
const dependencyLine = /^(\d+)\s+(\S+)\s+(\d+)\s+(\S+)$/u;
const treeFormHeader = /^# Lingfern tree ([a-z]+)\r?\n/u;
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

const interruptedQuestion = /^([“"])([^“”"]+)([”"])([^“”"]+)([“"])([^“”"]+)([”"])$/u;

function prepareInterruptedCcg(source: string, pos?: PosLookup): PreparedCcg | undefined {
  const parts = interruptedQuestion.exec(normalizedModelSource(source));
  if (!parts) return;
  const [, opening, first, closing, between, reopening, last, finalMark] = parts.map(part => part.trim());
  const innerComma = first.endsWith(','), outerComma = between.startsWith(',');
  const questionMark = last.lastIndexOf('?');
  if (innerComma === outerComma || !between.endsWith(',') || questionMark < 0 || /[^!]/u.test(last.slice(questionMark + 1))
    || (opening === '"') !== (closing === '"') || (reopening === '"') !== (finalMark === '"')) return;
  const prefix = (innerComma ? first.slice(0, -1) : first).trim();
  const reportText = between.slice(Number(outerComma), -1).trim();
  if (!prefix || !reportText || /[.!?]$/u.test(prefix)) return;
  const text = prefix + ' ' + last;
  const punctuation = (word: string, starts = false): Raw => ({ label: word + (starts ? '|X/X' : '|X\\X'), children: [] });
  try {
    const chart = parseTaggedSentence(opening + text + closing + ' ' + reportText, pos);
    const speech = quotedReportingArguments(chart)?.speech;
    if (!speech || !isQuotedWhQuestion(speech)) return;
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
      return assign({ label: 'S[wq]', children: [punctuation(opening, true), question, punctuation(finalMark)] }, 'ccg', false);
    };
    const question = presentTree({ ...speech, children: speech.children.slice(1, -1) }, 'ccg');
    const words: string[] = [];
    walkTokenSpans(question, node => { if (!node.children.length) words.push(ccgWord(node)); });
    const spans = alignedTextSpans(text, words);
    const diagram = spans && join(question, spans);
    if (!diagram) return;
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
  const interrupted = prepareInterruptedCcg(source);
  if (interrupted) return interrupted;
  const model = readModelCcg(source, auto);
  const original = () => {
    const project = (tree: Raw) => assign(tree,'ccg',false);
    const diagram = project(model.root);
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

export type ModelAnalysis = { source: string; form: TreeForm; output: string; isolatedQuote?: string };
type ProjectionSource = { basis?: TreeDiagram };
export type ProjectedTree = ProjectionSource & {
  diagram: TreeDiagram; readings?: (Reading & ProjectionSource)[]; retryQuote?: string; retainedQuote?: boolean;
};

// Lexical bare labels discard the categories needed for later reanalysis.
// Carry the chosen parse alongside its projection, including each alternative.
function phraseViews(raw:RawNode,form:TreeForm,written:boolean,candidates:boolean,check?:(tree:TreeDiagram)=>void):ProjectedTree {
  const sources = candidates && (form === 'xbar' || form === 'bare') ? new Map<TreeDiagram,TreeDiagram>() : undefined;
  const project = (tree:RawNode) => {
    const diagram = form === 'dependency' ? dependencyDiagram(tree,!written) : assign(presentTree(tree,form),form,written);
    check?.(diagram);
    if (sources) sources.set(diagram,assign(tree,'constituency',written));
    return diagram;
  };
  const diagram = project(raw);
  const readings = candidates && !written ? syntaxReadings(raw,diagram,project) : undefined;
  if (!sources) return {diagram,readings};
  return {diagram,basis:sources.get(diagram),readings:readings?.map(item=>({...item,basis:sources.get(item.diagram)}))};
}

export function projectTreeModel({ source, form, output, isolatedQuote }: ModelAnalysis): ProjectedTree {
  if (form === 'dependency') {
    const diagram = drawInstalledDependency(source, output);
    return {diagram,readings:dependencyReadings(diagram)};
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
  return autoStart.test(text) || treeFormHeader.test(text) || first === dependencyHeader
    || (dependencyLine.test(first) && text.split(/\r?\n/u).every(line => !line.trim() || dependencyLine.test(line.trim())));
}

export function hasFixedTreeForm(input: string) {
  return fixedTreeNotation(normalizeTreeInput(input).trim());
}

function writtenInputHint(text: string) {
  if (fixedTreeNotation(text)) return true;
  // Prefer bracket notation unless the subject or punctuation indicates prose.
  const subject = /^\(\s*(?:i|you|he|she|it|we|they|the|a|an|this|that|these|those|my|your|his|her|our|their)\b/iu.test(text);
  const framedText = text.replace(/(?<=\))[”"]$/u, '');
  const leadingAside = /^\(\s*\p{L}+\s*\)\s+\p{L}/u.test(text)
    || /^\(\s*(?:see|compare|note|the|a|an|we|they|she|he)\s+[^)]*\)\s*(?:\(|[a-z])/iu.test(text) && !/^\(\s*[A-Z][A-Z0-9$-]*(?=\s|\()/u.test(text);
  const proseParentheses = leadingAside || Boolean(proseListItem(text) || glossParts(text)) || text.startsWith('(') && /\)\s*[.!?]*$/u.test(framedText) && (subject || (/(?:[.!?]\s*\)|\)\s*[.!?]+)$/u.test(framedText)
    && !/^\(\s*(?:[A-Z][A-Z0-9$-]*|"[^"]*")(?=\s|[()])/u.test(text)));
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

export function drawTree(input: string, form: TreeForm = 'constituency', pos?: PosLookup) {
  return projectTreeInput(input,form,pos,false).diagram;
}

export function projectTreeInput(input: string, form: TreeForm = 'constituency', pos?: PosLookup, candidates = true): ProjectedTree {
  const text = checkedTreeInput(input);
  if (autoStart.test(text)) return {diagram:assign(parseCcgAuto(text), 'ccg', false)};
  const header = treeFormHeader.exec(text);
  if (header) {
    const builtForm = treeForms.find(value => value === header[1]);
    const body = text.slice(header[0].length).trimStart();
    if (!builtForm || builtForm === 'dependency' || !body.startsWith('[')) throw new Error('TREE_PARSE');
    return {diagram:assign(parseBrackets(body), builtForm)};
  }
  const dependency = parseDependency(text);
  if (dependency) return {diagram:dependency};
  const written = isWrittenTreeInput(text);
  if (!written && form === 'ccg') {
    const interrupted = prepareInterruptedCcg(text, pos);
    // The model retry callback cannot cross the analysis worker boundary.
    if (interrupted) return {diagram:interrupted.diagram};
  }
  const raw = written ? text.startsWith('(') || text.startsWith('[') ? parseBrackets(text) : parseOutline(text) : parseTaggedSentence(text, pos, form === 'dependency');
  return phraseViews(raw,form,written,candidates);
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

export function separateModelDashes(source: string) {
  return source.replace(/(?<=\S)—|—(?=\S)/gu, ' — ');
}

export function dependencyModelInput(source: string) {
  const body = source.slice(proseListItem(source)?.[0].length ?? 0);
  return separateModelDashes(body).replace(/(\bblood pressure\s+)(\d{2,3})\/(\d{2,3})\b/giu, '$1$2 / $3');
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
  // Explicitly imported CoNLL-U owns its token boundaries. Installed output can repair a false nt split.
  const allowJoinedBoundary = !legacyEnglish ? () => true
    : checkNegation ? (next: number) => rows[next]?.word === 'nt' && rows[next].lemma === 'not' : undefined;
  if (rows.length < multiwordEnd || (source !== undefined && !matchesModelSurface(source, surface, checkNegation ? noteBoundary : undefined, { allowJoinedBoundary }))) throw new Error('TREE_PARSE');
  if (rows.length > maxNodes) throw new Error('TREE_TOO_BIG');
  if (legacyEnglish) {
    const original = dependencyTreeFromRows(rows);
    if (source && surface.length === rows.length) {
      recoverPrematureAuxiliary(source, rows);
      recoverRelativeDependency(source, rows);
      recoverModelClauseEdges(source, rows);
    }
    refineModelAttachments(rows);
    modernizeEnglishDependencies(rows, monthPositions);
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

function recoverPrematureAuxiliary(source: string, rows: ModelDependencyRow[]) {
  // The tagger can treat an inverted subject and its predicate as one nominal phrase.
  const inverted = rows.at(-1)?.word === '?';
  const auxiliary = inverted
    ? rows.find(row => row.tag === 'MD' || /^(?:VBD|VBP|VBZ)$/u.test(row.tag) && /^(?:have|be|do)$/u.test(row.lemma))
    : rows.find(row => /^['’]d$/iu.test(row.word) && !/^aux(?::pass)?$/u.test(row.role));
  if (!auxiliary) return;
  // Existential be has an overt expletive and an independent nominal associate.
  if (auxiliary.lemma === 'be' && auxiliary.head === 0 && rows.some(row => row.head === auxiliary.index
    && row.role === 'expl' && /^there$/iu.test(row.word))) return;
  const modelHead = rows[auxiliary.head - 1];
  const modelSubjects = rows.filter(row => row.head === auxiliary.head && /^nsubj(?::pass)?$/u.test(row.role));
  const possibleLowerSubject = inverted && rows.slice(0, auxiliary.index - 1).some(row => row.head === auxiliary.head && row.role === 'obj')
    && rows.some(row => row.head === auxiliary.head && row.role === 'ccomp'
      && !rows.some(child => child.head === row.index && /^(?:nsubj|csubj)(?::|$)/u.test(child.role)));
  if (/^aux(?::pass)?$/u.test(auxiliary.role) && modelHead?.pos === 'VERB' && modelSubjects.length === 1
    && modelSubjects[0].index > auxiliary.index && modelSubjects[0].index < modelHead.index && !possibleLowerSubject) return;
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
  if (subjects.length !== 1 || subject.order! >= predicate.order! || (inverted ? subject.order! <= auxiliary.index : subject.order! >= auxiliary.index)
    || !predicate.children.includes(expectedAuxiliary.id) || !/^aux(?::pass)?$/u.test(expectedAuxiliary.role ?? '')) return;
  const heads = new Map(words.flatMap(node => node.children.map(child => [child, node.order!])));
  const dependents = new Set([subject.id, expectedAuxiliary.id]);
  // An inverted WH phrase can be an object here or a subject of a selected clause.
  for (const wh of inverted ? words.slice(0, auxiliary.index - 1) : []) {
    const head = words[(heads.get(wh.id) ?? 0) - 1];
    if (!head || !predicate.children.includes(head.id) && head !== predicate) continue;
    if (head === predicate && /^(?:obj|iobj|obl|advmod)$/u.test(wh.role ?? '')
      || head.role === 'ccomp' && /^nsubj(?::pass)?$/u.test(wh.role ?? '')) {
      dependents.add(wh.id);
      if (head !== predicate) dependents.add(head.id);
    }
  }
  const oldRoot = rows.find(row => row.head === 0)!;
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
  const operator = rows.find(row => row.head === relative.index && /^(?:who|which|that|where|when)$/iu.test(row.word));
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
  const misplacedMain = root === nominal && relative === clause && main.head === relative.index
    && (perfectBoundary || ['obj', 'xcomp', 'advmod', 'discourse'].includes(main.role));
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
      if (row === main && finiteTag && ['NOUN', 'ADJ', 'ADV', 'INTJ'].includes(row.pos)) {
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
  const quotedEnd = /^(?:"|“)$/u.test(rows[0].word) && isReportingVerb(main.word)
    && rows.find(row => row.index > 1 && row.index < main.index && /^(?:"|”)$/u.test(row.word));
  const quote = quotedEnd && rows.find(row => row.index < quotedEnd.index && row.head === main.index && row.role === 'ccomp');
  const quoteArguments = quote ? rows.slice(1, quote.index - 1).filter(row =>
    row.head === main.index && ['nsubj', 'aux'].includes(row.role)) : [];
  if (!nounPredicate && !misplacedAside && !quoteArguments.length) return;

  // Keep the model analysis unless the chart confirms the same words and matrix head.
  let parsed: RawNode;
  let candidate: TreeDiagram;
  try {
    parsed = parseTaggedSentence(source, undefined, true);
    if (parsed.label !== 'S') return;
    candidate = dependencyDiagram(parsed, true);
  } catch { return; }
  const words = orderedDependencyNodes(candidate);
  if (words.length !== rows.length || words[main.index - 1].id !== candidate.root
    || words.some((node, index) => node.label !== rows[index].word)) return;
  const heads = new Map(words.flatMap((node, index) => node.children.map(child => [child, index + 1])));
  const agrees = (row: ModelDependencyRow, head: number, role: string) => {
    const node = words[row.index - 1];
    return node.role === role && heads.get(node.id) === head;
  };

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
}

function modernizeEnglishDependencies(rows: ModelDependencyRow[], monthPositions: number[]) {
  for (const row of rows) {
    row.role = row.role.replace(/^(obl|nmod):(?:tmod|npmod)$/u, '$1:unmarked');
    if (row.role === 'mark' && row.pos === 'ADV' && /^(?:when|where|whenever|wherever)$/iu.test(row.word)) row.role = 'advmod';
  }
  // Move external edges with each connected date's head while keeping separate dates apart.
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
