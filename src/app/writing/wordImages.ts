import { DEFAULT_IMAGE_RESOURCE_LIMITS, executeImageCommand, resolveSvgIntrinsicSize, sniffImageMime, validateRasterHeader } from '@docx-editor.dev/core/editor';
import type { DocxEditorInstance } from '@docx-editor.dev/core';
import { decodeBase64, encodeBase64 } from '../../shared/base64';
import { writingDocxLimit } from '../../shared/writing';
import { extendedImage, writingImage } from './files';
import { parseXml } from './wordRoundTrip';

export const wordImageAccept = 'image/png,image/jpeg,image/gif,image/svg+xml,image/webp,image/bmp,image/x-ms-bmp,.svg,.webp,.bmp';

// Keep the source bytes intact. Render only as a static image, never as page markup.
function staticSvg(bytes: Uint8Array) {
  const root = parseXml(bytes).documentElement;
  if (root.namespaceURI !== 'http://www.w3.org/2000/svg' || root.localName !== 'svg') return false;
  for (const node of [root, ...root.querySelectorAll('*')]) {
    if (/^(script|foreignObject|iframe|object|embed|animate.*|set|discard)$/i.test(node.localName)) return false;
    if (node.localName === 'style' && /@import|url\((?!\s*['"]?#)/i.test(node.textContent ?? '')) return false;
    for (const attr of node.attributes) {
      if (/^on/i.test(attr.localName)) return false;
      if (/url\((?!\s*['"]?#)/i.test(attr.value)) return false;
      if (/^(href|src)$/i.test(attr.localName) && !/^(#|data:image\/(?:png|jpeg|webp|gif|bmp);base64,)/i.test(attr.value.trim())) return false;
    }
  }
  return true;
}

export function clipboardPictures(transfer: DataTransfer) {
  const images = [...transfer.files].filter(writingImage);
  if (images.length > 1 || images.some(extendedImage)) return images;
  const file = clipboardMarkup(transfer);
  return file ? [file] : [];
}

function clipboardMarkup(transfer: DataTransfer) {
  const source = transfer.getData('image/svg+xml') || transfer.getData('text/plain');
  if (/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(source) && /(?:<\/svg>|\/>)\s*$/i.test(source)) {
    return new File([source], 'clipboard.svg', { type: 'image/svg+xml' });
  }
  const html = transfer.getData('text/html');
  if (!/<(?:img|svg)\b/i.test(html) || html.length > 4 * 1024 * 1024) return;
  const template = document.createElement('template');
  template.innerHTML = html;
  const images = template.content.querySelectorAll('img, svg');
  if (images.length !== 1) return;
  const image = images[0];
  image.remove();
  if (template.content.textContent?.trim()) return;
  if (image instanceof SVGElement) return new File([new XMLSerializer().serializeToString(image)], 'clipboard.svg', { type:'image/svg+xml' });
  const url = image.getAttribute('src') ?? '';
  const data = /^data:(image\/(?:svg\+xml|webp|bmp))(?:;charset=[\w-]+)?(;base64)?,(.*)$/is.exec(url);
  if (!data) return;
  try {
    const content = data[2] ? decodeBase64(data[3]) : decodeURIComponent(data[3]);
    return new File([content], 'clipboard', { type: data[1] });
  } catch { return; }
}

function inspectWordImage(data: Uint8Array) {
  const mime = sniffImageMime(data);
  const limits = DEFAULT_IMAGE_RESOURCE_LIMITS;
  if (mime === 'image/svg+xml') {
    if (data.length > 2 * 1024 * 1024) return 'imageInsert.errors.oversize';
    const size = resolveSvgIntrinsicSize(data, limits);
    if (!size || !staticSvg(data)) return 'imageInsert.errors.unsupportedFormat';
    return { mime, size } as const;
  }
  if (mime === 'unknown' || mime === 'image/tiff' || mime === 'image/x-emf' || mime === 'image/x-wmf') return 'imageInsert.errors.unsupportedFormat';
  const size = validateRasterHeader(data, mime);
  if (!size) return 'imageInsert.errors.invalidSignature';
  if (size.pixelWidth * size.pixelHeight > limits.maxPixels || Math.max(size.pixelWidth, size.pixelHeight) > limits.maxDimension) return 'imageInsert.errors.oversize';
  return { mime, size } as const;
}

// Imported Word packages can contain pictures that never went through insertion.
export async function wordPicturePng(base64: string, type: string) {
  const picture = inspectWordImage(decodeBase64(base64));
  if (typeof picture === 'string' || picture.mime !== type) throw new Error('WRITING_IMAGE');
  const { rasterize } = await import('./officeExport');
  const image = new Image();
  image.src = 'data:' + picture.mime + ';base64,' + base64;
  return encodeBase64((await rasterize(image, false)).data);
}

export async function insertWordImage(editor: DocxEditorInstance, file: File, current: () => boolean) {
  if (!file.size) return 'imageInsert.errors.emptyFile';
  if (file.size > writingDocxLimit) return 'imageInsert.errors.oversize';
  const data = new Uint8Array(await file.arrayBuffer());
  const picture = inspectWordImage(data);
  if (typeof picture === 'string') return picture;
  if (!current()) return 'imageInsert.errors.staleTarget';
  const { mime, size } = picture;
  if (mime === 'image/svg+xml') {
    // The editor's rich fragment path embeds SVG directly. Its byte command is raster-only.
    const { pixelWidth: width, pixelHeight: height } = size;
    const setup = editor.getPageSetup();
    const room = setup?.marginsTwips;
    const maxWidth = setup && room ? (setup.pageWidthTwips - room.left - room.right - (setup.gutterTwips ?? 0)) / 15 : 600;
    const maxHeight = setup && room ? (setup.pageHeightTwips - room.top - room.bottom) / 15 - 24 : 760;
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    if (!(scale > 0)) return 'imageInsert.errors.refused';
    const html = '<img width="' + Math.max(1, Math.floor(width * scale)) + '" height="' + Math.max(1, Math.floor(height * scale))
      + '" src="data:image/svg+xml;base64,' + encodeBase64(data) + '">';
    if (!editor.exec({ type:'paste', text:'', html }).ok) return 'imageInsert.errors.refused';
  } else {
    const result = await executeImageCommand(editor, { type:'insertImage', data, mime,
      widthPoints: size.pixelWidth * 72 / (size.dpiX || 96), heightPoints: size.pixelHeight * 72 / (size.dpiY || 96) });
    if (!result.ok) return current() ? 'imageInsert.errors.refused' : 'imageInsert.errors.staleTarget';
  }
  editor.focus();
}
