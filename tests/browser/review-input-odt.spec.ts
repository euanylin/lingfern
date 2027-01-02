import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

test('a wrapped phrase in Dictionary keeps its word boundaries and insertion point', async ({ page }) => {
  await page.goto('/library/dictionary');
  const query = page.getByRole('textbox', { name: '查询单词或短语' });
  await query.fill('ice\n\ncream');
  await expect(query).toHaveValue('ice cream');
  await query.evaluate(field => (field as HTMLTextAreaElement).setSelectionRange(4, 4));
  await page.keyboard.insertText('very\n\n');
  await expect(query).toHaveValue('ice very cream');
  await expect.poll(() => query.evaluate(field => (field as HTMLTextAreaElement).selectionStart)).toBe(9);
});

async function openFile(page: Page, name: string, buffer: Buffer) {
  await page.locator('#root .writing-file-trigger').click();
  const menu = page.getByRole('region', { name: '文件', exact: true });
  await menu.getByLabel('打开', { exact: true }).setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await expect(menu).toBeHidden();
}

// Verify the exported structure independently of the editor's paginated DOM.
async function exportedHtml(page: Page) {
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.locator('[role=option][data-value="html"]').click();
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const html = await readFile(await (await pending).path(), 'utf8');
  const preview = await page.context().newPage();
  await preview.setContent(html);
  return preview.locator('article');
}

test('ODT export and reopen preserve an ordered list starting at four', async ({ page }, info) => {
  await page.goto('http://127.0.0.1:8787/writing');
  await openFile(page, 'Numbering.md', Buffer.from('4. Fourth\n5. Fifth\n\nEnd.'));
  const draft = await exportedHtml(page);
  await expect(draft.locator('ol')).toHaveAttribute('start', '4');
  await page.locator('#root .writing-file-trigger').click();
  await page.getByRole('button', { name: '另存为', exact: true }).click();
  await page.getByRole('button', { name: /^另存为:/ }).click();
  await page.getByRole('listbox', { name: '另存为', exact: true }).locator('[role=option][data-value="odt"]').click();
  const pending = page.waitForEvent('download');
  await page.locator('.writing-file-menu').getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('Numbering.odt');
  await (await pending).saveAs(path);
  const file = await readFile(path);
  expect(strFromU8(unzipSync(file)['content.xml'])).toContain('<text:list-item text:start-value="4">');
  await openFile(page, 'Reopened.odt', file);
  await expect(page.locator('.writing-filename')).toHaveValue('Reopened');
  const reopened = await exportedHtml(page);
  await expect(reopened.locator('ol')).toHaveAttribute('start', '4');
  await expect(reopened.locator('ol > li')).toHaveText(['Fourth', 'Fifth']);
  await expect(reopened.locator(':scope > p')).toHaveText('End.');
});

test('ODT honors style-level numbering, inheritance, and bullets', async ({ page }) => {
  const ns = 'urn:oasis:names:tc:opendocument:xmlns:';
  const xml = `<office:document-content xmlns:office="${ns}office:1.0" xmlns:text="${ns}text:1.0" xmlns:style="${ns}style:1.0" office:version="1.3">
    <office:automatic-styles><text:list-style style:name="L">
      <text:list-level-style-number text:level="1" text:start-value="4" style:num-format="1"/>
      <text:list-level-style-number text:level="2" text:start-value="8" style:num-format="1"/>
      <text:list-level-style-bullet text:level="3" text:bullet-char="•"/>
    </text:list-style></office:automatic-styles>
    <office:body><office:text>
      <text:list text:style-name="L"><text:list-item><text:p>Fourth</text:p>
        <text:list><text:list-item><text:p>Eighth</text:p>
          <text:list><text:list-item><text:p>Bullet</text:p></text:list-item></text:list>
        </text:list-item></text:list>
      </text:list-item></text:list>
      <text:p>Separator</text:p>
      <text:list text:style-name="L"><text:list-item text:start-value="12"><text:p>Explicit restart</text:p></text:list-item></text:list>
    </office:text></office:body></office:document-content>`;
  await page.goto('http://127.0.0.1:8787/writing');
  await openFile(page, 'Styled.odt', Buffer.from(zipSync({ 'content.xml': strToU8(xml) })));
  const draft = await exportedHtml(page);
  await expect(draft.locator('ol[start="4"] > li > ol[start="8"] > li > ul > li')).toHaveText('Bullet');
  await expect(draft.locator('ol[start="12"] > li')).toHaveText('Explicit restart');
});

