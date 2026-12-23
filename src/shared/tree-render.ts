import { displaySyntax, labelScript } from './theory-view';
import { morphologyLanguage } from './morphology-view';
import { defaultTreeStyle, type TreeStyle } from './tree-theory';
import { planMovements, movementLayout, addMovementArrows, arrowHeadLength, branchSpacing, triangleGap, type MovementRoute } from './tree-routing';
import { concatBytes, treePdfFonts, unicodeHex, type FallbackGlyph, type TreePdfFont } from './tree-pdf-font';
import { dependencyLayout, dependencyStroke } from './tree-dependency-layout';
import { tidyTreeLayout, type TidyInput } from './tidy-tree';
import { orderedDependencyNodes, type TreeDiagram } from './tree-diagram';

const nodeHeight = 44;
const gapX = 16;
const gapY = 28;
const pad = 20;
const roleHeight = 24;

export type TreePoint = { x: number; y: number };
export type TreeLayout = {
  width: number;
  height: number;
  style?: TreeStyle;
  morphologyLanguage?: string;
  nodes: { id: string; label: string; x: number; y: number; width: number; height: number;
    script?: ReturnType<typeof labelScript>; tone?: 'category' | 'word' }[];
  edges: { x1: number; y1: number; x2: number; y2: number; label?: string; labelPoint?: TreePoint;
    gaps?: number[]; bend?: number; level?: number; arrow?: boolean; movement?: MovementRoute; triangle?: number }[];
};

export const treeInk = { category: '#245693', word: '#a33532', arrow: '#823899' };
type Tone = TreeLayout['nodes'][number]['tone'];

// The print equivalent of the light-mode relative HSL in structure.css.
// Inverting the normalized channel positions rotates hue by 180 degrees.
function complementaryInk(hex: string) {
  const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const low = Math.min(...rgb), high = Math.max(...rgb);
  return '#' + rgb.map((channel,i) => {
    const position = (high + low - 2 * channel) / (high - low || 1);
    const value = 255 * .26 * (1 + .92 * position);
    return Math.round(i === 1 ? value * .56 : value).toString(16).padStart(2,'0');
  }).join('');
}
export const scriptInk = { category: complementaryInk(treeInk.category), word: complementaryInk(treeInk.word) };

// Unicode indices and zero-level heads are already typeset. Preserve their
// glyphs, including a separate movement index after a lexical subscript.
export function scriptParts(value: string) {
  return value.split(/(_?[₀-₉]+|[⁰¹²³⁴-⁹]+)/u).map((text,i) => ({text,script:i%2 === 1})).filter(part=>part.text);
}

export function labelInk(value: string, tone: Tone, script = false) {
  if (!tone) return [{text:value,color:'#000000'}];
  if (script) return [{text:value,color:scriptInk[tone]}];
  return scriptParts(value).map(part => ({text:part.text,color:(part.script ? scriptInk : treeInk)[tone]}));
}
export const treeFamily = (style?: TreeStyle) => style && style.font !== 'sans-serif' ? style.font : 'system-ui,sans-serif';
export const linePitch = (style?: TreeStyle) => Math.round((style?.size ?? 16) * 1.125);

const round = (value: number) => Math.round(value * 100) / 100;

export function treeEdgeLabelPoint(edge: TreeLayout['edges'][number]): TreePoint {
  return edge.labelPoint ?? { x: round((edge.x1 + edge.x2) / 2), y: round((edge.y1 + edge.y2) / 2) };
}

