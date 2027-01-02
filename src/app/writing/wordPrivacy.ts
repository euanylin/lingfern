import { strToU8 } from 'fflate';
import { assistantSource } from '../../shared/writingAi';
import { linkLabel, writingBlocks, type WritingTokens } from './markdown';
import type { Range } from './offsets';
import { parseXml, word } from './wordRoundTrip';
import { hiddenWordRuns, linkedWordPart } from './wordVisibility';

type Parts = Record<string, Uint8Array>;
const main = 'word/document.xml';

// Only the disposable conversion copy may contain placeholders. A hidden
// hyperlink, field or drawing is removed as a unit, never flattened to text.
export function assistantWordCopy(files: Parts, original?: string) {
  if (linkedWordPart(files, '_rels/.rels', 'officeDocument', main) !== main) throw Error('WRITING_FORMAT');
  const xml = parseXml(files[main]);
  const root = xml.documentElement;
  if (root.namespaceURI !== word || root.localName !== 'document') throw Error('WRITING_FORMAT');
  const runs = hiddenWordRuns(files, root);
  const notes = ['footnoteReference','endnoteReference','commentReference'].some(name => root.getElementsByTagNameNS(word, name).length);
  // Punctuation at both ends keeps emphasis from escaping the marker.
  const prefix = original?.includes('lingfern-hidden:') ? ':lingfern-hidden:' + crypto.randomUUID() + ':' : ':lingfern-hidden:';
  const slots: string[] = [];
  let simple = true;
  for (const run of runs) {
    const content = [...run.children].filter(node => node.namespaceURI !== word || node.localName !== 'rPr');
    if (original !== undefined && run.parentElement?.localName === 'p' && content.length === 1 &&
        content[0].namespaceURI === word && content[0].localName === 't') {
      content[0].textContent = prefix + slots.push(content[0].textContent ?? '') + ':';
    } else {
      simple = false;
      run.remove();
    }
  }
  return { files: runs.size ? { ...files, [main]: strToU8(new XMLSerializer().serializeToString(xml)) } : files,
    sensitive: !!runs.size || notes, slots, prefix, simple };
}

function wordLinks(markdown: string) {
  const links: { text: string; target: string }[] = [];
  function visit(tokens: WritingTokens) {
    for (const token of tokens) {
      if (token.type === 'link') {
        if (!token.raw.startsWith('[') || !token.raw.includes('](')) continue;
        const label = linkLabel(token.raw, token.text, token.tokens);
        if (!label) throw Error('SCOPE');
        if (token.raw.startsWith('](', label.end)) {
          links.push({ text: token.text, target: token.raw.slice(label.end + 2, -1) });
        }
      } else if (token.type === 'list') {
        for (const item of token.items) visit(item.tokens);
      } else if (token.type === 'table') {
        for (const row of [token.header, ...token.rows]) for (const cell of row) visit(cell.tokens);
      } else if (token.type !== 'image' && 'tokens' in token && token.tokens) visit(token.tokens);
    }
  }
  visit(writingBlocks(markdown));
  return links;
}

// Nested blocks drop indentation and quote markers. Tag each label with its
// source offset, then verify it against the unmodified document.
function wordLinkTargets(markdown: string, prefix: string) {
  const links = wordLinks(markdown);
  if (!links.length) return [];
  const tagged = wordLinks(markdown.replaceAll('](', (_, at) => prefix + (at + 2) + ']('));
  if (links.length !== tagged.length) throw Error('SCOPE');
  const marker = new RegExp(prefix + '(\\d+)$');
  return links.map(({ target }, i) => {
    const start = Number(marker.exec(tagged[i].text)?.[1]);
    if (!start || !markdown.startsWith(target + ')', start)) throw Error('SCOPE');
    return { start, end: start + target.length };
  });
}

