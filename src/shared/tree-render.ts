import { displaySyntax, addMovementArrows } from './theory-view';
import { concatBytes, treePdfFonts, unicodeHex, type FallbackGlyph, type TreePdfFont } from './tree-pdf-font';
import { tidyTreeLayout, type TidyInput } from './tidy-tree';
import { orderedDependencyNodes, type TreeDiagram } from './tree-diagram';

const nodeHeight = 44;
const gapX = 16;
const gapY = 28;
const pad = 20;

type TreePoint = { x: number; y: number };
export type TreeLayout = {
  width: number;
  height: number;
  nodes: { id: string; label: string; x: number; y: number; width: number; height: number }[];
  edges: { x1: number; y1: number; x2: number; y2: number; label?: string; bend?: number; level?: number; arrow?: boolean }[];
};

const round = (value: number) => Math.round(value * 100) / 100;

export function treeEdgeLabelPoint(edge: TreeLayout['edges'][number]): TreePoint {
  return {
    x: round((edge.x1 + edge.x2) / 2),
    y: round(edge.bend ? Math.min(edge.y1, edge.y2) - edge.bend * .72 : (edge.y1 + edge.y2) / 2),
  };
}

export function labelLines(label: string) {
  // Free-form morphology notes can also contain newlines or XML control characters.
  label = label.replace(/[\r\n]+/g, '|').replace(/[^\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, ' ');
  const lines = label.split('|').map(line => line.trim()).filter(Boolean);
  return lines.length > 1 ? lines : [label];
}

// Fixed ASCII advances keep server and browser layouts aligned.
const textWidths = [4, 6, 9, 11, 11, 16, 12, 5, 7, 7, 8, 11, 5, 8, 5, 5, 11, 8, 10, 11, 11, 11, 11, 10, 11, 11, 5, 5, 11, 11, 11, 9, 15, 12, 11, 12, 12, 10, 10, 12, 12, 5, 9, 11, 10, 14, 12, 13, 11, 13, 11, 11, 11, 12, 11, 16, 12, 11, 11, 7, 5, 7, 11, 10, 8, 9, 10, 9, 10, 10, 7, 10, 10, 10, 5, 5, 10, 5, 15, 10, 10, 10, 10, 7, 9, 7, 10, 9, 13, 9, 9, 9, 7, 5, 7, 11];

export function estimateLabelWidth(label: string) {
  let widest = 0;
  for (const line of labelLines(label)) {
    let width = 0;
    for (const char of line.trim()) {
      const code = char.codePointAt(0) ?? 0;
      width += code >= 32 && code <= 126 ? textWidths[code - 32] : 16;
    }
    widest = Math.max(widest, width);
  }
  return Math.max(nodeHeight, widest + 32);
}

// Leave room for long relation names at the page edges and between siblings.
// A pipe in a relation is literal, unlike the row separator in a node.
export function relationWidth(role?: string) {
  return role ? Math.ceil(estimateLabelWidth(role.replaceAll('|', 'I')) * .75) : 0;
}

function rowHeight(count: number, compact = false) {
  return compact ? count * 18 + 6 : count === 1 ? nodeHeight : count * 18 + 16;
}

export function layoutTree(diagram: TreeDiagram, measure: (label: string) => number = estimateLabelWidth, compact = false): TreeLayout {
  if (diagram.kind === 'dependency') return layoutDependency(diagram, measure);
  const source = diagram;
  diagram = displaySyntax(source);
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const build = (id: string): TidyInput => {
    const node = byId.get(id)!;
    const lines = labelLines(node.label);
    return {
      id,
      width: Math.max(nodeHeight, relationWidth(node.role), ...lines.map(measure)),
      height: rowHeight(lines.length, compact),
      children: node.children.map(build),
    };
  };
  const { placed, bounds } = tidyTreeLayout(build(diagram.root), compact ? 8 : gapX, compact ? 18 : gapY);
  const dx = pad - bounds.left, dy = pad - bounds.top;
  const nodes: TreeLayout['nodes'] = diagram.nodes.map(node => {
    const { x, y, width, height } = placed.get(node.id)!;
    return {
      id: node.id,
      label: node.label,
      x: round(x + dx),
      y: round(y + dy),
      width,
      height,
    };
  });
  const byLayout = new Map(nodes.map(node => [node.id, node]));
  const edges: TreeLayout['edges'] = diagram.nodes.flatMap(node => node.children.map(childId => {
    const parent = byLayout.get(node.id)!, child = byLayout.get(childId)!, linked = byId.get(childId)!;
    return { x1: round(parent.x + parent.width / 2), y1: round(parent.y + parent.height), x2: round(child.x + child.width / 2), y2: round(child.y), ...(linked.role ? { label: linked.role } : {}) };
  }));
  return addMovementArrows({ width: Math.ceil(bounds.right + dx + pad), height: Math.ceil(bounds.bottom + dy + pad), nodes, edges },source);
}

// Dependency arcs follow displaCy: one level per distinct span, so longer arcs sit higher.
function layoutDependency(diagram: TreeDiagram, measure: (label: string) => number): TreeLayout {
  const ordered = orderedDependencyNodes(diagram);
  const index = new Map(ordered.map((node, position) => [node.id, position]));
  const widths = ordered.map(node => Math.max(nodeHeight, measure(node.label)));
  const arcs = diagram.nodes.flatMap(node => node.children.map(childId => {
    const head = index.get(node.id)!, dependent = index.get(childId)!;
    const role = ordered[dependent].role;
    // An arc's label is centred between two words. Reserve space at both ends.
    const width = relationWidth(role);
    widths[head] = Math.max(widths[head], width);
    widths[dependent] = Math.max(widths[dependent], width);
    return { head, dependent, role };
  }));
  const height = Math.max(nodeHeight, ...ordered.map(node => rowHeight(labelLines(node.label).length)));
  const centers: number[] = [];
  let cursor = pad;
  ordered.forEach((_, position) => { centers.push(cursor + widths[position] / 2); cursor += widths[position] + gapX; });
  const spans = [...new Set(arcs.map(arc => Math.abs(arc.dependent - arc.head)))].sort((left, right) => left - right);
  const levels = new Map(spans.map((span, index) => [span, index + 1]));
  const step = 20, base = 12;
  const top = Math.max(nodeHeight, pad + (spans.length + 1) * step);
  const nodes = ordered.map((node, position) => ({ id: node.id, label: node.label, x: round(centers[position] - widths[position] / 2), y: top, width: widths[position], height }));
  const edges = arcs.map(arc => {
    const level = levels.get(Math.abs(arc.dependent - arc.head))!;
    return {
      x1: round(centers[arc.head]), y1: top,
      x2: round(centers[arc.dependent]), y2: top,
      bend: base + level * step,
      level,
      arrow: true,
      ...(arc.role ? { label: arc.role } : {}),
    };
  });
  return { width: Math.ceil(cursor - gapX + pad), height: top + height + pad, nodes, edges };
}

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

// Helvetica-Bold advances for U+0020 through U+007E, in thousandths of an em.
const helveticaBold = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

function pdfLiteral(value: string) {
  return `(${value.replace(/[\\()]/g, char => `\\${char}`)})`;
}

export function treePdf(layout: TreeLayout, font?: TreePdfFont, fallback?: (text: string) => FallbackGlyph) {
  if (layout.width < 1 || layout.height < 1) throw new Error('TREE_EXPORT');
  const fonts = font && treePdfFonts(font, fallback);
  const fontSize = 16;
  // Fit all drawing operations within the 14,400-point page limit.
  const scale = Math.min(1, 14400 / Math.max(layout.width, layout.height));
  const pageWidth = Math.min(14400, Math.ceil(layout.width * scale));
  const pageHeight = Math.min(14400, Math.ceil(layout.height * scale));
  const flip = layout.height;
  const drawing = [`q`, ...(scale < 1 ? [`${scale} 0 0 ${scale} 0 0 cm`] : []), `1 1 1 rg`, `0 0 ${layout.width} ${layout.height} re`, `f`, `0 0 0 RG`, `1.5 w`, `1 J`];
  for (const edge of layout.edges) {
    const y1 = round(flip - edge.y1), y2 = round(flip - edge.y2);
    if (!edge.bend) { drawing.push(`${edge.x1} ${y1} m`, `${edge.x2} ${y2} l`, `S`); continue; }
    const cx = (edge.x1 + edge.x2) / 2, cy = Math.min(edge.y1, edge.y2) - edge.bend, py = round(flip - cy);
    const c1x = round(edge.x1 + (cx - edge.x1) * 2 / 3), c1y = round(y1 + (py - y1) * 2 / 3);
    const c2x = round(edge.x2 + (cx - edge.x2) * 2 / 3), c2y = round(y2 + (py - y2) * 2 / 3);
    drawing.push(`${edge.x1} ${y1} m`, `${c1x} ${c1y} ${c2x} ${c2y} ${edge.x2} ${y2} c`, `S`);
  }
  const printable = (value: string) => [...value].every(char => { const code = char.charCodeAt(0); return code >= 32 && code <= 126; });
  layout.edges.forEach(edge => {
    if (!edge.arrow) return;
    const [tip, left, right] = treeArrowPoints(edge);
    drawing.push('0 0 0 rg', `${tip.x} ${round(flip - tip.y)} m`, `${left.x} ${round(flip - left.y)} l`,
      `${right.x} ${round(flip - right.y)} l`, 'h', 'f', '0 0 0 RG');
  });
  function drawLabel(lines: string[], x: number, y: number, size: number, available: number, clearBehind = false) {
    for (const [index, line] of lines.entries()) {
      const shaped = fonts?.line(line);
      if (!shaped && !printable(line)) throw new Error('TREE_EXPORT');
      const width = shaped?.width ?? [...line].reduce((sum, char) => sum + helveticaBold[char.charCodeAt(0) - 32], 0);
      // Long runs in the embedded face can be wider than the editor's layout estimate.
      const advance = width * size / 1000;
      const stretch = advance > available ? Math.floor(available * 10000 / advance) / 10000 : 1;
      const left = round(x - advance * stretch / 2);
      const baseline = round(flip - y - (index - (lines.length - 1) / 2) * 18 - size * (font ? font.capHeight / 2000 : 0.25));
      if (clearBehind) drawing.push('1 1 1 rg', `${left - 2} ${baseline - 4} ${round(advance * stretch + 4)} 15 re f`);
      // Readers can discard spaces at font changes. Tag the real text runs as
      // one selection while retaining each font's own Unicode mapping.
      const mixed = shaped && shaped.runs.length > 1;
      if (mixed) drawing.push(`/Span << /ActualText <feff${unicodeHex(line)}> >> BDC`);
      drawing.push('BT', '0 0 0 rg', `${stretch} 0 0 1 ${left} ${baseline} Tm`);
      if (shaped) {
        for (const run of shaped.runs) drawing.push(`/${run.name} ${size} Tf`, `<${run.codes}> Tj`);
      } else drawing.push(`/F1 ${size} Tf`, `${pdfLiteral(line)} Tj`);
      drawing.push('ET');
      if (mixed) drawing.push('EMC');
    }
  }
  for (const edge of layout.edges) {
    if (!edge.label) continue;
    const { x, y } = treeEdgeLabelPoint(edge);
    drawLabel([edge.label], x, y, 12, relationWidth(edge.label), !edge.bend);
  }
  for (const node of layout.nodes) {
    drawLabel(labelLines(node.label), node.x + node.width / 2, node.y + node.height / 2, fontSize, node.width);
  }
  drawing.push('Q');
  const encoded = new TextEncoder();
  const content = encoded.encode(`${drawing.join('\n')}\n`);
  const objects = [
    encoded.encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encoded.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    new Uint8Array(), // Page resources are assigned after collecting the used glyphs.
    concatBytes([encoded.encode(`<< /Length ${content.length} >>\nstream\n`), content, encoded.encode('endstream')]),
  ];
  const resources = fonts?.resources(objects) ?? '/F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objects[2] = encoded.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << /Font << ${resources} >> >> >>`);
  const header = encoded.encode('%PDF-1.4\n');
  let cursor = header.length;
  const offsets: number[] = [];
  const body = objects.map((object, index) => {
    offsets.push(cursor);
    const wrapped = concatBytes([encoded.encode(`${index + 1} 0 obj\n`), object, encoded.encode('\nendobj\n')]);
    cursor += wrapped.length;
    return wrapped;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`), `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${cursor}\n%%EOF`].join('');
  return concatBytes([header, ...body, encoded.encode(xref)]);
}

export function treeArrowPoints(edge: TreeLayout['edges'][number]): [TreePoint, TreePoint, TreePoint] {
  const base = round(edge.y2 + (edge.bend && edge.bend < 0 ? 8 : -8));
  const half = 4.5;
  return [{ x: edge.x2, y: edge.y2 }, { x: round(edge.x2 - half), y: base }, { x: round(edge.x2 + half), y: base }];
}

export function treeArrowPath(edge: TreeLayout['edges'][number]) {
  const [tip, left, right] = treeArrowPoints(edge);
  return `M ${tip.x} ${tip.y} L ${left.x} ${left.y} L ${right.x} ${right.y} Z`;
}

export function treeSvg(layout: TreeLayout, colors: { line: string }, measure?: (line: string, size: number) => number) {
  const fit = (line: string, size: number, width: number) => measure && measure(line, size) > width
    ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : '';
  const mark = (edge: TreeLayout['edges'][number]) => edge.bend
    ? `<path d="M ${edge.x1} ${edge.y1} Q ${round((edge.x1 + edge.x2) / 2)} ${round(Math.min(edge.y1, edge.y2) - edge.bend)} ${edge.x2} ${edge.y2}" fill="none" stroke="${escapeXml(colors.line)}" stroke-width="1.5"/>`
    : `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${escapeXml(colors.line)}" stroke-width="1.5"/>`;
  const arrows = layout.edges.filter(edge => edge.arrow)
    .map(edge => `<path d="${treeArrowPath(edge)}" fill="#000" stroke="none"/>`).join('');
  const lines = layout.edges.map(mark).join('');
  const relations = layout.edges.filter(edge => edge.label).map(edge => {
    const { x, y } = treeEdgeLabelPoint(edge);
    return `<text x="${x}" y="${y}" fill="#000" font-family="system-ui,sans-serif" font-size="12" font-weight="600" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round"${fit(edge.label!, 12, relationWidth(edge.label))}>${escapeXml(edge.label!)}</text>`;
  }).join('');
  const labels = layout.nodes.map(node => {
    const x = round(node.x + node.width / 2), y = round(node.y + node.height / 2), lines = labelLines(node.label);
    const open = `<text x="${x}" y="${y}" fill="#000" font-family="system-ui,sans-serif" font-size="16" font-weight="600" text-anchor="middle" dominant-baseline="central"`;
    if (lines.length === 1) return `${open}${fit(lines[0], 16, node.width)}>${escapeXml(lines[0])}</text>`;
    const start = y - (lines.length - 1) * 9;
    return `${open}>${lines.map((line, index) => `<tspan x="${x}" y="${round(start + index * 18)}"${fit(line, 16, node.width)}>${escapeXml(line)}</tspan>`).join('')}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">${lines}${arrows}${relations}${labels}</svg>`;
}
