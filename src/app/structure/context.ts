import { graphemePrefix } from '../../shared/graphemes';
import { diagnose, validateTransition } from '../../shared/tree-validation';
import { blankTree, editorForm, editorTheory, type Analysis, type TreeDiagram } from '../../shared/tree-diagram';
import { fitsTreeForm, formDefault, inferTheory, localTheories, syntaxForms, theoryPresets, type TreeTheory } from '../../shared/tree-theory';
import { analysisIssue } from '../../shared/tree-conformance';
import { convertible, convertTheory } from '../../shared/theory-conversion';
import { expandedSyntax } from '../../shared/tree-phrases';
import type { TreeIssue } from '../../shared/tree-agent';

type ChildSlice = {node:string;offset:number;total:number};
export type ParseTrigger = Pick<Analysis,'language'|'autoLanguage'> & {version:number};
export function parseTarget(tree:TreeDiagram, {language,autoLanguage}:ParseTrigger, form=editorForm(tree)):TreeDiagram {
  const {mode,convention,preference:saved,display} = tree.analysis!;
  const preference = saved && fitsTreeForm(saved,mode,form) ? saved : undefined;
  const blank = mode==='syntax' ? blankTree(form) : {root:'n1',nodes:[{id:'n1',label:'X',children:[]}]};
  return {...blank,analysis:{mode,convention,language,autoLanguage,original:'',preference,display}};
}

export function requestTheories(tree:TreeDiagram,session?:TreeTheory,sourceOnly=false) {
  const form=editorForm(tree);
  const mode=tree.analysis?.mode ?? 'syntax';
  const active=session && fitsTreeForm(session,mode,form) ? session : undefined;
  const configured=editorTheory(tree);
  const saved=tree.analysis?.preference;
  // A retained constituency graph is a conversion source, not evidence
  // that the user chose PSG for the next X-bar or bare analysis.
  const parsedAs=sourceOnly ? form : tree.analysis?.parsedAs;
  const generation=active ?? (saved && (!sourceOnly || fitsTreeForm(saved,mode,form)) ? saved : undefined)
    ?? (parsedAs ? theoryPresets[formDefault(mode,parsedAs)] : tree.analysis?.theory && tree.basis ? inferTheory(tree.basis) : configured);
  return {configured,generation};
}

// Reuse only an unedited analysis of this source. A change of view has
// the same theory and yield requirements as a fresh source submission.
export function projectCurrentSyntax(tree:TreeDiagram, target:TreeDiagram, session?:TreeTheory) {
  const info=target.analysis;
  if (info?.mode!=='syntax' || tree.analysis?.language!==info.language || !convertible(tree) || !convertible(target)) return;
  const current=expandedSyntax(tree);
  if (current.nodes.some(n=>n.localTheory)) return;
  const form=editorForm(target);
  const {configured,generation}=requestTheories(target,session,true);
  try {
    const next=convertTheory(current,generation,false);
    if (editorForm(next)!==form || analysisIssue(next,generation)) return;
    return validateTransition(current,{...next,analysis:{...next.analysis!,
      // The retained basis may describe a different form. The next
      // analysis should follow this picker even after a session expires.
      autoLanguage:info.autoLanguage,preference:info.preference ?? configured,
      parsedAs:form==='xbar' || form==='bare' ? form : undefined,
    }},'generate');
  } catch {
    // Missing heads, a lost basis or a broken chain require a new parse.
    return;
  }
}

// A review uses the current tree and the nearest local theory. The
// generation default can be different even within the same conversation.
export function boardAnalysis(tree:TreeDiagram, scope?:string, configured=editorTheory(tree), partial=false) {
  const local=localTheories(tree).get(scope ?? tree.root);
  const form=tree.analysis?.mode==='morphology' ? 'morphology'
    : local?.mode==='syntax' ? syntaxForms[local.framework] : editorForm(tree);
  return {form,language:tree.analysis?.language,configuration:convertible(tree) ? local ?? configured : undefined,
    issue:partial ? undefined : analysisIssue(tree,configured)} as const;
}
type TreeContext = {
  tree:Omit<TreeDiagram,'basis'>; diagnostics:ReturnType<typeof diagnose>; input?:string;
  partial?:true; totalNodes?:number; slices?:ChildSlice[];
};
export function treeContext(snapshot:TreeDiagram, selected:string, source:string):TreeContext {
  const {root,kind,form,analysis,nodes} = snapshot;
  if (!nodes.some(node=>node.id===selected)) throw Error('TREE_REFERENCE');
  // Previous projection sources and inactive saved works stay on the device.
  const tree = {root,kind,form,analysis,nodes};
  const diagnostics = diagnose(snapshot).slice(0,24);
  const input = source && source !== analysis?.original ? graphemePrefix(source, 8000) : undefined;
  if (JSON.stringify(tree).length <= 68_000) return {tree,diagnostics,input};
  const byId = new Map(nodes.map(node => [node.id,node]));
  const parents = new Map(nodes.flatMap(node => node.children.map(child => [child,node.id] as const)));
  const ids = new Set([selected,root]);
  const path = new Map<string,string>();
  let id = selected;
  while (parents.has(id)) {
    const parent = parents.get(id)!;
    path.set(parent,id);
    id = parent;
    ids.add(id);
  }
  let budget = 53_000;
  const excerpt:typeof nodes = [];
  const slices:ChildSlice[] = [];
  for (const key of ids) {
    const node = byId.get(key);
    if (!node) continue;
    const next = path.get(key);
    const start = Math.max(0,(next ? node.children.indexOf(next) : 0)-40);
    const item = node.children.length <= 80 ? node : {...node,children:node.children.slice(start,start+80)};
    const text = JSON.stringify(item);
    if (text.length > budget) break;
    excerpt.push(item);
    if (item !== node) slices.push({node:key,offset:start,total:node.children.length});
    budget -= text.length+1;
    item.children.forEach(child => ids.add(child));
  }
  if (!excerpt.some(n => n.id === selected)) throw Error('CONTEXT');
  return {tree:{...tree,nodes:excerpt,analysis:analysis && {...analysis,original:graphemePrefix(analysis.original, 4000)}},
    diagnostics,input,partial:true,totalNodes:nodes.length,...(slices.length && {slices})};
}

export function pendingIssues(items: (TreeIssue & {applied?:boolean})[]) {
  return items.flatMap((issue,i) => issue.applied || !issue.edits.length ? []
    : [{choice:i+1,node:issue.node,reason:graphemePrefix(issue.reason, 240),severity:issue.severity}]).slice(0,24);
}
