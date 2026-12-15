import type { TreeDiagram } from './tree-diagram';

export function morphologyView(tree: TreeDiagram, detailed: boolean): TreeDiagram {
  if (tree.analysis?.mode !== 'morphology') return tree;
  return { ...tree, nodes: tree.nodes.map(node => {
    const m = node.morph;
    if (!m) return node;
    const realization = m.surface && m.surface !== m.form ? (m.form || node.label) + ' → ' + m.surface
      : m.form && m.form !== node.label.replace(/^-|-$/g,'') ? m.form : undefined;
    const links = m.links?.map(link => link.relation + ' → ' + link.target + (link.range ? ' · ' + link.range.replaceAll('|','∣') : ''));
    const description = detailed ? [m.roles, m.operation, m.features, m.gloss, m.sources, realization, ...links ?? [], m.note]
      : [m.operation, m.operation && m.features, tree.analysis?.theory?.framework==='distributed' && node.id===tree.root && m.surface];
    return { ...node, label: [node.label, m.pos, ...description].filter(Boolean).join('|') };
  }) };
}
