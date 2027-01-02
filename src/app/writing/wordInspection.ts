import type { DocxEditorInstance, RunFormatting } from '@docx-editor.dev/core';
import { paragraphFlags, type WordStyle, type WritingFormat } from '../../shared/wordAssistant';
import type { writingWindow } from '../../shared/writingAi';
import type { WordSelection } from './offsets';
import { wordParagraphIndices } from './nativeWordPackage';
import { twipsToCentimeters } from './pageLayout';
import { canPatch, elements, readStories } from './wordTargets';
import { hiddenWordRuns } from './wordVisibility';
import { word, WordEditUnsupported } from './wordRoundTrip';

export function wordScope(editor:DocxEditorInstance, selection?:WordSelection) {
  const body = editor.query({type:'paragraphs'});
  const blocks = editor.getParagraphs({fields:'result'});
  if (!body.length || !body.every((row,i)=>row.text === blocks[i]?.text)) throw new WordEditUnsupported();
  const [from,to] = selection ? [selection.anchor,selection.head].sort((a,b)=>a.paragraph-b.paragraph || a.offset-b.offset)
    : [{paragraph:0,offset:0},{paragraph:body.length-1,offset:body.at(-1)!.text.length}];
  if (from.paragraph < 0 || to.paragraph >= body.length) throw new WordEditUnsupported();
  const rows = [];
  for (let index=from.paragraph; index<=to.paragraph; index++) {
    const block = blocks[index];
    if (!block.text && block.blockId.endsWith('~end')) continue;
    const start = index === from.paragraph ? from.offset : 0;
    const end = index === to.paragraph ? to.offset : block.text.length;
    if (start < 0 || end > block.text.length || end < start) throw new WordEditUnsupported();
    if (selection && start === end && (index === from.paragraph || index === to.paragraph)) continue;
    rows.push({block, start, end, text:block.text.slice(start,end), style:body[index].styleId});
  }
  return rows;
}

type BodyRow = ReturnType<typeof wordScope>[number];

export function selectRun(editor:DocxEditorInstance, row:BodyRow, start=row.start, end=row.end) {
  if (start < row.start || end > row.end || start > end) return false;
  const point = (offset:number) => ({blockId:row.block.blockId,offset});
  return editor.exec({type:'setSelection',range:{anchor:point(start),head:point(end)}}).ok
    && editor.query({type:'selectedText'}) === row.block.text.slice(start,end);
}

function properties(run:RunFormatting) {
  const {color,indent,lineSpacing:line} = run;
  return {
    font:run.fontFamily, size:run.fontSizePt,
    bold:!!run.bold, italic:!!run.italic, underline:!!run.underline, strike:!!run.strike,
    color:color?.kind === 'hex' ? color.value.toUpperCase() : color?.kind === 'theme' ? 'theme:'+color.slot : color?.kind,
    highlight:run.highlight ?? 'none',
    script:run.superscript ? 'superscript' : run.subscript ? 'subscript' : 'baseline',
    style:run.styleId, align:run.alignment === 'both' ? 'justify' : run.alignment, direction:run.direction,
    lineSpacing:line?.value, lineRule:line?.rule,
    ...(indent && {leftIndent:indent.left/20,rightIndent:indent.right/20,firstLineIndent:indent.firstLine/20}),
    spaceBefore:run.spaceBeforePt, spaceAfter:run.spaceAfterPt,
    ...run.paragraphFlags,
  };
}

type Properties = ReturnType<typeof properties>;
type Summary = Partial<Record<keyof WordStyle, string | number | boolean | null>>;
type Run = {start:number; end:number; format:number};
type Description = {
  n:number; style?:string; target?:string; text?:string; format?:number; runs?:Run[];
  cell?:{row:number;column:number;span:number}; list?:string; level?:number; objects?:string[]; references?:string[];
};

