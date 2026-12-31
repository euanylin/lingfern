import type { WritingRevision } from '../../shared/writing';

export async function openDocument(row: Pick<WritingRevision, 'title' | 'markdown' | 'docx'>, previous?: string) {
  if (row.docx) {
    // Reuse the package already unpacked and checked against the saved Markdown.
    const [{ currentWord, wordSelectionRange }, { wordForEditing }] = await Promise.all([import('./formats'), import('./wordRoundTrip')]);
    const source = await currentWord(row.docx, row.markdown, previous);
    return { ...await wordForEditing(source), recovered: !!source.recovered, locate: wordSelectionRange };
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
  return { bytes, files, recovered: false, locate: formats?.wordSelectionRange };
}
