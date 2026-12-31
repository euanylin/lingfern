import { expect, it } from 'vitest';
import { replaceWritingSelection } from '../src/app/writing/markdown';
import { orderedRange, passageRange, tolerantRange, uniqueRange, wordSelectionRange } from '../src/app/writing/offsets';
import { assistantSource } from '../src/shared/writingAi';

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

it('selects the right occurrence when punctuation beside a mark requires a numeric reference', () => {
  for (const name of ['李明','𠮷野']) {
    const encoded = '&#' + name.codePointAt(0) + ';' + name.slice(-1);
    const source = '**姓名：**' + encoded + '\n\n' + name;
    const blocks = ['姓名：' + name, name].map(text => ({ text, acceptedText:text }));
    const first = { anchor:{paragraph:0,offset:3}, head:{paragraph:0,offset:3+name.length}, text:name };
    const second = { anchor:{paragraph:1,offset:0}, head:{paragraph:1,offset:name.length}, text:name };
    const offset = source.indexOf(encoded);
    expect(orderedRange(source, blocks, first)).toEqual({start:offset,end:offset+encoded.length});
    expect(orderedRange(source, blocks, second)).toEqual({start:source.lastIndexOf(name),end:source.length});
    expect(passageRange(source, blocks[0].text, name, 3)).toEqual({start:offset,end:offset+encoded.length});
    expect(uniqueRange(source, name)).toBeUndefined();
    expect(uniqueRange(source, String(name.codePointAt(0)))).toBeUndefined();
  }
});

it('maps an escaped heading suffix and a line break without changing the paragraph index', () => {
  const block = 'Topic ###\nEnd';
  const source = '## Topic &#35;##&#10;End\n\n## Topic &#35;##&#10;End';
  const rows = [block,block].map(text => ({ text, acceptedText: text }));
  const range = wordSelectionRange(source, rows, {
    anchor: { paragraph: 1, offset: 6 }, head: { paragraph: 1, offset: 11 }, text: '###\nE',
  });
  expect(range?.start).toBe(source.lastIndexOf('&#35;'));
  expect(range && source.slice(range.start, range.end)).toBe('&#35;##&#10;E');
});

it('keeps a closing emphasis marker in the range for a whole paragraph', () => {
  const source = 'Before.\n\nSelected **tail**\n\nAfter.';
  const range = passageRange(source, 'Selected tail', 'Selected tail', 0)!;
  expect(source.slice(range.start, range.end)).toBe('Selected **tail**');
});

it('uses the visible paragraph and offset even when links or entities hide another match', () => {
  const text = 'Roses are red';
  const rows = [text, text].map(value => ({ text:value, acceptedText:value }));
  for (const [before, after] of [['[Roses](https://example.com/red) are ', ''], ['Roses &#x61;re ', ''], ['Roses are [', '](https://example.com/red)']]) {
    for (const paragraph of [0, 1]) {
      const lines = [text, text];
      lines[paragraph] = before + 'red' + after;
      const source = lines.join('\n\n');
      const start = (paragraph ? text.length + 2 : 0) + before.length;
      const a = { paragraph, offset:10 }, b = { paragraph, offset:13 };
      for (const [anchor,head] of [[a,b],[b,a]]) {
        expect(wordSelectionRange(source, rows, { anchor,head,text:'red' })).toEqual({ start, end:start+3 });
      }
    }
  }
});

