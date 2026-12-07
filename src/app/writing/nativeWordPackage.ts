import { zipSync } from 'fflate';
import { officePackage } from './officeImport';
import { editableWordBody, parseXml, WordEditUnsupported } from './wordRoundTrip';

const main = 'word/document.xml';
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const word14 = 'http://schemas.microsoft.com/office/word/2010/wordml';
const xmlns = 'http://www.w3.org/2000/xmlns/';

function equalBytes(left: Uint8Array, right?: Uint8Array) {
  return right?.length === left.length && left.every((byte, index) => byte === right[index]);
}

function normalizedPart(bytes: Uint8Array, name: string) {
  const xml = parseXml(bytes);
  const body = xml.getElementsByTagNameNS(word, 'body')[0];
  if (name === main && !body) throw new WordEditUnsupported();
  // Ignore generated paragraph IDs and the final caret paragraph.
  const section = body?.lastElementChild;
  const tail = section?.localName === 'sectPr' ? section.previousElementSibling : section;
  if (tail?.namespaceURI === word && tail.localName === 'p' && !tail.childNodes.length
    && tail.previousElementSibling?.localName === 'tbl') tail.remove();
  for (const element of xml.querySelectorAll('*')) {
    for (const attribute of [...element.attributes]) {
      const generatedId = attribute.namespaceURI === word14 && ['paraId', 'textId'].includes(attribute.localName);
      const redundantSpace = attribute.name === 'xml:space' && element.namespaceURI === word && element.localName === 't'
        && !/^\s|\s$/.test(element.textContent ?? '');
      if (attribute.namespaceURI === xmlns || generatedId || redundantSpace) element.removeAttributeNode(attribute);
    }
    // XML indentation is not document text.
    if (element.childElementCount) {
      for (const child of [...element.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE && !child.textContent?.trim()) child.remove();
      }
    }
  }
  return xml.documentElement;
}

// Preserve untouched parts verbatim.
const editablePart = /^(?:\[Content_Types\]\.xml|word\/(?:document|styles|numbering|footnotes|endnotes|comments|header\d+|footer\d+|charts\/chart\d+)\.xml|word\/_rels\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml\.rels)$/;
const imagePart = /^word\/media\/[^/]+\.(?:png|jpe?g|gif|webp)$/i;
const chartRels = /^word\/charts\/_rels\/(chart\d+\.xml)\.rels$/;
const workbookPart = /^word\/embeddings\/Workbook\d+\.xlsx$/;
const relationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

// Only chart workbooks are editable embedded objects.
function chartWorkbooks(files: Record<string, Uint8Array>, before: Record<string, Uint8Array>) {
  const allowed = new Set<string>();
  for (const [name, bytes] of Object.entries(files)) {
    const match = chartRels.exec(name);
    if (!match) continue;
    const chart = files['word/charts/' + match[1]];
    const links = parseXml(bytes).documentElement.children;
    const link = links[0];
    const target = link?.getAttribute('Target') ?? '';
    const workbook = target.replace(/^\.\.\//, 'word/');
    if (!chart || links.length !== 1 || link.hasAttribute('TargetMode') || !target.startsWith('../')
      || link.getAttribute('Type') !== relationships + '/package' || !workbookPart.test(workbook) || !files[workbook]
      || !link.getAttribute('Id') || parseXml(chart).getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/chart', 'externalData')[0]
        ?.getAttributeNS(relationships, 'id') !== link.getAttribute('Id')) continue;
    if (!before[name] && !before[workbook]) allowed.add(name);
    else if (!equalBytes(bytes, before[name]) || !before[workbook]) continue;
    allowed.add(workbook);
  }
  return allowed;
}

function checkWorkbook(bytes: Uint8Array, original?: Uint8Array) {
  const files = officePackage(new Uint8Array(bytes));
  const prior = original && officePackage(new Uint8Array(original));
  const parts = ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels',
    'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml'];
  if (Object.keys(files).length !== parts.length || prior && Object.keys(prior).length !== parts.length) throw new WordEditUnsupported();
  for (const name of parts) {
    if (!files[name] || prior && !prior[name]) throw new WordEditUnsupported();
    const xml = parseXml(files[name]);
    if (prior && name !== 'xl/worksheets/sheet1.xml' && name !== 'xl/sharedStrings.xml'
      && !equalBytes(files[name], prior[name])) throw new WordEditUnsupported();
    if (name.endsWith('.rels')) {
      for (const link of xml.documentElement.children) {
        const target = link.getAttribute('Target') ?? '';
        if (link.hasAttribute('TargetMode') || !files[(name === '_rels/.rels' ? '' : 'xl/') + target]) throw new WordEditUnsupported();
      }
    }
    if (name === '[Content_Types].xml' && [...xml.documentElement.children].some(item => /macroEnabled|signature/i.test(item.getAttribute('ContentType') ?? ''))) throw new WordEditUnsupported();
    if (xml.getElementsByTagNameNS('*', 'f').length) throw new WordEditUnsupported();
  }
}

function checkRelationships(original: Uint8Array | undefined, revised: Uint8Array) {
  const prior = new Map<string, string>();
  if (original) {
    for (const item of parseXml(original).documentElement.children) {
      prior.set(item.getAttribute('Id')!, item.getAttribute('Target')!);
    }
  }
  for (const item of parseXml(revised).documentElement.children) {
    const target = item.getAttribute('Target') ?? '';
    if (item.getAttribute('TargetMode') === 'External' && prior.get(item.getAttribute('Id')!) !== target
      && (!item.getAttribute('Type')?.endsWith('/hyperlink') || !/^(https?:\/\/|mailto:)/i.test(target))) {
      throw new WordEditUnsupported();
    }
  }
}

export function prepareNativeWord(source: Record<string, Uint8Array>, original: Uint8Array<ArrayBuffer>, baseline: Uint8Array<ArrayBuffer>) {
  const before = officePackage(baseline);
  function checkBaseline(name: string) {
    if (!source[name] && !before[name]) return;
    if (!source[name] || !before[name] || !normalizedPart(source[name], name).isEqualNode(normalizedPart(before[name], name))) {
      throw new WordEditUnsupported();
    }
  }
  checkBaseline(main);
  return (revised: Uint8Array<ArrayBuffer>) => {
    const after = officePackage(revised);
    if (!after[main] || Object.keys(before).some(name => !after[name])) throw new WordEditUnsupported();
    const merged = { ...source };
    let workbooks: Set<string> | undefined;
    let changed = false;
    for (const [name, bytes] of Object.entries(after)) {
      if (equalBytes(bytes, before[name])) continue;
      if (workbookPart.test(name) || chartRels.test(name)) {
        workbooks ??= chartWorkbooks(after, before);
        if (!workbooks.has(name) || (source[name] && !equalBytes(source[name], before[name]))) throw new WordEditUnsupported();
        if (workbookPart.test(name)) checkWorkbook(bytes, source[name]);
      } else if (imagePart.test(name)) {
        if (source[name] && (!before[name] || !equalBytes(source[name], before[name]))) throw new WordEditUnsupported();
      } else {
        if (!editablePart.test(name)) throw new WordEditUnsupported();
        if (name !== main) checkBaseline(name);
        if (name.endsWith('.rels')) checkRelationships(source[name], bytes);
        else if (name !== main) parseXml(bytes);
      }
      changed = true;
      merged[name] = bytes;
    }
    if (!changed) return original;
    editableWordBody(merged);
    return new Uint8Array(zipSync(merged));
  };
}
