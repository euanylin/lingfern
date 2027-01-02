import { Marked, type Links, type Token, type Tokens } from 'virtual:writing-marked';
import type { WritingRevision } from '../../shared/writing';
import { numberedLine, unwrapOrdinals } from './markdownLists';
import { emphasisBeforeStrike, startsPrice } from './inlineMarkdown';

const named = new Map([['&amp;', '&'], ['&lt;', '<'], ['&gt;', '>'], ['&quot;', '"']]);
const references = /&(?:amp|lt|gt|quot|#(?:\d{1,7}|[xX][a-fA-F0-9]{1,6}));/g;
const escapes = new RegExp(/\\[!-/:-@[-`{-~]/.source + '|' + references.source, 'g');
let legacyCodes: string | undefined;

function decodeReference(token: string) {
  if (token[1] !== '#') return named.get(token) ?? token;
  const code = Number(token.slice(2, -1).replace(/^[xX]/, '0x'));
  if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
  if (code < 128 || code > 159) return String.fromCodePoint(code);
  legacyCodes ??= new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 32 }, (_, i) => 128 + i));
  return legacyCodes[code - 128];
}

// Use the Markdown lexer without rendering HTML or opening a Word package.
const parser = new Marked({
  tokenizer: {
    // Keep pipes inside code spans in the same cell, even before the editor loads.
    table(source): Tokens.Table | false | undefined {
      const raw = this.rules.block.table.exec(source)?.[0];
      if (!raw) return;
      if (!raw.includes('`')) return false;
      const escaped = raw.replace(/\\.|(`+)(?!`).*?(?<!`)\1(?!`)|`+/g,
        (part, fence) => fence ? part.replace(/(?<!\\)\|/g, '\\|') : part);
      if (escaped === raw) return false;
      const table = tokenizeTable.call(this, escaped);
      if (!table) return false;
      table.raw = raw;
      return table;
    },
  },
  extensions: [{
    name: 'emphasisBeforeStrike', level: 'inline',
    tokenizer(source, tokens) {
      const raw = emphasisBeforeStrike(source, tokens.at(-1)?.raw);
      if (raw) return this.lexer.inlineTokens(raw)[0];
    },
  }, {
    name: 'underline', level: 'inline',
    start: source => source.search(/<u>/i),
    tokenizer(source) {
      const match = /^<u>([\s\S]*?)<\/u>/i.exec(source);
      if (match) return { type: 'underline', raw: match[0], tokens: this.lexer.inlineTokens(match[1]) };
    },
  }, {
    // Match the editor's block boundary before lists and thematic breaks.
    name: 'blockMath', level: 'block',
    start: source => source.indexOf('$$'),
    tokenizer(source) {
      const match = /^\$\$([^$]+)\$\$/.exec(source);
      if (match) return { type: 'blockMath', raw: match[0], latex: match[1].trim() };
    },
  }, {
    name: 'math', level: 'inline',
    start: source => source.indexOf('$'),
    tokenizer(source, tokens) {
      const match = /^([$]{1,2})([^$]+)\1/.exec(source);
      if (!match || startsPrice(source, tokens.at(-1)?.raw)) return;
      const [, fence, body] = match;
      return { type: 'math', raw: match[0], text: fence + body.trim() + fence };
    },
  }],
});
const tokenizeTable = new parser.Tokenizer().table;

type Layout = 'textLines' | 'tableLines';

function visible(tokens: Token[], blocks = false, layout?: Layout): string {
  return tokens.map(token => {
    switch (token.type) {
      case 'def': case 'checkbox': return '';
      case 'inlineMath': return '$' + token.latex + '$';
      case 'blockMath': return '$$\n' + token.latex + '\n$$';
      case 'br': return '\n';
      case 'hr': return '* * *';
      // The editor starts a block at each image. Keep inline searches unchanged.
      case 'image': return layout ? '\n' + token.text : token.text;
      case 'code': case 'codespan': case 'escape': case 'math': return token.text;
      case 'list': {
        const list = token as Tokens.List;
        return list.items.map(item => {
          // A bullet containing only an ordered list keeps its labels in the editor.
          const inner = item.tokens[0];
          if (layout && !list.ordered && !item.task && item.tokens.length === 1 && inner?.type === 'list' && inner.ordered)
            return visible(parser.Lexer.lexInline(item.text, parser.defaults), false, layout);
          if (!item.task) return visible(item.tokens, true, layout);
          const compact = item.tokens[0]?.type === 'checkbox';
          const parts = compact ? item.tokens.slice(1) : item.tokens;
          // The editor keeps numbered checkboxes and shows compact task text literally.
          if (list.ordered) {
            const marker = item.raw.match(/^\s*\d+[.)]\s+(\[[ xX]\][ \t]+)/)?.[1] ?? '';
            return marker + visible(parts, true, layout);
          }
          if (compact) return parts.map(part => part.type === 'text' ? part.text : visible([part], true, layout)).join('\n');
          return visible(parts, true, layout);
        }).join('\n');
      }
      case 'table': {
        const table = token as Tokens.Table;
        // Editors separate cells with line breaks, spreadsheet clipboards with tabs.
        const separator = layout === 'textLines' ? '\n' : '\t';
        return [table.header, ...table.rows].map(row => row.map(cell => visible(cell.tokens, false, layout)).join(separator)).join('\n');
      }
      default:
        if ('tokens' in token && token.tokens) return visible(token.tokens, token.type === 'blockquote', layout);
        return token.type === 'text' ? token.raw.replace(references, decodeReference) : token.raw;
    }
  }).join(blocks ? '\n' : '');
}

const syntax = /(?:^|[^\\])(?:\\\\)*(?:[*_~`\[<$]|\\\n)/;
const indented = /^(?: {4}| {0,3}\t)/m;
const blockMarker = /^ {0,3}(?:>|(?:#{1,6}|[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$)/m;
const tableDivider = /^ {0,3}(?:\|[ \t]*)?:?-+:?[ \t]*\|/m;
const listStart = /^[ \t]*(?:[*+-]|[a-z\d]+[.)])[ \t]/i;
const listContinuation = /^(?:[ \t]|[*+-][ \t])/;
const hasBlocks = (text: string) => blockMarker.test(text) || numberedLine.test(text) || tableDivider.test(text) || text.includes('![');
const fence = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)/gm;
const decode = (text: string) => !/[&\\]/.test(text) ? text
  : text.replace(escapes, token => token[0] === '\\' ? token[1] : decodeReference(token));
const limit = 8192;
const marks = '*_~`[])<>$\\&';
const trimPlain = /[*_~`\[\]<>$\\&]/;

// Shorten long plain runs without splitting nested emphasis across lexer calls.
// Number the gaps because a link may hide its entire destination.
function sparseLine(source: string, lex: (text: string) => string, layout?: Layout) {
  if (/\uE000|&#(?:0{0,2}57344|x0{0,2}e000);/i.test(source)) return;
  const gaps: string[] = [];
  let start = 0, short = '';
  function shorten(index: number, run: string) {
    short += source.slice(start, index + 16) + '\uE000' + gaps.length + '\uE000';
    start = index + run.length - 16;
    gaps.push(run.slice(16, -16));
  }
  const lastBracket = source.lastIndexOf(']');
  // A long embedded image after dense markup still needs its destination shortened.
  const scanLimit = layout && source.includes('![') ? Math.max(limit, lastBracket + 3) : limit;
  // Keep long code and math spans intact when their contents resemble prose.
  const runs = /(?<![\\\x60])(\x60+)[^\x60\r\n]+\1(?!\x60)|(?<![\\$])([$]{1,2})[^$\r\n]+\2(?![$])|[^*_~\x60\[\]()<>$\\&\r\n]+|\[+/g;
  for (const { index, 0: part, 2: math } of source.matchAll(runs)) {
    if (short.length + index - start > scanLimit) break;
    // Unmatched opening brackets after the final link are plain text.
    if (part.length < 128 || part[0] === '[' && index < lastBracket) continue;
    const before = source[index - 1];
    if (math && startsPrice(source.slice(index), before)) continue;
    if (before === '<' && part.includes('@')) continue;
    if (before === '(' || before === '<') {
      // Preserve whitespace between the destination and optional title.
      for (const match of part.matchAll(/\S{128,}/g)) {
        if (short.length + index + match.index - start > scanLimit) break;
        shorten(index + match.index, match[0]);
      }
    } else shorten(index, part);
  }
  if (!gaps.length) return;
  return lex(short + source.slice(start)).replace(/\uE000(\d+)\uE000/g, (_, id) => gaps[Number(id)]);
}

// Keep the full lexer off long single-line runs. A repeated marker or an
// unclosed bracket must not make a search revisit the remaining document.
function longLine(source: string) {
  const inline = /(?<![\\`])(`+)([^`\n]+)\1|(?<![*_~\\])(\*{1,3}|_{1,3}|~{1,2})((?!\s)[^*_~\x60\[\]<>$\\\r\n]+(?<!\s))\3(?![*_~])|<u>([^<]+)<\/u>|\[([^\[\]\n]+)\]\(([^()\n]*)\)|(?<!\\)[$]([^$\n]+)[$]/giu;
  let start = 0, result = '';
  for (const match of source.matchAll(inline)) {
    if (match[8] && startsPrice(source.slice(match.index), source[match.index - 1])) continue;
    if (match[3]) {
      // A punctuation edge cannot open or close emphasis against a word.
      // Underscores also stay literal inside identifiers.
      const before = source[match.index - 1] ?? '', end = match.index + match[0].length;
      const after = source.slice(end, end + 2);
      if (match[3][0] === '_' && (/[\p{L}\p{N}]/u.test(before) || /^[^\s\p{P}\p{S}]/u.test(after))
        || /^[\p{P}\p{S}]/u.test(match[4]) && /[^\s\p{P}\p{S}]/u.test(before)
        || /[\p{P}\p{S}]$/u.test(match[4]) && /^[^\s\p{P}\p{S}]/u.test(after)) continue;
    }
    result += decode(source.slice(start, match.index)) + (match[2] ?? (match[8] ? '$' + match[8].trim() + '$' : decode(match[4] ?? match[5] ?? match[6])));
    start = match.index + match[0].length;
  }
  return result + decode(source.slice(start));
}

// An unbroken run can leave no safe split point. Keep the lexer available for nearby prose.
function isolatedRuns(text: string, tokenize: Tokenize, links?: Links, layout?: Layout) {
  const prose = (part: string) => part.length > limit * 2 ? longLine(part) : visible(tokenize(part, links, true), false, layout);
  let start = 0, result = '';
  for (const { index, 0: run } of text.matchAll(/\S+/g)) {
    if (run.length < limit) continue;
    result += prose(text.slice(start, index)) + longLine(run);
    start = index + run.length;
  }
  return result + prose(text.slice(start));
}

// Cut dense paragraphs in plain text, keeping links, code and nested styles together.
function denseLine(text: string, tokenize: Tokenize, links?: Links, layout?: Layout) {
  const boundary = /(?<=[\s。！？、，；：])|(?<=[\p{L}\p{N}_])(?=[\p{L}\p{N}])/u;
  const separator = /[\s。！？、，；：\p{Lo}\[\]\x60<>$\\]/u;
  if (!/[\s。！？、，；：]|\p{Lo}\p{Lo}|\)\[|\]\[|[)*~>\x60]\p{Lo}/u.test(text)) return longLine(text);
  function cut(part: string) {
    const tokens = tokenize(part, links, true);
    const minimum = limit / 2, maximum = part.length - 256;
    let pos = 0;
    for (const [i, token] of tokens.entries()) {
      if (pos >= maximum) break;
      if (token.type === 'text' && pos + token.raw.length >= minimum) {
        const skip = Math.max(0, minimum - pos);
        const split = token.raw.slice(skip).search(boundary);
        if (split >= 0) {
          const end = skip + split;
          if (pos + end > maximum) break;
          return { used: pos + end, text: visible(tokens.slice(0, i), false, layout) + token.raw.slice(0, end).replace(references, decodeReference) };
        }
      }
      pos += token.raw.length;
      if (pos < minimum || pos > maximum) continue;
      // Links and single letters can leave no gap inside a text token.
      const next = tokens[i + 1];
      if (token.type === 'link' && next?.type === 'link'
        || token.type !== 'text' && next?.type === 'text' && /^[\p{L}\p{N}]/u.test(next.raw)) {
        return { used: pos, text: visible(tokens.slice(0, i + 1), false, layout) };
      }
    }
  }
  const cache = new Map<string, { used: number; text: string }>();
  let start = 0, result = '';
  while (text.length - start > limit) {
    const part = text.slice(start, start + limit);
    // Avoid repeated delimiter scans inside a single long word. Resume at the next word boundary.
    if (!separator.test(part)) {
      const rest = text.slice(start + limit);
      const offset = rest.search(separator);
      if (offset < 0) return result + longLine(text.slice(start));
      if (/^[\s。！？、，；：\p{Lo}]/u.test(rest.slice(offset))) {
        const end = start + limit + offset;
        result += longLine(text.slice(start, end));
        start = end;
        continue;
      }
    }
    let step = cache.get(part);
    if (!step) {
      step = cut(part);
      if (step) {
        if (cache.size < 64) cache.set(part, step);
      } else {
        // Allow one longer span to close without losing the rest of the paragraph.
        const wider = text.slice(start, start + limit * 2);
        if (start + wider.length === text.length) return result + visible(tokenize(wider, links, true), false, layout);
        step = cut(wider);
        if (!step) return result + isolatedRuns(text.slice(start), tokenize, links, layout);
      }
    }
    result += step.text;
    start += step.used;
  }
  return result + visible(tokenize(text.slice(start), links, true), false, layout);
}

