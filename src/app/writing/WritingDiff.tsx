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

type Span = { start: number; end: number };
const words = new Intl.Segmenter(undefined, {granularity:'word'});

// textContent joins neighbouring paragraphs into a single word. Keep block
// boundaries for segmentation without injecting whitespace into the preview.
function visibleText(root: HTMLTemplateElement) {
  const walker=document.createTreeWalker(root.content,NodeFilter.SHOW_TEXT);
  const nodes:{node:Node; offset:number}[]=[];
  let text='', block:Element | null | undefined;
  for (let node=walker.nextNode();node;node=walker.nextNode()) {
    const parent=node.parentElement?.closest('p,li,h1,h2,h3,h4,h5,h6,td,th,pre,blockquote');
    if (block!==parent && text) text+='\n';
    block=parent;
    nodes.push({node,offset:text.length});
    text+=node.nodeValue;
  }
  return {text,nodes};
}

// Align words, not UTF-16 code units. A correction at each end of a story
// should not strike out every unchanged paragraph between them.
function changedSpans(before:string, after:string) {
  const left:Span[]=[], right:Span[]=[];
  // Never spend unbounded time or memory decorating large rewrites. Both
  // complete versions remain readable even when inline highlights are omitted.
  if (before===after || before.length+after.length>100_000) return {left,right};
  const a=Array.from(words.segment(before)), b=Array.from(words.segment(after));
  let first=0, x=a.length, y=b.length;
  while (first<x && first<y && a[first].segment===b[first].segment) first++;
  while (x>first && y>first && a[x-1].segment===b[y-1].segment) { x--; y--; }
  const columns=y-first+1, cells=(x-first+1)*columns;
  if (cells>2_000_000) return {left,right};
  const common=new Uint16Array(cells);
  for (let i=x-1;i>=first;i--) {
    for (let j=y-1;j>=first;j--) {
      const at=(i-first)*columns+j-first;
      common[at]=a[i].segment===b[j].segment ? 1+common[at+columns+1]
        : Math.max(common[at+columns],common[at+1]);
    }
  }
  function add(spans:Span[],start:number,segment:string) {
    const last=spans.at(-1);
    if (last?.end===start) last.end+=segment.length;
    else spans.push({start,end:start+segment.length});
  }
  let i=first, j=first;
  while (i<x || j<y) {
    const at=(i-first)*columns+j-first;
    if (i<x && j<y && a[i].segment===b[j].segment) { i++; j++; }
    else if (j===y || (i<x && common[at+columns]>=common[at+1])) {
      add(left,a[i].index,a[i].segment); i++;
    } else {
      add(right,b[j].index,b[j].segment); j++;
    }
  }
  return {left,right};
}

// Mark from the end of each node so earlier offsets stay valid. Never split
// Markdown delimiters, HTML tags or attributes.
function highlight({nodes}: ReturnType<typeof visibleText>, spans:Span[]) {
  const range = document.createRange();
  let index = 0;
  for (const {node,offset} of nodes) {
    while (index<spans.length && spans[index].end<=offset) index++;
    if (index===spans.length) break;
    const size = node.nodeValue?.length ?? 0;
    let limit=index;
    while (limit<spans.length && spans[limit].start<offset+size) limit++;
    if (size && !node.parentElement?.closest('math')) {
      for (let n=limit-1;n>=index;n--) {
        const {start,end}=spans[n];
        range.setStart(node,Math.max(0,start-offset));
        range.setEnd(node,Math.min(size,end-offset));
        range.surroundContents(document.createElement('mark'));
      }
    }
  }
}

function markChanges(left: HTMLTemplateElement, right: HTMLTemplateElement) {
  const before=visibleText(left), after=visibleText(right);
  const changes=changedSpans(before.text,after.text);
  highlight(before,changes.left);
  highlight(after,changes.right);
}

function content(html: string) {
  return <div dir="auto" className="writing-chat-markdown writing-proposal-text" dangerouslySetInnerHTML={{__html:html}}/>;
}

type Change = Readonly<{before:string; after:string}>;
export type WritingDiffProps = { change: Change; t: WritingCopy; literal?: boolean } | { text: string };

// The pending preview and its receipt share one immutable proposal. Reuse only
// the sanitized markup, never retain DOM nodes or key a cache by document text.
const previews = new WeakMap<Change,{left?:string; right?:string; literal:boolean}>();
function comparison(change:Change, literal=false) {
  const cached=previews.get(change);
  if (cached?.literal===literal) return cached;
  const {before,after}=change;
  const left = before ? preview(before,literal) : undefined;
  const right = after ? preview(after,literal) : undefined;
  if (left && right) markChanges(left,right);
  const result={left:left?.innerHTML,right:right?.innerHTML,literal};
  previews.set(change,result);
  return result;
}

export default function WritingDiff(props: WritingDiffProps) {
  if ('text' in props) return content(preview(props.text).innerHTML);
  const {change,t,literal}=props;
  const {left,right}=comparison(change,literal);
  return <div className="writing-diff">
    {left && <div data-before><strong>{t.before}</strong>{content(left)}</div>}
    {right && <div><strong>{t.after}</strong>{content(right)}</div>}
  </div>;
}
