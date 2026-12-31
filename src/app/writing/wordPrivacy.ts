import { strToU8 } from 'fflate';
import { assistantSource } from '../../shared/writingAi';
import type { Range } from './offsets';
import { parseXml, word } from './wordRoundTrip';

type Parts = Record<string, Uint8Array>;
const main = 'word/document.xml';
const all = (root: Element, name: string) => [...root.getElementsByTagNameNS(word, name)];
const value = (node?: Element) => node?.getAttributeNS(word, 'val');
const enabled = (element: Element) => !/^(?:0|off|false)$/i.test(value(element) ?? '');
const hidden = (node: Element) => ['vanish', 'webHidden', 'specVanish'].some(name => all(node, name).some(enabled));

// Mammoth follows package relationships. Do not inspect one body or style
// part and then let the converter read a different one.
function linkedPart(files: Parts, name: string, type: string, fallback: string) {
  if (!files[name]) return fallback;
  const parts = [...parseXml(files[name]).documentElement.children].filter(node =>
    node.getAttribute('Type') === 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + type);
  if (!parts.length) return fallback;
  const target = parts[0].getAttribute('Target') ?? '';
  const base = type === 'styles' ? 'word/' : '';
  const path = target.startsWith('/') ? target.slice(1) : base + target.replace(/^\.\//,'');
  if (parts.length !== 1 || parts[0].getAttribute('TargetMode') === 'External' ||
      !/^word\/[^/]+\.xml$/.test(path)) throw Error('WRITING_FORMAT');
  return path;
}

// Resolve inherited hiding, including styles based on another hidden style.
// The native inspector and the HTML converter do not apply the same rules.
export function hiddenWordRuns(files: Parts, body: Element) {
  const runs = new Set<Element>();
  const data = files[linkedPart(files, 'word/_rels/document.xml.rels', 'styles', 'word/styles.xml')];
  const styles = data && parseXml(data).documentElement;
  const concealed = new Set<string>();
  const defaults = new Map<string, string>();
  if (styles && hidden(styles)) {
    const based = new Map<string, string[]>();
    for (const style of all(styles, 'style')) {
      const id = style.getAttributeNS(word, 'styleId');
      if (!id) continue;
      if (hidden(style)) concealed.add(id);
      const parent = value(all(style, 'basedOn')[0]);
      if (parent) {
        if (!based.has(parent)) based.set(parent, []);
        based.get(parent)!.push(id);
      }
      if (/^(?:1|true|on)$/i.test(style.getAttributeNS(word, 'default') ?? '')) {
        defaults.set(style.getAttributeNS(word, 'type') ?? '', id);
      }
    }
    for (const id of concealed) for (const child of based.get(id) ?? []) concealed.add(child);
  }
  const hideAll = !!styles && all(styles, 'docDefaults').some(hidden);
  if (!hideAll && !concealed.size && !hidden(body)) return runs;
  for (const run of all(body, 'r')) {
    if (hideAll || hidden(run)) { runs.add(run); continue; }
    if (!concealed.size) continue;
    for (let node: Element | null = run; node && node !== body; node = node.parentElement) {
      const type = node.localName === 'r' ? 'character' : node.localName === 'p' ? 'paragraph' : node.localName === 'tbl' ? 'table' : '';
      if (!type || node.namespaceURI !== word) continue;
      const property = node.localName + 'Pr';
      const properties = [...node.children].find(item => item.namespaceURI === word && item.localName === property);
      const id = properties && value(all(properties, node.localName + 'Style')[0]);
      if (concealed.has(id ?? defaults.get(type) ?? '')) { runs.add(run); break; }
    }
  }
  return runs;
}

// Only the disposable conversion copy may contain placeholders. A hidden
// hyperlink, field or drawing is removed as a unit, never flattened to text.
export function assistantWordCopy(files: Parts, original?: string) {
  if (linkedPart(files, '_rels/.rels', 'officeDocument', main) !== main) throw Error('WRITING_FORMAT');
  const xml = parseXml(files[main]);
  const root = xml.documentElement;
  if (root.namespaceURI !== word || root.localName !== 'document') throw Error('WRITING_FORMAT');
  const runs = hiddenWordRuns(files, root);
  const notes = ['footnoteReference','endnoteReference','commentReference'].some(name => all(root, name).length);
  // Punctuation at both ends keeps emphasis from escaping the marker.
  const prefix = original?.includes('lingfern-hidden:') ? ':lingfern-hidden:' + crypto.randomUUID() + ':' : ':lingfern-hidden:';
  const slots: string[] = [];
  let simple = true;
  for (const run of runs) {
    const content = [...run.children].filter(node => node.namespaceURI !== word || node.localName !== 'rPr');
    if (original !== undefined && run.parentElement?.localName === 'p' && content.length === 1 &&
        content[0].namespaceURI === word && content[0].localName === 't') {
      content[0].textContent = prefix + slots.push(content[0].textContent ?? '') + ':';
    } else {
      simple = false;
      run.remove();
    }
  }
  return { files: runs.size ? { ...files, [main]: strToU8(new XMLSerializer().serializeToString(xml)) } : files,
    sensitive: !!runs.size || notes, slots, prefix, simple };
}

// Compare the restored body against the exact local index before translating
// a selection or applying a model edit. Keep the local notes suffix verbatim.
export function scopedWordSource(original: string, body: string, copy: ReturnType<typeof assistantWordCopy>, range?: Range) {
  const { prefix, simple } = copy;
  const slots = [...copy.slots];
  const token = new RegExp(prefix + '(\\d+):', 'g');
  function restore(text: string, checkRange = false) {
    let index = 0, delta = 0;
    const restored = text.replace(token, (marker, number, offset) => {
      if (number !== String(index + 1) || index >= slots.length) throw Error('SCOPE');
      const start = offset + delta;
      // A formatted neighbour may have forced a character reference at
      // either edge. Only reproduce it if it is in the exact local index.
      if (checkRange) {
        let extra = 0;
        slots[index] = slots[index].replace(/^.|.$/gu, (char, position) => {
          const ref = '&#' + char.codePointAt(0) + ';';
          if (!original.startsWith(ref, start + position + extra)) return char;
          extra += ref.length - char.length;
          return ref;
        });
      }
      const value = slots[index++];
      if (checkRange && range && range.start < start + value.length && range.end > start) throw Error('SCOPE');
      delta += value.length - marker.length;
      return value;
    });
    if (index !== slots.length) throw Error('SCOPE');
    return restored;
  }
  const indexed = restore(body, true);
  const aligned = simple && original.startsWith(indexed);
  if (range) {
    if (!aligned || range.end > indexed.length) throw Error('SCOPE');
    return assistantSource(original, range);
  }
  const source = assistantSource(body);
  return { markdown: source.markdown, restore(replacement: string) {
    if (!aligned) throw Error('SCOPE');
    // Moving a placeholder into another paragraph may make a hidden run
    // visible on write-back. Leave every affected line in place.
    if (slots.length) {
      const lines = replacement.split('\n');
      if (source.markdown.split('\n').some((line, i) => line.includes(prefix) && line !== lines[i])) throw Error('SCOPE');
    }
    return restore(source.restore(replacement)) + original.slice(indexed.length);
  } };
}

export async function wordAssistantSource(files: Parts, markdown: string, range?: Range) {
  const copy = assistantWordCopy(files, markdown);
  if (!copy.sensitive) return assistantSource(markdown, range);
  const { hasEmptyParagraphs, wordMarkdown } = await import('./formats');
  // Match older projections only if every hidden slot and the notes suffix round-trip.
  const body = await wordMarkdown(copy.files, hasEmptyParagraphs(markdown), true, candidate => {
    try {
      const source = scopedWordSource(markdown, candidate, copy);
      return source.restore(source.markdown) === markdown;
    } catch { return false; }
  });
  return scopedWordSource(markdown, body, copy, range);
}
