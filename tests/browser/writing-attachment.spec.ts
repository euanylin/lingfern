import { expect, test, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';
import { Document, ExternalHyperlink, Header, ImageRun, Packer, Paragraph, TextRun } from 'docx';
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

async function extract(page: Page, entries: Record<string, string | Uint8Array>, extension = 'pptx') {
  const bytes = zipSync(Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, typeof text === 'string' ? strToU8(text) : text])));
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

test('Office attachments keep link labels and leave their targets in the local document', async ({ page }) => {
  const url = 'https://example.org/reference?invite=private-id';
  const address = 'mailto:private@example.org';
  const visible = 'https://example.org/visible';
  const docx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children: [
    new TextRun('See '), new ExternalHyperlink({ link: url, children: [new TextRun({ text: 'source', bold: true })] }),
    new TextRun(' or '), new ExternalHyperlink({ link: address, children: [new TextRun('contact')] }),
    new TextRun(' ' + visible),
  ] })] }] }));
  const ns = 'urn:oasis:names:tc:opendocument:xmlns:';
  const content = `<office:document-content xmlns:office="${ns}office:1.0" xmlns:text="${ns}text:1.0" xmlns:xlink="http://www.w3.org/1999/xlink">
    <office:body><office:text><text:p>See <text:a xlink:href="${url}">source</text:a> or <text:a xlink:href="${address}">contact</text:a> ${visible}</text:p></office:text></office:body>
  </office:document-content>`;
  const odt = zipSync({ 'content.xml': strToU8(content) });
  for (const [name, bytes] of [['notes.docx', docx], ['notes.odt', odt]] as const) {
    const result = await page.evaluate(async ({ name, data }) => {
      const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
      const { importDocument } = await import('/src/app/writing/formats.ts' as string);
      const file = new File([new Uint8Array(data)], name);
      const { items, failure } = await addAttachments([], [file]);
      return { failure, local: await importDocument(file), plain: providerAttachments(items, false), styled: providerAttachments(items, true) };
    }, { name, data: Array.from(bytes) });
    expect(result.failure).toBeUndefined();
    expect(result.local).toContain(url);
    expect(result.local).toContain(address);
    for (const sent of [result.plain, result.styled]) {
      expect(sent[0].text).toContain('source');
      expect(sent[0].text).toContain('contact');
      expect(sent[0].text.replaceAll('&#58;', ':')).toContain(visible);
      expect.soft(JSON.stringify(sent), name).not.toMatch(/private-id|private@example\.org|mailto:/);
    }
  }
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

for (const mode of ['interrupted', 'unavailable']) test(`binary Word reader retries only its module when ${mode}`, async ({ page }) => {
  const bytes = await Packer.toBuffer(new Document({ sections: [{
    headers: { default: new Header({ children: [new Paragraph('Private heading')] }) },
    children: [new Paragraph('Body text')],
  }] }));
  let requests = 0;
  await page.route('**/src/app/writing/importLegacyWord.ts*', route => {
    requests++;
    return mode === 'unavailable' ? route.fulfill({ status: 503 }) : requests === 1 ? route.abort() : route.continue();
  });
  const result = await page.evaluate(async data => {
    const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const file = new File([new Uint8Array(data)], 'sample.doc');
    let reads = 0;
    const read = file.arrayBuffer.bind(file);
    file.arrayBuffer = () => { reads++; return read(); };
    const { items, failure } = await addAttachments([], [file]);
    return { reads, failure, sent: providerAttachments(items, false) };
  }, Array.from(legacyWord(new Uint8Array(bytes))));
  expect(requests).toBe(2);
  expect(result.reads).toBe(1);
  if (mode === 'unavailable') {
    expect(result.failure).toBe('ATTACHMENT_LOAD');
    expect(result.sent).toEqual([]);
  } else {
    expect(result.failure).toBeUndefined();
    expect(result.sent).toEqual([{ kind: 'text', name: 'sample.doc', text: 'Body text', mime: 'text/plain' }]);
  }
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

test('a Markdown-only Writing export shares its body without folder names or embedded images', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { portableDocumentJson } = await import('/src/app/writing/formats.ts' as string);
    const draft = { title: 'Local title', folder: 'Private folder', markdown: 'Text ![map](data:image/bmp;base64,QUJD)' };
    const raw = JSON.stringify({ title: 'Metadata', folder: 'Normal', markdown: 'JSON source', count: 1 });
    const { items, failure } = await addAttachments([], [
      new File([portableDocumentJson(draft)], 'draft.json', { type: 'application/json' }),
      new File([raw], 'data.json'),
      new File(['Diagram <img src="data:image/svg+xml; charset=utf-8,%3Csvg%2F%3E">'], 'diagram.md'),
    ]);
    return { sent: providerAttachments(items, false), raw, failure };
  });
  expect(result.failure).toBeUndefined();
  expect(result.sent).toMatchObject([
    { text: 'Text ![map](lingfern-image:1)' }, { text: result.raw }, { text: 'Diagram <img src="lingfern-image:1">' },
  ]);
});

