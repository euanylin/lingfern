import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { wordEngineSource } from '../scripts/word-layout.ts';

// Load the same adapter used before Vite splits the pinned editor engine.
const hook = registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (!url.includes('/@docx-editor.dev/core/dist/chunk-')) return result;
    const source = wordEngineSource(fileURLToPath(url), result.source.toString());
    return { ...result, source };
  },
});
const { layoutSemanticDocument, createFixedMeasurer, buildStyleCascadeTable } = await import('@docx-editor.dev/core/layout');
const { readOoxmlPart } = await import('@docx-editor.dev/core/store');
hook.deregister();

function paragraph(text, format = '') {
  const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r>${format}<w:t>${text}</w:t></w:r></w:p></w:body></w:document>`;
  const parsed = readOoxmlPart(xml, { name: '/word/document.xml', contentType: 'application/xml' });
  assert.ok(parsed.ok);
  return parsed.part;
}

test('long text resumes its line breaks with identical pagination and character offsets', () => {
  let work = 0;
  const fixed = createFixedMeasurer();
  const measurer = { ...fixed, measure(text, style) { work += text.length; return fixed.measure(text, style); } };
  const styleCascade = buildStyleCascadeTable(null);
  const base = '中文排版，编辑测试。 We checked the document again. '.repeat(140);
  const edits = [base, base + 'word', base + 'word 中文', base.slice(0, 3131) + 'edit' + base.slice(3134), base];
  for (const [revision, text] of edits.entries()) {
    const input = paragraph(text);
    work = 0;
    const actual = layoutSemanticDocument(input, revision, { measurer, styleCascade });
    const incremental = work;
    work = 0;
    const cold = layoutSemanticDocument(input, revision, { measurer, styleCascade: buildStyleCascadeTable(null) });
    assert.ok(cold.pages.length > 1);
    assert.deepEqual(actual.pages, cold.pages);
    if (revision === 1) assert.ok(incremental < work / 2, `measured ${incremental} vs ${work} characters`);
  }
});

test('a change in paragraph-wide segmentation, font, or first lines invalidates previous measurements', () => {
  const measurer = createFixedMeasurer(), styleCascade = buildStyleCascadeTable(null);
  const english = 'A draft with Latin words, commas and spaces. '.repeat(100);
  const chinese = '这一段中文需要在不同的页面上换行，标点位置也需要一致。'.repeat(105);
  const bold = '<w:rPr><w:b/></w:rPr>';
  const edits = [
    [english], [english + '中'], [english], ['中' + english], ['中' + english + ' end'],
    [english, bold], [english + ' update', bold], [english + ' update'], [english + ' العربية'],
    [chinese], [chinese + '新内容'], [chinese.slice(0, -50)], ['开头' + chinese],
  ];
  for (const [revision, [text, style]] of edits.entries()) {
    const input = paragraph(text, style);
    const current = layoutSemanticDocument(input, revision, { measurer, styleCascade });
    const cold = layoutSemanticDocument(input, revision, { measurer, styleCascade: buildStyleCascadeTable(null) });
    assert.deepEqual(current.pages, cold.pages);
  }
});
