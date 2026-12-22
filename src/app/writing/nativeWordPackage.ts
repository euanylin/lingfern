import { createDocxEditor, type Editor } from '@docx-editor.dev/core';
import { normalizeParagraphIdentity, ooxmlTreesEqual, readOoxmlPart } from '@docx-editor.dev/core/store';
import { zipSync } from 'fflate';
import { officePackage } from './officeImport';
import { editableWordBody, inspectWordBody, parseXml, word, WordEditUnsupported, wordForEditing } from './wordRoundTrip';

const main = 'word/document.xml';
const decoder = new TextDecoder('utf-8', { fatal: true });

function equalBytes(left: Uint8Array, right?: Uint8Array) {
  return right?.length === left.length && left.every((byte, index) => byte === right[index]);
}

// Compare the same canonical OOXML trees the editor reads. Word, WPS and
// LibreOffice can spell namespace lists and order run properties differently.
// Use the engine's deterministic IDs so existing paragraph identities still count.
function canonicalPart(bytes: Uint8Array, name: string) {
  const result = readOoxmlPart(decoder.decode(bytes), { name: '/' + name, contentType: 'application/xml' });
  if (!result.ok) throw new WordEditUnsupported(result.reason);
  return name === main ? normalizeParagraphIdentity(result.part) : result.part;
}

// A table can add a virtual caret paragraph. Conversely the editor may
// omit an unsupported paragraph. The canonical node ID still identifies
// each real paragraph in the original package, even for repeated text.
export function wordParagraphIndices(files:Record<string,Uint8Array>) {
  const {root} = canonicalPart(files[main],main);
  const positions = new Map<string,number>();
  function visit(node:typeof root) {
    if (node.namespaceUri===word && node.localName==='p' && !node.id.endsWith('~end')) positions.set(node.id,positions.size);
    for (const child of node.children) if (child.kind!=='textValue') visit(child);
  }
  for (const node of root.children) if (node.kind!=='textValue' && node.namespaceUri===word && node.localName==='body') visit(node);
  return positions;
}

// A dangling note reference, for example, can prevent HTML conversion even
// when the native editor understands the document. Index only accepted body
// text. getParagraphs() also includes headers, footers and notes.
export async function nativeBodyText(source: { bytes: Uint8Array<ArrayBuffer>; files: Record<string, Uint8Array> }) {
  const { bytes, files } = await wordForEditing(source);
  inspectWordBody(files);
  const editor = createDocxEditor({ document: bytes, container: document.createElement('div'), mode: 'view' });
  try {
    if (editor.snapshot().isOpening) await editor.save();
    const body = editor.query({ type: 'paragraphs' });
    const paragraphs = editor.getParagraphs({ fields: 'result' });
    if (editor.snapshot().parseError || !body.length || !body.every((p, i) => p.text === paragraphs[i]?.text)) {
      throw new WordEditUnsupported();
    }
    return paragraphs.slice(0, body.length).map(p => p.acceptedText.replaceAll('\uFFFC', '')).join('\n\n');
  } finally { editor.destroy(); }
}

// Preserve untouched parts verbatim.
const editablePart = /^(?:\[Content_Types\]\.xml|word\/(?:document|styles|numbering|footnotes|endnotes|comments|header\d+|footer\d+|charts\/chart\d+)\.xml|word\/_rels\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml\.rels)$/;
const imagePart = /^word\/media\/[^/]+\.(?:png|jpe?g|gif|webp|bmp|svg)$/i;
const chartRels = /^word\/charts\/_rels\/(chart\d+\.xml)\.rels$/;
const workbookPart = /^word\/embeddings\/Workbook\d+\.xlsx$/;
const relationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

// Office's SVG extension and the ordinary DrawingML reference share the same
// media part. No raster fallback or second copy of the drawing is created.
function markSvgDrawings(files: Record<string, Uint8Array>, xml: XMLDocument, added: Set<string>) {
  const rels = files['word/_rels/document.xml.rels'];
  if (!rels) return;
  const ids = new Set<string>();
  for (const rel of parseXml(rels).documentElement.children) {
    const target = rel.getAttribute('Target') ?? '';
    if (rel.getAttribute('Type') === relationships + '/image' && rel.getAttribute('TargetMode') !== 'External'
      && added.has(target.startsWith('/') ? target.slice(1) : 'word/' + target)) ids.add(rel.getAttribute('Id')!);
  }
  const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const svg = 'http://schemas.microsoft.com/office/drawing/2016/SVG/main';
  let changed = false;
  for (const blip of xml.getElementsByTagNameNS(drawing, 'blip')) {
    const id = blip.getAttributeNS(relationships, 'embed');
    if (!id || !ids.has(id) || blip.getElementsByTagNameNS(svg, 'svgBlip').length) continue;
    const list = blip.getElementsByTagNameNS(drawing, 'extLst')[0] ?? blip.appendChild(xml.createElementNS(drawing, 'a:extLst'));
    const extension = list.appendChild(xml.createElementNS(drawing, 'a:ext'));
    extension.setAttribute('uri', '{96DAC541-7B7A-43D3-8B79-37D633B846F1}');
    extension.appendChild(xml.createElementNS(svg, 'asvg:svgBlip')).setAttributeNS(relationships, 'r:embed', id);
    changed = true;
  }
  if (changed) files[main] = new TextEncoder().encode(new XMLSerializer().serializeToString(xml));
}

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

// Both interactive edits and staged Assistant changes must start with the
// same checks. save() also completes a deferred open for a large document.
export type WordWriter = ReturnType<typeof prepareNativeWord>;
export async function wordWriter(editor: Editor, source: Record<string, Uint8Array>, original: Uint8Array<ArrayBuffer>) {
  const baseline = new Uint8Array(await editor.save());
  if (!editor.snapshot().editable) throw new WordEditUnsupported();
  return prepareNativeWord(source, original, baseline);
}

export function prepareNativeWord(source: Record<string, Uint8Array>, original: Uint8Array<ArrayBuffer>, baseline: Uint8Array<ArrayBuffer>) {
  const before = officePackage(baseline);
  function checkBaseline(name: string) {
    if (name !== main && !source[name] && !before[name]) return;
    if (!source[name] || !before[name]) throw new WordEditUnsupported();
    if (!equalBytes(source[name], before[name]) &&
      !ooxmlTreesEqual(canonicalPart(source[name], name), canonicalPart(before[name], name))) throw new WordEditUnsupported();
  }
  checkBaseline(main);
  return (revised: Uint8Array<ArrayBuffer>) => {
    const after = officePackage(revised);
    if (!after[main] || Object.keys(before).some(name => !after[name])) throw new WordEditUnsupported();
    const merged = { ...source };
    const addedSvg = new Set<string>();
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
        if (!source[name] && /\.svg$/i.test(name)) addedSvg.add(name);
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
    const { xml } = editableWordBody(merged);
    if (addedSvg.size) markSvgDrawings(merged, xml, addedSvg);
    return new Uint8Array(zipSync(merged));
  };
}