test('a Writing backup exposes only live draft titles and text, never revisions, trash or extensions',async({page})=>{
  const result = await page.evaluate(async()=>{
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const doc={title:'Draft',markdown:'Visible text',docx:'QUJD',originalDocx:'REVG',folder:'Personal',deleted:false,
      id:crypto.randomUUID(),revision:crypto.randomUUID(),updatedAt:new Date().toISOString()};
    const deletedCopy = { ...doc, id: crypto.randomUUID(), title: 'Notes [deleted sync version ' + doc.revision.slice(0, 8) + ']', markdown: 'Deleted on another device' };
    const backup={product:'Lingfern',kind:'writing',version:1,documents:[doc,{...doc,deleted:true,markdown:'Hidden'},deletedCopy],
      versions:[{...doc,markdown:'Prior version'}],extensions:[{id:crypto.randomUUID(),name:'Example',kind:'rule',
        description:'test',content:'Private instructions',enabled:false,files:[]}]};
    const {items,failure}=await addAttachments([],[new File([JSON.stringify(backup)],'backup.json')]);
    return {text:items[0]?.text,failure};
  });
  expect(result).toEqual({text:JSON.stringify({title:'Draft',markdown:'Visible text'}),failure:undefined});
});

test('the attachment limit counts the separator between exported drafts', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { writingAttachmentTextLimit: limit } = await import('/src/shared/writing.ts' as string);
    const draft = (markdown: string) => ({
      title: 'Draft', markdown, folder: '', deleted: false,
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString(),
    });
    const overhead = 2 * JSON.stringify({ title: 'Draft', markdown: '' }).length + 1;
    const first = draft('x'.repeat(limit - overhead - 1));
    const read = async (last: string) => {
      const backup = { product: 'Lingfern', kind: 'writing', version: 1, documents: [first, draft(last)], versions: [] };
      const { items, failure } = await addAttachments([], [new File([JSON.stringify(backup)], 'backup.json')]);
      return { count: items.length, failure, fits: items[0]?.text.length === limit };
    };
    return [await read('y'), await read('yz')];
  });
  expect(result).toEqual([
    { count: 1, failure: undefined, fits: true },
    { count: 0, failure: 'ATTACHMENT_SIZE', fits: false },
  ]);
});

