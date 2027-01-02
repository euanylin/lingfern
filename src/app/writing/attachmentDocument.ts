import { unpackZip } from '../../data/zip';
import { officePackageLimits, writingAttachmentTextLimit } from '../../shared/writing';
import { decodeWritingText } from './files';
import { importDocument } from './formats';

const elements = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS('*', name)];
const children = (node: Element, name: string) => [...node.children].filter(child => child.namespaceURI === node.namespaceURI && child.localName === name);
const enabled = (value: string | null | undefined) => /^(?:true|1|on)$/i.test(value?.trim() ?? '');
const hidden = (node: Element) => enabled(node.getAttribute('hidden'));
const zeroSize = (node: Element, attribute: string) => Number(node.getAttribute(attribute)?.trim() || NaN) === 0;

function parseXml(bytes: Uint8Array) {
  const source = decodeWritingText(bytes);
  if (/<!DOCTYPE/i.test(source)) throw new Error('ATTACHMENT_TYPE');
  const xml = new DOMParser().parseFromString(source, 'application/xml');
  if (xml.doctype || elements(xml, 'parsererror').length) throw new Error('ATTACHMENT_TYPE');
  return xml;
}

const presentationNamespaces = [
  'http://schemas.openxmlformats.org/presentationml/2006/main',
  'http://purl.oclc.org/ooxml/presentationml/main',
];
const drawingNamespaces = [
  'http://schemas.openxmlformats.org/drawingml/2006/main',
  'http://purl.oclc.org/ooxml/drawingml/main',
];
const spreadsheetNamespaces = [
  'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  'http://purl.oclc.org/ooxml/spreadsheetml/main',
];
const documentRelationshipNamespaces = [
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  'http://purl.oclc.org/ooxml/officeDocument/relationships',
];
const packageRelationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships';

