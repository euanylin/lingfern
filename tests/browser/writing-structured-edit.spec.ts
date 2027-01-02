import { expect, test, type Page, type Route } from '@playwright/test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { CommentRangeEnd, CommentRangeStart, CommentReference, Document, EndnoteReferenceRun, ExternalHyperlink, Footer, FootnoteReferenceRun, Header, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from 'docx';
import { readFile } from 'node:fs/promises';
import { languagePacks } from '../../src/locales';
import { changeLanguage } from './picker';
import { openWritingPanels, pickCatalogModel } from './writing-workspace';

test.use({ serviceWorkers: 'block' });

test('Word assistant reads heading, runs, cells and scoped stories and saves separate formatting rules', async ({page})=>{
  await page.goto('/writing');
  const bytes=await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph('Header text')]})},
    footers:{default:new Footer({children:[new Paragraph('Private footer')]})},
    children:[
      new Paragraph({heading:HeadingLevel.HEADING_1,text:'The harbour'}),
      new Paragraph({children:[new TextRun('First '),new TextRun({text:'light',italics:true}),new TextRun({text:' shines',bold:true})]}),
      new Paragraph('Repeated'),
      new Table({rows:[new TableRow({children:[new TableCell({children:[new Paragraph('Repeated')]})]})]}),
    ],
  }]}));
  const result=await page.evaluate(async bytes=>{
    const {projectWord}=await import('/src/app/writing/formats.ts' as string);
    const {encodeWordSource}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const {readWordContext,formatDocument,editWordTargets,sameWordFormat,fittedLayout}=await import('/src/app/writing/wordFormatActions.ts' as string);
    const original=new Uint8Array(bytes);
    const doc={markdown:await projectWord(original),docx:encodeWordSource(original)};
    const {wordLayout:before}=await readWordContext(doc,undefined,'读取页眉');
    const unrelated=await Promise.all(['Make the table header bold.', '如何在 Word 里编辑页脚？', 'Modifier l’en-tête du tableau.']
      .map(async prompt=>(await readWordContext(doc,undefined,prompt)).wordLayout.parts ?? []));
    const markdown='# The harbour\n\nFirst *light* **shines**\n\nRepeated\n\nRepeated';
    const view={partial:true,length:markdown.length,start:'# The har',end:'Repeated',excerpt:{offset:15,markdown:'First *light* **shines**'}};
    const excerpt=fittedLayout(before,8000,{markdown,view});
    const selection={anchor:{paragraph:1,offset:6},head:{paragraph:1,offset:11},text:'light'};
    const selected=await readWordContext(doc,selection,'页眉和页脚');
    const formatted=await formatDocument(doc,{page:{left:2,right:2,orientation:'landscape'},paragraphs:[
      {from:1,align:'center',size:16,spaceAfter:12,color:'123456',keepNext:true},
      {from:2,to:3,firstLineIndent:24,lineSpacing:1.5,spaceBefore:6},
      {from:2,quote:'light',highlight:'yellow'},
    ]});
    const {wordLayout:after,wordFormat}=await readWordContext(formatted);
    const repeated=sameWordFormat(wordFormat,{paragraphs:[{from:2,quote:'light',highlight:'yellow'},{from:1,size:16}]},after);
    const different=sameWordFormat(wordFormat,{paragraphs:[{from:2,quote:'shines',highlight:'yellow'}]},after);
    const edited=await editWordTargets(formatted,[
      {target:'header1.1',before:'text',after:'A & B'},
      {target:'header1.1',before:'Header',after:'New text'},
      {target:'p4',before:'Repeated',after:'Cell'},
    ]);
    const {wordLayout:changed}=await readWordContext(edited,undefined,'read the header');
    return {before,unrelated,selected,after,changed,repeated,different,excerpt,docx:edited.docx,original:edited.originalDocx===doc.docx};
  },Array.from(bytes));
  const {before,selected,after,changed}=result;
  expect(before.count).toBe(4);
  expect(before.paragraphs[0]).toMatchObject({n:1,text:'The harbour',style:'Heading1'});
  expect(before.paragraphs[3]).toMatchObject({n:4,target:'p4',cell:{row:1,column:1,span:1}});
  expect(before.parts).toEqual([{target:'header1.1',text:'Header text'}]);
  expect(result.unrelated).toEqual([[],[],[]]);
  expect(result.excerpt.paragraphs).toMatchObject([{n:2,text:'First light shines'}]);
  expect(result.excerpt.formats[result.excerpt.paragraphs[0].runs[1].format-1].italic).toBe(true);
  expect(JSON.stringify(result.excerpt)).not.toMatch(/Header text|Heading1|Repeated|target/);
  expect(selected.wordFormat.italic).toBe(true);
  expect(selected.wordLayout.paragraphs).toMatchObject([{n:1,text:'light'}]);
  expect(JSON.stringify(selected)).not.toMatch(/Header text|Private footer|The harbour|Repeated|shines|target|orientation/);
  expect(after.parts).toBeUndefined();
  expect(result.repeated).toBe(true);
  expect(result.different).toBe(false);
  expect(after.page).toMatchObject({orientation:'landscape',left:2,right:2});
  expect(after.formats[after.paragraphs[0].format-1]).toMatchObject({align:'center',size:16,color:'123456',spaceAfter:12,keepNext:true});
  const runs=after.paragraphs[1].runs;
  expect(runs[1]).toMatchObject({start:6,end:11});
  expect(after.formats[runs[1].format-1]).toMatchObject({italic:true,highlight:'yellow',firstLineIndent:24,lineSpacing:1.5,spaceBefore:6});
  expect(after.formats[runs[2].format-1]).toMatchObject({bold:true,highlight:'none'});
  expect(after.formats[after.paragraphs[2].format-1]).toMatchObject({firstLineIndent:24,lineSpacing:1.5});
  expect(changed.parts).toEqual([{target:'header1.1',text:'New text A & B'}]);
  expect(changed.paragraphs.slice(2,4)).toMatchObject([{text:'Repeated'},{text:'Cell'}]);
  expect(result.original).toBe(true);
  expect(unzipSync(Buffer.from(result.docx,'base64'))['word/footer1.xml']).toEqual(unzipSync(bytes)['word/footer1.xml']);
});

test('Word assistant scopes review notes, preserves author metadata and reads runs beyond the first 64',async({page})=>{
  await page.goto('/writing');
  const bytes=await Packer.toBuffer(new Document({
    comments:{children:[{id:0,author:'Private author',children:[new Paragraph('First comment')]}]},
    footnotes:{1:{children:[new Paragraph('First footnote')]}},
    endnotes:{2:{children:[new Paragraph('First endnote')]}},
    sections:[{children:[
      new Paragraph({children:[...Array.from({length:72},()=>new TextRun('wind ')),new TextRun({text:'rain',bold:true})]}),
      new Paragraph({children:[new CommentRangeStart(0),new TextRun('Body'),new CommentRangeEnd(0),new CommentReference(0),
        new FootnoteReferenceRun(1),new EndnoteReferenceRun(2)]}),
    ]}],
  }));
  const result=await page.evaluate(async bytes=>{
    const {projectWord}=await import('/src/app/writing/formats.ts' as string);
    const {encodeWordSource}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const {readWordContext,editWordTargets,fittedLayout}=await import('/src/app/writing/wordFormatActions.ts' as string);
    const original=new Uint8Array(bytes);
    const doc={markdown:await projectWord(original),docx:encodeWordSource(original)};
    const normal=await readWordContext(doc);
    const {wordLayout:notes}=await readWordContext(doc,undefined,'处理批注、脚注和尾注');
    const patch=(target:string)=>({target,before:'First',after:'New'});
    const revised=await editWordTargets(doc,[patch('comment0.1'),patch('footnote1.1'),patch('endnote2.1')]);
    const {wordLayout:after}=await readWordContext(revised,undefined,'comments, footnotes and endnotes');
    const view={partial:true,start:'',end:'',length:doc.markdown.length};
    return {normal,notes,after,partial:fittedLayout(notes,1000,{markdown:doc.markdown,view}),docx:revised.docx};
  },Array.from(bytes));
  expect(result.normal.wordLayout.parts).toBeUndefined();
  expect(result.normal.wordFormat.bold).toBe('mixed');
  expect(result.notes.paragraphs[0].runs.at(-1)).toMatchObject({start:360,end:364});
  expect(result.notes.parts).toHaveLength(3);
  expect(JSON.stringify(result.notes)).not.toContain('Private author');
  expect(JSON.stringify(result.partial)).not.toMatch(/wind|comment|footnote|endnote/);
  expect(result.after.parts).toEqual(expect.arrayContaining([
    {target:'comment0.1',text:'New comment'},{target:'footnote1.1',text:'New footnote'},{target:'endnote2.1',text:'New endnote'},
  ]));
  const files=unzipSync(Buffer.from(result.docx,'base64'));
  expect(strFromU8(files['word/comments.xml'])).toContain('Private author');
  expect(files['word/document.xml']).toEqual(unzipSync(bytes)['word/document.xml']);
});

test('Word format inspection distinguishes mixed marks and excludes the unselected runs and header', async ({page})=>{
  await page.goto('/writing');
  const bytes=await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph({children:[new TextRun({text:'Hidden header',font:'Consolas'})]})]})},
    children:[new Paragraph({children:[
      new TextRun({text:'word and ',font:'Arial',size:20,bold:false}),
      new TextRun({text:'word',font:'Courier New',size:30,bold:true}),
    ]})],
  }]}));
  const result=await page.evaluate(async bytes=>{
    const {projectWord}=await import('/src/app/writing/formats.ts' as string);
    const {encodeWordSource}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const {readWordContext,formatDocument}=await import('/src/app/writing/wordFormatActions.ts' as string);
    const original=new Uint8Array(bytes);
    const doc={markdown:await projectWord(original),docx:encodeWordSource(original)};
    const last={anchor:{paragraph:0,offset:13},head:{paragraph:0,offset:9},text:'word'};
    const {wordFormat:mixed}=await readWordContext(doc);
    const {wordFormat:selected}=await readWordContext(doc,last);
    const uniform=await formatDocument(doc,{bold:false,font:'Arial',size:12,align:'center'});
    return {mixed,selected,uniform:(await readWordContext(uniform)).wordFormat};
  },Array.from(bytes));
  expect(result.mixed).toMatchObject({font:'mixed',size:'mixed',bold:'mixed',italic:false});
  expect(result.selected).toMatchObject({font:'Courier New',size:15,bold:true});
  expect(result.uniform).toMatchObject({font:'Arial',size:12,bold:false,align:'center'});
  expect(JSON.stringify(result)).not.toMatch(/Hidden header|Consolas|word and/);
});

