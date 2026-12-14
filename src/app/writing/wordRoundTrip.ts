import { strToU8 } from 'fflate';
import { assertWordPackage, officePackage, wordHtml } from './officeImport';

export const wordMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const main = 'word/document.xml';
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const xmlSpace = 'http://www.w3.org/XML/1998/namespace';
const paragraphs = 'p,h1,h2,h3,h4,h5,h6';
const decoder = new TextDecoder('utf-8', { fatal: true });

export class WordEditUnsupported extends Error {
  override name = 'WordEditUnsupported';
}

export function parseXml(bytes: Uint8Array) {
  const source = decoder.decode(bytes);
  if (/<!DOCTYPE/i.test(source)) throw new Error('WRITING_FORMAT');
  const xml = new DOMParser().parseFromString(source, 'application/xml');
  if (xml.getElementsByTagNameNS('*', 'parsererror').length) throw new Error('WRITING_FORMAT');
  return xml;
}

export function encodeWordSource(bytes: Uint8Array) {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 8190) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 8190))));
  }
  return chunks.join('');
}

export function openWordSource(source: string) {
  const binary = atob(source);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  const files = officePackage(bytes);
  assertWordPackage(files);
  return { bytes, files };
}

// Give Mammoth temporary run styles on a copy. Only the generated IDs enter its style map.
export async function formattedWordBody(files: Record<string, Uint8Array>) {
  const { cleanWritingHtml } = await import('./markdown');
  const xml = parseXml(files[main]);
  const styles = new Map<string, { family: string; size: number; id: string }>();
  const child = (element: Element, name: string) => [...element.children].find(node => node.namespaceURI === word && node.localName === name);
  for (const run of xml.getElementsByTagNameNS(word, 'r')) {
    const properties = child(run, 'rPr');
    if (!properties) continue;
    const fonts = child(properties, 'rFonts');
    const name = ['ascii', 'hAnsi', 'eastAsia', 'cs'].map(key => fonts?.getAttributeNS(word, key)).find(Boolean)?.trim() ?? '';
    const family = /^[\p{L}\p{M}\p{N} ._()+-]{1,128}$/u.test(name) ? name : '';
    const raw = Number((child(properties, 'sz') ?? child(properties, 'szCs'))?.getAttributeNS(word, 'val'));
    const size = Number.isInteger(raw) && raw >= 2 && raw <= 3276 ? raw / 2 : 0;
    if (!family && !size) continue;
    const key = family + ':' + size;
    if (!styles.has(key)) {
      if (styles.size >= 1024) throw new Error('WRITING_SIZE');
      styles.set(key, { family, size, id: 'LF' + styles.size });
    }
    const style = child(properties, 'rStyle') ?? properties.insertBefore(xml.createElementNS(word, 'w:rStyle'), properties.firstChild);
    style.setAttributeNS(word, 'w:val', styles.get(key)!.id);
  }
  const entries = [...styles.values()];
  const map = entries.map(({ id }) => `r.${id} => span[data-type='${id}']`);
  const copy = { ...files, [main]: strToU8(new XMLSerializer().serializeToString(xml)) };
  const root = document.createElement('div');
  root.innerHTML = cleanWritingHtml(await wordHtml(copy, ['u => u', ...map]));
  for (const span of root.querySelectorAll<HTMLElement>('span[data-type^="LF"]')) {
    const style = entries[Number(span.dataset.type!.slice(2))];
    delete span.dataset.type;
    if (style?.family) span.style.fontFamily = '"' + style.family + '"';
    if (style?.size) span.style.fontSize = style.size + 'pt';
  }
  return root;
}

export function wordProjectionHtml(html: string) {
  const root = document.createElement('template');
  root.innerHTML = html;
  // Ignore the trailing caret paragraph added by Tiptap.
  const tail = root.content.lastElementChild;
  if (tail?.outerHTML === '<p></p>' && tail.previousElementSibling && tail.previousElementSibling.tagName !== 'P') tail.remove();
  return root;
}

function projection(root: HTMLTemplateElement) {
  const blocks = [...root.content.querySelectorAll(paragraphs)];
  const texts = blocks.map(block => block.textContent ?? '');
  for (const block of blocks) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) node.nodeValue = '';
  }
  return { structure: root.innerHTML, texts };
}

