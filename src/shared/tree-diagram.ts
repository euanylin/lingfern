import { z } from 'zod';

// Bound memory use and recursion for imported trees.
export const maxNodes = 5000;
export const maxChildren = maxNodes;
export const maxDepth = 1000;
export const maxLabel = 200;
export const maxRole = 80;
export const maxTreeSourceLength = 200_000;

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

export type TreeForm = typeof treeForms[number];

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

export function orderedDependencyNodes(diagram: TreeDiagram) {
  return [...diagram.nodes].sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || left.id.localeCompare(right.id));
}
