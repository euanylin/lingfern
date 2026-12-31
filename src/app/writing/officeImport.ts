import { zipSync } from 'fflate';
import { encodeBase64 } from '../../shared/base64';
import { officeImageLimit, officePackageLimits, writingDocxLimit, writingLimit } from '../../shared/writing';
import { unpackZip } from '../../data/zip';
import { loadWordReader } from './wordReader';

const office = 'urn:oasis:names:tc:opendocument:xmlns:';
const officeNs = office + 'office:1.0';
const textNs = office + 'text:1.0';
const styleNs = office + 'style:1.0';
const foNs = office + 'xsl-fo-compatible:1.0';
const drawNs = office + 'drawing:1.0';
const tableNs = office + 'table:1.0';
const svgNs = office + 'svg-compatible:1.0';
const xlink = 'http://www.w3.org/1999/xlink';
const htmlText = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

function picture(data: Uint8Array, type: string) {
  if (data.length > officeImageLimit) throw new Error('WRITING_IMAGE');
  return 'data:' + type + ';base64,' + encodeBase64(data);
}

export const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export function parseXml(bytes: Uint8Array) {
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('WRITING_FORMAT');
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  if (parsed.getElementsByTagNameNS('*', 'parsererror').length) throw new Error('WRITING_FORMAT');
  return parsed;
}

type CharacterStyle = Partial<Record<'weight' | 'slant' | 'underline' | 'strike' | 'display', string>>;

function odtCharacterStyles(content: XMLDocument, named?: XMLDocument) {
  function styles(doc: XMLDocument | undefined, section: 'styles' | 'automatic-styles') {
    const root = doc?.getElementsByTagNameNS(officeNs, section)[0];
    const result = new Map<string, Element>();
    for (const style of root?.children ?? []) {
      const name = style.getAttributeNS(styleNs, 'name');
      const family = style.getAttributeNS(styleNs, 'family');
      if (style.namespaceURI === styleNs && style.localName === 'style' && name && (family === 'text' || family === 'paragraph')) {
        result.set(family + ':' + name, style);
      }
    }
    return result;
  }
  const common = styles(named, 'styles');
  const automatic = styles(content, 'automatic-styles');
  const resolved = new Map<string, CharacterStyle>();
  return (name: string | null, family: 'text' | 'paragraph'): CharacterStyle => {
    if (!name) return {};
    const key = family + ':' + name;
    const cached = resolved.get(key);
    if (cached) return cached;
    let style = automatic.get(key) ?? common.get(key);
    let weight: string | null | undefined, slant: typeof weight, underline: typeof weight, strike: typeof weight, display: typeof weight;
    const visited = new Set<Element>();
    while (style && !visited.has(style)) {
      visited.add(style);
      const props = [...style.children].find(child => child.namespaceURI === styleNs && child.localName === 'text-properties');
      weight ??= props?.getAttributeNS(foNs, 'font-weight');
      slant ??= props?.getAttributeNS(foNs, 'font-style');
      underline ??= props?.getAttributeNS(styleNs, 'text-underline-style');
      strike ??= props?.getAttributeNS(styleNs, 'text-line-through-style');
      display ??= props?.getAttributeNS(textNs, 'display');
      const parent = style.getAttributeNS(styleNs, 'parent-style-name');
      style = parent ? common.get(family + ':' + parent) ?? automatic.get(family + ':' + parent) : undefined;
    }
    const found: CharacterStyle = {};
    if (weight != null) found.weight = weight;
    if (slant != null) found.slant = slant;
    if (underline != null) found.underline = underline;
    if (strike != null) found.strike = strike;
    if (display != null) found.display = display;
    resolved.set(key, found);
    return found;
  };
}

