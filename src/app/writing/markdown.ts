import { createDocument, generateHTML, getSchema, getText, getTextSerializersFromSchema, mergeAttributes, type JSONContent, type MarkdownTokenizer } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { MarkdownManager } from '@tiptap/markdown';
import type { Fragment, Mark, Node as ProseNode } from '@tiptap/pm/model';
import type { Links } from 'marked';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics';
import DOMPurify from 'dompurify';
import { emphasisBeforeStrike, startsPrice } from './inlineMarkdown';
import type { Range, WordSelection } from './offsets';
import { listsWithCode, literalBlockText, numberedLine, protectIndentedMarker, selectionBlock } from './markdownLists';

const raster = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
const safeLink = (value: string) => /^(?:https?:\/\/|mailto:|#)/i.test(value.trim());
const LocalImage = Image.extend({
  renderHTML({ HTMLAttributes }) {
    const { src, ...attrs } = HTMLAttributes;
    return ['img', mergeAttributes(this.options.HTMLAttributes, attrs, raster.test(src ?? '') ? { src } : {})];
  },
}).configure({ allowBase64: true });

// Inline escaping alone leaves block markers and indented code active.
export function protectParagraphMarkdown(value: string, previous = false) {
  const literal = value.replace(/^[ \t|:-]+$/gm, line => line.includes('-') ? line.replaceAll('|', '\\|') : line)
    .replace(previous ? /^[ \t]+(?=\S)/gm : /^[ \t]+/gm, indent => indent.replace(/ /g, '&#32;').replace(/\t/g, '&#9;'));
  return literal.replace(/^(#{1,6}(?=[ \t\n]|$)|[-+](?=[ \t\n]|$)|(?=[-=]+[ \t]*$)[-=]|\d{1,9}[.)](?=[ \t\n]|$))/gm,
    marker => marker.slice(0, -1) + '\\' + marker.at(-1));
}

export function escapeLineEnds(text: string) {
  return text.replace(/[^\S\n](?=\n|$)/g, space => '&#' + space.charCodeAt(0) + ';');
}

// A Word line break serializes as two spaces and LF. Markdown otherwise
// consumes preceding spaces and drops breaks at the edges of a paragraph.
function preserveLineBreaks(rendered: string) {
  if (!rendered.includes('  \n')) return rendered.trim() ? rendered : escapeLineEnds(rendered);
  const lines = rendered.split('  \n');
  return lines.map((line, i) => {
    if (i === lines.length - 1) return line.trim() ? line : escapeLineEnds(line);
    return escapeLineEnds(line) + (line && lines[i + 1] ? '  \n' : '&#10;');
  }).join('');
}

// Resolve placeholders after escaping literal ampersands and backslashes.
const reference = (char: string) => '\0' + char.codePointAt(0) + '\0';
const emphasis = (node?: JSONContent) => node?.marks?.some(mark =>
  mark.type === 'bold' || mark.type === 'italic' || mark.type === 'strike');
// CommonMark needs a boundary between emphasized punctuation and adjacent words.
function separateEmphasis(text: string, before: string, after: string, encode: (char: string) => string) {
  if (/[\p{P}\p{S}]$/u.test(before)) text = text.replace(/^[\p{L}\p{N}\p{M}]/u, encode);
  if (/^[\p{P}\p{S}]/u.test(after)) text = text.replace(/[\p{L}\p{N}\p{M}\u{10000}-\u{10ffff}]$/u, encode);
  return text;
}

function padCode(text: string) {
  return /^\x60|[\x60\\]$/.test(text) || text.startsWith(' ') && text.endsWith(' ') && !!text.trim();
}

type EditRange = Range & { word?: WordSelection };

const oddSlash = /(?:^|[^\\])(?:\\\\)*\\$/;
const protectEnd = (text: string) => oddSlash.test(text) ? text.slice(0, -1) + '&#92;' : text;
function headingBreaks(text: string) {
  return text.split(/\r\n?|\n/).map((line, i, lines) => i === lines.length - 1 ? line : protectEnd(line)).join('&#10;');
}

export function replaceWritingSelection(markdown: string, range: EditRange, replacement: string) {
  if (range.split) return editSplit(markdown, range.start, range.end, range.split, replacement);
  const multiline = /[\r\n]/.test(replacement) && !/[\r\n]/.test(markdown.slice(range.start, range.end));
  const container = selectionBlock(writingBlocks, markdown, range.start, range.end, multiline);
  if (typeof container === 'object') {
    // An empty first line turns a checkbox into ordinary text.
    if (container.taskStart) replacement = replacement.replace(/^(?:[ \t]*(?:\r\n?|\n))+/, '');
    let prefix = markdown.slice(0, range.start);
    if (container.padFrom !== undefined && /^[ \t]*[\r\n]/.test(replacement)) {
      prefix = prefix.slice(0, container.padFrom) + '    ' + prefix.slice(container.padFrom);
    }
    if (container.indent) replacement = replacement.replace(/\r\n?|\n/g, '$&' + container.indent);
    return prefix + replacement + markdown.slice(range.end);
  }
  if (container === 'heading') replacement = headingBreaks(replacement);
  const result = editSelection(markdown, range, replacement, container);
  // An inline edit can turn the surrounding paragraph into a different block.
  const blockMarker = /^(?:#{1,6}|>+|~{3,}|\x60{3,})$/.test(replacement.trim())
    || /^(?:[a-z0-9]*[.)]|[*+-])$/i.test(replacement) && (!markdown[range.end] || /\s/.test(markdown[range.end]))
    || /^[a-z0-9]+$/i.test(replacement) && /^[a-z0-9]*[.)](?=\s|$)/i.test(markdown.slice(range.end))
    || /^[ \t]/.test(replacement) && /[.)*+-]/.test(markdown[range.start - 1]);
  if ((replacement.trim() && !blockMarker) || replacement.includes('\n') || markdown.slice(range.start, range.end).includes('\n')) return result;
  const from = markdown.slice(0, range.start).lastIndexOf('\n') + 1;
  const line = (text: string) => {
    const end = text.indexOf('\n', from);
    return text.slice(from, end < 0 ? undefined : end);
  };
  const after = line(result);
  const marker = /^(?:[ \t]*(?:[a-z0-9]+[.)]|[*+-])(?=\s|$)|[ \t>#*+_=~\x60\x5b-])/i;
  if (!marker.test(after)) return result;
  // The paragraph can be inside a quotation or list. Preserve the outer markers.
  const before = line(markdown);
  let block: WritingTokens[number] | undefined = writingBlocks(before)[0];
  while (block?.type === 'blockquote' || block?.type === 'list') {
    // Compact task items show their text literally, including any added backslash.
    if ('items' in block && block.items[0]?.task) return result;
    const tokens: WritingTokens | undefined = 'items' in block ? block.items[0]?.tokens : block.tokens;
    block = tokens?.find(token => token.type !== 'checkbox');
  }
  if (block?.type === 'code' && block.codeBlockStyle === 'indented') {
    const marker = /^[ \t>]*(?:[a-z0-9]+[.)]|[*+-])(?=\s|$)/i.exec(after);
    if (marker) return protectIndentedMarker(writingBlocks, result, from, after, marker[0].length - 1);
  }
  if (!block?.raw || (block.type !== 'paragraph' && block.type !== 'text')) return result;
  const offset = before.lastIndexOf(block.raw);
  if (offset < 0 || !after.startsWith(before.slice(0, offset))) return result;
  const body = after.slice(offset), exposed = marker.exec(body)?.[0];
  const quoteSpace = before[offset - 1] === '>' && body.startsWith(' ');
  if (!exposed || (!quoteSpace && writingBlocks(body)[0]?.type === 'paragraph')
    || isLiteralSelection(writingBlocks(markdown), 0, range.start, range.end)) return result;
  const at = from + offset + exposed.length - 1, first = result[at];
  const escape = first === ' ' || first === '\t' ? '&#' + first.charCodeAt(0) + ';' : '\\' + first;
  return result.slice(0, at) + escape + result.slice(at + 1);
}

