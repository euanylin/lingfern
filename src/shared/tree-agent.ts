import { z } from 'zod';
import { dialogue, envelope, PlanError, previousAction, visibleAnswer } from './assistant';
import { configureTheory, fitsTreeForm, languageTag, localTheories, presetNames, theoryPatch, type TreeTheory } from './tree-theory';
import { convertible, convertConstituent, convertTheory } from './theory-conversion';
import { conformGeneration } from './tree-generation';
import { analysisIssue } from './tree-conformance';
import { validateTransition } from './tree-validation';
import { resolveLanguage, selectedLanguage } from './tree-language';
import { editorForm, editorTheory, maxChildren, maxLabel, maxNodes, nodeIdSchema, nodeSchema, treeDiagramSchema, validTreeText, type TreeDiagram } from './tree-diagram';
import { editSchema, editStructure, subtreeIds, treeChanges } from './structure-edits';
import { modelJsonValues } from './writingAi';

export type TreeTask = 'auto' | 'ask' | 'review' | 'fix';
const replySchema = z.object({
  answer: z.string().trim().min(1),
  items: z.array(z.object({
    node: nodeIdSchema,
    severity: z.enum(['error','suspect','variant','unknown']),
    reason: z.string().trim().min(1),
    edits: z.array(editSchema).max(80).default([]),
  }).strict()).max(80),
}).strict();
export type TreeIssue = z.infer<typeof replySchema>['items'][number] & { incompatible?:true };
type TreeReply = {answer:string;items:TreeIssue[]};

// Only generation may reconstruct a projection. An assistant edit is an
// atomic proposal against the existing IDs and the pre-edit configuration.
function validatedChange(before:TreeDiagram, after:TreeDiagram, theory?:TreeTheory) {
  if (before.nodes.some(n=>n.localTheory)) {
    const retained=new Set(after.nodes.filter(n=>n.localTheory).map(n=>n.id));
    if (before.nodes.some(n=>n.localTheory && !retained.has(n.id)))
      throw new PlanError('TREE_RULE','Preserve existing localTheory boundaries.');
  }
  const problem=analysisIssue(after,theory ?? editorTheory(before),before);
  if (problem) throw new PlanError(after.kind==='dependency' ? 'TREE_ORDER' : 'TREE_RULE',problem);
  // Only the standalone notation helpers can lack both a target and a
  // submitted source. The live assistant always supplies the current theory.
  return before.analysis || theory ? validateTransition(before,after,'assistant') : after;
}

function nodeToken(tree: TreeDiagram, token: unknown, declared?: Set<string>) {
  if (typeof token !== 'string') return token;
  const name = token.trim();
  if (declared?.has(name) || tree.nodes.some(node => node.id === name)) return name;
  const reference = tree.nodes.find(node => node.id + ' · ' + node.label === name);
  if (reference) return reference.id;
  const labeled = tree.nodes.filter(node => node.label === name);
  return labeled.length === 1 ? labeled[0].id : name;
}

function numberField(value: unknown) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
}

function normalizeEdit(edit: unknown, tree: TreeDiagram, declared: Set<string>) {
  if (!edit || typeof edit !== 'object' || Array.isArray(edit)) return edit;
  const raw = { ...(edit as Record<string, unknown>) };
  if ('op' in raw && 'operation' in raw && raw.op !== raw.operation) return edit;
  if (raw.op === undefined && typeof raw.operation === 'string') raw.op = raw.operation;
  delete raw.operation;
  // add/wrap declare new ids. They are not references to existing labels.
  for (const key of ['id', 'parent', 'child','trace'] as const) {
    if (key === 'id' && (raw.op === 'add' || raw.op === 'wrap')) continue;
    if (key in raw) raw[key] = nodeToken(tree, raw[key], declared);
  }
  if ('index' in raw) raw.index = numberField(raw.index);
  if ('order' in raw) raw.order = numberField(raw.order);
  if (raw.morph && typeof raw.morph === 'object' && !Array.isArray(raw.morph)) {
    const morph = { ...(raw.morph as Record<string, unknown>) };
    if (Array.isArray(morph.links)) morph.links = morph.links.map(link => {
      if (!link || typeof link !== 'object' || Array.isArray(link)) return link;
      return { ...(link as Record<string, unknown>), target: nodeToken(tree, (link as { target?: unknown }).target, declared) };
    });
    raw.morph = morph;
  }
  if ((raw.op === 'add' || raw.op === 'wrap') && typeof raw.id === 'string') declared.add(raw.id);
  return raw;
}

