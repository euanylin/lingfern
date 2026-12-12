import { expect, test, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';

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