function odtHtml(files: Record<string, Uint8Array>, textOnly: boolean) {
  if (!files['content.xml']) throw new Error('WRITING_FORMAT');
  const parsed = parseXml(files['content.xml']);
  const container = [...parsed.documentElement.children].find(node => node.namespaceURI === officeNs && node.localName === 'body');
  const body = container && [...container.children].find(node => node.namespaceURI === officeNs && node.localName === 'text');
  if (!body) throw new Error('WRITING_FORMAT');
  const named = files['styles.xml'] ? parseXml(files['styles.xml']) : undefined;
  const characterStyle = odtCharacterStyles(parsed, named);
  const ordered = new Set([...parsed.getElementsByTagNameNS(textNs, 'list-style')].filter(style =>
    style.getElementsByTagNameNS(textNs, 'list-level-style-number').length).map(style => style.getAttributeNS(styleNs, 'name')));

  function styled(text: string, { weight, slant, underline, strike }: CharacterStyle) {
    if (weight === 'bold') text = '<strong>' + text + '</strong>';
    if (slant === 'italic') text = '<em>' + text + '</em>';
    if (underline && underline !== 'none') text = '<u>' + text + '</u>';
    if (strike && strike !== 'none') text = '<s>' + text + '</s>';
    return text;
  }

  const hidden = (node: Element) => ['1', 'true'].includes(node.getAttributeNS(textNs, 'is-hidden') ?? '');
  const isParagraph = (node: Element) => node.namespaceURI === textNs && (node.localName === 'p' || node.localName === 'h');
  const hiddenParagraphs = new Set<Element>();
  for (const marker of body.getElementsByTagNameNS(textNs, 'hidden-paragraph')) {
    if (!hidden(marker)) continue;
    // A condition inside a note or comment belongs to its own paragraph.
    let owner = marker.parentElement;
    while (owner && !isParagraph(owner)) owner = owner.parentElement;
    if (owner) hiddenParagraphs.add(owner);
  }

  function convert(node: Node, inherited: CharacterStyle = {}, inParagraph = false): string {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
      return inParagraph ? styled(htmlText(node.textContent ?? ''), inherited) : '';
    }
    if (!(node instanceof Element)) return '';
    const { namespaceURI, localName } = node;
    // Annotations and tracked deletions can contain whole paragraphs of their own.
    if (namespaceURI === officeNs && node !== body || namespaceURI === svgNs) return '';
    const paragraph = isParagraph(node);
    let effective = inherited;
    if (namespaceURI === textNs) {
      if (localName === 'tracked-changes' || localName === 'deletion' || localName === 'script'
          || textOnly && localName === 'note-body' || hidden(node) || node.getAttributeNS(textNs, 'display') === 'none') return '';
      if (hiddenParagraphs.has(node)) return '';
      if (paragraph || localName === 'span' || localName === 'a') {
        const style = characterStyle(node.getAttributeNS(textNs, 'style-name'), paragraph ? 'paragraph' : 'text');
        if (style.display === 'none') return '';
        // Paragraph text properties act as defaults for its runs. An inner
        // span may reset one attribute while retaining the others.
        effective = { ...inherited, ...style };
      }
    }
    if (namespaceURI === drawNs && localName === 'image') {
      if (textOnly) return '';
      const href = node.getAttributeNS(xlink, 'href')?.replace(/^\.\//, '') ?? '';
      const asset = files[href];
      const extension = href.split('.').at(-1)?.toLowerCase();
      const type = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[extension ?? ''];
      if (!asset || !type) return '';
      const alt = node.parentElement?.getElementsByTagNameNS(svgNs, 'desc')[0]?.textContent ?? '';
      return '<img src="' + picture(asset, type) + '" alt="' + htmlText(alt) + '">';
    }
    const child = [...node.childNodes].map(child => convert(child, effective, paragraph || inParagraph)).join('');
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
      if (localName === 'tab') return styled('\t', effective);
      if (localName === 'a') return '<a href="' + htmlText(node.getAttributeNS(xlink, 'href') ?? '') + '">' + child + '</a>';
    }
    if (namespaceURI === tableNs) {
      if (localName === 'table') return wrap('table');
      if (localName === 'table-row') return wrap('tr');
      if (localName === 'table-cell') return wrap(node.parentElement?.parentElement?.localName === 'table-header-rows' ? 'th' : 'td');
    }
    return child;
  }
  const namedListStyles = named?.getElementsByTagNameNS(textNs, 'list-style') ?? [];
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
    ...officePackageLimits,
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

type WordNode = { type: string; children?: WordNode[]; noteType?: string; noteId?: string; anchor?: string; value?: string };

// Keep the inline links in their original positions. Mammoth appends a list
// of private note bodies whenever it encounters a noteReference.
export function bodyOnlyDocument(document: WordNode) {
  let number = 0;
  function visit(node: WordNode): WordNode {
    if (node.type === 'noteReference') {
      return { type: 'hyperlink', anchor: node.noteType + '-' + node.noteId,
        children: [{ type: 'text', value: '[' + (++number) + ']' }] };
    }
    if (node.children) node.children = node.children.filter(child => child.type !== 'commentReference').map(visit);
    return node;
  }
  return visit(document);
}

// Mammoth's XML reader normalizes literal NEL and line separators to LF.
// Character references preserve them without changing the original package.
function wordConversionFiles(files: Record<string, Uint8Array>) {
  const key = 'word/document.xml';
  const bytes = files[key];
  if (!bytes.includes(0x85) && !bytes.includes(0xa8)) return files;
  let xml: string;
  try { xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return files; }
  if (!/[\u0085\u2028]/u.test(xml) || xml.includes('<![CDATA[')) return files;
  const escaped = xml.replaceAll('\u0085', '&#133;').replaceAll('\u2028', '&#8232;');
  return { ...files, [key]: new TextEncoder().encode(escaped) };
}

