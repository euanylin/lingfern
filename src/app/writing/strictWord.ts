import { strToU8, zipSync } from 'fflate';
import { writingDocxLimit } from '../../shared/writing';
import { parseXml, WordEditUnsupported, word } from './wordRoundTrip';

const strict = 'http://purl.oclc.org/ooxml/';
const xmlns = 'http://www.w3.org/2000/xmlns/';
const rels = 'http://schemas.openxmlformats.org/package/2006/relationships';

function transitional(uri: string) {
  if (!uri.startsWith(strict)) return uri;
  const suffix = uri.slice(strict.length);
  if (!/^(?:wordprocessingml|drawingml|officeDocument)\//.test(suffix)) return uri;
  return 'http://schemas.openxmlformats.org/' + suffix.replace('/', '/2006/');
}

// Remap XML names and relationship types only. Preserve text, fields, link targets and
// unrelated custom XML.
function convertPart(source: XMLDocument) {
  const target = document.implementation.createDocument(null, '');
  function copy(node: Node): Node {
    if (!(node instanceof Element)) return target.importNode(node, true);
    const element = target.createElementNS(transitional(node.namespaceURI ?? ''), node.nodeName);
    for (const attribute of node.attributes) {
      const ns = transitional(attribute.namespaceURI ?? '');
      let value = attribute.value;
      if (ns === xmlns || (node.namespaceURI === rels && node.localName === 'Relationship' && attribute.name === 'Type')) {
        value = transitional(value);
      } else if (ns === word && attribute.localName === 'conformance' && value === 'strict') {
        value = 'transitional';
      }
      element.setAttributeNS(ns, attribute.name, value);
    }
    for (const child of node.childNodes) element.appendChild(copy(child));
    return element;
  }
  for (const child of source.childNodes) target.appendChild(copy(child));
  return strToU8(new XMLSerializer().serializeToString(target));
}

export function convertStrictParts(files: Record<string, Uint8Array>) {
  const converted = { ...files };
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for (const [name, bytes] of Object.entries(files)) {
    if (!/^(?:_rels\/\.rels|word\/.+\.(?:xml|rels))$/.test(name) || !decoder.decode(bytes).includes(strict)) continue;
    converted[name] = convertPart(parseXml(bytes));
  }
  return converted;
}

export function convertStrictWord(files: Record<string, Uint8Array>) {
  const converted = convertStrictParts(files);
  const bytes = new Uint8Array(zipSync(converted));
  if (bytes.length > writingDocxLimit) throw new WordEditUnsupported();
  return { bytes, files: converted };
}
