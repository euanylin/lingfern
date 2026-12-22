import { zipSync } from 'fflate';
import { writingDocxLimit, writingLimit } from '../../shared/writing';
import { unpackZip } from '../../data/zip';

const office = 'urn:oasis:names:tc:opendocument:xmlns:';
const officeNs = office + 'office:1.0';
const textNs = office + 'text:1.0';
const styleNs = office + 'style:1.0';
const foNs = office + 'xsl-fo-compatible:1.0';
const drawNs = office + 'drawing:1.0';
const tableNs = office + 'table:1.0';
const xlink = 'http://www.w3.org/1999/xlink';
const htmlText = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

function picture(data: Uint8Array, type: string) {
  if (data.length > 768_000) throw new Error('WRITING_IMAGE');
  let binary = '';
  for (let offset = 0; offset < data.length; offset += 8192) binary += String.fromCharCode(...data.subarray(offset, offset + 8192));
  return 'data:' + type + ';base64,' + btoa(binary);
}

function odtXml(bytes: Uint8Array) {
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('WRITING_FORMAT');
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  if (parsed.getElementsByTagNameNS('*', 'parsererror').length) throw new Error('WRITING_FORMAT');
  return parsed;
}

type CharacterStyle = Partial<Record<'weight' | 'slant' | 'underline' | 'strike', string>>;

function odtCharacterStyles(content: XMLDocument, named?: XMLDocument) {
  function styles(doc: XMLDocument | undefined, section: 'styles' | 'automatic-styles') {
    const root = doc?.getElementsByTagNameNS(officeNs, section)[0];
    const result = new Map<string, Element>();
    for (const style of root?.children ?? []) {
      const name = style.getAttributeNS(styleNs, 'name');
      if (style.namespaceURI === styleNs && style.localName === 'style' && name && style.getAttributeNS(styleNs, 'family') === 'text') result.set(name, style);
    }
    return result;
  }
  const common = styles(named, 'styles');
  const automatic = styles(content, 'automatic-styles');
  const resolved = new Map<string, CharacterStyle>();
  return (name: string | null): CharacterStyle => {
    if (!name) return {};
    const cached = resolved.get(name);
    if (cached) return cached;
    let style = automatic.get(name) ?? common.get(name);
    let weight: string | null | undefined, slant: typeof weight, underline: typeof weight, strike: typeof weight;
    const visited = new Set<Element>();
    while (style && !visited.has(style)) {
      visited.add(style);
      const props = [...style.children].find(child => child.namespaceURI === styleNs && child.localName === 'text-properties');
      weight ??= props?.getAttributeNS(foNs, 'font-weight');
      slant ??= props?.getAttributeNS(foNs, 'font-style');
      underline ??= props?.getAttributeNS(styleNs, 'text-underline-style');
      strike ??= props?.getAttributeNS(styleNs, 'text-line-through-style');
      const parent = style.getAttributeNS(styleNs, 'parent-style-name');
      style = parent ? common.get(parent) ?? automatic.get(parent) : undefined;
    }
    const found: CharacterStyle = {};
    if (weight != null) found.weight = weight;
    if (slant != null) found.slant = slant;
    if (underline != null) found.underline = underline;
    if (strike != null) found.strike = strike;
    resolved.set(name, found);
    return found;
  };
}

