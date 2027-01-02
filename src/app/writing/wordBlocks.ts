import { strToU8 } from 'fflate';
import { exportOffice } from './officeExport';
import { officePackage } from './officeImport';
import { parseXml, word, WordEditUnsupported } from './wordRoundTrip';

type Parts = Record<string, Uint8Array>;
const is = (node: Element, name: string) => node.namespaceURI === word && node.localName === name;
const child = (node: Element, name: string) => [...node.children].find(item => is(item,name));
const elements = (node: Element, name: string) => [...node.getElementsByTagNameNS(word,name)];
const encode = (xml: XMLDocument) => strToU8(new XMLSerializer().serializeToString(xml));
const same = (a?: Element, b?: Element) => a ? a.isEqualNode(b ?? null) : !b;
const paragraph = (html: Element) => /^(?:P|H[1-6])$/.test(html.tagName);
const list = (html: Element) => html.tagName === 'UL' || html.tagName === 'OL';
function rowCount(html: Element): number {
  if (html.tagName === 'BLOCKQUOTE') return [...html.children].reduce((count, block) => count + rowCount(block), 0);
  return list(html) ? html.querySelectorAll('li, li > :is(p,h1,h2,h3,h4,h5,h6):not(:first-child)').length : 1;
}

// Mammoth skips empty paragraphs. A drawing, field or revision with no
// projected text must never be mistaken for the empty editor placeholder.
function blank(p: Element) {
  return is(p,'p') && [...p.children].every(run => is(run,'pPr') || is(run,'r') &&
    [...run.children].every(part => is(part,'rPr') || is(part,'t') && !part.textContent));
}

function mapBody(body: Element, blocks: Element[]) {
  const children = [...body.children];
  const section = children.at(-1);
  if (section && is(section,'sectPr')) children.pop();
  const includeBlanks = blocks.length > 1 && blocks.some(block=>block.outerHTML === '<p></p>');
  const visible = includeBlanks ? children : children.filter(node => !blank(node));
  if (blocks.length === 1 && blocks[0].outerHTML === '<p></p>' && !visible.length) {
    const placeholder = children[0] ?? body.insertBefore(body.ownerDocument.createElementNS(word,'w:p'),section ?? null);
    return [[placeholder]];
  }
  let index = 0;
  const mapped = blocks.map(block => {
    const count = rowCount(block);
    const rows = visible.slice(index,index + count);
    index += count;
    if (!count || rows.length !== count || rows.some(node => !is(node,block.tagName === 'TABLE' ? 'tbl' : 'p'))) {
      throw new WordEditUnsupported('unmapped block');
    }
    if (paragraph(block) && elements(rows[0],'t').map(t=>t.textContent).join('') !== block.textContent) {
      throw new WordEditUnsupported('paragraph mismatch');
    }
    return rows;
  });
  if (index !== visible.length) throw new WordEditUnsupported('unmapped body');
  return mapped;
}

// Keep direct formatting that Markdown cannot express. A single run style
// can be continued through a split, but two distinct fonts cannot be guessed.
function template(p: Element, hadCode: boolean) {
  if (!is(p,'p') || ['pPrChange','rPrChange','sectPr','numPr','vanish','webHidden','del','ins'].some(name => elements(p,name).length)) {
    throw new WordEditUnsupported('protected paragraph');
  }
  let style: Element | undefined;
  let first = true;
  for (const run of p.children) {
    if (is(run,'pPr')) continue;
    if (!is(run,'r') || [...run.children].some(part =>
      !is(part,'rPr') && !is(part,'t') && !is(part,'tab') && !(is(part,'br') && !part.hasAttributeNS(word,'type')))) {
      throw new WordEditUnsupported('unsupported run');
    }
    const props = child(run,'rPr')?.cloneNode(true) as Element | undefined;
    // The new Markdown supplies these marks explicitly.
    for (const mark of [...props?.children ?? []]) {
      if (mark.namespaceURI === word && /^(?:b|bCs|i|iCs|u|strike)$/.test(mark.localName)) mark.remove();
      if (hadCode && is(mark,'rStyle') && mark.getAttributeNS(word,'val') === 'LingfernInlineCode') mark.remove();
    }
    const next = props?.childElementCount ? props : undefined;
    if (!first && !same(style,next)) throw new WordEditUnsupported('ambiguous run style');
    style = next;
    first = false;
  }
  return { p, properties:child(p,'pPr'), style };
}

