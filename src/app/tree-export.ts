import { labelLines, labelInk, relationWidth, treeStroke, treeArrowHeads, treeInk, treeFamily, linePitch, scriptRuns, treeEdgeLabelPoint, treePdf, treeSvg, type TreeLayout } from '../shared/tree-render';
import { downloadBlob } from './downloadTextFile';

export const exportFormats = [['svg', 'SVG'], ['png', 'PNG'], ['webp', 'WebP'], ['jpeg', 'JPEG'], ['json', 'JSON'], ['tex', 'LaTeX'], ['pdf', 'PDF']] as const;
export type ExportFormat = typeof exportFormats[number][0];
export const exportExtension: Record<ExportFormat, string> = { svg: 'svg', png: 'png', webp: 'webp', jpeg: 'jpg', pdf: 'pdf', json: 'json', tex: 'tex' };

function safeColor(value: string, fallback: string) {
  return /^(?:rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)|rgba\(\d{1,3}, \d{1,3}, \d{1,3}, (?:0|1|0?\.\d+)\)|#[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

// Browsers expose system glyphs through Canvas. For characters outside the
// bundled font, sample just the missing grapheme once at 4x and store its ink
// spans in the PDF fallback font. No white backing or whole-label image.
function systemGlyph(text: string, family: string) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('TREE_EXPORT');
  const font = '600 64px ' + family;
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

function themeColors(layout: TreeLayout) {
  const probe = document.createElement('span');
  probe.style.borderColor = 'var(--control)';
  document.body.appendChild(probe);
  const line = safeColor(getComputedStyle(probe).borderColor, '#777777');
  probe.remove();
  if (layout.style?.color) return {line};
  // Avoid leaking a palette tint into monochrome images through the edges.
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/u.exec(line);
  if (!rgb) return {line:'#777777'};
  const gray = Math.round(.2126*Number(rgb[1]) + .7152*Number(rgb[2]) + .0722*Number(rgb[3]));
  return {line:'rgb(' + [gray,gray,gray].join(', ') + ')'};
}

// The pinned emf-converter ships its lossless encoder as a separate browser
// module. Resolve its hashed filename at build time and only load it on fallback.
type WebpEncoder = (pixels: Uint8ClampedArray, width: number, height: number) => Uint8Array<ArrayBuffer>;
const webpEncoders = import.meta.glob<WebpEncoder>('../../node_modules/emf-converter/dist/browser-chunks/webp-encoder-*.mjs', { import: 'encodeWebp' });

async function rasterBlob(layout: TreeLayout, type: string, stillOpen: () => boolean) {
  const opaque = type === 'image/jpeg';
  const colors = themeColors(layout);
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
  context.lineJoin = 'round';
  for (const edge of layout.edges) {
    context.beginPath();
    context.strokeStyle = edge.movement && layout.style?.color ? treeInk.arrow : colors.line;
    for (const { x, y, move, control } of treeStroke(edge)) {
      if (move) context.moveTo(x, y);
      else if (control) context.quadraticCurveTo(control.x, control.y, x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  }
  context.fillStyle = '#000';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '600 12px system-ui, sans-serif';
  context.strokeStyle = '#fff';
  context.lineWidth = 4;
  for (const edge of layout.edges) {
    if (!edge.label) continue;
    const { x, y } = treeEdgeLabelPoint(edge);
    const width = relationWidth(edge.label);
    if (!opaque) context.globalCompositeOperation = 'destination-out';
    context.strokeText(edge.label, x, y, width);
    context.globalCompositeOperation = 'source-over';
    context.fillText(edge.label, x, y, width);
  }
  context.fillStyle = layout.style?.color ? treeInk.arrow : '#000';
  for (const edge of layout.edges) if (edge.arrow) for (const [tip, left, right] of treeArrowHeads(edge)) {
    context.beginPath();
    context.moveTo(tip.x, tip.y);
    context.lineTo(left.x, left.y);
    context.lineTo(right.x, right.y);
    context.closePath();
    context.fill();
  }
  const size = layout.style?.size ?? 16, pitch = linePitch(layout.style);
  const font = (px:number) => '600 ' + px + 'px ' + treeFamily(layout.style);
  for (const node of layout.nodes) {
    const draw = (line:string,x:number,y:number,width:number,script=false) => {
      const parts = labelInk(line,node.tone,script);
      if (parts.length === 1) {
        context.fillStyle = parts[0].color;
        context.fillText(line,x,y,width);
        return;
      }
      // Keep the whole line centered, including precomposed indices.
      if (/^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(line)) parts.reverse();
      const widths = parts.map(part=>context.measureText(part.text).width);
      const total = widths.reduce((sum,w)=>sum+w,0);
      const ratio = Math.min(1,width/total);
      let left = x - total * ratio / 2;
      parts.forEach((part,i)=>{
        const advance = widths[i]*ratio;
        context.fillStyle = part.color;
        context.fillText(part.text,left+advance/2,y,advance);
        left += advance;
      });
    };
    if (node.script) {
      for (const run of scriptRuns(node,size)) {
        context.font = font(run.size);
        draw(run.text,run.x,run.y,run.width,run.script);
      }
      continue;
    }
    context.font = font(size);
    const rows = labelLines(node.label);
    const top = node.y + node.height / 2 - (rows.length - 1) * pitch / 2;
    rows.forEach((line, index) => draw(line, node.x + node.width / 2, top + index * pitch, node.width));
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, opaque ? .92 : undefined));
  if (type !== 'image/webp' || blob?.type === type || !stillOpen()) return blob;
  // WebKit can silently return PNG. Never put those bytes in a .webp file.
  const encode = await Object.values(webpEncoders)[0]();
  if (!stillOpen()) return null;
  const { width, height } = canvas;
  return new Blob([encode(context.getImageData(0, 0, width, height).data, width, height)], { type });
}

export async function saveTreeExport(layout: TreeLayout, filename: string, selectedFormat: Exclude<ExportFormat, 'json' | 'tex'>, stillOpen: () => boolean) {
  const name = `${filename}.${exportExtension[selectedFormat]}`;
  if (selectedFormat === 'svg') {
    const probe = document.createElement('canvas').getContext('2d');
    const svg = treeSvg(layout, themeColors(layout), probe ? (line, size) => {
      probe.font = `600 ${size}px ${treeFamily(layout.style)}`;
      return probe.measureText(line).width;
    } : undefined);
    downloadBlob(name, new Blob([svg], { type: 'image/svg+xml' }));
    return;
  }
  if (selectedFormat === 'pdf') {
    const needsFont = ({ label }: { label?: string }) => label && /[^ -~]/.test(label);
    const custom = layout.style && layout.style.font !== 'sans-serif';
    const font = custom || layout.nodes.some(needsFont) || layout.edges.some(needsFont)
      ? (await import('./fern-tree-font.json')).default : undefined;
    if (!stillOpen()) return;
    downloadBlob(name, new Blob([treePdf(layout, custom && font ? { ...font,glyphs:{} } : font,
      label => systemGlyph(label,treeFamily(layout.style)))], { type: 'application/pdf' }));
    return;
  }
  const type = selectedFormat === 'jpeg' ? 'image/jpeg' : selectedFormat === 'webp' ? 'image/webp' : 'image/png';
  const blob = await rasterBlob(layout, type, stillOpen);
  if (!stillOpen()) return;
  if (blob?.type !== type) throw new Error('TREE_EXPORT');
  downloadBlob(name, blob);
}
