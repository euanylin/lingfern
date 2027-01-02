import { strToU8 } from 'fflate';
import { decodeBase64 } from '../../shared/base64';
import { assertWordPackage, officePackage, parseXml, word, wordHtml } from './officeImport';

export { encodeBase64 as encodeWordSource } from '../../shared/base64';

const main = 'word/document.xml';
const strictWordNamespace = 'http://purl.oclc.org/ooxml/wordprocessingml/main';
export { parseXml, word };
const xmlSpace = 'http://www.w3.org/XML/1998/namespace';
const paragraphs = 'p,h1,h2,h3,h4,h5,h6';
const decoder = new TextDecoder('utf-8', { fatal: true });

export class WordEditUnsupported extends Error {
  override name = 'WordEditUnsupported';
}

export function openWordSource(source: string) {
  const bytes = decodeBase64(source);
  const files = officePackage(bytes);
  assertWordPackage(files);
  return { bytes, files };
}

// Keep the original bytes for unedited export. Only the working package
// uses the Transitional namespaces understood by the paginated editor.
export async function wordForEditing(source: ReturnType<typeof openWordSource>) {
  if (!decoder.decode(source.files[main]).includes(strictWordNamespace)) return source;
  if (parseXml(source.files[main]).documentElement.namespaceURI !== strictWordNamespace) return source;
  return (await import('./strictWord')).convertStrictWord(source.files);
}

// Give Mammoth temporary run styles on a copy. Only the generated IDs enter its style map.
export async function formattedWordBody(files: Record<string, Uint8Array>, printing = false) {
  const { cleanWritingHtml } = await import('./markdown');
  let xml = parseXml(files[main]);
  if (xml.documentElement.namespaceURI === strictWordNamespace) {
    files = (await import('./strictWord')).convertStrictParts(files);
    xml = parseXml(files[main]);
  }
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
  root.innerHTML = cleanWritingHtml(await wordHtml(copy, { styleMap: ['u => u', ...map], printing, exporting: true }), false, printing);
  if (printing) {
    const drawings = [...xml.getElementsByTagNameNS(word, 'drawing')].filter(node => node.getElementsByTagNameNS('*', 'blip').length);
    const images = root.querySelectorAll<HTMLImageElement>('img[src]');
    if (drawings.length === images.length) images.forEach((image, index) => {
      const extent = drawings[index].getElementsByTagNameNS('*', 'extent')[0];
      const width = Number(extent?.getAttribute('cx')) / 9525;
      if (width > 0 && width < 32768) image.width = Math.max(1, Math.round(width));
    });
  }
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

// Word encodes both a literal inline LF and a Markdown hard break as w:br.
export function wordProjectionKey(root: HTMLTemplateElement) {
  return root.innerHTML.replaceAll('<br>', '\n');
}

type RunGroup<T> = { link: Element | null; parts: T[] };

// Keep each link separate, even if it shares its neighbours' formatting.
function addRun<T>(groups: RunGroup<T>[], link: Element | null, part: T) {
  if (groups.at(-1)?.link !== link) groups.push({ link, parts: [] });
  groups.at(-1)!.parts.push(part);
}

function projection(template: HTMLTemplateElement) {
  const root = template.cloneNode(true) as HTMLTemplateElement;
  const blocks = [...root.content.querySelectorAll(paragraphs + ',img')];
  const spans = blocks.map(block => {
    const groups: RunGroup<string>[] = [];
    const linked = block.querySelector('a');
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      addRun(groups, linked ? node.parentElement?.closest('a') ?? null : null, node.nodeValue ?? '');
      // Preserve the position of text on each side of an inline mark.
      node.nodeValue = '#';
    }
    return groups;
  });
  return { structure:root.innerHTML, spans, texts:spans.map(groups=>groups.map(group=>group.parts.join('')).join('')), blocks };
}

