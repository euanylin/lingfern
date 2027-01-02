import type { MarkdownToken, MarkdownTokenizer } from '@tiptap/core';
import type { Token, Tokens } from 'virtual:writing-marked';

export const numberedLine = /^[ \t]*([a-z]{1,2}|[A-Z]{1,2}|[ivxlcdm]+|[IVXLCDM]+|\d+)[.)][ \t]+/m;
const listMarkers = new RegExp(numberedLine.source + '|^[ \\t]*[-+*][ \\t]+', 'gm');
const roman = /^m*(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/i;

function isNumbered(label: string) {
  return /^(?:\d+|[a-z]{1,2}|[A-Z]{1,2})$/.test(label) ||
    /^(?:[a-z]+|[A-Z]+)$/.test(label) && roman.test(label);
}

// A bullet containing only ordered items keeps their labels.
function literalBullet(item: Tokens.ListItem) {
  if (item.task || numberedLine.exec(item.text)?.index !== 0) return false;
  if (!/\n\S/.test(item.text)) return true;
  return item.tokens.every(part =>
    part.type === 'text' || part.type === 'space' || part.type === 'list' && part.ordered ||
    part.type === 'paragraph' && numberedLine.exec(part.text)?.index === 0 ||
    part.type === 'code' && part.codeBlockStyle === 'indented');
}

// Marked leaves lettered and Roman lists in paragraphs or compact list text.
export function unwrapOrdinals(tokens: Token[], inline: (line: string) => Token[], parse: (text: string) => Token[]) {
  const paragraph = (text: string, raw = text): Tokens.Paragraph => ({ type: 'paragraph', raw, text, tokens: inline(text) });
  function unwrap(blocks: Token[], list?: Tokens.List) {
    for (let i = 0; i < blocks.length; i++) {
      const original = blocks[i];
      // Indented dashes directly under an ordered item are literal text.
      const previous = blocks[i - 1];
      if (original.type === 'hr' && /^[ \t]*-+[ \t]*\n?$/.test(original.raw)
        && (list?.ordered && i > 0 && previous.type !== 'space' || previous?.type === 'list' && previous.ordered && /^[ \t]/.test(original.raw))) {
        blocks[i] = paragraph(original.raw.trim());
        continue;
      }
      if (original.type === 'heading' && numberedLine.exec(original.raw)?.index === 0) {
        const underline = /\n([ \t]*)(=+|-+)[ \t]*\n?$/.exec(original.raw);
        if (underline) {
          const marker = !underline[1] && underline[2].startsWith('---') ? '* * *' : underline[2];
          blocks[i] = paragraph(original.text + '\n' + marker);
        }
      }
      const token = blocks[i];
      if (token.type === 'blockquote' && token.tokens) {
        // Marked can absorb an unquoted list into the preceding quotation.
        const start = numberedLine.exec(token.raw);
        const tail = start && token.raw.slice(start.index).trimEnd();
        const last = token.tokens.at(-1);
        if (tail && last?.type === 'paragraph' && last.text.endsWith('\n' + tail))
          token.tokens.splice(-1, 1, paragraph(last.text.slice(0, -tail.length - 1)), paragraph(tail));
        unwrap(token.tokens);
      }
      if (token.type === 'list') {
        const nested = token as Tokens.List;
        for (const item of nested.items) {
          // An ordered item's first line is inline text, even when it starts with another marker.
          if (nested.ordered && !item.task && /^(?:list|blockquote|heading|hr)$/.test(item.tokens[0]?.type)) {
            const end = item.text.indexOf('\n');
            const first = end === -1 ? item.text : item.text.slice(0, end);
            const rest = end === -1 ? '' : item.text.slice(end + 1);
            if (item.tokens[0].raw.trimEnd() === first.trimEnd()) item.tokens[0] = paragraph(first);
            else {
              item.tokens = [paragraph(first)];
              if (rest.startsWith('\n')) item.tokens.push({ type: 'space', raw: '\n\n' });
              item.tokens.push(...parse(rest.trimStart()));
            }
          }
          if (!nested.ordered && literalBullet(item)) item.tokens = [paragraph(item.text)];
          else unwrap(item.tokens, nested);
        }
      }
      const indented = token.type === 'code' && token.codeBlockStyle === 'indented';
      if (token.type !== 'paragraph' && !(list && token.type === 'text' && token.tokens) && !indented) continue;
      let source: string = token.text;
      const marker = numberedLine.exec(source);
      const parent = blocks[i - 2];
      const continued = previous?.type === 'space' && /^[ \t]/.test(source)
        && (parent?.type === 'list' && parent.ordered || parent?.type === 'paragraph' && numberedLine.exec(parent.raw)?.index === 0);
      if (!marker || (!list || indented) && (marker.index !== 0 && !continued || !isNumbered(marker[1]))) continue;
      const task = i === 1 && blocks[0].type === 'checkbox';
      if (token.type === 'paragraph' && !marker.index && !task) {
        // Marked can absorb a nested block as prose, or treat it as code after a blank line.
        const next = blocks[i + 2];
        if (blocks[i + 1]?.type === 'space' && next?.type === 'code' && next.codeBlockStyle === 'indented')
          blocks.splice(i + 1, 2, ...parse(next.text.trimStart()));
        const bullet = /\n([ \t]+)(?=[-+*][ \t]|#{1,6}(?:\s|$)|>)/.exec(source);
        if (bullet) {
          const width = bullet[1].length;
          const body = source.slice(bullet.index + 1).replace(/^[ \t]+/gm, spaces => spaces.slice(width));
          blocks.splice(i + 1, 0, ...parse(body));
          source = source.slice(0, bullet.index);
        }
      }
      const keepFirstLine = task || list?.ordered && i === 0;
      let first = -1;
      const unmarked = source.replace(listMarkers, (raw, label: string | undefined, index: number) => {
        if (!index && keepFirstLine || (label ? !isNumbered(label) : first < 0)) return raw;
        if (first < 0) first = index;
        return '';
      });
      if (first < 0) continue;
      if (task && !list?.ordered && token.type === 'text') {
        // Only a compact bullet task keeps its own text literal.
        token.text = source.slice(0, first - 1);
        blocks.splice(++i, 0, paragraph(unmarked.slice(first)));
      } else blocks[i] = paragraph(unmarked, source);
    }
  }
  unwrap(tokens);
}

// The ordered-list tokenizer splits on markers before looking for fenced code.
export function listsWithCode(parser: MarkdownTokenizer): MarkdownTokenizer {
  const fence = /^(?:[-+*][ \t]+)?(?:\x60{3,}[^\x60]*|~{3,}[^~]*)$/;
  function hasNumberedCode(token: MarkdownToken): boolean {
    if (token.type === 'code') return !token.codeBlockStyle && numberedLine.test(token.text ?? '');
    return !!(token.items?.some(hasNumberedCode) || token.tokens?.some(hasNumberedCode));
  }
  return { ...parser, tokenize(source, tokens, lexer) {
    const list = parser.tokenize(source, tokens, lexer);
    // Marked needs the full blank line to wrap a parent list's continuation in a paragraph.
    if (list?.raw && source[list.raw.length] === '\n') {
      const boundary = list.raw.indexOf('\n', list.raw.trimEnd().length);
      if (boundary >= 0) list.raw = list.raw.slice(0, boundary);
    }
    if (!list?.raw || !/(?:\x60{3}|~~~)/.test(list.raw)) return list;
    function repair(item: MarkdownToken) {
      const last = item.tokens?.at(-1);
      const nested = last?.ordered ? last : undefined;
      const marker = item.raw && numberedLine.exec(item.raw)?.[0];
      if (!marker || !item.raw || !/(?:\x60{3}|~~~)/.test(item.raw)) return nested?.items?.forEach(repair);

      // Tiptap treats the first line as prose even when it opens a fence.
      const lines = item.raw.slice(marker.length).split('\n');
      const direct = fence.test(lines[0]);
      if (!nested && !/\n[ \t]+(?:[-+*][ \t]+)?(?:\x60{3}|~~~)/.test(item.raw)) return;
      const first = item.tokens?.[0];
      const intro = first?.type === 'paragraph' && !direct ? first : undefined;
      let start = intro?.raw?.split('\n').length ?? 0;
      while (start < lines.length && !lines[start].trim()) start++;
      if (start >= lines.length) return nested?.items?.forEach(repair);
      // Preserve the original list indentation for prose before a nested fence.
      const indent = lines[start].length - lines[start].trimStart().length;
      const startsFence = fence.test(lines[start].trimStart());
      const markerWidth = lines[0].trim() ? marker.length : marker.trimEnd().length + 1;
      if (startsFence && indent > markerWidth + 3) return nested?.items?.forEach(repair);
      if (!startsFence && !nested) return;
      const width = direct ? marker.length : startsFence ? indent : marker.trimEnd().length;
      const body = lines.slice(start).join('\n').trimStart();
      const parse = (tail: string) => lexer.blockTokens((body + tail).replace(/^[ \t]+/gm, spaces => spaces.slice(width)));
      // Probe only the first nested line. A genuine sublist is already tokenized.
      let tail = '';
      if (nested?.raw) {
        if (parse('\n' + nested.raw.split('\n', 1)[0]).some(hasNumberedCode)) tail = '\n' + nested.raw;
        else {
          nested.items?.forEach(repair);
          if (!startsFence) return;
        }
      }
      const blocks = parse(tail);
      if (nested && !tail) blocks.push(nested);
      item.tokens = intro ? [intro, ...blocks] : blocks;
      item.raw += tail;
    }
    list.items?.forEach(repair);
    return list;
  } };
}

// Nested blocks strip indentation, so offsets in their tokens differ from the source.
function markedRange(lex: (text: string) => Token[], result: string, at: number, end?: number) {
  let tag = '\0';
  let heading = false;
  while (result.includes(tag)) tag += tag;
  const marked = result.slice(0, at) + tag + (end === undefined ? result.slice(at) : result.slice(at, end) + tag + result.slice(end));
  function enclosing(tokens: Token[]): Token | undefined {
    for (const token of tokens) {
      if (!token.raw?.includes(tag)) continue;
      if (token.type === 'heading') heading = true;
      if ('items' in token) {
        for (const item of token.items) {
          if (item.task && item.tokens[0]?.type === 'checkbox' && item.tokens[1]?.type === 'text' && item.tokens[1].raw.includes(tag)) return item;
          const inner = enclosing(item.tokens);
          if (inner) return inner;
        }
      }
      if ('tokens' in token && token.tokens) return enclosing(token.tokens) ?? token;
      return token;
    }
  }
  const owner = enclosing(lex(marked));
  return { owner, tag, heading };
}

// Compact task labels and code display Markdown punctuation literally.
export function literalBlockText(lex: (text: string) => Token[], source: string, at: number) {
  if (!/ {4}|\t|[-+*] +\[[ xX]\]/.test(source)) return false;
  const { owner } = markedRange(lex, source, at);
  return owner?.type === 'code' || owner?.type === 'list_item' && owner.task;
}

export function selectionBlock(lex: (text: string) => Token[], source: string, start: number, end: number, multiline: boolean) {
  if (!multiline && !/(?:\x60{3}|~~~)/.test(source)) return;
  const { owner, tag, heading } = markedRange(lex, source, start, end);
  if (owner?.type === 'code' && owner.codeBlockStyle !== 'indented' && owner.text.split(tag).length === 3) return { indent: '' };
  if (!multiline) return;
  if (heading) return owner?.type === 'codespan' ? 'headingCode' : 'heading';
  if (owner?.type !== 'code' && !(owner?.type === 'list_item' && owner.task)) return;
  // Reuse the container's prefix without repeating its bullet or checkbox.
  const line = source.slice(source.lastIndexOf('\n', start - 1) + 1, start);
  const before = owner.text.slice(0, owner.text.indexOf(tag));
  const content = before.slice(before.lastIndexOf('\n') + 1);
  if (!line.endsWith(content)) return;
  const prefix = line.slice(0, line.length - content.length);
  const continuation = owner.type === 'list_item' && before.includes('\n');
  return {
    indent: prefix.replace(/[^ \t>]/g, ' ') + (continuation ? '    ' : ''),
    taskStart: owner.type === 'list_item' && !before.trim(),
    padFrom: continuation && !content.startsWith('    ') ? start - content.length : undefined,
  };
}

export function protectIndentedMarker(lex: (text: string) => Token[], result: string, from: number, after: string, punctuation: number) {
  const at = from + punctuation;
  if (/[.)]/.test(result[at]) && !isNumbered(after.slice(0, punctuation).replace(/^[ \t>]+/, ''))) return result;
  const { owner, tag } = markedRange(lex, result, at);
  if (owner?.type !== 'code') {
    if (owner && ['codespan', 'html', 'inlineMath', 'blockMath'].includes(owner.type)) return result;
    return result.slice(0, at) + '\\' + result.slice(at);
  }
  // Only an initial ordered marker can turn indented code into a list.
  if (owner.codeBlockStyle !== 'indented' || !owner.text.split('\n', 1)[0].includes(tag) ||
    !/[.)]/.test(result[at]) || lex(after)[0]?.type === 'code') return result;
  const lineCount = owner.raw.replace(/\n+$/, '').split('\n').length;
  const source = result.slice(from).split('\n', lineCount).join('\n').replace(/\r$/, '');
  const ending = /\r?\n/.exec(result.slice(from))?.[0] ?? '\n';
  const text: string = owner.text.replace(tag, '');
  const fence = '\x60'.repeat((text.match(/\x60+/g) ?? []).reduce((n, run) => Math.max(n, run.length + 1), 3));
  const indent = (line: string) => /^[ \t]*/.exec(line)![0].replaceAll('\t', '    ').length;
  const quote = /^(?: {0,3}> ?)+/.exec(after)?.[0] ?? '';
  const prefix = quote + ' '.repeat(Math.max(0, indent(after.slice(quote.length)) - indent(owner.raw)));
  const body = [fence, text, fence].join('\n').replace(/^/gm, prefix).replaceAll('\n', ending);
  return result.slice(0, from) + body + result.slice(from + source.length);
}