// A split selection already contains only visible text. Otherwise protect the
// destination before slicing, so a partial selection cannot expose part of a URL.
function privateWordText(markdown: string, range?: Range) {
  if (range?.split || !markdown.includes('](')) return assistantSource(markdown, range);
  const from = range?.start ?? 0, to = range?.end ?? markdown.length;
  const prefix = markdown.includes('lingfern-link:') ? 'lingfern-link:' + crypto.randomUUID() + ':' : 'lingfern-link:';
  const links: string[] = [], parts: string[] = [];
  let cursor = 0;
  for (const { start, end } of wordLinkTargets(markdown, prefix)) {
    if (end <= from || start >= to) continue;
    if (start < cursor || start - 2 < from || end + 1 > to) throw Error('SCOPE');
    const marker = prefix + links.push(markdown.slice(start, end));
    parts.push(markdown.slice(cursor, start), marker);
    cursor = end;
  }
  if (!links.length) return assistantSource(markdown, range);
  const masked = parts.join('') + markdown.slice(cursor);
  const source = assistantSource(masked, range && { start: from, end: to + masked.length - markdown.length });
  return { markdown: source.markdown, linkPrefix: prefix, restore(replacement: string) {
    // A destination moved into code, math or HTML would be exposed on restore.
    const targets = wordLinks(replacement).map(link => link.target).filter(target => target.startsWith(prefix));
    if (targets.length !== links.length) throw Error('SCOPE');
    let index = 0;
    const restored = replacement.replace(new RegExp(prefix + '(\\d+)', 'g'), (marker, n) => {
      if (n !== String(index + 1) || targets[index] !== marker) throw Error('SCOPE');
      return links[index++];
    });
    if (index !== links.length) throw Error('SCOPE');
    return source.restore(restored);
  } };
}

// Compare the restored body against the exact local index before translating
// a selection or applying a model edit. Keep the local notes suffix verbatim.
export function scopedWordSource(original: string, body: string, copy: ReturnType<typeof assistantWordCopy>, range?: Range) {
  const { prefix, simple } = copy;
  const slots = [...copy.slots];
  const token = new RegExp(prefix + '(\\d+):', 'g');
  function restore(text: string, checkRange = false) {
    let index = 0, delta = 0;
    const restored = text.replace(token, (marker, number, offset) => {
      if (number !== String(index + 1) || index >= slots.length) throw Error('SCOPE');
      const start = offset + delta;
      // A formatted neighbour may have forced a character reference at
      // either edge. Only reproduce it if it is in the exact local index.
      if (checkRange) {
        let extra = 0;
        slots[index] = slots[index].replace(/^.|.$/gu, (char, position) => {
          const ref = '&#' + char.codePointAt(0) + ';';
          if (!original.startsWith(ref, start + position + extra)) return char;
          extra += ref.length - char.length;
          return ref;
        });
      }
      const value = slots[index++];
      if (checkRange && range && range.start < start + value.length && range.end > start) throw Error('SCOPE');
      delta += value.length - marker.length;
      return value;
    });
    if (index !== slots.length) throw Error('SCOPE');
    return restored;
  }
  const indexed = restore(body, true);
  const aligned = simple && original.startsWith(indexed);
  if (range) {
    if (!aligned || range.end > indexed.length) throw Error('SCOPE');
    return privateWordText(original, range);
  }
  const source = privateWordText(body);
  return { ...source, restore(replacement: string) {
    if (!aligned) throw Error('SCOPE');
    // Moving a placeholder into another paragraph may make a hidden run
    // visible on write-back. Leave every affected line in place.
    if (slots.length) {
      const lines = replacement.split('\n');
      if (source.markdown.split('\n').some((line, i) => line.includes(prefix) && line !== lines[i])) throw Error('SCOPE');
    }
    return restore(source.restore(replacement)) + original.slice(indexed.length);
  } };
}

export async function wordAssistantSource(files: Parts, markdown: string, range?: Range) {
  const copy = assistantWordCopy(files, markdown);
  if (!copy.sensitive) return privateWordText(markdown, range);
  const { hasEmptyParagraphs, wordMarkdown } = await import('./formats');
  // Match older projections only if every hidden slot and the notes suffix round-trip.
  const body = await wordMarkdown(copy.files, hasEmptyParagraphs(markdown), true, candidate => {
    try {
      const source = scopedWordSource(markdown, candidate, copy);
      return source.restore(source.markdown) === markdown;
    } catch { return false; }
  });
  return scopedWordSource(markdown, body, copy, range);
}