// Emit run properties in the order defined by CT_RPr.
const runOrder = 'rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath'.split(' ');
function inherit(p: Element, source: ReturnType<typeof template>, reuse: boolean) {
  const properties = source.properties?.cloneNode(true) as Element | undefined;
  if (properties) {
    const generated = child(p,'pPr');
    if (generated) {
      const heading = child(generated,'pStyle');
      if (!heading) throw new WordEditUnsupported('unexpected paragraph style');
      child(properties,'pStyle')?.remove();
      properties.insertBefore(heading,properties.firstChild);
      generated.remove();
    }
    if (!reuse) child(properties,'pageBreakBefore')?.remove();
    p.insertBefore(properties,p.firstChild);
  }
  if (source.style) for (const run of elements(p,'r')) {
    const props = child(run,'rPr');
    const copy = source.style.cloneNode(true) as Element;
    if (props) {
      for (const mark of [...props.children]) {
        const position = runOrder.indexOf(mark.localName);
        const following = [...copy.children].find(item => runOrder.indexOf(item.localName) > position);
        copy.insertBefore(mark,following ?? null);
      }
      props.replaceWith(copy);
    } else run.insertBefore(copy,run.firstChild);
  }
  // Keep paragraph IDs on the original paragraph only.
  if (reuse) for (const attr of source.p.attributes) p.setAttributeNS(attr.namespaceURI,attr.name,attr.value);
}

// Copy only the numbering definitions referenced by the inserted list.
// Existing lists keep their original IDs, including in the headers/footers.
function addNumbering(files: Parts, generated: Parts, body: Element) {
  const ids = elements(body,'numId');
  if (!ids.length) return;
  const key = 'word/numbering.xml';
  if (!files[key] || !generated[key]) throw new WordEditUnsupported('missing numbering');
  const dest = parseXml(files[key]), src = parseXml(generated[key]).documentElement;
  const root = dest.documentElement;
  const used = new Set([...root.children].map(n=>n.getAttributeNS(word,n.localName+'Id')));
  const assigned = new Map<string,string>();
  let next = 1;
  for (const id of ids) {
    const old = id.getAttributeNS(word,'val')!;
    if (!assigned.has(old)) {
      const num = elements(src,'num').find(n=>n.getAttributeNS(word,'numId') === old);
      const ref = num && child(num,'abstractNumId');
      const definition = elements(src,'abstractNum').find(n=>n.getAttributeNS(word,'abstractNumId') === ref?.getAttributeNS(word,'val'));
      if (!num || !ref || !definition) throw new WordEditUnsupported('missing list definition');
      while (used.has(String(next))) next++;
      const value = String(next++);
      assigned.set(old,value);
      num.setAttributeNS(word,'w:numId',value);
      ref.setAttributeNS(word,'w:val',value);
      definition.setAttributeNS(word,'w:abstractNumId',value);
      root.insertBefore(definition,child(root,'num') ?? null);
      root.insertBefore(num,child(root,'numIdMacAtCleanup') ?? null);
    }
    id.setAttributeNS(word,'w:val',assigned.get(old)!);
  }
  files[key] = encode(dest);
}

function addLinks(files: Parts, generated: Parts, body: Element) {
  const links = elements(body,'hyperlink');
  if (!links.length) return;
  const key = 'word/_rels/document.xml.rels';
  const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  if (!files[key] || !generated[key]) throw new WordEditUnsupported('missing relationships');
  const dest = parseXml(files[key]);
  const ids = new Set([...dest.documentElement.children].map(node=>node.getAttribute('Id')));
  const source = new Map([...parseXml(generated[key]).documentElement.children].map(node=>[node.getAttribute('Id'),node]));
  for (const link of links) {
    const id = link.getAttributeNS(ns,'id');
    const rel = source.get(id);
    if (!id || ids.has(id) || rel?.getAttribute('Type') !== ns+'/hyperlink' || rel.getAttribute('TargetMode') !== 'External'
      || !/^(https?:\/\/|mailto:)/i.test(rel.getAttribute('Target') ?? '')) throw new WordEditUnsupported('unverified link');
    ids.add(id);
    dest.documentElement.appendChild(rel);
  }
  files[key] = encode(dest);
}

// An unchanged table or formatted paragraph between edits must stay in the
// original XML. Only use unambiguous, ordered matches as interior anchors.
function changedIntervals(old: Element[], next: Element[]) {
  let start = 0, end = old.length, finish = next.length;
  while (start < end && start < finish && old[start].isEqualNode(next[start])) start++;
  while (end > start && finish > start && old[end-1].isEqualNode(next[finish-1])) { end--; finish--; }
  const positions = (blocks: Element[], limit: number) => {
    const map = new Map<string,number>();
    for (let i=start; i<limit; i++) {
      const key = blocks[i].outerHTML;
      map.set(key,map.has(key) ? -1 : i);
    }
    return map;
  };
  const from = positions(old,end), to = positions(next,finish);
  const changes: {start:number; end:number; added:Element[]}[] = [];
  let cursor = start;
  function gap(i: number, j: number) {
    if (i !== start || j !== cursor) changes.push({start,end:i,added:next.slice(cursor,j)});
    start = i+1;
    cursor = j+1;
  }
  for (const [key,i] of from) {
    const j = to.get(key);
    if (i >= start && j !== undefined && j >= cursor) gap(i,j);
  }
  gap(end,finish);
  return changes;
}

