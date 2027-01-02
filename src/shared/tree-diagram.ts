import { z } from 'zod';
import { displaySchema, fitsTreeForm, formDefault, inferTheory, languageTag, syntaxForms, theoryPresets, theorySchema } from './tree-theory';

// Bound memory use and recursion for imported trees.
export const maxNodes = 5000;
export const maxChildren = maxNodes;
export const maxDependencyOrder = 999_999;
export const maxDepth = 1000;
export const maxLabel = 200;
export const maxRole = 80;
export const maxStructureLength = 4_000_000;
export const maxTreeSourceLength = 200_000;
export const maxRankedReadings = 6;

// Permit internal joiners in words such as Persian verbs. Reject standalone joiners and other
// controls.
export function validTreeText(text:string) {
  if (!/\p{C}/u.test(text)) return true;
  return /[\u200c\u200d]/u.test(text) && !/\p{C}/u.test(text.replace(/(?<=[\p{L}\p{M}])[\u200c\u200d](?=\p{L})/gu,''));
}
const labelSchema = z.string().trim().min(1).max(maxLabel).refine(validTreeText);
const roleSchema = z.string().trim().min(1).max(maxRole).regex(/^[^\p{C}]+$/u);
export const nodeIdSchema = z.string().regex(/^[a-z0-9]{1,10}$/);
const field = z.string().max(200);
const treeAnalysisSchema = z.object({
  mode: z.enum(['syntax', 'morphology']),
  language: languageTag,
  // Keep a concrete language for projections, validation and exported trees.
  autoLanguage: z.boolean().optional(),
  theory: theorySchema.optional(),
  preference: theorySchema.optional(),
  parsedAs: z.enum(['bare','xbar']).optional(),
  display: displaySchema.optional(),
  convention: field,
  original: z.string().max(maxTreeSourceLength),
  context: z.string().max(1500).optional(),
  pos: field.optional(),
  reading: field.optional(),
  uncertain: z.boolean().optional(),
}).strict();
export type Analysis = z.infer<typeof treeAnalysisSchema>;

// Links are secondary correspondences. They never participate in dominance or layout.
export const morphologySchema = z.object({
  form: field.optional(), surface: field.optional(), pos: field.optional(),
  roles: field.optional(), features: field.optional(), operation: field.optional(),
  gloss: field.optional(), note: z.string().max(1500).optional(), sources: field.optional(),
  links: z.array(z.object({ target: nodeIdSchema, relation: field.trim().min(1), range: field.optional() }).strict()).max(24).optional(),
}).strict();
export type Morphology = z.infer<typeof morphologySchema>;
export const nodeSchema = z.object({
  id: nodeIdSchema,
  label: labelSchema,
  children: z.array(nodeIdSchema).max(maxChildren),
  localTheory: theorySchema.optional(),
  morph: morphologySchema.optional(),
  role: roleSchema.optional(),
  order: z.number().int().min(0).max(maxDependencyOrder).optional(),
}).strict();

export const treeForms = ['constituency', 'dependency', 'xbar', 'bare', 'tag', 'cst', 'ast', 'ccg', 'feature'] as const;

export type TreeForm = typeof treeForms[number];

// Historical tag/cst records used the same constituency analysis. Preserve
// their wire values on read, but offer that analysis only once in the picker.
export const treeViews = ['constituency','ast','feature','xbar','bare','dependency','ccg'] as const satisfies readonly TreeForm[];
export function treeView(form:TreeForm) {
  return form === 'tag' || form === 'cst' ? 'constituency' : form;
}

// Keep the selected view aligned with the neutral graph's projection across undo and reload.
export function editorForm(tree:TreeDiagram, fallback:TreeForm = 'constituency'):TreeForm {
  if (tree.kind === 'dependency') return 'dependency';
  const view = treeView(tree.form ?? fallback);
  const theory = tree.analysis?.theory;
  return view === 'constituency' && theory?.mode === 'syntax' ? syntaxForms[theory.framework] : view;
}

// Resolve the board once, before accepting any model-supplied labels.
export function editorTheory(tree:TreeDiagram) {
  const theory = inferTheory(tree);
  const form = editorForm(tree);
  return fitsTreeForm(theory,theory.mode,form) ? theory : theoryPresets[formDefault(theory.mode,form)];
}

