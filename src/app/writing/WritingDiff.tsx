import type { WritingCopy } from './copy';
import { renderMarkdown } from './formats';

// Use the document renderer, including its HTML and local image restrictions.
// The proposed Markdown itself stays untouched for acceptance and undo.
function preview(text: string, literal = false) {
  const root = document.createElement('template');
  if (!literal) {
    try { root.innerHTML = renderMarkdown(text); } catch { /* Keep unparseable source readable. */ }
  }
  for (const link of root.content.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title ||= link.href;
  }
  for (const img of root.content.querySelectorAll<HTMLImageElement>('img:not([src])')) img.replaceWith(img.alt || '▧');
  if (!root.content.textContent && !root.content.querySelector('img,hr,br')) root.content.textContent = text;
  return root;
}

// Locate the changed range in visible text, then wrap each affected text
// node separately. Never split Markdown delimiters, HTML tags or attributes.
function highlight(root: HTMLTemplateElement, start: number, end: number) {
  if (start >= end) return;
  const walker = document.createTreeWalker(root.content,NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let next = walker.nextNode();
  while (next && offset < end) {
    const node = next;
    next = walker.nextNode();
    const size = node.nodeValue?.length ?? 0;
    if (offset+size > start && !node.parentElement?.closest('math')) {
      range.setStart(node,Math.max(0,start-offset));
      range.setEnd(node,Math.min(size,end-offset));
      range.surroundContents(document.createElement('mark'));
    }
    offset += size;
  }
}

function markChanges(left: HTMLTemplateElement, right: HTMLTemplateElement) {
  const before = left.content.textContent ?? '', after = right.content.textContent ?? '';
  let start = 0;
  const shortest = Math.min(before.length, after.length);
  while (start < shortest && before[start] === after[start]) start++;
  if (start && /[\uD800-\uDBFF]/.test(before[start-1])) start--;
  let tail = 0;
  while (tail < shortest - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  if (tail && /[\uDC00-\uDFFF]/.test(before[before.length-tail])) tail--;
  highlight(left,start,before.length-tail);
  highlight(right,start,after.length-tail);
}

function content(root: HTMLTemplateElement) {
  return <div dir="auto" className="writing-chat-markdown writing-proposal-text" dangerouslySetInnerHTML={{__html:root.innerHTML}}/>;
}

export type WritingDiffProps = { before: string; after: string; t: WritingCopy; format?: boolean } | { text: string };

export default function WritingDiff(props: WritingDiffProps) {
  if ('text' in props) return content(preview(props.text));
  const { before, after, t, format } = props;
  const left = before ? preview(before) : undefined;
  const right = after ? preview(after,format) : undefined;
  if (left && right && !format) markChanges(left,right);
  return <div className="writing-diff">
    {left && <div data-before><strong>{t.before}</strong>{content(left)}</div>}
    {right && <div><strong>{t.after}</strong>{content(right)}</div>}
  </div>;
}