test('ODT imports named lists from styles.xml and prioritizes automatic styles', async ({ page }) => {
  const base = 'urn:oasis:names:tc:opendocument:xmlns:';
  const namespaces = `xmlns:office="${base}office:1.0" xmlns:text="${base}text:1.0" xmlns:style="${base}style:1.0" office:version="1.3"`;
  const numbering = (name: string, start: number) => `<text:list-style style:name="${name}"><text:list-level-style-number text:level="1" text:start-value="${start}" style:num-format="1"/></text:list-style>`;
  const named = `<office:document-styles ${namespaces}><office:styles>${numbering('SharedList', 4)}${numbering('Override', 3)}</office:styles></office:document-styles>`;
  const content = `<office:document-content ${namespaces}><office:automatic-styles>${numbering('Override', 9)}</office:automatic-styles><office:body><office:text>
    <text:list text:style-name="SharedList"><text:list-item><text:p>Fourth</text:p></text:list-item></text:list>
    <text:p>Separator</text:p>
    <text:list text:style-name="Override"><text:list-item><text:p>Ninth</text:p></text:list-item></text:list>
  </office:text></office:body></office:document-content>`;
  await page.goto('http://127.0.0.1:8787/writing');
  await openFile(page, 'Named numbering.odt', Buffer.from(zipSync({ 'content.xml': strToU8(content), 'styles.xml': strToU8(named) })));
  const draft = await exportedHtml(page);
  await expect(draft.locator('ol[start="4"] > li')).toHaveText('Fourth');
  await expect(draft.locator('ol[start="9"] > li')).toHaveText('Ninth');
});