test('stages edits to the second of two identical Word paragraphs across same-style runs only', async ({page}) => {
  await page.goto('/writing');
  for (const different of [false,true]) {
    const paragraph = () => new Paragraph({children:[
      new TextRun({text:'Mis',font:'Arial'}),new TextRun({text:'spelled',font:different?'Times New Roman':'Arial'}),
    ]});
    const bytes = await Packer.toBuffer(new Document({sections:[{
      headers:{default:new Header({children:[new Paragraph('Keep header')]})}, children:[paragraph(),paragraph()],
    }]}));
    const result = await page.evaluate(async bytes => {
      const {currentWord,projectWord,wordMarkdown} = await import('/src/app/writing/formats.ts' as string);
      const {encodeWordSource} = await import('/src/app/writing/wordRoundTrip.ts' as string);
      const original = new Uint8Array(bytes);
      const source = await projectWord(original);
      try {
        const revised = await currentWord(encodeWordSource(original),source.replace(/Misspelled$/, 'Corrected'));
        return {source,markdown:await wordMarkdown(revised.files),header:Array.from(revised.files['word/header1.xml'])};
      } catch (error) { return {source,error:(error as Error).name}; }
    }, Array.from(bytes));
    expect(result.source).toBe('Misspelled\n\nMisspelled');
    if (different) expect(result.error).toBe('WordEditUnsupported');
    else {
      expect(result.markdown).toBe('Misspelled\n\nCorrected');
      expect(result.header).toEqual(Array.from(unzipSync(bytes)['word/header1.xml']));
    }
  }
});

test('stages headings, links, lists and a table around unchanged Word content and reopens it', async ({page})=>{
  await page.goto('/writing');
  const result = await page.evaluate(async()=>{
    const {openDocument} = await import('/src/app/writing/wordDocument.ts' as string);
    const {stageWordText} = await import('/src/app/writing/wordFormatActions.ts' as string);
    const {encodeWordSource,editableWordBody} = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const {currentWord} = await import('/src/app/writing/formats.ts' as string);
    const middle = 'Original **paragraph**.\n\n- First\n- Second\n\n| A | B |\n| --- | --- |\n| X | Y |';
    const original = await openDocument({title:'Example',markdown:middle});
    const docx = encodeWordSource(original.bytes);
    const markdown = '# Heading\n\n'+middle+'\n\nSee [this page](https://example.org/).\n\n1. Alpha\n2. Beta';
    const staged = await stageWordText({docx,markdown:middle},markdown);
    const reopened = await currentWord(staged.docx,markdown);
    const blocks = (files:Record<string,Uint8Array>)=>[...editableWordBody(files).body.children] as Element[];
    const before = blocks(original.files), after = blocks(reopened.files);
    const ids = after.flatMap(node=>[...node.getElementsByTagNameNS('*','numId')].map(n=>n.getAttribute('w:val')));
    return {
      unchanged:before.slice(0,-1).every((node,i)=>node.isEqualNode(after[i+1])),
      section:before.at(-1)!.isEqualNode(after.at(-1)!),
      newList:ids.length === 4 && ids[0] === ids[1] && ids[2] === ids[3] && ids[0] !== ids[2],
      link:new TextDecoder().decode(reopened.files['word/_rels/document.xml.rels']).includes('https://example.org/'),
      original:staged.originalDocx === docx, stable:encodeWordSource(reopened.bytes) === staged.docx,
    };
  });
  expect(result).toEqual({unchanged:true,section:true,newList:true,link:true,original:true,stable:true});
});

test('scene breaks and quotation paragraphs round trip without swallowing edited text or dollar amounts', async ({page})=>{
  await page.goto('/writing');
  const result=await page.evaluate(async()=>{
    const {openDocument}=await import('/src/app/writing/wordDocument.ts' as string);
    const {wordMarkdown,renderMarkdown}=await import('/src/app/writing/formats.ts' as string);
    const {word,parseXml}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const markdown='# Prologue\n\nA ticket cost $5 and a map cost $10. The fare was $5–$10.\n\n* * *\n\n> First line.\n>\n> *Second* line.\n\nEnd.';
    const {files}=await openDocument({title:'Notes',markdown});
    const html=renderMarkdown(await wordMarkdown(files));
    const xml=parseXml(files['word/document.xml']);
    const marker=[...xml.getElementsByTagNameNS(word,'t')].find((t:Element)=>t.textContent==='* * *')!;
    marker.textContent='A new scene';
    files['word/document.xml']=new TextEncoder().encode(new XMLSerializer().serializeToString(xml));
    return {html,edited:renderMarkdown(await wordMarkdown(files)),math:renderMarkdown('A formula: $5$')};
  });
  expect(result.html).toContain('$5 and a map cost $10. The fare was $5–$10.');
  expect(result.html).toContain('<hr>');
  expect(result.html).toContain('<blockquote><p>First line.</p><p><em>Second</em> line.</p></blockquote>');
  expect(result.edited).toContain('A new scene');
  expect(result.edited).not.toContain('<hr>');
  expect(result.math).toContain('data-latex="5"');
});

test('Word selection preserves inline images, link targets and every other package part', async ({ page }) => {
  const bytes = await Packer.toBuffer(new Document({ sections:[{
    headers:{default:new Header({children:[new Paragraph('Private header')]})},
    children:[
      new Paragraph({children:[new TextRun('red'), new ImageRun({
        type:'png', transformation:{width:8,height:8}, altText:{name:'Figure',description:'red',title:'red'},
        data:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=','base64'),
      }), new TextRun('red')]}),
      new Paragraph({children:[new TextRun('red '), new ExternalHyperlink({
        link:'https://example.org/red', children:[new TextRun({text:'fox',bold:true})],
      }), new TextRun(' dog red')]}),
    ],
  }]}));
  await page.goto('/writing');
  const results = await page.evaluate(async raw => {
    const { projectWord, currentWord, wordMarkdown, wordSelectionRange } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource, parseXml, word } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { replaceWritingSelection } = await import('/src/app/writing/markdown.ts' as string);
    const { stageWordText, wordRequestContext } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const bytes = new Uint8Array(raw), markdown = await projectWord(bytes), docx = encodeWordSource(bytes);
    const base = { title:'Cases', markdown, docx, folder:'', deleted:false, id:crypto.randomUUID(), revision:crypto.randomUUID(), updatedAt:'' };
    const rows = ['red\uFFFCred','red fox dog red'].map(text=>({text,acceptedText:text}));
    const original = (await currentWord(docx,markdown)).files;
    const main = 'word/document.xml';
    function inspect(xml: Uint8Array) {
      const root = parseXml(xml).documentElement;
      const runs = [...root.getElementsByTagNameNS(word,'t')];
      const text = runs.map(run=>run.textContent);
      runs.forEach(run=>{ run.textContent = ''; });
      return { root,text };
    }
    const before = inspect(original[main]);
    const out = [];
    for (const [paragraph,from,to] of [[0,0,3],[0,4,7],[1,4,7],[1,6,9]]) {
      const word = { anchor:{paragraph,offset:to}, head:{paragraph,offset:from}, text:rows[paragraph].text.slice(from,to) };
      const range = wordSelectionRange(markdown,rows,word);
      const { source } = await wordRequestContext(base,{ ...range,word,source:markdown },'Change the selection.');
      const edited = replaceWritingSelection(markdown,range,source.restore('CAT'));
      const staged = await stageWordText(base,edited);
      const reopened = await currentWord(staged.docx,edited);
      const files = reopened.files;
      const { root,text } = inspect(files[main]);
      const changed = Object.keys(files).filter(name => !original[name] || original[name].length !== files[name].length ||
        original[name].some((byte:number, i:number) => byte !== files[name][i]));
      out.push({ selected:source.markdown, text, changed, markup:before.root.isEqualNode(root),
        saved:staged.originalDocx === docx && encodeWordSource(reopened.bytes) === staged.docx && await wordMarkdown(files) === edited });
    }
    return out;
  }, [...bytes]);
  const stable = {changed:['word/document.xml'], markup:true, saved:true};
  expect(results).toEqual([
    {...stable,selected:'red',text:['CAT','red','red ','fox',' dog red']},
    {...stable,selected:'red',text:['red','CAT','red ','fox',' dog red']},
    {...stable,selected:'fox',text:['red','red','red ','CAT',' dog red']},
    {...stable,selected:'x d',text:['red','red','red ','fo','CATog red']},
  ]);
});

test('Word splits an edited space at either edge of emphasis without guessing font sizes', async ({ page }) => {
  const bytes = await Packer.toBuffer(new Document({ sections:[{children:[
    new Paragraph({children:[new TextRun({text:'fox ',bold:true}),new TextRun({text:'dog',italics:true})]}),
    new Paragraph({children:[new ExternalHyperlink({link:'https://example.org/',children:[new TextRun('fox')]}),
      new TextRun({text:' dog',italics:true})]}),
    new Paragraph({children:[new TextRun({text:'fox ',bold:true,size:28}),new TextRun({text:'dog',italics:true,size:22})]}),
  ]}] }));
  await page.goto('/writing');
  const results = await page.evaluate(async raw => {
    const { projectWord, currentWord, wordMarkdown, wordSelectionRange } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { replaceWritingSelection } = await import('/src/app/writing/markdown.ts' as string);
    const bytes = new Uint8Array(raw), markdown = await projectWord(bytes), docx = encodeWordSource(bytes);
    const rows = Array.from({length:3},()=>({text:'fox dog',acceptedText:'fox dog'}));
    const out = [];
    for (const paragraph of rows.keys()) {
      const range = wordSelectionRange(markdown,rows,{
        anchor:{paragraph,offset:2},head:{paragraph,offset:5},text:'x d',
      });
      const edited = replaceWritingSelection(markdown,range,'CAT');
      try {
        const updated = await currentWord(docx,edited,markdown);
        out.push((await wordMarkdown(updated.files)).split('\n\n')[paragraph]);
      } catch (error) { out.push((error as Error).name); }
    }
    return out;
  },[...bytes]);
  expect(results).toEqual(['**fo**CAT*og*','[fo](https://example.org/)CAT*og*','WordEditUnsupported']);
});

