import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, downloadTextFile } from '../src/app/downloadTextFile';
import { attachmentDocumentText } from '../src/app/writing/attachmentDocument';
import { createDocumentSearch } from '../src/app/writing/documentSearch';
import { fileStem } from '../src/app/writing/files';
import { exportDocument, exportDocuments, importDocument, importWritingFiles, importZip } from '../src/app/writing/formats';
import { plainText, replaceWritingSelection, visibleWritingChange, writingBlocks } from '../src/app/writing/markdown';
import { writingBranchCopy } from '../src/data/writingBranches';
import { writingContent, type WritingRevision } from '../src/shared/writing';

vi.mock('../src/app/downloadTextFile', () => ({ downloadBlob: vi.fn(), downloadTextFile: vi.fn() }));
afterEach(() => { vi.clearAllMocks(); });

describe('Writing document files', () => {
  it.each([
    ['Compute `x*y*z` today', 'Compute x*y*z today', 'Compute xyz today'],
    ['Use `<u>word</u>` now', 'Use <u>word</u> now', 'Use word now'],
    ['Write `a\\.b &amp; c` here', 'Write a\\.b &amp; c here', 'Write a.b & c here'],
    ['Use `a\nb` here', 'Use a b here', 'Use ab here'],
    ['```js\nconst k=x*y*z\n```', 'const k=x*y*z', 'const k=xyz'],
    ['   ~~~md\n**literal** &amp; x*y*z\n   ~~~', '**literal** &amp; x*y*z', 'literal & xyz'],
    ['    const k=x*y*z', 'const k=x*y*z', 'const k=xyz'],
    ['Link to [**Chapter** 1][id] here\n\n[id]: https://example.org', 'Link to Chapter 1 here', 'Link to Chapter1 here'],
    ['A [reference](https://example.org/a_(b_(c))) here', 'A reference here', 'A reference) here'],
    ['Read [the \\[chapter\\]](https://example.org/a) today', 'Read the [chapter] today', 'Read the chapter today'],
    ['Visit <https://example.org/> today', 'Visit https://example.org/ today', 'Visit today'],
    ['A **bold and *italic*** statement', 'A bold and italic statement', 'A bold anditalic statement'],
    ['**Study***!*', 'Study!', 'Study*!'],
    ['**样例***。*', '样例。', '样例*。'],
    ['**说明：****热**水', '热水', '说明：热水'],
    ['# **Heading**\n*Text*', 'Heading', 'HeadingText'],
    ['> # **Heading**\n> *Text*', 'Text', 'HeadingText'],
    ['- **One**\n- *Two*', 'One', 'OneTwo'],
    ['~~~md\nOne\n~~~\n*Two*', 'Two', 'OneTwo'],
    ['An <U>underlined</U> topic', 'An underlined topic', 'An topic'],
    ['Read \\*\\*one\\*\\* and \\_two\\_ here', 'Read **one** and _two_ here', 'Read one and two here'],
    ['- Foo **bar**\n- Use `x*y*z`', 'Use x*y*z', 'Use xyz'],
    ['> Quote **one** and `x*y*z`', 'Quote one and x*y*z', 'Quote one and xyz'],
    ['| Label | Value |\n|--|--|\n| 2 | `x*y*z` |', 'x*y*z', 'xyz'],
    ['**A** $x*y*z$ here', 'A $x*y*z$ here', 'A $xyz$ here'],
  ])('matches the document text and source without rewriting literal code (%s)', (markdown, visible, absent) => {
    const row: WritingRevision = {
      title: 'Sheet', folder: '', markdown, deleted: false, id: crypto.randomUUID(), revision: crypto.randomUUID(),
      updatedAt: new Date().toISOString(), get docx(): string { throw Error('Unexpected package read'); },
    };
    expect(plainText(markdown)).toContain(visible);
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('en', tokenize);
      row.markdown = markdown;
      expect(search.matches(row, search.normalize(visible))).toBe(true);
      expect(search.matches(row, search.normalize(markdown))).toBe(true);
      expect(search.matches(row, search.normalize(absent))).toBe(false);
      row.markdown = 'Changed';
      expect(search.matches(row, search.normalize(visible))).toBe(false);
    }
  });

  it('finds multiline equations and paragraphs copied from rendered text', () => {
    const row = { title: '', folder: '', markdown: '', deleted: false, id: 'p', revision: 'r', updatedAt: '' };
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('en', tokenize);
      for (const math of ['See $$x^2$$ today', 'A word\n\n$$\n x+1 \n$$\n\n B word', 'A word\n$$\n x+1 \n$$\nB word']) {
        row.markdown = '正文**重点**'.repeat(1200) + ' ' + math + ' here.';
        const query = search.normalize(plainText(math).trim().replaceAll('\n', '\r\n'));
        expect(search.matches(row, query)).toBe(true);
        expect(search.matches(row, query.replace('x', 'z'))).toBe(false);
      }
      row.markdown = 'One **line**\r\n\r\nNext [line](https://example.org).';
      expect(search.matches(row, 'one line\nnext line')).toBe(true);
      expect(search.matches(row, 'one line\nother line')).toBe(false);
      expect(search.matches(row, 'one line next line')).toBe(false);
    }
  });

  it('finds visible punctuation across emphasis in long paragraphs without stripping literal delimiters', () => {
    const search = createDocumentSearch('en');
    const markdown = '**Double-blind** trials: **3.14** units. **标题：**&#26446;明. ' + 'word '.repeat(1700)
      + '**Methods:** Linear model. old_name_field. **literal:**suffix. Use \x60**A/B** here\x60.';
    const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
    const text = plainText(markdown);
    for (const term of ['Double-blind trials', '3.14 units', '标题：李明', 'Methods: Linear model', 'old_name_field',
      '**literal:**suffix', 'oldnamefield', 'literal:suffix', 'A/B here']) {
      expect(search.matches(row, search.normalize(term)), term).toBe(text.includes(term) || markdown.includes(term));
    }
  });

  it('resolves distant reference links without treating code as a definition', () => {
    const fill = 'The **first** passage introduces the exercise.\n\n'.repeat(200);
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('en', tokenize);
      for (const br of ['\n', '\r\n']) for (const wrapped of [false, true]) {
        const definition = '[ref]: https://example.org';
        const markdown = ('Compare [the **examples**][Ref] today.\n\n' + fill
          + (wrapped ? '~~~\n' + definition + '\n~~~' : definition)).replaceAll('\n', br);
        const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
        expect(plainText(markdown).includes('Compare the examples today.')).toBe(!wrapped);
        expect(search.matches(row, 'the examples today.')).toBe(!wrapped);
        expect(search.matches(row, '[ref]: https://example.org')).toBe(true);
      }
    }
  });

  it('resolves a reference beyond a long plain paragraph while preserving list context', () => {
    const search = createDocumentSearch('en');
    const lead = 'Study [concrete **examples**][r] today.\n\n';
    const definition = '[r]: https://example.org';
    const row = { title: '', folder: '', markdown: lead + 'x'.repeat(9_000_000) + '\n\n' + definition,
      deleted: false, id: 'p', revision: 'r', updatedAt: '' };
    const term = 'study concrete examples today.';
    expect(search.matches(row, term)).toBe(true);
    for (const gap of ['', 'Not in the list.\n\n']) {
      row.markdown = lead + 'Normal text.\n\n'.repeat(700) + '- A list\n\n' + gap + '    ' + definition;
      expect(search.matches(row, term)).toBe(!gap);
    }
  });

  it('keeps link destinations out of visible phrases when shortening a long paragraph', () => {
    const longUrl = 'https://example.org/article?ref=' + 'a'.repeat(150);
    const fill = 'More context about the study. '.repeat(280);
    const dense = '一小段**有格式的**句子，'.repeat(350);
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('en', tokenize);
      for (const [markdown, phrase, url] of [
        ['See [the study](https://example.org/paper) next. ' + fill + '_Conclusion_', 'See the study next.', 'https://example.org/paper'],
        ['_See_ [the study](' + longUrl + ') next. ' + fill, 'See the study next.', longUrl],
        [dense + '参考[最新文献](https://example.org/a_(b))有用' + dense, '参考最新文献有用', 'https://example.org/a_(b)'],
      ]) {
        const row = { title: '', folder: '', markdown, deleted: false, id: 'p', revision: 'r', updatedAt: '' };
        expect(plainText(markdown)).toContain(phrase);
        expect(search.matches(row, search.normalize(phrase))).toBe(true);
        expect(search.matches(row, search.normalize(url))).toBe(true);
      }
    }
  });

  it('finds linked and nested text in dense paragraphs without spaces', () => {
    const fill = '正文**重点**'.repeat(1080);
    for (const source of [
      '参考[最新文献](https://example.org/a_(b))有用。示例是**研究*方法***的来源',
      '参考[最新文献](https://example.org/a_(b_(c)))有用。示例是**研究*方法***的来源',
      '正文**[链接](https://example.org/a_b)**后文',
    ]) {
      const markdown = fill + source;
      const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
      const phrase = plainText(source);
      expect(plainText(markdown)).toContain(phrase);
      for (const tokenize of [undefined, writingBlocks]) {
        const search = createDocumentSearch('zh-Hans', tokenize);
        expect(search.matches(row, search.normalize(phrase))).toBe(true);
        expect(search.matches(row, 'https://example.org/a_')).toBe(true);
        expect(search.matches(row, '参考最新文献)有用')).toBe(false);
      }
    }
  });

  it.each(['[1](https://example.org/ref)', '**词**的', 'abc_foo123', '1**2**', '**bold**'])('finds a visible phrase after dense runs of %s', chunk => {
    const markdown = chunk.repeat(Math.ceil(9500 / chunk.length)) + ' '
      + '引自[资料][r]附录。Compare **this *term* again** today.\n\n[r]: https://example.org/book';
    const row = { title: '', folder: '', markdown, deleted: false, id: 'p', revision: 'r', updatedAt: '' };
    const phrase = '引自资料附录。Compare this term again today.';
    expect(plainText(markdown)).toContain(phrase);
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('zh-Hans', tokenize);
      expect(search.matches(row, search.normalize(phrase))).toBe(true);
      expect(search.matches(row, 'https://example.org/book')).toBe(true);
      expect(search.matches(row, '引自资料book附录')).toBe(false);
    }
  });

  it('searches multi-megabyte destinations and emphasized phrases', () => {
    const search = createDocumentSearch('en');
    const size = 8 * 1024 * 1024;
    const row = { title:'', folder:'', markdown:'', deleted:false, id:'p', revision:'r', updatedAt:'' };
    row.markdown = '[start](https://example.org/' + 'a'.repeat(size) + ')end';
    expect(search.matches(row, 'startend')).toBe(true);
    row.markdown = 'start**some ' + 'a '.repeat(size / 2) + 'letters**end';
    expect(search.matches(row, 'lettersend')).toBe(true);
  });

  it.each([125, 300, 510])('keeps a link or nested emphasis intact across search chunks (%i runs)', count => {
    const label = '文字和*斜体*'.repeat(count);
    const tail = '正式**测试**结论，'.repeat(800);
    for (const span of ['示例[标题' + label + '](https://example.org/a_(b))结束', '示例**' + label + '**结束']) {
      const term = plainText(span);
      for (const size of [20, 69, 118, 139, 355]) {
        const markdown = '正常**加粗**内容，'.repeat(size) + '字' + span + tail;
        const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
        expect(plainText(markdown)).toContain(term);
        for (const tokenize of [undefined, writingBlocks]) {
          const search = createDocumentSearch('zh-Hans', tokenize);
          expect(search.matches(row, term)).toBe(true);
        }
      }
    }
  });

  it('finds nested text beside unbroken runs without treating code or math as prose', () => {
    const text = 'Read [the **full** guide](https://example.org) today.';
    for (const fill of ['<u>x</u>', '[x](https://example.org/((((', '**A**:']) {
      const run = fill.repeat(Math.ceil(18_000 / fill.length));
      for (const fence of ['', '\x60', '$']) {
        const markdown = fence + run + ' ' + text + ' ' + run + fence;
        const row = { title: '', folder: '', markdown, deleted: false, id: 'p', revision: 'r', updatedAt: '' };
        for (const tokenize of [undefined, writingBlocks]) {
          const search = createDocumentSearch('en', tokenize);
          expect(search.matches(row, 'read the full guide today.')).toBe(!fence);
          expect(search.matches(row, 'https://example.org')).toBe(true);
        }
      }
    }
  });

  it('keeps inline phrases intact in dense paragraphs', () => {
    const search = createDocumentSearch('en', writingBlocks);
    const fill = 'A **short** paragraph in a scholarly draft. '.repeat(220);
    for (const prefix of [fill.slice(0, 770), fill.slice(0, 1012), fill]) {
      const markdown = prefix + ' Compare [these. Examples](https://example.org/a_(b) "Example") today. '
        + 'A **truly _great_** item. Use \x60x. **Y**\x60 here. ' + fill;
      const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
      for (const term of ['these. examples today.', 'a truly great item.', 'use x. **y** here.']) {
        expect(search.matches(row, term), term).toBe(true);
      }
      expect(search.matches(row, 'use x. y here.')).toBe(false);
    }
  });

  it('finds nested phrases after long unbroken runs in dense paragraphs', () => {
    for (const tokenize of [undefined, writingBlocks]) {
      const search = createDocumentSearch('en', tokenize);
      const url = 'https://example.org/' + 'a'.repeat(1800);
      const prefix = '正文'.repeat(900);
      const suffix = 'Some **bold** text. '.repeat(430);
      const markdown = '[Reference](' + url + ' "Study") ' + prefix + ' Compare **this *term* again** today. ' + suffix;
      const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
      const phrase = prefix.slice(-20) + ' Compare this term again today.';
      expect(plainText(markdown)).toContain(phrase);
      expect(search.matches(row, search.normalize(phrase))).toBe(true);
      expect(search.matches(row, 'reference ' + prefix)).toBe(true);
      expect(search.matches(row, url)).toBe(true);
      expect(search.matches(row, '\uE000')).toBe(false);
      row.markdown = '['.repeat(10500) + ' Compare **this *term* again** today. ' + suffix;
      expect(search.matches(row, '[ compare this term again today.')).toBe(true);
      row.markdown = 'See [the study](' + url + ' ' + prefix + ') today. ' + suffix;
      expect(search.matches(row, 'see the study today.')).toBe(false);
      row.markdown = 'See **marker** &#57344;0&#xe000; here. ' + prefix + suffix;
      expect(search.matches(row, 'see marker \uE0000\uE000 here.')).toBe(true);
    }
  });

  it('keeps literal entities and emphasis in long indented code', () => {
    const search = createDocumentSearch('en', writingBlocks);
    for (const indent of [' \t', '   \t', ' '.repeat(9000)]) {
      const markdown = indent + 'A &amp; B. **literal** text. '.repeat(350);
      const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
      expect(plainText(markdown)).toContain('A &amp; B. **literal** text.');
      expect(search.matches(row, 'a &amp; b. **literal** text')).toBe(true);
      expect(search.matches(row, 'a & b')).toBe(false);
      expect(search.matches(row, 'literal text')).toBe(false);
    }
  });

  it('indexes adjacent and nested emphasis across long plain spans', () => {
    const search = createDocumentSearch('en', writingBlocks);
    const gap = 'ordinary text '.repeat(900);
    for (const phrase of ['Compare **this *term* again** today.', 'A _long **title** here_.', 'p_*Test*',
      'p_*<u>one</u>* here', '😍**__one__** here', 'Before **this****<u>one</u>** here']) {
      const markdown = phrase + ' ' + gap + '**End**';
      const row = { title:'', folder:'', markdown, deleted:false, id:'p', revision:'r', updatedAt:'' };
      expect(search.matches(row, search.normalize(plainText(phrase) + ' ordinary')), phrase).toBe(true);
      expect(search.matches(row, 'ordinary text end')).toBe(true);
      expect(search.matches(row, '\0')).toBe(false);
    }
  });

  it('searches both imported text and Markdown without opening the Word package', async () => {
    const search = createDocumentSearch('en');
    const text = 'A double-blind trial on 2026-12-29 measured 3.14 g. Contact test@example.org. A & B.';
    const [content] = await importWritingFiles(new File([text], 'Research.txt'), 'Inbox', 'Draft');
    const row: WritingRevision = {
      ...content, deleted: false, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
      get docx(): string { throw Error('Unexpected package read'); },
    };
    const matches = (term: string) => search.matches(row, search.normalize(term));
    for (const term of ['research', 'INBOX', 'trial', 'double-blind', '2026-12-29', '3.14', 'test@example.org', 'A & B', 'double\\-blind']) {
      expect(matches(term), term).toBe(true);
    }
    row.markdown = '一份**加粗**文本 &#x1F9E9; a&#64;b.com &amp;lt; 10*20 old_name 新<u>方法</u>的[介绍](https://example.org/ref) Cafe\u0301';
    for (const term of ['一份加粗文本 🧩', 'a@b.com', '&lt;', '10*20', 'old_name', '新方法的介绍', 'example.org/ref', 'CAFÉ']) {
      expect(matches(term), term).toBe(true);
    }
    for (const term of ['1020', 'oldname', 'double-blind', 'a@b.com <']) expect(matches(term), term).toBe(false);
    row.markdown = 'Cost &#128;10. &#xD800; &amp;lt;';
    expect(matches(plainText(row.markdown))).toBe(true);
  });

  it('keeps graphemes intact when importing long filenames and naming recovered sync copies', async () => {
    const prefix = 'a'.repeat(159);
    for (const cluster of ['👩🏽‍💻', 'e\u0301']) {
      const file = new File(['Text'], prefix + cluster + '.md');
      const [doc] = await importWritingFiles(file, '', 'Untitled');
      expect(doc.title).toBe(prefix);
    }
    const revision = crypto.randomUUID();
    const label = ' [sync version ' + revision.slice(0, 8) + ']';
    const stem = prefix.slice(0, 159 - label.length);
    const copy = writingBranchCopy({ title: stem + '🌿', revision, id: crypto.randomUUID(), folder: '',
      updatedAt: new Date().toISOString(), deleted: false, parents: [], markdown: 'Text' });
    expect(copy.title).toBe(stem + label);
  });

  it('keeps short names and distinguishes long titles past the old cutoff in every text format', async () => {
    expect(fileStem('Lesson 1')).toBe('Lesson 1');
    expect(fileStem('Draft: A/B')).toBe('Draft_ A_B');
    expect(fileStem('...')).toBe('document');
    const prefix = 'The first chapter ' + 'x'.repeat(110);
    const title = prefix + ' A';
    const stem = fileStem(title);
    expect(stem).toMatch(/^The first chapter-[a-z0-9]{6}$/);
    expect(fileStem(prefix + ' B')).not.toBe(stem);
    const row = { title, folder: '', markdown: 'Full body', deleted: false,
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    for (const format of ['md', 'txt', 'json'] as const) {
      await exportDocument(row, format);
      const [filename, text] = vi.mocked(downloadTextFile).mock.calls.at(-1)!;
      expect(filename).toBe(stem + '.' + format);
      if (format === 'json') expect(JSON.parse(text)).toMatchObject({ title, markdown: 'Full body' });
      else expect(text).toContain('Full body');
    }
  });

  it.each([
    ['速度 $v=d/t$ 保持不变。', '速度 $v=d/t$ 保持不变。'],
    ['$$\n\\frac{x^2}{y}\n$$', '$$\n\\frac{x^2}{y}\n$$'],
    ['$5 and $10 for $x$ or $5$ units', '$5 and $10 for $x$ or $5$ units'],
    ['**Price** $5 and $10  \n\\$literal\\$ and `$code$`', 'Price $5 and $10\n$literal$ and $code$'],
    ['A\n\n---\n\n![Tree diagram](data:image/png;base64,QUJD)', 'A\n\n* * *\n\nTree diagram'],
    ['![](data:image/png;base64,QUJD)', ''],
  ])('keeps text from Markdown leaf nodes in TXT exports (%s)', async (markdown, expected) => {
    const row = { title: 'Draft', folder: '', markdown, deleted: false, id: crypto.randomUUID(),
      revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    await exportDocument(row, 'txt');
    await exportDocument(row, 'md');
    const [txt, md] = vi.mocked(downloadTextFile).mock.calls;
    expect(txt[1]).toBe(expected);
    expect(md[1]).toBe(markdown);
  });

  it('keeps prices as Word text and distinguishes adjacent equations and Markdown comments', async () => {
    const { Document, Packer, Paragraph } = await import('docx');
    const { extractRawText } = await import('mammoth');
    const lines = ['票价 $5，$10。', 'A ticket cost $5 and a map cost $10.'];
    const buffer = await Packer.toBuffer(new Document({ sections: [{ children: lines.map(line => new Paragraph(line)) }] }));
    const body = (await extractRawText({ buffer })).value.trimEnd();
    const markdown = lines.join('\n\n');
    const literal = await importDocument(new File([body], 'body.txt'));
    expect(plainText(markdown)).toBe(body);
    expect(visibleWritingChange(markdown, literal, false)).toBe(false);

    const math = ' for $5 + x = 8$.\n\n<!-- $5 -->\n\n$$\na + b\n$$';
    const mixed = 'Price $5 and $10' + math;
    expect(visibleWritingChange(mixed, 'Price \\$5 and \\$10' + math, false)).toBe(false);
    expect(visibleWritingChange('$5 + x = 8$。', '\\$5 + x = 8\\$。', false)).toBe(true);
    expect(await importDocument(new File([mixed], 'mixed.md'))).toBe(mixed);
  });

  it('keeps a price separate from a following formula or a dollar inside code', () => {
    const search = createDocumentSearch('zh-CN');
    for (const [source, expected, visible] of [
      ['门票$5。$x^2$ 表示平方。', '门票\\$5。$x^2$ 表示平方。', '门票$5。$x^2$ 表示平方。'],
      ['价格$10！$5$ 是公式。', '价格\\$10！$5$ 是公式。', '价格$10！$5$ 是公式。'],
      ['Price $5 or $10 and code `a$b$c`.', 'Price \\$5 or \\$10 and code `a$b$c`.', 'Price $5 or $10 and code a$b$c.'],
    ]) {
      const row = { title: '', folder: '', markdown: source, id: 'p', revision: 'r', updatedAt: '', deleted: false };
      expect(plainText(source)).toBe(visible);
      expect(visibleWritingChange(source, expected, false)).toBe(false);
      expect(search.matches(row, search.normalize(visible))).toBe(true);
    }
  });

  it('keeps paired prices literal alongside numeric formulas and code', () => {
    for (const prices of ['Tickets cost $5–$10.', '$5-$10 or $20/$30', '$5.50/person–$8/person', 'US$5 to CA$10',
      '儿童$5，成人$10。', 'Cost $5+$10=$15', '子供$5、大人$10。', '어린이$5,성인$10.',
      'US$5 to US$10', '$5或者$10', '$5／$10', '$5か$10', '$5이나$10', '$5또는$10', '票价$5至$10。', '料金は$5から$10まで。', '가격은 $5에서$10까지.']) {
      const tail = ' Use $5$10, $x+1$, \\$3 and `$4-$5`.';
      expect(visibleWritingChange(prices + tail, prices.replaceAll('$', '\\$') + tail, false)).toBe(false);
      expect(plainText(prices)).toBe(prices);
    }
    for (const tail of ['，公式$x+1$。', ': $(x+1)$', ': $-x$', ' and **$10**', ', second: `$10`. Formula $x$.']) {
      expect(visibleWritingChange('$5' + tail, '\\$5' + tail, false), tail).toBe(false);
    }
    for (const formula of ['$5$', '$5$10', '$5-X$10', '$5$–$10$']) {
      expect(visibleWritingChange(formula, formula.replaceAll('$', '\\$'), false)).toBe(true);
    }
  });

  it('measures UTF-8 bytes and keeps combining marks and emoji together', () => {
    expect(fileStem('文'.repeat(10) + '12')).toBe('文'.repeat(10) + '12');
    expect(fileStem('文'.repeat(11))).toMatch(/^文{8}-[a-z0-9]{6}$/u);
    expect(fileStem('文'.repeat(7) + '👩🏽‍💻期末报告')).toMatch(/^文{7}-[a-z0-9]{6}$/u);
    expect(fileStem('e\u0301'.repeat(30))).toBe(fileStem('é'.repeat(30)));
  });

  it('preserves longer titles inside a ZIP and cuts only at grapheme boundaries', async () => {
    const title = '课堂记录'.repeat(14);
    const rows = [title, 'x'.repeat(119) + 'e\u0301', '文'.repeat(83) + '👩🏽‍💻'].map((title, index) => ({
      title, folder: '', markdown: String(index), deleted: false, id: crypto.randomUUID(),
      revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(Object.fromEntries(restored.map(row => [row.markdown, row.title]))).toEqual({
      0: title, 1: 'x'.repeat(119), 2: '文'.repeat(83),
    });
  });

  it.each([
    [String.raw`{\rtf1\ansi\uc1 before \u8212\emdash after}`, 'before —after'],
    [String.raw`{\rtf1\uc1 {\u8212}after}`, '—after'],
    [String.raw`{\rtf1\uc1 \u8212{after}}`, '—after'],
    [String.raw`{\rtf1\uc1 \u8212\unknown after}`, '—after'],
    [String.raw`{\rtf1\uc1 caf\u233?}`, 'café'],
    [String.raw`{\rtf1\ansi\uc1 caf\u233\'e9}`, 'café'],
    [String.raw`{\rtf1\uc1 A\u160\~B}`, 'A\u00a0B'],
  ])('imports Unicode RTF fallback without consuming following text (%s)', async (rtf, text) => {
    await expect(importDocument(new File([rtf], 'example.rtf'))).resolves.toBe(text);
  });

  it.each(['\n', '\r\n', '\r'])('keeps plain-text separator lines with %j endings in files and archives', async ending => {
    const { strToU8, zipSync } = await import('fflate');
    const body = '第一章\n===\n第二章\n=\n末行';
    const source = body.replaceAll('\n', ending);
    const file = new File([source], 'notes.txt');
    const markdown = await importDocument(file);
    expect(plainText(markdown)).toBe(body);
    expect((await importWritingFiles(file, '', 'Untitled'))[0].markdown).toBe(markdown);
    const archive = zipSync({ 'literal.text': strToU8(source), 'heading.md': strToU8(source) });
    const docs = await importZip(new File([archive.buffer], 'notes.zip'), '');
    expect(docs.map(row => row.markdown)).toEqual([body, markdown]);
    expect(plainText(body)).toBe('第一章\n\n第二章\n\n末行');
  });

  it.each(['\n', '\r\n', '\r'])('reads TextEdit RTF paragraphs but ignores unescaped %j line wraps', async ending => {
    const file = new File(['{\\rtf1\\ansi\\cocoartf2709 First\\', ending, '  2nd', ending, ' line\\\\', ending,
      'tail{\\v Hidden\\', ending, 'text}\\par End}'], 'notes.rtf');
    const text = 'First\n\n  2nd line\\tail\n\nEnd';
    expect(plainText(await importDocument(file))).toBe(text);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(text);
  });

  it.each([
    ['A\\par \\~\\par B', 'A\n\n\u00a0\n\nB'],
    ['A\\line \\u12288?\\par B', 'A\n\u3000\n\nB'],
    ['\\~\\par A\\~B\\line \\~', '\u00a0\n\nA\u00a0B\n\u00a0'],
    ['A\\par \\tab \\~\\u12288?\\par B', 'A\n\n\t\u00a0\u3000\n\nB'],
  ])('preserves whitespace-only RTF lines in text exports and attachments (%s)', async (body, expected) => {
    const file = new File(['{\\rtf1\\ansi ' + body + '}'], 'spacing.rtf');
    expect(plainText(await importDocument(file))).toBe(expected);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(expected);
  });

  it('still rejects RTF without any visible content', async () => {
    const file = new File(['{\\rtf1\\ansi \\~\\par \\tab \\u12288?}'], 'empty.rtf');
    await expect(importDocument(file)).rejects.toThrow('WRITING_FORMAT');
    await expect(attachmentDocumentText(file, 'rtf')).rejects.toThrow('WRITING_FORMAT');
  });

  it.each([
    ['\\line Before\\par', '\nBefore'],
    ['After\\line \\par', 'After\n'],
    ['\\line \\line A\\par B\\line \\line \\par', '\n\nA\n\nB\n\n'],
    ['\\line \\page A\\line \\column B\\sect', '\nA\nB'],
    ['{\\upr{\\line fallback}{\\*\\ud Current}}\\par', 'Current'],
    ['{\\v \\line Hidden}A\\par\\par B{\\deleted \\line Removed}\\par', 'A\n\n\n\nB'],
  ])('keeps explicit RTF line breaks at document edges (%s)', async (body, expected) => {
    const file = new File(['{\\rtf1\\ansi ' + body + '}'], 'edges.rtf');
    expect(plainText(await importDocument(file))).toBe(expected);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(expected);
  });

  it('keeps separator lines and consecutive breaks in RTF without adding trailing spaces', async () => {
    const file = new File(['{\\rtf1\\ansi Part 1\\line ===\\line Part 2\\line\\line End}'], 'notes.rtf');
    const body = 'Part 1\n===\nPart 2\n\nEnd';
    expect(plainText(await importDocument(file))).toBe(body);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(body);
  });

  it('preserves plain-text whitespace that could be parsed as Markdown line breaks', async () => {
    const body = 'One  \nTwo\n \n===  \n\t\nThree\n\n\nEnd';
    expect(plainText(await importDocument(new File([body], 'notes.txt')))).toBe(body);
  });

  function replace(source: string, selected: string, text: string) {
    const start = source.indexOf(selected);
    if (start < 0) throw new Error('Selection not found: ' + selected);
    return replaceWritingSelection(source, { start, end: start + selected.length }, text);
  }

  const remove = (source: string, word = 'old') => replace(source, word, '');

  it('distinguishes an opening mark from the end of a styled label', () => {
    for (const marker of ['*', '**', '***', '~~']) {
      const marked = marker + '李明' + marker;
      expect(replace('😀' + marked + 'X', '李', '王')).toBe('😀' + marker + '王明' + marker + 'X');
      expect(plainText(replace('A ' + marked + 'B', '明', '红。'))).toBe('A 李红。B');
      expect(plainText(replace('A ' + marked + 'B', '李', ' 王'))).toBe('A  王明B');
      expect(plainText(replace('A ' + marked + 'B', '明', '红 '))).toBe('A 李红 B');
      expect(plainText(replace(marked + ' and ' + marked, ' and ', ''))).toBe('李明李明');
      expect(plainText(replace('Name ' + marked + ' end', '李明', 'Bob '))).toBe('Name Bob  end');
      expect(replace('Name ' + marked + ' end', '李明', '')).toBe('Name  end');
      const label = marker + '姓名：' + marker;
      expect(plainText(replace(label + '&#26446;明', '&#26446;明', '王红'))).toBe('姓名：王红');
      expect(plainText(replace(label + '&#26446;明', '&#26446;', ''))).toBe('姓名：明');
    }
    expect(replace('Name <u>Alice</u> end', 'Alice', '')).toBe('Name  end');
    expect(plainText(replace('A **XY**  \n\nEnd', 'A **XY**', ''))).toBe('  \n\nEnd');
  });

  it('joins adjacent styled replacements without changing neighboring text or marks', () => {
    const check = (source: string, selected: string, replacement: string, expected: string) => {
      const actual = replace(source, selected, replacement);
      expect(visibleWritingChange(actual, expected, false), actual).toBe(false);
    };
    for (const mark of ['*', '**', '***', '~~']) {
      const wrap = (value: string) => mark + value + mark;
      check(wrap('New') + 'York', 'York', wrap('England'), wrap('NewEngland'));
      check('前' + wrap('后'), '前', wrap('先'), wrap('先后'));
      check(wrap('前') + '旧' + wrap('后'), '旧', wrap('新'), wrap('前新后'));
      check(wrap('old'), 'old', wrap('new'), wrap('new'));
    }
    check('See <u>old</u> now.', 'old', '<u>new</u> text', 'See <u>new text</u> now.');
    check('See **a old title** now.', 'old', 'more **precise** chapter', 'See **a more precise chapter title** now.');
    check('See [**<u>old</u>**](https://example.org/read) now.', 'old', 'text <u>new</u>',
      'See [**<u>text new</u>**](https://example.org/read) now.');
    check('See *~~old~~* now.', 'old', '**new** text', 'See ~~***new** text*~~ now.');
    check('See **~~old~~** now.', 'old', 'text *new*', 'See ~~**text *new***~~ now.');
    check('See [*~~old~~*](https://example.org/read) now.', 'old', '**new** text',
      'See [~~***new** text*~~](https://example.org/read) now.');
    expect(plainText('Use `*~~**new** text~~*` now.')).toBe('Use *~~**new** text~~* now.');
    expect(visibleWritingChange('See *a **ne&#119;**! sentence* here.', 'See *a **new**! sentence* here.', false)).toBe(false);
    expect(visibleWritingChange('See *<u>**ne&#119;**。</u>* here.', 'See *<u>**new**。</u>* here.', false)).toBe(false);
    check('See *~~**old**~~* now.', 'old', '!', 'See ***~~!~~*** now.');
    check('See **_*old*_** now.', 'old', '改。', 'See ***改。*** now.');
    check('_left_**old***right*', 'old', 'new ', '*left***new** *right*');
    check('*left***old text**_right_', 'old', '', '*left* **text***right*');
    check('_left_**new old***right*', 'old', '[link](#here)', '*left***new** [**link**](#here)*right*');
    check('**New**-**_York_**', '-', '', '**New*York***');
    check('**_New_** and **York**', ' and ', '', '***New*York**');
    check('**_New_** and **_York_**', ' and ', '', '***NewYork***');
    check('New - **York**', ' - ', '**East**', 'New**EastYork**');
    check('New - town', ' - town', '_port_', 'New*port*');
    check('Notes 1. **_part_**', ' 1. ', '**sub**', 'Notes**sub*part***');
    check('请**认真***阅读*__教材__。', '阅读', '研读', '请**认真***研读***教材**。');
    check('请左阅右。', '阅', '_研_', '请左*研*右。');
    check('请左阅***右***。', '阅', '*😀*', '请&#24038;_😀_***右***。');
    check('**前**&#26446;', '&#26446;', '**研**', '**前研**');
    check('**前**旧**后**', '旧', '**一**\n\n**二**', '**前一**\n\n**二后**');
    check('**old**', 'old', 'one\n\ntwo', '**one**\n\n**two**');
    check('See *chapter old title* now.', 'old', 'one\n\ntwo', 'See *chapter one*\n\n*two title* now.');
    check('[**old**](#topic)', 'old', 'one\n\ntwo', '[**one**](#topic)\n\n[**two**](#topic)');
    check('[old]\n\n[old]: #topic', 'old', 'one\n\ntwo', '[one](#topic)\n\n[two](#topic)');
    check('**[old]**\n\n[old]: #topic', 'old', 'one\n\ntwo', '[**one**](#topic)\n\n[**two**](#topic)');
    check('**姓名：** 旧值', ' 旧值', '**新值**', '**姓名：新值**');
    check('**A** old **，B**', ' old ', '**N**', '**AN，B**');
    check('The _old_ and **new**', ' and ', '**AND**', 'The *old***ANDnew**');
    check('~~**Old**~~ and ~~**New**~~', ' and ', '**or**', '**~~Old~~or~~New~~**');
    check('**[A](#a)** old **[B](#b)**', ' old ', '*new*', '[**A**](#a)*new*[**B**](#b)');
    check('**Old**word[link](#target)', 'word', '**town**!', '**Oldtown**\\![link](#target)');
    check('[**New**York](#city)', 'York', '**England**', '[**NewEngland**](#city)');
    check('[old]\n\n[old]: #target', 'old', '_new_', '[*new*](#target)');
    check('A **fox** `dog` ran.', ' `dog`', '**cat**', 'A **foxcat** ran.');
    check('A `fox` **dog** ran.', '`fox` ', '**cat**', 'A **catdog** ran.');
    check('Use *~~old~~*`Code` now.', 'old', '`new`', 'Use `newCode` now.');
    check('Use `my`**~~old~~** now.', 'old', '`New`', 'Use `myNew` now.');
    check('`old`', 'old', '_new_', '`_new_`');
  });

  it('keeps unselected paragraph text visible when deleting beside a block marker', () => {
    expect(plainText(remove('1.2 million', '2'))).toBe('1. million');
    expect(plainText(remove('#old title'))).toBe('# title');
    expect(plainText(remove('A.old Smith'))).toBe('A. Smith');
    expect(plainText(remove('old>quote'))).toBe('>quote');
    expect(plainText(remove('-**old** item'))).toBe('- item');
    for (const line of ['---', '* * *', '___', '~~~', '\x60\x60\x60', '    text', '[ref]: https://example.test']) {
      expect(plainText(remove('old' + line)), line).toBe(line);
    }
    for (const source of ['>old quote', '> old---', '> > #old title', '- old~~~', '- #old title', 'a. #old title']) {
      expect(plainText(remove(source)), source).toBe(plainText(source).replace('old', ''));
    }
    expect(plainText(remove('Before\n\n--old-\n\nAfter'))).toBe('Before\n\n---\n\nAfter');
    expect(plainText(replaceWritingSelection('1.**old** item', { start: 4, end: 7 }, ' '))).toBe('1.  item');
    expect(remove('- old item')).toBe('-  item');
    expect(remove('\x60\x60\x60\n#old title\n\x60\x60\x60')).toBe('\x60\x60\x60\n# title\n\x60\x60\x60');
  });

  it('preserves whitespace in a bold link next to mixed emphasis', () => {
    const source = '**Left****[old](#link)**_B_';
    const edited = replace(source, 'old', ' hello ');
    expect(visibleWritingChange(edited, '**Left[ hello ](#link)**_B_', true)).toBe(false);
  });

  it('preserves the link and neighboring marks when an entire formatted run is deleted', () => {
    for (const run of ['**old**', '`old`', '<u>old</u>', '**`old`**']) {
      const edited = remove('Read!' + run + '[more](#news)');
      expect(visibleWritingChange(edited, 'Read\\![more](#news)', true), run).toBe(false);
    }
    expect(visibleWritingChange(remove('**Left**`old`**Right**'), '**LeftRight**', true)).toBe(false);
    expect(visibleWritingChange(remove('[**Left**`old`**Right**](#keep)'), '[**LeftRight**](#keep)', true)).toBe(false);
    expect(plainText(remove('A`old`_B_'))).toBe('AB');
    expect(remove('Use `begin old end`.')).toBe('Use `begin  end`.');
  });

  it('keeps edits inside inline code literal without changing the next span', () => {
    const edit = (source: string, replacement: string) => replace(source, 'foo', replacement);
    const source = 'Use `foo` and `bar`.';
    expect(edit(source, '')).toBe('Use  and `bar`.');
    expect(edit('Use **`foo`** now.', '')).toBe('Use  now.');
    expect(edit(source, 'a`b')).toBe('Use ``a`b`` and `bar`.');
    expect(edit('Use **`foo`** now.', '_new_')).toBe('Use **`_new_`** now.');
    expect(edit('Use [**`foo`**](#next) now.', 'a`b')).toBe('Use **[``a`b``](#next)** now.');
    expect(plainText(edit(source, ' bar '))).toBe('Use  bar  and bar.');
    expect(plainText(edit('Use ``foo`bar`` now.', ''))).toBe('Use `bar now.');
    expect(plainText(edit('Use `before foo after` now.', 'a`b'))).toBe('Use before a`b after now.');
  });

  it('preserves emphasis ending in punctuation before strikethrough', () => {
    for (const mark of ['*', '**', '***']) {
      const source = mark + '原价：' + mark + '~~&#49;00.00~~';
      expect(plainText(source)).toBe('原价：100.00');
      expect(visibleWritingChange(source, mark.replaceAll('*', '_') + '原价：' + mark.replaceAll('*', '_') + '~~100.00~~', false)).toBe(false);
      expect(plainText('Cost ' + mark + 'Price:' + mark + '~~\\$10~~ today')).toBe('Cost Price:$10 today');
      expect(plainText('`' + source + '`')).toBe(source);
    }
  });

  it('keeps links and adjoining emphasis intact when a selection ends in punctuation', () => {
    for (const link of ['[链接](https://example.org)', '[链接][x]\n\n[x]: https://example.org']) {
      for (const prefix of ['快看!', '快看\\!']) {
        const inserted = replace(prefix + '这里', '这里', link);
        expect(plainText(inserted)).toBe('快看!链接');
        expect(visibleWritingChange(inserted, '快看\\!' + link, false)).toBe(false);
      }
      const expected = '快看\\!' + link;
      for (const actual of [replace('请看' + link, '请看', '快看!'), replace('快看!删除' + link, '删除', ''),
        replace('请看' + link, '请看', '快看\\!')]) {
        expect(plainText(actual)).toBe('快看!链接');
        expect(visibleWritingChange(expected, actual, false)).toBe(false);
      }
      expect(plainText(replace('请看\\这里' + link, '这里', '!'))).toBe('请看\\!链接');
    }
    for (const run of ['old', '**old**', '*~~old~~*']) {
      for (const prefix of ['Read!', 'Read\\!']) {
        const edited = replace(prefix + run + ' today.', 'old', '**[more](https://example.org)**');
        const label = run.startsWith('*~') ? '***~~more~~***' : '**more**';
        expect(visibleWritingChange(edited, 'Read\\![' + label + '](https://example.org) today.', true)).toBe(false);
      }
    }
    expect(plainText(replace('Path **old**.', 'old', 'C:\\'))).toBe('Path C:\\.');
    expect(plainText(replace('Path [a [old]](#ref)', 'old', 'C:\\'))).toBe('Path a [C:\\]');
    expect(plainText(replace('Path C:\\old.', 'old', '**folder**'))).toBe('Path C:\\folder.');
    expect(plainText(replace('Path C:\\old.', 'old', ''))).toBe('Path C:\\.');
    expect(plainText(replace('Path C:\\\\old.', 'old', '!'))).toBe('Path C:\\!.');
    for (const sample of ['$C:\\old!$', '\x60C:\\old!\x60', '    C:\\old!', '\x60\x60\x60\nC:\\old!\n\x60\x60\x60', '$$\nC:\\old!\n$$']) {
      expect(replace(sample, 'old', '')).toBe(sample.replace('old', ''));
    }
    expect(plainText(replace('**See:**old**[next](#next)**', 'old', '!'))).toBe('See:!next');
    expect(plainText(replace('**Stop!More**', 'More', '[Read](#next)'))).toBe('Stop!Read');
    expect(replace('Use `foo`x`bar`.', 'x', '')).toBe('Use `foobar`.');
    expect(replace('`a`X`c`', 'X', '`b`')).toBe('`abc`');
    for (const mark of ['*', '**', '~~']) {
      const wrap = (value: string) => mark + value + mark;
      expect(replace(wrap('`a` and `b`'), ' and ', '')).toBe(wrap('`ab`'));
      expect(replace(wrap('`a`X'), 'X', '`b`')).toBe(wrap('`ab`'));
    }
    expect(replace('`a`X', 'X', '`b`')).toBe('`ab`');
    expect(replace('X`c`', 'X', '`b`')).toBe('`bc`');
    expect(replace('`Stop!More`', 'More', '[Read](#next)')).toBe('`Stop![Read](#next)`');
    for (const mark of ['*', '**', '***']) {
      const source = '答案是' + mark + '确定' + mark + '~~可能~~。';
      const actual = replace(source, '确定', '确定！');
      expect(plainText(actual)).toBe('答案是确定！可能。');
      expect(visibleWritingChange(actual, '答案是确定！~~可能~~。', false)).toBe(true);
    }
  });

  it('keeps nested marks, link destinations and punctuation around an edited run', () => {
    expect(replace('Hello **I *love* you**.', 'love', '')).toBe('Hello **I  you**.');
    expect(replace('A [**I *love* you**](https://example.com/love)', 'love', ''))
      .toBe('A [**I  you**](https://example.com/love)');
    expect(replace('A <u>*love*</u>', 'ove', 'ike')).toBe('A <u>*like*</u>');
    for (const link of ['[red]', '[red][]', '[red][red]']) {
      const definition = '\n\n[red]: https://example.com';
      expect(replace('A ' + link + definition, 'e', 'a')).toBe('A [rad][red]' + definition);
    }
    for (const suffix of ['', '[]']) {
      const definition = '\n\n[old \\\\]: https://example.org/read';
      const source = 'See [old \\\\]' + suffix + definition;
      expect(replace(source, 'old', 'new')).toBe('See [new \\\\][old \\\\]' + definition);
    }
    for (const [key, edit, label] of [
      ['old`', 'new', 'new\\`'],
      ['old `x` and `', 'new', 'new `x` and \\`'],
      ['`old` and `', 'new', '`new` and \\`'],
      ['`old', 'new `code` now', '\\`new `code` now'],
    ]) {
      for (const suffix of ['', '[]']) {
        const source = 'See [' + key + ']' + suffix + ' here.\n\n[' + key + ']: https://example.org/read';
        const expected = 'See [' + label + '](https://example.org/read) here.';
        expect(visibleWritingChange(replace(source, 'old', edit), expected, false)).toBe(false);
      }
    }
    for (const target of ['](#chapter)', '][ref]\n\n[ref]: #chapter']) {
      const check = (label: string, selected: string, edit: string, expected: string) => {
        const result = replace('See [' + label + target, selected, edit);
        expect(visibleWritingChange(result, 'See [' + expected + '](#chapter)', false)).toBe(false);
      };
      check('Chapter [old] title', '[old', 'new', 'Chapter new\\] title');
      check('Chapter old title', 'old', '[new', 'Chapter \\[new title');
      check('**Chapter old**', 'old', 'new]', '**Chapter new\\]**');
      check('Path old', 'old', 'C:\\', 'Path C:\\\\');
    }
    const pairs = [['*','*'], ['**','**'], ['~~','~~'], ['<u>','</u>']];
    for (const [a,b] of pairs) for (const [c,d] of pairs) {
      if (a === c) continue;
      for (const [left,right] of [['I ',' you'], ['I ',''], ['',' you'], ['','']]) {
        const source = 'Test ' + a + left + c + 'love' + d + right + b + '.';
        for (const edit of ['', ' adore', 'adore ', '🙂']) {
          expect(plainText(replace(source, 'love', edit)), source).toBe('Test ' + left + edit + right + '.');
        }
      }
    }
    for (const [a,b] of [['**','*'], ['*','~~'], ['_','__'], ['__','*'], ['~','~~']]) {
      const source = 'Test ' + a + 'A:' + a + ' love ' + b + 'B' + b + ' now.';
      for (const edit of ['', 'A', '🙂']) {
        expect(plainText(replace(source, ' love ', edit)), source).toBe('Test A:' + edit + 'B now.');
      }
    }
  });

  it('keeps fenced code with up to three leading spaces in Markdown and ZIP files', async () => {
    const { strToU8, zipSync } = await import('fflate');
    for (const fence of ['~~~', '\x60'.repeat(3)]) {
      for (const indent of ['', ' ', '  ', '   ', '    ']) {
        const source = ['Before\n', indent + fence + 'js', indent + 'const items = 12;', indent + fence, '\nAfter'].join('\n');
        const archive = zipSync({ 'notes.md': strToU8(source) });
        const [entry] = await importZip(new File([archive.buffer], 'notes.zip'), '');
        expect(entry.markdown).toBe(source);
        expect(await importDocument(new File([source], 'notes.md'))).toBe(source);
        const visible = plainText(source);
        expect(visible).toContain('const items = 12;');
        expect(visible.includes(fence)).toBe(indent.length === 4);
        expect(visibleWritingChange(source, source.replace('12', '14'), false)).toBe(true);
      }
    }
  });

  it('keeps RTF spaces and text boundaries in documents and attachments', async () => {
    const body = 'Cost\\enspace total\\emspace plus\\qmspace reset\\page Next\\column Last\\sect End\\par\\page More\\pagebb .';
    const file = new File(['{\\rtf1\\ansi ' + body + '}'], 'notes.rtf');
    const text = 'Cost\u2002total\u2003plus\u2005reset\nNext\nLast\nEnd\n\nMore.';
    expect(plainText(await importDocument(file))).toBe(text);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(text);
  });

  it('keeps headings and paragraphs after numbered lists in exports, edits and both search modes', () => {
    for (const [marker, start] of [['3.', 3], ['B)', 2], ['iv.', 4]] as const) {
      const markdown = marker + ' **First** item.\n\n## **Methods:** Simple test.\n\n**Results:** Final paragraph.';
      const row: WritingRevision = {
        title: 'Report', folder: '', markdown, deleted: false, id: crypto.randomUUID(), revision: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
      };
      expect(writingBlocks(markdown)[0]).toMatchObject({ type: 'list', ordered: true, start });
      const text = plainText(markdown);
      expect(text.trim().split(/\n+/)).toEqual(['First item.', 'Methods: Simple test.', 'Results: Final paragraph.']);
      expect(visibleWritingChange(markdown, markdown.replace('Final', 'New'), false)).toBe(true);
      for (const tokenize of [undefined, writingBlocks]) {
        const search = createDocumentSearch('en', tokenize);
        for (const term of ['first item', 'methods: simple', 'results: final']) expect(search.matches(row, term)).toBe(true);
      }
    }
  });

  it('keeps initials and section numbers in prose without changing Markdown lists', async () => {
    for (const text of ['A. Smith', 'T. S. Eliot', 'Q. Who?', 'II. Methods', 'xxiv) Notes', 'X. Title', '12345678901. Number']) {
      expect(plainText(await importDocument(new File([text], 'notes.txt')))).toBe(text);
    }
    const list = 'A. Alpha\nB. Beta';
    expect(await importDocument(new File([list], 'outline.md'))).toBe(list);
    expect(plainText(list).split(/\s+/).filter(Boolean)).toEqual(['Alpha', 'Beta']);
  });

  it('keeps mixed Unicode indents and punctuation literal in TXT, ZIP and RTF', async () => {
    const { strToU8, zipSync } = await import('fflate');
    const body = '\t　第一节 (2026) $9.99\n\n    \u00a0网址 https://example.org/a_b';
    for (const input of [body, new Uint8Array(Buffer.from('\ufeff' + body, 'utf16le'))]) {
      expect(plainText(await importDocument(new File([input], 'notes.txt')))).toBe(body);
    }
    const archive = zipSync({ 'literal.text': strToU8(body), 'source.md': strToU8(body) });
    const [literal, source] = await importZip(new File([archive.buffer], 'notes.zip'), '');
    expect(plainText(literal.markdown)).toBe(body);
    expect(source.markdown).toBe(body);
    const rtf = String.raw`{\rtf1\ansi\tab 　第一节 (2026) $9.99\par     \~网址 https://example.org/a_b}`;
    expect(plainText(await importDocument(new File([rtf], 'notes.rtf')))).toBe(body);
  });

  it('chooses the Unicode RTF alternate and keeps hidden destinations private', async () => {
    const rtf = String.raw`{\rtf1\ansi A{\upr{??}{\*\ud \u20013?\u25991?}}  \line B{\upr{Fallback}}{\*\ud Ignore}{\header{\upr{?}{\*\ud Header}}}{\v {\upr{?}{\*\ud Hidden}}}{\footnote{\upr{?}{\*\ud Note}}}}`;
    const file = new File([rtf], 'bilingual.rtf');
    expect(plainText(await importDocument(file))).toBe('A中文  \nBFallbackNote');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('A中文  \nBFallback');
  });

  it('keeps literal URLs and punctuation in plain text and RTF without adding visible Markdown escapes', async () => {
    const body = '网址 https://example.org/a_b?x=1&y=2#part-1 &lt; &amp; &#32; [A+B] $5.';
    for (const file of [new File([body], 'example.txt'), new File(['{\\rtf1\\ansi ' + body + '}'], 'example.rtf')]) {
      expect(plainText(await importDocument(file))).toBe(body);
    }
  });

  it('preserves literal RTF text across formatting, Unicode and code page escapes, including paragraph indents', async () => {
    const rtf = String.raw`{\rtf1\ansi\uc1\tab C:\\notes\\report.txt &{\b amp;} \'26lt; \u38?gt;\par     # 中文\line\tab *item*\par}`;
    const file = new File([rtf], 'notes.rtf');
    const text = '\tC:\\notes\\report.txt &amp; &lt; &gt;\n\n    # 中文\n\t*item*';
    expect(plainText(await importDocument(file))).toBe(text);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(text);
  });

  it('keeps RTF pictures in the editor and sends only visible body text to the attachment reader', async () => {
    const file = new File([String.raw`{\rtf1\ansi{\revtbl{Author;}}{\header Header}{\footer Footer}{\annotation Note}A+B. {\v Hidden {\b words}}\v Hidden\v0 body\par{\pict{\*\picprop metadata}\pngblip\picw1 89504e470d0a1a0a}{\pict\jpegblip ffd8ffd9}}`], 'picture.rtf');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('A+B. body');
    const markdown = await importDocument(file);
    expect(markdown).toContain('![](data:image/png;base64,iVBORw0KGgo=)');
    expect(markdown).toContain('![](data:image/jpeg;base64,/9j/2Q==)');
    expect(plainText(markdown).trim()).toBe('A+B. body');
  });

  it('separates RTF table cells and rows in both the editor and attachments', async () => {
    const file = new File([String.raw`{\rtf1\ansi\trowd\intbl Name\cell Score\cell\row\trowd\intbl Test\cell 8\cell\row}`], 'table.rtf');
    const text = 'Name\tScore\n\nTest\t8';
    expect(plainText(await importDocument(file))).toBe(text);
    expect(await attachmentDocumentText(file, 'rtf')).toBe(text);
  });

  it('keeps RTF notes local and excludes index entries and comment metadata from the body', async () => {
    const file = new File([String.raw`{\rtf1\ansi A{\atnid Reviewer}{\atnauthor Author}{\annotation Private}{\xe Index}{\tc Entry}{\tcn More}{\bkmkstart Target}B{\bkmkend Target}{\footnote Local note}C}`], 'notes.rtf');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('ABC');
    expect(plainText(await importDocument(file))).toBe('ABLocal noteC');
  });

  it('omits tracked deletions and field instructions but retains the visible RTF result', async () => {
    const file = new File([String.raw`{\rtf1\ansi{\deleted Previous {\v0 wording}}{\revised Current} {\field{\fldinst HYPERLINK "address"}{\fldrslt result}} \u-10180?\u-8385?}`], 'changes.rtf');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('Current result 🌿');
    expect(plainText(await importDocument(file))).toBe('Current result 🌿');
  });

  it('reads binary RTF images by byte count without parsing their braces or sending the images', async () => {
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    const jpeg = Uint8Array.of(0xff, 0xd8, 0x7d, 0x5c, 0x7b, 0x00, 0xff, 0xd9);
    const file = new File(['\uFEFF', String.raw`{\rtf1\ansi 中文🌿{\pict\pngblip\bin8 `, png,
      String.raw`}{\pict\jpegblip\bin8`, jpeg, '}结尾}'], 'binary.rtf');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('中文🌿结尾');
    const markdown = await importDocument(file);
    expect(markdown).toContain('![](data:image/png;base64,iVBORw0KGgo=)');
    expect(markdown).toContain('![](data:image/jpeg;base64,' + Buffer.from(jpeg).toString('base64') + ')');
    expect(markdown.endsWith('结尾')).toBe(true);
  });

  it('skips hidden and non-image RTF bytes while retaining escaped controls and UTF-8 text', async () => {
    const file = new File([String.raw`{\rtf1\ansi A{\\bin4 literal}{\object\bin4 }abc}{\*\test\bin5 \bin4}\bin3 `,
      Uint8Array.of(0xff, 0x7d, 0x80), String.raw`\bin0 结束}`], 'object.rtf');
    expect(await attachmentDocumentText(file, 'rtf')).toBe('A\\bin4 literal结束');
    expect(plainText(await importDocument(file))).toBe('A\\bin4 literal结束');
    const utf16 = Buffer.from('\uFEFF{\\rtf1 中文\\bin0 \\\\bin4 literal}', 'utf16le');
    for (const bytes of [utf16, Buffer.from(utf16).swap16()]) {
      expect(await attachmentDocumentText(new File([bytes], 'utf16.rtf'), 'rtf')).toBe('中文\\bin4 literal');
    }
  });

  it('limits supported binary RTF pictures without blocking a text-only attachment', async () => {
    const picture = (size: number) => new File(['{\\rtf1 Body{\\pict\\pngblip\\bin' + size + ' ', new Uint8Array(size), '}}'], 'image.rtf');
    expect((await importDocument(picture(768_000))).endsWith('AAAA)')).toBe(true);
    await expect(importDocument(picture(768_001))).rejects.toThrow('WRITING_IMAGE');
    await expect(attachmentDocumentText(picture(768_001), 'rtf')).resolves.toBe('Body');
  });

  it('rejects invalid binary RTF counts, payloads running into closing braces and damaged body text', async () => {
    for (const block of ['\\bin no-count', '\\bin-2 ab', '\\bin99 short', '\\bin3 ab', '\\bin9007199254740992 ']) {
      const file = new File(['{\\rtf1 Hello{\\object ' + block + '}}'], 'damaged.rtf');
      await expect(attachmentDocumentText(file, 'rtf')).rejects.toThrow('WRITING_FORMAT');
    }
    const invalid = new File(['{\\rtf1 Hello\\bin1 ', Uint8Array.of(0xff, 0xff), '}'], 'invalid.rtf');
    await expect(importDocument(invalid)).rejects.toThrow();
  });

  it.each([false, true])('exports and reimports documents whose titles collide with folder paths (reversed: %s)', async reversed => {
    const rows: WritingRevision[] = [
      ['Notes', '', 'Root notes'],
      ['Child', 'notes.md/nested', 'Nested notes'],
      ['Other', 'Notes-2.md', 'Reserve the first numbered alternative'],
      ['NOTES', '', 'Second root notes'],
    ].map(([title, folder, markdown]) => ({
      title, folder, markdown, deleted: false, id: crypto.randomUUID(), revision: crypto.randomUUID(),
      updatedAt: '2026-12-11T00:00:00.000Z',
    }));
    exportDocuments(reversed ? rows.reverse() : rows);
    expect(downloadBlob).toHaveBeenCalledOnce();
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const file = new File([blob], filename);
    const restored = await importZip(file, '');
    expect(restored).toHaveLength(4);
    expect(restored).toEqual(expect.arrayContaining([
      { title: 'Child', folder: 'notes.md/nested', markdown: 'Nested notes' },
      { title: 'Other', folder: 'Notes-2.md', markdown: 'Reserve the first numbered alternative' },
    ]));
    expect(restored.filter(row => !row.folder).map(row => row.title.toLowerCase()).sort())
      .toEqual(['notes-3', 'notes-4']);
    expect(restored.filter(row => !row.folder).map(row => row.markdown).sort()).toEqual(['Root notes', 'Second root notes']);
  });

  it('avoids Unicode-equivalent file and directory names without renaming the folder', async () => {
    const folder = 'Cafe\u0301.md';
    const rows = [
      ['Café', '', 'Root'],
      ['Child', folder, 'Nested'],
    ].map(([title, folder, markdown]) => ({ id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), title, folder, markdown, deleted: false }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(restored).toEqual(expect.arrayContaining([
      { title: 'Café-2', folder: '', markdown: 'Root' },
      { title: 'Child', folder, markdown: 'Nested' },
    ]));
  });

  it('makes device names portable in downloads and archives without merging folders', async () => {
    const names = ['CON', 'aux', 'NUL.txt', 'Prn.old.txt', 'COM9', 'LPT²', 'COM¹', 'lpt3.md'];
    for (const name of names) expect(fileStem(name)).toBe('_' + name);
    for (const name of ['Contact', 'com10', 'lptx', 'auxiliary']) expect(fileStem(name)).toBe(name);
    const rows = [...names, '_CON', 'σ', 'ς'].flatMap((name, index) =>
      [[name, ''], ['Notes', name]].map(([title, folder]) => ({
        id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
        title, folder, markdown: (folder ? 'nested' : 'root') + index, deleted: false,
      })));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), 'CON');
    expect(restored.map(row => row.markdown).sort()).toEqual(rows.map(row => row.markdown).sort());
    const keys = restored.map(row => (row.folder || row.title).toUpperCase());
    expect(keys.every(key => !names.some(name => key === name.toUpperCase()))).toBe(true);
    for (const nested of [true, false]) {
      const paths = restored.filter(row => !!row.folder === nested).map(row => (row.folder || row.title).toUpperCase());
      expect(new Set(paths).size).toBe(rows.length / 2);
    }
    expect(restored.find(row => row.markdown === 'nested8')?.folder).toBe('_CON');
  });

  it('keeps multibyte paths under 255 bytes including collision suffixes', async () => {
    const longFolder = '文'.repeat(85);
    const longTitle = '文'.repeat(83) + '😀 end';
    const rows = [
      [longTitle, longFolder + 'A', 'First'],
      [longTitle, longFolder + 'B', 'Second'],
      [longTitle, longFolder + 'A', 'Third'],
      ['x'.repeat(119) + '😀', '', 'Cut pair'],
    ].map(([title, folder, markdown]) => ({ id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), title, folder, markdown, deleted: false }));
    exportDocuments(rows);
    const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
    const restored = await importZip(new File([blob], filename), '');
    expect(Object.fromEntries(restored.map(row => [row.markdown, [row.folder, row.title]]))).toEqual({
      First: [longFolder, '文'.repeat(83)],
      Second: ['文'.repeat(84) + '-2', '文'.repeat(83)],
      Third: [longFolder, '文'.repeat(83) + '-2'],
      'Cut pair': ['', 'x'.repeat(119)],
    });
    for (const { title, folder } of restored) {
      for (const component of [...folder.split('/'), title + '.md']) {
        expect(new TextEncoder().encode(component).length).toBeLessThanOrEqual(255);
      }
    }
  });
});

it.each([false, true])('keeps full-length colliding directory paths reimportable (reversed: %s)', async reversed => {
  const parent = 'a'.repeat(100);
  const folders = [parent + '/' + 'b'.repeat(99), parent + '/' + 'B'.repeat(99)];
  const rows = folders.map((folder, index): WritingRevision => ({
    title: 'Document ' + index, folder, markdown: 'Text ' + index, deleted: false,
    id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: '2026-12-11T00:00:00.000Z',
  }));
  exportDocuments(reversed ? rows.reverse() : rows);
  const [filename, blob] = vi.mocked(downloadBlob).mock.calls[0];
  const restored = (await importZip(new File([blob], filename), '')).map(row => writingContent.parse({ ...row, deleted: false }));
  expect(restored.map(row => row.folder.length)).toEqual([200, 200]);
  expect(new Set(restored.map(row => row.folder.toLowerCase())).size).toBe(2);
  expect(restored.map(row => row.markdown).sort()).toEqual(['Text 0', 'Text 1']);
});
