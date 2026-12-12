import { unpackZip } from '../../data/zip';
import { importDocument, zipImportLimit } from './formats';

const decoder = new TextDecoder('utf-8', { fatal: true });
const elements = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS('*', name)];
const textRuns = (node: Element) => elements(node, 't').map(run => run.textContent ?? '').join('');

function parseXml(bytes: Uint8Array) {
  const xml = new DOMParser().parseFromString(decoder.decode(bytes), 'application/xml');
  if (xml.doctype || elements(xml, 'parsererror').length) throw new Error('ATTACHMENT_TYPE');
  return xml;
}

const presentationNamespaces = [
  'http://schemas.openxmlformats.org/presentationml/2006/main',
  'http://purl.oclc.org/ooxml/presentationml/main',
];
const documentRelationshipNamespaces = [
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  'http://purl.oclc.org/ooxml/officeDocument/relationships',
];
const packageRelationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships';

function slidePart(target: string) {
  // Resolve package-relative paths without interpreting external URLs or fragments.
  if (!target || target.startsWith('//') || /[\\:?#]/.test(target)) throw new Error('ATTACHMENT_TYPE');
  const path = target.startsWith('/') ? [] : ['ppt'];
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

function slidesInPresentationOrder(files: Record<string, Uint8Array>) {
  const manifest = files['ppt/presentation.xml'];
  if (!manifest) throw new Error('ATTACHMENT_TYPE');
  const presentation = parseXml(manifest).documentElement;
  const ns = presentation.namespaceURI;
  if (!ns || !presentationNamespaces.includes(ns) || presentation.localName !== 'presentation') throw new Error('ATTACHMENT_TYPE');
  const list = [...presentation.children].find(child => child.namespaceURI === ns && child.localName === 'sldIdLst');
  const slideIds = list ? [...list.children].filter(child => child.namespaceURI === ns && child.localName === 'sldId') : [];
  if (!slideIds.length) return [];

  const relationFile = files['ppt/_rels/presentation.xml.rels'];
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
  return slideIds.map((slideId, index) => {
    const id = documentRelationshipNamespaces.map(uri => slideId.getAttributeNS(uri, 'id')).find(Boolean);
    const relation = id ? byId.get(id) : undefined;
    const mode = relation?.getAttribute('TargetMode');
    if (!relation || (mode !== null && mode !== 'Internal') || !documentRelationshipNamespaces.some(uri => relation.getAttribute('Type') === uri + '/slide')) throw new Error('ATTACHMENT_TYPE');
    const bytes = files[slidePart(relation.getAttribute('Target') ?? '')];
    if (!bytes) throw new Error('ATTACHMENT_TYPE');
    return { number: String(index + 1), bytes };
  });
}

export async function attachmentDocumentText(file: File, extension: string) {
  if (extension === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return pdfText(new Uint8Array(await file.arrayBuffer()));
  }
  if (extension === 'docm') {
    return importDocument(new File([file], 'attachment.docx'));
  }
  if (extension === 'docx' || extension === 'odt' || extension === 'rtf') return importDocument(file);

  // Read only document XML, never macros or embedded objects.
  const files = unpackZip(new Uint8Array(await file.arrayBuffer()), {
    ...zipImportLimit, maxFiles: 350, allowDirectories: true, officeNames: true,
    allowName: name => name.length <= 240, error: 'ATTACHMENT',
  });
  const slides = extension.startsWith('ppt');
  const sectionsInOrder = slides ? slidesInPresentationOrder(files) : Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .flatMap(([name, bytes]) => {
      const match = /^xl\/worksheets\/sheet(\d+)\.xml$/.exec(name);
      return match ? [{ number: match[1], bytes }] : [];
    });
  const sharedStrings = files['xl/sharedStrings.xml'];
  const strings = !slides && sharedStrings ? elements(parseXml(sharedStrings), 'si').map(textRuns) : [];
  const sections: string[] = [];
  let length = 0;
  for (const { number, bytes } of sectionsInOrder) {
    const xml = parseXml(bytes).documentElement;
    if (slides && (!presentationNamespaces.includes(xml.namespaceURI ?? '') || xml.localName !== 'sld')) throw new Error('ATTACHMENT_TYPE');
    const lines = slides ? elements(xml, 'p').map(textRuns) : elements(xml, 'row').map(row =>
      elements(row, 'c').map(cell => {
        const raw = elements(cell, 'v')[0]?.textContent ?? '';
        const kind = cell.getAttribute('t');
        const value = kind === 's' ? strings[Number(raw)] ?? '' : kind === 'inlineStr' ? textRuns(cell) : raw;
        return value ? `${cell.getAttribute('r') ?? ''}: ${value}` : '';
      }).filter(Boolean).join('\t'));
    const text = lines.filter(Boolean).join('\n');
    length += text.length;
    if (length > 200_000) throw new Error('ATTACHMENT_SIZE');
    if (text) sections.push(`[${slides ? 'Slide' : 'Sheet'} ${number}]\n${text}`);
  }
  return sections.join('\n\n');
}
