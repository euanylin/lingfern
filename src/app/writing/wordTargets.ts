import { strToU8, zipSync } from 'fflate';
import { editRanges, groupWordEdits, type WordPatches } from '../../shared/wordAssistant';
import { writingDocxLimit } from '../../shared/writing';
import { isEditableParagraph, parseXml, word, WordEditUnsupported } from './wordRoundTrip';
import { hiddenWordRuns } from './wordVisibility';
import { requestedStoryScope, stories, type Story } from './wordScope';

export { requestedStories, wordHistory } from './wordScope';

type Parts = Record<string, Uint8Array>;
const main = 'word/document.xml';
const relationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export const elements = (node: Element, name:string) => [...node.getElementsByTagNameNS(word,name)];
const value = (node:Element, name:string) => node.getAttributeNS(word,name);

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

// References are ordered by the body, independently of XML IDs and ZIP
// entry order. Never renumber around a missing, hidden or ambiguous item.
function orderedTargets(files:Parts,body:Element,kind:Story,links:Element[],hidden:Set<Element>) {
  const empty: string[] = [];
  const page = kind==='header' || kind==='footer';
  const refs = elements(body,kind+'Reference');
  if (!refs.length) return empty;
  if (!page) {
    for (const ref of refs) {
      const run=ref.parentElement, p=run?.parentElement;
      if (!run || hidden.has(run) || value(ref,'customMarkFollows') || run.localName!=='r' ||
        p?.localName!=='p' || !isEditableParagraph(p,body)) return empty;
    }
    const settings=files['word/settings.xml'];
    for (const root of settings ? [body,parseXml(settings).documentElement] : [body]) {
      if (elements(root,kind+'Pr').some(pr=>elements(pr,'numStart').some(node=>value(node,'val')!=='1') ||
        elements(pr,'numRestart').some(node=>value(node,'val')!=='continuous'))) return empty;
    }
  }
  const ids = refs.map(ref=>(page ? ref.getAttributeNS(relationship,'id') : value(ref,'id')) ?? '');
  if (new Set(ids).size!==ids.length || ids.some(id=>!id || !page && !/^(?:0|[1-9]\d*)$/u.test(id))) return empty;
  const matches = links.filter(node=>node.getAttribute('Type')===relationship+'/'+(page ? kind : kind+'s'));
  const relationIds = links.map(link=>link.getAttribute('Id'));
  if (relationIds.some(id=>!id) || new Set(relationIds).size!==relationIds.length) return empty;
  const names = new Map<string,string>();
  if (page) {
    // Linked sections and first/even variants do not have a unique page order.
    const sections=elements(body,'sectPr');
    if (refs.length!==sections.length || refs.some((ref,i)=>value(ref,'type')!=='default' || ref.parentElement!==sections[i]) ||
      elements(body,'titlePg').length || elements(body,'sectPrChange').length) return empty;
    for (const link of matches) {
      const id=link.getAttribute('Id'), path=link.getAttribute('Target')?.replace(/^\/word\//,'');
      if (!id || names.has(id) || !path?.startsWith(kind) || !/^(?:header|footer)\d+\.xml$/u.test(path) ||
        !files['word/'+path] || link.getAttribute('TargetMode')==='External') return empty;
      names.set(id,path.slice(0,-4));
    }
    if (new Set(names.values()).size!==names.size) return empty;
  } else {
    const data=files['word/'+kind+'s.xml'];
    if (!data || matches.length!==1) return empty;
    const root=parseXml(data).documentElement;
    for (const item of elements(root,kind)) {
      const id=value(item,'id');
      if (!id || !/^(?:-1|0|[1-9]\d*)$/u.test(id) || names.has(id)) return empty;
      names.set(id,value(item,'type') && value(item,'type')!=='normal' ? '' : kind+id);
    }
  }
  if (ids.some(id=>!names.get(id))) return empty;
  return ids.map(id=>names.get(id)!);
}

function auxiliary(files:Parts,body:Element,requested:readonly Story[],positions?:Map<Story,Set<number>>,storyNumbers?:Map<string,number>) {
  const rows = new Map<string,{name:string;node:Element;container:Element;text:string}>();
  const links = files['word/_rels/document.xml.rels'];
  if (!requested.length || !links) return rows;
  const hiddenBody = hiddenWordRuns(files,body);
  // Old section settings and deleted runs can still point to intact package parts.
  const currentReference = (ref:Element) => {
    for (let node=ref.parentElement; node && node!==body; node=node.parentElement) {
      if (hiddenBody.has(node) || node.namespaceURI===word &&
        ['del','moveFrom','sectPrChange','pPrChange'].includes(node.localName)) return false;
    }
    return true;
  };
  const relationships = [...parseXml(links).documentElement.children];
  const selected = new Map<Story,Set<string>>();
  for (const kind of requested) {
    const positionsForKind = positions?.get(kind);
    if (!positionsForKind && !storyNumbers) continue;
    const order = orderedTargets(files,body,kind,relationships,hiddenBody);
    if (storyNumbers) order.forEach((id,i)=>storyNumbers.set(id,i+1));
    if (positionsForKind) {
      const ids = [...positionsForKind].map(index=>index ? order.at(index<0 ? index : index-1) : undefined);
      selected.set(kind,new Set(ids.every(id=>id!==undefined) ? ids : []));
    }
  }
  for (const link of relationships) {
    const kind = requested.find(story=>link.getAttribute('Type') === relationship + '/' +
      (story === 'header' || story === 'footer' ? story : story+'s'));
    if (!kind || link.getAttribute('TargetMode') === 'External') continue;
    const path = link.getAttribute('Target')?.replace(/^\/word\//,'') ?? '';
    if (!/^(?:(?:header|footer)\d+|footnotes|endnotes|comments)\.xml$/.test(path)) continue;
    const name = 'word/'+path;
    if (!files[name]) continue;
    const root = parseXml(files[name]).documentElement;
    if (root.namespaceURI !== word || !link.getAttribute('Id')) continue;
    const hidden = hiddenWordRuns(files,root);
    const add = (container:Element,id:string) => {
      if (selected.has(kind) && !selected.get(kind)!.has(id)) return;
      for (const [index,p] of elements(container,'p').entries()) {
        if (elements(p,'r').some(run=>hidden.has(run))) continue;
        const nodes = nodesFor(p,container);
        const text = nodes?.map(node=>node.textContent).join('');
        if (text?.trim() && !/data:image\//i.test(text)) rows.set(id+'.'+(index+1),{name,node:p,container,text});
      }
    };
    if (kind === 'header' || kind === 'footer') {
      if (root.localName !== (kind === 'header' ? 'hdr' : 'ftr') || !path.startsWith(kind)) continue;
      if (elements(body,kind+'Reference').some(node=>node.getAttributeNS(relationship,'id') === link.getAttribute('Id') && currentReference(node)))
        add(root,path.slice(0,-4));
    } else {
      if (root.localName!==kind+'s' || path!==kind+'s.xml') continue;
      const order = selected.get(kind);
      const items = elements(root,kind);
      if (order) {
        const byName = new Map(items.map(item=>[kind+value(item,'id'),item]));
        for (const id of order) {
          const item = byName.get(id);
          if (item) add(item,id);
        }
        continue;
      }
      const referenced = new Set(elements(body,kind+'Reference')
        .filter(currentReference).map(item=>value(item,'id')));
      for (const item of items) {
        const id = value(item,'id');
        if (id && /^\d+$/.test(id) && referenced.has(id)) add(item,kind+id);
      }
    }
  }
  return rows;
}

export function readStories(files:Parts,body:Element,instruction:string,storyNumbers?:Map<string,number>) {
  const {kinds,positions} = requestedStoryScope(instruction);
  return [...auxiliary(files,body,kinds,positions,storyNumbers)].map(([target,{text}])=>({target,text}));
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
  const hidden = hiddenWordRuns(files,body);
  const extra = auxiliary(files,body,stories.filter(kind=>patches.some(row=>row.target.startsWith(kind))));
  const changed = new Map<string,Document>();
  for (const [target,changes] of groupWordEdits(patches)) {
    const part = extra.get(target);
    const node = part?.node ?? (/^p\d+$/.test(target) ? paragraphs[Number(target.slice(1))-1] : undefined);
    if (!node || elements(node,'r').some(run=>hidden.has(run))) throw new WordEditUnsupported();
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
