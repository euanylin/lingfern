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

// Anchor repeated text after the rendered prefix of the selected block.
export function selectedRange(markdown: string, text: string, prefix: string, span?: Range) {
  if (!span) return uniqueRange(markdown, text);
  if (!normalize(prefix)) return tolerantRange(markdown, text, span.start, span.end);
  const before = tolerantRange(markdown, prefix, span.start, span.end);
  if (before) {
    const hit = tolerantRange(markdown, text, before.end, span.end);
    if (hit && !normalize(markdown.slice(before.end, hit.start))) return hit;
  }
  return uniqueRange(markdown, text, span.start, span.end);
}

export function blockOffsets(blocks: string[]): Range[] {
  const ranges: Range[] = [];
  let offset = 0;
  for (const [index, block] of blocks.entries()) {
    if (index) offset += 2;
    ranges.push({ start: offset, end: offset + block.length });
    offset += block.length;
  }
  return ranges;
}