function patchParagraph(paragraph: Element, before: string, after: string) {
  const runs = [...paragraph.children].filter(child => child.namespaceURI !== word || child.localName !== 'pPr');
  const texts: Element[] = [];
  if (paragraph.getElementsByTagNameNS(word, 'pPrChange').length) throw new WordEditUnsupported('unsupported document markup');
  for (const run of runs) {
    const content = [...run.children].filter(child => child.namespaceURI !== word || child.localName !== 'rPr');
    if (run.namespaceURI !== word || run.localName !== 'r' || content.length !== 1
      || content[0].namespaceURI !== word || content[0].localName !== 't'
      || run.getElementsByTagNameNS(word, 'rPrChange').length) throw new WordEditUnsupported('unsupported document markup');
    texts.push(content[0]);
  }
  if (/[\r\n\t]|[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(after)
    || texts.map(text => text.textContent).join('') !== before) throw new WordEditUnsupported('unsupported document markup');

  const oldChars = [...before];
  const newChars = [...after];
  let start = 0, end = oldChars.length, newEnd = newChars.length;
  while (start < end && start < newEnd && oldChars[start] === newChars[start]) start++;
  while (end > start && newEnd > start && oldChars[end - 1] === newChars[newEnd - 1]) { end--; newEnd--; }
  let offset = 0;
  const candidates = texts.flatMap(text => {
    const chars = [...(text.textContent ?? '')];
    const first = offset;
    offset += chars.length;
    return start >= first && end <= offset ? [{ text, chars, first }] : [];
  });
  // Insertions on run boundaries have ambiguous styling.
  if (candidates.length !== 1) throw new WordEditUnsupported('unsupported document markup');
  const { text, chars, first } = candidates[0];
  text.textContent = [...chars.slice(0, start - first), ...newChars.slice(start, newEnd), ...chars.slice(end - first)].join('');
  text.setAttributeNS(xmlSpace, 'xml:space', 'preserve');
}

function isEditableParagraph(paragraph: Element, body: Element) {
  let parent = paragraph.parentElement;
  while (parent?.namespaceURI === word && parent.localName === 'tc') {
    const row = parent.parentElement;
    const table = row?.parentElement;
    if (row?.namespaceURI !== word || row.localName !== 'tr' || table?.namespaceURI !== word || table.localName !== 'tbl') return false;
    parent = table.parentElement;
  }
  return parent === body;
}

export function editableWordBody(files: Record<string, Uint8Array>) {
  const xml = parseXml(files[main]);
  const body = xml.documentElement.getElementsByTagNameNS(word, 'body')[0];
  const contentTypes = parseXml(files['[Content_Types].xml']);
  if (!body || [...contentTypes.documentElement.children].some(part => /signature|macroEnabled/i.test(part.getAttribute('ContentType') ?? ''))) throw new WordEditUnsupported('unsupported document markup');
  // Find protected settings by content type, regardless of part name.
  for (const part of [...contentTypes.documentElement.children]) {
    if (part.getAttribute('ContentType') !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml') continue;
    const settings = files[part.getAttribute('PartName')?.slice(1) ?? ''];
    if (!settings) throw new WordEditUnsupported('unsupported document markup');
    const config = parseXml(settings);
    if (['documentProtection', 'writeProtection', 'trackRevisions'].some(name => config.getElementsByTagNameNS(word, name).length)) throw new WordEditUnsupported('unsupported document markup');
  }
  return { xml, body };
}

export function writeWordChanges(files: Record<string, Uint8Array>, oldHtml: HTMLTemplateElement, newHtml: HTMLTemplateElement) {
  const before = projection(oldHtml);
  const after = projection(newHtml);
  if (before.structure !== after.structure || before.texts.length !== after.texts.length) throw new WordEditUnsupported('editor structure changed');
  const { xml, body } = editableWordBody(files);
  if (body.getElementsByTagNameNS(word, 'fldChar').length) throw new WordEditUnsupported();
  const targets = new Map<string, Element | null>();
  for (const paragraph of body.getElementsByTagNameNS(word, 'p')) {
    const text = [...paragraph.getElementsByTagNameNS(word, 't')].map(node => node.textContent).join('');
    targets.set(text, targets.has(text) || !isEditableParagraph(paragraph, body) ? null : paragraph);
  }
  const counts = new Map<string, number>();
  for (const text of before.texts) counts.set(text, (counts.get(text) ?? 0) + 1);
  let changed = false;
  for (const [index, previous] of before.texts.entries()) {
    const next = after.texts[index];
    if (previous === next) continue;
    const target = targets.get(previous);
    if (!target || counts.get(previous) !== 1) throw new WordEditUnsupported('paragraph match');
    changed = true;
    patchParagraph(target, previous, next);
  }
  if (!changed) return;
  const updated = { ...files, [main]: strToU8(new XMLSerializer().serializeToString(xml)) };
  return updated;
}
