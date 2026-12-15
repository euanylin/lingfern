import type { WritingRevision } from '../../shared/writing';

export async function openDocument(row: WritingRevision) {
  if (row.docx) {
    // Reuse the package already unpacked and checked against the saved Markdown.
    const { currentWord } = await import('./formats');
    return currentWord(row.docx, row.markdown);
  }
  const [{ exportOffice }, { officePackage }, formats] = await Promise.all([
    import('./officeExport'), import('./officeImport'), row.markdown ? import('./formats') : undefined,
  ]);
  const body = document.createElement('div');
  body.innerHTML = formats ? formats.renderMarkdown(row.markdown) : '<p></p>';
  const blob = await exportOffice(body, 'docx', row.title);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const files = officePackage(bytes);
  if (formats) {
    const { wordProjectionHtml, wordProjectionKey } = await import('./wordRoundTrip');
    if (row.markdown.includes('<!--')) throw new Error('WRITING_FORMAT');
    await formats.verifyWordProjection(files,wordProjectionKey(wordProjectionHtml(formats.renderMarkdown(row.markdown))));
  }
  return { bytes, files };
}