it('excludes link destinations and titles from selection matching', () => {
  const rows = [{ text:'red apple', acceptedText:'red apple' }];
  const pick = (source: string, from: number, to: number, text: string) => wordSelectionRange(source, rows, {
    anchor:{ paragraph:0, offset:from }, head:{ paragraph:0, offset:to }, text,
  });
  for (const label of ['r<u>ed</u>', '<u>r</u>ed', '&#x72;ed', 'red']) {
    const source = '[' + label + ' apple](https://example.com/red "red")';
    expect(pick(source, 0, 3, 'red')).toEqual({ start:1, end:1+label.length });
    expect(pick(source, 0, 3, 'apple')).toBeUndefined();
  }
  const source = '[red](https://example.com) apple';
  const partial = pick(source, 1, 5, 'ed a')!;
  expect(assistantSource(source, partial).markdown).toBe('ed a');
  expect(replaceWritingSelection(source, partial, 'ZZ')).toBe('[r](https://example.com)ZZpple');
  expect(pick(source, 0, 5, 'red a')).toEqual({ start:0, end:source.indexOf('pple') });
  expect(pick('![red apple](https://example.com/red)', 0, 3, 'red')).toBeUndefined();
});

it('tracks a styled word across escapes, reference links and adjacent link labels', () => {
  for (const [source, text, selected, raw] of [
    ['[\\[Hi\\]_red_](https://example.com)', '[Hi]red', 'r', 'r'],
    ['[*re<u>d</u>*][ref]\n\n[ref]: https://example.com/red', 'red', 'ed', 'e<u>d</u>'],
    ['[_red_](a)[second](b)', 'redsecond', 'd', 'd'],
    ['A [*r**ed***](https://example.com) B', 'A red B', 'red', 'r**ed**'],
  ]) {
    const offset = text.indexOf(selected);
    const range = wordSelectionRange(source, [{text,acceptedText:text}], {
      anchor:{paragraph:0,offset}, head:{paragraph:0,offset:offset+selected.length}, text:selected,
    });
    expect(range && source.slice(range.start, range.end)).toBe(raw);
  }
});

it('matches escaped reference labels to their definitions at the visible offset', () => {
  for (const [escaped, visible] of [['\\\x60', '\x60'], ['\\[name\\]', '[name]'], ['&#42;', '*']]) {
    const label = 'old ' + escaped;
    const text = 'Read old ' + visible + ' here.';
    for (const tail of ['', '[]', '[' + label + ']']) {
      const source = 'Read [' + label + ']' + tail + ' here.\n\n[' + label + ']: https://example.org/read';
      const selected = wordSelectionRange(source, [{text,acceptedText:text}], {
        anchor:{paragraph:0,offset:5}, head:{paragraph:0,offset:8}, text:'old',
      });
      expect(selected).toEqual({ start:6, end:9 });
    }
  }
});

it('rejects a stale reference when only a different escaped label remains', () => {
  const text = 'Read old * here.';
  const source = 'Read [old \\*] here.\n\n[old \\!]: https://example.org/read';
  expect(wordSelectionRange(source, [{text,acceptedText:text}], {
    anchor:{paragraph:0,offset:5}, head:{paragraph:0,offset:8}, text:'old',
  })).toBeUndefined();
});

it('maps selections next to inline code without treating its contents as Markdown', () => {
  for (const [code, display] of [['`foo`', 'foo'], ['``x`y``', 'x`y'], ['`*x*`', '*x*'], ['`  x  `', ' x ']]) {
    const line = 'Use ' + code + ' and [the link](#next)';
    const text = 'Use ' + display + ' and the link';
    const source = line + '\n\n' + line;
    const offset = text.indexOf(' and ');
    const rows = [text, text].map(text => ({ text, acceptedText: text }));
    const range = wordSelectionRange(source, rows, {
      anchor: { paragraph: 1, offset }, head: { paragraph: 1, offset: offset + 5 }, text: ' and ',
    });
    const start = source.lastIndexOf(' and ');
    expect(range).toEqual({ start, end: start + 5 });
  }
});