function normalizeFinding(item:unknown, tree:TreeDiagram) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const row = item as Record<string, unknown>;
  if (Object.keys(row).some(key => !['edits','operations','changes','node','id','severity','reason','explanation'].includes(key))) return;
  const commands = ['edits','operations','changes'].filter(key => key in row);
  if (commands.length > 1 || ('node' in row && 'id' in row && nodeToken(tree,row.node) !== nodeToken(tree,row.id))) return;
  const edits = commands.length ? row[commands[0]] : [];
  if (!Array.isArray(edits) || edits.length > 80) return;
  const declared = new Set<string>();
  return {
    node: nodeToken(tree, row.node ?? row.id),
    severity: typeof row.severity === 'string' ? row.severity.toLowerCase() : row.severity,
    reason: row.reason ?? row.explanation,
    edits: edits.map(edit => normalizeEdit(edit, tree, declared)),
  };
}

function normalizeReply(value: unknown, tree: TreeDiagram) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const raw = value as Record<string, unknown>;
  if (Object.keys(raw).some(key => !['answer','items','edits','node','reason','severity'].includes(key))) return;
  let { items } = raw;
  if ('edits' in raw) {
    if ('items' in raw || !Array.isArray(raw.edits) || !raw.edits.length) return;
    const first = raw.edits[0];
    const op = first?.op ?? first?.operation;
    const focus = op === 'add' ? first?.parent : op === 'wrap' ? first?.child : first?.id;
    items = [{ node: raw.node ?? focus ?? tree.root, severity: raw.severity ?? 'error', reason: raw.reason ?? raw.answer, edits: raw.edits }];
  }
  if (!Array.isArray(items) || items.length > 80) return;
  return {
    answer: raw.answer,
    items: items.map(item=>normalizeFinding(item,tree)),
  };
}

function parsedReply(value: unknown, tree: TreeDiagram) {
  return replySchema.safeParse(normalizeReply(value, tree));
}

function readFindings(raw:string, task:TreeTask, tree:TreeDiagram):TreeReply {
  const values = modelJsonValues(raw);
  if (task === 'ask') {
    // Some providers continue the prior review format even on follow-ups.
    for (const value of values) {
      const answer = replySchema.shape.answer.safeParse(value && typeof value === 'object' && Reflect.get(value, 'answer'));
      if (answer.success) return { answer: answer.data, items: [] };
    }
    return { answer: raw, items: [] };
  }
  for (const value of values) {
    const reply = parsedReply(value, tree);
    if (!reply.success) continue;
    if (reply.data.items.reduce((size, item) => size + item.edits.length, 0) > 80) throw Error('TREE_REPLY');
    const known=new Set(tree.nodes.map(n=>n.id));
    if (reply.data.items.some(item=>!known.has(item.node))) throw Error('TREE_REFERENCE');
    return reply.data;
  }
  throw Error('TREE_REPLY');
}

export function readTreeReply(raw:string, task:TreeTask, tree:TreeDiagram, scope?:string):TreeReply {
  const result=readFindings(raw,task,tree);
  for (const item of result.items) {
    if (item.edits.length) validatedChange(tree,editStructure(tree,item.edits,scope));
  }
  return result;
}

export function applySuggestions(tree: TreeDiagram, items: TreeIssue[], scope?: string, theory?:TreeTheory) {
  const changes = new Map<string, Map<string, string>>();
  for (const item of items) {
    const proposed = editStructure(tree,item.edits,scope);
    // Replacing a node conflicts with every edit to it.
    for (const { id, field, to } of treeChanges(tree, proposed)) {
      const fields = changes.get(id) ?? new Map<string, string>();
      if (fields.has(field) || fields.has('*') || (field === '*' && fields.size)) throw Error('TREE_CONFLICT');
      fields.set(field, to);
      changes.set(id, fields);
    }
  }
  if (!changes.size) throw Error('TREE_EMPTY');
  const combined = editStructure(tree, items.flatMap(item => item.edits), scope);
  if (items.length > 1) {
    // A later suggestion can silently restore a field to its original value.
    for (const { id, field, to } of treeChanges(tree, combined)) {
      const fields = changes.get(id);
      if (fields?.get(field) !== to) throw Error('TREE_CONFLICT');
      fields.delete(field);
    }
    if ([...changes.values()].some(fields => fields.size)) throw Error('TREE_CONFLICT');
  }
  return validatedChange(tree, combined, theory);
}