const graph = z.object({
  nodes: z.array(nodeSchema).min(1).max(maxNodes),
  root: nodeIdSchema,
  analysis: treeAnalysisSchema.optional(),
  kind: z.enum(['phrase', 'dependency']).optional(),
  form: z.enum(treeForms).optional(),
}).strict().superRefine((diagram, ctx) => {
  const byId = new Map<string, z.infer<typeof nodeSchema>>();
  for (const node of diagram.nodes) {
    if (byId.has(node.id)) { ctx.addIssue({ code: 'custom', message: 'Duplicate tree node' }); return; }
    byId.set(node.id, node);
  }
  if (!byId.has(diagram.root)) { ctx.addIssue({ code: 'custom', message: 'Missing tree root' }); return; }
  const morphology = diagram.analysis?.mode === 'morphology';
  if ([diagram.analysis?.theory,diagram.analysis?.preference].some(item => item && item.mode !== diagram.analysis?.mode)) {
    ctx.addIssue({ code:'custom', message:'Mixed theory modes' }); return;
  }
  if (morphology && (diagram.kind === 'dependency' || diagram.form)) {
    ctx.addIssue({ code: 'custom', message: 'Mixed tree modes' }); return;
  }
  for (const node of diagram.nodes) {
    if (node.localTheory && (node.localTheory.mode !== 'syntax' || morphology || diagram.kind === 'dependency')) {
      ctx.addIssue({ code: 'custom', message:'Invalid constituent theory' }); return;
    }
    if (!morphology && node.morph) { ctx.addIssue({ code: 'custom', message: 'Unexpected morphology' }); return; }
    if (morphology && (node.role !== undefined || node.order !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'Unexpected dependency fields' }); return;
    }
    const links = node.morph?.links;
    if (!links?.length) continue;
    const seen = links.length > 1 ? new Set<string>() : undefined;
    for (const { target, relation, range } of links) {
      const key = seen ? JSON.stringify([target,relation,range ?? '']) : '';
      if (target === node.id || !byId.has(target) || seen?.has(key)) {
        ctx.addIssue({ code: 'custom', message: 'Invalid morphological link' }); return;
      }
      seen?.add(key);
    }
  }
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
// The parser's full output and the basis for theory conversion are distinct.
// Both are shallow graphs, so a saved tree cannot recursively embed drafts.
export const treeDiagramSchema = graph.safeExtend({ basis:graph.optional(), phraseSource:graph.optional() }).refine(tree =>
  !tree.phraseSource || (tree.analysis?.mode === 'syntax' && tree.kind !== 'dependency'
    && tree.phraseSource.root === tree.root && !tree.phraseSource.analysis && !tree.phraseSource.kind
    && !tree.phraseSource.form), 'Invalid phrase source').refine(tree =>
  !tree.basis || (tree.analysis?.mode === tree.basis.analysis?.mode && tree.analysis?.original === tree.basis.analysis?.original
    && tree.basis.kind !== 'dependency' && tree.kind !== 'dependency'), 'Invalid analysis basis');
export type TreeDiagram = z.infer<typeof treeDiagramSchema>;

// Indentation alone can exceed the paste budget. Keep all fields even if the edited
// tree now exceeds it in compact form, so the download remains a recovery copy.
export function treeJson(diagram: TreeDiagram) {
  const pretty = JSON.stringify(diagram, null, 2);
  const text = pretty.length <= maxStructureLength ? pretty : JSON.stringify(diagram);
  return { text, tooLarge: text.length > maxStructureLength };
}

export function readTreeJson(text:string) {
  if (text.length > maxStructureLength) throw Error('TREE_TOO_BIG');
  return treeDiagramSchema.parse(JSON.parse(text));
}

export function syntaxAnalysis(original:string, resolved:Pick<Analysis,'language'|'autoLanguage'>):Analysis {
  return {mode:'syntax',original,...resolved,convention:'standard'};
}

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
  return diagram.analysis?.mode !== 'morphology' && !source.trim() && diagram.nodes.length === 1 && diagram.nodes[0].label === treeFormRoot[form];
}

export function orderedDependencyNodes(diagram: TreeDiagram) {
  return [...diagram.nodes].sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || left.id.localeCompare(right.id));
}

export function convertible(tree: TreeDiagram) {
  return tree.kind !== 'dependency' && (!tree.form || ['constituency','xbar','bare'].includes(treeView(tree.form)));
}

export function selectedLanguage(info:Analysis) {
  return info.autoLanguage ? 'auto' : info.language;
}