type Tokenize = (text: string, links?: Links, inline?: boolean) => Token[];

function searchBlocks(text: string, links?: Links, inline = false, layout?: Layout) {
  const lexer = new parser.Lexer(parser.defaults);
  if (links) lexer.tokens.links = links;
  if (inline) return lexer.inlineTokens(text);
  const tokens = lexer.lex(text);
  if (layout && /[a-z\d][.)][ \t]/i.test(text)) {
    unwrapOrdinals(tokens, value => lexer.inlineTokens(value), body => searchBlocks(body, lexer.tokens.links));
  }
  return tokens;
}

// A definition and the text referring to it need separate lines.
function referencesIn(source: string) {
  if (!source.includes(']:') || !source.includes('[') || !/[^\n]\n+[^\n]/.test(source)) return;
  // Keep possible definitions and their list, code and HTML context.
  // One placeholder ends a list even when many plain paragraphs are skipped.
  let start = 0, definitions = '', plain = false;
  for (const gap of source.matchAll(/\n{2,}|$/g)) {
    const part = source.slice(start, gap.index);
    if (/\]:|`{3}|~{3}|[<>]|^(?:[ \t]|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$))/m.test(part)) {
      definitions += part + gap[0];
      plain = false;
    } else if (!plain && definitions) {
      definitions += '.\n\n';
      plain = true;
    }
    start = gap.index + gap[0].length;
  }
  const lexer = new parser.Lexer(parser.defaults);
  try {
    lexer.blockTokens(definitions);
    return lexer.tokens.links;
  } catch { return; }
}

function prose(source: string, tokenize: Tokenize, blocks?: Layout) {
  if (source.includes('\r')) source = source.replace(/\r\n?/g, '\n');
  const links = source.length > limit ? referencesIn(source) : undefined;
  const parse = (text: string) => tokenize === searchBlocks
    ? searchBlocks(text, links, false, blocks) : tokenize(text, links);
  function lex(text: string) {
    try { return visible(parse(text), true, blocks); }
    catch { return text; }
  }
  if (!blocks && !/[&\\*_~`\[<$]/.test(source)) return source;
  if (!blocks && !syntax.test(source) && !indented.test(source)) return decode(source);
  if (source.length <= limit) return lex(source);

  // Keep linked labels next to emphasis in the lexer. Otherwise strip simple
  // links and word-only emphasis only when every marker is accounted for.
  if (!blocks && /[\[*]/.test(source) && !/[\\`~$<]|[!*]\[|\)\*/.test(source) && !indented.test(source)) {
    // Repeated groups can exhaust the regex stack on very long URLs or phrases.
    const labels = source.replace(/\[([^\[\]\n]+)\]\([^()\s]*(?:\([^()\s]*\)[^()\s]*)?\)/g, '$1');
    if (!/[\[_]/.test(labels)) {
      const flat = labels.replace(/(?<!\*)\*\*([\p{L}\p{M}\p{N}]+)\*([\p{L}\p{M}\p{N}]+)\*\*\*(?!\*)/gu, '$1$2')
        .replace(/(?<!\*)(\*{1,2})((?! )[\p{L}\p{M}\p{N} ]+(?<! ))\1(?!\*)/gu, '$2');
      if (!flat.includes('*')) return decode(flat);
    }
  }

  // Keep the lexer available for sparse formatting even in a long paragraph.
  if (!blocks) {
    const first = source.search(trimPlain);
    const last = Math.max(...Array.from(marks, mark => source.lastIndexOf(mark)));
    const from = Math.max(0, first - 128), to = Math.min(source.length, last + 128);
    if (to - from <= limit && !indented.test(source)) {
      return source.slice(0, from) + lex(source.slice(from, to)) + source.slice(to);
    }
  }

  const previous = new Map<string, string>();
  function block(text: string): string {
    if (!syntax.test(text) && !indented.test(text) && !(blocks && hasBlocks(text))) return decode(text);
    if (indented.test(text) && !/[\r\n]/.test(text)) return text;
    if (text.length > limit) {
      try {
        const dense = (line: string) => denseLine(line, tokenize, links, blocks);
        return sparseLine(text, line => line.length <= limit ? lex(line) : dense(line), blocks) ?? dense(text);
      } catch { return longLine(text); }
    }
    const cached = previous.get(text);
    if (cached !== undefined) return cached;
    const value = lex(text);
    if (previous.size < 64) previous.set(text, value);
    return value;
  }

  function paragraphs(text: string) {
    if (text.length <= limit) return block(text);
    const tables = blocks && tableDivider.test(text);
    let start = 0, result = '', header = '';
    function chunk(part: string) {
      // Continue a long table with its original column count, without indexing the header twice.
      if (tables && part.length <= limit && (header || tableDivider.test(part))) {
        try {
          const tokens = parse(header + part);
          if (header && tokens[0]?.type === 'table') tokens[0].header = [];
          const last = tokens.at(-1);
          header = last?.type === 'table' ? last.raw.split('\n', 2).join('\n') + '\n' : '';
          return visible(tokens, true, blocks);
        } catch { /* Fall back to the regular bounded search. */ }
      }
      header = '';
      return block(part);
    }
    for (const end of text.matchAll(/\n+/g)) {
      const size = end.index - start;
      if (end[0].length === 1 && (text[end.index - 1] === '\\' || size < limit / 2 || tables && size < limit
        && tableDivider.exec(text.slice(end.index + 1, start + limit))?.index === 0)) continue;
      // Keep checkboxes and indented continuations with their parent list.
      const next = end.index + end[0].length;
      if (size < limit / 2 && listStart.test(text.slice(start, start + 32)) && listContinuation.test(text.slice(next, next + 2))) continue;
      result += chunk(text.slice(start, end.index)) + end[0];
      if (end[0].length > 1) header = '';
      start = next;
    }
    return result + chunk(text.slice(start));
  }

  // Fenced blocks may contain blank lines and delimiters that resemble markup.
  let start = 0, result = '', delimiter = '';
  for (const { 0: raw, 1: run, 2: suffix, index } of source.matchAll(fence)) {
    if (delimiter) {
      if (!run.startsWith(delimiter) || suffix.trim()) continue;
      result += source.slice(start, index);
      start = index + raw.length;
      delimiter = '';
    } else if (run[0] === '~' || !suffix.includes('`')) {
      result += paragraphs(source.slice(start, index));
      start = index + raw.length;
      delimiter = run;
    }
  }
  const rest = source.slice(start);
  return result + (delimiter ? rest : paragraphs(rest));
}

// Bound work on long repeated runs with a short search term.
const includes = (body: string, term: string) => body.length > 65536 && term.length > 1 && term.length < 8
  ? body.lastIndexOf(term) >= 0 : body.includes(term);

// Text copied from a rendered equation can have extra lines around the delimiters.
function searchLines(value: string) {
  const text = value.replace(/\$\$([^$]+)\$\$/g, (_, math: string) => '\n$$' + math.trim() + '$$\n');
  return text.replace(/[ \t\r\n]+/g, gap => /[\r\n]/.test(gap) ? '\n' : gap).trim();
}

export function createDocumentSearch(locale: string, tokenize: Tokenize = searchBlocks) {
  type Body = { source: string; raw: string; text?: string; blocks?: boolean; rawLines?: string; textLines?: string; tableLines?: string };
  const cache = new WeakMap<WritingRevision, Body>();
  const normalize = (value: string) => value.normalize('NFC').toLocaleLowerCase(locale);
  function inlineText(body: Body) {
    if (body.text === undefined) {
      const text = prose(body.source, tokenize);
      body.text = text === body.source ? body.raw : normalize(text);
    }
    return body.text;
  }
  let lastQuery = '', lines = '';
  function matches(row: WritingRevision, query: string) {
    if (!query || normalize(row.title).includes(query) || normalize(row.folder).includes(query)) return true;
    let body = cache.get(row);
    if (body?.source !== row.markdown) {
      body = { source: row.markdown, raw: normalize(row.markdown) };
      cache.set(row, body);
    }
    // Keep source searches, including link targets, and decode imports only on a miss.
    if (includes(body.raw, query)) return true;
    if (query !== lastQuery) {
      lastQuery = query;
      lines = /[\r\n\t]/.test(query) ? searchLines(query) : '';
    }
    // Inline decoding alone can strip a literal list label from a pasted range.
    if (!lines) {
      const text = inlineText(body);
      return text !== body.raw && includes(text, query);
    }
    body.rawLines ??= searchLines(body.raw);
    if (includes(body.rawLines, lines)) return true;
    // Only pasted lines need block markers removed. Keep single-line searches on the fast path.
    const tabbed = lines.includes('\t');
    const layouts: Layout[] = tabbed ? ['tableLines'] : ['textLines'];
    // A Word range separates cells with newlines and keeps literal tabs in paragraphs.
    if (tabbed && lines.includes('\n') && body.source.includes('|')) layouts.push('textLines');
    for (const layout of layouts) {
      if (body[layout] === undefined) {
        body.blocks ??= hasBlocks(body.source);
        const text = body.blocks ? normalize(prose(body.source, tokenize, layout)) : inlineText(body);
        body[layout] = text === body.raw ? body.rawLines : searchLines(text);
      }
      if (body[layout] !== body.rawLines && includes(body[layout], lines)) return true;
    }
    return false;
  }
  return { normalize, matches };
}
