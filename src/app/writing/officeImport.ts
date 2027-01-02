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
      if (style.namespaceURI !== styleNs || family !== 'text' && family !== 'paragraph') continue;
      if (style.localName === 'style' && name) result.set(family + ':' + name, style);
      if (style.localName === 'default-style' && section === 'styles') result.set(family + ':', style);
    }
    return result;
  }
  const common = styles(named, 'styles');
  const automatic = styles(content, 'automatic-styles');
  const resolved = new Map<string, CharacterStyle>();
  function resolve(name: string, family: 'text' | 'paragraph'): CharacterStyle {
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
  }
  // Apply defaults once, before the paragraph and its nested spans override them.
  const defaults = { ...resolve('', 'text'), ...resolve('', 'paragraph') };
  return (name: string | null, family: 'text' | 'paragraph') => {
    const style = name ? resolve(name, family) : {};
    return family === 'paragraph' ? { ...defaults, ...style } : style;
  };
}

function odtTableParts() {
  const tables = new WeakMap<Element, { rows: number; column: number; widths: number[]; repeated: boolean }>();
  let copies = writingLimit;
  let padded = officePackageLimits.maxExpanded;
  return (node: Element, html: string) => {
    if (node.localName === 'table') {
      const layout = tables.get(node);
      if (layout?.repeated) {
        // Markdown pads every row to the widest cell in each column.
        const width = layout.widths.reduce((total, size) => total + size + 3, 2);
        padded -= width * (layout.rows + 2);
        if (padded < 0) throw new Error('WRITING_SIZE');
      }
      return html;
    }
    const row = node.localName === 'table-row';
    const raw = node.getAttributeNS(tableNs, row ? 'number-rows-repeated' : 'number-columns-repeated')?.trim() ?? '1';
    if (!/^\+?\d+$/.test(raw) || Number(raw) < 1) throw new Error('WRITING_FORMAT');
    const count = Number(raw);
    copies -= (count - 1) * html.length;
    if (copies < 0) throw new Error('WRITING_SIZE');
    let table = node.parentElement;
    while (table && (table.namespaceURI !== tableNs || table.localName !== 'table')) table = table.parentElement;
    if (!table) throw new Error('WRITING_FORMAT');
    let layout = tables.get(table);
    if (!layout) {
      layout = { rows: 0, column: 0, widths: [], repeated: false };
      tables.set(table, layout);
    }
    if (count > 1) layout.repeated = true;
    if (row) {
      layout.rows += count;
      layout.column = 0;
    } else {
      for (let i = 0; i < count; i++) {
        const column = layout.column++;
        layout.widths[column] = Math.max(layout.widths[column] ?? 0, html.length);
      }
    }
    return html.repeat(count);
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
  const tablePart = odtTableParts();
  const ordered = new Set([...parsed.getElementsByTagNameNS(textNs, 'list-style')].filter(style =>
    style.getElementsByTagNameNS(textNs, 'list-level-style-number').length).map(style => style.getAttributeNS(styleNs, 'name')));

  function styled(text: string, { weight, slant, underline, strike }: CharacterStyle) {
    if (weight === 'bold') text = '<strong>' + text + '</strong>';
    if (slant === 'italic') text = '<em>' + text + '</em>';
    if (underline && underline !== 'none') text = '<u>' + text + '</u>';
    if (strike && strike !== 'none') text = '<s>' + text + '</s>';
    return text;
  }

  const hidden = (node: Element) => ['1', 'true'].includes(node.getAttributeNS(textNs, 'is-hidden') ?? '')
    || node.getAttributeNS(textNs, 'display') === 'none';
  const isParagraph = (node: Element) => node.namespaceURI === textNs && (node.localName === 'p' || node.localName === 'h');
  const hiddenParagraphs = new Set<Element>();
  for (const marker of body.getElementsByTagNameNS(textNs, 'hidden-paragraph')) {
    if (!hidden(marker)) continue;
    // A condition inside a note or comment belongs to its own paragraph.
    let owner = marker.parentElement;
    while (owner && !isParagraph(owner)) owner = owner.parentElement;
    if (owner) hiddenParagraphs.add(owner);
  }

  function startValue(node?: Element) {
    const value = node?.getAttributeNS(textNs, 'start-value')?.trim();
    return value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
  }

  const literalLists = new Set<Element>();
  const numberedLists = new Map<string, number>();
  const previousLists = new WeakMap<Element, Map<string, number>>();
  function orderedList(list: Element, inherited: CharacterStyle, { rule, name, scope }: ReturnType<typeof listRule>) {
    const reference = list.getAttributeNS(textNs, 'continue-list');
    const resume = ['true', '1'].includes(list.getAttributeNS(textNs, 'continue-numbering') ?? '');
    const previous = previousLists.get(scope) ?? new Map<string, number>();
    const next = reference ? numberedLists.get(reference) : resume ? previous.get(name) : undefined;
    const runs: { start: number; items: string[] }[] = [];
    let header = '';
    for (const item of list.children) {
      if (item.namespaceURI !== textNs || item.localName !== 'list-item') {
        header += convert(item, inherited);
        continue;
      }
      if (hidden(item)) continue;
      const body = convert(item, inherited, false, true);
      const run = runs.at(-1), start = startValue(item);
      if (!run || start !== undefined && start !== run.start + run.items.length) {
        runs.push({ start: start ?? next ?? startValue(rule) ?? 1, items: [body] });
      } else run.items.push(body);
    }
    const last = runs.at(-1);
    if (last) {
      const after = last.start + last.items.length;
      previous.set(name, after);
      previousLists.set(scope, previous);
      const id = list.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'id');
      if (id) numberedLists.set(id, after);
    }
    // Markdown normalizes zero to one and Word's index accepts at most nine digits.
    const literal = literalLists.has(list) || runs.some(({ start, items }) => !start || start + items.length > 1e9);
    // The Markdown parser merges restarts inside ordered lists. Preserve outer labels as text.
    if (runs.length > 1 || literal) {
      for (let parent = list.parentElement; parent; parent = parent.parentElement) {
        if (literalLists.has(parent)) break;
        if (parent.namespaceURI === textNs && parent.localName === 'list') literalLists.add(parent);
      }
    }
    if (literal) return header + runs.flatMap(({ start, items }) => items.map((body, i) => {
      const prefix = '<p>' + (start + i) + '.';
      return body.startsWith('<p>') ? prefix + ' ' + body.slice(3) : prefix + '</p>' + body;
    })).join('');
    // Markdown needs a nonempty paragraph between adjacent ordered lists.
    return header + runs.map(({ start, items }) => {
      const tag = start === 1 ? '<ol>' : '<ol start="' + start + '">';
      return tag + '<li>' + items.join('</li><li>') + '</li></ol>';
    }).join('<p>&#160;</p>');
  }

  function convert(node: Node, inherited: CharacterStyle = {}, inParagraph = false, itemBody = false): string {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
      return inParagraph && inherited.display !== 'none' ? styled(htmlText(node.textContent ?? ''), inherited) : '';
    }
    if (!(node instanceof Element)) return '';
    const { namespaceURI, localName } = node;
    // Annotations and tracked deletions can contain whole paragraphs of their own.
    if (namespaceURI === officeNs && node !== body || namespaceURI === svgNs) return '';
    const paragraph = isParagraph(node);
    const span = namespaceURI === textNs && (localName === 'span' || localName === 'a');
    if (inherited.display === 'none' && !span) return '';
    let effective = inherited;
    if (namespaceURI === textNs) {
      if (localName === 'tracked-changes' || localName === 'deletion' || localName === 'script'
          || textOnly && localName === 'note-body' || hidden(node)) return '';
      if (hiddenParagraphs.has(node)) return '';
      if (paragraph || span) {
        const style = characterStyle(node.getAttributeNS(textNs, 'style-name'), paragraph ? 'paragraph' : 'text');
        effective = { ...inherited, ...style };
      }
      if (localName === 'list') {
        const style = listRule(node);
        if (style.rule ? style.rule.localName === 'list-level-style-number' :
          ordered.has(style.name) || numberedLists.has(node.getAttributeNS(textNs, 'continue-list') ?? ''))
          return orderedList(node, inherited, style);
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
    const covered = namespaceURI === tableNs && localName === 'covered-table-cell';
    const child = covered ? '' : [...node.childNodes].map(child => convert(child, effective, paragraph || inParagraph)).join('');
    if (effective.display === 'none' && (!child || span)) return child;
    const wrap = (tag: string) => '<' + tag + '>' + child + '</' + tag + '>';
    if (namespaceURI === textNs) {
      if (localName === 'h') return wrap('h' + Math.min(6, Math.max(1, Number(node.getAttributeNS(textNs, 'outline-level')) || 1)));
      if (localName === 'p') return wrap('p');
      if (localName === 'list') return wrap('ul');
      if (localName === 'list-item') return itemBody ? child : wrap('li');
      if (localName === 'line-break') return '<br>';
      if (localName === 's') return styled(' '.repeat(Math.min(100, Math.max(1, Number(node.getAttributeNS(textNs, 'c')) || 1))), effective);
      if (localName === 'tab') return styled('\t', effective);
      if (localName === 'a') return textOnly ? child : '<a href="' + htmlText(node.getAttributeNS(xlink, 'href') ?? '') + '">' + child + '</a>';
    }
    if (namespaceURI === tableNs) {
      if (localName === 'table') return tablePart(node, wrap('table'));
      if (localName === 'table-row') return tablePart(node, wrap('tr'));
      if (localName === 'table-cell' || covered)
        return tablePart(node, wrap(node.parentElement?.parentElement?.localName === 'table-header-rows' ? 'th' : 'td'));
    }
    return child;
  }
  const namedListStyles = named?.getElementsByTagNameNS(textNs, 'list-style') ?? [];
  const listStyles = new Map([...namedListStyles, ...parsed.getElementsByTagNameNS(textNs, 'list-style')].map(style =>
    [style.getAttributeNS(styleNs, 'name'), [...style.children].filter(rule => rule.namespaceURI === textNs && rule.localName.startsWith('list-level-style-'))] as const));

  function listRule(list: Element) {
    const names: string[] = [];
    let scope: Element = list.ownerDocument.documentElement;
    let depth = 0;
    for (let node: Element | null = list; node; node = node.parentElement) {
      if (node.namespaceURI === textNs && node.localName === 'list') {
        depth++;
        if (depth === 2) scope = node;
        const name = node.getAttributeNS(textNs, 'style-name');
        if (name && !names.includes(name)) names.push(name);
      }
      if (node.namespaceURI === tableNs && ['table-cell', 'covered-table-cell'].includes(node.localName)
        || node.namespaceURI === drawNs && node.localName === 'text-box') {
        if (depth === 1) scope = node;
        break;
      }
    }
    const level = (rule: Element) => Number(rule.getAttributeNS(textNs, 'level'));
    for (const name of names) {
      const exact = listStyles.get(name)?.find(rule => level(rule) === depth);
      if (exact) return { rule: exact, name, scope };
    }
    // Lingfern's own exports use a single named rule at every nesting level.
    const rule = listStyles.get(names[0])?.filter(rule => level(rule) > 0 && level(rule) < depth)
      .sort((a, b) => level(b) - level(a))[0];
    return { rule, name: names[0] ?? '', scope };
  }
  return convert(body).replace(/<\/ol>(?=(?:<p>\s*<\/p>)*<ol[ >])/g, '</ol><p>&#160;</p>');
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

// Keep note numbers without letting Mammoth append private note bodies.
export function bodyOnlyDocument(document: WordNode, textOnly = false) {
  let number = 0;
  function visit(node: WordNode): WordNode {
    if (node.type === 'noteReference') {
      return { type: 'hyperlink', anchor: node.noteType + '-' + node.noteId,
        children: [{ type: 'text', value: '[' + (++number) + ']' }] };
    }
    if (node.children) node.children = node.children.flatMap(child => {
      if (child.type === 'commentReference') return [];
      const part = visit(child);
      return textOnly && part.type === 'hyperlink' ? part.children ?? [] : part;
    });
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
function restoreListStarts(html: string, files: Record<string, Uint8Array>, projection: boolean) {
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
      const value = val(level, abstract ? 'start' : 'startOverride');
      if (!value?.trim()) continue;
      const start = Number(value);
      if (Number.isSafeInteger(start)) (abstract ? definitions : overrides).set(id + ':' + (attr(level, 'ilvl') ?? '0'), start);
    }
  }
  // Keep the saved Markdown projection stable. It cannot represent negative
  // markers or distinguish adjacent lists with the same delimiter.
  const customStart = (start: number) => Math.abs(start) < 1e9 && (projection ? start > 1 : start !== 1);
  if ((projection || instances.size < 2) && html.indexOf('<ol>') === html.lastIndexOf('<ol>') &&
      ![...definitions.values(), ...overrides.values()].some(customStart)) return html;

  const xml = parseXml(files['word/document.xml']);
  const markers = [...xml.getElementsByTagNameNS(word, 'numPr')].filter(node =>
    node.parentElement?.localName === 'pPr' && node.parentElement.parentElement?.localName === 'p' && val(node, 'numId') !== '0');
  const root = document.createElement('template');
  root.innerHTML = html;
  // Mammoth appends notes as a separate list outside the main story.
  const items = [...root.content.querySelectorAll('li')].filter(item => !item.closest('li[id^="footnote-"],li[id^="endnote-"]'));
  if (markers.length !== items.length) return html;
  const next = new Map<string, number>();
  const last = projection ? undefined : new Map<Element, string>();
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
    // Mammoth merges adjacent numbering instances. Move the completed
    // prefix once so later entries and any nested lists keep their parents.
    const previous = last?.get(list);
    if (previous && previous !== key) {
      const prefix = list.cloneNode(false) as Element;
      list.parentNode!.insertBefore(prefix, list);
      while (list.firstChild && list.firstChild !== item) prefix.appendChild(list.firstChild);
      list.removeAttribute('start');
      changed = true;
    }
    last?.set(list, key);
    if (list.firstElementChild === item && customStart(start)) {
      list.setAttribute('start', String(start));
      changed = true;
    }
  }
  return changed ? root.innerHTML : html;
}

function paragraphStyles(files: Record<string, Uint8Array>) {
  const styles = files['word/styles.xml'];
  if (!styles) return [];
  const xml = new TextDecoder().decode(styles);
  const rules = new Set<string>();
  for (const id of new Set(xml.match(/LingfernQuote(?:Start)?(?:H[1-6])?\b/g))) {
    const quote = id.includes('Start') ? 'blockquote:fresh > ' : 'blockquote > ';
    const heading = id.match(/H[1-6]$/)?.[0];
    if (!heading && files['word/numbering.xml']) for (let level = 1; level <= 9; level++) {
      const path = quote + 'ul|ol > li > '.repeat(level - 1);
      rules.add('p.' + id + ':ordered-list(' + level + ') => ' + path + 'ol > li:fresh');
      rules.add('p.' + id + ':unordered-list(' + level + ') => ' + path + 'ul > li:fresh');
    }
    if (id !== 'LingfernQuote') rules.add('p.' + id + ' => ' + quote + (heading?.toLowerCase() ?? 'p') + ':fresh');
  }
  if (files['word/numbering.xml']) for (const [id, quote, depth, tag] of xml.matchAll(/Lingfern(Quote)?List([0-8])(P|H[1-6])\b/g)) {
    const path = (quote ? 'blockquote > ' : '') + 'ul|ol > li > '.repeat(Number(depth) + 1);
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
  let exportSize = 0;
  let withoutImages = textOnly;
  // Convert validated members without resolving external links.
  const result = await convertToHtml({ arrayBuffer: new Uint8Array(zipSync(wordConversionFiles(files), { level: 0 })).buffer }, {
    externalFileAccess: false, includeEmbeddedStyleMap: false, ignoreEmptyParagraphs: !keepEmpty,
    ...(bodyOnly && { transformDocument: (document: WordNode) => bodyOnlyDocument(document, textOnly) }),
    // HTMLCode also represents blocks and must keep its plain-text projection.
    styleMap: [...(styleMap ?? []), ...paragraphStyles(files), 'r.LingfernInlineCode => code', 'p.LingfernQuote => blockquote > p:fresh',
      "p.LingfernSceneBreak => p[data-type='scene-break']:fresh"],
    convertImage: images.imgElement(async image => {
      let type = image.contentType;
      const extended = (printing || exporting) && /^image\/(svg\+xml|bmp)$/.test(type);
      if (withoutImages || (!extended && !/^image\/(png|jpeg|gif|webp)$/.test(type))) return { src: '' };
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
      if (exporting && !printing) {
        // Use an embedded PNG that all three export formats can also reopen.
        // Keep both the source and the converted payload within the print budget.
        if (extended) {
          const { wordPicturePng } = await import('./wordImages');
          base64 = await wordPicturePng(base64, type);
          type = 'image/png';
        }
        exportSize += base64.length;
        if (exportSize > writingDocxLimit * 4 / 3) throw new Error('WRITING_IMAGE');
      }
      return { src: 'data:' + type + ';base64,' + base64 };
    }),
  });
  if (result.messages.some(message => message.type === 'error')) throw new Error('WRITING_FORMAT');
  const html = withoutImages ? result.value.replace(/<img\b[^>]*>/gi, '') : result.value;
  return restoreListStarts(html, files, projection);
}
