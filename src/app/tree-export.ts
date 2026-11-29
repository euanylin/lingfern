import { labelLines, treeArrowPoints, treeEdgeLabelPoint, treePdf, treeSvg, type TreeLayout, type TreePdfLabel } from '../shared/tree-render';

export const exportFormats = [['svg', 'SVG'], ['png', 'PNG'], ['webp', 'WebP'], ['jpeg', 'JPEG'], ['pdf', 'PDF']] as const;
export type ExportFormat = typeof exportFormats[number][0];
export const exportExtension: Record<ExportFormat, string> = { svg: 'svg', png: 'png', webp: 'webp', jpeg: 'jpg', pdf: 'pdf' };

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function safeColor(value: string, fallback: string) {
  return /^(?:rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)|rgba\(\d{1,3}, \d{1,3}, \d{1,3}, (?:0|1|0?\.\d+)\)|#[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

function labelBitmap(label: string): TreePdfLabel {
  const rows = labelLines(label);
  if (rows.every(line => [...line].every(char => { const code = char.charCodeAt(0); return code >= 32 && code <= 126; }))) return null;
  const canvas = document.createElement('canvas');
  const scale = 2;
  const font = '600 16px system-ui, sans-serif';
  const probe = canvas.getContext('2d');
  if (!probe) throw new Error('TREE_EXPORT');
  probe.font = font;
  const cssWidth = Math.max(1, ...rows.map(line => Math.ceil(probe.measureText(line).width)));
  const cssHeight = rows.length === 1 ? 20 : rows.length * 18;
  canvas.width = cssWidth * scale;
  canvas.height = cssHeight * scale;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('TREE_EXPORT');
  context.scale(scale, scale);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, cssWidth, cssHeight);
  context.fillStyle = '#000';
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  rows.forEach((line, index) => context.fillText(line, cssWidth / 2, rows.length === 1 ? cssHeight / 2 : index * 18 + 9));
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const rgb = new Uint8Array(canvas.width * canvas.height * 3);
  for (let index = 0, target = 0; index < pixels.length; index += 4, target += 3) { rgb[target] = pixels[index]; rgb[target + 1] = pixels[index + 1]; rgb[target + 2] = pixels[index + 2]; }
  return { width: canvas.width, height: canvas.height, cssWidth, cssHeight, rgb };
}

function themeColors() {
  const probe = document.createElement('span');
  probe.style.borderColor = 'var(--control)';
  document.body.appendChild(probe);
  const colors = { line: safeColor(getComputedStyle(probe).borderColor, '#7A827A') };
  probe.remove();
  return colors;
}

const rasterBlob = (layout: TreeLayout, background?: string, type = 'image/png', quality?: number) => new Promise<Blob | null>(resolve => {
  const colors = themeColors();
  // Bound both the longest side and the pixel buffer independently.
  const scale = Math.min(2, 16_000 / Math.max(layout.width, layout.height), Math.sqrt(16_000_000 / (layout.width * layout.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(layout.width * scale));
  canvas.height = Math.max(1, Math.floor(layout.height * scale));
  const context = canvas.getContext('2d', { alpha: !background });
  if (!context) { resolve(null); return; }
  context.scale(scale, scale);
  if (background) { context.fillStyle = background; context.fillRect(0, 0, layout.width, layout.height); }
  context.strokeStyle = colors.line;
  context.lineWidth = 1.5;
  for (const edge of layout.edges) {
    context.beginPath();
    if (edge.bend) {
      const cx = (edge.x1 + edge.x2) / 2, cy = Math.min(edge.y1, edge.y2) - edge.bend;
      context.moveTo(edge.x1, edge.y1);
      context.quadraticCurveTo(cx, cy, edge.x2, edge.y2);
    } else { context.moveTo(edge.x1, edge.y1); context.lineTo(edge.x2, edge.y2); }
    context.stroke();
  }
  context.fillStyle = '#000';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '600 12px system-ui, sans-serif';
  for (const edge of layout.edges) {
    if (!edge.label) continue;
    const { x, y } = treeEdgeLabelPoint(edge);
    context.fillText(edge.label, x, y);
  }
  for (const edge of layout.edges) if (edge.arrow) {
    const [tip, left, right] = treeArrowPoints(edge);
    context.beginPath();
    context.moveTo(tip.x, tip.y);
    context.lineTo(left.x, left.y);
    context.lineTo(right.x, right.y);
    context.closePath();
    context.fill();
  }
  context.font = '600 16px system-ui, sans-serif';
  for (const node of layout.nodes) {
    const rows = labelLines(node.label);
    const top = node.y + node.height / 2 - (rows.length - 1) * 9;
    rows.forEach((line, index) => context.fillText(line, node.x + node.width / 2, top + index * 18));
  }
  canvas.toBlob(resolve, type, quality);
});

export async function saveTreeExport(layout: TreeLayout, filename: string, selectedFormat: ExportFormat, stillOpen: () => boolean) {
  const extension = exportExtension[selectedFormat];
  if (selectedFormat === 'svg') { saveFile(new Blob([treeSvg(layout, themeColors())], { type: 'image/svg+xml' }), `${filename}.${extension}`); return; }
  if (selectedFormat === 'pdf') {
    saveFile(new Blob([treePdf(layout, layout.nodes.map(node => labelBitmap(node.label)), layout.edges.map(edge => edge.label ? labelBitmap(edge.label) : null))], { type: 'application/pdf' }), `${filename}.${extension}`);
    return;
  }
  const type = selectedFormat === 'jpeg' ? 'image/jpeg' : selectedFormat === 'webp' ? 'image/webp' : 'image/png';
  const blob = await rasterBlob(layout, selectedFormat === 'jpeg' ? '#fff' : undefined, type, selectedFormat === 'jpeg' ? 0.92 : undefined);
  if (!stillOpen()) return;
  if (blob?.type !== type) throw new Error('TREE_EXPORT');
  saveFile(blob, `${filename}.${extension}`);
}