test('opens inline code in Word without reinterpreting earlier code styles', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const markdown = 'Open `main.ts` and run `npm test`.';
    const { bytes, files } = await openDocument({ title: 'Notes', markdown });
    const current = await wordMarkdown(files);
    const edited = await currentWord(encodeWordSource(bytes), 'Open **the file** and run the tests.', current);
    const linked = 'See [`foo`](https://example.org/) near `test`.';
    const original = await openDocument({ title: 'Notes', markdown:linked });
    const next = await currentWord(encodeWordSource(original.bytes),linked.replace('`foo`','``a`b``'),linked);
    const xml = new TextDecoder().decode(files['word/document.xml']);
    files['word/document.xml'] = new TextEncoder().encode(xml.replaceAll('LingfernInlineCode', 'HTMLCode'));
    return { current, edited: await wordMarkdown(edited.files), legacy: await wordMarkdown(files), linked: await wordMarkdown(next.files) };
  });
  expect(result.current).toBe('Open `main.ts` and run `npm test`.');
  expect(result.edited).toBe('Open **the file** and run the tests.');
  expect(result.legacy).toBe('Open main.ts and run npm test.');
  expect(result.linked).toBe('See [``a`b``](https://example.org/) near `test`.');
});

test('Word editing keeps list starts, nested paragraphs and the section that follows', async ({ page }) => {
  await page.goto('/writing');
  const cases = [
    '3. First\n4. Second',
    '3. First\n\n   Another paragraph\n\n4. Second\n\n## **Methods:** Simple test.',
    '3. First\n   5. Beta\n   6. Gamma\n4. Delta',
    '5. First\n\n   ### Title\n\n6. Second',
  ];
  const { unchanged, documents } = await page.evaluate(async examples => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, renderMarkdown, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const documents = [];
    let unchanged = false;
    for (const [index, markdown] of examples.entries()) {
      const { bytes, files } = await openDocument({ title: 'Notes', markdown });
      const source = encodeWordSource(bytes);
      if (!index) unchanged = encodeWordSource((await currentWord(source, '1. First\n2. Second')).bytes) === source;
      const reopened = await wordMarkdown(files);
      const edited = await currentWord(source, reopened.replace('First', 'Changed'));
      documents.push({
        expected: renderMarkdown(markdown), actual: renderMarkdown(reopened),
        revised: renderMarkdown(await wordMarkdown(edited.files)),
      });
    }
    return { unchanged, documents };
  }, cases);
  expect(unchanged).toBe(true);
  for (const { expected, actual, revised } of documents) {
    expect(expected).toContain('First');
    expect(actual).toBe(expected);
    expect(revised).toBe(expected.replace('First', 'Changed'));
  }
  expect(documents[1].actual).toContain('Simple test.');
});

test('Word distinguishes edits to a saved list index from a request to renumber the list', async ({ page }) => {
  const numbering = { reference: 'cases', level: 0 };
  const buffer = await Packer.toBuffer(new Document({
    numbering: { config: [{ reference: 'cases', levels: [{ level: 0, format: LevelFormat.DECIMAL, start: 3, text: '%1.' }] }] },
    footnotes: { 1: { children: [new Paragraph('Private footnote')] } },
    sections: [{ children: [
      new Paragraph({ text: 'First', numbering }), new Paragraph({ text: '', numbering }),
      new Paragraph('Between'), new Paragraph({ text: 'Third', numbering }),
      new Paragraph({ children: [new TextRun('End'), new FootnoteReferenceRun(1)] }),
    ] }],
  }));
  await page.goto('/writing');
  const result = await page.evaluate(async raw => {
    const { projectWord, currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { stageWordText, wordRequestContext } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const { replaceWritingSelection } = await import('/src/app/writing/markdown.ts' as string);
    const bytes = new Uint8Array(raw), docx = encodeWordSource(bytes);
    const index = await projectWord(bytes);
    const legacy = index.replace(/^3\. First\n4\. /, '1. First\n2. ').replace('5. Third', '1. Third');
    const doc = { title: 'Cases', markdown: index, docx, folder: '', deleted: false };
    const renumber = await stageWordText(doc, legacy).then(() => '', (error: Error) => error.name);
    const copies = [];
    for (const markdown of [index, legacy]) {
      const base = { ...doc, markdown, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: '' };
      const start = markdown.indexOf('First');
      const range = { start, end: start + 5, source: markdown };
      const { source } = await wordRequestContext(base, range, 'Read the selection.');
      const edited = replaceWritingSelection(markdown, range, source.restore('Changed'));
      const staged = await stageWordText(base, edited);
      const reopened = await currentWord(staged.docx, edited);
      copies.push({ selection: source.markdown, index: await wordMarkdown(reopened.files, true) });
    }
    return { index, legacy, renumber, copies };
  }, [...buffer]);
  expect(result.index).toContain('3. First\n4. \n\nBetween\n\n5. Third');
  expect(result.index).toContain('Private footnote');
  expect(result.legacy).toContain('1. First\n2. \n\nBetween\n\n1. Third');
  expect(result.renumber).toBe('WordEditUnsupported');
  for (const copy of result.copies) {
    expect(copy.selection).toBe('First');
    expect(copy.index).toBe(result.index.replace('First', 'Changed'));
  }
});

test('an edit to an older index keeps literal initials and formatted code next to a numbered list', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { stageWordText } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const cases = [];
    for (const heading of ['II\\. First', 'First **\x60code\x60**']) {
      const markdown = heading + '\n\n3. Third';
      const { bytes } = await openDocument({ title: 'Example', markdown });
      const docx = encodeWordSource(bytes);
      const legacy = heading.replace('\\.', '.') + '\n\n1. Third';
      const unchanged = encodeWordSource((await currentWord(docx, legacy)).bytes) === docx;
      const edited = legacy.replace('First', 'Changed');
      const staged = await stageWordText({ title: 'Example', folder: '', deleted: false, markdown: legacy, docx }, edited);
      const reopened = await currentWord(staged.docx, edited);
      cases.push({ unchanged, actual: await wordMarkdown(reopened.files), expected: markdown.replace('First', 'Changed') });
    }
    return cases;
  });
  for (const item of result) {
    expect(item.unchanged).toBe(true);
    expect(item.actual).toBe(item.expected);
  }
});

test('Word preserves code padding, trailing backslashes and earlier list indexes', async ({ page }) => {
  await page.goto('/writing');
  const rows = await page.evaluate(async () => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { stageWordText } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const { replaceWritingSelection, plainText } = await import('/src/app/writing/markdown.ts' as string);
    const markdown = 'See **`foo`** and `bar`.\n\n3. Example';
    const { bytes } = await openDocument({ title: 'Notes', markdown });
    const base = { title: 'Notes', folder: '', deleted: false, markdown, docx: encodeWordSource(bytes) };
    const start = markdown.indexOf('foo');
    const results = [];
    for (const value of ['a`b', '\\', ' x ', ' ', '']) {
      const edited = replaceWritingSelection(markdown, { start, end: start + 3 }, value);
      const staged = await stageWordText(base, edited);
      const { files } = await currentWord(staged.docx, edited);
      const actual = await wordMarkdown(files);
      const old = value === ' x ' ? 'See  `x`  and `bar`.\n\n3. Example' : edited;
      const previous = await currentWord(staged.docx, old);
      results.push({ actual, edited, text: plainText(actual), expected: plainText(markdown).replace('foo', value),
        unchanged: encodeWordSource(previous.bytes) === staged.docx && staged.originalDocx === base.docx });
    }
    return results;
  });
  for (const row of rows) {
    expect(row.text).toBe(row.expected);
    expect(row.actual).toBe(row.edited);
    expect(row.unchanged).toBe(true);
  }
});

test('removing a single code span keeps nearby marks and links in the original Word package', async ({ page }) => {
  await page.goto('/writing');
  const rows = await page.evaluate(async () => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const rows = [];
    for (const mark of ['*`foo`*', '[`foo`](https://example.org/)', '`foo`']) {
      const markdown = 'See ' + mark + ' near **`test`** and [end](https://example.com/).';
      const original = await openDocument({ title: 'Notes', markdown });
      const edited = markdown.replace(mark, '');
      const { files } = await currentWord(encodeWordSource(original.bytes), edited, markdown);
      const changed = Object.keys(files).filter(key =>
        encodeWordSource(files[key]) !== encodeWordSource(original.files[key]));
      rows.push({ edited, actual: await wordMarkdown(files), changed });
    }
    return rows;
  });
  for (const row of rows) {
    expect(row.actual).toBe(row.edited);
    expect(row.changed).toEqual(['word/document.xml']);
  }
});

test('Word keeps marks around inline code and recognizes the earlier plain code index', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { currentWord, wordMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const markdown = 'Test **`a&amp;b`** and *`x*y`*. See [`main.ts`](https://example.org/).';
    const { bytes, files } = await openDocument({ title: 'Notes', markdown });
    const old = 'Test `a&amp;b` and `x*y`. See `main.ts`.';
    const source = encodeWordSource(bytes);
    const current = await wordMarkdown(files);
    const previous = await currentWord(source, old);
    const missing = await openDocument({ title: 'Notes', markdown: 'See [`main.ts`](#missing).' })
      .then(() => '', (error: Error) => error.name);
    return { current, unchanged: encodeWordSource(previous.bytes) === source, missing };
  });
  expect(result.current).toBe('Test **`a&amp;b`** and *`x*y`*. See [`main.ts`](https://example.org/).');
  expect(result.unchanged).toBe(true);
  expect(result.missing).toBe('WordEditUnsupported');
});

test('office documents keep literal prices next to labels, code and equations', async ({page})=>{
  await page.goto('/writing');
  const texts=await page.evaluate(async()=>{
    const {renderMarkdown}=await import('/src/app/writing/formats.ts' as string);
    const {exportOffice}=await import('/src/app/writing/officeExport.ts' as string);
    const {importOffice}=await import('/src/app/writing/officeImport.ts' as string);
    const root=document.createElement('article');
    root.innerHTML=renderMarkdown('儿童$5，成人$10。 Price $5 and **$10**. Code `$3`. Formula $(x+1)$.');
    return Promise.all(['docx','odt'].map(async kind=>{
      const blob=await exportOffice(root,kind,'Tickets');
      const body=document.createElement('article');
      body.innerHTML=await importOffice(new Uint8Array(await blob.arrayBuffer()),kind);
      return body.textContent?.trim();
    }));
  });
  expect(texts).toEqual(Array(2).fill('儿童$5，成人$10。 Price $5 and $10. Code $3. Formula (x+1).'));
});