function pageInfo(editor:DocxEditorInstance) {
  const page = editor.snapshot().pageSetup;
  if (!page) return;
  const cm = (value:number) => Number(twipsToCentimeters(value).toFixed(3));
  const {top,bottom,left,right} = page.marginsTwips;
  return { width:cm(page.pageWidthTwips),height:cm(page.pageHeightTwips),orientation:page.orientation,
    top:cm(top),bottom:cm(bottom),left:cm(left),right:cm(right),gutter:cm(page.gutterTwips ?? 0) };
}

function tableCells(body:Element) {
  const cells = new Map<Element,Description['cell']>();
  for (const table of elements(body,'tbl')) {
    let row = 0;
    for (const tr of table.children) {
      if (tr.localName!=='tr') continue;
      row++;
      let column = 1;
      for (const cell of tr.children) {
        if (cell.localName!=='tc') continue;
        const props=cell.firstElementChild;
        const span=props?.localName==='tcPr' ? Number(elements(props,'gridSpan')[0]?.getAttributeNS(word,'val')) || 1 : 1;
        cells.set(cell,{row,column,span});
        column+=span;
      }
    }
  }
  return cells;
}

function describe(row:BodyRow,n:number,p:Element|undefined,selected:boolean,cells:ReturnType<typeof tableCells>) {
  const result:Description = {n,style:row.style};
  if (row.block.acceptedText !== row.block.text) return result;
  if (row.text.length<=16000 && !/data:image\//i.test(row.text)) result.text = row.text;
  if (!p) return result;
  if (p.parentElement) result.cell=cells.get(p.parentElement);
  const list = elements(p,'numId')[0]?.getAttributeNS(word,'val');
  if (list) {
    result.list=list;
    result.level=Number(elements(p,'ilvl')[0]?.getAttributeNS(word,'val') ?? 0);
  }
  if (!selected) {
    const objects = ['drawing','hyperlink','fldChar','fldSimple','br','tab','sdt']
      .filter(name=>elements(p,name).length);
    if (objects.length) result.objects=objects;
    const references = ['footnote','endnote','comment'].flatMap(name=>elements(p,name+'Reference')
      .map(node=>node.getAttributeNS(word,'id')).filter(id=>id && /^\d+$/.test(id)).map(id=>name+id));
    if (references.length) result.references=references;
  }
  return result;
}

// Resolve effective styles through the same engine as the toolbar. XML is
// used only to find run boundaries and structure, never as model input.
export function inspectFormatting(editor:DocxEditorInstance, body:Element, files:Record<string,Uint8Array>,
  selection?:WordSelection, instruction='') {
  const rows = wordScope(editor,selection);
  const xml = elements(body,'p');
  const cells = tableCells(body);
  const positions = wordParagraphIndices(files);
  const hidden = hiddenWordRuns(files, body);
  const sections = elements(body,'sectPr').length || 1;
  const page = !selection && sections===1 ? pageInfo(editor) : undefined;
  const active = new Set(rows.map(row=>row.style));
  const styles = [...editor.query({type:'styles'}).paragraph.keys()].filter(id=>id.length<=128 &&
    (!selection || active.has(id) || /^(Normal|Heading[1-9]|Title|Subtitle)$/.test(id))).slice(0,120);
  const paragraphs:Description[] = [];
  const formats:Properties[] = [];
  const ids = new Map<string,number>();
  const summary:Summary = {};
  const samples = new Map<string,number>();
  let incomplete = !selection && xml.length!==rows.length, reads = 0;
  for (const [i,row] of rows.entries()) {
    const index = positions.get(row.block.blockId);
    const p = index!==undefined && positions.size===xml.length ? xml[index] : undefined;
    if (hidden.size && (!p || elements(p,'r').some(run => hidden.has(run)))) {
      paragraphs.push({n:i+1});
      incomplete = true;
      continue;
    }
    const info = describe(row,i+1,p,!!selection,cells);
    if (!selection && p && index!==undefined && info.text && canPatch(p,body,info.text)) info.target='p'+(index+1);
    paragraphs.push(info);
    if (!row.text) continue;
    if (!p || row.block.acceptedText !== row.block.text) { incomplete=true; continue; }
    const runs = elements(p,'r');
    const strings = runs.map(run=>[...run.children].map(node=> {
      if (node.namespaceURI !== word) return '';
      if (node.localName==='t') return node.textContent;
      if (node.localName==='tab') return '\t';
      if (node.localName==='br' || node.localName==='cr') return '\n';
      return ['drawing','footnoteReference','endnoteReference'].includes(node.localName) ? '\uFFFC' : '';
    }).join(''));
    if (strings.join('')!==row.block.text) { incomplete=true; continue; }
    const spans:Run[] = [];
    let offset = 0;
    const pPr = [...p.children].find(node=>node.localName==='pPr')?.outerHTML ?? '';
    for (const [r,text] of strings.entries()) {
      const start = Math.max(row.start,offset);
      offset+=text.length;
      const end = Math.min(row.end,offset);
      if (start>=end) continue;
      // Identical direct properties on ordinary paragraphs share a cascade.
      // Lists, table cells and runs in wrappers need their own measurement.
      const key = !info.list && p.parentElement===body && runs[r].parentElement===p
        ? pPr+'\0'+(elements(runs[r],'rPr')[0]?.outerHTML ?? '') : undefined;
      let id = key === undefined ? undefined : samples.get(key);
      if (id === undefined) {
        if (++reads>1024 || !selectRun(editor,row,start,end)) { incomplete=true; break; }
        const style = editor.query({type:'selectionFormatting'});
        if (!style) { incomplete=true; break; }
        const data = properties(style);
        const signature = JSON.stringify(data);
        id = ids.get(signature);
        if (!id) {
          id = formats.push(data);
          ids.set(signature,id);
        }
        if (key!==undefined) samples.set(key,id);
      }
      const last = spans.at(-1);
      if (last?.format===id) last.end=end-row.start;
      else spans.push({start:start-row.start,end:end-row.start,format:id});
    }
    if (spans.length===1 && spans[0].end===row.text.length) info.format=spans[0].format;
    else if (spans.length) info.runs=spans;
  }
  for (const key of new Set(formats.flatMap(format=>Object.keys(format) as (keyof Properties)[]))) {
    const values = new Set(formats.map(format=>format[key]));
    if (values.size>1) summary[key]='mixed';
    else if (!incomplete) summary[key]=formats[0][key];
  }
  // Display numbers stay local. Providers address the exact package targets.
  const storyNumbers = new Map<string, number>();
  const parts = selection ? [] : readStories(files,body,instruction,storyNumbers);
  return {storyNumbers, wordFormat:summary, wordLayout:{
    count:rows.length, paragraphs, formats, styles, page, ...(!selection && {sections}),
    ...(parts.length && {parts}), ...(incomplete && {incomplete:true}),
  }};
}

type WordLayout = ReturnType<typeof inspectFormatting>['wordLayout'];

// Only include whole paragraphs that can be placed uniquely inside a
// transmitted excerpt. Numbering stays relative to the original scope.
function excerptLayout(layout:WordLayout,markdown:string,view:ReturnType<typeof writingWindow>,budget:number) {
  const locations = new Map<string,{start:number;end:number}|null>();
  for (const line of markdown.matchAll(/[^\r\n]+/g)) {
    const text = line[0].replace(/^(?:#{1,6}|[-+*>]|\d+[.)])\s+/,'').replace(/\*\*|\*|~~|<\/?u>/gi,'');
    locations.set(text,locations.has(text) ? null : {start:line.index,end:line.index+line[0].length});
  }
  const {count,page,sections}=layout;
  const formats:Properties[]=[], paragraphs:Description[]=[];
  const numbers = new Map<number,number>();
  const result = {count,page,sections,formats,paragraphs,incomplete:true};
  const ref = (original:number)=>{
    if (!numbers.has(original)) numbers.set(original,formats.push(layout.formats[original-1]));
    return numbers.get(original)!;
  };
  const windows = [view.excerpt,{offset:0,markdown:view.start},{offset:view.length-view.end.length,markdown:view.end}];
  const seen = new Set<number>();
  let remaining=budget-JSON.stringify(result).length;
  for (const window of windows) {
    if (!window) continue;
    for (const row of layout.paragraphs) {
      if (!row.text || seen.has(row.n)) continue;
      const line=locations.get(row.text);
      if (!line || line.start<window.offset || line.end>window.offset+window.markdown.length) continue;
      seen.add(row.n);
      const prior=formats.length;
      const sample:Description={n:row.n,text:row.text,style:row.style,cell:row.cell,
        format:row.format && ref(row.format),runs:row.runs?.map(run=>({...run,format:ref(run.format)}))};
      const cost=JSON.stringify(sample).length+1+JSON.stringify(formats.slice(prior)).length;
      if (cost>remaining) { formats.length=prior; return result; }
      paragraphs.push(sample);
      remaining-=cost;
    }
  }
  paragraphs.sort((a,b)=>a.n-b.n);
  return result;
}

// Keep the authorized text ahead of optional layout details.
export function fittedLayout(layout:WordLayout|undefined, budget:number, partial?:{markdown:string;view:ReturnType<typeof writingWindow>}) {
  if (!layout || budget<=0) return;
  const {count,page,sections,styles,formats,paragraphs} = layout;
  const small = {count,page,sections,incomplete:true};
  const fits = (value:object) => JSON.stringify(value).length<=budget;
  if (partial) {
    const excerpt=excerptLayout(layout,partial.markdown,partial.view,budget);
    if (excerpt.paragraphs.length && fits(excerpt)) return excerpt;
  } else {
    if (fits(layout)) return layout;
    const compact = {...layout,paragraphs:paragraphs.map(({n,style,format,runs,cell,list,level,objects,references})=>
      ({n,style,format,runs,cell,list,level,objects,references})),incomplete:true};
    if (fits(compact)) return compact;
    if (layout.parts?.length && fits({...small,parts:layout.parts})) return {...small,parts:layout.parts};
    const overview = {...small,styles,formats};
    if (fits(overview)) return overview;
  }
  return fits(small) ? small : undefined;
}

function matches(summary:Summary, format:WordStyle) {
  if (format.lineSpacing !== undefined && summary.lineRule !== (format.lineRule ?? 'multiple')) return false;
  return Object.entries(format).every(([key,value])=>Reflect.get(summary,key)===value);
}

export function sameWordFormat(summary:Summary, format:WritingFormat, layout?:WordLayout) {
  const {paragraphs,page,...style}=format;
  if (!matches(summary,style)) return false;
  if (page && (!layout?.page || !Object.entries(page).every(([key,value])=>Reflect.get(layout.page!,key)===value))) return false;
  return !paragraphs || !!layout && paragraphs.every(({from,to=from,quote,...settings})=>{
    if (to>layout.paragraphs.length) return false;
    return layout.paragraphs.slice(from-1,to).every(row=>{
      if (row.format) return matches(layout.formats[row.format-1],settings);
      if (!row.runs?.length || !row.text || row.runs.at(-1)?.end!==row.text.length) return false;
      const start=quote ? row.text.indexOf(quote) : 0;
      const end=quote ? start+quote.length : row.text.length;
      return start>=0 && row.runs.every(run=>run.end<=start || run.start>=end || matches(layout.formats[run.format-1],settings));
    });
  });
}

export const paragraphSettings = (format:WordStyle) => ({
  ...(format.direction && {direction:format.direction}),
  ...(format.spaceBefore!==undefined && {spaceBeforePt:format.spaceBefore}),
  ...(format.spaceAfter!==undefined && {spaceAfterPt:format.spaceAfter}),
  ...(format.leftIndent!==undefined && {indentLeftTwips:Math.round(format.leftIndent*20)}),
  ...(format.rightIndent!==undefined && {indentRightTwips:Math.round(format.rightIndent*20)}),
  ...(format.firstLineIndent!==undefined && {indentFirstLineTwips:Math.round(format.firstLineIndent*20)}),
  ...(format.lineSpacing!==undefined && {lineSpacing:{rule:format.lineRule ?? 'multiple',value:format.lineSpacing}}),
  ...Object.fromEntries(paragraphFlags.filter(name=>format[name]!==undefined).map(name=>[name,format[name]])),
});
