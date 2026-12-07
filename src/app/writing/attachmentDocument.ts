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
  const path = slides ? /^ppt\/slides\/slide(\d+)\.xml$/ : /^xl\/worksheets\/sheet(\d+)\.xml$/;
  const sharedStrings = files['xl/sharedStrings.xml'];
  const strings = !slides && sharedStrings ? elements(parseXml(sharedStrings), 'si').map(textRuns) : [];
  const sections: string[] = [];
  let length = 0;
  for (const [name, bytes] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) {
    const match = path.exec(name);
    if (!match) continue;
    const xml = parseXml(bytes);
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
    if (text) sections.push(`[${slides ? 'Slide' : 'Sheet'} ${match[1]}]\n${text}`);
  }
  return sections.join('\n\n');
}