const commands = z.array(z.unknown()).min(1).max(80);
const edit = z.strictObject({intent:z.literal('edit'), edits:commands, answer:z.string().optional()});
const configuration = {
  language:languageTag.optional(),
  preset:z.enum(presetNames).optional(),theory:theoryPatch.optional(),duration:z.enum(['once','session','tree']).default('once'),
};
const transform = z.strictObject({
  intent:z.literal('convert'),...configuration,node:nodeIdSchema.optional(),edits:commands.optional(),
}).refine(plan => plan.language || plan.preset || plan.theory && Object.keys(plan.theory).length);
const generate = z.strictObject({
  intent:z.literal('generate'),original:z.string().trim().min(1).max(200_000),
  ...configuration,
  diagram:z.strictObject({root:nodeIdSchema,nodes:z.array(nodeSchema.omit({localTheory:true})).min(1).max(maxNodes)}),
});

// Renumber a fresh graph as a unit. Edits, reviews and morphology links retain their original
// IDs.
const replyId=z.union([z.string().trim().min(1).max(maxLabel).refine(validTreeText),z.number().int().nonnegative()]).transform(String);
const syntaxNode=nodeSchema.omit({localTheory:true,morph:true}).extend({
  id:replyId,children:z.array(replyId).max(maxChildren).nullish(),
  role:z.preprocess(value=>value===null || value==='' ? undefined : value,nodeSchema.shape.role),
});
const syntaxInput=generate.extend({
  diagram:z.strictObject({root:replyId,nodes:z.array(syntaxNode).min(1).max(maxNodes)}).transform(({root,nodes})=>{
    const renumber=nodes.some(n=>!nodeIdSchema.safeParse(n.id).success);
    const ids=new Map(nodes.map((n,i)=>[n.id,renumber ? 'n'+(i+1) : n.id]));
    if (ids.size!==nodes.length) throw new PlanError('TREE_DUPLICATE','Give every node its own unique ID, even when a head label repeats.');
    const reference=(key:string)=>{
      const id=ids.get(key);
      if (!id) throw new PlanError('TREE_REFERENCE','Use only declared node IDs for root and children. Do not use labels as references.');
      return id;
    };
    return {root:reference(root),nodes:nodes.map(n=>({...n,id:reference(n.id),children:(n.children ?? []).map(reference)}))};
  }),
});
const candidate = z.strictObject({intent:z.literal('candidate'),choice:z.number().int().positive()});

function checkedEdit(tree:TreeDiagram, edits:unknown[], scope?:string, visible?:ReadonlySet<string>) {
  const declared = new Set<string>();
  const commands = edits.map(item => editSchema.parse(normalizeEdit(item,tree,declared)));
  const next = editStructure(tree,commands,scope);
  const changes = treeChanges(tree,next);
  if (!changes.length) throw Error('TREE_EMPTY');
  if (visible) {
    const hidden = new Set(tree.nodes.filter(node=>!visible.has(node.id)).map(node=>node.id));
    if (changes.some(change=>hidden.has(change.id)) || commands.some(cmd=>
      hidden.has(cmd.id) || 'parent' in cmd && hidden.has(cmd.parent) || 'child' in cmd && hidden.has(cmd.child) ||
      'trace' in cmd && hidden.has(cmd.trace) || 'morph' in cmd && cmd.morph?.links?.some(link=>hidden.has(link.target))
    )) throw Error('TREE_SCOPE');
  }
  return next;
}

// A finding can explain a problem even when the proposed change is unusable.
// Only offer a button for an independently validated, complete edit group.
function reviewFindings(value:Record<string,unknown>, tree:TreeDiagram, theory:TreeTheory, scope?:string, visible?:ReadonlySet<string>, suggestions=true) {
  if (!Array.isArray(value.items) || value.items.length>80) throw Error('TREE_REPLY');
  const notes:string[]=[];
  if (typeof value.answer==='string' && value.answer.trim()) notes.push(visibleAnswer(replySchema.shape.answer.parse(value.answer)));
  const known=new Set(tree.nodes.map(n=>n.id));
  const items:TreeIssue[]=[];
  const schema=replySchema.shape.items.element;
  const onlyFindings=suggestions && Object.keys(value).every(key=>key==='answer' || key==='items' || key==='edits' && Array.isArray(value.edits) && !value.edits.length);
  let budget=80;
  for (const raw of value.items) {
    if (!raw || typeof raw!=='object' || Array.isArray(raw)) continue;
    const text=schema.shape.reason.safeParse(raw.reason ?? raw.explanation);
    if (!text.success) continue;
    const reason=visibleAnswer(text.data);
    const node=nodeToken(tree,raw.node ?? raw.id);
    if (typeof node!=='string' || !known.has(node) || visible && !visible.has(node)) {
      notes.push(reason);
      continue;
    }
    const parsed=onlyFindings ? schema.safeParse(normalizeFinding(raw,tree)) : undefined;
    const severity=schema.shape.severity.safeParse(typeof raw.severity==='string' ? raw.severity.toLowerCase() : raw.severity);
    const item:TreeIssue={node,severity:severity.success ? severity.data : 'unknown',reason,edits:[]};
    if (parsed?.success && parsed.data.edits.length) {
      const edits=parsed.data.edits;
      budget-=edits.length;
      if (budget<0) throw Error('TREE_REPLY');
      try {
        validatedChange(tree,checkedEdit(tree,edits,scope,visible),theory);
        item.edits=edits;
      } catch (error) {
        if (!(error instanceof z.ZodError || error instanceof Error && error.message.startsWith('TREE_'))) throw error;
        if (error instanceof PlanError || error instanceof Error && ['TREE_RULE','TREE_ORDER','TREE_LINK'].includes(error.message)) item.incompatible=true;
      }
    }
    items.push(item);
  }
  if (!notes.length && !items.length) throw Error('TREE_REPLY');
  return {kind:'discussion' as const,answer:[...new Set(notes)].join('\n'),items};
}

