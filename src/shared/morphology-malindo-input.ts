import { realizations } from './morphology-malindo-forms';
import type { TreeDiagram } from './tree-diagram';

// The tree has one exponent attached around a single base. A "+" input
// spells its two halves on opposite sides of that base. Expand only the
// matching view, never the diagram returned to the editor.
export function segmentView(tree:TreeDiagram):TreeDiagram {
  const nodes=tree.nodes.map(n=>({...n,morph:{...n.morph,form:n.morph?.form?.toLowerCase()}}));
  const byId=new Map(nodes.map(node=>[node.id,node]));
  for(const node of nodes){
    if(node.morph.operation!=='circumfixation')continue;
    const [base,exponent]=node.children;
    const pair=byId.get(exponent)!.morph;
    const [left,right]=pair.form!.split('-…-');
    const [prefix,suffix]=(pair.surface??pair.form!).split('-…-');
    const tail='s'+node.id;
    nodes.push({id:tail,label:'-'+right,children:[],morph:{form:right,roles:'suffix',surface:suffix}});
    byId.get(exponent)!.morph={form:left,roles:'prefix',surface:prefix};
    node.children=[exponent,base,tail];
  }
  return {...tree,nodes};
}

export function* segmentForms(tokens:string[]) {
  if(tokens.length<2 || tokens.length>12)return;
  for(let i=1;i<tokens.length;i++){
    if(tokens[i]===tokens[i-1])yield tokens.slice(0,i).join('')+'-'+tokens.slice(i).join('');
  }
  const [prefix,...rest]=tokens;
  // Accept the nasal family name or its surface form. The subsequent
  // boundary check rejects a mismatched allomorph such as mem- + tulis.
  const mark=/^me(?:m|ng|ny|n|nge)$/.test(prefix)?'meN-':
    /^pe(?:m|ng|ny|n|nge)$/.test(prefix)?'peN-':
    /^(?:ber|ter|per|pe)$/.test(prefix)?prefix+'-':undefined;
  if(!mark)return;
  const bases=new Set([rest.join('')]);
  if(rest.length>1 && rest[0]===rest[1])bases.add(rest[0]+'-'+rest.slice(1).join(''));
  for(const base of bases){
    for(const {word} of realizations(base,mark))yield word;
  }
}
