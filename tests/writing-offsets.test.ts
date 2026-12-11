import { expect, it } from 'vitest';
import { Schema, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { structuralSelectionRange, tolerantRange, uniqueRange } from '../src/app/writing/offsets';

it('finds plain text inside Markdown, skipping inline syntax', () => {
  const markdown = 'Title\n\nSelected **tail**';
  expect(tolerantRange(markdown, 'tail')).toEqual({ start: markdown.indexOf('tail'), end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Selected tail')).toEqual({ start: 7, end: markdown.length - 2 });
  expect(tolerantRange(markdown, 'Title')).toEqual({ start: 0, end: 5 });
});

it('collapses whitespace in the native Word text fallback', () => {
  const markdown = 'First paragraph.\n\nSecond paragraph.';
  expect(tolerantRange(markdown, 'First paragraph. Second paragraph.')).toEqual({ start: 0, end: markdown.length });
});

it('returns nothing for text that is absent or empty', () => {
  expect(tolerantRange('Alpha', 'Beta')).toBeUndefined();
  expect(tolerantRange('Alpha', '   ')).toBeUndefined();
  expect(tolerantRange('# Heading', 'Heading')).toEqual({ start: 2, end: 9 });
});

it('rejects repeated or joined words in the native Word text fallback', () => {
  expect(uniqueRange('🌱 **word** and word', 'word')).toBeUndefined();
  expect(tolerantRange('a b', 'ab')).toBeUndefined();
  expect(tolerantRange('a\u00a0\tb', 'a b')).toEqual({ start: 0, end: 4 });
});

const marks = { bold: '**', italic: '*', code: '`' };
const schema = new Schema({
  nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} },
  marks: { bold: {}, italic: {}, code: {} },
});
const leaf = (text: string, mark?: keyof typeof marks) => schema.text(text, mark ? [schema.mark(mark)] : []);
const paragraph = (...nodes: ProseMirrorNode[]) => schema.node('paragraph', null, nodes);
function markdown(doc: ProseMirrorNode) {
  return doc.children.map(block => block.children.map(node => {
    const delimiter = marks[node.marks[0]?.type.name as keyof typeof marks] ?? '';
    return delimiter + node.text + delimiter;
  }).join('')).join('\n\n');
}

function replace(doc: ProseMirrorNode, from: number, to: number, source = markdown(doc)) {
  const state = EditorState.create({ doc, selection: TextSelection.create(doc, from, to) });
  const range = structuralSelectionRange(source, state, markdown);
  return range && source.slice(0, range.start) + 'Revised' + source.slice(range.end);
}

it('maps adjacent plain and marked text while retaining the formatting of an interior selection', () => {
  const doc = schema.node('doc', null, [paragraph(leaf('Selected '), leaf('tail', 'bold'))]);
  expect(replace(doc, 1, 14)).toBe('Revised');
  expect(replace(doc, 10, 14)).toBe('Selected **Revised**');
  expect(replace(doc, 1, 14, 'Selected **tail**\n')).toBe('Revised\n');
});

it('uses structural offsets to distinguish repeats and span balanced marks or blocks', () => {
  const first = paragraph(leaf('word '), leaf('word', 'italic'), leaf(' and '), leaf('word', 'code'));
  const doc = schema.node('doc', null, [first, paragraph(leaf('End'))]);
  expect(replace(doc, 6, 10)).toBe('word *Revised* and `word`\n\nEnd');
  expect(replace(doc, 1, 19)).toBe('Revised\n\nEnd');
  expect(replace(doc, 1, first.nodeSize + 1 + 3)).toBe('Revised');
});

it('refuses to splice a selection whose boundary needs to move outside the editable slice', () => {
  const doc = schema.node('doc', null, [paragraph(leaf('first bold', 'bold'), leaf(' plain'))]);
  expect(replace(doc, 7, 17)).toBeUndefined();
});