// An edit can turn a literal underscore in an identifier into an emphasis
// delimiter. Only protect touching text, never an existing mark or escape.
function literalEdges(markdown: string, tokens: WritingTokens, at: number, start: number, end: number) {
  let first = start, last = end;
  for (const token of tokens) {
    const next = at + token.raw.length;
    if (token.type === 'text') {
      if (start <= next) while (first > at && /[*_~]/.test(markdown[first - 1])) first--;
      if (end >= at) while (last < next && /[*_~]/.test(markdown[last])) last++;
    }
    if (next > end) break;
    at = next;
  }
  return { first, last };
}

// Emphasis can span a line break but cannot cross a block boundary.
function mapSelectionEdges(left: string, text: string, right: string, protect: (before: string, body: string, after: string) => string) {
  if (!/[\r\n]/.test(text)) return protect(left, text, right);
  const blocks = writingBlocks(text);
  const first = blocks[0], last = blocks.at(-1);
  if (blocks.length === 1 && first.type === 'paragraph') return protect(left, text, right);

  const crlf = text.includes('\r\n');
  const originalLines = (raw: string) => crlf ? raw.replaceAll('\n', '\r\n') : raw;
  const head = first?.type === 'paragraph' && originalLines(first.raw);
  if (head && text.startsWith(head)) text = protect(left, head, '') + text.slice(head.length);

  const item = last?.type === 'list' ? last.items.at(-1) : undefined;
  const tail: WritingTokens[number] | undefined = item ? item.tokens.at(-1)
    : last?.type === 'blockquote' ? last.tokens?.at(-1) : last;
  if (tail?.type !== 'paragraph' && (tail?.type !== 'text' || item?.task)) return text;
  let raw = originalLines(tail.raw);
  // Nested blocks can strip indentation from continuation lines.
  if (!text.endsWith(raw) && tail.tokens?.every(token => token.type === 'text')) raw = raw.slice(raw.lastIndexOf('\n') + 1);
  return raw && text.endsWith(raw) ? text.slice(0, -raw.length) + protect('', raw, right) : text;
}