// Keep the empty Word run when removing one code span would rebuild its neighbours.
function clearedCodeSpan(source: HTMLTemplateElement, target: HTMLTemplateElement) {
  const remaining = target.content.querySelectorAll('code');
  const codes = source.content.querySelectorAll('code');
  if (!remaining.length || codes.length !== remaining.length + 1) return;
  const index = [...codes].findIndex((code, i) => !code.isEqualNode(remaining.item(i)));
  if (index < 0 || codes[index - 1]?.isEqualNode(codes[index])) return;
  const copy = source.cloneNode(true) as HTMLTemplateElement;
  const code = copy.content.querySelectorAll('code')[index];
  const paragraph = code.closest(paragraphs);
  if (!paragraph || paragraph.querySelectorAll('code').length < 2) return;
  let leaf: Element = code;
  while (leaf.childNodes.length === 1 && leaf.firstElementChild?.matches('strong,em,del')) leaf = leaf.firstElementChild;
  const text = leaf.firstChild;
  if (leaf.childNodes.length !== 1 || text?.nodeType !== Node.TEXT_NODE) return;
  let wrapper = code;
  while (wrapper.parentElement?.matches('strong,em,del,a') && wrapper.parentElement.childNodes.length === 1) {
    wrapper = wrapper.parentElement;
  }
  const parent = wrapper.parentNode!, next = wrapper.nextSibling;
  wrapper.remove();
  if (copy.innerHTML !== target.innerHTML) return;
  parent.insertBefore(wrapper, next);
  text.nodeValue = '';
  return projection(copy);
}

function paragraphSlices(paragraph: Element) {
  const slices: RunGroup<Element>[][] = [[]];
  if (paragraph.getElementsByTagNameNS(word, 'pPrChange').length) return;
  for (const child of paragraph.children) {
    if (child.namespaceURI !== word) return;
    if (child.localName === 'pPr') continue;
    const link = child.localName === 'hyperlink' ? child : null;
    for (const run of link?.children ?? [child]) {
      const content = [...run.children].filter(item => item.namespaceURI !== word || item.localName !== 'rPr');
      if (run.namespaceURI !== word || run.localName !== 'r' || content.length !== 1
        || content[0].namespaceURI !== word || run.getElementsByTagNameNS(word, 'rPrChange').length) return;
      const [part] = content;
      if (part.localName === 't') addRun(slices.at(-1)!, link, part);
      else if (part.localName === 'drawing' && !link && part.getElementsByTagNameNS('*', 'blip').length === 1
        && !part.getElementsByTagNameNS(word, 't').length) slices.push([]);
      else return;
    }
  }
  return slices;
}

// Markdown moves an edge space outside emphasis. If that space becomes
// plain text, split it off only when the run has no other formatting.
function splitChangedSpaces(texts: Element[], previous: string[], replacement: string[]) {
  if (texts.length >= previous.length || previous.length !== replacement.length) return texts;
  const parts: { text: Element; value: string; edge?: 'left' | 'right' }[] = [];
  for (const text of texts) {
    const value = text.textContent ?? '';
    if (value === previous[parts.length]) { parts.push({ text, value }); continue; }
    const props = text.parentElement!.getElementsByTagNameNS(word, 'rPr')[0];
    if (!props?.children.length || [...props.children].some(node =>
      node.namespaceURI !== word || !/^(?:b|bCs|i|iCs|strike)$/.test(node.localName))) return texts;
    const body = value.trim();
    if (!body || value !== ' ' + body && value !== body + ' ') return texts;
    if (value.startsWith(' ')) parts.push({ text, value: ' ', edge: 'left' });
    parts.push({ text, value: body });
    if (value.endsWith(' ')) parts.push({ text, value: ' ', edge: 'right' });
  }
  if (parts.length !== previous.length || parts.some(({value,edge},i) =>
    value !== previous[i] || edge && !replacement[i].trim())) return texts;
  return parts.map(({text, value, edge}) => {
    if (edge) {
      const run = text.parentElement!;
      const plain = text.ownerDocument.createElementNS(word, 'w:r');
      run.parentNode!.insertBefore(plain, edge === 'left' ? run : run.nextSibling);
      text = plain.appendChild(text.ownerDocument.createElementNS(word, 'w:t'));
    }
    if (value !== text.textContent) text.textContent = value;
    return text;
  });
}

