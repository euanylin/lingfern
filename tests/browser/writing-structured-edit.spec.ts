import { expect, test, type Page } from '@playwright/test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { CommentRangeEnd, CommentRangeStart, CommentReference, Document, EndnoteReferenceRun, Footer, FootnoteReferenceRun, Header, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from 'docx';
import { readFile } from 'node:fs/promises';
import { openWritingPanels } from './writing-workspace';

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
    return {before,selected,after,changed,repeated,different,excerpt,docx:edited.docx,original:edited.originalDocx===doc.docx};
  },Array.from(bytes));
  const {before,selected,after,changed}=result;
  expect(before.count).toBe(4);
  expect(before.paragraphs[0]).toMatchObject({n:1,text:'The harbour',style:'Heading1'});
  expect(before.paragraphs[3]).toMatchObject({n:4,target:'p4',cell:{row:1,column:1,span:1}});
  expect(before.parts).toEqual([{target:'header1.1',text:'Header text'}]);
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
    const markdown='# Prologue\n\nA ticket cost $5 and a map cost $10.\n\n* * *\n\n> First line.\n>\n> *Second* line.\n\nEnd.';
    const {files}=await openDocument({title:'Notes',markdown});
    const html=renderMarkdown(await wordMarkdown(files));
    const xml=parseXml(files['word/document.xml']);
    const marker=[...xml.getElementsByTagNameNS(word,'t')].find((t:Element)=>t.textContent==='* * *')!;
    marker.textContent='A new scene';
    files['word/document.xml']=new TextEncoder().encode(new XMLSerializer().serializeToString(xml));
    return {html,edited:renderMarkdown(await wordMarkdown(files)),math:renderMarkdown('A formula: $5$')};
  });
  expect(result.html).toContain('$5 and a map cost $10.');
  expect(result.html).toContain('<hr>');
  expect(result.html).toContain('<blockquote><p>First line.</p><p><em>Second</em> line.</p></blockquote>');
  expect(result.edited).toContain('A new scene');
  expect(result.edited).not.toContain('<hr>');
  expect(result.math).toContain('data-latex="5"');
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

test('AI replacing text through a bold boundary preserves unselected paragraphs and balanced Markdown', async ({ page }) => {
  await page.goto('/writing');
  await openMarkdown(page, 'Before.\n\nSelected **tail**\n\nAfter.');
  await openWritingPanels(page, 'assistant');
  const editor = page.locator('#root .docx-pages');
  await editor.getByText('tail', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  const assistant = page.locator('#writing-assistant');
  await expect(assistant.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await page.route('**/api/writing/models', route => route.fulfill({ json: { models: [{ id: 'synthetic-model' }] } }));
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.documentScope).toBe('selection');
    expect(context.documents[0].markdown).toBe('Selected **tail**');
    const content = JSON.stringify([{ id: context.documents[0].id, replacement: 'Revised sentence' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  await assistant.getByRole('button', { name: '添加模型', exact: true }).click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: 'synthetic-model' }).click();
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('Rewrite this selection');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['Before.', 'Revised sentence', 'After.']);
  await page.reload();
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['Before.', 'Revised sentence', 'After.']);
});

for (const fixture of [
  { name: 'table', markdown: '| First | **Second** |\n| --- | --- |\n| Third | Fourth |', text: ['First', 'Second', 'Third', 'Fourth'] },
  { name: 'nested numbered list', markdown: '1. Alpha\n   1. Beta\n   2. Gamma\n2. Delta', text: ['Alpha', 'Beta', 'Gamma', 'Delta'] },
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
    }
  });
}
