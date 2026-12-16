import { strToU8, zipSync } from 'fflate';
import { AlignmentType, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, type INumberingOptions, type ParagraphChild } from 'docx';
import { defaultPageHeight, defaultPageMargin, defaultPageWidth } from './pageLayout';

const headings = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
const png = 'image/png';
const esc = (value: string) => value.replace(/[&<>"\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] ?? '');
const hasTag = (tag: string, ...options: string[]) => options.includes(tag);

type Raster = { data: Uint8Array<ArrayBuffer>; width: number; height: number; alt: string; format: 'png' | 'jpg' };
async function rasterize(img: HTMLImageElement): Promise<Raster> {
  await img.decode();
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('WRITING_IMAGE');
  const display = Math.min(1, 590 / img.naturalWidth, 720 / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * display));
  const height = Math.max(1, Math.round(img.naturalHeight * display));
  const original = /^data:image\/(png|jpeg);base64,(.+)$/i.exec(img.src);
  if (original) return {
    data: Uint8Array.from(atob(original[2]), char => char.charCodeAt(0)),
    width, height, alt: img.alt, format: original[1].toLowerCase() === 'jpeg' ? 'jpg' : 'png',
  };
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  let blob: Blob;
  for (;;) {
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('WRITING_IMAGE')), png));
    if (blob.size <= 768_000) break;
    canvas.width = Math.max(1, Math.floor(canvas.width * 0.75));
    canvas.height = Math.max(1, Math.floor(canvas.height * 0.75));
  }
  return { data: new Uint8Array(await blob.arrayBuffer()), width, height, alt: img.alt, format: 'png' };
}

type Marks = { bold?: boolean; italics?: boolean; strike?: boolean; underline?: Record<string, never>; style?: string };

function wordContent(root: HTMLElement, images: Map<Element, Raster>) {
  const numbering: INumberingOptions['config'][number][] = [];
  function inline(node: Node, marks: Marks = {}): ParagraphChild[] {
    if (node.nodeType === Node.TEXT_NODE) {
      // A literal LF inside w:t is not an editable Word line break.
      return (node.textContent ?? '').split('\n').map((text, i) => new TextRun({ ...marks, text, break: i ? 1 : undefined }));
    }
    if (!(node instanceof HTMLElement)) return [];
    const image = images.get(node);
    if (image) return [new ImageRun({
      type: image.format, data: image.data, transformation: { width: image.width, height: image.height },
      altText: { name: image.alt || 'Image', title: image.alt, description: image.alt },
    })];
    if (node.tagName === 'BR') return [new TextRun({ break: 1 })];
    if (node.dataset.latex !== undefined) return [new TextRun({ ...marks, text: node.dataset.latex })];
    const next = { ...marks };
    if (hasTag(node.tagName, 'B', 'STRONG')) next.bold = true;
    if (hasTag(node.tagName, 'I', 'EM')) next.italics = true;
    if (hasTag(node.tagName, 'S', 'DEL')) next.strike = true;
    if (node.tagName === 'U') next.underline = {};
    if (hasTag(node.tagName, 'CODE', 'PRE')) next.style = 'HTMLCode';
    if (node.tagName === 'PRE') return (node.textContent ?? '').split('\n').map((text, i) => new TextRun({ ...next, text, break: i ? 1 : undefined }));
    const children = [...node.childNodes].flatMap(child => inline(child, next));
    const href = node.getAttribute('href');
    return node.tagName === 'A' && href && /^(https?:\/\/|mailto:)/i.test(href)
      ? [new ExternalHyperlink({ link: href, children })] : children;
  }

  function list(element: Element, depth: number): Paragraph[] {
    // A fresh numbering definition per HTML list preserves restarts. Both
    // decimal and bullet entries use their actual nesting level in Word.
    if (depth > 8) throw new Error('WRITING_FORMAT');
    const reference = 'WritingList' + numbering.length;
    const ordered = element.tagName === 'OL';
    const first = Number(element.getAttribute('start') ?? 1);
    if (ordered && !Number.isSafeInteger(first)) throw new Error('WRITING_FORMAT');
    numbering.push({
      reference,
      levels: [{
        level: depth, start: ordered ? first : 1,
        format: ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET,
        text: ordered ? '%' + (depth + 1) + '.' : '•', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: (depth + 1) * 720, hanging: 360 } } },
      }],
    });
    return [...element.children].flatMap(item => {
      const nested = [...item.children].filter(child => hasTag(child.tagName, 'OL', 'UL'));
      const runs = [...item.childNodes].filter(child => !nested.includes(child as Element)).flatMap(child => inline(child));
      return [new Paragraph({ numbering: { reference, level: depth }, children: runs }), ...nested.flatMap(child => list(child, depth + 1))];
    });
  }

  function blocks(element: Element): (Paragraph | Table)[] {
    const { tagName } = element;
    // A visible scene marker survives Word editors that omit empty paragraphs
    // or ignore paragraph borders. Keep it distinct from literal asterisks.
    if (tagName === 'HR') return [new Paragraph({
      style: 'LingfernSceneBreak', alignment: AlignmentType.CENTER, text: '* * *',
    })];
    if (tagName === 'BLOCKQUOTE' && [...element.children].every(child => child.tagName === 'P')) {
      return [...element.children].map(child => new Paragraph({
        style: 'LingfernQuote', indent: { left: 720, right: 720 }, children: inline(child),
      }));
    }
    if (hasTag(tagName, 'ARTICLE', 'DIV', 'BLOCKQUOTE') && element.childElementCount && !(element as HTMLElement).dataset.latex) return [...element.children].flatMap(blocks);
    if (tagName === 'TABLE') {
      const rows = [...(element as HTMLTableElement).rows].filter(row => row.cells.length).map(row => new TableRow({
        tableHeader: [...row.cells].every(cell => cell.tagName === 'TH') || undefined,
        children: [...row.cells].map(cell => new TableCell({ children: [new Paragraph({ children: inline(cell) })], columnSpan: cell.colSpan })),
      }));
      return rows.length ? [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })] : [];
    }
    if (tagName === 'UL' || tagName === 'OL') return list(element, 0);
    const heading = /^H[1-6]$/.test(tagName) ? headings[Number(tagName[1]) - 1] : undefined;
    return [new Paragraph({ ...(heading ? { heading } : {}), children: inline(element) })];
  }
  return { children: [...root.children].flatMap(blocks), numbering: { config: numbering } };
}