// Carry only the newly referenced paragraph styles into a template. Leave
// existing definitions and unmodified styles parts byte-for-byte intact.
function addParagraphStyles(files: Parts, generated: Parts, source: Element) {
  const key = 'word/styles.xml';
  if (!files[key] || !generated[key]) return;
  const needed = new Set<string | null>(elements(source,'pStyle').map(p=>p.getAttributeNS(word,'val'))
    .filter(id => /^Lingfern(?:SceneBreak|Quote(?:Start)?(?:H[1-6])?|(?:Quote)?List[0-8](?:P|H[1-6]))$/.test(id ?? '')));
  if ([...needed].some(id => id?.startsWith('LingfernQuote'))) needed.add('LingfernQuote');
  if (!needed.size) return;
  const dest = parseXml(files[key]);
  for (const style of elements(dest.documentElement,'style')) needed.delete(style.getAttributeNS(word,'styleId'));
  if (!needed.size) return;
  for (const style of elements(parseXml(generated[key]).documentElement,'style')) {
    if (needed.has(style.getAttributeNS(word,'styleId'))) dest.documentElement.appendChild(style);
  }
  files[key] = encode(dest);
}

// Export just the new blocks, then transplant them into the old package.
export async function writeWordBlocks(files: Parts, body: Element, before: DocumentFragment, after: DocumentFragment) {
  const old = [...before.children], mapped = mapBody(body,old);
  const changes = changedIntervals(old,[...after.children]);
  const fragment = document.createElement('div');
  for (const {added} of changes) for (const block of added) {
    const quote = block.tagName === 'BLOCKQUOTE' && [...block.children].every(child => paragraph(child) || list(child));
    if ((!paragraph(block) && !list(block) && !quote && block.tagName !== 'HR' && block.tagName !== 'TABLE') || block.querySelector('img,code,[data-latex]')) {
      throw new WordEditUnsupported('unsupported block');
    }
    fragment.appendChild(block.cloneNode(true));
  }
  const result = { ...files };
  let generatedRows: Element[] = [];
  if (fragment.childElementCount) {
    const docx = await exportOffice(fragment,'docx','');
    const generated = officePackage(new Uint8Array(await docx.arrayBuffer()));
    const source = parseXml(generated['word/document.xml']).getElementsByTagNameNS(word,'body')[0];
    addParagraphStyles(result,generated,source);
    addNumbering(result,generated,source);
    addLinks(result,generated,source);
    generatedRows = [...source.children].filter(node=>!is(node,'sectPr'));
  }
  let cursor = 0;
  for (const {start,end,added} of changes) {
    const removed = mapped.slice(start,end).flat();
    if (old.slice(start,end).some(block => !paragraph(block))) throw new WordEditUnsupported('complex body interval');
    // Empty spacer paragraphs can disappear from the Markdown projection.
    // Only consume bare spacers inside a merge, never section or style data.
    for (let i=1; i<removed.length; i++) {
      const previous = removed[i-1];
      while (previous.nextElementSibling !== removed[i]) {
        const spacer = previous.nextElementSibling;
        if (!spacer || !is(spacer,'p') || spacer.childElementCount) throw new WordEditUnsupported('complex body interval');
        spacer.remove();
      }
    }
    const originals = removed.map((p,i) => template(p, !!old[start+i].querySelector('code')));
    const paragraphs = originals.filter((_,i) => old[start+i].tagName === 'P');
    const headings = originals.filter((_,i) => old[start+i].tagName !== 'P');
    if (added.length && added.filter(block => block.tagName === 'P').length < paragraphs.length && paragraphs.some(p =>
      !same(p.properties,paragraphs[0].properties) || !same(p.style,paragraphs[0].style))) {
      throw new WordEditUnsupported('ambiguous paragraph merge');
    }
    const anchor = removed[0] ?? mapped[end]?.[0] ?? child(body,'sectPr') ?? null;
    let index = 0, heading = 0;
    for (const block of added) {
      const count = rowCount(block);
      for (let i=0; i<count; i++) {
        const row = generatedRows[cursor++];
        if (!row || !is(row,block.tagName === 'TABLE' ? 'tbl' : 'p')) throw new WordEditUnsupported('unsupported block');
        if (block.tagName === 'P' && paragraphs.length) {
          inherit(row,paragraphs[index] ?? paragraphs.at(-1)!,index < paragraphs.length);
          index++;
        } else if (paragraph(block) && block.tagName !== 'P' && headings[heading]) {
          inherit(row,headings[heading++],true);
        }
        body.insertBefore(row,anchor);
      }
    }
    for (const node of removed) node.remove();
  }
  if (cursor !== generatedRows.length) throw new WordEditUnsupported('unmapped insertion');
  return result;
}