function packagePart(root: 'ppt' | 'xl', target: string) {
  // Resolve package-relative paths without interpreting external URLs or fragments.
  if (!target || target.startsWith('//') || /[\\:?#]/.test(target)) throw new Error('ATTACHMENT_TYPE');
  const path: string[] = target.startsWith('/') ? [] : [root];
  for (const raw of target.replace(/^\//, '').split('/')) {
    const part = decodeURIComponent(raw);
    if (!part || /[\\/:?#]/.test(part)) throw new Error('ATTACHMENT_TYPE');
    if (part === '.') continue;
    if (part === '..') {
      if (!path.length) throw new Error('ATTACHMENT_TYPE');
      path.pop();
    } else {
      path.push(part);
    }
  }
  const name = path.join('/');
  if (!name.endsWith('.xml')) throw new Error('ATTACHMENT_TYPE');
  return name;
}

function relationshipsById(relationFile: Uint8Array) {
  if (!relationFile) throw new Error('ATTACHMENT_TYPE');
  const relationships = parseXml(relationFile).documentElement;
  if (relationships.namespaceURI !== packageRelationshipNamespace || relationships.localName !== 'Relationships') throw new Error('ATTACHMENT_TYPE');
  const byId = new Map<string, Element>();
  for (const relation of relationships.children) {
    if (relation.namespaceURI !== packageRelationshipNamespace || relation.localName !== 'Relationship') continue;
    const id = relation.getAttribute('Id');
    if (!id || byId.has(id)) throw new Error('ATTACHMENT_TYPE');
    byId.set(id, relation);
  }
  return byId;
}

function referencedParts(files: Record<string, Uint8Array>, slides: boolean) {
  const root = slides ? 'ppt' : 'xl';
  const kind = slides ? 'presentation' : 'workbook';
  const manifest = files[root + '/' + kind + '.xml'];
  // Older exports without a workbook only provide numbered worksheet parts.
  if (!manifest && !slides && !files['xl/_rels/workbook.xml.rels']) {
    const sections = Object.entries(files).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
      .flatMap(([name, bytes]) => {
        const match = /^xl\/worksheets\/sheet(\d+)\.xml$/.exec(name);
        return match ? [{ title: 'Sheet ' + match[1], bytes }] : [];
      });
    return { sections, strings: files['xl/sharedStrings.xml'] };
  }
  if (!manifest) throw new Error('ATTACHMENT_TYPE');
  const doc = parseXml(manifest).documentElement;
  const ns = doc.namespaceURI;
  if (!ns || !(slides ? presentationNamespaces : spreadsheetNamespaces).includes(ns) || doc.localName !== kind) throw new Error('ATTACHMENT_TYPE');
  const list = [...doc.children].find(child => child.namespaceURI === ns && child.localName === (slides ? 'sldIdLst' : 'sheets'));
  const parts = list ? [...list.children].filter(child => child.namespaceURI === ns && child.localName === (slides ? 'sldId' : 'sheet')) : [];
  const byId = relationshipsById(files[root + '/_rels/' + kind + '.xml.rels']);
  const isType = (relation: Element, type: string) => documentRelationshipNamespaces.some(uri => relation.getAttribute('Type') === uri + '/' + type);
  function readPart(relation: Element) {
    const mode = relation.getAttribute('TargetMode');
    if (mode !== null && mode !== 'Internal') throw new Error('ATTACHMENT_TYPE');
    const bytes = files[packagePart(root, relation.getAttribute('Target') ?? '')];
    if (!bytes) throw new Error('ATTACHMENT_TYPE');
    return bytes;
  }
  const sections = parts.flatMap((part, index) => {
    if (!slides && ['hidden', 'veryHidden'].includes(part.getAttribute('state')?.trim() ?? '')) return [];
    const id = documentRelationshipNamespaces.map(uri => part.getAttributeNS(uri, 'id')).find(Boolean);
    const relation = id ? byId.get(id) : undefined;
    if (!relation) throw new Error('ATTACHMENT_TYPE');
    if (!slides && isType(relation, 'chartsheet')) return [];
    if (!isType(relation, slides ? 'slide' : 'worksheet')) throw new Error('ATTACHMENT_TYPE');
    const name = !slides && part.getAttribute('name');
    const title = (slides ? 'Slide ' : 'Sheet ') + (index + 1) + (name ? ' · ' + name : '');
    return [{ title, bytes: readPart(relation) }];
  });
  const strings = !slides && [...byId.values()].find(rel => isType(rel,'sharedStrings'));
  return { sections, strings: strings ? readPart(strings) : undefined };
}

function slideParagraphs(slide: Element) {
  if (/^(?:0|false|off)$/i.test(slide.getAttribute('show')?.trim() ?? '')) return [];
  const scene = children(slide, 'cSld')[0];
  const shapes = scene && children(scene, 'spTree')[0];
  if (!shapes) return [];
  // A non-visual property belongs to its enclosing shape or group.
  const concealed = new Set<Element>();
  for (const property of shapes.getElementsByTagNameNS(slide.namespaceURI, 'cNvPr')) {
    const shape = property.parentElement?.parentElement;
    if (shape && hidden(property)) concealed.add(shape);
  }
  // A compatibility branch and its fallback represent the same content.
  const understood = [...presentationNamespaces, ...drawingNamespaces, ...documentRelationshipNamespaces];
  for (const group of shapes.getElementsByTagNameNS('http://schemas.openxmlformats.org/markup-compatibility/2006', 'AlternateContent')) {
    const active = children(group, 'Choice').find(choice => {
      const required = choice.getAttribute('Requires')?.trim();
      return required && required.split(/\s+/).every(prefix => understood.includes(choice.lookupNamespaceURI(prefix) ?? ''));
    }) ?? children(group, 'Fallback')[0];
    for (const branch of group.children) if (branch !== active) concealed.add(branch);
  }
  return elements(shapes, 'p').filter(paragraph => {
    if (!drawingNamespaces.includes(paragraph.namespaceURI ?? '') || paragraph.parentElement?.localName !== 'txBody') return false;
    for (let node: Element | null = paragraph.parentElement; node; node = node.parentElement) {
      if (node.localName === 'extLst' || concealed.has(node)) return false;
    }
    return true;
  });
}

// Direct text runs exclude phonetic hints and extension data.
function textRuns(node: Element, slide = false) {
  return [...node.children].map(run => {
    if (run.namespaceURI !== node.namespaceURI) return '';
    if (slide && run.localName === 'br') return '\n';
    if (!slide && run.localName === 't') return run.textContent ?? '';
    return run.localName === 'r' || slide && run.localName === 'fld' ? children(run, 't')[0]?.textContent ?? '' : '';
  }).join('');
}

function hiddenColumns(sheet: Element) {
  let columns: Uint8Array | undefined;
  for (const group of children(sheet, 'cols')) for (const col of children(group, 'col')) {
    if (!hidden(col) && !zeroSize(col, 'width')) continue;
    const first = Number(col.getAttribute('min')), last = Number(col.getAttribute('max'));
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first) throw new Error('ATTACHMENT_TYPE');
    // XLSX columns run from A (1) to XFD (16384).
    columns ??= new Uint8Array(16385);
    columns.fill(1, first, last + 1);
  }
  return columns;
}

function columnNumber(address: string) {
  const letters = /^([A-Z]{1,3})\d+$/i.exec(address)?.[1].toUpperCase();
  if (!letters) throw new Error('ATTACHMENT_TYPE');
  let number = 0;
  for (const letter of letters) number = number * 26 + letter.charCodeAt(0) - 64;
  return number;
}

function cellText(cell: Element, strings: string[]) {
  const raw = children(cell, 'v')[0]?.textContent ?? '';
  const kind = cell.getAttribute('t');
  if (kind === 'inlineStr') return textRuns(children(cell, 'is')[0] ?? cell);
  if (kind === 's' && raw) {
    if (!/^\d+$/.test(raw) || strings[Number(raw)] === undefined) throw new Error('ATTACHMENT_TYPE');
    return strings[Number(raw)];
  }
  if (kind === 'b' && (raw === '0' || raw === '1')) return raw === '1' ? 'TRUE' : 'FALSE';
  const formula = children(cell, 'f')[0]?.textContent;
  return raw || (formula ? '=' + formula : '');
}

export async function attachmentDocumentText(file: File, extension: string) {
  if (extension === 'odt' || extension === 'rtf') return importDocument(file, true);

  // Read only document XML, never macros or embedded objects.
  const files = unpackZip(new Uint8Array(await file.arrayBuffer()), {
    ...officePackageLimits, allowDirectories: true, officeNames: true,
    allowName: name => name.length <= 240, error: 'ATTACHMENT',
  });
  const slides = extension.startsWith('ppt');
  const { sections: sectionsInOrder, strings: sharedStrings } = referencedParts(files, slides);
  const strings = !slides && sharedStrings ? children(parseXml(sharedStrings).documentElement, 'si').map(item => textRuns(item)) : [];
  const sections: string[] = [];
  let length = 0;
  for (const { title, bytes } of sectionsInOrder) {
    const xml = parseXml(bytes).documentElement;
    if (slides && (!presentationNamespaces.includes(xml.namespaceURI ?? '') || xml.localName !== 'sld')) throw new Error('ATTACHMENT_TYPE');
    if (!slides && (xml.localName !== 'worksheet' || (xml.namespaceURI && !spreadsheetNamespaces.includes(xml.namespaceURI)))) throw new Error('ATTACHMENT_TYPE');
    const heading = '[' + title + ']\n';
    const lines: string[] = [];
    const columns = slides ? undefined : hiddenColumns(xml);
    const hiddenByDefault = !slides && enabled(children(xml, 'sheetFormatPr')[0]?.getAttribute('zeroHeight'));
    const rows = slides ? slideParagraphs(xml) : children(children(xml, 'sheetData')[0] ?? xml, 'row');
    for (const row of rows) {
      if (!slides && (hidden(row) || zeroSize(row, 'ht') || hiddenByDefault && !row.hasAttribute('hidden'))) continue;
      const cells: string[] = [];
      let column = 0;
      for (const cell of slides ? [row] : children(row, 'c')) {
        const address = !slides && cell.getAttribute('r');
        if (columns) {
          // A missing address follows the preceding cell, even when it was empty.
          column = address ? columnNumber(address) : column + 1;
          if (columns[column]) continue;
        }
        const value = slides ? textRuns(cell, true) : cellText(cell, strings);
        if (!value) continue;
        const line = address ? address + ': ' + value : value;
        const separator = lines.length || cells.length ? 1 : heading.length + (sections.length ? 2 : 0);
        length += line.length + separator;
        if (length > writingAttachmentTextLimit) throw new Error('ATTACHMENT_SIZE');
        cells.push(line);
      }
      if (cells.length) lines.push(cells.join('\t'));
    }
    if (lines.length) sections.push(heading + lines.join('\n'));
  }
  return sections.join('\n\n');
}