function rtfText(text: string) {
  // RTF uses signed UTF-16 units with one fallback byte.
  return text.replace(/[\\{}\n\r\t\u0080-\uffff]/g, char => {
    if (char === '\n') return '\\line ';
    if (char === '\r') return '';
    if (char === '\t') return '\\tab ';
    if ('\\{}'.includes(char)) return '\\' + char;
    const unit = char.charCodeAt(0);
    return '\\u' + (unit < 32768 ? unit : unit - 65536) + '?';
  });
}

function typography(node: HTMLElement) {
  return { family: node.style.fontFamily.replace(/^"|"$/g, ''), size: parseFloat(node.style.fontSize) };
}

function rtfContent(node: Node, images: Map<Element, Raster>, fonts: Map<string, number>): string {
  if (node.nodeType === Node.TEXT_NODE) return rtfText(node.textContent ?? '');
  if (!(node instanceof HTMLElement)) return '';
  const image = images.get(node);
  if (image) {
    const hex = Array.from(image.data, value => value.toString(16).padStart(2, '0')).join('');
    return `{\\pict\\${image.format === 'jpg' ? 'jpegblip' : 'pngblip'}\\picwgoal${image.width * 15}\\pichgoal${image.height * 15}\n${hex}}\\par `;
  }
  if (node.dataset.latex !== undefined) return rtfText(node.dataset.latex);
  const content = [...node.childNodes].map(child => rtfContent(child, images, fonts)).join('');
  if (node.tagName === 'SPAN') {
    const { family, size } = typography(node);
    if (family && !fonts.has(family)) fonts.set(family, fonts.size + 1);
    const index = fonts.get(family);
    const style = (size ? '\\afs' + size * 2 : '') + (index ? `\\dbch\\af${index}\\loch\\f${index}` : '') + (size ? '\\fs' + size * 2 : '');
    if (style) return '{' + style + ' ' + content + '}';
  }
  if (node.tagName === 'BR') return '\\line ';
  if (hasTag(node.tagName, 'STRONG', 'B')) return '{\\b ' + content + '}';
  if (hasTag(node.tagName, 'EM', 'I')) return '{\\i ' + content + '}';
  if (/^H[1-6]$/.test(node.tagName)) return '{\\b\\fs28 ' + content + '}\\par ';
  if (node.tagName === 'LI') return '\\bullet ' + content + '\\par ';
  if (hasTag(node.tagName, 'TD', 'TH')) return content + '\\tab ';
  return content + (hasTag(node.tagName, 'P', 'BLOCKQUOTE', 'PRE', 'TR', 'IMG') ? '\\par\n' : '');
}

