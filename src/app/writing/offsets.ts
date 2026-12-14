const syntax = new Set(['*', '_', '~', '`', '>', '#', '|']);
const space = (character: string) => /\s/.test(character);

const normalize = (text: string) => text.replace(/[*_~`>#|]/g, '').replace(/\s+/g, ' ').trim();

export type Range = { start: number; end: number };
export type DocumentSelection = Range & { source: string };
export type ReportSelection = (selection?: DocumentSelection | null) => void;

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