function patchRuns(texts: Element[], previous: string[], replacement: string[]) {
  const before = previous.join(''), after = replacement.join('');
  if (/[\r\n\t]|[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(after)
    || texts.map(text => text.textContent).join('') !== before) throw new WordEditUnsupported('unsupported document markup');
  if (previous.every((part,i) => part === replacement[i])) return;
  texts = splitChangedSpaces(texts, previous, replacement);

  // Exact inline spans disambiguate edits at a formatting boundary, even
  // when the surrounding text also changed. Never infer a hidden font split.
  if (texts.length === previous.length && previous.length === replacement.length
    && texts.every((text,i) => text.textContent === previous[i])) {
    texts.forEach((text,i) => {
      if (previous[i] === replacement[i]) return;
      text.textContent = replacement[i];
      text.setAttributeNS(xmlSpace, 'xml:space', 'preserve');
    });
    return;
  }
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
    const intersects = start === end ? first <= start && start <= offset : first < end && start < offset;
    return intersects ? [{ text, chars, first }] : [];
  });
  // Word often splits a single word across runs with identical properties.
  // Keep every run and its properties. Never guess between different styles.
  const properties = (text: Element) => text.parentElement!.getElementsByTagNameNS(word, 'rPr')[0] ?? null;
  if (!candidates.length) throw new WordEditUnsupported('missing run');
  const style = properties(candidates[0].text);
  for (const [i, { text, chars, first }] of candidates.entries()) {
    const next = properties(text);
    if (style ? !style.isEqualNode(next) : next !== null) throw new WordEditUnsupported('ambiguous run style');
    text.textContent = [
      ...chars.slice(0, Math.max(0, start - first)),
      ...(i ? [] : newChars.slice(start, newEnd)),
      ...chars.slice(end - first),
    ].join('');
    text.setAttributeNS(xmlSpace, 'xml:space', 'preserve');
  }
}

export function isEditableParagraph(paragraph: Element, body: Element) {
  let parent = paragraph.parentElement;
  while (parent?.namespaceURI === word && parent.localName === 'tc') {
    const row = parent.parentElement;
    const table = row?.parentElement;
    if (row?.namespaceURI !== word || row.localName !== 'tr' || table?.namespaceURI !== word || table.localName !== 'tbl') return false;
    parent = table.parentElement;
  }
  return parent === body;
}

