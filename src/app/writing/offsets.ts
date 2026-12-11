import type { EditorState } from '@tiptap/pm/state';
import type { Node as ProseMirrorNode, Mark } from '@tiptap/pm/model';

const syntax = new Set(['*', '_', '~', '`', '>', '#', '|']);
const space = (character: string) => /\s/.test(character);

const normalize = (text: string) => text.replace(/[*_~`>#|]/g, '').replace(/\s+/g, ' ').trim();

export type Range = { start: number; end: number };
export type DocumentSelection = Range & { source: string };
export type ReportSelection = (selection?: DocumentSelection | null) => void;

export function tolerantRange(markdown: string, text: string, from = 0, to = markdown.length): Range | undefined {
  const needle = normalize(text);
  if (!needle) return;
  const limit = Math.min(to, markdown.length);
  for (let start = Math.max(0, from); start <= limit - needle.length; start++) {
    if (markdown[start] !== needle[0]) continue;
    let cursor = start, matched = 0, last = start, gap = false;
    while (cursor < limit && matched < needle.length) {
      const character = markdown[cursor];
      if (syntax.has(character)) { cursor++; continue; }
      if (space(character)) {
        if (!gap && needle[matched] !== ' ') break;
        if (!gap) matched++;
        gap = true;
        cursor++;
        continue;
      }
      if (character !== needle[matched]) break;
      gap = false;
      matched++;
      last = cursor;
      cursor++;
    }
    if (matched === needle.length) return { start, end: last + 1 };
  }
}

export function uniqueRange(markdown: string, text: string, start = 0, end = markdown.length) {
  const hit = tolerantRange(markdown, text, start, end);
  return hit && !tolerantRange(markdown, text, hit.start + 1, end) ? hit : undefined;
}

// Map an editor selection by replacing it with a marker in an undispatched
// transaction. Only allow string replacement when the same serialization can
// be produced by changing one exact, contiguous slice of the saved Markdown.
export function structuralSelectionRange(source: string, state: EditorState, serialize: (doc: ProseMirrorNode) => string): Range | undefined {
  const { doc, selection, schema } = state;
  const { from, to, $from, $to } = selection;
  if (selection.empty || !doc.textBetween(from, to, ' ').trim()) return;
  // Do not let the replacement fitter change list/table structure.
  if (!$from.sameParent($to) && ($from.depth !== 1 || $to.depth !== 1)) return;
  let counter = 0;
  let marker: string;
  do marker = 'LingfernSelection' + counter++ + 'Marker'; while (source.includes(marker));
  let common: readonly Mark[] | undefined;
  let unsupported = false;
  doc.nodesBetween(from, to, node => {
    if (node.isText) common = common ? common.filter(mark => mark.isInSet(node.marks)) : node.marks;
    else if (node.isInline && !node.isText && node.type.name !== 'hardBreak') unsupported = true;
  });
  if (unsupported || !common) return;
  try {
    const transformed = serialize(state.tr.replaceWith(from, to, schema.text(marker, common)).doc);
    const at = transformed.indexOf(marker);
    if (at < 0 || transformed.indexOf(marker, at + marker.length) >= 0) return;
    const before = transformed.slice(0, at);
    // Markdown serializers may drop an imported file's final blank lines.
    const after = transformed.slice(at + marker.length).replace(/\n+$/, '');
    const body = source.replace(/\n+$/, '');
    const end = body.length - after.length;
    if (at < end && body.startsWith(before) && body.endsWith(after)) return { start: at, end };
  } catch { /* An unsupported selection must not become a whole-document edit. */ }
}
