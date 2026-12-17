import type { ParagraphFragmentRecord as Fragment } from '@docx-editor.dev/core/layout';

// The page painter has already checked the scale, theme and overlay settings.
// Keep the existing shell and unchanged lines only for ordinary text.
export function repaintWordLines(before: Fragment, after: Fragment, node: HTMLElement,
  equal: (a: unknown, b: unknown, budget: { left: number }) => boolean, paint: (block: Fragment) => HTMLElement) {
  if (after.kind !== 'paragraph' || before.kind !== 'paragraph' || !after.paragraphEnd ||
    after.lines.length < 4 || before.lines.length !== node.childNodes.length ||
    !after.paragraphId.startsWith('/word/document.xml#') || after.range.end < 2048 || after.markFormatRevision || after.markRevisions || after.marker ||
    after.shading || after.borders || after.bottomBorder || after.props.some(p => p.localName === 'pPrChange')) return;
  const budget = { left: 20000 };
  const { lines, range } = before;
  if (!equal(before, { ...after, lines, range }, budget)) return;
  let count = 0;
  while (count < Math.min(lines.length, after.lines.length) - 1 && equal(lines[count], after.lines[count], budget)) {
    const line = lines[count], child = node.children[count];
    if (line.drawings?.length || !child?.classList.contains('docx-line') || child.getAttribute('data-line-id') !== line.id ||
      line.spans.some(span => span.projected || span.tabLeader || span.revisions || span.link) ||
      child.textContent !== line.spans.map(span => span.text).join('')) return;
    count++;
  }
  if (!count || budget.left < 0 || range.start !== after.range.start) return;
  const tail = paint({ ...after, lines: after.lines.slice(count) });
  if (tail.childNodes.length !== after.lines.length - count) return;
  while (node.childNodes.length > count) node.lastChild!.remove();
  while (tail.firstChild) node.appendChild(tail.firstChild);
  return node;
}
