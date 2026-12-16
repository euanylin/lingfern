import { commandForSlot, commandForSlotValue, createDocxEditor, type DocxEditorInstance, type RunFormatting } from '@docx-editor.dev/core';
import type { FormatAction } from './WordFormatting';
import type { WordSelection } from './offsets';
import type { WritingContent, WritingRevision } from '../../shared/writing';
import type { WritingFormat } from '../../shared/writingAi';
import { openDocument } from './wordDocument';
import { wordWriter, type WordWriter } from './nativeWordPackage';
import { editableWordBody, encodeWordSource, WordEditUnsupported } from './wordRoundTrip';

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
    // Set all script-specific font slots.
    return !!editor.surface && editor.surface.setRunProperty('rFonts', { ascii: value, hAnsi: value, eastAsia: value, cs: value }) === null;
  }
  const attributes = { val: String(Number(value.replace(',', '.')) * 2) };
  return !!editor.surface && editor.surface.setRunProperties([{ localName: 'sz', attributes }, { localName: 'szCs', attributes }]) === null;
}

const marks = ['bold', 'italic', 'underline', 'strike'] as const;

export function formatSteps(current: { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean } | null, format: WritingFormat) {
  const steps: FormatAction[] = [];
  if (format.font) steps.push({ type: 'wordField', slot: 'font.family', value: format.font });
  if (format.size !== undefined) steps.push({ type: 'wordField', slot: 'font.size', value: String(format.size) });
  for (const mark of marks) if (format[mark] !== undefined && current?.[mark] !== format[mark]) steps.push({ type: 'toggleMark', mark });
  if (format.align) steps.push({ type: 'setAlignment', align: format.align });
  return steps;
}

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

// Never toggle a mixed range based on the first run. Set both script variants
// explicitly, including false values, on a disposable copy of the saved file.
function setFormat(editor: DocxEditorInstance, format: WritingFormat) {
  const properties = { bold: ['b', 'bCs'], italic: ['i', 'iCs'], underline: ['u'], strike: ['strike'] };
  for (const step of formatSteps(null, format)) {
    if (step.type !== 'toggleMark') {
      if (!applyFormat(editor, step)) throw new WordEditUnsupported();
      continue;
    }
    const mark = step.mark as keyof typeof properties;
    const val = mark === 'underline' ? format[mark] ? 'single' : 'none' : format[mark] ? '1' : '0';
    if (editor.surface?.setRunProperties(properties[mark].map(localName => ({ localName, attributes: { val } }))) !== null) {
      throw new WordEditUnsupported();
    }
  }
}

async function withWordEditor<T>(base: WritingContent,
  run: (editor: DocxEditorInstance, verify: WordWriter, body: Element, bytes: Uint8Array<ArrayBuffer>) => T | Promise<T>) {
  const { bytes, files } = await openDocument(base);
  const { body } = editableWordBody(files);
  const editor = createDocxEditor({ document: bytes, container: document.createElement('div') });
  try {
    const verify = await wordWriter(editor, files, bytes);
    return await run(editor, verify, body, bytes);
  } finally { editor.destroy(); }
}

// Check staged edits and recovery copies against the live editor's rules.
export function stageWordText(base: WritingContent, markdown: string) {
  return withWordEditor({...base, markdown}, (editor, _verify, _body, bytes) => {
    if (!base.markdown?.trim() && !editor.getParagraphs().some(block => block.acceptedText.trim())) throw new WordEditUnsupported();
    const docx = encodeWordSource(bytes);
    return docx === base.docx ? {} : { docx, originalDocx: base.originalDocx ?? base.docx };
  });
}

function withWordScope<T>(base: WritingContent, selection: WordSelection | undefined,
  run: (editor: DocxEditorInstance, verify: WordWriter, body: Element) => T | Promise<T>) {
  return withWordEditor(base,(editor,verify,body) => {
    if (!selectFormatTarget(editor, selection) || !editor.query({ type: 'selectedText' })) throw new WordEditUnsupported();
    return run(editor,verify,body);
  });
}

// The toolbar reports false for a mark on only part of a selection. Read the
// effective style at verified run boundaries on the disposable editor instead.
function runFormats(editor: DocxEditorInstance, body: Element, selection?: WordSelection) {
  const blocks = editor.getParagraphs();
  const paragraphs = body.getElementsByTagNameNS(body.namespaceURI, 'p');
  const [from,to] = selection ? [selection.anchor,selection.head].sort((a,b)=>a.paragraph-b.paragraph || a.offset-b.offset)
    : [{paragraph:0,offset:0},{paragraph:paragraphs.length-1,offset:Infinity}];
  const formats: RunFormatting[] = [];
  for (let index = from.paragraph; index <= to.paragraph; index++) {
    const block = blocks[index], paragraph = paragraphs[index];
    if (!paragraph || !block || block.acceptedText !== block.text) return;
    const strings = [...paragraph.getElementsByTagNameNS(body.namespaceURI,'t')].map(node=>node.textContent ?? '');
    if (strings.join('') !== block.text) return;
    let offset = 0;
    for (const text of strings) {
      const start = index === from.paragraph ? Math.max(from.offset,offset) : offset;
      offset += text.length;
      const end = index === to.paragraph ? Math.min(to.offset,offset) : offset;
      if (start >= end) continue;
      // Bound extra layout work on highly fragmented documents.
      if (formats.length >= 64) return;
      const anchor = {blockId:block.blockId,offset:start}, head = {blockId:block.blockId,offset:end};
      if (!editor.exec({type:'setSelection',range:{anchor,head}}).ok ||
        editor.query({type:'selectedText'}) !== block.text.slice(start,end)) return;
      const format = editor.query({type:'selectionFormatting'});
      if (!format) return;
      formats.push(format);
    }
  }
  return formats;
}

// Only style fields leave the editor, never header stories, page data or XML.
export function readWordFormat(base: WritingRevision, selection?: WordSelection) {
  return withWordScope(base, selection, (editor, _verify, body) => {
    const current = editor.query({ type: 'selectionFormatting' });
    if (!current) return;
    const runs = runFormats(editor,body,selection);
    function field(key: typeof marks[number] | 'fontFamily' | 'fontSizePt') {
      const values = new Set(runs?.map(run=>run[key]));
      if (values.size > 1) return 'mixed';
      if (values.size === 1) return [...values][0];
      return current?.[key] === false ? undefined : current?.[key];
    }
    const align = current.disagrees?.alignment ? 'mixed' : current.alignment === 'both' ? 'justify' : current.alignment;
    return { font:field('fontFamily'), size:field('fontSizePt'), align, ...Object.fromEntries(marks.map(mark=>[mark,field(mark)])) };
  });
}

export function formatDocument(base: WritingContent, format: WritingFormat, selection?: WordSelection) {
  return withWordScope(base, selection, async (editor, verify) => {
    const { projectWord } = await import('./formats');
    setFormat(editor, format);
    const output = verify(new Uint8Array(await editor.save()));
    return { markdown: await projectWord(output), docx: encodeWordSource(output), originalDocx: base.originalDocx ?? base.docx };
  });
}
