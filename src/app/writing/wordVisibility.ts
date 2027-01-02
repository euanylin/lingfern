import { parseXml, word } from './wordRoundTrip';

type Parts = Record<string, Uint8Array>;
const all = (root: Element, name: string) => [...root.getElementsByTagNameNS(word, name)];
const value = (node?: Element) => node?.getAttributeNS(word, 'val');
const enabled = (element: Element) => !/^(?:0|off|false)$/i.test(value(element) ?? '');
const hidden = (node: Element) => ['vanish', 'webHidden', 'specVanish'].some(name => all(node, name).some(enabled));

// Mammoth follows package relationships. Do not inspect one body or style
// part and then let the converter read a different one.
export function linkedWordPart(files: Parts, name: string, type: string, fallback: string) {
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
  const data = files[linkedWordPart(files, 'word/_rels/document.xml.rels', 'styles', 'word/styles.xml')];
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
