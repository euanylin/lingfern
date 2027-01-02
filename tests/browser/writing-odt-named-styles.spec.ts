import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strToU8, zipSync } from 'fflate';

test.use({ serviceWorkers: 'block' });

const office = 'urn:oasis:names:tc:opendocument:xmlns:';
const namespaces = `xmlns:office="${office}office:1.0" xmlns:text="${office}text:1.0" xmlns:style="${office}style:1.0" xmlns:fo="${office}xsl-fo-compatible:1.0" office:version="1.3"`;
const mimetype = 'application/vnd.oasis.opendocument.text';

function namedStyleFixture() {
  // Named character styles are stored separately from the automatic styles in content.xml.
  const styles = `<office:document-styles ${namespaces}>
    <office:styles>
      <style:style style:name="Emphasis" style:family="text"><style:text-properties fo:font-style="italic"/></style:style>
      <style:style style:name="Lead" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
      <style:style style:name="Intro" style:family="paragraph"><style:text-properties fo:font-weight="bold" fo:font-style="italic"/></style:style>
    </office:styles>
  </office:document-styles>`;
  const content = `<office:document-content ${namespaces}>
    <office:automatic-styles>
      <style:style style:name="T1" style:family="text" style:parent-style-name="Lead"><style:text-properties fo:font-style="italic"/></style:style>
      <style:style style:name="T2" style:family="text" style:parent-style-name="Lead"><style:text-properties fo:font-weight="normal"/></style:style>
    </office:automatic-styles>
    <office:body><office:text>
      <text:p>正文 <text:span text:style-name="T1">有重点</text:span> et <text:span text:style-name="Emphasis">Résumé</text:span> / <text:span text:style-name="T2">обычный текст</text:span>.</text:p>
      <text:p><text:span text:style-name="T1">Bold edges <text:span text:style-name="T2">inner reset</text:span> bold again</text:span></text:p>
      <text:p text:style-name="Intro">Default <text:span text:style-name="T2">Override</text:span></text:p>
      <text:p>补充资料</text:p>
    </office:text></office:body>
  </office:document-content>`;
  const manifest = `<manifest:manifest xmlns:manifest="${office}manifest:1.0" manifest:version="1.3">
    <manifest:file-entry manifest:full-path="/" manifest:media-type="${mimetype}"/>
    <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
    <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
  </manifest:manifest>`;
  return Buffer.from(zipSync({
    mimetype: [strToU8(mimetype), { level: 0 }], 'content.xml': strToU8(content),
    'styles.xml': strToU8(styles), 'META-INF/manifest.xml': strToU8(manifest),
  }));
}

async function openOdt(page: Page, name: string, buffer: Buffer) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true })
    .setInputFiles({ name, mimeType: mimetype, buffer });
  await expect(page.locator('.writing-filename')).toHaveValue(name.replace(/\.odt$/, ''));
}

async function expectCharacterStyles(page: Page) {
  const editor = page.locator('#root .docx-pages');
  for (const [text, bold, italic] of [
    ['有重点', true, true], ['Résumé', false, true], ['обычный текст', false, false],
    ['inner reset', false, true], ['Bold edges', true, true], ['bold again', true, true],
    ['Default', true, true], ['Override', false, true],
  ] as const) {
    await expect(editor).toContainText(text);
    for (const word of text.split(' ')) {
      const run = editor.locator('.layout-run-text').filter({ hasText: new RegExp('^' + word) }).first();
      await expect(run).toHaveCSS('font-weight', bold ? '700' : '400');
      await expect(run).toHaveCSS('font-style', italic ? 'italic' : 'normal');
    }
  }
}

