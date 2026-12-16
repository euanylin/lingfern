import { strToU8, zipSync } from 'fflate';
import { editRanges, groupWordEdits, type WordPatches } from '../../shared/wordAssistant';
import { writingDocxLimit } from '../../shared/writing';
import { isEditableParagraph, parseXml, word, WordEditUnsupported } from './wordRoundTrip';

type Parts = Record<string, Uint8Array>;
const main = 'word/document.xml';
const relationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export const elements = (node: Element, name:string) => [...node.getElementsByTagNameNS(word,name)];
const value = (node:Element, name:string) => node.getAttributeNS(word,name);
const stories = ['header','footer','footnote','endnote','comment'] as const;
type Story = typeof stories[number];

// Auxiliary stories can contain names, private notes or review text. Read
// only those the user asks about, never unrelated parts or revision history.
export function requestedStories(instruction:string) {
  const patterns = {
    header:/[页頁][眉首]|\bheaders?\b|en-tête|encabezado|kopfzeile|ヘッダー|머리글|cabeçalho|intestazione|верхн\p{L}* колонтитул|رأس الصفحة|शीर्षलेख/iu,
    footer:/[页頁][脚腳尾]|\bfooters?\b|pied de page|pie de página|fußzeile|フッター|바닥글|rodapé|piè di pagina|нижн\p{L}* колонтитул|تذييل|पादलेख/iu,
    footnote:/[脚腳]注|註腳|\bfootnotes?\b|note de bas|nota al pie|fußnote|脚注|각주|nota de rodapé|nota a piè|сноск|حاشية|फुटनोट|catatan kaki/iu,
    endnote:/尾[注註]|\bendnotes?\b|note de fin|nota final|文末脚注|미주|nota de fim|nota di chiusura|концев\p{L}* сноск|حواشي ختامية|अंतिम नोट|catatan akhir/iu,
    comment:/批[注註]|[评評][论論]|\bcomments?\b|commentaire|comentario|kommentar|コメント|메모|comentário|commento|комментари|تعليق|टिप्पणी|komentar/iu,
  };
  return stories.filter(kind=>patterns[kind].test(instruction));
}

// Restrict replacements to visible text nodes in an ordinary paragraph.
// A field, control, tracked change or a hidden run has no plain-text target.
function nodesFor(p:Element,container:Element) {
  if (!isEditableParagraph(p,container)) return;
  if (['pPrChange','rPrChange','vanish','webHidden','specVanish'].some(name=>elements(p,name).length)) return;
  for (const node of p.children) {
    if (node.namespaceURI !== word) return;
    if (node.localName === 'pPr') continue;
    if (node.localName !== 'r' || [...node.children].some(part => part.namespaceURI !== word ||
      !['rPr','t','footnoteRef','endnoteRef','annotationRef'].includes(part.localName))) return;
  }
  return elements(p,'t');
}
export const canPatch = (p:Element,body:Element,text:string) => !!text && nodesFor(p,body)?.map(node=>node.textContent).join('') === text;

function auxiliary(files:Parts,body:Element,requested:readonly Story[]) {
  const rows = new Map<string,{name:string;node:Element;container:Element;text:string}>();
  const links = files['word/_rels/document.xml.rels'];
  if (!requested.length || !links) return rows;
  for (const link of parseXml(links).documentElement.children) {
    const kind = requested.find(story=>link.getAttribute('Type') === relationship + '/' +
      (story === 'header' || story === 'footer' ? story : story+'s'));
    if (!kind || link.getAttribute('TargetMode') === 'External') continue;
    const path = link.getAttribute('Target')?.replace(/^\/word\//,'') ?? '';
    if (!/^(?:(?:header|footer)\d+|footnotes|endnotes|comments)\.xml$/.test(path)) continue;
    const name = 'word/'+path;
    if (!files[name]) continue;
    const root = parseXml(files[name]).documentElement;
    if (root.namespaceURI !== word || !link.getAttribute('Id')) continue;
    const add = (container:Element,id:string) => {
      for (const [index,p] of elements(container,'p').entries()) {
        const nodes = nodesFor(p,container);
        const text = nodes?.map(node=>node.textContent).join('');
        if (text?.trim() && !/data:image\//i.test(text)) rows.set(id+'.'+(index+1),{name,node:p,container,text});
      }
    };
    if (kind === 'header' || kind === 'footer') {
      if (root.localName !== (kind === 'header' ? 'hdr' : 'ftr') || !path.startsWith(kind)) continue;
      if (elements(body,kind+'Reference').some(node=>node.getAttributeNS(relationship,'id') === link.getAttribute('Id')))
        add(root,path.slice(0,-4));
    } else {
      if (root.localName!==kind+'s' || path!==kind+'s.xml') continue;
      const referenced = new Set(elements(body,kind+'Reference').map(item=>value(item,'id')));
      for (const item of elements(root,kind)) {
        const id = value(item,'id');
        if (id && /^\d+$/.test(id) && referenced.has(id)) add(item,kind+id);
      }
    }
  }
  return rows;
}

export function readStories(files:Parts,body:Element,requested:readonly Story[]) {
  return [...auxiliary(files,body,requested)].map(([target,{text}])=>({target,text}));
}

function patch(nodes:Element[], start:number, end:number, after:string) {
  let offset = 0, style:Element | undefined, touched = false;
  for (const node of nodes) {
    const data = node.textContent ?? '';
    const left = offset;
    offset += data.length;
    if (left >= end || offset <= start || !data) continue;
    const next = elements(node.parentElement!,'rPr')[0];
    if (touched && (style ? !style.isEqualNode(next ?? null) : !!next)) throw new WordEditUnsupported();
    style = next;
    node.textContent = data.slice(0,Math.max(0,start-left)) + (touched ? '' : after) + data.slice(end-left);
    node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
    touched = true;
  }
}

// Apply all edits to a disposable package. No provider-controlled paths or XML.
export function patchTargets(files:Parts,body:Element,patches:WordPatches) {
  const paragraphs = elements(body,'p');
  const extra = auxiliary(files,body,stories.filter(kind=>patches.some(row=>row.target.startsWith(kind))));
  const changed = new Map<string,Document>();
  for (const [target,changes] of groupWordEdits(patches)) {
    const part = extra.get(target);
    const node = part?.node ?? (/^p\d+$/.test(target) ? paragraphs[Number(target.slice(1))-1] : undefined);
    if (!node) throw new WordEditUnsupported();
    const nodes = nodesFor(node,part?.container ?? body);
    const text = nodes?.map(n=>n.textContent).join('');
    const ranges = text && editRanges(text,changes);
    if (!nodes || !text || !ranges) throw new WordEditUnsupported();
    let expected=text;
    for (const {start,end,after} of ranges.reverse()) {
      expected=expected.slice(0,start)+after+expected.slice(end);
      patch(nodes,start,end,after);
    }
    if (nodes.map(n=>n.textContent).join('')!==expected) throw new WordEditUnsupported();
    if (expected===text) continue;
    changed.set(part?.name ?? main,node.ownerDocument);
  }
  if (!changed.size) return;
  const result = {...files};
  for (const [name,xml] of changed) result[name] = strToU8(new XMLSerializer().serializeToString(xml));
  const bytes = new Uint8Array(zipSync(result));
  if (bytes.length > writingDocxLimit) throw new WordEditUnsupported();
  return bytes;
}