const office = 'urn:oasis:names:tc:opendocument:xmlns:';
const odtMime = 'application/vnd.oasis.opendocument.text';
function odtContent(root: HTMLElement, images: Map<Element, Raster>) {
  const entries: Record<string, Uint8Array> = {};
  const faces = new Map<string, string>();
  const textStyles = new Map<string, string>();
  let tableNumber = 0;
  function transform(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent ?? '');
    if (!(node instanceof HTMLElement)) return '';
    const image = images.get(node);
    if (image) {
      const name = `Pictures/image-${Object.keys(entries).length + 1}.${image.format}`;
      entries[name] = image.data;
      return `<draw:frame draw:name="${name}" text:anchor-type="as-char" svg:width="${image.width / 96}in" svg:height="${image.height / 96}in"><draw:image xlink:href="${name}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/><svg:desc>${esc(image.alt)}</svg:desc></draw:frame>`;
    }
    const { tagName } = node;
    if (node.dataset.latex !== undefined) return esc(node.dataset.latex);
    const children = [...node.childNodes].map(transform).join('');
    if (tagName === 'SPAN') {
      const { family, size } = typography(node);
      if (family && !faces.has(family)) faces.set(family, 'F' + faces.size);
      const font = faces.get(family);
      const properties = (font ? ` style:font-name="${font}" style:font-name-asian="${font}" style:font-name-complex="${font}"` : '')
        + (size ? ` fo:font-size="${size}pt" style:font-size-asian="${size}pt" style:font-size-complex="${size}pt"` : '');
      if (properties) {
        if (!textStyles.has(properties)) textStyles.set(properties, 'T' + textStyles.size);
        return `<text:span text:style-name="${textStyles.get(properties)}">${children}</text:span>`;
      }
    }
    const heading = /^H[1-6]$/.test(tagName) ? tagName[1] : '';
    if (heading) return `<text:h text:outline-level="${heading}">${children}</text:h>`;
    if (tagName === 'BR') return '<text:line-break/>';
    if (hasTag(tagName, 'P', 'PRE')) return '<text:p>' + children + '</text:p>';
    const mark = hasTag(tagName, 'STRONG', 'B') ? 'Bold' : hasTag(tagName, 'EM', 'I') ? 'Italic'
      : tagName === 'U' ? 'Underline' : hasTag(tagName, 'S', 'DEL') ? 'Strike' : undefined;
    if (mark) return '<text:span text:style-name="' + mark + '">' + children + '</text:span>';
    if (tagName === 'A' && /^(https?:\/\/|mailto:)/i.test(node.getAttribute('href') ?? '')) return '<text:a xlink:href="' + esc(node.getAttribute('href')!) + '">' + children + '</text:a>';
    if (tagName === 'UL' || tagName === 'OL') return `<text:list text:style-name="${tagName === 'UL' ? 'Bullets' : 'Numbers'}">${children}</text:list>`;
    if (tagName === 'LI') {
      const items = [...node.childNodes];
      const lists = items.filter(child => child instanceof HTMLElement && hasTag(child.tagName, 'UL', 'OL'));
      const main = items.filter(child => !lists.includes(child)).map(transform).join('');
      const list = node.parentElement;
      const start = list?.tagName === 'OL' && list.firstElementChild === node ? (list as HTMLOListElement).start : 1;
      const restart = Number.isSafeInteger(start) && start >= 0 && start !== 1 ? ' text:start-value="' + start + '"' : '';
      return '<text:list-item' + restart + '>' + (node.querySelector(':scope > p') ? main : '<text:p>' + main + '</text:p>') + lists.map(transform).join('') + '</text:list-item>';
    }
    if (node instanceof HTMLTableElement) {
      const columns = node.rows[0]?.cells.length || 1;
      return `<table:table table:name="Table${++tableNumber}"><table:table-column table:number-columns-repeated="${columns}"/>${children}</table:table>`;
    }
    if (node instanceof HTMLTableRowElement) {
      const row = '<table:table-row>' + children + '</table:table-row>';
      return node.rowIndex === 0 && [...node.cells].every(cell => cell.tagName === 'TH')
        ? '<table:table-header-rows>' + row + '</table:table-header-rows>' : row;
    }
    if (hasTag(tagName, 'TH', 'TD')) return '<table:table-cell office:value-type="string">' + (node.querySelector(':scope > p') ? children : '<text:p>' + children + '</text:p>') + '</table:table-cell>';
    return children;
  }
  const body = [...root.childNodes].map(node => {
    const content = transform(node);
    return node instanceof HTMLElement && node.tagName === 'IMG' ? '<text:p>' + content + '</text:p>' : content;
  }).join('');
  const ns = ['office', 'text', 'table', 'style'].map(name => `xmlns:${name}="${office}${name}:1.0"`).join(' ');
  const styles = '<style:style style:name="Underline" style:family="text"><style:text-properties style:text-underline-style="solid"/></style:style>'
    + '<style:style style:name="Strike" style:family="text"><style:text-properties style:text-line-through-style="solid"/></style:style>'
    + '<style:style style:name="Bold" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style><style:style style:name="Italic" style:family="text"><style:text-properties fo:font-style="italic"/></style:style><text:list-style style:name="Bullets"><text:list-level-style-bullet text:level="1" text:bullet-char="•"/></text:list-style><text:list-style style:name="Numbers"><text:list-level-style-number text:level="1" style:num-format="1" style:num-suffix="."/></text:list-style>';
  const declarations = [...faces].map(([family, id]) => `<style:font-face style:name="${id}" svg:font-family="${esc(family)}"/>`).join('');
  const typographyStyles = [...textStyles].map(([properties, id]) =>
    `<style:style style:name="${id}" style:family="text"><style:text-properties${properties}/></style:style>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${ns} xmlns:draw="${office}drawing:1.0" xmlns:fo="${office}xsl-fo-compatible:1.0" xmlns:svg="${office}svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.3"><office:font-face-decls>${declarations}</office:font-face-decls><office:automatic-styles>${styles}${typographyStyles}</office:automatic-styles><office:body><office:text>${body}</office:text></office:body></office:document-content>`;
  const manifest = `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="${office}manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:media-type="${odtMime}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>${Object.keys(entries).map(path => `<manifest:file-entry manifest:full-path="${path}" manifest:media-type="${path.endsWith('jpg') ? 'image/jpeg' : png}"/>`).join('')}</manifest:manifest>`;
  return zipSync({ mimetype: [strToU8(odtMime), { level: 0 }], 'content.xml': strToU8(xml), 'META-INF/manifest.xml': strToU8(manifest), ...entries });
}