test('Strict Word exports and print retain list restarts and explicit typography', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { officePackage } = await import('/src/app/writing/officeImport.ts' as string);
    const { formattedWordBody } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const root = document.createElement('div');
    root.innerHTML = '<ol start="4"><li>First</li><li>Next</li></ol><ol start="8"><li>Again</li></ol>';
    const bytes = new Uint8Array(await (await exportOffice(root, 'docx', 'Strict')).arrayBuffer());
    const files: Record<string, Uint8Array> = officePackage(bytes);
    const main = 'word/document.xml', decoder = new TextDecoder(), encoder = new TextEncoder();
    const xml = decoder.decode(files[main]).replace('<w:r>', '<w:r><w:rPr><w:rFonts w:ascii="Aptos"/><w:sz w:val="28"/></w:rPr>');
    files[main] = encoder.encode(xml);
    const expected = await formattedWordBody(files);
    for (const [name, data] of Object.entries(files)) {
      if (!/\.(xml|rels)$/.test(name)) continue;
      files[name] = encoder.encode(decoder.decode(data).replace(/http:\/\/schemas.openxmlformats.org\/(wordprocessingml|officeDocument|drawingml)\/2006\//g,
        'http://purl.oclc.org/ooxml/$1/'));
    }
    const original = decoder.decode(files[main]);
    const html = (await formattedWordBody(files)).innerHTML;
    const print = (await formattedWordBody(files, true)).innerHTML;
    return { expected: expected.innerHTML, html, print, untouched: decoder.decode(files[main]) === original };
  });
  expect(result.expected).toContain('Aptos');
  expect(result.expected).toContain('14pt');
  expect(result.expected).toContain('start="8"');
  expect(result.html).toBe(result.expected);
  expect(result.print).toBe(result.expected);
  expect(result.untouched).toBe(true);
});

test('Word list boundaries and signed numbers survive RTF and ODT export', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { importOffice, officePackage } = await import('/src/app/writing/officeImport.ts' as string);
    const { formattedWordBody } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { rtfToMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const root = document.createElement('div');
    root.innerHTML = '<ol start="4"><li><p>Parent</p><ol><li>Child</li></ol><p>After</p></li><li>Next</li></ol>'
      + '<ul><li><p>One <strong>bold</strong></p><ul><li>Two</li></ul></li><li><p>Three</p><p>More</p></li></ul>'
      + '<ol start="-2"><li><p>First</p></li><li><p>Second</p></li></ol>';
    const word = new Uint8Array(await (await exportOffice(root, 'docx', 'Items')).arrayBuffer());
    const body = await formattedWordBody(officePackage(word));
    const rtf = await (await exportOffice(body, 'rtf', 'Items')).text();
    const odt = new Uint8Array(await (await exportOffice(body, 'odt', 'Items')).arrayBuffer());
    return { text: rtfToMarkdown(rtf, true), html: await importOffice(odt, 'odt') };
  });
  expect(result.text).toBe(['4. Parent', '1. Child', 'After', '5. Next', '• One bold', '• Two', '• Three', 'More',
    '-2. First', '-1. Second'].join('\n\n'));
  expect(result.html).toContain('<ol start="4">');
  expect(result.html).toContain('<p>-2. First</p><p>-1. Second</p>');
});

test('Word and ODT table cells keep lists and paragraphs as separate blocks', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { officePackage } = await import('/src/app/writing/officeImport.ts' as string);
    const root = document.createElement('div');
    root.innerHTML = '<table><tr><td><ul><li>One</li><li>Two</li></ul></td>'
      + '<td><p>Three</p><p>Four</p></td><td>Before <em>list</em><ol><li>Later</li></ol>After</td></tr></table>';
    const parts = async (type: string, name: string) => {
      const file = await exportOffice(root, type, 'Cells');
      const bytes = officePackage(new Uint8Array(await file.arrayBuffer()))[name];
      return new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
    };
    const word = await parts('docx', 'word/document.xml');
    const odt = await parts('odt', 'content.xml');
    const cells = (doc: Document, name: string) => [...doc.getElementsByTagNameNS('*', name)];
    return {
      paragraphs: cells(word, 'tc').map(cell => [...cell.children].filter(el => el.localName === 'p').map(el => el.textContent)),
      numbered: cells(word, 'numPr').length,
      blocks: cells(odt, 'table-cell').map(cell => [...cell.children].map(el => el.localName)),
    };
  });
  expect(result.blocks).toEqual([['list'], ['p', 'p'], ['p', 'list', 'p']]);
  expect(result.paragraphs).toEqual([['One', 'Two'], ['Three', 'Four'], ['Before list', 'Later', 'After']]);
  expect(result.numbered).toBe(3);
});