test('ODT item restarts survive Markdown conversion and the Word editor', async ({ page }) => {
  const ns = 'urn:oasis:names:tc:opendocument:xmlns:';
  const content = `<office:document-content xmlns:office="${ns}office:1.0" xmlns:text="${ns}text:1.0" xmlns:style="${ns}style:1.0">
    <office:automatic-styles><text:list-style style:name="L">
      <text:list-level-style-number text:level="1" text:start-value="4" style:num-format="1"/>
    </text:list-style></office:automatic-styles>
    <office:body><office:text><text:list text:style-name="L">
      <text:list-item><text:p>Fourth</text:p></text:list-item>
      <text:list-item text:start-value="5"><text:p>Fifth</text:p></text:list-item>
      <text:list-item text:start-value="12"><text:p>Twelfth</text:p></text:list-item>
      <text:list-item><text:p>Thirteenth</text:p></text:list-item>
      <text:list-item text:start-value="1"><text:p>First</text:p></text:list-item>
    </text:list>
    <text:list text:style-name="L">
      <text:list-item text:start-value="1"><text:p>Outer</text:p><text:list>
        <text:list-item><text:p>Nested fourth</text:p></text:list-item>
        <text:list-item text:start-value="8"><text:p>Nested eighth</text:p></text:list-item>
      </text:list></text:list-item>
      <text:list-item><text:p>Last</text:p></text:list-item>
    </text:list>
    <text:list text:style-name="L">
      <text:list-item text:start-value="0"><text:p>Zero</text:p></text:list-item>
      <text:list-item text:start-value="1000000000"><text:p>Long</text:p></text:list-item>
    </text:list></office:text></office:body></office:document-content>`;
  await page.goto('/today');
  const result = await page.evaluate(async data => {
    const { importDocument, renderMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const { openDocument } = await import('/src/app/writing/wordDocument.ts' as string);
    const { importOffice } = await import('/src/app/writing/officeImport.ts' as string);
    const read = (html: string) => {
      const root = document.createElement('article');
      root.innerHTML = html;
      return [...root.children].filter(block => block.textContent?.trim()).map(block => block instanceof HTMLOListElement
        ? [block.start, ...[...block.children].map(item => item.textContent)] : block.textContent);
    };
    const markdown = await importDocument(new File([new Uint8Array(data)], 'Restart.odt'));
    const { bytes } = await openDocument({ title: 'Restart', markdown });
    return [read(renderMarkdown(markdown)), read(await importOffice(bytes, 'docx'))];
  }, Array.from(zipSync({ 'content.xml': strToU8(content) })));
  const expected = [[4, 'Fourth', 'Fifth'], [12, 'Twelfth', 'Thirteenth'], [1, 'First'],
    '1. Outer', [4, 'Nested fourth'], [8, 'Nested eighth'], '2. Last', '0. Zero', '1000000000. Long'];
  expect(result).toEqual([expected, expected]);
});

function odtContent(body: string) {
  const ns = 'urn:oasis:names:tc:opendocument:xmlns:';
  const xml = `<office:document-content xmlns:office="${ns}office:1.0" xmlns:text="${ns}text:1.0"
    xmlns:style="${ns}style:1.0" xmlns:table="${ns}table:1.0">
    <office:automatic-styles><text:list-style style:name="L">
      <text:list-level-style-number text:level="1" style:num-format="1"/>
      <text:list-level-style-number text:level="2" text:start-value="5" style:num-format="1"/>
    </text:list-style></office:automatic-styles>
    <office:body><office:text>${body}</office:text></office:body></office:document-content>`;
  return Array.from(zipSync({ 'content.xml': strToU8(xml) }));
}

test('ODT repeats rows and cells without shifting the remaining columns', async ({ page }) => {
  await page.goto('/today');
  const data = odtContent(`<table:table>
    <table:table-column table:number-columns-repeated="3"/>
    <table:table-header-rows><table:table-row>
      ${['A', 'B', 'C'].map(value => `<table:table-cell><text:p>${value}</text:p></table:table-cell>`).join('')}
    </table:table-row></table:table-header-rows>
    <table:table-row table:number-rows-repeated="2">
      <table:table-cell table:number-columns-repeated="2"><text:p>0</text:p></table:table-cell>
      <table:table-cell><text:p>90</text:p></table:table-cell>
    </table:table-row>
    <table:table-row>
      <table:table-cell table:number-columns-spanned="2"><text:p>Total</text:p></table:table-cell>
      <table:covered-table-cell><text:p>Concealed</text:p></table:covered-table-cell>
      <table:table-cell><text:p>180</text:p></table:table-cell>
    </table:table-row>
  </table:table>`);
  const rows = await page.evaluate(async data => {
    const { importDocument, renderMarkdown } = await import('/src/app/writing/formats.ts' as string);
    return Promise.all([false, true].map(async textOnly => {
      const markdown = await importDocument(new File([new Uint8Array(data)], 'Scores.odt'), textOnly);
      const root = document.createElement('article');
      root.innerHTML = renderMarkdown(markdown);
      return [...root.querySelectorAll('tr')].map(row => [...row.cells].map(cell => cell.textContent?.trim()));
    }));
  }, data);
  const expected = [['A', 'B', 'C'], ['0', '0', '90'], ['0', '0', '90'], ['Total', '', '180']];
  expect(rows).toEqual([expected, expected]);
});

test('ODT limits repeated content and padded table size before Markdown conversion', async ({ page }) => {
  await page.goto('/today');
  const packages = [[1, '3000000000'], [1000, '1000'], [1000, '1']].map(([rows, columns]) => odtContent(`
    <table:table>
      <table:table-row><table:table-cell><text:p>${'a'.repeat(35000)}</text:p></table:table-cell></table:table-row>
      <table:table-row table:number-rows-repeated="${rows}">
        <table:table-cell table:number-columns-repeated="${columns}"><text:p>0</text:p></table:table-cell>
      </table:table-row>
    </table:table>`));
  const errors = await page.evaluate(async packages => {
    const { importOffice } = await import('/src/app/writing/officeImport.ts' as string);
    return Promise.all(packages.map(data => importOffice(new Uint8Array(data), 'odt')
      .then(() => 'unexpected success', (error: Error) => error.message)));
  }, packages);
  expect(errors).toEqual(packages.map(() => 'WRITING_SIZE'));
});

test('ODT continues referenced and previous lists and respects explicit restarts', async ({ page }) => {
  await page.goto('/today');
  const data = odtContent(`
    <text:list text:style-name="L" xml:id="a">
      <text:list-item><text:p>One</text:p></text:list-item>
      <text:list-item><text:p>Two</text:p></text:list-item>
    </text:list><text:p>Aside</text:p>
    <text:list text:style-name="L">
      <text:list-item text:start-value="7"><text:p>Other</text:p></text:list-item>
    </text:list><text:p>Then</text:p>
    <text:list text:style-name="L" text:continue-list="a" text:continue-numbering="true">
      <text:list-item><text:p>Three</text:p></text:list-item>
    </text:list><text:p>Again</text:p>
    <text:list text:style-name="L" text:continue-numbering="true">
      <text:list-item><text:p>Four</text:p></text:list-item>
      <text:list-item text:start-value="9"><text:p>Nine</text:p></text:list-item>
    </text:list><text:p>End</text:p>
    <text:list text:style-name="L" text:continue-numbering="1">
      <text:list-item><text:p>Ten</text:p></text:list-item>
    </text:list>
    <text:list text:style-name="L">
      <text:list-item><text:p>Restart</text:p></text:list-item>
    </text:list>`);
  const lists = await page.evaluate(async data => {
    const { importDocument, renderMarkdown } = await import('/src/app/writing/formats.ts' as string);
    const root = document.createElement('article');
    root.innerHTML = renderMarkdown(await importDocument(new File([new Uint8Array(data)], 'Steps.odt')));
    return [...root.querySelectorAll('ol')].map(list => [list.start, list.textContent]);
  }, data);
  expect(lists).toEqual([[1, 'OneTwo'], [7, 'Other'], [3, 'Three'], [4, 'Four'], [9, 'Nine'], [10, 'Ten'], [1, 'Restart']]);
});
