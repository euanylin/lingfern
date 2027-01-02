import { commandForSlot, commandForSlotValue, createDocxEditor, type DocxEditorInstance } from '@docx-editor.dev/core';
import type { FormatAction } from './WordFormatting';
import type { DocumentSelection, WordSelection } from './offsets';
import type { WritingContent, WritingRevision } from '../../shared/writing';
import type { WritingFormat } from '../../shared/writingAi';
import { inspectFormatting, paragraphSettings, selectRun, wordScope } from './wordInspection';
import { patchTargets } from './wordTargets';
import { loadWordReader } from './wordReader';
import { centimetersToTwips, maxPageLength } from './pageLayout';
import { uniqueQuote, type WordPatches, type WordStyle } from '../../shared/wordAssistant';
import { openDocument } from './wordDocument';
import { wordWriter, type WordWriter } from './nativeWordPackage';
import { editableWordBody, encodeWordSource, inspectWordBody, WordEditUnsupported } from './wordRoundTrip';

export function applyFormat(editor: DocxEditorInstance, action: FormatAction) {
  if (action.type === 'script') {
    const command = commandForSlot(action.slot);
    return !!command && editor.can(command).ok && editor.exec(command).ok;
  }
  if (action.type !== 'wordField') return editor.can(action).ok && editor.exec(action).ok;
  const { slot, value } = action;
  const command = commandForSlotValue(slot, slot === 'font.size' ? Number(value.replace(',', '.')) * 2 : value);
  if (!command || !editor.can(command).ok) return false;
  if (slot === 'font.family') {
    return !!editor.surface && editor.surface.setRunProperty('rFonts', { ascii: value, hAnsi: value, eastAsia: value, cs: value }) === null;
  }
  const attributes = { val: String(Number(value.replace(',', '.')) * 2) };
  return !!editor.surface && editor.surface.setRunProperties([{ localName: 'sz', attributes }, { localName: 'szCs', attributes }]) === null;
}

const marks = ['bold', 'italic', 'underline', 'strike'] as const;

export function selectFormatTarget(editor: Pick<DocxEditorInstance, 'exec' | 'getParagraphs' | 'query'>, selection?: WordSelection) {
  if (!selection) return editor.exec({ type: 'selectAll' }).ok;
  const paragraphs = editor.getParagraphs();
  const point = ({ paragraph, offset }: WordSelection['anchor']) => {
    const block = paragraphs[paragraph];
    if (!block || offset < 0 || offset > block.text.length) throw new WordEditUnsupported();
    return { blockId: block.blockId, offset };
  };
  const range = { anchor: point(selection.anchor), head: point(selection.head), scope: { kind: 'body' as const } };
  return !!selection.text && editor.exec({ type: 'setSelection', range }).ok && editor.query({ type: 'selectedText' }) === selection.text;
}

// Set both script variants explicitly on a copy. The first run cannot determine a mixed range's
// formatting.
function setFormat(editor: DocxEditorInstance, format: WordStyle) {
  if (format.style && !applyFormat(editor,{type:'setParagraphStyle',styleId:format.style})) throw new WordEditUnsupported();
  const fields = paragraphSettings(format);
  if (Object.keys(fields).length && !applyFormat(editor,{type:'setParagraphFormat',...fields})) throw new WordEditUnsupported();
  for (const [localName,val] of [['color',format.color],['highlight',format.highlight],['vertAlign',format.script]] as const) {
    if (val !== undefined && editor.surface?.setRunProperty(localName,{val}) !== null) throw new WordEditUnsupported();
  }
  const properties = { bold: ['b', 'bCs'], italic: ['i', 'iCs'], underline: ['u'], strike: ['strike'] };
  if (format.font && !applyFormat(editor,{type:'wordField',slot:'font.family',value:format.font})) throw new WordEditUnsupported();
  if (format.size && !applyFormat(editor,{type:'wordField',slot:'font.size',value:String(format.size)})) throw new WordEditUnsupported();
  if (format.align && !applyFormat(editor,{type:'setAlignment',align:format.align})) throw new WordEditUnsupported();
  for (const mark of marks) {
    if (format[mark]===undefined) continue;
    const val = mark === 'underline' ? format[mark] ? 'single' : 'none' : format[mark] ? '1' : '0';
    if (editor.surface?.setRunProperties(properties[mark].map(localName => ({ localName, attributes: { val } }))) !== null) {
      throw new WordEditUnsupported();
    }
  }
}

async function withWordEditor<T>(base: WritingContent,
  run: (editor: DocxEditorInstance, verify: WordWriter, body: Element, bytes: Uint8Array<ArrayBuffer>, files: Record<string,Uint8Array>) => T | Promise<T>,
  previous?: string) {
  const { bytes, files } = await openDocument(base, previous);
  const { body } = editableWordBody(files);
  const editor = createDocxEditor({ document: bytes, container: document.createElement('div') });
  try {
    const verify = await wordWriter(editor, files, bytes);
    return await run(editor, verify, body, bytes, files);
  } finally { editor.destroy(); }
}

// Check staged edits and recovery copies against the live editor's rules.
export function stageWordText(base: WritingContent, markdown: string) {
  return withWordEditor({...base, markdown}, (editor, _verify, _body, bytes) => {
    if (!base.markdown?.trim() && !wordScope(editor).some(({block}) => block.acceptedText.trim())) throw new WordEditUnsupported();
    const docx = encodeWordSource(bytes);
    return docx === base.docx ? {} : { docx, originalDocx: base.originalDocx ?? base.docx };
  }, base.markdown);
}

export { fittedLayout, sameWordFormat } from './wordInspection';