function odtHtml(files: Record<string, Uint8Array>, textOnly: boolean) {
  if (!files['content.xml']) throw new Error('WRITING_FORMAT');
  const parsed = odtXml(files['content.xml']);
  const body = parsed.getElementsByTagNameNS(officeNs, 'text')[0];
  if (!body) throw new Error('WRITING_FORMAT');
  const characterStyle = odtCharacterStyles(parsed, files['styles.xml'] ? odtXml(files['styles.xml']) : undefined);
  const ordered = new Set([...parsed.getElementsByTagNameNS(textNs, 'list-style')].filter(style =>
    style.getElementsByTagNameNS(textNs, 'list-level-style-number').length).map(style => style.getAttributeNS(styleNs, 'name')));

  function styled(text: string, { weight, slant, underline, strike }: CharacterStyle) {
    if (weight === 'bold') text = '<strong>' + text + '</strong>';
    if (slant === 'italic') text = '<em>' + text + '</em>';
    if (underline && underline !== 'none') text = '<u>' + text + '</u>';
    if (strike && strike !== 'none') text = '<s>' + text + '</s>';
    return text;
  }

  function convert(node: Node, inherited: CharacterStyle = {}): string {
    if (node.nodeType === Node.TEXT_NODE) return styled(htmlText(node.textContent ?? ''), inherited);
    if (!(node instanceof Element)) return '';
    const { namespaceURI, localName } = node;
    const effective = namespaceURI === textNs && localName === 'span'
      ? { ...inherited, ...characterStyle(node.getAttributeNS(textNs, 'style-name')) } : inherited;
    if (namespaceURI === drawNs && localName === 'image') {
      if (textOnly) return '';
      const href = node.getAttributeNS(xlink, 'href')?.replace(/^\.\//, '') ?? '';
      const asset = files[href];
      const extension = href.split('.').at(-1)?.toLowerCase();
      const type = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[extension ?? ''];
      if (!asset || !type) return '';
      const alt = node.parentElement?.getElementsByTagNameNS(office + 'svg-compatible:1.0', 'desc')[0]?.textContent ?? '';
      return '<img src="' + picture(asset, type) + '" alt="' + htmlText(alt) + '">';
    }
    const child = [...node.childNodes].map(child => convert(child, effective)).join('');
    const wrap = (tag: string) => '<' + tag + '>' + child + '</' + tag + '>';
    if (namespaceURI === textNs) {
      if (localName === 'h') return wrap('h' + Math.min(6, Math.max(1, Number(node.getAttributeNS(textNs, 'outline-level')) || 1)));
      if (localName === 'p') return wrap('p');
      if (localName === 'list') {
        const rule = listRule(node);
        if (rule ? rule.localName !== 'list-level-style-number' : !ordered.has(node.getAttributeNS(textNs, 'style-name'))) return wrap('ul');
        const first = [...node.children].find(item => item.namespaceURI === textNs && item.localName === 'list-item');
        const start = (first?.getAttributeNS(textNs, 'start-value') ?? rule?.getAttributeNS(textNs, 'start-value') ?? '').trim();
        const number = Number(start);
        return /^\d+$/.test(start) && Number.isSafeInteger(number) && number !== 1
          ? '<ol start="' + number + '">' + child + '</ol>' : wrap('ol');
      }
      if (localName === 'list-item') return wrap('li');
      if (localName === 'line-break') return '<br>';
      if (localName === 's') return styled(' '.repeat(Math.min(100, Math.max(1, Number(node.getAttributeNS(textNs, 'c')) || 1))), effective);
      if (localName === 'tab') return styled('  ', effective);
      if (localName === 'a') return '<a href="' + htmlText(node.getAttributeNS(xlink, 'href') ?? '') + '">' + child + '</a>';
    }
    if (namespaceURI === tableNs) {
      if (localName === 'table') return wrap('table');
      if (localName === 'table-row') return wrap('tr');
      if (localName === 'table-cell') return wrap(node.parentElement?.parentElement?.localName === 'table-header-rows' ? 'th' : 'td');
    }
    return child;
  }
  let namedListStyles: Element[] = [];
  if (files['styles.xml']) {
    const stylesXml = new TextDecoder('utf-8', { fatal: true }).decode(files['styles.xml']);
    if (/<!DOCTYPE/i.test(stylesXml)) throw new Error('WRITING_FORMAT');
    const styleDocument = new DOMParser().parseFromString(stylesXml, 'application/xml');
    if (styleDocument.getElementsByTagNameNS('*', 'parsererror').length) throw new Error('WRITING_FORMAT');
    namedListStyles = [...styleDocument.getElementsByTagNameNS(textNs, 'list-style')];
  }
  const listStyles = new Map([...namedListStyles, ...parsed.getElementsByTagNameNS(textNs, 'list-style')].map(style =>
    [style.getAttributeNS(styleNs, 'name'), [...style.children].filter(rule => rule.namespaceURI === textNs && rule.localName.startsWith('list-level-style-'))] as const));

  function listRule(list: Element) {
    const names: string[] = [];
    let depth = 0;
    for (let node: Element | null = list; node; node = node.parentElement) {
      if (node.namespaceURI === textNs && node.localName === 'list') {
        depth++;
        const name = node.getAttributeNS(textNs, 'style-name');
        if (name && !names.includes(name)) names.push(name);
      }
      if (node.namespaceURI === tableNs && ['table-cell', 'covered-table-cell'].includes(node.localName)
        || node.namespaceURI === drawNs && node.localName === 'text-box') break;
    }
    const level = (rule: Element) => Number(rule.getAttributeNS(textNs, 'level'));
    for (const name of names) {
      const exact = listStyles.get(name)?.find(rule => level(rule) === depth);
      if (exact) return exact;
    }
    // Lingfern's own exports use a single named rule at every nesting level.
    return listStyles.get(names[0])?.filter(rule => level(rule) > 0 && level(rule) < depth)
      .sort((a, b) => level(b) - level(a))[0];
  }
  return convert(body);
}

export function officePackage(bytes: Uint8Array<ArrayBuffer>) {
  return unpackZip(bytes, {
    maxCompressed: writingDocxLimit, maxExpanded: 32_000_000, maxFiles: 350,
    allowDirectories: true, officeNames: true, allowName: name => name.length <= 240, error: 'WRITING',
  });
}

export function assertWordPackage(files: Record<string, Uint8Array>) {
  if (!files['word/document.xml'] || !files['[Content_Types].xml'] || !files['_rels/.rels']) throw new Error('WRITING_FORMAT');
}

export async function importOffice(bytes: Uint8Array<ArrayBuffer>, kind: 'docx' | 'odt', textOnly = false) {
  const files = officePackage(bytes);
  if (kind === 'odt') return odtHtml(files, textOnly);
  return wordHtml(files, { textOnly });
}

export async function wordHtml(files: Record<string, Uint8Array>, {
  styleMap, textOnly = false, keepEmpty = false, projection = false, printing = false,
}: { styleMap?: string[]; textOnly?: boolean; keepEmpty?: boolean; projection?: boolean; printing?: boolean } = {}) {
  assertWordPackage(files);
  const { convertToHtml, images } = await import('mammoth');
  let imageSize = 0;
  let withoutImages = textOnly;
  // Convert validated members without resolving external links.
  const result = await convertToHtml({ arrayBuffer: new Uint8Array(zipSync(files, { level: 0 })).buffer }, {
    externalFileAccess: false, includeEmbeddedStyleMap: false, ignoreEmptyParagraphs: !keepEmpty,
    styleMap: [...(styleMap ?? []), 'p.LingfernQuote => blockquote > p:fresh',
      "p.LingfernSceneBreak => p[data-type='scene-break']:fresh"],
    convertImage: images.imgElement(async image => {
      const printImage = printing && /^image\/(svg\+xml|bmp)$/.test(image.contentType);
      if (withoutImages || (!printImage && !/^image\/(png|jpeg|gif|webp)$/.test(image.contentType))) return { src: '' };
      let base64: string;
      try { base64 = await image.readAsBase64String(); }
      catch (error) {
        // A linked picture is not an embedded payload. Keep its relationship
        // in the source package without resolving it just to index the text.
        if (!projection) throw error;
        withoutImages = true;
        return { src: '' };
      }
      imageSize += base64.length;
      // The DOCX owns the pictures. A large bitmap or repeated logo must not
      // exhaust the separate Markdown budget and block open or autosave.
      if (projection && (base64.length > 1_024_000 || imageSize > writingLimit)) {
        withoutImages = true;
        return { src: '' };
      }
      if (printing ? imageSize > writingDocxLimit * 4 / 3 : base64.length > 1_024_000) throw new Error('WRITING_IMAGE');
      return { src: 'data:' + image.contentType + ';base64,' + base64 };
    }),
  });
  if (result.messages.some(message => message.type === 'error')) throw new Error('WRITING_FORMAT');
  return withoutImages ? result.value.replace(/<img\b[^>]*>/gi, '') : result.value;
}