// A text answer can include observations, but cannot offer executable edits.
const reviewAnswer=dialogue.extend({answer:z.string().trim().nullish(),items:z.array(z.unknown()).max(80).nullish()});

export function treePlan(raw:string, task:TreeTask, tree:TreeDiagram, scope?:string, theory:TreeTheory = editorTheory(tree),
  generationTheory = theory, visible?:ReadonlySet<string>, generationTarget=tree) {
  const value = envelope(raw);
  if (value === undefined) return {kind:'discussion' as const,answer:visibleAnswer(raw),items:[] as TreeIssue[]};
  const answer = (task==='review' || task==='ask' ? reviewAnswer : dialogue).safeParse(value);
  if (answer.success) {
    if ('items' in answer.data && answer.data.items?.length) return reviewFindings(answer.data,tree,theory,scope,visible,false);
    if (!answer.data.answer) throw Error('TREE_REPLY');
    return {kind:'discussion' as const,answer:visibleAnswer(answer.data.answer),items:[] as TreeIssue[]};
  }
  const intent = value && typeof value === 'object' && 'intent' in value ? value.intent : undefined;
  if (intent === undefined || intent === 'review' || intent === 'suggest') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('TREE_REPLY');
    const cleaned = {...value} as Record<string,unknown>;
    delete cleaned.intent;
    if (task!=='ask' && (task!=='fix' || intent) && Array.isArray(cleaned.items)) {
      return reviewFindings(cleaned,tree,theory,scope,visible);
    }
    if (task === 'ask' || task === 'auto' && !intent && cleaned.edits || !cleaned.items && !cleaned.edits && typeof cleaned.answer === 'string') {
      return {kind:'discussion' as const,answer:visibleAnswer(replySchema.shape.answer.parse(cleaned.answer)),items:[] as TreeIssue[]};
    }
    const result = readFindings(JSON.stringify(cleaned),task,tree);
    if (visible) for (const item of result.items) {
      if (!visible.has(item.node)) throw Error('TREE_SCOPE');
      if (item.edits.length) checkedEdit(tree,item.edits,scope,visible);
    }
    const fixes = result.items.filter(item => item.severity === 'error' && item.edits.length);
    if (task === 'fix' && !intent && fixes.length) {
      return {kind:'change' as const,next:applySuggestions(tree,fixes,scope,theory)};
    }
    for (const item of result.items) {
      item.reason = visibleAnswer(item.reason);
      if (item.edits.length) validatedChange(tree,checkedEdit(tree,item.edits,scope,visible),theory);
    }
    return {kind:'discussion' as const,answer:visibleAnswer(result.answer),items:result.items};
  }
  if (task === 'review' || task === 'ask') throw Error('TREE_SCOPE');
  if (intent === 'edit') {
    const plan = edit.parse(value);
    return {kind:'change' as const,next:validatedChange(tree,checkedEdit(tree,plan.edits,scope,visible),theory)};
  }
  if (task==='fix') throw new PlanError('TREE_RULE','Fix the current tree with edits only. Preserve its form, language and theory.');
  if (intent === 'accept' || intent === 'reject') return {kind:'previous' as const,...previousAction.parse(value)};
  if (intent === 'convert') {
    const plan = transform.parse(value);
    const target = plan.node ?? scope ?? tree.root;
    const config = configureTheory(localTheories(tree).get(target) ?? theory,plan.preset,plan.theory);
    if (scope && !subtreeIds(tree,scope).has(target) || visible && !visible.has(target)) throw Error('TREE_SCOPE');
    if (visible && [...subtreeIds(tree,target)].some(id=>!visible.has(id))) throw Error('TREE_SCOPE');
    if (target !== tree.root) {
      if (plan.duration !== 'once' || plan.language && plan.language !== tree.analysis?.language) throw Error('TREE_SCOPE');
      const branch = convertConstituent(tree,target,config);
      const next = plan.edits ? checkedEdit(branch.next,plan.edits,branch.root,visible) : branch.next;
      return {kind:'change' as const,next:validatedChange(branch.next,next,theory)};
    }
    const source = plan.language && tree.analysis ? {...tree,analysis:{...tree.analysis,language:plan.language,autoLanguage:false}} : tree;
    const projected = convertTheory(source,config,plan.duration === 'tree');
    const next = plan.edits ? checkedEdit(projected,plan.edits,undefined,visible) : projected;
    return {kind:'change' as const,next:validatedChange(projected,next,config),duration:plan.duration,projection:!plan.edits};
  }
  if (scope && scope !== tree.root || visible && tree.nodes.some(node=>!visible.has(node.id))) throw Error('TREE_SCOPE');
  if (intent === 'candidate') return {kind:'candidate' as const,...candidate.parse(value)};
  if (intent === 'generate') {
    const plan = readGeneration(value,generationTarget);
    return generatePlan(generationTarget,plan,generationTheory);
  }
  return {kind:'previous' as const,...previousAction.parse(value)};
}

