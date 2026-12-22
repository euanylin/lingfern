const syntax = new Set(['*', '_', '~', '`', '>', '#', '|']);
const space = (character: string) => /\s/.test(character);

export const normalize = (text: string) => text.replace(/[*_~`>#|]/g, '').replace(/\s+/g, ' ').trim();

export type Range = { start: number; end: number };
type WordPoint = { paragraph: number; offset: number };
export type WordSelection = { anchor: WordPoint; head: WordPoint; text: string };
export type DocumentSelection = Range & { source: string; word?: WordSelection };
export type DocumentCursor = {cursor:WordPoint;source:string};
export type ReportSelection = (selection?: DocumentSelection | DocumentCursor | null) => void;

// Repeated paragraphs are safe to address by position only when the entire
// visible paragraph sequence agrees with the stored source, in order.
export function orderedRange(markdown: string, paragraphs: readonly { text: string; acceptedText: string }[], word: WordSelection) {
  if (!word.text.trim()) return;
  const [from, to] = [word.anchor, word.head].sort((a,b) => a.paragraph - b.paragraph || a.offset - b.offset);
  if (from.paragraph < 0 || to.paragraph >= paragraphs.length) return;
  const content = markdown.matchAll(/[^\r\n]+/g);
  const lines = paragraphs.map(({text})=>{
    const line = text ? content.next().value : undefined;
    if (!line || line[0] === text) return line;
    const prefix = /^(?:#{1,6}|[-+*>]|\d+[.)])[ \t]+/.exec(line[0])?.[0];
    if (!prefix) return line;
    const rest = line[0].slice(prefix.length);
    return rest === text || rest.replace(/\*|~~|_|<\/?u>/gi,'') === text
      ? {0:rest,index:line.index+prefix.length} : line;
  });
  if (!content.next().done || paragraphs.some(({text,acceptedText},i) =>
    text !== acceptedText || (text && text !== lines[i]?.[0] && lines[i]?.[0].replace(/\*|~~|_|<\/?u>/gi,'') !== text))) return;
  const first = lines[from.paragraph], last = lines[to.paragraph];
  if (first && last && from.offset===0 && to.offset===paragraphs[to.paragraph].text.length
    && paragraphs.slice(from.paragraph,to.paragraph+1).map(p=>p.text).join('\n') === word.text.replace(/\r\n?/g,'\n')) {
    // Preserve paired inline markers, even when the same formatted
    // paragraph occurs twice. The block prefix stays outside the edit.
    return {start:first.index,end:last.index+last[0].length};
  }
  const edge = (point: WordPoint, end: boolean) => {
    const line = lines[point.paragraph];
    if (!line) return;
    const text = paragraphs[point.paragraph].text;
    if (point.offset < 0 || point.offset > text.length) return;
    if (line[0] === text) return line.index + point.offset;
    let cursor = 0;
    for (const item of line[0].matchAll(/~~|<\/?u>|[\s\S]/gi)) {
      if (item[0].length > 1 || item[0] === '*' || item[0] === '_') continue;
      if (cursor++ === point.offset - Number(end)) return line.index + item.index + Number(end);
    }
  };
  const start = edge(from,false), end = edge(to,true);
  if (start === undefined || end === undefined || end <= start) return;
  const selected = markdown.slice(start,end);
  // Leave ranges that cross a style boundary to the balanced fallback.
  if (selected.replace(/[\r\n]+/g,'\n') !== word.text.replace(/[\r\n]+/g,'\n')) return;
  return { start, end };
}

export function tolerantRange(markdown: string, text: string, from = 0, to = markdown.length): Range | undefined {
  const needle = normalize(text);
  if (!needle) return;
  const limit = Math.min(to, markdown.length);
  for (let start = Math.max(0, from); start <= limit - needle.length; start++) {
    if (markdown[start] !== needle[0]) continue;
    let cursor = start, matched = 0, last = start, gap = false;
    while (cursor < limit && matched < needle.length) {
      const character = markdown[cursor];
      if (syntax.has(character)) { cursor++; continue; }
      if (space(character)) {
        if (!gap && needle[matched] !== ' ') break;
        if (!gap) matched++;
        gap = true;
        cursor++;
        continue;
      }
      if (character !== needle[matched]) break;
      gap = false;
      matched++;
      last = cursor;
      cursor++;
    }
    if (matched === needle.length) return { start, end: last + 1 };
  }
}

export function uniqueRange(markdown: string, text: string, start = 0, end = markdown.length) {
  const hit = tolerantRange(markdown, text, start, end);
  return hit && !tolerantRange(markdown, text, hit.start + 1, end) ? hit : undefined;
}

// Use Word's offset only when the entire paragraph matches the stored text verbatim.
export function passageRange(markdown: string, paragraph: string, text: string, offset: number) {
  if (!text.trim()) return;
  const block = uniqueRange(markdown, paragraph);
  if (!block) return uniqueRange(markdown, text);
  const start = block.start + offset;
  if (markdown.slice(block.start, block.end) === paragraph && paragraph.slice(offset, offset + text.length) === text) {
    return { start, end: start + text.length };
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
