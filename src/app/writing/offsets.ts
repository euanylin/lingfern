import { decodeHtmlEntities } from '@tiptap/core';
import { linkLabel, writingLexer, type WritingTokens } from './markdown';

const syntax = new Set(['*', '_', '~', '`', '>', '#', '|']);
const space = (character: string) => /\s/.test(character);

export const normalize = (text: string) => text.replace(/[*_~`>#|]/g, '').replace(/\s+/g, ' ').trim();

type Bounds = { start: number; end: number };
// Split edits use source bounds for the enclosing text and visible offsets for its two edges.
export type Range = Bounds & { split?: Bounds & { from: number; to: number; text: string } };
type WordPoint = { paragraph: number; offset: number };
export type WordSelection = { anchor: WordPoint; head: WordPoint; text: string };
export type DocumentSelection = Range & { source: string; word?: WordSelection };
export type DocumentCursor = {cursor:WordPoint;source:string};
export type ReportSelection = (selection?: DocumentSelection | DocumentCursor | null) => void;

type Escapes = ReadonlyMap<number, { raw: string; width: number }>;

// A visible character can span an entire Markdown escape or HTML reference.
function sourceRange(markdown: string, locate: (display: string, literal?: Escapes) => Range | undefined, from = 0, to = markdown.length) {
  const start = Math.max(0, from);
  const source = markdown.slice(start, Math.max(start, to));
  if (!start && !/[&\\]/.test(source)) return locate(source);
  const code = inlineCodeRanges(source);
  let next = 0;
  let removed = 0;
  const literal = new Map<number, { raw: string; width: number }>();
  // CommonMark backslash escapes cover ASCII punctuation only.
  const display = source.replace(/\\[!-/:-@[-`{-~]|&(?:amp|lt|gt|quot|#(?:\d{1,7}|[xX][\da-fA-F]{1,6}));/g, (ref, index) => {
    while (next < code.length && code[next].end <= index) next++;
    if (next < code.length && code[next].start <= index) return ref;
    const char = ref[0] === '\\' ? ref[1] : decodeHtmlEntities(ref);
    literal.set(index - removed, { raw: ref, width: char.length });
    removed += ref.length - char.length;
    return char;
  });
  const match = locate(display, literal);
  if (!match) return;
  // Translate the enclosing block and selection in a single ordered pass.
  const {split} = match;
  const positions = split ? [split.start, match.start, match.end, split.end] : [match.start, match.end];
  let cursor = 0, shift = start;
  for (const [at, {raw, width}] of literal) {
    while (cursor < positions.length && positions[cursor] <= at) positions[cursor++] += shift;
    if (cursor === positions.length) break;
    if (positions[cursor] < at + width) return;
    shift += raw.length - width;
  }
  while (cursor < positions.length) positions[cursor++] += shift;
  if (!split) return { start: positions[0], end: positions[1] };
  return { start: positions[1], end: positions[2], split: { ...split, start: positions[0], end: positions[3] } };
}

type Marker = Bounds & { open: boolean; link?: boolean; image?: string };
type Paragraph = { text: string; acceptedText: string };
type Picture = Bounds & { offset: number; alt: string };
type Line = { raw: string; index: number; markers: Marker[]; base?: number; images?: Picture[] };

