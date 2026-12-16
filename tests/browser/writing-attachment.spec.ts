import { expect, test, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';
import { Document, Header, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import { legacyWord } from '../../src/app/writing/legacyWord';

const packageNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
const transitional = {
  main: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  relationships: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  drawing: 'http://schemas.openxmlformats.org/drawingml/2006/main',
};
const strict = {
  main: 'http://purl.oclc.org/ooxml/presentationml/main',
  relationships: 'http://purl.oclc.org/ooxml/officeDocument/relationships',
  drawing: 'http://purl.oclc.org/ooxml/drawingml/main',
};

function deck(ns = transitional) {
  const slide = (text: string) => `<p:sld xmlns:p="${ns.main}" xmlns:a="${ns.drawing}"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
  const rel = (id: string, target: string) => `<Relationship Id="${id}" Type="${ns.relationships}/slide" Target="${target}"/>`;
  const presentation = `<p:presentation xmlns:p="${ns.main}" xmlns:rel="${ns.relationships}"><p:sldIdLst><p:sldId id="300" rel:id="intro"/><p:sldId id="301" rel:id="pause"/><p:sldId id="302" rel:id="finish"/></p:sldIdLst></p:presentation>`;
  const relationships = `<Relationships xmlns="${packageNs}">${rel('finish', 'slides/slide2.xml')}${rel('intro', './slides/slide17.xml')}${rel('pause', '/ppt/slides/slide80.xml')}</Relationships>`;
  const contentTypes = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
    [2, 4, 17, 80].map(n => `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('') + '</Types>';
  return {
    '[Content_Types].xml': contentTypes,
    '_rels/.rels': `<Relationships xmlns="${packageNs}"><Relationship Id="main" Type="${ns.relationships}/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
    'ppt/presentation.xml': presentation,
    'ppt/_rels/presentation.xml.rels': relationships,
    'ppt/slides/slide2.xml': slide('Conclusion'),
    'ppt/slides/slide4.xml': slide('Unreferenced'),
    'ppt/slides/slide17.xml': slide('Introduction'),
    'ppt/slides/slide80.xml': slide(''),
  };
}

async function extract(page: Page, entries: Record<string, string>, extension = 'pptx') {
  const bytes = zipSync(Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, strToU8(text)])));
  return page.evaluate(async ({ bytes, extension }) => {
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { items, failure } = await addAttachments([], [new File([new Uint8Array(bytes)], 'test.' + extension)]);
    return { text: items[0]?.kind === 'text' ? items[0].text : undefined, failure };
  }, { bytes: Array.from(bytes), extension });
}

test.beforeEach(async ({ page }) => { await page.goto('/today'); });

test('Word references can describe body formatting without including target IDs, headers or package data',async({page})=>{
  const data=await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph('Private running head')]})},
    children:[new Paragraph({children:[new TextRun({text:'Word reference',font:'Cambria',size:26,italics:true})]})],
  }]}));
  const result=await page.evaluate(async bytes=>{
    const {addAttachments,providerAttachments}=await import('/src/app/writing/attachments.ts' as string);
    const {items}=await addAttachments([],[new File([new Uint8Array(bytes)],'format.docx')]);
    return {plain:providerAttachments(items,false),styled:providerAttachments(items,true)};
  },Array.from(data));
  expect(result.plain[0].text).toContain('Word reference');
  expect(JSON.stringify(result.plain)).not.toContain('Cambria');
  expect(result.styled[0].text).toContain('"font":"Cambria"');
  expect(result.styled[0].text).toContain('"size":13');
  expect(result.styled[0].text).toContain('"italic":true');
  expect(JSON.stringify(result)).not.toMatch(/Private running head|target|originalDocx|base64/);
});

test('a binary Word attachment supplies only its body text', async ({ page }) => {
  const bytes = await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph('Header')] }) },
    children: [new Paragraph('旧版文档正文')],
  }] }));
  const result = await page.evaluate(async data => {
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { items, failure } = await addAttachments([], [new File([new Uint8Array(data)], 'sample.doc')]);
    return { failure, kind: items[0]?.kind, text: items[0]?.text, data: items[0]?.data };
  }, Array.from(legacyWord(new Uint8Array(bytes))));
  expect(result).toEqual({ failure: undefined, kind: 'text', text: '旧版文档正文', data: undefined });
});

test('reads portable Writing exports as current text without forwarding either Word package', async ({page})=>{
  const result = await page.evaluate(async()=>{
    const {addAttachments} = await import('/src/app/writing/attachments.ts' as string);
    const originalDocx = 'UEsDBA=='.repeat(140_000);
    const source = {markdown:'Visible draft\n\n![](data:image/png;base64,AAAA)',docx:'QUJD',originalDocx};
    const plain = {markdown:'Unrelated data',count:2};
    const {items,failure} = await addAttachments([],[
      new File([JSON.stringify(source)],'draft.json'),
      new File([JSON.stringify(plain)],'data.json'),
      new File(['{\\rtf1\\ansi Copied from clipboard}'],'document',{type:'application/rtf'}),
    ]);
    return {texts:items.map((item:{text:string})=>item.text),failure};
  });
  expect(result.failure).toBeUndefined();
  expect(result.texts).toEqual(['Visible draft\n\n![](lingfern-image:1)','{"markdown":"Unrelated data","count":2}','Copied from clipboard']);
});

test('a Writing backup exposes only live draft titles and text, never revisions, trash or extensions',async({page})=>{
  const result = await page.evaluate(async()=>{
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const doc={title:'Draft',markdown:'Visible text',docx:'QUJD',originalDocx:'REVG',folder:'Personal',deleted:false,
      id:crypto.randomUUID(),revision:crypto.randomUUID(),updatedAt:new Date().toISOString()};
    const backup={product:'Lingfern',kind:'writing',version:1,documents:[doc,{...doc,deleted:true,markdown:'Hidden'}],
      versions:[{...doc,markdown:'Prior version'}],extensions:[{id:crypto.randomUUID(),name:'Example',kind:'rule',
        description:'test',content:'Private instructions',enabled:false,files:[]}]};
    const {items,failure}=await addAttachments([],[new File([JSON.stringify(backup)],'backup.json')]);
    return {text:items[0]?.text,failure};
  });
  expect(result).toEqual({text:JSON.stringify({title:'Draft',markdown:'Visible text'}),failure:undefined});
});

test('a large embedded bitmap does not crowd out the Word attachment text or enter the message',async({page})=>{
  const bytes = await Packer.toBuffer(new Document({sections:[{children:[
    new Paragraph('Before picture'), new Paragraph({children:[new ImageRun({type:'png',data:Buffer.alloc(800_000,1),transformation:{width:16,height:16}})]}),
    new Paragraph('After picture'),
  ]}]}));
  const result = await page.evaluate(async data=>{
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const {items,failure} = await addAttachments([], [new File([new Uint8Array(data)],'large.docx')]);
    return {failure,text:items[0]?.text};
  },Array.from(bytes));
  expect(result.failure).toBeUndefined();
  expect(result.text).toContain('Before picture');
  expect(result.text).toContain('After picture');
  expect(result.text).not.toContain('base64');
});

for (const [name, ns] of Object.entries({ transitional, strict })) {
  test(`uses ${name} presentation order and position, skipping blank and unreferenced slides`, async ({ page }) => {
    expect(await extract(page, deck(ns))).toEqual({ text: '[Slide 1]\nIntroduction\n\n[Slide 3]\nConclusion', failure: undefined });
  });
}

test('fails clearly when a referenced slide part is missing', async ({ page }) => {
  const entries = deck();
  entries['ppt/_rels/presentation.xml.rels'] = entries['ppt/_rels/presentation.xml.rels'].replace('slide17.xml', 'slide97.xml');
  expect(await extract(page, entries)).toEqual({ text: undefined, failure: 'ATTACHMENT_TYPE' });
});

test('keeps spreadsheet extraction unchanged', async ({ page }) => {
  expect(await extract(page, { 'xl/worksheets/sheet5.xml': '<worksheet><row><c r="A1"><v>17</v></c></row></worksheet>' }, 'xlsx'))
    .toEqual({ text: '[Sheet 5]\nA1: 17', failure: undefined });
});

function workbook(ns = transitional) {
  const main = ns.main.replace('presentationml','spreadsheetml');
  const sheet = (value: string) => `<worksheet xmlns="${main}"><sheetData><row r="1">${value}</row></sheetData></worksheet>`;
  const rel = (id: string, target: string, type = 'worksheet') =>
    `<Relationship Id="${id}" Type="${ns.relationships}/${type}" Target="${target}"/>`;
  return {
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${ns.relationships}"><sheets><sheet name="成绩" r:id="later"/><sheet name="Private" state="veryHidden" r:id="hidden"/><sheet name="Notes" r:id="first"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageNs}">${rel('first','/xl/worksheets/sheet1.xml')}${rel('hidden','worksheets/sheet2.xml')}${rel('later','./worksheets/sheet8.xml')}${rel('text','strings.xml','sharedStrings')}</Relationships>`,
    'xl/strings.xml': `<sst xmlns="${main}"><si><r><t>Stu</t></r><r><t>dent</t></r><rPh sb="0" eb="1"><t>phonetic</t></rPh></si></sst>`,
    'xl/worksheets/sheet8.xml': sheet('<c r="A1" t="s"><v>0</v></c><c r="B1" t="b"><v>0</v></c><c r="C1"><f>SUM(C2:C6)</f></c>'),
    'xl/worksheets/sheet1.xml': sheet('<c r="B1" t="inlineStr"><is><t>Visible</t></is></c>'),
    'xl/worksheets/sheet2.xml': sheet('<c r="A1"><v>Hidden</v></c>'),
    'xl/worksheets/sheet3.xml': sheet('<c r="A1"><v>Unreferenced</v></c>'),
  };
}

for (const [name,ns] of Object.entries({transitional,strict})) {
  test(`reads ${name} workbook positions, names, references and uncached formulas`, async ({page}) => {
    const result = await extract(page, workbook(ns), 'xlsx');
    expect(result.text).toBe('[Sheet 1 · 成绩]\nA1: Student\tB1: FALSE\tC1: =SUM(C2:C6)\n\n[Sheet 3 · Notes]\nB1: Visible');
  });
}

test('never forwards a partial workbook when a requested worksheet or shared string is missing', async ({page}) => {
  const entries = workbook();
  for (const target of ['worksheets/missing.xml','https://example.invalid/other.xml','../../outside.xml']) {
    const path = 'xl/_rels/workbook.xml.rels';
    const result = await extract(page,{...entries,[path]:entries[path].replace('./worksheets/sheet8.xml',target)},'xlsm');
    expect(result).toEqual({ text:undefined, failure:'ATTACHMENT_TYPE' });
  }
  const sheet = 'xl/worksheets/sheet8.xml';
  expect((await extract(page,{...entries,[sheet]:entries[sheet].replace('<v>0','<v>12')},'xlsx')).failure).toBe('ATTACHMENT_TYPE');
});
