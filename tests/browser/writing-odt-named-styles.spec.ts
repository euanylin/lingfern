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
  ] as const) {
    await expect(editor).toContainText(text);
    for (const word of text.split(' ')) {
      const run = editor.locator('.layout-run-text').filter({ hasText: new RegExp('^' + word) }).first();
      await expect(run).toHaveCSS('font-weight', bold ? '700' : '400');
      await expect(run).toHaveCSS('font-style', italic ? 'italic' : 'normal');
    }
  }
}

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