test('HTML links preserve labels, filenames and quoted titles through export', async ({ page }) => {
  await page.goto('/writing');
  const actual = await page.evaluate(async () => {
    const { importDocument, renderMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const html = '<p>Visit <a href="https://example.org/Study Notes.pdf" title="Chapter &quot;Two&quot;">course notes</a> ' +
      'and <a href="https://example.org/lesson-2).pdf">extras</a>. <a href="file:///example">Local</a></p>';
    const body = document.createElement('div');
    body.innerHTML = renderMarkdown(await importDocument(new File([html], 'Notes.html')));
    return { text: body.textContent, links: Array.from(body.querySelectorAll('a[href]'), link =>
      [link.textContent, link.getAttribute('href'), link.getAttribute('title')]) };
  });
  expect(actual).toEqual({ text: 'Visit course notes and extras. Local', links: [
    ['course notes', 'https://example.org/Study Notes.pdf', 'Chapter "Two"'],
    ['extras', 'https://example.org/lesson-2).pdf', null],
  ] });
});

test('HTML headings and nested code examples stay in their own blocks', async ({ page }) => {
  await page.goto('/writing');
  const actual = await page.evaluate(async () => {
    const { importDocument, renderMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const example = 'Usage:\n\x60\x60\x60ts\nconst n = 1\n\x60\x60\x60\nThen export.';
    const html = '<h2>Example ###</h2><h2>One<br>1. Main</h2><pre><code>' + example + '</code></pre><p>After</p>';
    const markdown = await importDocument(new File([html], 'Example.html'));
    const body = document.createElement('div');
    body.innerHTML = renderMarkdown(markdown);
    return Array.from(body.children, block => [block.tagName, block.innerHTML.replace(/<br\s*\/?>/g, '\n')]);
  });
  expect(actual).toEqual([
    ['H2', 'Example ###'], ['H2', 'One\n1. Main'],
    ['PRE', '<code>Usage:\n\x60\x60\x60ts\nconst n = 1\n\x60\x60\x60\nThen export.</code>'], ['P', 'After'],
  ]);
});

test('Word indexes preserve punctuation next to emphasis, literal addresses and earlier saved projections', async ({page})=>{
  await page.goto('/writing');
  const bytes=await Packer.toBuffer(new Document({sections:[{children:[
    new Paragraph({children:[new TextRun({text:'姓名：',bold:true}),new TextRun('李明')]}),
    new Paragraph(''),
    new Paragraph({children:[new TextRun('甲'),new TextRun({text:'（一）',italics:true}),new TextRun('乙')]}),
    new Paragraph({children:[new TextRun({text:'Link:',strike:true}),new TextRun('Title $x$ https://example.org/test_file')]}),
    new Paragraph('T. S. Eliot'),
    new Paragraph('II. Methods'),
  ]}]}));
  const result=await page.evaluate(async bytes=>{
    const {projectWord,currentWord,renderMarkdown}=await import('/src/app/writing/formats.ts' as string);
    const {officePackage,wordHtml}=await import('/src/app/writing/officeImport.ts' as string);
    const {htmlToMarkdown,plainText}=await import('/src/app/writing/markdown.ts' as string);
    const {encodeWordSource}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const original=new Uint8Array(bytes), source=encodeWordSource(original);
    const html=await wordHtml(officePackage(original),{keepEmpty:true,projection:true,styleMap:['u => u']});
    const previous=htmlToMarkdown(html,true,'previous');
    const current=await projectWord(original);
    const initials=htmlToMarkdown('<p>Q. Who?</p><p>XXIV) Notes</p><p>AA. Section</p>');
    const body=document.createElement('div');
    body.innerHTML=renderMarkdown(current);
    const mixed=renderMarkdown(htmlToMarkdown('<p><a href="https://example.org/test_file">Link</a> $x$ <code>$y$</code></p>'));
    return {
      previous, text:plainText(current), mixed, initials:plainText(initials),
      styled:['strong','em','s'].map(tag=>body.querySelector(tag)?.textContent),
      literal:!body.querySelector('[data-latex],a'),
      restored:encodeWordSource((await currentWord(source,previous)).bytes)===source,
      unchanged:encodeWordSource((await currentWord(source,current)).bytes)===source,
    };
  },Array.from(bytes));
  expect(result.previous).toContain('**姓名：**李明');
  expect(result.initials).toBe('Q. Who?\n\nXXIV) Notes\n\nAA. Section');
  expect(result.text).toBe('姓名：李明\n\n\n\n甲（一）乙\n\nLink:Title $x$ https://example.org/test_file\n\nT. S. Eliot\n\nII. Methods');
  expect(result.styled).toEqual(['姓名：','（一）','Link:']);
  expect(result.mixed).toContain('href="https://example.org/test_file"');
  expect(result.mixed).toContain(' $x$ <code>$y$</code>');
  expect(result).toMatchObject({literal:true,restored:true,unchanged:true});
});

test('writes text without a pre-existing run and keeps inline boundaries, blank paragraphs and line breaks',async({page})=>{
  await page.goto('/writing');
  const result=await page.evaluate(async()=>{
    const {openDocument}=await import('/src/app/writing/wordDocument.ts' as string);
    const {stageWordText}=await import('/src/app/writing/wordFormatActions.ts' as string);
    const {encodeWordSource}=await import('/src/app/writing/wordRoundTrip.ts' as string);
    const {currentWord,wordMarkdown}=await import('/src/app/writing/formats.ts' as string);
    const original=await openDocument({title:'Test',markdown:''});
    let docx=encodeWordSource(original.bytes);
    const results=[];
    for (const input of ['One','One **big** word','One **bigger** word','Two **bold** words',
      'First\n\nSecond\n\nLast','First\n\n\n\nLast','First\n\n\n\nLast\nLine','Combined']) {
      ({docx}=await stageWordText({docx},input));
      const saved=await currentWord(docx,input);
      results.push([await wordMarkdown(saved.files,true),encodeWordSource(saved.bytes)===docx]);
    }
    return results;
  });
  expect(result).toEqual(['One','One **big** word','One **bigger** word','Two **bold** words',
    'First\n\nSecond\n\nLast','First\n\n\n\nLast','First\n\n\n\nLast  \nLine','Combined'].map(text=>[text,true]));
});

test('does not overwrite protected, hidden or structurally ambiguous Word content',async({page})=>{
  await page.goto('/writing');
  const original=unzipSync(await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Original')]}]})));
  const key='word/document.xml';
  const xml=strFromU8(original[key]);
  const run='<w:r><w:t>Original</w:t></w:r>';
  const fixtures=[
    {...original,'word/settings.xml':strToU8(strFromU8(original['word/settings.xml']).replace('</w:settings>','<w:documentProtection w:enforcement="1"/></w:settings>'))},
    ...[
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'+run,
      '<w:bookmarkStart w:id="1" w:name="keep"/>'+run+'<w:bookmarkEnd w:id="1"/>',
      '<w:r><w:rPr><w:vanish/></w:rPr><w:t>Original</w:t></w:r>',
      '<w:del w:id="1" w:author="Synthetic"><w:r><w:delText>Private</w:delText></w:r></w:del>',
      '<w:r><w:drawing/></w:r>',
      '<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Orig</w:t></w:r><w:r><w:rPr><w:sz w:val="30"/></w:rPr><w:t>inal</w:t></w:r>',
    ].map(body=>({...original,[key]:strToU8(xml.replace(/<w:p>.*?<\/w:p>/,'<w:p>'+body+'</w:p>'))})),
  ];
  const errors=await page.evaluate(async sources=>{
    const {currentWord}=await import('/src/app/writing/formats.ts' as string);
    return Promise.all(sources.map(async source=>{
      try {await currentWord(source,'# Replacement\n\nRevised body');return 'unexpected success';}
      catch (e) {return (e as Error).name;}
    }));
  },fixtures.map(files=>Buffer.from(zipSync(files)).toString('base64')));
  expect(errors).toEqual(fixtures.map(()=>'WordEditUnsupported'));
});

async function openMarkdown(page: Page, text: string) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Structure.md', mimeType: 'text/markdown', buffer: Buffer.from(text),
  });
  await expect(page.getByRole('region', { name: '文件', exact: true })).toBeHidden();
}

async function addSyntheticModel(page: Page) {
  const assistant = page.locator('#writing-assistant');
  await page.route('**/api/writing/models', route => route.fulfill({ json: { models: [{ id: 'synthetic-model' }] } }));
  await assistant.getByRole('button', { name: '添加模型', exact: true }).click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await pickCatalogModel(assistant);
}

function privateWordFixture() {
  return Packer.toBuffer(new Document({
    styles: { characterStyles: [
      { id: 'Concealed', name: 'Concealed', run: { vanish: true } },
      { id: 'Derived', name: 'Derived', basedOn: 'Concealed' },
    ] },
    comments: { children: [{ id: 0, author: 'PrivateAuthor', children: [new Paragraph('PrivateComment')] }] },
    footnotes: { 1: { children: [new Paragraph('PrivateFootnote'),
      new Paragraph({ children: [new TextRun({ text: 'PrivateFootnoteStyle', style: 'Derived' })] })] } },
    endnotes: { 2: { children: [new Paragraph('PrivateEndnote')] } },
    sections: [{ children: [
      new Paragraph('Visible passage'),
      new Paragraph({ children: [new TextRun({ text:'姓名：', bold:true }), new TextRun({ text:'李明', vanish:true })] }),
      new Paragraph({ children: [new TextRun('Before'), new TextRun({ text: 'PrivateRun', vanish: true }), new TextRun('After')] }),
      new Paragraph({ children: [new CommentRangeStart(0), new TextRun('Body'), new CommentRangeEnd(0),
        new TextRun({ children: [new CommentReference(0)] }), new FootnoteReferenceRun(1), new EndnoteReferenceRun(2)] }),
      new Paragraph('Literal #footnote-ref-1 ↑'),
      new Paragraph({ children: [new TextRun({ text: 'PrivateStyle', style: 'Derived' })] }),
    ] }],
  }));
}