function editSelection(markdown: string, range: EditRange, replacement: string, heading?: 'heading' | 'headingCode'): string {
  const { start, end } = range;
  const prefix = markdown.slice(0, start), suffix = markdown.slice(end);
  const lineStart = prefix.lastIndexOf('\n') + 1, nextLine = markdown.indexOf('\n', end);
  const limit = nextLine < 0 ? markdown.length : nextLine;
  if (!replacement.trim()) {
    const rest = prefix.slice(lineStart) + replacement + markdown.slice(end, limit);
    if (/^[^\S\r\n]+$/.test(rest)) return prefix.slice(0, lineStart) + escapeLineEnds(rest) + markdown.slice(limit);
  }
  const references = markdown.includes(']:') && markdown.slice(lineStart, limit).includes('[');
  const insertsLink = prefix.endsWith('!') && replacement.startsWith('[');
  const joinsLink = suffix.startsWith('[') && (replacement || prefix).endsWith('!');
  const joinsCode = prefix.endsWith('`') && (replacement || suffix).startsWith('`')
    || replacement.endsWith('`') && suffix.startsWith('`');
  const formatted = joinsCode || /^[*_~]|[*_~]$/.test(replacement);
  // A single literal marker in 5*10 can close the surrounding emphasis.
  const hasStyle = /[*_~]|<u>/i.test(replacement);
  const splitsParagraph = /\n[ \t]*\r?\n/.test(replacement);
  const beforeEdit = prefix.slice(lineStart), afterEdit = markdown.slice(end, limit);
  const insideCode = beforeEdit.includes('`') && afterEdit.includes('`');
  const insideLink = beforeEdit.includes('[') && afterEdit.includes(']');
  const punctuation = /^[!-/:-@[-\x60{-~]/;
  const escapeLeft = punctuation.test(replacement || suffix) && oddSlash.test(prefix);
  const escapeRight = punctuation.test(suffix) && oddSlash.test(replacement);
  const { word: selection } = range;
  const mixed = selection && selection.anchor.paragraph === selection.head.paragraph && /[*_~]/.test(selection.text)
    && /[*_~]{3}/.test(markdown.slice(lineStart, limit));
  if (!mixed && !insideCode && !insideLink && !references && !insertsLink && !joinsLink && !formatted && !hasStyle && !splitsParagraph && !escapeLeft && !escapeRight
    && !/(?:[*_~\[]|<u>)$/i.test(prefix) && !/^(?:[*_~]|\]\(|<\/u>)/i.test(suffix)) return prefix + replacement + suffix;
  if (!markdown.slice(start, end).includes('\n') && literalBlockText(writingBlocks, markdown, start)) return prefix + replacement + suffix;
  const encode = (char: string) => '&#' + char.codePointAt(0) + ';';
  if (/^(?: {4}|\t| {0,3}(?:\x60{3}|~{3}|\$\$|<))/m.test(prefix)
    && isLiteralSelection(writingBlocks(markdown), 0, start, end)) return prefix + replacement + suffix;
  // Visible stars can sit between several real marks. Reuse the structured
  // edit when the editor's visible offsets also match this source line.
  if (mixed && !insideCode && !references) {
    const from = Math.min(selection.anchor.offset, selection.head.offset), to = Math.max(selection.anchor.offset, selection.head.offset);
    const line = markdown.slice(lineStart, limit);
    if (!line.includes('\n') && paragraph(line)?.textContent.slice(from, to) === selection.text) {
      return editSplit(markdown, start, end, { start: lineStart, end: limit, from, to, text: selection.text }, replacement);
    }
  }
  const lexer = writingLexer(markdown);
  function intactLink(raw: string) {
    const token = lexer.inlineTokens(raw)[0];
    return token?.type === 'link' && token.raw === raw;
  }
  // A code span containing a literal tick may parse only at the end of
  // its link label. Keep the same destination on the remaining text.
  function codeLabel(value: string, target: string): string | undefined {
    const linked = (part: string) => {
      if (!part) return '';
      const link = '[' + part + target;
      return intactLink(link) ? link : undefined;
    };
    const run = inlineRuns(lexer.inlineTokens(value), 0).find(run => run.body.includes('`')
      && (run.mark.startsWith('`') || run.emphasis || run.mark.toLowerCase() === '<u>'));
    if (!run) return;
    const code = run.mark.startsWith('`');
    const first = linked(value.slice(0, code ? run.end : run.start)), rest = linked(value.slice(run.end));
    if (first === undefined || rest === undefined) return;
    if (code) return first + rest;
    const inner = linked(run.body) ?? codeLabel(run.body, target);
    if (!inner) return;
    // An underscore in a URL can close emphasis moved outside the link.
    if (run.mark[0] === '_' && target.includes('_')) {
      const stars = '*'.repeat(run.mark.length);
      return first + stars + inner + stars + rest;
    }
    return first + run.mark + inner + run.target + rest;
  }
  // Equal fences around two code spans containing internal ticks can
  // mask emphasis between them. Lengthen only the inserted span.
  function separateCode(raw: string, fences?: ReadonlySet<number>) {
    if (!fences?.size) return raw;
    const width = /^\x60+/.exec(raw)![0].length;
    if (!fences.has(width)) return raw;
    let next = width + 1;
    for (const [run] of raw.matchAll(/\x60+/g)) next = Math.max(next, run.length + 1);
    while (fences.has(next)) next++;
    const extra = '`'.repeat(next - width);
    return extra + raw + extra;
  }
  // A link's label can contain several layers of emphasis. Escape only
  // literal ticks, preserving existing escapes and complete code spans.
  function labelText(tokens: WritingTokens, fences?: ReadonlySet<number>): string {
    return tokens.map(token => {
      if (!token.raw.includes('`')) return token.raw;
      if (token.type === 'text') return token.raw.replaceAll('`', encode);
      if (token.type === 'codespan' && token.text.includes('`')) return separateCode(token.raw, fences);
      if (token.type === 'em' || token.type === 'strong' || token.type === 'del' || token.type === 'underline') {
        const inner = token.tokens && labelText(token.tokens, fences);
        if (inner) return token.raw.replace(token.text, () => inner);
      }
      return token.raw;
    }).join('');
  }
  const escapeBang = (value: string) => value.replace(/(\\*)!$/, (match, slashes: string) => slashes.length % 2 ? match : slashes + encode('!'));
  // Delimit the URL so punctuation cannot close an outer mark or fall off the link.
  function editAutoLink(from: number, to: number, tokens: WritingTokens) {
    let at = from;
    for (const token of tokens) {
      const first = at;
      at += token.raw.length;
      if (at <= start) continue;
      if (token.type !== 'link' || first >= start || end > at || !/^(?:https?:\/\/|www\.)/i.test(token.raw)) return;
      const url = markdown.slice(first, start) + replacement + markdown.slice(end, at);
      if (!/^(?:https?:\/\/|www\.)[^\s<>\\]+$/i.test(url)) return;
      const www = /^www\./i.test(url);
      const link = www ? '[' + url.replace(/[[\]*_~`]/g, encode) + '](<http://' + url + '>)' : '<' + url + '>';
      if (!intactLink(link)) return;
      const left = markdown.slice(from, first);
      return (www ? escapeBang(left) : left) + link + markdown.slice(at, to);
    }
  }
  // Escape literal markers that pair across a selection boundary.
  function protectMarkers(left: string, text: string, right: string) {
    const first = left.length, last = first + text.length;
    const crossing = new Set(inlineRuns(lexer.inlineTokens(left + text + right), 0)
      .filter(run => run.emphasis && (run.start < first && first < run.end && run.end <= last
        || first <= run.start && run.start < last && last < run.end)).map(run => run.mark[0]));
    if (!crossing.size || literalBlockText(writingBlocks, markdown, start)) return text;
    return lexer.inlineTokens(text).map(token => token.type === 'text'
      ? token.raw.replace(/[*_~]/g, mark => crossing.has(mark) ? encode(mark) : mark) : token.raw).join('');
  }
  function edit(from: number, to: number, tokens: WritingTokens, parent = '', linkFences?: ReadonlySet<number>): string {
    const linked = hasStyle && editAutoLink(from, to, tokens);
    if (linked) return linked;
    const runs = inlineRuns(tokens, from);
    const containsEdit = (run: (typeof runs)[number]) => run.first <= start && end <= run.last;
    const enclosing = runs.find(containsEdit);
    const a = enclosing?.start ?? start, b = enclosing?.end ?? end;
    const before = runs.find(run => run.end === a && run.emphasis);
    const after = runs.find(run => run.start === b && run.emphasis);
    const closing = before?.mark ?? '', opening = after?.mark ?? '';
    // A literal backtick can pair with new code or the repeated reference key.
    function linkText(value: string, inserted = false) {
      if (!linkFences || !value.includes('`')) return value;
      return labelText(lexer.inlineTokens(value), inserted ? linkFences : undefined);
    }
    let left = linkText(markdown.slice(from, a));
    let right = linkText(markdown.slice(b, to));
    const word = /^[\p{L}\p{M}\p{N}]+$/u;
    if ((/[*_~]$/.test(left) || /^[*_~]/.test(right)) && !(word.test(replacement) && word.test(markdown.slice(a, b)))) {
      const { first, last } = literalEdges(markdown, tokens, from, a, b);
      if ((first < a || last > b) && (before || after) && !references && !parent && !enclosing && word.test(markdown.slice(start, end))) {
        const joined = joinEmphasis(markdown.slice(from, to), start - from, end - from, replacement);
        if (joined) return joined;
      }
      if (first < a) left = left.slice(0, first - a) + markdown.slice(first, a).replace(/./g, encode);
      if (last > b) right = markdown.slice(b, last).replace(/./g, encode) + right.slice(last - b);
    }
    if (enclosing?.mark.startsWith('`')) {
      // Keep edits literal and remove the delimiters with the last character.
      const body = markdown.slice(enclosing.first, start) + replacement + markdown.slice(end, enclosing.last);
      if (!body) return left + right;
      let fence = '`';
      for (const [run] of body.matchAll(/\x60+/g)) if (run.length >= fence.length) fence = run + '`';
      const wrap = (line: string) => {
        const pad = padCode(line) ? ' ' : '';
        return line ? separateCode(fence + pad + line + pad + fence, linkFences) : '';
      };
      return left + (heading === 'headingCode' ? body.split(/\r\n?|\n/).map(wrap).join('&#10;') : wrap(body)) + right;
    }
    if ((escapeLeft || escapeRight) && isLiteralSelection(tokens, from, start, end)) return left + replacement + right;
    // Keep a literal backslash from escaping punctuation across the edit boundary.
    if (!enclosing && escapeLeft) left = left.slice(0, -1) + encode('\\');
    let text = !enclosing && escapeRight ? replacement.slice(0, -1) + encode('\\') : replacement;
    if (!enclosing && /^[_*~]/.test(parent) && /^(?:\*+|_+|~+)$/.test(text.trim())) text = text.replace(/[*_~]/g, encode);
    if (!enclosing) text = linkText(text, true);
    // Keep the exclamation mark separate from a new or existing link.
    const protectLink = joinsLink && runs.some(run => run.start === end && run.mark === '[');
    if (insertsLink && !enclosing && !isLiteralSelection(tokens, from, start, end)
      && (text.includes(']:') ? writingLexer(text) : lexer).inlineTokens(text)[0]?.type === 'link') left = escapeBang(left);
    if (protectLink) {
      const safe = escapeBang(text || left);
      if (!text) return safe + right;
      text = safe;
    }
    const nestedPunctuation = !parent && enclosing?.emphasis && /[*_~]/.test(enclosing.body)
      && (/^[\p{P}\p{S}]|[\p{P}\p{S}]$/u.test(text) || word.test(markdown.slice(start, end)) && /[*_~]{2}/.test(enclosing.body));
    const combinesStyles = hasStyle && (enclosing?.emphasis || enclosing?.mark.toLowerCase() === '<u>');
    if ((!enclosing || (enclosing.emphasis || combinesStyles || splitsParagraph) && !((insideCode || joinsCode) && enclosing.body.includes('`')))
      && (joinsCode || !/^[_*~]/.test(parent)) && (splitsParagraph || !text.includes('\r'))
      && (formatted || combinesStyles || nestedPunctuation || splitsParagraph && enclosing || (!text || enclosing) && before && after) && !isLiteralSelection(tokens, from, start, end)) {
      let first = a, last = b;
      for (let i = runs.length - 1; i >= 0; i--) if (runs[i].emphasis && runs[i].end === first) first = runs[i].start;
      for (const run of runs) if (run.emphasis && run.start === last) last = run.end;
      // New inline code can replace the outer emphasis and touch another span.
      if (joinsCode || text.includes('`')) {
        for (const run of runs) {
          if (!run.mark.startsWith('`')) continue;
          if (run.end === first) first = run.start;
          if (run.start === last) last = run.end;
        }
      }
      let selected = markdown.slice(first, last);
      const hasReferences = references && selected.includes('[');
      if (hasReferences && splitsParagraph) {
        // Preserve a shortcut link's lookup key when the selection probe changes its label.
        let link = enclosing;
        while (link && link.mark !== '[') link = inlineRuns(link.tokens, link.first).find(containsEdit);
        if (link) selected = markdown.slice(first, link.last) + link.target + markdown.slice(link.end, last);
        void converter.instance.walkTokens(lexer.tokens, token => {
          if (token.type === 'def') selected += '\n\n' + token.raw.trimEnd();
        });
      }
      let joined = hasReferences && !splitsParagraph ? undefined : joinEmphasis(selected, start - first, end - first, text);
      // An inline selection at the start of a slice can parse as a list or heading.
      if (!joined && first === start && first > from && !enclosing && !references) {
        joined = joinEmphasis('.' + markdown.slice(end, last), 0, 1, text);
      }
      if (joined) {
        const marks = inlineRuns(lexer.inlineTokens(joined), 0);
        const head = marks.find(run => !run.start && run.emphasis);
        const tail = marks.find(run => run.end === joined.length && run.emphasis);
        // Serialization can move a link outside its emphasis.
        const prefix = first === a ? left : linkText(markdown.slice(from, first));
        const safePrefix = marks[0]?.start === 0 && marks[0].mark === '[' ? escapeBang(prefix) : prefix;
        return separateEmphasis(safePrefix, '', emphasisEdge(head), encode) +
          (protectLink ? escapeBang(joined) : joined) + separateEmphasis(last === b ? right : linkText(markdown.slice(last, to)), emphasisEdge(tail), '', encode);
      }
    }
    if (enclosing) {
      const { first, last, tokens, mark, emphasis } = enclosing;
      // Use a distinct delimiter inside another run, even when its text is punctuation.
      const repeat = parent === mark || (parent === '***' || parent === '___') && /^[_*]/.test(mark);
      const alternate = parent[0] === mark[0] || closing[0] === mark[0] || opening[0] === mark[0]
        || mark[0] === '*' && opening[0] === '~' && end === last && /[\p{P}\p{S}]$/u.test(replacement || prefix);
      const delimiter = repeat ? '' : alternate && /^[_*]/.test(mark) ? (mark[0] === '*' ? '_' : '*').repeat(mark.length) : mark;
      const fences = mark === '['
        ? new Set(Array.from(enclosing.body.matchAll(/\x60{2,}/g), ([ticks]) => ticks.length)) : linkFences;
      const value = edit(first, last, tokens, delimiter || parent, fences);
      const body = value.trim();
      text = repeat && value.endsWith('!') && runs.some(run => run.start === b && run.mark === '[')
        ? escapeBang(value) : value;
      if (body && delimiter && !emphasis) {
        const { target } = enclosing;
        if (mark === '[' && /[[\]\x60]|\\$/.test(value) && !intactLink(mark + value + target)) {
          // Partial edits can leave an unmatched bracket or escape the closing bracket.
          const label = value.replace(/\\[\\[\]]|[[\]]|\\$/g, c => c.length === 1 ? '\\' + c : c);
          if (label !== value && intactLink(mark + label + target)) return left + mark + label + target + right;
          const code = value.includes('`') && codeLabel(value, target);
          if (code) return left + code + right;
        }
        return left + mark + value + target + right;
      }
      if (body && delimiter) {
        // Keep spaces outside the delimiters so they don't become visible punctuation.
        const offset = value.indexOf(body);
        const head = left + value.slice(0, offset), tail = value.slice(offset + body.length) + right;
        const edge = delimiter.startsWith('_') ? '.' : body;
        return separateEmphasis(head, '', edge, encode) + delimiter + protectEnd(body) + delimiter + separateEmphasis(tail, edge, '', encode);
      }
    }
    const endText = emphasisEdge(before);
    const startText = emphasisEdge(after);
    if (text) {
      text = separateEmphasis(text, endText, startText, encode);
      if (!enclosing && hasStyle && (/[*_~]/.test(left) || /[*_~]/.test(right))
        && !isLiteralSelection(tokens, from, start, end)) {
        text = mapSelectionEdges(left, text, right, protectMarkers);
      }
      return left + text + right;
    }
    if (before && after) {
      if (closing === opening) return left.slice(0, -closing.length) + right.slice(opening.length);
      if (opening.startsWith('~') && closing.startsWith('~')) {
        return left.slice(0, -closing.length) + after.body + closing + markdown.slice(after.end, to);
      }
      if (closing.startsWith('_') && opening.startsWith('_')) {
        const mark = '*'.repeat(opening.length);
        return left + mark + after.body + mark + separateEmphasis(markdown.slice(after.end, to), after.body, '', encode);
      }
      if (closing.startsWith('*') && !opening.startsWith('_') && /[\p{P}\p{S}]$/u.test(before.body)) {
        const mark = '_'.repeat(closing.length);
        return separateEmphasis(markdown.slice(from, before.start), '', '.', encode) + mark + before.body + mark + right;
      }
    }
    return separateEmphasis(left, '', startText, encode) + separateEmphasis(right, endText, '', encode);
  }
  const tokens = lexer.inlineTokens(markdown.slice(lineStart, limit));
  // A deleted run exposes its neighbors, e.g. an exclamation mark and a link.
  if (!replacement && start < end) {
    const removed = (parts: WritingTokens, at: number): typeof range => {
      const run = inlineRuns(parts, at).find(item => item.first <= start && end <= item.last);
      if (!run) return range;
      const inner = removed(run.tokens, run.first);
      return inner.start === run.first && inner.end === run.last ? run : inner;
    };
    const span = removed(tokens, lineStart);
    if (span !== range) return editSelection(markdown, span, '');
  }
  const line = edit(lineStart, limit, tokens);
  return markdown.slice(0, lineStart) + (heading ? headingBreaks(line) : line) + markdown.slice(limit);
}

function emphasisEdge(run?: { mark: string; body: string }) {
  return run?.mark.startsWith('_') ? '.' : run?.body ?? '';
}

function isLiteralSelection(tokens: WritingTokens, at: number, start: number, end: number) {
  for (const token of tokens) {
    if (at >= end) break;
    const first = at;
    at += token.raw.length;
    // Backslashes inserted inside a bare URL become visible link text.
    if (token.type === 'link' && !token.raw.startsWith('[') && first < start && end <= at) return true;
    if (token.type === 'codespan' && start <= first && at <= end) continue;
    if (at > start && ['code', 'codespan', 'html', 'inlineMath', 'blockMath'].includes(token.type)) return true;
  }
  return false;
}

function paragraph(text: string) {
  const doc = schema.nodeFromJSON(converter.parse(text));
  const p = doc.firstChild;
  if (doc.childCount === 1 && p?.type === schema.nodes.paragraph && p.content.content.every(child => child.isText)) return p;
}

// A range can start inside one mark and end inside another. Keep both
// unselected fragments intact and verify the result after serialization.
function editSplit(markdown: string, start: number, end: number, split: NonNullable<Range['split']>, replacement: string) {
  const {start:from, end:to} = split;
  if (from < 0 || from > start || end > to || to > markdown.length) throw Error('SCOPE');
  const inline = from > 0 && !/[\r\n]/.test(markdown[from-1]) || to < markdown.length && !/[\r\n]/.test(markdown[to]);
  if (inline && /[\r\n]/.test(replacement)) throw Error('SCOPE');
  const source = markdown.slice(from, to);
  const definitions = source.includes('[') && markdown.includes(']:')
    ? writingBlocks(markdown).filter(token => token.type === 'def').map(token => token.raw).join('\n') : '';
  const blocks = schema.nodeFromJSON(converter.parse(definitions ? source + '\n\n' + definitions : source)).content.content;
  if (!blocks.length || blocks.some(block => block.type !== schema.nodes.paragraph || block.content.content.some(node => !node.isText))) throw Error('SCOPE');
  const first = blocks[0], last = blocks.at(-1)!;
  const spans = blocks.map((block, i) => block.content.cut(i ? 0 : split.from, i === blocks.length - 1 ? split.to : block.content.size));
  if (spans.map(span => span.textBetween(0, span.size)).join('\n\n') !== split.text) throw Error('SCOPE');
  const selected = spans[0].content;
  if (blocks.length === 1 && !selected.length) throw Error('SCOPE');
  const marks = blocks.length === 1 ? selected[0].marks.filter(mark => selected.every(node => mark.isInSet(node.marks))) : [];
  const value = replacement.trim() ? schema.nodeFromJSON(converter.parse(replacement)) :
    schema.topNodeType.create(null, schema.nodes.paragraph.create(null, replacement ? schema.text(replacement) : null));
  if (!value.childCount || value.content.content.some(block => block.type !== schema.nodes.paragraph)) throw Error('SCOPE');
  const result = styledEdit(value, first.content.cut(0, split.from), last.content.cut(split.to), marks);
  if (result === undefined) throw Error('SCOPE');
  const ending = /\r\n?|\n/.exec(source)?.[0] ?? '\n';
  return markdown.slice(0, from) + result.replaceAll('\n', ending) + markdown.slice(to);
}

// Reparse only touching styled runs. A shared delimiter can change the
// selected text's marks or show up as literal punctuation.
function joinEmphasis(source: string, start: number, end: number, replacement: string) {
  const original = paragraph(source);
  const value = replacement ? schema.nodeFromJSON(converter.parse(replacement))
    : schema.topNodeType.create(null, schema.nodes.paragraph.create());
  if (!original || !value.childCount || value.content.content.some(block => block.type !== schema.nodes.paragraph)) return;
  // A word-like placeholder can reopen a delimiter after punctuation.
  // Accept a probe only when it preserves both surrounding runs.
  const locate = (marker: string) => {
    if (original.textContent.includes(marker)) return;
    const probe = paragraph(source.slice(0, start) + marker + source.slice(end));
    if (!probe) return;
    const offset = probe.textContent.indexOf(marker);
    const size = original.content.size - probe.content.size + 1;
    if (offset < 0 || size < 1) return;
    const left = original.content.cut(0, offset), right = original.content.cut(offset + size);
    if (probe.eq(original.copy(left.append(probe.content.cut(offset, offset + 1)).append(right)))) {
      // Matching delimiters on both sides can wrap the marker alone.
      const selected = original.content.cut(offset, offset + size);
      const marks = probe.nodeAt(offset)!.marks.filter(mark => selected.content.every(node => mark.isInSet(node.marks)));
      return { left, right, marks };
    }
  };
  const selection = locate('\uE000') ?? locate('\u203B');
  if (!selection) return;
  const { left, right, marks } = selection;
  return styledEdit(value, left, right, marks, source.slice(0, start) + replacement + source.slice(end));
}

function styledEdit(value: ProseNode, left: Fragment, right: Fragment, marks: readonly Mark[], direct?: string) {
  const blocks = value.content.content.map((block, index) => {
    const inserted = block.content.content.map(node => node.isText
      ? node.mark(marks.reduce((set, mark) => mark.addToSet(set), node.marks)) : node);
    let content = block.type.create(null, inserted).content;
    if (!index) content = left.append(content);
    if (index === value.childCount - 1) content = content.append(right);
    return block.copy(content);
  });
  const expected = schema.topNodeType.create(null, blocks);
  const text = converter.serialize(expected.toJSON());
  const rendered = schema.nodeFromJSON(converter.parse(text));
  if (rendered.eq(expected)) return text;
  if (blocks.length > 1) return;
  // Mixed emphasis sometimes needs distinct adjacent delimiters.
  const [result] = blocks;
  // Markdown moves edge spaces outside emphasis. Keep all non-space marks and links.
  const comparable = (block: typeof result) => block.type.create(block.attrs, block.content.content.flatMap(child => {
    if (!child.isText) return [child];
    const marks = child.marks.filter((mark, i, all) => !i || !mark.eq(all[i - 1]));
    const plain = marks.filter(mark => !['bold', 'italic', 'strike'].includes(mark.type.name));
    return child.text!.split(/(^\s+|(?<!\s)\s+$)/u).filter(Boolean).map(value => schema.text(value, value.trim() ? marks : plain));
  }));
  const target = comparable(result);
  const matches = (block?: typeof result | null) => block?.type === result.type && (block.eq(result) || comparable(block).eq(target));
  if (rendered.childCount === 1 && matches(rendered.firstChild)) return text;
  if (direct !== undefined && matches(paragraph(direct))) return direct;
  const runs = result.content.content.map(child => converter.serialize(schema.topNodeType.create(null, result.type.create(null, child)).toJSON()));
  const flat = runs.join('');
  if (matches(paragraph(flat))) return flat;
  // Outer underline tags separate emphasis delimiters from adjacent letters.
  if (flat.includes('<u>')) {
    const outer = runs.map(run => run.replace(/^([*_~]+)<u>(.+)<\/u>\1$/u, '<u>$1$2$1</u>')).join('');
    if (matches(paragraph(outer))) return outer;
  }
  for (const parity of [1, 0]) {
    const alternate = runs.map((run, i) => i % 2 === parity ? run.replace(/^(\*{1,3})(.+)\1$/u, (_, mark: string, value: string) =>
      '_'.repeat(mark.length) + value + '_'.repeat(mark.length)) : run).join('');
    if (matches(paragraph(alternate))) return alternate;
  }
}

export function linkLabel(raw: string, text: string, tokens: WritingTokens = []) {
  let end = 1;
  for (let i = 0; i < text.length; i++) {
    if (raw[end] === '\\' && (text[i] === '[' || text[i] === ']')) end++;
    if (raw[end++] !== text[i]) return;
  }
  if (raw[end] !== ']') return;
  // Marked unescapes brackets in link labels. Keep child offsets in the original Markdown.
  const body = raw.slice(1, end);
  return { end, tokens: body === text ? tokens : converter.instance.Lexer.lexInline(body) };
}

function inlineRuns(tokens: WritingTokens, at: number) {
  const runs = [];
  for (const token of tokens) {
    const { type, raw } = token;
    const start = at;
    at += raw.length;
    const emphasis = type === 'strong' || type === 'em' || type === 'del';
    if (!emphasis && type !== 'underline' && type !== 'codespan' && !(type === 'link' && raw.startsWith('['))) continue;
    const inner = type === 'em' && token.tokens?.length === 1 && token.tokens[0].type === 'strong'
      && /^(\*{3}|_{3})[\s\S]+\1$/.test(raw) ? token.tokens[0] : token;
    const width = type === 'underline' ? 3 : type === 'link' ? 1 : (raw.length - inner.text.length) / 2;
    const first = start + width;
    const label = type === 'link' ? linkLabel(raw, token.text, token.tokens) : undefined;
    if (type === 'link' && !label) continue;
    const last = label ? start + label.end : at - (type === 'underline' ? 4 : width);
    const body = raw.slice(width, last - start);
    const children = label?.tokens ?? ('tokens' in inner ? inner.tokens ?? [] : []);
    const close = raw.slice(last - start);
    const target = close === ']' || close === '][]' ? '][' + body + ']' : close;
    runs.push({ start, end: at, first, last, emphasis, mark: raw.slice(0, width), body, target, tokens: children });
  }
  return runs;
}

function literalRuns(node: JSONContent, heading: boolean, styledCode: boolean) {
  const content = node.content?.map((child, i, runs) => {
    // A physical newline would end an ATX heading and interpret its next line as a new block.
    if (heading && child.type === 'hardBreak') return { type: 'text', text: reference('\n') };
    if (!child.text) return child;
    if (child.marks?.some(mark => mark.type === 'code')) {
      if (!styledCode || !/^ |[ \\]$/.test(child.text)) return child;
      // Keep edge spaces inside the code mark until its delimiters are in place.
      const pad = padCode(child.text) ? ' ' : '';
      return { ...child, text: '\0c\0' + pad + child.text + pad + '\0c\0' };
    }
    const before = runs[i - 1], after = runs[i + 1];
    let text = separateEmphasis(child.text, emphasis(before) ? before.text ?? '' : '',
      emphasis(after) ? after.text ?? '' : '', reference);
    if (!child.marks?.some(mark => mark.type === 'link')) {
      text = text.replace(/:(?=\/\/)|(?<=\bwww)\.|@(?=[\w-]+\.)/gi, reference);
    }
    if (heading) text = text.replaceAll('\n', reference);
    text = text.replaceAll('$', '\0$\0');
    return text === child.text ? child : { ...child, text };
  });
  return { ...node, content };
}

type Projection = 'current' | 'beforeLists' | 'previous' | 'legacy';
const writingKit = (projection: Projection, styledCode = false) => StarterKit.extend({
  addExtensions() {
    const current = projection === 'current' || projection === 'beforeLists';
    return this.parent?.().map(extension => {
      // Word can combine a code style with direct formatting. Keep the backticks
      // inside the other delimiters so they never become part of the example.
      if (styledCode && extension.name === 'code') return extension.extend({ priority: 90, excludes: 'code' });
      // Legacy Word serializers register tokenizers on the same Marked instance.
      if (extension.name === 'orderedList' && extension.config.markdownTokenizer) {
        return extension.extend({ markdownTokenizer: listsWithCode(extension.config.markdownTokenizer) });
      }
      if (extension.name === 'bold' && projection === 'current') return extension.extend({
        markdownTokenizer: {
          name: 'emphasisBeforeStrike', level: 'inline',
          // Marked already stops at '*'. Probing inside a list would divert later text to another lexer.
          start: () => -1,
          tokenize(source, tokens, helpers) {
            // Strikethrough can hide inner stars from the enclosing emphasis.
            const nested = /^(\*{1,2})(~~(?!\s)(?:[^~\\\n]|\\.)+(?<!\s)~~)\1(?!\*)/u.exec(source);
            if (nested && nested[2].includes('*') && !/[\p{L}\p{N}\p{M}]$/u.test(tokens.at(-1)?.raw ?? '')
              && !/^[\p{L}\p{N}\p{M}]/u.test(source.slice(nested[0].length))) {
              const inner = helpers.inlineTokens(nested[2]);
              const bold = nested[1].length === 2;
              if (inner.length === 1 && inner[0].type === 'del' && inner[0].tokens?.some(token => token.type === (bold ? 'em' : 'strong'))) {
                return { type: bold ? 'strong' : 'em', raw: nested[0], text: nested[2], tokens: inner };
              }
            }
            // A numeric entity before the inner closing stars ends in punctuation.
            const encoded = /^\*((?!\s)[^*\\\n]+\*\*[^*\\\n]*&#\d{1,7};\*\*(?=[\p{P}\p{S}])[^*\\\n]+(?<!\s))\*(?!\*)/u.exec(source);
            if (encoded && !/[\p{L}\p{N}\p{M}]$/u.test(tokens.at(-1)?.raw ?? '')
              && !/^[\p{L}\p{N}\p{M}]/u.test(source.slice(encoded[0].length))) {
              const inner = helpers.inlineTokens(encoded[1]);
              let body = inner;
              while (body.length === 1 && (body[0].type === 'del' || body[0].type === 'underline') && body[0].tokens) body = body[0].tokens;
              if (body.some(token => token.type === 'strong')) return { type: 'em', raw: encoded[0], text: encoded[1], tokens: inner };
            }
            const raw = emphasisBeforeStrike(source, tokens.at(-1)?.raw);
            if (raw) return helpers.inlineTokens(raw)[0];
          },
        } satisfies MarkdownTokenizer,
      });
      if (extension.name === 'link' && projection === 'current') return extension.extend({
        renderMarkdown(node, helpers, context) {
          const { href = '', title } = node.attrs ?? {};
          if (!/[\s()<>\\]/u.test(href) && !/[\\"]/.test(title)) return this.parent?.(node, helpers, context) ?? '';
          // Keep filenames and quoted titles out of the surrounding prose.
          const attrs = { ...node.attrs, href: '<' + href.replace(/[\\<>]/g, '\\$&') + '>', title: title?.replace(/[\\"]/g, '\\$&') };
          return this.parent?.({ ...node, attrs }, helpers, context) ?? '';
        },
      });
      if (extension.name === 'codeBlock') return extension.extend({
        parseMarkdown(token, helpers) {
          // The parser recognizes indented fences, but the block renderer checks column one.
          const raw = token.raw?.replace(/^ {1,3}(?=\x60{3}|~{3})/, '');
          return this.parent?.({ ...token, raw }, helpers) ?? [];
        },
        renderMarkdown(node, helpers, context) {
          const rendered = this.parent?.(node, helpers, context) ?? '';
          if (projection !== 'current') return rendered;
          // An example in a code block can contain a closing fence of its own.
          const inner = rendered.slice(3, -3);
          let length = 3;
          for (const run of inner.matchAll(/^ {0,3}(\x60{3,})[ \t]*$/gm)) length = Math.max(length, run[1].length + 1);
          const fence = '\x60'.repeat(length);
          return length === 3 ? rendered : fence + inner + fence;
        },
      });
      if (extension.name !== 'paragraph' && (!current || extension.name !== 'heading')) return extension;
      if (extension.name === 'heading' && projection === 'current') extension = extension.extend({
        parseMarkdown(token, helpers) {
          const heading = this.parent?.(token, helpers) ?? [];
          if (!token.raw?.includes('&#10;') || Array.isArray(heading) || !heading.content) return heading;
          // HTML collapses literal newlines. Restore only breaks in the heading's text.
          const content = heading.content.flatMap(child => !child.text?.includes('\n') ? child
            : child.text.split(/(\n)/).filter(Boolean).map(text => text === '\n' ? { type: 'hardBreak' } : { ...child, text }));
          return { ...heading, content };
        },
      });
      return extension.extend({
        renderMarkdown(node, helpers, context) {
          const heading = node.type === 'heading' && projection === 'current';
          const source = current ? literalRuns(node, heading, styledCode) : node;
          const rendered = (this.parent?.(source, helpers, context) ?? '')
            .replaceAll('\0c\0', '').replaceAll('\0$\0', '\\$').replace(/\0(\d+)\0/g, '&#$1;');
          if (node.type === 'heading') return heading ? rendered.replace(/ #(?=#*\s*$)/u, ' &#35;') : rendered;
          // Inline code has its own literal serialization. Do not rewrite a
          // multiline code span that contains a line resembling block syntax.
          if (node.content?.some((child: { text?: string; marks?: { type: string }[] }) =>
            child.text?.includes('\n') && child.marks?.some(mark => mark.type === 'code'))) return rendered;
          if (current) {
            const text = protectParagraphMarkdown(preserveLineBreaks(rendered));
            // Tiptap also treats author initials and Roman numerals as ordered lists.
            return projection === 'current' ? text.replace(/^([a-z]{1,2}|[A-Z]{1,2}|[ivxlcdm]+|[IVXLCDM]+|\d+)([.)])(?=\s)/gm, '$1\\$2') : text;
          }
          if (projection === 'legacy') return protectParagraphMarkdown(rendered, true);
          const plain = node.content?.every((child: { type?: string; marks?: unknown[] }) =>
            child.type === 'hardBreak' || child.type === 'text' && !child.marks?.length);
          // Bare addresses and dollar signs in Word text aren't links or equations.
          const text = plain ? rendered.replaceAll('://', '&#58;//').replace(/\b(www)\./gi, '$1&#46;')
            .replace(/@(?=[\w-]+\.)/g, '&#64;').replaceAll('$', '\\$') : rendered;
          return protectParagraphMarkdown(preserveLineBreaks(text), true);
        },
      });
    }) ?? [];
  },
}).configure({ link: { openOnClick: false, isAllowedUri: safeLink }, dropcursor: false });

export function cleanWritingHtml(html: string, fromWord = false, printing = false) {
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 's', 'del', 'u', 'a', 'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'div', 'span'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'colspan', 'rowspan', 'data-type', 'data-latex'],
    ALLOW_DATA_ATTR: false,
  });
  if (!fragment) return '';
  for (const link of fragment.querySelectorAll('a')) if (!safeLink(link.getAttribute('href') ?? '')) link.removeAttribute('href');
  for (const image of fragment.querySelectorAll('img')) {
    const src = image.getAttribute('src') ?? '';
    if (!raster.test(src) && !(printing && /^data:image\/(?:svg\+xml|bmp);base64,[a-z0-9+/=]+$/i.test(src))) image.removeAttribute('src');
    // Word wraps standalone images in a paragraph. Our block image would leave it empty.
    const parent = image.parentElement;
    if (fromWord && parent?.tagName === 'P' && parent.childNodes.length === 1) parent.replaceWith(image);
  }
  // Only restore an intact scene break. Text edited in Word must stay visible.
  if (fromWord) for (const marker of fragment.querySelectorAll('p[data-type="scene-break"]')) {
    if (!marker.childElementCount && marker.textContent === '* * *') marker.replaceWith(document.createElement('hr'));
  }
  const wrapper = globalThis.document.createElement('div');
  wrapper.appendChild(fragment);
  return wrapper.innerHTML;
}

const mathTokenizer = InlineMath.config.markdownTokenizer!;
const proseMath = InlineMath.extend({
  markdownTokenizer: {
    ...mathTokenizer,
    tokenize(src, tokens, helpers) {
      if (startsPrice(src, tokens.at(-1)?.raw)) return;
      return mathTokenizer.tokenize(src, tokens, helpers);
    },
  },
});
const katexOptions = { trust: false, maxExpand: 100, maxSize: 20 };

// Import and export only. No editor instance, editable DOM or input handlers.
const extensions = [
  writingKit('current'),
  TableKit, LocalImage, BlockMath.configure({ katexOptions }), proseMath.configure({ katexOptions }),
];
const converter = new MarkdownManager({ extensions });
const tokenizeQuote = converter.instance.Tokenizer.prototype.blockquote;
const quotedOrdinal = new RegExp('^ {0,3}>' + numberedLine.source.slice(1), 'm');
converter.instance.use({ tokenizer: {
  blockquote(source) {
    const raw = this.rules.block.blockquote.exec(source)?.[0];
    if (!raw || !/\n(?! {0,3}>|$)/.test(raw) || !quotedOrdinal.test(raw)) return false;
    // Marked otherwise reparses a continued list without the editor's ordered-list tokenizer.
    const original = raw.endsWith('\n') ? raw.slice(0, -1) : raw;
    const quote = tokenizeQuote.call(this, original.replace(/\n(?! {0,3}>)/g, '\n> '));
    if (!quote) return false;
    quote.raw = original;
    return quote;
  },
} });
const schema = getSchema(extensions);
const olderConverters = new Map<Projection, MarkdownManager>();

export type WritingTokens = ReturnType<typeof converter.instance.Lexer.lexInline>;

export function writingBlocks(text: string, links?: Links, inline = false) {
  const lexer = new converter.instance.Lexer(converter.instance.defaults);
  if (links) lexer.tokens.links = links;
  return inline ? lexer.inlineTokens(text) : lexer.lex(text);
}

export function writingLexer(markdown: string) {
  const lexer = new converter.instance.Lexer();
  if (markdown.includes(']:')) lexer.lex(markdown);
  return lexer;
}

function wordCodeKit() {
  const kit = [writingKit('current', true), ...extensions.slice(1)];
  return { schema: getSchema(kit), converter: new MarkdownManager({ extensions: kit }) };
}
let wordCode: ReturnType<typeof wordCodeKit> | undefined;

export function htmlToMarkdown(html: string, fromWord = false, projection: Projection | 'wordCode' = 'current') {
  if (projection === 'legacy') html = html.replace(/[\u0085\u2028]/gu, '\n');
  const clean = cleanWritingHtml(html, fromWord);
  if (projection === 'wordCode') {
    const kit = wordCode ??= wordCodeKit();
    const doc = createDocument(clean, kit.schema, { preserveWhitespace: 'full' });
    const text = kit.converter.serialize(doc.toJSON());
    // A style change inside a single span can produce literal delimiters.
    if (kit.schema.nodeFromJSON(converter.parse(text)).eq(doc)) return text;
    projection = 'current';
  }
  const doc = createDocument(clean, schema, { preserveWhitespace: fromWord ? 'full' : false });
  if (projection === 'current') return converter.serialize(doc.toJSON());
  if (!olderConverters.has(projection)) {
    olderConverters.set(projection, new MarkdownManager({ extensions: [writingKit(projection), ...extensions.slice(1)] }));
  }
  return olderConverters.get(projection)!.serialize(doc.toJSON());
}

export function markdownToHtml(markdown: string) {
  // Word needs a paragraph to anchor the caret in an empty document.
  return generateHTML(converter.parse(markdown), extensions) || '<p></p>';
}

// Compare ProseMirror documents, including marks. Markdown delimiters and
// whitespace alone can change the source without changing the page at all.
export function visibleWritingChange(before: string, after: string, selection: boolean) {
  const next = schema.nodeFromJSON(converter.parse(after));
  if (next.eq(schema.nodeFromJSON(converter.parse(before)))) return false;
  if (selection || /[^\s\p{Cf}]/u.test(next.textContent)) return true;
  let content = false;
  next.descendants(node => {
    if (node.type.name === 'image' && raster.test(node.attrs.src) || node.attrs.latex?.trim()) content = true;
  });
  return content;
}

export function plainText(markdown: string) {
  return getText(schema.nodeFromJSON(converter.parse(markdown)), {
    blockSeparator: '\n\n',
    textSerializers: {
      ...getTextSerializersFromSchema(schema),
      inlineMath: ({ node }) => '$' + node.attrs.latex + '$',
      blockMath: ({ node }) => '$$\n' + node.attrs.latex + '\n$$',
      image: ({ node }) => node.attrs.alt ?? '',
      horizontalRule: () => '* * *',
    },
  });
}