test('ODT emits a nested list image once and keeps formula paragraphs and scene breaks in ODT and RTF', async ({page}) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { importOffice, officePackage } = await import('/src/app/writing/officeImport.ts' as string);
    const { renderMarkdown, rtfToMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const root = document.createElement('div');
    root.innerHTML = renderMarkdown('Before $a$.\n\n$$\nx^2\n$$\n\n---\n\nAfter');
    const odt = new Uint8Array(await (await exportOffice(root, 'odt', 'Formula')).arrayBuffer());
    const rtf = await (await exportOffice(root, 'rtf', 'Formula')).text();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    root.innerHTML = '<ul><li><p>Item</p>'.repeat(9) + '<img src="' + canvas.toDataURL() + '">' + '</li></ul>'.repeat(9);
    const list = new Uint8Array(await (await exportOffice(root, 'odt', 'List')).arrayBuffer());
    root.innerHTML = await importOffice(list, 'odt');
    return {
      odt: await importOffice(odt, 'odt'), rtf: rtfToMarkdown(rtf, true),
      pictures: Object.keys(officePackage(list)).filter(name => name.startsWith('Pictures/')).length,
      items: root.querySelectorAll('li').length, images: root.querySelectorAll('img').length,
    };
  });
  expect(result).toEqual({ odt: '<p>Before a.</p><p>x^2</p><p>* * *</p><p>After</p>', rtf: 'Before a.\n\nx^2\n\n* * *\n\nAfter',
    pictures: 1, items: 9, images: 1 });
});

test('keeps original DOCX pictures and scales only oversized ODT and RTF pictures', async ({ page }) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { formattedWordBody } = await import('/src/app/writing/wordRoundTrip.ts' as string);
    const { importOffice, officePackage } = await import('/src/app/writing/officeImport.ts' as string);
    const { rtfToMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { encodeBase64 } = await import('/src/shared/base64.ts' as string);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 800;
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(canvas.width, canvas.height);
    let seed = 1;
    // Noisy pixels stay over the per-picture limit even after the first resize.
    for (let i = 0; i < pixels.data.length; i++) pixels.data[i] = (seed = Math.imul(1664525, seed) + 1013904223) >>> 24;
    context.putImageData(pixels, 0, 0);
    const png = canvas.toDataURL();
    const largeJpeg = canvas.toDataURL('image/jpeg', 1);
    canvas.width = canvas.height = 2;
    const jpeg = canvas.toDataURL('image/jpeg');
    const root = document.createElement('div');
    const sources = [png, jpeg, largeJpeg];
    root.innerHTML = '<p>Before</p>' + sources.map(url => '<img src="' + url + '">').join('') + '<p>After</p>';
    const docx = officePackage(new Uint8Array(await (await exportOffice(root, 'docx', 'Pictures')).arrayBuffer()));
    const originals = Object.entries(docx as Record<string, Uint8Array>).filter(([name]) => name.startsWith('word/media/'))
      .map(([, data]) => encodeBase64(data));
    const body = await formattedWordBody(docx);
    const odt = new Uint8Array(await (await exportOffice(body, 'odt', 'Pictures')).arrayBuffer());
    const rtf = await (await exportOffice(body, 'rtf', 'Pictures')).text();
    const pictures = officePackage(odt);
    const scaled = pictures['Pictures/image-1.png'];
    const image = new Image();
    image.src = 'data:image/png;base64,' + encodeBase64(scaled);
    await image.decode();
    const resizedJpeg = pictures['Pictures/image-3.jpg'];
    const expected = [image.src, jpeg, 'data:image/jpeg;base64,' + encodeBase64(resizedJpeg), 'Before', 'After'];
    const html = await importOffice(odt, 'odt');
    const markdown = rtfToMarkdown(rtf);
    root.innerHTML = ('<img src="' + jpeg + '">').repeat(348);
    let warnings = 0;
    const externalCopy = await exportOffice(root, 'odt', 'Many pictures', () => { warnings++; });
    return {
      warnings, downloaded: externalCopy.size > 0,
      sourceSize: Math.min(...[png, largeJpeg].map(url => atob(url.split(',')[1]).length)),
      originals: sources.every(url => originals.includes(url.split(',')[1])),
      size: Math.max(scaled.length, resizedJpeg.length), width: image.naturalWidth,
      odt: expected.every(value => html.includes(value)),
      rtf: expected.every(value => markdown.includes(value)),
    };
  });
  expect(result.warnings).toBe(1);
  expect(result.downloaded).toBe(true);
  expect(result.sourceSize).toBeGreaterThan(768_000);
  expect(result.originals).toBe(true);
  expect(result.size).toBeLessThanOrEqual(768_000);
  expect(result.width).toBeLessThan(600);
  expect(result.odt).toBe(true);
  expect(result.rtf).toBe(true);
});

