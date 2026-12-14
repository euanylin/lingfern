import { commandForSlot, commandForSlotValue, type DocxEditorInstance } from '@docx-editor.dev/core';
import type { FormatAction } from './WordFormatting';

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
