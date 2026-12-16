import { expect, it } from 'vitest';
import { orderedRange, passageRange, tolerantRange, uniqueRange } from '../src/app/writing/offsets';

it('matches the second occurrence by paragraph and character offsets only on verified source lines', () => {
  const texts = ['Same 🌱 same','Same 🌱 same'];
  const blocks = texts.map(text => ({ text, acceptedText:text }));
  const word = { anchor:{paragraph:1,offset:12},head:{paragraph:1,offset:8},text:'same' };
  for (const source of [texts.join('\r\n\r\n'),'Same 🌱 **same**\n\nSame 🌱 **same**','Same 🌱 *same*\n\nSame 🌱 *same*']) {
    const start = source.lastIndexOf('same');
    expect(orderedRange(source,blocks,word)).toEqual({start,end:start+4});
    expect(orderedRange('Extra\n\n'+source,blocks,word)).toBeUndefined();
    expect(orderedRange(source,blocks,{...word,text:'Same'})).toBeUndefined();
    const afterBlank={...word,anchor:{...word.anchor,paragraph:2},head:{...word.head,paragraph:2}};
    expect(orderedRange(source,[blocks[0],{text:'',acceptedText:''},blocks[1]],afterBlank)).toEqual({start,end:start+4});
  }
  const source = 'Some text \n\nother text';
  const rows = source.split('\n\n').map(text=>({text,acceptedText:text}));
  const range = orderedRange(source,rows,{anchor:{paragraph:0,offset:5},head:{paragraph:1,offset:5},text:'text \nother'});
  expect(range && source.slice(range.start,range.end)).toBe('text \n\nother');
});

it('addresses repeated text after a heading and inside a numbered list by the verified visible offset', () => {
  const source='# Heading\n\n1. **Same**\n2. **Same**';
  const blocks=['Heading','Same','Same'].map(text=>({text,acceptedText:text}));
  const last={anchor:{paragraph:2,offset:0},head:{paragraph:2,offset:4},text:'Same'};
  const start=source.lastIndexOf('**Same**');
  expect(orderedRange(source,blocks,last)).toEqual({start,end:start+8});
  const substring={...last,head:{paragraph:2,offset:2},text:'Sa'};
  expect(orderedRange(source,blocks,substring)).toEqual({start:start+2,end:start+4});
  expect(orderedRange(source.replace('Heading','Other'),blocks,last)).toBeUndefined();
});

it('uses the selection offset inside a unique verbatim paragraph', () => {
  const line = 'word and word';
  expect(passageRange(line, line, 'word', 9)).toEqual({ start: 9, end: 13 });
  expect(passageRange(line + '\n\n' + line, line, 'word', 9)).toBeUndefined();
  expect(passageRange(line, line, ' ', 4)).toBeUndefined();
});

it('keeps a closing emphasis marker in the range for a whole paragraph', () => {
  const source = 'Before.\n\nSelected **tail**\n\nAfter.';
  const range = passageRange(source, 'Selected tail', 'Selected tail', 0)!;
  expect(source.slice(range.start, range.end)).toBe('Selected **tail**');
});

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