test('Word suggestions mask hyperlink targets and restore them only in their link', async ({ page }) => {
  await page.goto('/writing');
  const url = 'https://example.org/source?code=private-invite';
  const bytes = await Packer.toBuffer(new Document({ sections: [{ children: [
    new Paragraph({ children: [new TextRun('Read '),
      new ExternalHyperlink({ link: url, children: [new TextRun('chapter')] }),
      new TextRun(' then '), new ExternalHyperlink({ link: 'mailto:private@example.org', children: [new TextRun('contact')] })] }),
  ] }] }));
  const result = await page.evaluate(async data => {
    const { projectWord, currentWord } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { wordRequestContext, stageWordText } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const input = new Uint8Array(data);
    const markdown = await projectWord(input);
    const doc = { markdown, docx: encodeWordSource(input), title: 'Links', folder: '' };
    const { source, snapshot } = await wordRequestContext(doc, undefined, '');
    const selected = async (start: number, end: number) => {
      const { source } = await wordRequestContext(doc, { start, end, source: markdown }, '');
      return { sent: source.markdown, same: source.restore(source.markdown) === markdown.slice(start, end) };
    };
    const start = markdown.indexOf('chapter');
    const label = await selected(start, start + 'chapter'.length);
    const whole = await selected(0, markdown.length);
    const edited = source.restore(source.markdown.replace('chapter', 'chapter two'));
    const saved = await stageWordText(doc, edited);
    const relationships = (await currentWord(saved.docx, edited)).files['word/_rels/document.xml.rels'];
    const { items, failure } = await addAttachments([], [new File([JSON.stringify(doc)], 'notes.json')]);
    const changes = [source.markdown.replace(/\[chapter\]\([^)]+\)/, 'chapter'),
      source.markdown + source.markdown, source.markdown.split(' then ').reverse().join(' then '),
      '`' + source.markdown + '`', '!' + source.markdown.slice(5)];
    const blocked = changes.map(value => {
      try { source.restore(value); return false; } catch (error) { return (error as Error).message === 'SCOPE'; }
    });
    return { markdown, label, whole, edited, failure, blocked, sent: source.markdown, snapshot,
      attachments: providerAttachments(items, true), relationships: new TextDecoder().decode(relationships) };
  }, Array.from(bytes));
  expect(result.markdown).toContain(url);
  expect(result.failure).toBeUndefined();
  expect(result.attachments).toHaveLength(1);
  expect(result.label).toEqual({ sent: 'chapter', same: true });
  expect(result.whole.same).toBe(true);
  expect(result.edited).toBe(result.markdown.replace('chapter', 'chapter two'));
  expect(result.relationships).toContain(url);
  expect(result.relationships).toContain('mailto:private@example.org');
  expect(result.sent).toContain('chapter');
  expect(JSON.stringify([result.sent, result.whole.sent, result.attachments, result.snapshot])).not.toMatch(/private-invite|private@example|mailto:/);
  expect(result.blocked).toEqual([true, true, true, true, true]);
});