// Mammoth preserves ordered lists but omits their starting numbers.
function restoreListStarts(html: string, files: Record<string, Uint8Array>) {
  const bytes = files['word/numbering.xml'];
  if (!bytes || !html.includes('<ol>')) return html;
  const numbering = parseXml(bytes);
  const attr = (node: Element, name: string) => node.getAttributeNS(word, name);
  const val = (node: Element, name: string) =>
    [...node.children].find(child => child.namespaceURI === word && child.localName === name)?.getAttributeNS(word, 'val');
  const definitions = new Map<string, number>(), overrides = new Map<string, number>();
  const instances = new Map<string, string>();
  for (const node of numbering.documentElement.children) {
    if (node.namespaceURI !== word) continue;
    const abstract = node.localName === 'abstractNum';
    if (!abstract && node.localName !== 'num') continue;
    const id = attr(node, abstract ? 'abstractNumId' : 'numId');
    if (!id) continue;
    if (!abstract) instances.set(id, val(node, 'abstractNumId') ?? '');
    for (const level of node.children) {
      if (level.namespaceURI !== word || level.localName !== (abstract ? 'lvl' : 'lvlOverride')) continue;
      const start = Number(val(level, abstract ? 'start' : 'startOverride'));
      if (Number.isSafeInteger(start)) (abstract ? definitions : overrides).set(id + ':' + (attr(level, 'ilvl') ?? '0'), start);
    }
  }
  if (html.indexOf('<ol>') === html.lastIndexOf('<ol>') &&
      ![...definitions.values(), ...overrides.values()].some(start => start > 1)) return html;

  const xml = parseXml(files['word/document.xml']);
  const markers = [...xml.getElementsByTagNameNS(word, 'numPr')].filter(node =>
    node.parentElement?.localName === 'pPr' && node.parentElement.parentElement?.localName === 'p' && val(node, 'numId') !== '0');
  const root = document.createElement('template');
  root.innerHTML = html;
  // Mammoth appends notes as a separate list outside the main story.
  const items = [...root.content.querySelectorAll('li')].filter(item => !item.closest('li[id^="footnote-"],li[id^="endnote-"]'));
  if (markers.length !== items.length) return html;
  const next = new Map<string, number>();
  let changed = false;
  for (const [index, marker] of markers.entries()) {
    const id = val(marker, 'numId');
    if (!id) return html;
    const level = val(marker, 'ilvl') ?? '0', key = id + ':' + level;
    const item = items[index], list = item.parentElement;
    if (list?.localName !== 'ol') continue;
    // A paragraph interrupts the HTML list without restarting its Word number.
    const initial = overrides.get(key) ?? definitions.get(instances.get(id) + ':' + level) ?? 1;
    const start = next.get(key) ?? initial;
    if (level === '0') next.set(key, start + 1);
    if (list.firstElementChild === item && start > 1 && start < 1e9) {
      list.setAttribute('start', String(start));
      changed = true;
    }
  }
  return changed ? root.innerHTML : html;
}

function continuationStyles(files: Record<string, Uint8Array>) {
  const styles = files['word/styles.xml'];
  if (!styles || !files['word/numbering.xml']) return [];
  const rules = new Set<string>();
  for (const [id, depth, tag] of new TextDecoder().decode(styles).matchAll(/LingfernList([0-8])(P|H[1-6])\b/g)) {
    const path = 'ul|ol > li > '.repeat(Number(depth) + 1);
    rules.add('p.' + id + ' => ' + path + tag.toLowerCase() + ':fresh');
  }
  return [...rules];
}

export async function wordHtml(files: Record<string, Uint8Array>, {
  styleMap, textOnly = false, keepEmpty = false, projection = false, printing = false, exporting = false, bodyOnly = false,
}: { styleMap?: string[]; textOnly?: boolean; keepEmpty?: boolean; projection?: boolean; printing?: boolean; exporting?: boolean; bodyOnly?: boolean } = {}) {
  assertWordPackage(files);
  const { convertToHtml, images } = await loadWordReader(() => import('mammoth'));
  let imageSize = 0;
  let withoutImages = textOnly;
  // Convert validated members without resolving external links.
  const result = await convertToHtml({ arrayBuffer: new Uint8Array(zipSync(wordConversionFiles(files), { level: 0 })).buffer }, {
    externalFileAccess: false, includeEmbeddedStyleMap: false, ignoreEmptyParagraphs: !keepEmpty,
    ...(bodyOnly && { transformDocument: bodyOnlyDocument }),
    // HTMLCode also represents blocks and must keep its plain-text projection.
    styleMap: [...(styleMap ?? []), ...continuationStyles(files), 'r.LingfernInlineCode => code', 'p.LingfernQuote => blockquote > p:fresh',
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
      if (projection && (base64.length > officeImageLimit * 4 / 3 || imageSize > writingLimit)) {
        withoutImages = true;
        return { src: '' };
      }
      // Exports resize pictures after conversion. Keep the same total budget as print.
      if ((printing || exporting) ? imageSize > writingDocxLimit * 4 / 3 : base64.length > officeImageLimit * 4 / 3) throw new Error('WRITING_IMAGE');
      return { src: 'data:' + image.contentType + ';base64,' + base64 };
    }),
  });
  if (result.messages.some(message => message.type === 'error')) throw new Error('WRITING_FORMAT');
  const html = withoutImages ? result.value.replace(/<img\b[^>]*>/gi, '') : result.value;
  return restoreListStarts(html, files);
}
