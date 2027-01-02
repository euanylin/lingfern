import type { WritingRevision } from '../../shared/writing';
import type { WritingTokens } from './markdown';

// Word cannot preserve hidden Markdown comments. Only accept openers in
// literal code spans that also appear as code in the rendered document.
export function onlyInlineCodeComments(markdown: string, blocks: WritingTokens, rendered: string[]) {
  const spans: string[] = [];
  function visit(tokens: WritingTokens) {
    for (const token of tokens) {
      if (!token.raw.includes('<!--')) continue;
      if (token.type === 'codespan') spans.push(token.text);
      else if (token.type === 'list') visit(token.items);
      else if (token.type === 'table') {
        for (const cell of token.header) visit(cell.tokens);
        for (const row of token.rows) for (const cell of row) visit(cell.tokens);
      } else if (token.type !== 'image' && 'tokens' in token && token.tokens) visit(token.tokens);
    }
  }
  visit(blocks);
  const visible = rendered.filter(text => text.includes('<!--'));
  return spans.length === visible.length && spans.every((text, i) => text === visible[i])
    && spans.join('\n').split('<!--').length === markdown.split('<!--').length;
}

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
  if (row.markdown.includes('<!--')) {
    const { writingBlocks } = await import('./markdown');
    const code = [...body.querySelectorAll('code')].map(element => element.textContent);
    if (!onlyInlineCodeComments(row.markdown, writingBlocks(row.markdown), code)) throw new Error('WRITING_FORMAT');
  }
  const blob = await exportOffice(body, 'docx', row.title);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const files = officePackage(bytes);
  if (formats) {
    const { wordProjectionHtml, wordProjectionKey } = await import('./wordRoundTrip');
    await formats.verifyWordProjection(files,wordProjectionKey(wordProjectionHtml(formats.renderMarkdown(row.markdown))));
  }
  return { bytes, files, recovered: false, locate: formats?.wordSelectionRange };
}