export function inspectWordBody(files: Record<string, Uint8Array>) {
  const xml = parseXml(files[main]);
  const body = xml.documentElement.getElementsByTagNameNS(word, 'body')[0];
  const contentTypes = parseXml(files['[Content_Types].xml']);
  if (!body || body.parentElement !== xml.documentElement || xml.documentElement.localName !== 'document'
    || xml.documentElement.namespaceURI !== word || [...contentTypes.documentElement.children].some(part =>
      /signature|macroEnabled/i.test(part.getAttribute('ContentType') ?? ''))) throw new WordEditUnsupported('unsupported document markup');
  // Find protected settings by content type, regardless of part name.
  const settingsParts = new Set<string>();
  if (files['word/settings.xml']) settingsParts.add('word/settings.xml');
  for (const part of [...contentTypes.documentElement.children]) {
    if (part.getAttribute('ContentType') !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml') continue;
    settingsParts.add(part.getAttribute('PartName')?.slice(1) ?? '');
  }
  for (const name of settingsParts) {
    const settings = files[name];
    if (!settings) throw new WordEditUnsupported('unsupported document markup');
    const config = parseXml(settings);
    const enabled = (key: string, attribute: string) => [...config.getElementsByTagNameNS(word, key)]
      .some(node => !/^(?:0|false|off)$/i.test(node.getAttributeNS(word, attribute) ?? ''));
    if (enabled('documentProtection', 'enforcement') || enabled('trackRevisions', 'val')
      || config.getElementsByTagNameNS(word, 'writeProtection').length) return { xml, body, readOnly: true };
  }
  return { xml, body, readOnly: false };
}

export function editableWordBody(files: Record<string, Uint8Array>) {
  const content = inspectWordBody(files);
  if (content.readOnly) throw new WordEditUnsupported('protected document');
  return content;
}

export async function writeWordChanges(files: Record<string, Uint8Array>, oldHtml: HTMLTemplateElement, newHtml: HTMLTemplateElement) {
  const before = projection(oldHtml);
  let after = projection(newHtml);
  if (before.structure !== after.structure) after = clearedCodeSpan(oldHtml, newHtml) ?? after;
  const { xml, body } = editableWordBody(files);
  if (body.getElementsByTagNameNS(word, 'fldChar').length) throw new WordEditUnsupported();
  if (before.structure !== after.structure || before.texts.length !== after.texts.length
    || before.texts.some((text,i) => text !== after.texts[i] && (before.blocks[i].querySelector('br') || /[\r\n\t]/.test(text + after.texts[i])))) {
    const { writeWordBlocks } = await import('./wordBlocks');
    const parts = await writeWordBlocks(files,body,oldHtml.content,newHtml.content);
    return { ...parts, [main]: strToU8(new XMLSerializer().serializeToString(xml)) };
  }
  const targets = new Map<string, Element | null>();
  const ordered: { paragraph: Element; text?: string; groups?: RunGroup<Element>[] }[] = [];
  for (const paragraph of body.getElementsByTagNameNS(word, 'p')) {
    // An inline image splits one Word paragraph into several Markdown blocks.
    // Trust these fragments only when the complete block sequence matches.
    const drawing = paragraph.getElementsByTagNameNS(word, 'drawing').length > 0;
    const slices = drawing && paragraphSlices(paragraph);
    if (slices) {
      for (const [i,groups] of slices.entries()) {
        if (i) ordered.push({ paragraph });
        const text = groups.map(group => group.parts.map(part => part.textContent).join('')).join('');
        if (!text) continue;
        ordered.push({ paragraph, text, groups });
        targets.set(text, null);
      }
      continue;
    }
    const text = [...paragraph.getElementsByTagNameNS(word, 't')].map(node => node.textContent).join('');
    if (text) ordered.push({ paragraph, text });
    targets.set(text, drawing || targets.has(text) || !isEditableParagraph(paragraph, body) ? null : paragraph);
  }
  const counts = new Map<string, number>();
  for (const text of before.texts) counts.set(text, (counts.get(text) ?? 0) + 1);
  const aligned = ordered.length === before.texts.length && ordered.every(({ paragraph, text }, i) =>
    isEditableParagraph(paragraph, body) && (before.blocks[i].tagName === 'IMG' ? text === undefined : text === before.texts[i]));
  let changed = false;
  for (const [index, previous] of before.texts.entries()) {
    const next = after.texts[index];
    const source = before.spans[index], edited = after.spans[index];
    if (previous === next && source.every(({parts},i)=>parts.every((part,j)=>part === edited[i].parts[j]))) continue;
    const target = aligned ? ordered[index].paragraph : counts.get(previous) === 1 ? targets.get(previous) : undefined;
    if (!target) throw new WordEditUnsupported('paragraph match');
    const groups = (aligned && ordered[index].groups) || paragraphSlices(target)?.[0];
    if (!groups || groups.length !== source.length) throw new WordEditUnsupported('unsupported document markup');
    changed = true;
    groups.forEach(({link, parts}, i) => {
      if (!!link !== !!source[i].link) throw new WordEditUnsupported('unverified run');
      patchRuns(parts, source[i].parts, edited[i].parts);
    });
  }
  if (!changed) return;
  const updated = { ...files, [main]: strToU8(new XMLSerializer().serializeToString(xml)) };
  return updated;
}
