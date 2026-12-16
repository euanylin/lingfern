import { unpackZip } from '../../data/zip';
import { importDocument, zipImportLimit } from './formats';

const decoder = new TextDecoder('utf-8', { fatal: true });
const elements = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS('*', name)];
const textRuns = (node: Element) => elements(node, 't').filter(run => run.parentElement?.localName !== 'rPh').map(run => run.textContent ?? '').join('');

function parseXml(bytes: Uint8Array) {
  const source = decoder.decode(bytes);
  if (/<!DOCTYPE/i.test(source)) throw new Error('ATTACHMENT_TYPE');
  const xml = new DOMParser().parseFromString(source, 'application/xml');
  if (xml.doctype || elements(xml, 'parsererror').length) throw new Error('ATTACHMENT_TYPE');
  return xml;
}

const presentationNamespaces = [
  'http://schemas.openxmlformats.org/presentationml/2006/main',
  'http://purl.oclc.org/ooxml/presentationml/main',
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
    if (!slides && ['hidden', 'veryHidden'].includes(part.getAttribute('state') ?? '')) return [];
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

function cellText(cell: Element, strings: string[]) {
  const raw = elements(cell, 'v')[0]?.textContent ?? '';
  const kind = cell.getAttribute('t');
  if (kind === 'inlineStr') return textRuns(cell);
  if (kind === 's' && raw) {
    if (!/^\d+$/.test(raw) || strings[Number(raw)] === undefined) throw new Error('ATTACHMENT_TYPE');
    return strings[Number(raw)];
  }
  if (kind === 'b' && (raw === '0' || raw === '1')) return raw === '1' ? 'TRUE' : 'FALSE';
  const formula = elements(cell, 'f')[0]?.textContent;
  return raw || (formula ? '=' + formula : '');
}

export async function attachmentDocumentText(file: File, extension: string) {
  if (extension === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return pdfText(new Uint8Array(await file.arrayBuffer()));
  }
  if (extension === 'docm') {
    return importDocument(new File([file], 'attachment.docx'), true);
  }
  if (extension === 'doc' || extension === 'docx' || extension === 'odt' || extension === 'rtf') return importDocument(file, true);

  // Read only document XML, never macros or embedded objects.
  const files = unpackZip(new Uint8Array(await file.arrayBuffer()), {
    ...zipImportLimit, maxFiles: 350, allowDirectories: true, officeNames: true,
    allowName: name => name.length <= 240, error: 'ATTACHMENT',
  });
  const slides = extension.startsWith('ppt');
  const { sections: sectionsInOrder, strings: sharedStrings } = referencedParts(files, slides);
  const strings = !slides && sharedStrings ? elements(parseXml(sharedStrings), 'si').map(textRuns) : [];
  const sections: string[] = [];
  let length = 0;
  for (const { title, bytes } of sectionsInOrder) {
    const xml = parseXml(bytes).documentElement;
    if (slides && (!presentationNamespaces.includes(xml.namespaceURI ?? '') || xml.localName !== 'sld')) throw new Error('ATTACHMENT_TYPE');
    if (!slides && (xml.localName !== 'worksheet' || (xml.namespaceURI && !spreadsheetNamespaces.includes(xml.namespaceURI)))) throw new Error('ATTACHMENT_TYPE');
    const lines: string[] = [];
    for (const row of elements(xml, slides ? 'p' : 'row')) {
      const cells: string[] = [];
      for (const cell of slides ? [row] : elements(row, 'c')) {
        const value = slides ? textRuns(cell) : cellText(cell, strings);
        if (!value) continue;
        const address = !slides && cell.getAttribute('r');
        const line = address ? address + ': ' + value : value;
        length += line.length + 1;
        if (length > 200_000) throw new Error('ATTACHMENT_SIZE');
        cells.push(line);
      }
      if (cells.length) lines.push(cells.join('\t'));
    }
    if (lines.length) sections.push('[' + title + ']\n' + lines.join('\n'));
  }
  return sections.join('\n\n');
}