it('includes entire escapes and entities when replacing visible Word text', () => {
  for (const [text, raw] of [['$5', '\\$5'], ['&', '&amp;'], ['<', '&lt;'], ['>', '&gt;'], ['[x]', '\\[x\\]']]) {
    const sentence = 'A ' + text + ' B', source = 'A ' + raw + ' B';
    const block = {text: sentence, acceptedText: sentence};
    const word = {anchor: {paragraph: 0, offset: 2}, head: {paragraph: 0, offset: 2 + text.length}, text};
    const expected = {start: 2, end: 2 + raw.length};
    expect(orderedRange(source, [block], word)).toEqual(expected);
    expect(passageRange(source, sentence, text, 2)).toEqual(expected);
    expect(orderedRange(source + '\n\n' + source, [block, block], word)).toEqual(expected);
    expect(uniqueRange(source + ' ' + source, text)).toBeUndefined();
  }
  expect(uniqueRange('A &amp; B', 'amp')).toBeUndefined();
});

it('keeps escaped punctuation distinct from adjacent emphasis in repeated paragraphs', () => {
  for (const [literal, raw] of [['**test**', '\\*\\*test\\*\\*'], ['_name_', '\\_name\\_'], ['~~old~~', '\\~\\~old\\~\\~'], ['<u>x</u>', '&lt;u&gt;x&lt;/u&gt;']]) {
    const line = '**Label:**' + raw + ' _tail_', text = 'Label:' + literal + ' tail';
    const blocks = [text, text].map(value => ({text: value, acceptedText: value}));
    const word = {anchor: {paragraph: 1, offset: 6}, head: {paragraph: 1, offset: 6 + literal.length}, text: literal};
    const source = line + '\n\n' + line, start = source.lastIndexOf(raw);
    expect(orderedRange(source, blocks, word)).toEqual({start, end: start + raw.length});
    const inside = literal.slice(1, -1);
    const inner = orderedRange(source, blocks, {anchor: {paragraph: 1, offset: 7}, head: {paragraph: 1, offset: 7 + inside.length}, text: inside});
    expect(inner && source.slice(inner.start, inner.end)).toBe(raw.startsWith('&') ? raw.slice(4, -4) : raw.slice(2, -2));
  }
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

it('maps a selection in a long repetitive Word paragraph with a line break', () => {
  const prefix = 'a'.repeat(32_000);
  const markdown = prefix + '\n\n' + prefix + 'b  \nTail';
  const paragraphs = [prefix, prefix + 'b\nTail'].map(text => ({ text, acceptedText: text }));
  const anchor = { paragraph: 1, offset: prefix.length };
  const word = { anchor, head: { ...anchor, offset: anchor.offset + 1 }, text: 'b' };
  const start = markdown.indexOf('b');
  expect(wordSelectionRange(markdown, paragraphs, word)).toEqual({ start, end: start + 1 });
});

it('rejects repeated or joined words in the native Word text fallback', () => {
  expect(uniqueRange('a**a**a', 'aa')).toBeUndefined();
  expect(uniqueRange('🌱 **word** and word', 'word')).toBeUndefined();
  expect(tolerantRange('a b', 'ab')).toBeUndefined();
  expect(tolerantRange('a\u00a0\tb', 'a b')).toEqual({ start: 0, end: 4 });
});

it('keeps selected spaces and whole marks across Word style and paragraph boundaries', () => {
  for (const [left,right] of [['**','**'],['*','*'],['~~','~~'],['<u>','</u>']]) {
    const marked = left + '1.' + right;
    for (const [tail,visible] of [['  end','  end'],[' ',' '],['&#32;',' ']]) {
      const source = 'Test ' + marked + tail;
      const text = 'Test 1.' + visible;
      const paragraphs = [{text,acceptedText:text}];
      const word = {anchor:{paragraph:0,offset:8},head:{paragraph:0,offset:5},text:'1. '};
      const range = wordSelectionRange(source, paragraphs, word)!;
      expect(source.slice(range.start,range.end)).toBe(marked + (tail.startsWith('&') ? tail : ' '));
      expect(source.slice(0,range.start)+'ZX'+source.slice(range.end)).toBe('Test ZX' + visible.slice(1));
    }
  }
  const source = 'Test **Alice**\n\nBob Smith';
  const rows = ['Test Alice','Bob Smith'].map(text=>({text,acceptedText:text}));
  for (const [text,from,to,expected] of [
    ['Alice\nBob',5,3,'**Alice**\n\nBob'], ['Alice\n',5,0,'**Alice**\n\n'], ['\nBob',10,3,'\n\nBob'],
  ] as const) {
    const range = wordSelectionRange(source,rows,{anchor:{paragraph:0,offset:from},head:{paragraph:1,offset:to},text})!;
    expect(source.slice(range.start,range.end)).toBe(expected);
  }
});

it('decodes escapes around inline code and keeps them literal inside each run', () => {
  for (const value of ['a&amp;b', '&lt;', '\\*', '\\_', 'A&#32;B', 'A&#x1f331;B', '\\#x', 'x\\\\y', '&amp;amp;']) {
    const line = 'Left &amp; `' + value + '` then `' + value + '` &lt; end';
    const text = 'Left & ' + value + ' then ' + value + ' < end';
    const row = { text, acceptedText:text };
    const source = line + '\n\n' + line;
    for (const [selected, raw] of [[' then ', ' then '], [value, value], [' < end', ' &lt; end']]) {
      const offset = text.lastIndexOf(selected);
      const range = wordSelectionRange(source, [row, row], {
        anchor:{ paragraph:1, offset:offset + selected.length }, head:{ paragraph:1, offset }, text:selected,
      });
      const start = selected === value ? source.lastIndexOf('`' + raw + '`') + 1 : source.lastIndexOf(raw);
      expect(range).toEqual({ start, end:start + raw.length });
    }
  }
});

it('uses a structured edit instead of splicing an unbalanced Word selection', () => {
  const source = 'Test **Alice**  end';
  const text = 'Test Alice  end';
  const rows = [{text,acceptedText:text}];
  const pick = (start:number,end:number) => ({
    anchor:{paragraph:0,offset:start},head:{paragraph:0,offset:end},text:text.slice(start,end),
  });
  const selected = (start:number,end:number) => wordSelectionRange(source, rows, pick(start,end));
  for (const [from,to,expected] of [[3,8,'TesZZ**ce**  end'],[8,13,'Test **Ali**ZZnd'],[8,11,'Test **Ali**ZZ end']] as const) {
    expect(orderedRange(source,rows,pick(from,to))).toBeUndefined();
    const range = selected(from,to)!;
    expect(assistantSource(source,range).markdown).toBe(text.slice(from,to));
    expect(replaceWritingSelection(source,range,'ZZ')).toBe(expected);
    expect(() => replaceWritingSelection(source.replace('Alice','Other'),range,'ZZ')).toThrow('SCOPE');
  }
  expect(selected(3,10)).toEqual({start:3,end:14});
  expect(selected(5,8)).toEqual({start:7,end:10});
  expect(selected(5,10)).toEqual({start:7,end:12});
});

it('matches Word objects in order while keeping their labels and data outside the edit', () => {
  const image = '![red](data:image/png;base64,cmVk)';
  const text = 'red\uFFFCred\uFFFCred', rows = [{text, acceptedText:text}];
  const pick = (source: string, from: number, to: number) => wordSelectionRange(source, rows, {
    anchor:{paragraph:0,offset:to},head:{paragraph:0,offset:from},text:text.slice(from,to),
  });
  for (const gap of ['', '\n\n', '\r\n\r\n']) {
    const source = ['red', image, '**red**', image, 'red'].join(gap);
    expect(pick(source,1,6)).toBeUndefined();
    expect(pick(source.replace(image,''),4,7)).toBeUndefined();
    for (const [from,raw] of [[0,0],[4,source.indexOf('**red**')+2],[8,source.length-3]] as const) {
      const range = pick(source,from,from+3)!;
      expect(range).toEqual({start:raw, end:raw+3});
      expect(assistantSource(source,range).markdown).toBe('red');
      expect(replaceWritingSelection(source,range,'blue')).toBe(source.slice(0,raw)+'blue'+source.slice(raw+3));
    }
  }
  const source = 'red ' + image + ' red';
  const projected = ['red ', 'red red'].map(text=>({text,acceptedText:text}));
  const label = { anchor:{paragraph:1,offset:0},head:{paragraph:1,offset:3},text:'red' };
  expect(wordSelectionRange(source,projected,label)).toBeUndefined();
  expect(wordSelectionRange(source,projected,{...label,anchor:{paragraph:1,offset:4},head:{paragraph:1,offset:7}}))
    .toEqual({start:source.length-3,end:source.length});
  const escaped = 'red![x\\[red\\]](data:image/png;base64,cmVk)';
  const inline = escaped + 'r\x60ed\x60', visible = 'red\uFFFCred';
  const range = wordSelectionRange(inline,[{text:visible,acceptedText:visible}],{
    anchor:{paragraph:0,offset:4},head:{paragraph:0,offset:6},text:'re',
  })!;
  expect(assistantSource(inline,range).markdown).toBe('re');
  expect(replaceWritingSelection(inline,range,'猫')).toBe(escaped + '猫\x60d\x60');
});

it('preserves both edges of a reversed selection across paragraphs, links and escaped text', () => {
  for (const gap of [' the ', '\n\n', '\r\n\r\n']) {
    const source = 'Before.\n\nA **fox**' + gap + '[dog](https://example.org) ran.\n\nAfter.';
    const rows = ['Before.',...(gap.trim() ? ['A fox the dog ran.'] : ['A fox','dog ran.']),'After.'].map(text=>({text,acceptedText:text}));
    const word = {
      anchor:gap.trim() ? {paragraph:1,offset:11} : {paragraph:2,offset:1}, head:{paragraph:1,offset:4},
      text:gap.trim() ? 'x the d' : 'x\nd',
    };
    const range = wordSelectionRange(source,rows,word)!;
    expect(assistantSource(source,range).markdown).toBe(gap.trim() ? 'x the d' : 'x\n\nd');
    for (const replacement of ['', '猫', 'First\n\nLast']) {
      const inserted = gap.startsWith('\r') ? replacement.replaceAll('\n','\r\n') : replacement;
      expect(replaceWritingSelection(source,range,replacement)).toBe('Before.\n\nA **fo**' + inserted + '[og](https://example.org) ran.\n\nAfter.');
    }
  }
  const text = 'a*b & 🌱a', row = {text,acceptedText:text};
  for (const prefix of ['', '## ', '1. ', '> ']) {
    const source = prefix + '**a\\*b** &amp; *🌱a*';
    const pick = (to:number) => ({anchor:{paragraph:0,offset:1},head:{paragraph:0,offset:to},text:text.slice(1,to)});
    const range = wordSelectionRange(source,[row],pick(8))!;
    expect(assistantSource(source,range).markdown).toBe('*b & 🌱');
    expect(replaceWritingSelection(source,range,'猫')).toBe(prefix + '**a**猫*a*');
    expect(wordSelectionRange(source,[row],pick(7))).toBeUndefined();
    expect(wordSelectionRange(source,[{text,acceptedText:'changed'}],pick(8))).toBeUndefined();
  }
});

it('retains a reference destination when the selection ends inside its label', () => {
  const source = 'A **fox** the [dog][label] ran.\n\n[label]: https://example.org/private';
  const text = 'A fox the dog ran.';
  const range = wordSelectionRange(source,[{text,acceptedText:text}],{
    anchor:{paragraph:0,offset:4},head:{paragraph:0,offset:11},text:'x the d',
  })!;
  expect(assistantSource(source,range).markdown).toBe('x the d');
  expect(replaceWritingSelection(source,range,'猫')).toBe('A **fo**猫[og](https://example.org/private) ran.\n\n[label]: https://example.org/private');
});