// Follow parsed pairs, including adjacent closing and opening stars.
function lineMarkers(lexer: ReturnType<typeof writingLexer>, line: string, index: number, literal?: Escapes, code?: Bounds[]) {
  if (!/[*_~`\[]|<\/?u>/i.test(line)) return [];
  // Resolve references against the exact source key, then return visible offsets.
  const escapes: { at: number; extra: number }[] = [];
  let extra = 0;
  const source = literal?.size ? line.replace(/./gsu, (c, i) => {
    const raw = literal.get(index + i)?.raw;
    if (!raw) return c;
    escapes.push({ at: i + extra, extra: raw.length - c.length });
    extra += raw.length - c.length;
    return raw;
  }) : line;
  const markers: Marker[] = [];
  function visit(tokens: WritingTokens, cursor: number) {
    for (const token of tokens) {
      const { raw, type } = token;
      const end = cursor + raw.length;
      const link = type === 'link' && raw.startsWith('[');
      if (link || type === 'codespan' || type === 'strong' || type === 'em' || type === 'del' || type === 'underline') {
        if (type === 'codespan') code?.push({ start:index + cursor, end:index + end });
        const first = cursor + (link ? 1 : type === 'underline' ? 3 : (raw.length - token.text.length) / 2);
        const label = link ? linkLabel(raw, token.text, token.tokens) : undefined;
        if (!link || label) {
          const last = label ? cursor + label.end : first + token.text.length;
          markers.push({ start: cursor, end: first, open: true, link });
          const children = label?.tokens ?? ('tokens' in token ? token.tokens : undefined);
          if (children) visit(children, first);
          markers.push({ start: last, end, open: false, link });
        }
      } else if (type === 'image') {
        markers.push({ start: cursor, end, open: false, image: token.text });
      } else if (type === 'html' && /^<\/?u>$/i.test(raw)) {
        markers.push({ start: cursor, end, open: raw[1] !== '/' });
      }
      cursor = end;
    }
  }
  visit(lexer.inlineTokens(source), 0);
  if (!escapes.length) return markers;
  let next = 0, removed = 0;
  function visible(offset: number) {
    while (next < escapes.length && escapes[next].at < offset) removed += escapes[next++].extra;
    return offset - removed;
  }
  for (const marker of markers) {
    marker.start = visible(marker.start);
    marker.end = visible(marker.end);
  }
  return markers;
}

// Backslashes and character references are literal inside inline code.
function inlineCodeRanges(source: string) {
  const ranges: Bounds[] = [];
  if (!source.includes('`') || !/[&\\]/.test(source)) return ranges;
  const lexer = writingLexer(source);
  for (const {0:line, index} of source.matchAll(/[^\r\n]+/g)) {
    if (line.includes('`') && /[&\\]/.test(line)) lineMarkers(lexer, line, index, undefined, ranges);
  }
  return ranges;
}

function boundaries(line: Line, visibleOffset: number) {
  const positions = new Map<number | undefined, number>();
  const stack: number[] = [];
  let offset = visibleOffset + (line.base ?? 0);
  for (const mark of line.markers) {
    if (offset <= mark.start) positions.set(stack.at(-1), line.index + offset);
    if (offset < mark.start) return positions;
    if (mark.image !== undefined) {
      if (offset === mark.start) return positions;
      offset += mark.end - mark.start - 1;
      continue;
    }
    if (mark.open) stack.push(line.index + mark.start);
    else stack.pop();
    offset += mark.end - mark.start;
  }
  return positions.set(stack.at(-1), line.index + offset);
}

function endpoints(paragraphs: readonly Paragraph[], word: WordSelection) {
  const [from, to] = [word.anchor, word.head].sort((a,b) => a.paragraph - b.paragraph || a.offset - b.offset);
  if (!word.text.trim() || word.text.includes('\uFFFC') || [from,to].some(({ paragraph,offset }) =>
    !Number.isInteger(paragraph) || !Number.isInteger(offset) || !paragraphs[paragraph] ||
    offset < 0 || offset > paragraphs[paragraph].text.length ||
    /[\uD800-\uDBFF]/.test(paragraphs[paragraph].text[offset-1]) && /[\uDC00-\uDFFF]/.test(paragraphs[paragraph].text[offset]))) return;
  const selected = paragraphs.slice(from.paragraph, to.paragraph + 1);
  if (selected.some(row => row.text !== row.acceptedText)) return;
  const visible = selected.map(({text}) => text);
  visible[visible.length - 1] = visible.at(-1)!.slice(0, to.offset);
  visible[0] = visible[0].slice(from.offset);
  if (visible.join('\n') === word.text.replace(/\r\n?/g,'\n')) return { from, to, visible };
}

// Repeated paragraphs are safe to address by position only after checking the entire sequence.
export function orderedRange(markdown: string, paragraphs: readonly Paragraph[], word: WordSelection) {
  const points = endpoints(paragraphs, word);
  if (points) return sourceRange(markdown, (source, literal) => orderedSourceRange(markdown, source, paragraphs, points, literal));
}

function orderedSourceRange(original: string, markdown: string, paragraphs: readonly Paragraph[], {from, to}: {from:WordPoint; to:WordPoint}, literal?: Escapes, local = false, selectedText?: string) {
  const lexer = writingLexer(original);
  function align(raw: string, index: number, text: string): Line | undefined {
    if (raw === text) return { raw, index, markers:[] };
    const markers = lineMarkers(lexer, raw, index, literal);
    let value = '', cursor = 0;
    const images: Picture[] = [];
    for (const mark of markers) {
      value += raw.slice(cursor, mark.start);
      if (mark.image !== undefined) {
        images.push({ start: mark.start, end: mark.end, offset: value.length, alt: mark.image });
        value += '\uFFFC';
      }
      cursor = mark.end;
    }
    value += raw.slice(cursor);
    if (value === text) return { raw, index, markers, images };
    // Text projections split at images and prefix the following text with the alt label.
    // An alt label is never an editable Word run.
    if (local && images.length) {
      let start = 0, alt = '', match: Line | undefined;
      for (const image of [...images, { offset:value.length, alt:'' }]) {
        if (text === alt + value.slice(start, image.offset)) {
          if (match || from.offset < alt.length) return;
          match = { raw, index, markers, images, base:start - alt.length };
        }
        start = image.offset + 1;
        alt = image.alt;
      }
      return match;
    }
  }
  function* sourceLines() {
    let index = 0;
    for (const newline of markdown.matchAll(/[\r\n]/g)) {
      if (literal?.has(newline.index)) continue;
      if (newline.index > index) yield { index, raw:markdown.slice(index, newline.index) };
      index = newline.index + 1;
    }
    if (index < markdown.length) yield { index, raw:markdown.slice(index) };
  }
  function match({raw,index}: {raw:string; index:number}, text: string) {
    const prefix = /^(?:#{1,6}|[-+*>]|\d+[.)])[ \t]+/.exec(raw)?.[0];
    return (prefix && align(raw.slice(prefix.length), index + prefix.length, text)) || align(raw, index, text);
  }
  let first: Line | undefined, last: Line | undefined;
  if (local) {
    const block = paragraphs[from.paragraph];
    if (block.text !== block.acceptedText) return;
    for (const line of sourceLines()) {
      const candidate = match(line, block.text);
      if (!candidate) continue;
      if (first) return;
      first = last = candidate;
    }
  } else {
    const content = sourceLines();
    for (const [i, {text,acceptedText}] of paragraphs.entries()) {
      if (text !== acceptedText) return;
      if (!text) continue;
      const line = content.next().value;
      const found = line && match(line, text);
      if (found) {
        if (i === from.paragraph) first = found;
        if (i === to.paragraph) last = found;
      } else {
        // The Markdown index can put each inline Word image in a separate block.
        if (!line || !text.includes('\uFFFC')) return;
        for (const {0:part, index} of text.matchAll(/\uFFFC|[^\uFFFC]+/g)) {
          const raw = index ? content.next().value : line;
          const segment = raw && match(raw, part);
          if (!segment) return;
          if (part === '\uFFFC') {
            if (segment.markers.length !== 1 || segment.markers[0].image === undefined) return;
            continue;
          }
          segment.base = -index;
          if (i === from.paragraph && from.offset >= index && from.offset < index + part.length) first = segment;
          if (i === to.paragraph && to.offset > index && to.offset <= index + part.length) last = segment;
        }
      }
    }
    if (!content.next().done) return;
  }
  if (!first || !last) return;
  if (from.offset === 0 && to.offset === paragraphs[to.paragraph].text.length && (first !== last || !first.markers.some(mark => mark.link || mark.image !== undefined))) {
    return { start:first.index, end:last.index+last.raw.length };
  }
  // Include a delimiter only when its matching partner is selected.
  const left = boundaries(first, from.offset), right = boundaries(last, to.offset);
  let selected: Range | undefined;
  for (const [run,start] of left) {
    const end = right.get(run);
    if (end !== undefined && start < end && (!selected || end - start < selected.end - selected.start)) selected = { start, end };
  }
  if (selected || !selectedText) return selected;
  // Different parent marks require a structured edit, never a raw splice.
  const start = Math.max(...left.values()), end = Math.min(...right.values());
  if (start >= end) return;
  // Keep image syntax and block prefixes outside the reserialized text.
  function segment(line: Line, offset: number) {
    const position = offset + (line.base ?? 0);
    let index = 0, base = 0, limit = line.raw.length;
    for (const image of line.images ?? []) {
      if (image.offset >= position) { limit = image.start; break; }
      index = image.end;
      base = image.offset + 1;
    }
    return { start: line.index + index, end: line.index + limit, position: position - base };
  }
  const a = segment(first, from.offset), b = segment(last, to.offset);
  if (a.start > start || end > b.end || first === last && a.start !== b.start) return;
  return { start, end, split: { start: a.start, end: b.end, from: a.position, to: b.position, text: selectedText } };
}

export function wordSelectionRange(markdown: string, paragraphs: readonly Paragraph[], word: WordSelection) {
  const points = endpoints(paragraphs, word);
  if (!points) return;
  const {from,to} = points;
  const block = paragraphs[from.paragraph], single = from.paragraph === to.paragraph;
  const ordered = sourceRange(markdown, (source,literal) => {
    const selected = points.visible.join('\n\n');
    const hit = orderedSourceRange(markdown, source, paragraphs, points, literal, false, selected);
    if (hit || !single || paragraphs.some((row,i) => i !== from.paragraph && row.text === block.text)) return hit;
    return orderedSourceRange(markdown, source, paragraphs, points, literal, true, selected);
  });
  if (ordered || block.text.includes('\uFFFC') || paragraphs[to.paragraph].text.includes('\uFFFC')) return ordered;
  // A unique spelling alone cannot identify text in a link, note or repeated paragraph.
  if (single && (block.text.indexOf(word.text) !== block.text.lastIndexOf(word.text)
    || paragraphs.some((row,i) => i !== from.paragraph && row.text.includes(word.text)))) return;
  const hit = single ? passageRange(markdown, block.acceptedText, word.text, from.offset) : uniqueRange(markdown, word.text);
  if (!hit) return;
  const left = markdown.lastIndexOf('\n', hit.start - 1) + 1;
  const right = markdown.indexOf('\n', hit.end);
  if (/\][(:\[]/.test(markdown.slice(left, right < 0 ? undefined : right))) return;
  return sourceRange(markdown, text => text.replace(/[\r\n]+/g,'\n') === word.text.replace(/[\r\n]+/g,'\n')
    ? { start:0, end:text.length } : undefined, hit.start, hit.end);
}

function findText(markdown: string, text: string, unique = false): Range | undefined {
  const needle = normalize(text);
  if (!needle || needle.length > markdown.length) return;
  // Normalize once to avoid rescanning long repeated prefixes at every character.
  const value = normalize(markdown);
  const start = value.indexOf(needle);
  if (start < 0 || (unique && value.indexOf(needle, start + 1) >= 0)) return;
  const end = start + needle.length;
  if (value === markdown) return { start, end };
  let offset = 0, first = 0;
  for (let i = 0; i < markdown.length; i++) {
    const char = markdown[i];
    if (syntax.has(char) || (space(char) && value[offset] !== ' ')) continue;
    if (offset === start) first = i;
    if (++offset === end) return { start: first, end: i + 1 };
  }
}

export function tolerantRange(markdown: string, text: string, from = 0, to = markdown.length) {
  return sourceRange(markdown, source => findText(source, text), from, to);
}

export function uniqueRange(markdown: string, text: string, start = 0, end = markdown.length) {
  return sourceRange(markdown, source => findText(source, text, true), start, end);
}

// Only trust the Word offset when the decoded paragraph matches exactly.
export function passageRange(markdown: string, paragraph: string, text: string, offset: number) {
  if (!text.trim()) return;
  const block = uniqueRange(markdown, paragraph);
  if (!block) return uniqueRange(markdown, text);
  if (offset >= 0 && paragraph.slice(offset, offset + text.length) === text) {
    const exact = sourceRange(markdown, display => display === paragraph
      ? { start: offset, end: offset + text.length } : undefined, block.start, block.end);
    if (exact) return exact;
  }
  const hit = uniqueRange(markdown, text, block.start, block.end);
  if (!hit || text !== paragraph) return hit;
  // Include paired emphasis at the boundary when replacing a whole formatted paragraph.
  const left = markdown.lastIndexOf('\n', hit.start - 1) + 1;
  const right = markdown.indexOf('\n', hit.end);
  const line = markdown.slice(left, right < 0 ? undefined : right);
  return !/^[#>|*+\d-]/.test(line) && normalize(line) === normalize(text)
    ? { start: left, end: left + line.length } : hit;
}
