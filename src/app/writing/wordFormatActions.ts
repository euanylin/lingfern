import { commandForSlot, commandForSlotValue, type DocxEditorInstance } from '@docx-editor.dev/core';
import type { FirstFormat, FormatAction } from './WordFormatting';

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
  if (slot === 'font.size') {
    const attributes = { val: String(Number(value.replace(',', '.')) * 2) };
    return !!editor.surface && editor.surface.setRunProperties([{ localName: 'sz', attributes }, { localName: 'szCs', attributes }]) === null;
  }
  return editor.exec(command).ok;
}

// Reject ambiguous selections during conversion.
export function applyFirstFormat(editor: DocxEditorInstance, request: FirstFormat) {
  const body = editor.getParagraphs();
  const { paragraphs, start, end, action } = request;
  if (body.length !== paragraphs.length || body.some((block, i) => block.text !== paragraphs[i])) return false;
  const anchor = { blockId: body[start.index].blockId, offset: start.offset };
  const head = { blockId: body[end.index].blockId, offset: end.offset };
  return editor.exec({ type: 'setSelection', range: { anchor, head } }).ok && applyFormat(editor, action);
}