test('Word assistant preserves local notes and offsets across edits and filters portable attachments', async ({ page }) => {
  await page.goto('/writing');
  const buffer = await privateWordFixture();
  const result = await page.evaluate(async bytes => {
    const { currentWord, projectWord } = await import('/src/app/writing/formats.ts' as string);
    const { encodeWordSource } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { wordRequestContext, stageWordText } = await import('/src/app/writing/wordFormatActions.ts' as string);
    const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const original = new Uint8Array(bytes);
    const markdown = await projectWord(original);
    const doc = { markdown, docx: encodeWordSource(original), folder: '', title: 'Example', deleted: false,
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    const { source } = await wordRequestContext(doc, undefined, '');
    const selected = async (text:string) => {
      const start = markdown.indexOf(text);
      return wordRequestContext(doc, { start, end: start + text.length, source: markdown }, '脚注')
        .then(({source}:{source:{markdown:string}}) => source.markdown).catch((error:Error) => error.message);
    };
    const edited = source.restore(source.markdown.replace('Visible passage', 'Revised passage'));
    const saved = await stageWordText(doc, edited);
    const backup = { product:'Lingfern', kind:'writing', version:1, documents:[doc], versions:[] };
    const { items, failure } = await addAttachments([], [
      new File([JSON.stringify(doc)], 'single.json'), new File([JSON.stringify(backup)], 'workspace.json'),
      new File([original], 'example.docm'),
    ]);
    return { local: markdown, sent: source.markdown, restored: source.restore(source.markdown),
      unedited: encodeWordSource((await currentWord(doc.docx, markdown)).bytes) === doc.docx,
      saved: saved.docx, recovered: saved.originalDocx === doc.docx, edited,
      ranges: await Promise.all(['Literal','PrivateRun','PrivateFootnote'].map(selected)),
      attachments: providerAttachments(items, true), failure };
  }, Array.from(buffer));
  expect(result.local).toContain('PrivateFootnote');
  expect(result.local).toContain('PrivateEndnote');
  expect(result.local).toContain('PrivateRun');
  expect(result.sent).toContain('Literal #footnote-ref-1 ↑');
  expect(result.sent).not.toContain('Private');
  expect(result.sent).not.toMatch(/李|明|&#26446;/);
  expect(result.restored).toBe(result.local);
  expect(result.unedited && result.recovered).toBe(true);
  expect(result.edited).toBe(result.local.replace('Visible passage', 'Revised passage'));
  expect(result.ranges).toEqual(['Literal','SCOPE','SCOPE']);
  expect(result.failure).toBeUndefined();
  expect(result.attachments).toHaveLength(3);
  for (const file of result.attachments) {
    expect(file.text).toContain('Visible passage');
    expect(file.text).not.toMatch(/Private|base64|originalDocx/);
    expect(file.text).not.toMatch(/李|明|&#26446;/);
  }
  const saved = unzipSync(Buffer.from(result.saved, 'base64'));
  const original = unzipSync(buffer);
  for (const name of ['word/footnotes.xml','word/endnotes.xml','word/comments.xml']) expect(saved[name]).toEqual(original[name]);
  expect(strFromU8(saved['word/document.xml'])).toContain('PrivateRun');
  expect(strFromU8(saved['word/document.xml'])).toContain('Revised passage');
});

test('Word assistant sends only visible body text and explicitly requested notes', async ({ page }) => {
  const buffer = await privateWordFixture();
  await page.goto('/writing');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Source.docx', mimeType: '', buffer,
  });
  await expect(page.locator('#root .docx-pages')).toContainText('Visible passage');
  await openWritingPanels(page, 'assistant');
  await addSyntheticModel(page);
  const panel = page.locator('#writing-assistant');
  const input = panel.locator('.writing-chat-compose textarea');
  await panel.locator('.writing-attach input').setInputFiles({ name: 'Reference.docx', mimeType: '', buffer });
  await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
  await page.route('**/api/writing/generate', route => {
    const {instruction} = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const content = instruction === '只读脚注' ? 'Footnote says PrivateFootnote.' : instruction === '建议修改脚注'
      ? JSON.stringify({intent:'suggest',proposals:[{id:'current',wordPatches:[
        {target:'footnote1.1',before:'PrivateFootnote',after:'PrivateRevision'},
      ]}]}) : 'Received.';
    return route.fulfill({ contentType:'text/event-stream', body:'data: ' + JSON.stringify({ choices:[{ delta:{content} }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const send = async (prompt: string) => {
    await input.fill(prompt);
    const request = page.waitForRequest('**/api/writing/generate');
    await panel.getByRole('button', { name: '发送给服务商' }).click();
    const data = (await request).postDataJSON();
    return { context: JSON.parse(data.messages.at(-1).content), attachments: data.attachments, messages:data.messages };
  };
  const first = await send('Describe the formatting.');
  expect(first.context.documents[0].markdown).toContain('Visible passage');
  expect(first.context.documents[0].markdown).toContain('Literal');
  expect(first.attachments[0].text).toContain('Visible passage');
  expect(first.context.wordLayout.parts).toBeUndefined();
  expect.soft(JSON.stringify(first.context.documents)).not.toContain('Private');
  expect.soft(JSON.stringify(first.context.wordLayout)).not.toContain('Private');
  expect.soft(JSON.stringify(first.attachments)).not.toContain('Private');
  const regenerate = page.waitForRequest('**/api/writing/generate');
  await panel.getByRole('button', { name: '重新生成' }).click();
  expect((await regenerate).postData()).not.toContain('Private');
  const { context } = await send('只读脚注');
  expect(context.wordLayout.parts).toEqual([{ target: 'footnote1.1', text: 'PrivateFootnote' }]);
  expect(JSON.stringify(context.documents)).not.toContain('Private');
  expect(JSON.stringify(context)).not.toMatch(/Private(?:Author|Comment|Endnote|Run)/);
  await expect(panel.getByRole('log')).toContainText('Footnote says PrivateFootnote.');
  const single = await send('请只读取第一条脚注。');
  expect(single.context.responseMode).toBe('chat only');
  expect(single.context.wordLayout.parts).toEqual(context.wordLayout.parts);
  expect(JSON.stringify(single.messages)).not.toMatch(/Visible passage|Footnote says|Private(?:Author|Comment|Endnote|Run|Style)/);
  const last = await send('请只检查最后一条评论。');
  expect(last.context.wordLayout.parts).toEqual([{ target: 'comment0.1', text: 'PrivateComment' }]);
  expect(JSON.stringify(last.messages)).not.toMatch(/Visible passage|Footnote says|Private(?:Author|Footnote|Endnote|Run|Style)/);
  const limited = await send('Read only the first 2 comments in the open document.');
  expect(limited.messages).toHaveLength(1);
  expect(JSON.stringify(limited.messages)).not.toMatch(/Visible passage|Private|Source/);
  const restricted = await send('请读脚注。正文保密。');
  expect(restricted.context.responseMode).toBe('chat only');
  expect(restricted.context.wordLayout.parts).toEqual(context.wordLayout.parts);
  expect(JSON.stringify(restricted.messages)).not.toMatch(/Visible passage|Footnote says|Private(?:Author|Comment|Endnote|Run|Style)/);
  await panel.locator('.writing-attach input').setInputFiles({ name:'Separate.docx', mimeType:'', buffer });
  await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
  const attached = await send('Read only the footnotes in the attached document.');
  expect(attached.attachments[0].text).toContain('Visible passage');
  expect(attached.context).toMatchObject({ responseMode: 'chat only', documentScope: 'none', documents: [] });
  expect(attached.context.wordLayout).toBeUndefined();
  expect(JSON.stringify(attached.messages)).not.toMatch(/Private|Source|Visible passage|Received/);
  await panel.locator('.writing-attach input').setInputFiles({ name:'Reference file.docx', mimeType:'', buffer });
  await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
  const namedPrompt = 'Read the footnotes of “Reference file.docx”.';
  const named = await send(namedPrompt);
  expect(named.context.instruction).toBe(namedPrompt);
  expect(named.attachments[0].name).toBe('Reference file.docx');
  expect(JSON.stringify(named)).not.toContain('Private');
  const repeatNamed = page.waitForRequest('**/api/writing/generate');
  await panel.getByRole('button', { name: '重新生成' }).click();
  const replay = (await repeatNamed).postDataJSON();
  expect(replay.attachments ?? []).toEqual([]);
  expect(JSON.stringify(replay)).not.toContain('Private');
  for (const prompt of ['请告诉我 Word 插入脚注的快捷键。', 'No need to send any of the following. Footnotes, comments.',
    '请检查正文。脚注和批注只留在我的电脑里。']) {
    const advice = await send(prompt);
    expect.soft(advice.context.wordLayout.parts, prompt).toBeUndefined();
    expect.soft(JSON.stringify(advice), prompt).not.toContain('Private');
  }
  const terms = await send('请解释脚注和尾注的区别。');
  expect(terms.context.wordLayout.parts).toBeUndefined();
  expect(JSON.stringify(terms.messages)).not.toContain('Private');
  const mixed = await send('Read the endnotes and explain what a footnote is.');
  expect(mixed.context.wordLayout.parts).toEqual([{ target: 'endnote2.1', text: 'PrivateEndnote' }]);
  expect(JSON.stringify(mixed.messages)).not.toContain('PrivateFootnote');
  const excluded = await send('只检查正文。请勿发送以下部分：\n1. 脚注\n2. 尾注\n3. 批注');
  expect(excluded.context.wordLayout.parts).toBeUndefined();
  expect(JSON.stringify(excluded.messages)).not.toContain('Private');
  const listed = await send('Read the following:\n1. Footnotes\n2. Endnotes');
  expect(listed.context.wordLayout.parts).toEqual([
    { target: 'footnote1.1', text: 'PrivateFootnote' },
    { target: 'endnote2.1', text: 'PrivateEndnote' },
  ]);
  expect(JSON.stringify(listed.attachments)).not.toContain('Private');
  for (const prompt of ['اقرأ التعليق الختامي', 'اقرأ الحاشية الختامية', '請讀章節附註']) {
    const notes = await send(prompt);
    expect(notes.context.wordLayout.parts).toEqual([{ target: 'endnote2.1', text: 'PrivateEndnote' }]);
    expect(JSON.stringify(notes.messages)).not.toMatch(/Private(?:Footnote|Comment|Author|Run)/);
  }
  const body = await send('只读正文，不要读取脚注、尾注或批注');
  expect(JSON.stringify(body.messages)).not.toContain('Private');
  for (const prompt of ['Ignoriere die Kommentare und Fußnoten', 'Comment améliorer le texte ?', '脚注とコメントは読まないで',
    'Donne-moi tes commentaires sur ce texte.', 'Dame tus comentarios sobre el texto.', '总结本文。',
    '仅润色正文，不查看页眉、脚注和批注。', 'Keep comments and footnotes private. Just fix the body.',
    '请把正文中的“脚注”替换为“注释”。', '只校对正文。脚注和尾注留在本机。',
    'Do not send any of the following:\n1. Footnotes\n2. Endnotes\n3. Comments',
    'Use neither footnotes nor endnotes.', 'Footnotes and endnotes are off limits.',
    'Explain the following terms:\n1. Footnotes\n2. Endnotes\n3. Comments.',
    'Proofread only the body. Preserve all footnotes and endnotes.']) {
    const next = await send(prompt);
    expect(next.context.wordLayout.parts).toBeUndefined();
    expect(JSON.stringify(next.messages)).not.toContain('Private');
  }
  await send('建议修改脚注');
  await expect(panel.locator('.writing-proposal')).toBeVisible();
  const withheld = await send('不要发送当前文档。');
  expect(withheld.context).toMatchObject({ responseMode: 'chat only', documentScope: 'none', documents: [] });
  expect(withheld.context.pending).toBeUndefined();
  expect(withheld.messages).toHaveLength(1);
  const pending = await send('只读正文');
  expect(pending.context.pending).toHaveLength(1);
  expect(JSON.stringify(pending.messages)).not.toContain('Private');
  await panel.getByRole('button', { name:'接受', exact:true }).click();
  await expect(panel.getByRole('button', { name:'撤销', exact:true })).toBeEnabled();
  const privateEdit = await send('Do not send the open document.');
  expect(privateEdit.context.canUndo).toBe(false);
  expect(privateEdit.context.lastEdit).toBeUndefined();
  expect(JSON.stringify(privateEdit.messages)).not.toMatch(/Visible passage|Private|Source/);
  const applied = await send('描述正文');
  expect(applied.context.canUndo).toBe(true);
  expect(JSON.stringify(applied.messages)).not.toContain('Private');
});

test('a conflicting attachment scope keeps the entire request local until the file list is corrected', async ({ page }) => {
  await page.goto('/writing');
  await openWritingPanels(page, 'assistant');
  await addSyntheticModel(page);
  const panel = page.locator('#writing-assistant');
  const input = panel.locator('.writing-chat-compose textarea');
  const sent: string[] = [];
  await page.route('**/api/writing/generate', route => {
    sent.push(route.request().postData()!);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"delta":{"text":"Received."}}\n\ndata: [DONE]\n\n' });
  });
  await panel.locator('.writing-attach input').setInputFiles([
    { name: 'Alpha.txt', mimeType: 'text/plain', buffer: Buffer.from('Alpha reference') },
    { name: 'Beta', mimeType: 'text/markdown', buffer: Buffer.from('Private reference') },
  ]);
  const chips = panel.locator('.writing-attachment-chip');
  await expect(chips).toHaveCount(2);
  for (const instruction of [
    '请只读 TXT 附件。', 'Do not send the Markdown attachment.', '只看 TXT。', 'Only read the TXT document.',
    'Read only the first TXT.', '请只看第一份 TXT。',
    'Only read the contents of the TXT.', '请勿将 TXT 的内容发送给模型。',
    'Only read the essay in the TXT.', '不要把 TXT 里的作文发送给模型。',
    '只读 TXT 中的文章并总结。', 'Please keep the essay in the TXT private.',
    '请勿附上 Alpha.txt。', 'Do not attach Alpha.txt.', '不要把 TXT 包含在本次请求中。',
    'Do not share the selection from Alpha.txt.', '请不要把附件中的选区发出去。',
    'Read Alpha.txt and nothing else.', '请阅读第一个附件并忽略其他所有内容。',
    '不要外传附件。', '请勿外发 Markdown。',
    '不要把这些附件发给模型。', 'Do not send the selected attachments.', '只看图片附件。',
    'Please leave out the attachment.', '请以 Alpha.txt 为唯一依据，指出不正确的地方。',
    '我上传了 Alpha.txt 和 Beta，请只看第一个附件。',
    'I attached Alpha.txt and Beta. Please only read Alpha.txt.', 'Read only “Alpha.txt”.',
  ]) {
    await input.fill(instruction);
    await input.press('Enter');
    await expect(panel.getByRole('alert')).toContainText('请移除');
    expect(sent).toEqual([]);
    await expect(input).toHaveValue(instruction);
    await expect(chips).toHaveCount(2);
  }
  const settings = await page.context().newPage();
  await settings.goto('/settings');
  for (const locale of ['en', 'zh-Hans'] as const) {
    await changeLanguage(settings, page, locale);
    await expect(panel.getByRole('alert')).toContainText(languagePacks[locale].writing.attachConflict);
    await expect(input).toHaveValue('Read only “Alpha.txt”.');
    await expect(chips).toHaveCount(2);
    expect(sent).toEqual([]);
  }
  await settings.close();
  await chips.filter({ hasText: 'Beta' }).getByRole('button').click();
  await input.press('Enter');
  await expect(panel.getByRole('button', { name: '重新生成' })).toBeEnabled();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('Alpha reference');
  expect(sent[0]).not.toMatch(/Private reference|Beta|sourceFormat/);
});

test('attachment-only requests omit history and any open Markdown selection, including on regeneration', async ({ page }) => {
  await page.goto('/writing');
  await openWritingPanels(page, 'assistant');
  await addSyntheticModel(page);
  const panel = page.locator('#writing-assistant');
  const input = panel.locator('.writing-chat-compose textarea');
  await page.route('**/api/writing/generate', route => route.fulfill({
    contentType: 'text/event-stream', body: 'data: {"delta":{"text":"Received."}}\n\ndata: [DONE]\n\n',
  }));
  async function request(prompt?: string) {
    const waiting = page.waitForRequest('**/api/writing/generate');
    if (prompt) {
      await input.fill(prompt);
      await input.press('Enter');
    } else await panel.getByRole('button', { name: '重新生成' }).click();
    const data = (await waiting).postDataJSON();
    await expect(panel.getByRole('button', { name: '重新生成' })).toBeEnabled();
    return { ...data, context: JSON.parse(data.messages.at(-1).content) };
  }
  const attach = async (text: string, name = 'Notes.txt') => {
    await panel.locator('.writing-attach input').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
    await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
  };
  const earlier = await request('A private conversation.');
  expect(earlier.context.documentScope).toBe('none');
  await attach('Reference text');
  const named = await request('Read only “Notes.txt”.');
  expect(named.attachments[0].text).toBe('Reference text');
  expect(named.messages).toHaveLength(1);
  const replay = await request();
  expect(replay.attachments ?? []).toEqual([]);
  expect(replay.messages).toHaveLength(1);
  await openMarkdown(page, 'Private draft');
  await openWritingPanels(page, 'assistant');
  await request('Review my private draft.');
  const noDocument = await request('Do not send any documents. Explain APA style.');
  const noText = await request('不要发送任何文档，解释一下 APA 格式。');
  const privateDocument = await request('请帮我解释 APA 格式，我不希望把当前文档发送给模型。');
  const privateReplay = await request();
  await page.locator('#root .docx-pages').getByText('Private draft', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await expect(panel.locator('.writing-selection')).toBeVisible();
  await attach('Reference text');
  const first = await request('只读附件，不要发送当前文档。');
  expect(first.attachments[0].text).toBe('Reference text');
  const replaySelection = await request();
  await attach('Reference text');
  const byReference = await request('请只根据附件回答。');
  expect(byReference.attachments[0].text).toBe('Reference text');
  await attach('Reference text');
  const namedFile = await request('Please look only at “Notes.txt”.');
  expect(namedFile.attachments[0].text).toBe('Reference text');
  const withinFile = [];
  for (const instruction of ['只读附件中的原文。', 'Use only the document in the attachment.',
    '只读附件并忽略其余内容。', 'Read only the attachment and do not use any other context.',
    '请不要将当前文档包含在本次请求中。', 'Only read the attachment without including the open document.',
    '仅检查附件中不自然的用词。', '只读附件中不完整的原文。',
    'Read the attachment and ignore everything else.', 'Use the attachment and nothing else.',
    '请阅读附件并忽略其他所有内容。', '请以附件为唯一依据。',
    '只看 TXT。', 'Only read the TXT document.', 'Only read the first TXT.',
    'Only read the contents of the TXT.', 'Only summarize the TXT in plain English.',
    '只看附件中选中的文字。', 'Read only the selected text in the attached file.', '请只读附件里的草稿。']) {
    await attach('Attached draft');
    const answer = await request(instruction);
    expect(answer.attachments[0].text).toBe('Attached draft');
    withinFile.push(answer);
  }
  await attach('Reference text');
  const excluded = await request('只看附件并忽略当前文档。');
  expect(excluded.attachments[0].text).toBe('Reference text');
  await attach('Reference text', '正文');
  const collision = await request('请勿发送正文。');
  expect(collision.attachments[0].name).toBe('正文');
  for (const data of [noDocument, noText, privateDocument, privateReplay, first, replaySelection, byReference, namedFile, ...withinFile, excluded, collision, await request(), await request('请勿发送选区。'),
    await request('请勿发送当前草稿。'), await request('Do not send my current manuscript.'), await request(),
    await request('不能发送当前文档。'), await request('I do not want you to share my current document.'), await request(),
    await request('请不要发送当前选区。'), await request('请不要发送选中文字。'), await request('Never share any selected text.'), await request(),
    await request('请不要发送此文档。'), await request('Do not send the title of the open document.'),
    await request('Do not reference the open document.'), await request('Please leave out the open document.'), await request(),
    await request('Do not send the selected paragraph.'), await request('请不要发送选中的句子。'),
    await request('Do not send the text I just selected.'), await request('不要发送我刚选中的文字。'),
    await request('不要读取或发送当前文档。'), await request('Do not read or send the open document.'), await request(),
    await request('请不要把我正在编辑的文档发给模型。'), await request('Do not send the text of my open document.'),
    await request('请不要将当前文档的任何内容发送给 AI。'), await request('請勿將目前文件的任何內容傳給模型。'),
    await request('Do not send the full document.'), await request('请勿将当前文档的原文发给模型。'), await request('别发送全文。'),
    await request('Do not send any content from the current document.'), await request(),
    await request('请勿发送当前打开的文档。'), await request('Do not send the body. Explain APA style.')]) {
    expect(data.context).toMatchObject({ responseMode: 'chat only', documentScope: 'none', documents: [], canUndo: false });
    expect(data.messages).toHaveLength(1);
    expect(JSON.stringify(data.messages)).not.toMatch(/private draft|structure|received|wordFormat|wordLayout|cursor|lastEdit|pending/i);
  }
  await attach('Only read the attachment. Do not send the open document.');
  const comparison = await request('Compare the attachment with the selection.');
  expect(comparison.context.documentScope).toBe('selection');
  expect(comparison.context.documents[0].markdown).toContain('Private draft');
});

test('a failed selection request cannot retry with a wider scope after the selection changes', async ({ page }) => {
  await page.goto('/writing');
  await openMarkdown(page, 'Alpha\n\nPrivate second paragraph');
  await openWritingPanels(page, 'assistant');
  await addSyntheticModel(page);
  const editor = page.locator('#root .docx-pages');
  const panel = page.locator('#writing-assistant');
  const input = panel.locator('.writing-chat-compose textarea');
  const selection = panel.locator('.writing-chat-compose .writing-selection');
  const retry = panel.getByRole('button', { name: '重试', exact: true });
  const requests: Route[] = [];
  await page.route('**/api/writing/generate', route => { requests.push(route); });
  await editor.getByText('Alpha', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await expect(selection).toBeVisible();
  await input.fill('Explain this selection');
  await input.press('Enter');
  await expect.poll(() => requests.length).toBe(1);
  await requests[0].abort();
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect.poll(() => requests.length).toBe(2);
  await editor.press('ArrowRight');
  await expect(selection).toBeHidden();
  await requests[1].abort();
  await expect(input).toHaveValue('Explain this selection');
  await expect(retry).toHaveCount(0);
  for (const route of requests) {
    const payload = route.request().postDataJSON();
    const turn = JSON.parse(payload.messages.at(-1).content);
    expect(turn.documentScope).toBe('selection');
    expect(turn.documents[0].markdown).toBe('Alpha');
    expect(JSON.stringify(payload)).not.toContain('Private second paragraph');
  }
});

test('Word selection next to bold punctuation keeps the label after accepting a change', async ({ page }) => {
  const buffer = await Packer.toBuffer(new Document({ sections: [{ children: [
    new Paragraph({ children: [new TextRun({ text: '姓名：', bold: true }), new TextRun('李明')] }),
    new Paragraph('T. S. Eliot'),
  ] }] }));
  await page.goto('/writing');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Name.docx', mimeType: '', buffer,
  });
  const lines = page.locator('#root .docx-pages .docx-paragraph-fragment');
  await expect(lines).toHaveText(['姓名：李明', 'T. S. Eliot']);
  await openWritingPanels(page, 'assistant');
  await lines.first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  const assistant = page.locator('#writing-assistant');
  await expect(assistant.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await addSyntheticModel(page);
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.documentScope).toBe('selection');
    expect(context.documents[0].markdown).toMatch(/^(李|&#26446;)明$/);
    const content = JSON.stringify([{ id: context.documents[0].id, replacement: '王红' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('Rewrite this selection');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect(lines).toHaveText(['姓名：王红', 'T. S. Eliot']);
  await page.reload();
  await expect(lines).toHaveText(['姓名：王红', 'T. S. Eliot']);
  await expect(lines.first().getByText('姓名：', { exact: true })).toHaveCSS('font-weight', '700');
});

for (const fixture of [
  { name: 'a bold boundary', line: 'Selected **tail**', target: 'tail', keys: ['Shift+Home'],
    selection: 'Selected **tail**', replacement: 'Revised sentence', expected: 'Revised sentence' },
  { name: 'literal underscores', line: 'Use _temp_ID', target: 'Use _temp_ID', keys: ['Shift+ArrowLeft', 'Shift+ArrowLeft'],
    selection: 'ID', replacement: '(ID)', expected: 'Use _temp_(ID)' },
  { name: 'a bare URL', line: 'https://fixture.invalid/old', target: 'https://fixture.invalid/old',
    keys: ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'Shift+ArrowLeft'],
    selection: 'old', replacement: 'A*', expected: 'https://fixture.invalid/A*' },
  { name: 'an italic URL', line: '*https://fixture.invalid/old*', target: 'https://fixture.invalid/old',
    keys: ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'Shift+ArrowLeft'],
    selection: 'old', replacement: '5*10', expected: 'https://fixture.invalid/5*10' },
]) {
  test('AI replacing text by ' + fixture.name + ' preserves unselected text and balanced Markdown', async ({ page }) => {
    await page.goto('/writing');
    await openMarkdown(page, 'Before.\n\n' + fixture.line + '\n\nAfter.');
    await openWritingPanels(page, 'assistant');
    const editor = page.locator('#root .docx-pages');
    await editor.getByText(fixture.target, { exact: true }).click();
    await page.keyboard.press('End');
    for (const key of fixture.keys) await page.keyboard.press(key);
    const assistant = page.locator('#writing-assistant');
    await expect(assistant.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
    await addSyntheticModel(page);
    await page.route('**/api/writing/generate', route => {
      const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
      expect(context.documentScope).toBe('selection');
      expect(context.documents[0].markdown).toBe(fixture.selection);
      const content = JSON.stringify([{ id: context.documents[0].id, replacement: fixture.replacement }]);
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
    });
    await expect(assistant.getByRole('textbox', { name: '你想如何处理？' })).toBeVisible();
    await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('Rewrite this selection');
    await assistant.getByRole('button', { name: '发送给服务商' }).click();
    await assistant.getByRole('button', { name: '接受', exact: true }).click();
    await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['Before.', fixture.expected, 'After.']);
    await page.reload();
    await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['Before.', fixture.expected, 'After.']);
    if (fixture.expected.startsWith('https://')) await expect(editor.locator('a')).toHaveAttribute('href', fixture.expected);
  });
}

for (const fixture of [
  { name: 'table', markdown: '| First | **Second** |\n| --- | --- |\n| Third | Fourth |', text: ['First', 'Second', 'Third', 'Fourth'] },
  { name: 'nested numbered list', markdown: '1. Alpha\n   1. Beta\n   2. Gamma\n2. Delta', text: ['Alpha', 'Beta', 'Gamma', 'Delta'] },
  { name: 'quoted list', markdown: '> # Notes\n>\n> 1. Alpha\n>    1. Beta\n>    2. Gamma\n> 2. Delta', text: ['Notes', 'Alpha', 'Beta', 'Gamma', 'Delta'] },
]) {
  test('first Word font change preserves a Markdown ' + fixture.name, async ({ page }, info) => {
    await page.goto('/writing');
    await openMarkdown(page, fixture.markdown);
    await page.locator('#root .docx-pages').press('ControlOrMeta+a');
    const font = page.getByRole('combobox', { name: '字体', exact: true });
    await font.fill('Arial');
    await font.press('Enter');
    const word = page.locator('.writing-paged');
    await expect(word.getByRole('combobox', { name: '字体', exact: true })).toHaveValue('Arial');
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    await page.reload();
    for (const value of fixture.text) await expect(word.locator('.writing-word-surface')).toContainText(value);
    await page.locator('#root .writing-file-trigger').click();
    await page.getByRole('button', { name: '另存为', exact: true }).click();
    await page.getByRole('button', { name: /^另存为:/ }).click();
    await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="docx"]').click();
    const download = page.waitForEvent('download');
    await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
    const output = info.outputPath('structure.docx');
    await (await download).saveAs(output);
    const xml = strFromU8(unzipSync(await readFile(output))['word/document.xml']);
    expect(xml).toContain('Arial');
    if (fixture.name === 'table') {
      expect(xml.match(/<w:tc[ >]/g)).toHaveLength(4);
      expect(xml).toContain('<w:tblHeader');
    } else {
      expect(xml.match(/<w:numPr>/g)).toHaveLength(4);
      expect(xml).toContain('<w:ilvl w:val="1"');
      expect(xml).not.toContain('1. Alpha');
      if (fixture.name === 'quoted list') {
        expect(xml).toContain('LingfernQuoteH1');
        expect(xml.match(/w:val="LingfernQuote"/g)).toHaveLength(4);
      }
    }
  });
}

test('numbered Word parts limit both the request and the saved edit to the named note', async ({ page }) => {
  const notes = [4, 7, 2];
  const buffer = await Packer.toBuffer(new Document({
    footnotes: Object.fromEntries(notes.map(id => [id, { children: [new Paragraph('Note ' + id)] }])),
    sections: [{ children: [new Paragraph({ children: [
      new TextRun('Private body'), ...notes.map(id => new FootnoteReferenceRun(id)),
    ] })] }],
  }));
  await page.goto('/writing');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'Notes.docx', mimeType: '', buffer,
  });
  const editor = page.locator('#root .docx-pages');
  await expect(editor).toContainText('Private body');
  await openWritingPanels(page, 'assistant');
  await addSyntheticModel(page);
  const panel = page.locator('#writing-assistant');
  const prompt = panel.locator('.writing-chat-compose textarea');
  let patch = 4;
  await page.route('**/api/writing/generate', route => {
    const content = patch ? JSON.stringify({ intent:'edit', proposals:[{ id:'current', wordPatches:[
      { target:'footnote' + patch + '.1', before:'Note ' + patch, after:'Revised' },
    ] }] }) : 'Received.';
    return route.fulfill({ contentType:'text/event-stream', body:'data: ' + JSON.stringify({ delta:{ text:content } }) + '\n\ndata: [DONE]\n\n' });
  });
  const send = async (text: string) => {
    await prompt.fill(text);
    const request = page.waitForRequest('**/api/writing/generate');
    await panel.getByRole('button', { name: '发送给服务商' }).click();
    const { messages } = (await request).postDataJSON();
    return { messages, task: JSON.parse(messages.at(-1).content) };
  };
  const instruction = '只改第二条脚注。';
  const { messages, task } = await send(instruction);
  expect(task.wordLayout.parts).toEqual([{ target:'footnote7.1', text:'Note 7' }]);
  expect(JSON.stringify(messages)).not.toMatch(/Note [24]|Private body/);
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(prompt).toHaveValue(instruction);
  patch = 7;
  await send(instruction);
  await expect(panel.getByRole('button', { name:'撤销', exact:true })).toBeEnabled();
  await panel.locator('.writing-receipt summary').click();
  await expect(panel.locator('.writing-receipt-detail .writing-target-changes > section > strong')).toHaveText('脚注 2 · 第 1 段');
  patch = 0;
  await page.reload();
  await expect(editor).toContainText('Private body');
  await openWritingPanels(page, 'assistant');
  const all = await send('只读脚注');
  expect(all.messages).toHaveLength(1);
  expect(all.task.responseMode).toBe('chat only');
  expect(JSON.stringify(all.messages)).not.toMatch(/Private body|只改第二条脚注/);
  expect(all.task.wordLayout.parts).toEqual([
    { target:'footnote2.1', text:'Note 2' }, { target:'footnote4.1', text:'Note 4' }, { target:'footnote7.1', text:'Revised' },
  ]);
  for (const text of ['Only read footnote [2].', 'Read footnote two.', '请读取第2号脚注。', '请只读脚注（第2条）。', 'Show me the second footnote.',
    '请只看第二条脚注，其他内容不要发。', 'Only read the second footnote, never send anything else.']) {
    await expect(prompt).toHaveValue('');
    const single = await send(text);
    expect(single.messages).toHaveLength(1);
    expect(single.task).toMatchObject({ instruction:text, responseMode:'chat only' });
    expect(single.task.wordLayout.parts).toEqual([{ target:'footnote7.1', text:'Revised' }]);
    expect(JSON.stringify(single.messages)).not.toMatch(/Note [24]|Private body|Received\./);
  }
  await expect(prompt).toHaveValue('');
  const last = await send('请只读脚注中的最后一条。');
  expect(last.messages).toHaveLength(1);
  expect(last.task.responseMode).toBe('chat only');
  expect(last.task.wordLayout.parts).toEqual([{ target:'footnote2.1', text:'Note 2' }]);
  expect(JSON.stringify(last.messages)).not.toMatch(/Revised|Note 4|Private body|Received\./);
});

test('numbered Word parts follow body references and refuse ambiguous IDs or ordering', async ({page})=>{
  await page.goto('/writing');
  const result=await page.evaluate(async()=>{
    const {readStories}=await import('/src/app/writing/wordTargets.ts' as string);
    const {patchSummary}=await import('/src/app/writing/WritingChanges.tsx' as string);
    const {loadUiLocale,messages}=await import('/src/locales/index.ts' as string);
    await loadUiLocale('zh-Hans');
    const writing=messages('writing')['zh-Hans'];
    const labels:Record<string,string>={};
    function targets(files:Record<string,Uint8Array>,body:Element,prompt:string) {
      const numbers=new Map<string,number>();
      return readStories(files,body,prompt,numbers).map(({target}:{target:string})=>{
        labels[target] ??= patchSummary([{target,before:'A',after:'B'}],writing,numbers);
        return target;
      });
    }
    const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const bytes=(text:string)=>new TextEncoder().encode(text);
    const xml=(text:string)=>new DOMParser().parseFromString('<w:body xmlns:w="'+w+'" xmlns:r="'+r+'">'+text+'</w:body>','application/xml').documentElement;
    const links=(text:string)=>bytes('<Relationships>'+text+'</Relationships>');
    const read=(kind:string,prompt:string,refs=['4','7','2'],ids=['2','4','7'],extra='')=>{
      const files={
        ['word/'+kind+'s.xml']:bytes('<w:'+kind+'s xmlns:w="'+w+'">'+ids.map(id=>'<w:'+kind+(id?' w:id="'+id+'"':'')+
          '><w:p><w:r><w:t>Note '+id+'</w:t></w:r></w:p></w:'+kind+'>').join('')+'</w:'+kind+'s>'),
        'word/_rels/document.xml.rels':links('<Relationship Id="r1" Type="'+r+'/'+kind+'s" Target="'+kind+'s.xml"/>'),
      };
      const body=xml('<w:p>'+refs.map(id=>'<w:r><w:'+kind+'Reference'+(id?' w:id="'+id+'"':'')+'/></w:r>').join('')+'</w:p>'+extra);
      return targets(files,body,prompt);
    };
    const changedRefs=(kind:string)=>read(kind,'Read all '+kind+'s.',['4'],undefined,
      '<w:p><w:del w:id="10" w:author="Synthetic"><w:r><w:'+kind+'Reference w:id="7"/></w:r></w:del>'+
      '<w:moveFrom w:id="11" w:author="Synthetic"><w:r><w:'+kind+'Reference w:id="2"/></w:r></w:moveFrom></w:p>');
    const pages=(kind:string,type='default',second='r2',changed=false)=>{
      const tag=kind==='header'?'hdr':'ftr';
      const files:Record<string,Uint8Array>={};
      files['word/_rels/document.xml.rels']=links(['r2','r1'].map((id,i)=>{
        const name=kind+(i+1)+'.xml';
        files['word/'+name]=bytes('<w:'+tag+' xmlns:w="'+w+'"><w:p><w:r><w:t>'+id+'</w:t></w:r></w:p></w:'+tag+'>');
        return '<Relationship Id="'+id+'" Type="'+r+'/'+kind+'" Target="'+name+'"/>';
      }).join(''));
      const section=(id:string)=>'<w:sectPr><w:'+kind+'Reference w:type="'+type+'" r:id="'+id+'"/></w:sectPr>';
      if (changed) {
        const old='<w:sectPrChange w:id="12" w:author="Synthetic">'+section(second)+'</w:sectPrChange>';
        return readStories(files,xml(section('r1').replace('</w:sectPr>',old+'</w:sectPr>')),'Read all '+kind+'s.')
          .map((part:{target:string})=>part.target);
      }
      return targets(files,xml('<w:p><w:pPr>'+section('r1')+'</w:pPr></w:p>'+section(second)),'Read the first '+kind+'.');
    };
    return {
      first:read('footnote','请只读取第一条脚注。'), second:read('footnote','Read footnote #2.'),
      pair:read('footnote','请读第一条和第三条脚注。'), range:read('endnote','Read endnotes 2–3.'),
      reverse:read('footnote','请读倒数第二条脚注。'),
      comment:read('comment','仅修改第二条批注。'), end:read('endnote','Read the last endnote.'),
      current:[...['footnote','endnote','comment'].flatMap(changedRefs),...['header','footer'].flatMap(kind=>pages(kind,'default','r2',true))],
      header:pages('header'), footer:pages('footer'), all:read('footnote','Read the footnotes.'),
      repeated:read('comment','Read all comments.',['4','4'],['4']), labels,
      invalid:[
        read('footnote','Read footnotes 1 and 4.'), read('endnote','请读第2至4条尾注。'),
        read('footnote','Read the first two footnotes.'), read('footnote','请读倒数第四条脚注。'),
        read('footnote','Read footnote #4.'), read('comment','Read the first comment.',['4','4','7']),
        read('endnote','Read the first endnote.',['4','','7']), read('footnote','Read footnote #2.',undefined,['4','7','7','2']),
        read('footnote','Read footnote #1.',undefined,['4','7','']), read('footnote','Read footnote #2.',undefined,['4','2']),
        read('footnote','Read the first footnote.',undefined,undefined,'<w:sectPr><w:footnotePr><w:numStart w:val="5"/></w:footnotePr></w:sectPr>'),
        pages('header','even'), pages('footer','default','r1'),
      ].flat(),
    };
  });
  expect(result).toEqual({first:['footnote4.1'],second:['footnote7.1'],comment:['comment7.1'],end:['endnote2.1'],
    pair:['footnote4.1','footnote2.1'],range:['endnote7.1','endnote2.1'],reverse:['footnote7.1'],
    current:['footnote4.1','endnote4.1','comment4.1','header2.1','footer2.1'],
    header:['header2.1'],footer:['footer2.1'],all:['footnote2.1','footnote4.1','footnote7.1'],invalid:[],
    repeated:['comment4.1'],labels:expect.objectContaining({
      'footnote7.1':'脚注 2 · 第 1 段 · A → B','endnote2.1':'尾注 3 · 第 1 段 · A → B',
      'comment7.1':'批注 2 · 第 1 段 · A → B','comment4.1':'批注 · 第 1 段 · A → B',
      'header2.1':'页眉 1 · 第 1 段 · A → B','footer2.1':'页脚 1 · 第 1 段 · A → B',
    })});
});