export function labelLines(label: string) {
  // Free-form morphology notes can also contain newlines or XML control characters.
  label = label.replace(/[\r\n]+/g, '|').replace(/[^\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, ' ');
  // A literal bar can itself be the word in a word|category label.
  // Split after that word, keeping ordinary multiline labels intact.
  if (/^\|{2,}[^|]+$/u.test(label)) {
    const separator = label.lastIndexOf('|');
    return [label.slice(0, separator), label.slice(separator + 1).trim()];
  }
  const lines = label.split('|').map(line => line.trim()).filter(Boolean);
  return lines.length > 1 ? lines : [label];
}

export function multiwordLine(line:string) {
  return /\s/u.test(line);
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

// Reserve space for relation names at edges and between siblings. Only node labels use pipes as
// row separators.
export function relationWidth(role?: string) {
  return role ? Math.ceil(estimateLabelWidth(role.replaceAll('|', 'I')) * .75) : 0;
}

function rowHeight(count: number, compact = false) {
  return compact ? count * 18 + 6 : count === 1 ? nodeHeight : count * 18 + 16;
}

export function layoutTree(diagram: TreeDiagram, measure: (label: string) => number = estimateLabelWidth,
  { compact = false, generated = false }: { compact?: boolean; generated?: boolean } = {}): TreeLayout {
  if (diagram.kind === 'dependency') return layoutDependency(diagram, measure);
  const source = diagram;
  diagram = displaySyntax(source, generated);
  const style = diagram.analysis?.mode === 'syntax' ? diagram.analysis.display?.style : undefined;
  const look = style ?? defaultTreeStyle;
  const ratio = look.size / 16;
  const scripts = new Map<string, ReturnType<typeof labelScript>>();
  const links = planMovements(source, diagram, generated);
  const vertical = Math.round((compact ? 18 : gapY) * look.spacing / 100);
  const gap = triangleGap(vertical);
  const triangleDepth = new Map<string, number>();
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  // A role belongs to the child column. Midpoints of adjacent branches can
  // be much closer together than the labels, particularly in a wide fork.
  const roleDepth = new Map<string, number>();
  const build = (id: string): TidyInput => {
    const node = byId.get(id)!;
    const lines = labelLines(node.label);
    const script = diagram.analysis?.mode !== 'morphology' && labelScript(node.label);
    if (script) scripts.set(id, script);
    const width = Math.max(...lines.map(line => {
      const estimated = measure(line);
      if (!style || style.font === 'sans-serif') return estimated;
      return Math.max(estimated, 32 + [...line].length * 11);
    }));
    const boxWidth = Math.max(nodeHeight, relationWidth(node.role), Math.ceil((width - 32) * ratio) + 32);
    if (look.triangles && !node.children.length && multiwordLine(lines[0])) {
      // Leave enough room for a legible base even at compact layer spacing.
      triangleDepth.set(id, Math.max(vertical, Math.min(2 * vertical, Math.round((boxWidth - 16) / 6 + 2 * gap))));
    }
    if (node.id !== diagram.root && node.role && (node.children.length || look.terminals || triangleDepth.has(id))) roleDepth.set(id, roleHeight);
    return {
      id, width: boxWidth,
      height: Math.max(rowHeight(lines.length, compact), lines.length * linePitch(style) + (compact ? 6 : 16)),
      children: node.children.map(build),
    };
  };
  const root = build(diagram.root);
  const horizontal = compact ? 8 : gapX;
  const tidy = !links.length && !roleDepth.size && look.align === 'top' && !look.triangles
    ? tidyTreeLayout(root, horizontal, vertical) : undefined;
  // Check wide fans for sibling clearance even when straight lines have no arrowheads.
  const crowded = tidy && diagram.nodes.some(node => {
    if (node.children.length < 3) return false;
    if (branchSpacing(node.children.length, vertical) > vertical) return true;
    const parent = tidy.placed.get(node.id)!;
    const center = parent.x + parent.width / 2;
    return node.children.some(id => {
      const child = tidy.placed.get(id)!;
      const run = Math.abs(center - child.x - child.width / 2);
      return run * 2 > vertical * (child.width / 2 + horizontal - 4);
    });
  });
  const bands = !tidy || crowded ? movementLayout(root, links, horizontal, vertical, look.align, triangleDepth, roleDepth) : undefined;
  const { placed, bounds } = bands ?? tidy!;
  const dx = pad - bounds.left, dy = pad - bounds.top;
  const nodes: TreeLayout['nodes'] = diagram.nodes.map(node => {
    const { x, y, width, height } = placed.get(node.id)!;
    return {
      id: node.id,
      label: node.label,
      ...(scripts.has(node.id) && { script: scripts.get(node.id) }),
      ...(look.color && { tone: node.children.length ? 'category' as const : 'word' as const }),
      x: round(x + dx),
      y: round(y + dy),
      width,
      height,
    };
  });
  const byLayout = new Map(nodes.map(node => [node.id, node]));
  const edges: TreeLayout['edges'] = [];
  const labels: { x: number; y: number; width: number; height: number }[] = [];
  for (const node of diagram.nodes) {
    const parent = byLayout.get(node.id)!;
    const x1 = round(parent.x + parent.width / 2), bottom = round(parent.y + parent.height);
    const fork = node.children.length > 1 || triangleDepth.has(node.children[0]);
    const y1 = bottom + (fork ? bands?.stems.get(node.id) ?? 0 : 0);
    if (y1 > bottom && node.children.some(id => look.terminals || byId.get(id)!.children.length || triangleDepth.has(id)))
      edges.push({ x1, y1: bottom, x2: x1, y2: y1 });
    for (const childId of node.children) {
      const child = byLayout.get(childId)!, linked = byId.get(childId)!;
      const x2 = round(child.x + child.width / 2);
      const depth = triangleDepth.get(childId);
      if (!depth && !linked.children.length && !look.terminals) continue;
      const direct = !!depth && node.children.length === 1;
      const inset = linked.role ? roleHeight : 0;
      const end = !depth ? child.y : direct ? y1 + inset + gap : round(child.y - depth + gap);
      const role = linked.role ? { label: linked.role, labelPoint: { x: x2, y: end - inset / 2 } } : {};
      if (linked.role) labels.push({ x: child.x, y: end - inset, width: child.width, height: inset });
      if (!direct) edges.push({ x1, y1, x2, y2: end - inset, ...role });
      // A sole phrase connects directly to its parent, even with aligned leaves.
      if (depth) edges.push({ x1: x2, y1: end, x2, y2: round(child.y - gap), triangle: child.width / 2 - 8, ...(direct && role) });
    }
  }
  const language = morphologyLanguage(source);
  const layout = { ...(language && { morphologyLanguage: language }), width: Math.ceil(bounds.right + dx + pad), height: Math.ceil(bounds.bottom + dy + pad), nodes, edges, ...(style && {style}) };
  return bands ? addMovementArrows(layout, bands, dx, dy, labels) : layout;
}

function layoutDependency(diagram: TreeDiagram, measure: (label: string) => number): TreeLayout {
  const ordered = orderedDependencyNodes(diagram);
  const index = new Map(ordered.map((node, position) => [node.id, position]));
  const words = ordered.map(node => Math.max(nodeHeight, measure(node.label)));
  const arcs = diagram.nodes.flatMap(node => node.children.map(childId => {
    const head = index.get(node.id)!, dependent = index.get(childId)!;
    const role = ordered[dependent].role;
    return { head, dependent, role, labelWidth: relationWidth(role) };
  }));
  const { widths, centers, top, width, edges } = dependencyLayout(words, arcs, gapX, pad);
  const height = Math.max(nodeHeight, ...ordered.map(node => rowHeight(labelLines(node.label).length)));
  const nodes = ordered.map((node, position) => ({ id: node.id, label: node.label, x: round(centers[position] - widths[position] / 2), y: top, width: widths[position], height }));
  return { width, height: top + height + pad, nodes, edges };
}

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

// Helvetica-Bold advances for U+0020 through U+007E, in thousandths of an em.
const helveticaBold = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

function pdfLiteral(value: string) {
  return `(${value.replace(/[\\()]/g, char => `\\${char}`)})`;
}

// Keep the two runs separate so scripts remain real text in PDF and SVG.
export function scriptRuns(node:TreeLayout['nodes'][number], size:number) {
  const script = node.script!;
  const x = node.x + node.width / 2, y = node.y + node.height / 2;
  // A prime is a narrow mark. Counting it as a full em detaches the index in T′₁.
  const base = (estimateLabelWidth(script.base.replaceAll('′', "'")) - 32) * size / 16;
  const small = (estimateLabelWidth(script.text) - 32) * size / 24;
  return [
    { text:script.base, size, x:x-small/2, y, width:base, script:false },
    { text:script.text, size:round(size * .7), x:x+base/2, y:round(y+size*(script.upper ? -.35 : .25)), width:small, script:true },
  ];
}

// Share line geometry, arrowheads and script placement with the package-free
// rendering used inside a macOS text service.
export function treePdfDrawing(layout: TreeLayout, fonts?: ReturnType<typeof treePdfFonts>, capHeight = 500,
  paint?: (line: string, x: number, y: number, size: number, available: number, color: string, clear: boolean) => string) {
  const fontSize = layout.style?.size ?? 16;
  const pdfColor = (color?:string) => color ? [1,3,5].map(i=>round(parseInt(color.slice(i,i+2),16)/255)).join(' ') : '0 0 0';
  // Fit all drawing operations within the 14,400-point page limit.
  const scale = Math.min(1, 14400 / Math.max(layout.width, layout.height));
  const pageWidth = Math.min(14400, Math.ceil(layout.width * scale));
  const pageHeight = Math.min(14400, Math.ceil(layout.height * scale));
  const flip = layout.height;
  const drawing = [`q`, ...(scale < 1 ? [`${scale} 0 0 ${scale} 0 0 cm`] : []), `1 1 1 rg`, `0 0 ${layout.width} ${layout.height} re`, `f`, `0 0 0 RG`, `1.5 w`, `1 J`, `1 j`];
  for (const edge of layout.edges) {
    let previous: TreePoint | undefined;
    if (edge.movement && layout.style?.color) drawing.push(pdfColor(treeInk.arrow) + ' RG');
    for (const step of treeStroke(edge)) {
      const x = step.x, y = round(flip - step.y);
      if (step.control && previous) {
        const cx = step.control.x, cy = flip - step.control.y;
        const c1x = round(previous.x + (cx - previous.x) * 2 / 3), c1y = round(previous.y + (cy - previous.y) * 2 / 3);
        const c2x = round(x + (cx - x) * 2 / 3), c2y = round(y + (cy - y) * 2 / 3);
        drawing.push([c1x, c1y, c2x, c2y, x, y, 'c'].join(' '));
      } else drawing.push(x + ' ' + y + (step.move ? ' m' : ' l'));
      previous = { x, y };
    }
    drawing.push('S');
  }
  const printable = (value: string) => [...value].every(char => { const code = char.charCodeAt(0); return code >= 32 && code <= 126; });
  layout.edges.forEach(edge => {
    if (!edge.arrow) return;
    for (const [tip, left, right] of treeArrowHeads(edge))
      drawing.push(pdfColor(layout.style?.color ? treeInk.arrow : undefined) + ' rg', `${tip.x} ${round(flip - tip.y)} m`, `${left.x} ${round(flip - left.y)} l`,
      `${right.x} ${round(flip - right.y)} l`, 'h', 'f', '0 0 0 RG');
  });
  function drawLabel(lines: string[], x: number, y: number, size: number, available: number, clearBehind = false, tone?: Tone, script = false) {
    for (const [index, line] of lines.entries()) {
      const parts = labelInk(line,tone,script);
      if (paint) {
        drawing.push(paint(line, x, flip - y - (index - (lines.length - 1) / 2) * linePitch(layout.style), size,
          available, pdfColor(parts[0].color), clearBehind));
        continue;
      }
      const shaped = fonts && parts.map(part => fonts.line(part.text));
      if (!shaped && !printable(line)) throw new Error('TREE_EXPORT');
      const width = shaped?.reduce((sum,part)=>sum+part.width,0) ?? [...line].reduce((sum, char) => sum + helveticaBold[char.charCodeAt(0) - 32], 0);
      // Long runs in the embedded face can be wider than the editor's layout estimate.
      const advance = width * size / 1000;
      const stretch = advance > available ? Math.floor(available * 10000 / advance) / 10000 : 1;
      const left = round(x - advance * stretch / 2);
      const baseline = round(flip - y - (index - (lines.length - 1) / 2) * linePitch(layout.style) - size * (capHeight / 2000));
      if (clearBehind) drawing.push('1 1 1 rg', `${left - 2} ${baseline - 4} ${round(advance * stretch + 4)} 15 re f`);
      // Readers can discard spaces at font changes. Tag the real text runs as
      // one selection while retaining each font's own Unicode mapping.
      const mixed = shaped && (shaped.length > 1 || shaped[0].runs.length > 1);
      if (mixed) drawing.push(`/Span << /ActualText <feff${unicodeHex(line)}> >> BDC`);
      drawing.push('BT', pdfColor(parts[0].color) + ' rg', `${stretch} 0 0 1 ${left} ${baseline} Tm`);
      if (shaped) {
        for (const [i,part] of shaped.entries()) {
          if (i) drawing.push(pdfColor(parts[i].color) + ' rg');
          for (const run of part.runs) drawing.push(`/${run.name} ${size} Tf`, `<${run.codes}> Tj`);
        }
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
    if (node.script) {
      for (const run of scriptRuns(node,fontSize)) drawLabel([run.text],run.x,run.y,run.size,run.width,false,node.tone,run.script);
    } else drawLabel(labelLines(node.label), node.x + node.width / 2, node.y + node.height / 2, fontSize, node.width,false,node.tone);
  }
  drawing.push('Q');
  return { drawing, pageWidth, pageHeight };
}

export function treePdf(layout: TreeLayout, font?: TreePdfFont, fallback?: (text: string) => FallbackGlyph) {
  if (layout.width < 1 || layout.height < 1) throw new Error('TREE_EXPORT');
  const fonts = font && treePdfFonts(font, fallback, layout.morphologyLanguage);
  const { drawing, pageWidth, pageHeight } = treePdfDrawing(layout, fonts, font?.capHeight);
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

type StrokeStep = TreePoint & { move?: boolean; control?: TreePoint };

// Both browser previews and the graphic exports share corners and gaps.
export function treeStroke(edge: TreeLayout['edges'][number]): StrokeStep[] {
  const result: StrokeStep[] = [{ x: edge.x1, y: edge.y1, move: true }];
  if (edge.triangle) return [...result, { x:edge.x2 - edge.triangle, y:edge.y2 },
    { x:edge.x2 + edge.triangle, y:edge.y2 }, { x:edge.x1, y:edge.y1 }];
  if (edge.bend) return dependencyStroke(edge);
  if (edge.movement) return edge.movement.sections.flatMap(roundedStroke);
  return [...result, { x: edge.x2, y: edge.y2 }];
}

function roundedStroke(points: TreePoint[]): StrokeStep[] {
  const result: StrokeStep[] = [{ ...points[0], move: true }];
  for (let i = 1; i < points.length - 1; i++) {
    const before = points[i - 1], corner = points[i], after = points[i + 1];
    const radius = Math.min(5, Math.hypot(before.x - corner.x, before.y - corner.y) / 3,
      Math.hypot(after.x - corner.x, after.y - corner.y) / 3);
    const toward = (point: TreePoint) => ({
      x: round(corner.x + Math.sign(point.x - corner.x) * radius),
      y: round(corner.y + Math.sign(point.y - corner.y) * radius),
    });
    result.push(toward(before), { ...toward(after), control: corner });
  }
  result.push(points.at(-1)!);
  return result;
}

export function treeEdgePath(edge: TreeLayout['edges'][number]) {
  return treeStroke(edge).map(({ x, y, move, control }) =>
    (move ? 'M ' : control ? 'Q ' + control.x + ' ' + control.y + ' ' : 'L ') + x + ' ' + y).join(' ');
}

function arrowHead(x: number, y: number, shaft?: TreePoint): [TreePoint, TreePoint, TreePoint] {
  // Dependency arcs approach from above. Each movement tip follows
  // its own terminal stroke, including on a two-headed manual link.
  const dx = shaft ? shaft.x - x : 0, dy = shaft ? shaft.y - y : -1;
  const length = Math.hypot(dx,dy);
  const u = dx / length, v = dy / length;
  const corner = (half:number) => ({
    x: round(x + u * arrowHeadLength - v * half),
    y: round(y + v * arrowHeadLength + u * half),
  });
  const half = shaft ? 4 : -4.5;
  return [{ x, y }, corner(half), corner(-half)];
}

export function treeArrowPoints(edge: TreeLayout['edges'][number]) {
  return arrowHead(edge.x2, edge.y2, edge.movement?.points.at(-2));
}

export function treeArrowHeads(edge: TreeLayout['edges'][number]) {
  const heads = [treeArrowPoints(edge)];
  if (edge.movement?.both) heads.push(arrowHead(edge.x1, edge.y1, edge.movement.points[1]));
  return heads;
}

export function treeArrowPath(edge: TreeLayout['edges'][number]) {
  return treeArrowHeads(edge).map(([tip,left,right]) =>
    'M ' + tip.x + ' ' + tip.y + ' L ' + left.x + ' ' + left.y + ' L ' + right.x + ' ' + right.y + ' Z').join(' ');
}

export function treeSvg(layout: TreeLayout, colors: { line: string }, measure?: (line: string, size: number) => number) {
  const fit = (line: string, size: number, width: number) => measure && measure(line, size) > width
    ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : '';
  const mark = (edge: TreeLayout['edges'][number]) => edge.bend || edge.movement || edge.triangle
    ? `<path d="${treeEdgePath(edge)}" fill="none" stroke-linejoin="round" stroke="${edge.movement && layout.style?.color ? treeInk.arrow : escapeXml(colors.line)}" stroke-width="1.5"/>`
    : `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${escapeXml(colors.line)}" stroke-width="1.5"/>`;
  const arrows = layout.edges.filter(edge => edge.arrow)
    .map(edge => `<path d="${treeArrowPath(edge)}" fill="${layout.style?.color ? treeInk.arrow : '#000'}" stroke="none"/>`).join('');
  const lines = layout.edges.map(mark).join('');
  const relations = layout.edges.filter(edge => edge.label).map(edge => {
    const { x, y } = treeEdgeLabelPoint(edge);
    return `<text x="${x}" y="${y}" fill="#000" font-family="system-ui,sans-serif" font-size="12" font-weight="600" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round"${fit(edge.label!, 12, relationWidth(edge.label))}>${escapeXml(edge.label!)}</text>`;
  }).join('');
  const labels = layout.nodes.map(node => {
    const x = round(node.x + node.width / 2), y = round(node.y + node.height / 2), lines = labelLines(node.label);
    const size = layout.style?.size ?? 16, pitch = linePitch(layout.style);
    const ink = node.tone ? treeInk[node.tone] : '#000';
    const inline = (line:string) => !node.tone ? escapeXml(line) : labelInk(line,node.tone).map(part =>
      part.color === ink ? escapeXml(part.text) : `<tspan fill="${part.color}">${escapeXml(part.text)}</tspan>`).join('');
    const openAt = (x:number,y:number,size:number,color=ink) => `<text x="${x}" y="${y}" fill="${color}" font-family="${treeFamily(layout.style)}" font-size="${size}" font-weight="600" text-anchor="middle" dominant-baseline="central"`;
    if (node.script) return scriptRuns(node,size).map(run => openAt(run.x,run.y,run.size,run.script && node.tone ? scriptInk[node.tone] : ink)
      + fit(run.text,run.size,run.width) + '>' + inline(run.text) + '</text>').join('');
    const open = openAt(x,y,size);
    if (lines.length === 1) return `${open}${fit(lines[0], size, node.width)}>${inline(lines[0])}</text>`;
    const start = y - (lines.length - 1) * pitch / 2;
    return `${open}>${lines.map((line, index) => `<tspan x="${x}" y="${round(start + index * pitch)}"${fit(line, size, node.width)}>${inline(line)}</tspan>`).join('')}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">${lines}${arrows}${relations}${labels}</svg>`;
}
