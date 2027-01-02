import { isTraceLabel, labelIndex, nextIndex, nullPronoun, supportsMovement, withIndex, withoutIndex } from './tree-movement';
import { inferTheory, localTheories } from './tree-theory';
import { copyLabel } from './tree-validation';
import { z } from 'zod';
import { freshId, removeNode, removeSubtrees } from './tree';
import { morphologySchema, nodeIdSchema, nodeSchema, maxNodes, treeDiagramSchema, type TreeDiagram } from './tree-diagram';

const id = nodeIdSchema;
const label = nodeSchema.shape.label;
const fields = { label: label.optional(), role: nodeSchema.shape.role, morph: morphologySchema.optional(), order: nodeSchema.shape.order };
const position = { parent: id, index: z.number().int().nonnegative().optional() };
export const editSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('set'), id, ...fields }).strict(),
  z.object({ op: z.literal('add'), id, ...position, ...fields, label }).strict(),
  z.object({ op: z.literal('wrap'), id, child: id, ...fields, label }).strict(),
  z.object({ op: z.literal('move'), id, ...position }).strict(),
  z.strictObject({op:z.literal('unwrap'),id}),
  z.strictObject({op:z.literal('link'),id,trace:id,index:z.number().int().min(1).max(99).optional()}),
  z.strictObject({op:z.literal('unlink'),id,trace:id}),
  z.object({ op: z.literal('remove'), id }).strict(),
  z.object({ op: z.literal('copy'), id, ...position }).strict(),
  z.object({ op: z.literal('split'), id, labels: z.array(label).min(2).max(100) }).strict(),
  z.object({ op: z.literal('merge'), id, label }).strict(),
]);
export type StructureEdit = z.infer<typeof editSchema>;
type Node = TreeDiagram['nodes'][number];

export function subtreeIds(tree: TreeDiagram, start: string) {
  const byId = new Map(tree.nodes.map(n => [n.id,n]));
  const found = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const id = queue.pop()!;
    if (found.has(id)) throw Error('TREE_CYCLE');
    const node = byId.get(id);
    if (!node) throw Error('TREE_REFERENCE');
    found.add(id);
    queue.push(...node.children);
  }
  return found;
}

function insert(parent: Node, id: string, index = parent.children.length) {
  if (index > parent.children.length) throw Error('TREE_POSITION');
  parent.children.splice(index, 0, id);
}