export async function readWordContext(base: WritingRevision, selection?: WordSelection, instruction?:string) {
  return inspectWordSource(await openDocument(base),selection,instruction);
}

// The layout is optional. A failed privacy check must never fall back to
// sending the unfiltered local Markdown, even in a read-only document.
export async function wordRequestContext(base: WritingRevision, range: DocumentSelection | undefined, instruction: string) {
  const [document, { wordAssistantSource }] = await Promise.all([
    openDocument(base), loadWordReader(() => import('./wordPrivacy'), 'wordPrivacy'),
  ]);
  const source = await wordAssistantSource(document.files, base.markdown, range);
  const snapshot = !range || range.word
    ? await inspectWordSource(document, range?.word, instruction).catch(() => undefined) : undefined;
  return { source, snapshot };
}

export async function inspectWordSource({bytes,files}:Pick<Awaited<ReturnType<typeof openDocument>>,'bytes'|'files'>,
  selection?:WordSelection,instruction?:string) {
  const {body,readOnly} = inspectWordBody(files);
  const editor = createDocxEditor({document:bytes,container:document.createElement('div')});
  try {
    if (editor.snapshot().isOpening) await editor.save();
    if (editor.snapshot().parseError) throw new WordEditUnsupported();
    if (selection && !selectFormatTarget(editor,selection)) throw new WordEditUnsupported();
    return {...inspectFormatting(editor,body,files,selection,instruction),readOnly};
  } catch (error) {
    // A layout failure must never remove the protection flag.
    if (readOnly) return {readOnly,storyNumbers:undefined,wordFormat:undefined,wordLayout:undefined};
    throw error;
  } finally { editor.destroy(); }
}

function setPage(editor:DocxEditorInstance, page:NonNullable<WritingFormat['page']>, body:Element) {
  const current = editor.snapshot().pageSetup;
  if (!current || body.getElementsByTagNameNS(body.namespaceURI,'sectPr').length>1) throw new WordEditUnsupported();
  const twips = centimetersToTwips;
  const side = current.marginsTwips;
  const marginTop = page.top===undefined ? side.top : twips(page.top);
  const marginRight = page.right===undefined ? side.right : twips(page.right);
  const marginBottom = page.bottom===undefined ? side.bottom : twips(page.bottom);
  const marginLeft = page.left===undefined ? side.left : twips(page.left);
  let width = page.width===undefined ? current.pageWidthTwips : twips(page.width);
  let height = page.height===undefined ? current.pageHeightTwips : twips(page.height);
  if (page.orientation && (page.orientation==='landscape') !== (width>height)) [width,height]=[height,width];
  if (width>maxPageLength || height>maxPageLength || width<=marginLeft+marginRight+(current.gutterTwips ?? 0)
    || height<=marginTop+marginBottom || !applyFormat(editor,{
      type:'setPageSetup',scope:'document',
      ...(page.width!==undefined && {pageWidth:width,pageHeight:height}),
      ...(page.orientation || page.width!==undefined ? {orientation:width>height ? 'landscape':'portrait'} : {}),
      ...(page.top!==undefined && {marginTop}), ...(page.right!==undefined && {marginRight}),
      ...(page.bottom!==undefined && {marginBottom}), ...(page.left!==undefined && {marginLeft}),
    })) throw new WordEditUnsupported();
}

export function formatDocument(base: WritingContent, format: WritingFormat, selection?: WordSelection) {
  return withWordEditor(base, async (editor, verify, body) => {
    const { projectWord } = await import('./formats');
    const {page,paragraphs,...uniform} = format;
    if (selection && page || !selectFormatTarget(editor,selection) || !editor.query({type:'selectedText'})) throw new WordEditUnsupported();
    const before = editor.getParagraphs().map(row=>row.acceptedText);
    if (page) setPage(editor,page,body);
    if (Object.keys(uniform).length) setFormat(editor,uniform);
    if (paragraphs) {
      const rows = wordScope(editor,selection);
      for (const {from,to=from,quote,...fields} of paragraphs) {
        const first = rows[from-1], last = rows[to-1];
        if (!first || !last || from>to || rows.slice(from-1,to).some(row=>row.block.text!==row.block.acceptedText))
          throw new WordEditUnsupported();
        if (quote) {
          if (from!==to || !uniqueQuote(first.text,quote)) throw new WordEditUnsupported();
          const start = first.start+first.text.indexOf(quote);
          if (!selectRun(editor,first,start,start+quote.length)) throw new WordEditUnsupported();
        } else if (first===last) {
          if (!selectRun(editor,first)) throw new WordEditUnsupported();
        } else {
          const range = {scope:{kind:'body' as const},anchor:{blockId:first.block.blockId,offset:first.start},
            head:{blockId:last.block.blockId,offset:last.end}};
          if (!editor.exec({type:'setSelection',range}).ok) throw new WordEditUnsupported();
        }
        setFormat(editor,fields);
      }
    }
    const after = editor.getParagraphs();
    if (before.length!==after.length || before.some((text,i)=>text!==after[i].acceptedText)) throw new WordEditUnsupported();
    const output = verify(new Uint8Array(await editor.save()));
    return { markdown: await projectWord(output), docx: encodeWordSource(output), originalDocx: base.originalDocx ?? base.docx };
  });
}

export function editWordTargets(base:WritingContent, patches:WordPatches) {
  return withWordEditor(base,async (_editor,_verify,body,_bytes,files)=>{
    const output = patchTargets(files,body,patches);
    if (!output) return base;
    const { projectWord } = await import('./formats');
    const content = {...base,markdown:await projectWord(output),docx:encodeWordSource(output),originalDocx:base.originalDocx ?? base.docx};
    return withWordEditor(content,()=>content);
  });
}
