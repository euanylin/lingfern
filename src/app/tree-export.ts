import { labelLines, relationWidth, treeArrowPoints, treeEdgeLabelPoint, treePdf, treeSvg, type TreeLayout } from '../shared/tree-render';
import { downloadBlob } from './downloadTextFile';

export const exportFormats = [['svg', 'SVG'], ['png', 'PNG'], ['webp', 'WebP'], ['jpeg', 'JPEG'], ['json', 'JSON'], ['pdf', 'PDF']] as const;
export type ExportFormat = typeof exportFormats[number][0];
export const exportExtension: Record<ExportFormat, string> = { svg: 'svg', png: 'png', webp: 'webp', jpeg: 'jpg', pdf: 'pdf', json: 'json' };

function safeColor(value: string, fallback: string) {
  return /^(?:rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)|rgba\(\d{1,3}, \d{1,3}, \d{1,3}, (?:0|1|0?\.\d+)\)|#[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

// Browsers expose system glyphs through Canvas. For characters outside the
// bundled font, sample just the missing grapheme once at 4x and store its ink
// spans in the PDF fallback font. No white backing or whole-label image.
function systemGlyph(text: string) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('TREE_EXPORT');
  const font = '600 64px system-ui, sans-serif';
  context.font = font;
  const width = Math.round(context.measureText(text).width * 1000 / 64);
  canvas.width = Math.ceil(width * 64 / 1000) + 64;
  canvas.height = 128;
  context.font = font;
  context.textAlign = 'left';
  context.fillText(text, 32, 96);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const path = ['15.625 0 0 15.625 0 0 cm'];
  for (let y = 0; y < canvas.height; y++) {
    let start = -1;
    for (let x = 0; x <= canvas.width; x++) {
      const ink = x < canvas.width && pixels[(y * canvas.width + x) * 4 + 3] >= 128;
      if (ink && start < 0) start = x;
      if (!ink && start >= 0) {
        path.push(`${start - 32} ${95 - y} ${x - start} 1 re`);
        start = -1;
      }
    }
  }
  path.push('f');
  return { width, path: path.join('\n') };
}

function themeColors() {
  const probe = document.createElement('span');
  probe.style.borderColor = 'var(--control)';
  document.body.appendChild(probe);
  const colors = { line: safeColor(getComputedStyle(probe).borderColor, '#7A827A') };
  probe.remove();
  return colors;
}

// The pinned emf-converter ships its lossless encoder as a separate browser
// module. Resolve its hashed filename at build time and only load it on fallback.
type WebpEncoder = (pixels: Uint8ClampedArray, width: number, height: number) => Uint8Array<ArrayBuffer>;
const webpEncoders = import.meta.glob<WebpEncoder>('../../node_modules/emf-converter/dist/browser-chunks/webp-encoder-*.mjs', { import: 'encodeWebp' });

async function rasterBlob(layout: TreeLayout, type: string, stillOpen: () => boolean) {
  const opaque = type === 'image/jpeg';
  const colors = themeColors();
  // Bound both the longest side and the pixel buffer independently.
  const scale = Math.min(2, 16_000 / Math.max(layout.width, layout.height), Math.sqrt(16_000_000 / (layout.width * layout.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(layout.width * scale));
  canvas.height = Math.max(1, Math.floor(layout.height * scale));
  const context = canvas.getContext('2d', { alpha: !opaque });
  if (!context) throw new Error('TREE_EXPORT');
  context.scale(scale, scale);
  if (opaque) { context.fillStyle = '#fff'; context.fillRect(0, 0, layout.width, layout.height); }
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
  context.strokeStyle = '#fff';
  context.lineWidth = 4;
  context.lineJoin = 'round';
  for (const edge of layout.edges) {
    if (!edge.label) continue;
    const { x, y } = treeEdgeLabelPoint(edge);
    const width = relationWidth(edge.label);
    if (!opaque) context.globalCompositeOperation = 'destination-out';
    context.strokeText(edge.label, x, y, width);
    context.globalCompositeOperation = 'source-over';
    context.fillText(edge.label, x, y, width);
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
    rows.forEach((line, index) => context.fillText(line, node.x + node.width / 2, top + index * 18, node.width));
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, opaque ? .92 : undefined));
  if (type !== 'image/webp' || blob?.type === type || !stillOpen()) return blob;
  // WebKit can silently return PNG. Never put those bytes in a .webp file.
  const encode = await Object.values(webpEncoders)[0]();
  if (!stillOpen()) return null;
  const { width, height } = canvas;
  return new Blob([encode(context.getImageData(0, 0, width, height).data, width, height)], { type });
}

export async function saveTreeExport(layout: TreeLayout, filename: string, selectedFormat: Exclude<ExportFormat, 'json'>, stillOpen: () => boolean) {
  const name = `${filename}.${exportExtension[selectedFormat]}`;
  if (selectedFormat === 'svg') {
    const probe = document.createElement('canvas').getContext('2d');
    const svg = treeSvg(layout, themeColors(), probe ? (line, size) => {
      probe.font = `600 ${size}px system-ui, sans-serif`;
      return probe.measureText(line).width;
    } : undefined);
    downloadBlob(name, new Blob([svg], { type: 'image/svg+xml' }));
    return;
  }
  if (selectedFormat === 'pdf') {
    const needsFont = ({ label }: { label?: string }) => label && /[^ -~]/.test(label);
    const font = layout.nodes.some(needsFont) || layout.edges.some(needsFont)
      ? (await import('./fern-tree-font.json')).default : undefined;
    if (!stillOpen()) return;
    downloadBlob(name, new Blob([treePdf(layout, font, systemGlyph)], { type: 'application/pdf' }));
    return;
  }
  const type = selectedFormat === 'jpeg' ? 'image/jpeg' : selectedFormat === 'webp' ? 'image/webp' : 'image/png';
  const blob = await rasterBlob(layout, type, stillOpen);
  if (!stillOpen()) return;
  if (blob?.type !== type) throw new Error('TREE_EXPORT');
  downloadBlob(name, blob);
}