test('preserves ODT spaces and tabs and keeps RTF rows, lists and quotes on their own lines', async ({page}) => {
  await page.goto('/writing');
  const result = await page.evaluate(async () => {
    const { exportOffice } = await import('/src/app/writing/officeExport.ts' as string);
    const { importDocument, rtfToMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { plainText } = await import('/src/app/writing/markdown.ts' as string);
    const root = document.createElement('div');
    root.innerHTML = '<p>\t  A    B<br>C</p><p>' + ' '.repeat(103) + 'é</p>';
    const odt = await exportOffice(root, 'odt', 'Spacing');
    const text = plainText(await importDocument(new File([odt], 'notes.odt')));
    root.innerHTML = '<ol start="3"><li><p>one</p></li><li><p>two</p><ul><li><p>three</p></li></ul></li></ol>'
      + '<blockquote><p>quote</p></blockquote><table><tr><th><p>A</p></th><th><p>B</p></th></tr>'
      + '<tr><td><p>1</p></td><td><p>2</p></td></tr></table><p><u>end</u> <s>here</s></p>';
    const rtf = await (await exportOffice(root, 'rtf', 'Rows')).text();
    return { text, rtf, rows: rtfToMarkdown(rtf, true) };
  });
  expect(result.text).toBe('\t  A    B\nC\n\n' + ' '.repeat(103) + 'é');
  expect(result.rtf).toContain('{\\ul end} {\\strike here}');
  expect(result.rows).toBe('3. one\n\n4. two\n\n• three\n\nquote\n\nA\tB\n\n1\t2\n\nend here');
});

test('keeps named and inherited ODT character styles when editing and reopening', async ({ page }, info) => {
  await page.goto('/writing');
  await openOdt(page, 'Named styles.odt', namedStyleFixture());
  await expectCharacterStyles(page);

  const editor = page.locator('#root .docx-pages');
  await editor.locator('.docx-paragraph-fragment').last().click();
  await editor.press('End');
  await page.keyboard.insertText(' 日本語と English');
  await editor.press('ControlOrMeta+s');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();

  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="odt"]').click();
  const download = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('styles.odt');
  await (await download).saveAs(path);
  await openOdt(page, 'Reopened.odt', await readFile(path));
  await expectCharacterStyles(page);
  await expect(editor.locator('.docx-paragraph-fragment').last()).toHaveText('补充资料 日本語と English');
});
