import type { TreeDiagram } from './tree-diagram';
import { alphabets } from './morphology-routes';

export function morphologyLanguage(tree: TreeDiagram) {
  if (tree.analysis?.mode !== 'morphology') return;
  const code = tree.analysis.language.toLowerCase().split('-')[0];
  return Object.hasOwn(alphabets,code) ? code : undefined;
}

// Bound the width of accumulated features without changing the saved
// analysis, its bracket text, or the labels of the earlier dictionaries.
function featureLines(features?: string) {
  const limit = 22;
  if (!features || features.length <= limit) return features;
  const lines: string[] = [];
  for (const term of features.split(' ')) {
    const line = lines.length - 1;
    if (line < 0 || lines[line].length + 1 + term.length > limit) lines.push(term);
    else lines[line] += ' ' + term;
  }
  return lines.join('|');
}

export const exampleWord = 'ungrammatically';

export function morphologyView(tree: TreeDiagram, detailed: boolean): TreeDiagram {
  if (tree.analysis?.mode !== 'morphology') return tree;
  const code = morphologyLanguage(tree);
  return { ...tree, nodes: tree.nodes.map(node => {
    const m = node.morph;
    if (!m) return node;
    const realization = m.surface && m.surface !== m.form ? (m.form || node.label) + ' → ' + m.surface
      : m.form && m.form !== node.label.replace(/^-|-$/g,'') ? m.form : undefined;
    const links = m.links?.map(link => link.relation + ' → ' + link.target + (link.range ? ' · ' + link.range.replaceAll('|','∣') : ''));
    const features = code ? featureLines(m.features) : m.features;
    const description = detailed ? [m.roles, m.operation, features, m.gloss, m.sources, realization, ...links ?? [], m.note]
      : [m.operation, m.operation && features, tree.analysis?.theory?.framework==='distributed' && node.id===tree.root && m.surface];
    let label = [node.label, m.pos, ...description].filter(Boolean).join('|');
    // An isolated dependent vowel sign needs a base to render. Supply one
    // only on the canvas and in print, including surface forms in details.
    if (code === 'hi' || code === 'ta') {
      label = label.replace(/(^|[\s|=-])(?=[\p{Script_Extensions=Devanagari}\p{Script=Tamil}])(?=\p{M})/gu,'$1◌');
    }
    return { ...node, label };
  }) };
}
