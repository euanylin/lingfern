import { PlanError } from './assistant';
import { projectionBuilder, type Branch } from './projection';
import { expandHeads, omitInternalSubjects } from './syntax-source';
import { convertTheory, realizeMovement } from './theory-conversion';
import { restoreWrittenMovements } from './tree';
import { analysisIssue, placeholderCategory } from './tree-conformance';
import type { TreeDiagram } from './tree-diagram';
import { anchorMovements, isTraceLabel } from './tree-movement';
import { indexWrittenPairs, writtenPairs } from './theory-view';
import { isPunctuation } from './tree-punctuation';
import type { SyntaxTheory, TreeTheory } from './tree-theory';
import { checkGeneratedWords } from './tree-validation';

function projectionSource(tree:TreeDiagram, config:SyntaxTheory) {
  const builder=projectionBuilder(tree);
  if (!config.vpSubject) omitInternalSubjects(tree,builder.root);
  expandHeads(tree,builder);
  let top=builder.root;
  while (placeholderCategory.test(top.label) && !top.role && top.children.length===1 && top.children[0].children.length) top=top.children[0];
  return builder.flatten(top);
}

// Removing POS nodes and punctuation is independent of the language's
// grammar. Keep lexical IDs and collapse only redundant phrase chains.
function simplified(tree:TreeDiagram) {
  const {root,flatten}=projectionBuilder(tree);
  function simplify(node:Branch):Branch {
    if (!node.children.length) return node;
    const children=node.children.filter(n=>!isPunctuation(n.label)).map(simplify);
    if (!children.length) return node;
    if (children.length===1 && (children[0].children.length || !/^(?:S|SQ|SBARQ?|FRAG|[a-zA-Z]+P)$/u.test(node.label)))
      return children[0];
    return {...node,children};
  }
  return {...tree,...flatten(simplify(root))};
}

// Only assistant graphs use canonical numeric coindices. Keep the author's
// spelling for manual bracket input. Resolve every gap before projection,
// so letter and Penn chains also survive conversion to lower copies.
function restoreAssistantChains(tree:TreeDiagram) {
  if (tree.nodes.some(n=>/_[1-9]/u.test(n.label))) restoreWrittenMovements(tree);
  indexWrittenPairs(tree,writtenPairs(tree));
}

export function conformGeneration(tree:TreeDiagram, config:TreeTheory, persist:boolean) {
  if (tree.kind==='dependency') {
    const problem=analysisIssue(tree,config);
    if (problem) throw new PlanError('TREE_ORDER',problem);
    return tree;
  }
  if (tree.nodes.some(n=>n.order!==undefined)) throw new PlanError('TREE_RULE','Only dependency tokens use order.');
  if (config.mode==='morphology') {
    const root=tree.nodes.find(n=>n.id===tree.root)!;
    if ((root.morph?.form ?? root.label).normalize('NFC')!==tree.analysis!.original.normalize('NFC')) throw Error('TREE_YIELD');
  }
  if (config.mode==='syntax') restoreAssistantChains(tree);
  checkGeneratedWords(tree);

  if (tree.form==='ast') tree=simplified(tree);
  if (config.mode==='syntax' && tree.form!=='ccg' && tree.form!=='feature' && tree.form!=='ast' && tree.nodes.some(n=>isTraceLabel(n.label))) {
    // Resolve a lexical index on an XP before spelling its copies, including
    // when the model supplied a complete projection that needs no rebuild.
    tree=anchorMovements(tree);
    realizeMovement(tree,config,tree.analysis?.original);
  }
  const problem=analysisIssue(tree,config);
  if (!problem) return tree;
  if (tree.form==='feature' || tree.form==='ccg' || tree.form==='ast') throw new PlanError('TREE_RULE',problem);
  // Preserve a correct finished analysis. For neutral or partial analyses
  // try the same reversible projection as the theory panel, then inspect it
  // again. A successful graph conversion alone does not prove conformance.
  const base={...tree,...(config.mode==='syntax' && projectionSource(tree,config)),form:config.mode==='syntax' ? 'constituency' as const : undefined,
    analysis:{...tree.analysis!,theory:undefined}};
  let projected:TreeDiagram;
  try { projected=convertTheory(base,config,persist); }
  catch (error) {
    if (error instanceof Error && error.message==='TREE_RULE') throw new PlanError('TREE_RULE',problem);
    throw error;
  }
  const remaining=analysisIssue(projected,config);
  if (remaining) {
    const detail=remaining.replace(/^Node \w+ — /u,'');
    throw new PlanError('TREE_RULE',problem.endsWith(detail) ? problem : problem+' '+detail);
  }
  return projected;
}