test('renamed and truncated Writing exports cannot send private fields as plain text', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { addAttachments, providerAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { portableDocumentJson } = await import('/src/app/writing/formats.ts' as string);
    const doc = { title: 'Draft', folder: 'Private', markdown: 'Current', deleted: false,
      id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    const backup = JSON.stringify({ product: 'Lingfern', kind: 'writing', version: 1,
      documents: [doc, { ...doc, markdown: 'Trash', deleted: true }], versions: [{ ...doc, markdown: 'Prior' }] });
    const output = [];
    for (const source of [portableDocumentJson(doc), backup]) {
      for (const [name, type] of [['notes.txt', 'text/plain'], ['notes', 'application/json; charset=utf-8'], ['notes.md', 'text/markdown']]) {
        const { items, failure } = await addAttachments([], [new File([source], name, { type })]);
        output.push({ text: providerAttachments(items, false)[0]?.text, failure });
      }
      for (const damaged of [source.slice(0, -1), source.slice(1), '!' + source]) {
        const { items, failure } = await addAttachments([], [new File([damaged], 'data.json')]);
        output.push({ text: providerAttachments(items, true)[0]?.text, failure });
      }
    }
    return output;
  });
  const rejected = { text: undefined, failure: 'ATTACHMENT_TYPE' };
  expect(results).toEqual(['Current', JSON.stringify({ title: 'Draft', markdown: 'Current' })].flatMap(text => [
    ...Array(3).fill({ text, failure: undefined }), rejected, rejected, rejected,
  ]));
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

test('ODT attachments omit changes, annotations, hidden text, note bodies and image metadata', async ({ page }) => {
  const base = 'urn:oasis:names:tc:opendocument:xmlns:';
  const ns = `xmlns:office="${base}office:1.0" xmlns:style="${base}style:1.0" xmlns:text="${base}text:1.0"
    xmlns:svg="${base}svg-compatible:1.0" xmlns:draw="${base}drawing:1.0" xmlns:xlink="http://www.w3.org/1999/xlink"
    xmlns:dc="http://purl.org/dc/elements/1.1/"`;
  const styles = `<office:document-styles ${ns}><office:styles>
    <style:style style:name="Hidden" style:family="text"><style:text-properties text:display="none"/></style:style>
    <style:style style:name="Private" style:family="paragraph"><style:text-properties text:display="none"/></style:style>
  </office:styles></office:document-styles>`;
  const content = `<office:document-content ${ns}><office:automatic-styles>
    <style:style style:name="T1" style:family="text" style:parent-style-name="Hidden"/>
    <style:style style:name="Private" style:family="text"/>
  </office:automatic-styles><office:body><office:text>
    <text:tracked-changes><text:changed-region text:id="ct1"><text:deletion><office:change-info><dc:creator>Former author</dc:creator></office:change-info><text:p>Deleted</text:p></text:deletion></text:changed-region></text:tracked-changes>
    <text:section text:display="none"><text:p>Secret section</text:p></text:section>
    <text:p text:style-name="Private">Secret paragraph</text:p>
    <text:p><text:hidden-paragraph text:is-hidden="true"/>Conditional paragraph</text:p>
    <text:p><text:span text:style-name="Private">Visible</text:span><text:change text:change-id="ct1"/><text:span text:style-name="T1">Secret span</text:span><text:hidden-text text:is-hidden="true">Conditional text</text:hidden-text><text:variable-set text:display="none">Variable</text:variable-set><office:annotation><dc:creator>Reviewer</dc:creator><text:p>Comment</text:p><text:p><text:hidden-paragraph text:is-hidden="true"/>Secret</text:p></office:annotation><draw:frame><draw:image xlink:href="Pictures/map.gif"/><svg:title>Title</svg:title><svg:desc>Map description</svg:desc></draw:frame> <text:note text:note-class="footnote"><text:note-citation>1</text:note-citation><text:note-body><text:p>Local note</text:p></text:note-body></text:note>.</text:p>
  </office:text></office:body></office:document-content>`;
  const bytes = zipSync({ 'styles.xml': strToU8(styles), 'content.xml': strToU8(content),
    'Pictures/map.gif': Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64') });
  const result = await page.evaluate(async data => {
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { importOffice } = await import('/src/app/writing/officeImport.ts' as string);
    const bytes = new Uint8Array(data);
    const { items, failure } = await addAttachments([], [new File([bytes], 'draft.odt')]);
    return { failure, sent: items[0]?.text, local: await importOffice(bytes, 'odt') };
  }, Array.from(bytes));
  expect(result.failure).toBeUndefined();
  expect(result.sent).toBe('Visible 1.');
  expect(result.local).toContain('Local note');
  expect(result.local).toContain('alt="Map description"');
  expect(result.local.match(/Map description/g)).toHaveLength(1);
  expect(result.local).not.toMatch(/Former author|Deleted|Secret|Conditional|Variable|Reviewer|Comment|Title/);
});

test('ODT attachments honor hidden defaults and explicit paragraph and run overrides', async ({ page }) => {
  const base = 'urn:oasis:names:tc:opendocument:xmlns:';
  const ns = `xmlns:office="${base}office:1.0" xmlns:style="${base}style:1.0" xmlns:text="${base}text:1.0" xmlns:fo="${base}xsl-fo-compatible:1.0"`;
  const styles = `<office:document-styles ${ns}><office:styles>
    <style:default-style style:family="paragraph"><style:text-properties text:display="none" fo:font-weight="bold"/></style:default-style>
    <style:style style:name="Public" style:family="paragraph"><style:text-properties text:display="true"/></style:style>
    <style:style style:name="Show" style:family="text"><style:text-properties text:display="true" fo:font-weight="normal"/></style:style>
  </office:styles></office:document-styles>`;
  const content = `<office:document-content ${ns}><office:automatic-styles>
    <style:style style:name="Inherited" style:family="paragraph"/>
    <style:style style:name="Visible" style:family="paragraph" style:parent-style-name="Public"/>
  </office:automatic-styles><office:body><office:text>
    <text:p>Secret by default</text:p>
    <text:p text:style-name="Inherited">Secret by inheritance</text:p>
    <text:p text:style-name="Visible"><text:span>Public paragraph</text:span></text:p>
    <text:p>Private<text:span text:style-name="Show">Public run</text:span>Private</text:p>
    <text:section text:display="none"><text:p text:style-name="Public">Secret section</text:p></text:section>
  </office:text></office:body></office:document-content>`;
  expect(await extract(page, { 'content.xml': content, 'styles.xml': styles }, 'odt'))
    .toEqual({ text: '**Public paragraph**\n\nPublic run', failure: undefined });
});

for (const [name, ns] of Object.entries({ transitional, strict })) {
  test(`uses ${name} presentation order and position, skipping blank and unreferenced slides`, async ({ page }) => {
    expect(await extract(page, deck(ns))).toEqual({ text: '[Slide 1]\nIntroduction\n\n[Slide 3]\nConclusion', failure: undefined });
  });

  test(`reads one ${name} presentation compatibility branch per shape`, async ({ page }) => {
    const entries = deck(ns), first = 'ppt/slides/slide17.xml';
    const shape = (text: string) => `<p:sp><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
    const group = (requires: string, text: string, fallback: string) =>
      `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:v="urn:synthetic">
        <mc:Choice Requires="${requires}">${shape(text)}</mc:Choice><mc:Fallback>${shape(fallback)}</mc:Fallback>
      </mc:AlternateContent>`;
    entries[first] = entries[first].replace('</p:spTree>', group('a', 'Current', 'Unused') + group('a v', 'Unsupported', 'Fallback') + '</p:spTree>');
    expect(await extract(page, entries, ns === strict ? 'pptm' : 'pptx'))
      .toEqual({ text: '[Slide 1]\nIntroduction\nCurrent\nFallback\n\n[Slide 3]\nConclusion', failure: undefined });
  });

  test(`keeps ${name} slide breaks and fields without hidden slides, groups or shapes`, async ({ page }) => {
    const entries = deck(ns);
    const first = 'ppt/slides/slide17.xml', second = 'ppt/slides/slide80.xml';
    const shape = '<p:txBody><a:p><a:r><a:t>Private</a:t></a:r></a:p></p:txBody>';
    entries[first] = entries[first].replace('Introduction</a:t></a:r>', 'First</a:t></a:r><a:br/><a:fld><a:t>Second</a:t></a:fld>')
      .replace('</p:spTree>', `<p:sp><p:nvSpPr><p:cNvPr hidden="1"/></p:nvSpPr>${shape}</p:sp>
        <p:grpSp><p:nvGrpSpPr><p:cNvPr hidden="true"/></p:nvGrpSpPr><p:sp>${shape}</p:sp></p:grpSp>
        <p:extLst><p:ext uri="custom">${shape}</p:ext></p:extLst></p:spTree>`);
    entries[second] = entries[second].replace('<p:sld ', `<p:sld show="${ns === strict ? 'false' : '0'}" `)
      .replace('<a:t></a:t>', '<a:t>Private slide</a:t>');
    expect(await extract(page, entries, ns === strict ? 'pptm' : 'pptx'))
      .toEqual({ text: '[Slide 1]\nFirst\nSecond\n\n[Slide 3]\nConclusion', failure: undefined });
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

  test(`keeps zero-size and default-hidden ${name} cells out of chat attachments`, async ({ page }) => {
    const entries = workbook(ns), sheet = 'xl/worksheets/sheet8.xml';
    entries[sheet] = entries[sheet]
      .replace('<sheetData>', '<sheetFormatPr defaultRowHeight="15" zeroHeight="1"/><cols><col min="2" max="2" width="0.00"/></cols><sheetData>')
      .replace('</sheetData>', `<row hidden="0" r="2"><c r="A2"><v>Visible</v></c><c r="B2"><v>Private</v></c></row>
        <row ht="0" hidden="0"><c r="A3"><v>Private</v></c></row>
        <row hidden=" true "><c r="A4"><v>Private</v></c></row></sheetData>`);
    expect(await extract(page, entries, ns === strict ? 'xlsm' : 'xlsx'))
      .toEqual({ text: '[Sheet 1 · 成绩]\nA2: Visible\n\n[Sheet 3 · Notes]\nB1: Visible', failure: undefined });
  });

  test(`skips ${name} hidden rows and column ranges before resolving shared strings`, async ({ page }) => {
    const entries = workbook(ns), sheet = 'xl/worksheets/sheet8.xml';
    entries[sheet] = entries[sheet]
      .replace('<sheetData>', '<cols><col min="2" max="2" hidden="1"/><col min="27" max="28" hidden="true"/></cols><sheetData>')
      .replace('</sheetData>', `<row hidden="true"><c r="A2" t="s"><v>99</v></c></row>
        <row><c/><c t="inlineStr"><is><t>Private</t></is></c><c><v>42</v></c>
          <c r="AA3"><v>Private</v></c><c><v>Private</v></c><c r="AC3"><v>7</v></c></row>
        </sheetData><extLst><ext uri="custom"><row><c><v>Private</v></c></row></ext></extLst>`);
    expect(await extract(page, entries, ns === strict ? 'xlsm' : 'xlsx'))
      .toEqual({ text: '[Sheet 1 · 成绩]\nA1: Student\tC1: =SUM(C2:C6)\n42\tAC3: 7\n\n[Sheet 3 · Notes]\nB1: Visible', failure: undefined });
  });
}

test('uses Office media types for extensionless slide and sheet attachments', async ({ page }) => {
  const pack = (entries: Record<string, string>) => Array.from(zipSync(
    Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, strToU8(text)]))));
  const text = await page.evaluate(async ([slides, sheet]) => {
    const { addAttachments } = await import('/src/app/writing/attachments.ts' as string);
    const { items } = await addAttachments([], [
      new File([new Uint8Array(slides)], 'Slides', { type: 'application/vnd.ms-powerpoint.presentation.macroEnabled.12' }),
      new File([new Uint8Array(sheet)], 'Sheet', { type: 'application/vnd.ms-excel.sheet.macroEnabled.12' }),
    ]);
    return items.map((item: { text: string }) => item.text);
  }, [pack(deck()), pack(workbook())]);
  expect(text).toEqual(['[Slide 1]\nIntroduction\n\n[Slide 3]\nConclusion',
    '[Sheet 1 · 成绩]\nA1: Student\tB1: FALSE\tC1: =SUM(C2:C6)\n\n[Sheet 3 · Notes]\nB1: Visible']);
});

test('reads UTF-16 Office attachment parts while excluding hidden rows and slides', async ({ page }) => {
  const utf16 = (xml: string, bigEndian: boolean) => {
    const data = Buffer.from('\uFEFF<?xml version="1.0" encoding="UTF-16"?>' + xml, 'utf16le');
    return bigEndian ? data.swap16() : data;
  };
  for (const bigEndian of [false, true]) {
    const book = workbook(), sheet = 'xl/worksheets/sheet1.xml';
    const cells = book[sheet].replace('Visible', '正文🍃').replace('</sheetData>',
      '<row hidden="1"><c r="A2"><v>Hidden</v></c></row></sheetData>');
    expect(await extract(page, { ...book, [sheet]: utf16(cells, bigEndian) }, 'xlsx'))
      .toEqual({ text: '[Sheet 1 · 成绩]\nA1: Student\tB1: FALSE\tC1: =SUM(C2:C6)\n\n[Sheet 3 · Notes]\nB1: 正文🍃', failure: undefined });
    const slides = deck(), part = 'ppt/slides/slide2.xml';
    expect(await extract(page, { ...slides, [part]: utf16(slides[part].replace('<p:sld ', '<p:sld show="0" '), bigEndian) }))
      .toEqual({ text: '[Slide 1]\nIntroduction', failure: undefined });
  }
});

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
