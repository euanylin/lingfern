import type { TreeDiagram } from '../../shared/tree-diagram';
import { defaultTreeStyle, initialDisplay } from '../../shared/tree-theory';
import { syntaxProjection } from '../../shared/theory-view';
import { generatePhrases } from '../../shared/tree-phrases';
import { labelLines, multiwordLine } from '../../shared/tree-render';
import { visibleMovements } from '../../shared/tree-routing';

// Ask the renderer about possible marks, including ones currently switched
// off. A projected tree may hide either endpoint or remove whole categories.
export function treeStyleOptions(tree:TreeDiagram, generated:boolean) {
  const {view,canNumber} = syntaxProjection(tree,generated);
  const display = tree.analysis?.display ?? initialDisplay;
  const style = display.style ?? defaultTreeStyle;
  const nodes = new Map(view.nodes.map(node=>[node.id,node]));
  const leaves = view.nodes.filter(node=>!node.children.length && node.id !== view.root);
  const multiword = (node:TreeDiagram['nodes'][number])=>multiwordLine(labelLines(node.label)[0]);
  let triangles = leaves.some(multiword);
  let phrases = false;
  if (generated || tree.phraseSource) {
    // Both switches fold simple automatic phrases. The grouping switch can
    // also fold a run of words beside a modifier, even with triangles on.
    const changes = (triangles:boolean, phrases:boolean) => {
      const next = generatePhrases({...tree,analysis:{...tree.analysis!,display:{
        ...display,style:{...style,triangles,phrases},
      }}});
      return next.nodes.length !== tree.nodes.length;
    };
    const fold = !style.triangles && !style.phrases && changes(true,false);
    triangles ||= fold;
    phrases = fold || changes(style.triangles,!style.phrases);
  }
  return {
    arrows:visibleMovements(tree,nodes,generated).length > 0,
    color:view.nodes.length > 0,
    numbering:canNumber,
    triangles,
    terminals:leaves.some(node=>!style.triangles || !multiword(node)),
    phrases,
  };
}