// Validate the whole batch on a private copy.
export function editStructure(original: TreeDiagram, commands: StructureEdit[], scope?: string) {
  const edits = z.array(editSchema).min(1).max(80).parse(commands);
  let tree = structuredClone(original);
  const allowed = scope && scope !== tree.root ? subtreeIds(tree, scope) : undefined;
  // Wrapping the selected root has exactly one necessary side effect outside
  // scope: replacing the original child slot by its new projection.
  let boundary = scope;
  let parentReplacement: Node | undefined;
  const get = (id: string) => {
    const node = tree.nodes.find(n => n.id === id);
    if (!node) throw Error('TREE_REFERENCE');
    if (allowed && !allowed.has(id)) throw Error('TREE_SCOPE');
    return node;
  };
  const create = (node: Node) => {
    if (tree.nodes.some(n => n.id === node.id)) throw Error('TREE_DUPLICATE');
    if (tree.kind === 'dependency') {
      node.order ??= Math.max(0,...tree.nodes.map(n => n.order ?? 0)) + 1;
      node.role ??= 'dep';
    }
    tree.nodes.push(node);
    allowed?.add(node.id);
    return node;
  };
  for (const cmd of edits) {
    if (cmd.op === 'add') {
      const { parent, index, id, label, morph, role, order } = cmd;
      insert(get(parent), create({ id, label, morph, role, order, children: [] }).id, index);
    } else if (cmd.op === 'wrap') {
      const { child, id, label, morph, role, order } = cmd;
      get(child);
      const parent = tree.nodes.find(n => n.children.includes(child));
      if (parent) {
        const index = parent.children.indexOf(child);
        if (allowed && child === boundary) {
          parentReplacement = structuredClone(parent);
          parentReplacement.children[index] = id;
          boundary = id;
        } else get(parent.id);
        parent.children[index] = id;
      } else tree.root = id;
      create({ id, label, morph, role, order, children: [child] });
    } else {
      const node = get(cmd.id);
      switch (cmd.op) {
        case 'set':
          if (cmd.label !== undefined) node.label = cmd.label;
          if (cmd.role !== undefined) node.role = cmd.role;
          if (cmd.order !== undefined) node.order = cmd.order;
          if (cmd.morph) node.morph = { ...node.morph, ...cmd.morph };
          break;
        case 'move': {
          const parent = tree.nodes.find(n => n.children.includes(node.id));
          if (!parent || subtreeIds(tree,node.id).has(cmd.parent)) throw Error('TREE_CYCLE');
          get(parent.id);
          parent.children.splice(parent.children.indexOf(node.id),1);
          insert(get(cmd.parent), node.id, cmd.index);
          break;
        }
        case 'unwrap': {
          if (!node.children.length || tree.kind === 'dependency' || allowed && node.id === boundary) throw Error('TREE_SCOPE');
          const parent = tree.nodes.find(n => n.children.includes(node.id));
          if (parent) {
            get(parent.id);
            parent.children.splice(parent.children.indexOf(node.id),1,...node.children);
          } else if (node.children.length === 1) tree.root = node.children[0];
          else throw Error('TREE_ROOT');
          tree.nodes = tree.nodes.filter(n => n !== node);
          break;
        }
        case 'link':
        case 'unlink': {
          if (!supportsMovement(tree)) throw Error('TREE_MODE');
          const trace = get(cmd.trace);
          if (trace === node || trace.children.length || isTraceLabel(node.label) || nullPronoun(node.label) ||
            !/^(?:t|∅|e|⟨[^⟩]+⟩)$/u.test(withoutIndex(trace.label))) throw Error('TREE_LINK');
          if (cmd.op === 'unlink') {
            if (!isTraceLabel(trace.label) || labelIndex(trace.label) !== labelIndex(node.label)) throw Error('TREE_LINK');
            trace.label = '∅';
            if (!tree.nodes.some(n => (isTraceLabel(n.label) || nullPronoun(n.label)) && labelIndex(n.label) === labelIndex(node.label))) node.label = withoutIndex(node.label);
          } else {
            const mark = cmd.index ?? labelIndex(node.label) ?? nextIndex(tree.nodes.map(n => n.label));
            if (tree.nodes.some(n => n.id !== node.id && !isTraceLabel(n.label) && !nullPronoun(n.label) && labelIndex(n.label) === mark)) throw Error('TREE_LINK');
            node.label = withIndex(node.label,mark);
            const config = localTheories(tree).get(trace.id) ?? inferTheory(original);
            const symbol = config?.mode==='syntax' && config.movement==='copy'
              ? copyLabel(tree,node,tree.analysis?.original ?? '') : trace.label;
            trace.label = withIndex(symbol,mark);
          }
          break;
        }
        case 'remove':
          if (tree.root === node.id || (allowed && scope === node.id)) throw Error('TREE_ROOT');
          tree = removeNode(tree,node.id);
          break;
        case 'copy': {
          const ids = subtreeIds(tree,node.id);
          const map = new Map<string,Node>();
          const parent = get(cmd.parent);
          for (const n of tree.nodes.filter(n => ids.has(n.id))) {
            const copy = structuredClone(n);
            copy.id = freshId(tree.nodes);
            delete copy.order;
            map.set(n.id, create(copy));
          }
          for (const copy of map.values()) {
            copy.children = copy.children.map(id => map.get(id)!.id);
            for (const link of copy.morph?.links ?? []) link.target = map.get(link.target)?.id ?? link.target;
          }
          insert(parent,map.get(node.id)!.id,cmd.index);
          break;
        }
        case 'split':
          if (node.children.length) throw Error('TREE_LEAF');
          for (const label of cmd.labels) node.children.push(create({ id: freshId(tree.nodes), label, children: [] }).id);
          break;
        case 'merge':
          node.label = cmd.label;
          tree = removeSubtrees(tree,node.children);
          break;
      }
    }
    if (tree.nodes.length > maxNodes) throw Error('TREE_TOO_BIG');
  }
  if (allowed) {
    const after = new Map(tree.nodes.map(n => [n.id,n]));
    for (const n of original.nodes) {
      if (allowed.has(n.id)) continue;
      const expected = n.id === parentReplacement?.id ? parentReplacement : n;
      if (JSON.stringify(after.get(n.id)) !== JSON.stringify(expected)) throw Error('TREE_SCOPE');
    }
  }
  if (tree.kind === 'dependency' && new Set(tree.nodes.map(n => n.order)).size !== tree.nodes.length) throw Error('TREE_ORDER');
  return treeDiagramSchema.parse(tree);
}

type NodeChange = { id: string; field: string; from: string; to: string };
export function treeChanges(before: TreeDiagram, after: TreeDiagram) {
  const previous = new Map(before.nodes.map(n => [n.id,n]));
  const next = new Map(after.nodes.map(n => [n.id,n]));
  const changes: NodeChange[] = [];
  const show = (value: unknown) => value == null || value === '' ? '∅' : String(value);
  const term = (value: string) => /[\s,"]/u.test(value) ? JSON.stringify(value) : value;
  const links = (node: Node) => node.morph?.links?.map(({ relation, target, range }) =>
    [term(relation), target, range && term(range)].filter(Boolean).join(' ')).join(', ') || undefined;
  for (const id of new Set([...previous.keys(),...next.keys()])) {
    const from = previous.get(id), to = next.get(id);
    const add = (field: string, a: unknown, b: unknown) => {
      if (a !== b) changes.push({id,field,from:show(a),to:show(b)});
    };
    if (!from || !to) {
      const describe = (node?: Node) => node && [node.label, node.morph?.pos, node.children.join(', ')].filter(Boolean).join(' ');
      add('*',describe(from),describe(to));
      continue;
    }
    for (const field of ['label','role','order'] as const) add(field,from[field],to[field]);
    add('children',from.children.join(', '),to.children.join(', '));
    for (const field of ['form','surface','pos','roles','features','operation','gloss','note','sources'] as const) {
      add(field,from.morph?.[field],to.morph?.[field]);
    }
    add('links',links(from),links(to));
  }
  return changes;
}

export function treeDiff(before: TreeDiagram, after: TreeDiagram) {
  return treeChanges(before,after).map(({id,field,from,to}) =>
    [id,field === '*' || field === 'label' ? undefined : field,from + ' → ' + to].filter(Boolean).join(' · '));
}