export async function exportOffice(root: HTMLElement, format: 'docx' | 'odt' | 'rtf', title: string) {
  const images = new Map<Element, Raster>();
  for (const image of root.querySelectorAll<HTMLImageElement>('img[src]')) {
    images.set(image, await rasterize(image));
  }
  if (format === 'docx') {
    const { children, numbering } = wordContent(root, images);
    return Packer.toBlob(new Document({ title, numbering,
      styles: {
        characterStyles: [{ id: 'HTMLCode', name: 'HTML Code', basedOn: 'DefaultParagraphFont' }],
        paragraphStyles: [
          ...(root.querySelector('hr') ? [{ id: 'LingfernSceneBreak', name: 'Lingfern Scene Break', basedOn: 'Normal' }] : []),
          ...(root.querySelector('blockquote') ? [{ id: 'LingfernQuote', name: 'Lingfern Quote', basedOn: 'Normal' }] : []),
        ],
      },
      sections: [{
        properties: { page: {
          size: { width: defaultPageWidth, height: defaultPageHeight },
          margin: { top: defaultPageMargin, right: defaultPageMargin, bottom: defaultPageMargin, left: defaultPageMargin },
        } },
        children,
      }] }));
  }
  if (format === 'odt') return new Blob([odtContent(root, images)], { type: odtMime });
  const fonts = new Map<string, number>();
  const body = rtfContent(root, images, fonts);
  const faces = [...fonts].map(([family, index]) => `{\\f${index}\\fnil ${rtfText(family)};}`).join('');
  const table = faces ? '{\\fonttbl{\\f0\\froman Times New Roman;}' + faces + '}' : '';
  return new Blob(['{\\rtf1\\ansi\\uc1' + table + '\n' + body + '}'], { type: 'application/rtf' });
}