function readGeneration(value:unknown,tree:TreeDiagram) {
  return (tree.analysis?.mode==='syntax' ? syntaxInput : generate).parse(value);
}

// Enter permits one new analysis. It cannot change nodes, preferences, history or language.
export function inputTreePlan(raw:string, input:string, tree:TreeDiagram, theory:TreeTheory) {
  const plan = readGeneration(envelope(raw),tree);
  if (plan.duration!=='once' || !tree.analysis) throw Error('TREE_SCOPE');
  if (plan.original.normalize('NFC')!==input.trim().normalize('NFC')) throw Error('TREE_YIELD');
  const {language} = tree.analysis;
  if (plan.language && plan.language.split('-')[0]!==language.split('-')[0]) throw Error('TREE_RULE');
  if (convertible(tree) && !fitsTreeForm(theory,tree.analysis.mode,editorForm(tree))) throw Error('TREE_RULE');
  return generatePlan(tree,{intent:'generate',original:input.trim(),diagram:plan.diagram,language,duration:'once'},theory);
}

function generatePlan(tree:TreeDiagram,plan:z.infer<typeof generate>,generationTheory:TreeTheory) {
  if (!tree.analysis) throw Error('TREE_MODE');
  const {mode,convention,preference,display} = tree.analysis;
  const resolved = resolveLanguage(selectedLanguage(tree.analysis),plan.original);
  const configurable = convertible(tree);
  if (!configurable && (plan.preset || plan.theory || plan.duration!=='once')) throw Error('TREE_RULE');
  const config = configurable ? configureTheory(generationTheory,plan.preset,plan.theory) : generationTheory;
  // Only lexical BPS uses the native bare renderer. Category projections
  // derive their editor view from the requested framework.
  const form = config.mode === 'syntax' && configurable
    ? config.lexical ? 'bare' : 'constituency' : tree.form;
  const requested=editorForm(tree);
  const raw = treeDiagramSchema.safeParse({...plan.diagram,form,kind:tree.kind,
    analysis:{mode,...resolved,language:plan.language ?? resolved.language,convention,original:plan.original,display,
      ...(mode==='syntax' && (requested==='xbar' || requested==='bare') && {parsedAs:requested}),
      ...(configurable && {theory:config,
        preference:plan.duration === 'tree' ? config : preference ?? (plan.preset || plan.theory ? generationTheory : undefined)})}});
  if (!raw.success) {
    if (raw.error.issues.some(i=>i.code==='custom' &&
      ['Invalid tree link','Disconnected tree','Cyclic tree'].includes(i.message)))
      throw new PlanError('TREE_LINK','Return a connected tree. The root has no parent. Each other ID occurs in exactly one child list, once. Do not link a node to itself.');
    throw raw.error;
  }
  const next = conformGeneration(raw.data,config,plan.duration==='tree');
  return {kind:'generate' as const,next:validateTransition(tree,next,'generate'),duration:plan.duration};
}
