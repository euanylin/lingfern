import { renderToString } from 'katex';
import { strFromU8, strToU8, zipSync } from 'fflate';
import { encodeBase64 } from '../../shared/base64';
import { fileNamePrefix, portableFileName } from '../../shared/exportName';
import { officeImageLimit, officePackageLimits, wordMime, writingAttachmentTextLimit, writingContent, writingDocxLimit,
  writingDocumentLimit, writingFolderLimit, writingLimit, writingTitleLimit, type WritingRevision } from '../../shared/writing';
import { graphemePrefix } from '../../shared/graphemes';
import { unpackZip } from '../../data/zip';
import { downloadBlob, downloadTextFile } from '../downloadTextFile';
import { decodeWritingText, readWritingText, fileStem, safeStem, type ChooseZipFolder } from './files';
import { loadOfficeImport, loadWordReader } from './wordReader';
import { cleanWritingHtml, escapeLineEnds, htmlToMarkdown, markdownToHtml, plainText, protectParagraphMarkdown } from './markdown';

export { wordSelectionRange } from './offsets';
export type Format = 'md' | 'txt' | 'html' | 'json' | 'rtf' | 'docx' | 'odt';

const zipImportLimit = { ...officePackageLimits, maxFiles: writingDocumentLimit };

const textExtensions = new Set(['md', 'markdown', 'txt', 'text']);

// Stop the Markdown autolinker from treating punctuation escapes as part of a literal URL.
const escapeMarkdown = (text: string) => text.replaceAll('&', '&amp;')
  .replace(/[\\`*_{}\[\]()#+\-.!|<>~$]/g, '\\$&').replaceAll('://', '&#58;//');

function literalLines(text: string, hardBreaks = false, previous = false) {
  const literal = protectParagraphMarkdown(text, previous);
  // A paragraph boundary consumes two newlines. Keep an unpaired newline as text.
  return literal.replace(/\n+/g, (run, start) => {
    if (run.length === 1 && start > 0 && start + 1 < literal.length) return hardBreaks ? '  \n' : run;
    if (run.length % 2) return run.slice(1) + '&#10;';
    return run.length === literal.length ? run.slice(2) + '&#10;&#10;' : run;
  });
}

const rtfCharacters = new Map([
  ['emdash', '—'], ['endash', '–'], ['lquote', '‘'], ['rquote', '’'], ['ldblquote', '“'], ['rdblquote', '”'],
  ['enspace', '\u2002'], ['emspace', '\u2003'], ['qmspace', '\u2005'],
  ['bullet', '•'], ['~', '\u00a0'], ['_', '\u2011'], ['-', '\u00ad'],
]);
const rtfCodePages = new Map([
  [874, 'windows-874'], [932, 'shift_jis'], [936, 'gbk'], [949, 'euc-kr'], [950, 'big5'], [10000, 'macintosh'], [65001, 'utf-8'],
]);
// RTF font charsets select the code page for hexadecimal text in that run.
const rtfFontCodePages = new Map([
  [77, 10000], [128, 932], [129, 949], [134, 936], [136, 950], [161, 1253], [162, 1254],
  [163, 1258], [177, 1255], [178, 1256], [186, 1257], [204, 1251], [222, 874], [238, 1250],
]);
const rtfDestinations = new Set([
  'fonttbl', 'colortbl', 'stylesheet', 'info', 'listtable', 'listoverridetable', 'object', 'objdata',
  'revtbl', 'author', 'annotation', 'atnauthor', 'atnid', 'atndate', 'atnref', 'atntime', 'fldinst',
  'xe', 'tc', 'tcn', 'bkmkstart', 'bkmkend',
  'ftnsep', 'ftnsepc', 'ftncn', 'aftnsep', 'aftnsepc', 'aftncn',
  'header', 'headerf', 'headerl', 'headerr', 'footer', 'footerf', 'footerl', 'footerr',
]);

type RtfGroup = {
  skip: boolean; hidden: boolean; deleted: boolean; fallback: number;
  fontTable?: boolean; font?: number;
  alternate?: number;
  picture?: { type?: 'png' | 'jpeg'; data: string; binary?: string };
};

function rtfInput(source: string | Uint8Array) {
  if (typeof source === 'string') return { rtf: source };
  if (source[0] === 0xff || source[0] === 0xfe) return { rtf: decodeWritingText(source) };
  // In a binary RTF, each token offset must refer to an original byte.
  const bytes = source[0] === 0xef && source[1] === 0xbb && source[2] === 0xbf ? source.subarray(3) : source;
  const rtf = strFromU8(bytes, true);
  return /\\bin(?![a-z])/i.test(rtf) ? { rtf, bytes } : { rtf: decodeWritingText(source) };
}

export function rtfToMarkdown(source: string | Uint8Array, textOnly = false) {
  const { rtf, bytes } = rtfInput(source);
  if (!rtf.trimStart().startsWith('{\\rtf')) throw new Error('WRITING_FORMAT');
  const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const parts: string[] = [], output: (string | null)[] = [];
  function flushText() {
    const text = parts.join('');
    output.push(textOnly ? text : escapeMarkdown(text));
    parts.length = 0;
  }
  const groups: RtfGroup[] = [{ skip: false, hidden: false, deleted: false, fallback: 1 }];
  let ansi = 1252, defaultFont = 0;
  const fontPages = new Map<number, number>();
  const decoders = new Map<number, TextDecoder>();
  function decoderFor(font: number) {
    const page = fontPages.get(font) ?? ansi;
    let decoder = decoders.get(page);
    if (!decoder) {
      const encoding = page >= 1250 && page <= 1258 ? 'windows-' + page : rtfCodePages.get(page);
      if (!encoding) throw new Error('WRITING_FORMAT');
      decoder = new TextDecoder(encoding, { fatal: true });
      decoders.set(page, decoder);
    }
    return decoder;
  }
  let remaining = 0;
  let depth = 1;
  const tokens = /[{}]|((?:\\'[a-f\d]{2}[\r\n]*)+)|\\([a-z]+)(-?\d+)? ?|\\(\r\n|[\s\S])|[^{}\\\r\n]+/gi;
  const unicodeHeader = /[\r\n]*\\\*[\r\n]*\\ud(?![a-z]) ?/iy;
  let token;
  while ((token = tokens.exec(rtf))) {
    const [, hex, control, arg, symbol] = token;
    const raw = bytes && /[\x80-\xff]/.test(token[0]) ? utf8.decode(bytes.subarray(token.index, tokens.lastIndex)) : token[0];
    // TextEdit writes a backslash and a physical line ending for a paragraph.
    const word = symbol === '\r\n' || symbol === '\n' || symbol === '\r' ? 'par' : control?.toLowerCase();
    const group = groups[depth - 1];
    if (raw === '{') {
      remaining = 0;
      if (depth >= 256) throw new Error('WRITING_FORMAT');
      // An upr group supplies an ANSI fallback followed by its Unicode equivalent.
      // Accept the otherwise ignorable ud destination only in this exact context.
      unicodeHeader.lastIndex = tokens.lastIndex;
      if (group.alternate !== undefined && unicodeHeader.test(rtf)) {
        output.length = group.alternate;
        parts.length = 0;
        group.alternate = undefined;
        tokens.lastIndex = unicodeHeader.lastIndex;
      }
      // Picture properties are nested groups, separate from the image bytes.
      groups[depth++] = { ...group, alternate: undefined, picture: undefined, skip: group.skip || !!group.picture };
      continue;
    }
    if (raw === '}') {
      remaining = 0;
      if (bytes && depth === 1) throw new Error('WRITING_FORMAT');
      depth = Math.max(1, depth - 1);
      if (group.skip || !group.picture?.type) continue;
      const { type, data, binary } = group.picture;
      if (data && binary) throw new Error('WRITING_FORMAT');
      if (!binary && !/^(?:[0-9a-f]{2})+$/i.test(data)) continue;
      const image = binary ?? data.replace(/../g, pair => String.fromCharCode(parseInt(pair, 16)));
      flushText();
      output.push('\n\n![](data:image/' + type + ';base64,' + btoa(image) + ')\n\n');
      continue;
    }
    // Even skipped groups may contain arbitrary bytes, including braces and control words.
    if (word === 'bin') {
      const size = Number(arg), start = tokens.lastIndex;
      if (!Number.isSafeInteger(size) || size < 0 || size > 0 && (!bytes || size > bytes.length - start)) throw new Error('WRITING_FORMAT');
      tokens.lastIndex += size;
      if (remaining) remaining--;
      else if (!group.skip && group.picture?.type && size) {
        const prior = group.picture.binary ?? '';
        if (prior.length + size > officeImageLimit) throw new Error('WRITING_IMAGE');
        group.picture.binary = prior + rtf.slice(start, tokens.lastIndex);
      }
      continue;
    }
    // Font names are metadata, even when the text uses a different encoding.
    if (!group.skip && word === 'fonttbl') group.fontTable = true;
    if (group.fontTable && arg !== undefined) {
      if (word === 'f') group.font = Number(arg);
      if (group.font !== undefined && word === 'cpg') fontPages.set(group.font, Number(arg));
      if (group.font !== undefined && word === 'fcharset' && !fontPages.has(group.font)) {
        const page = rtfFontCodePages.get(Number(arg));
        if (page) fontPages.set(group.font, page);
      }
    }
    if (symbol === '*' || word && rtfDestinations.has(word) || textOnly && word === 'footnote') group.skip = true;
    if (group.skip) continue;
    if (group.picture) {
      if (word === 'pngblip') group.picture.type = 'png';
      else if (word === 'jpegblip') group.picture.type = 'jpeg';
      else if (!word && group.picture.type) {
        group.picture.data += raw.replace(/\s+/g, '');
        if (group.picture.data.length > officeImageLimit * 2) throw new Error('WRITING_IMAGE');
      }
      continue;
    }
    // Font and Unicode fallback changes also apply after hidden text.
    if (!remaining) {
      if (word === 'f' && arg !== undefined) group.font = Number(arg);
      if (word === 'plain') group.font = undefined;
      if (word === 'uc') group.fallback = Math.max(0, Math.min(16, Number(arg) || 0));
    }
    if (word === 'v' || word === 'plain') group.hidden = word === 'v' && arg !== '0';
    if (word === 'deleted') group.deleted = arg !== '0';
    if (word === 'pict') {
      if (textOnly || group.hidden || group.deleted) group.skip = true;
      else group.picture = { data: '' };
      continue;
    }
    if (group.hidden || group.deleted) continue;
    if (hex) {
      const escapes = hex.replace(/[\r\n]/g, '');
      const count = escapes.length / 4;
      const skipped = Math.min(remaining, count);
      remaining -= skipped;
      if (skipped === count) continue;
      const bytes = new Uint8Array(count - skipped);
      for (let index = 0; index < bytes.length; index++) {
        const offset = (index + skipped) * 4;
        bytes[index] = parseInt(escapes.slice(offset + 2, offset + 4), 16);
      }
      parts.push(decoderFor(group.font ?? defaultFont).decode(bytes));
    } else if (word) {
      if (remaining) { remaining--; continue; }
      if (word === 'upr') {
        flushText();
        group.alternate = output.length;
        continue;
      }
      if (word === 'ansicpg' && arg !== undefined) ansi = Number(arg);
      if (word === 'deff' && arg !== undefined) defaultFont = Number(arg);
      if (word === 'u' && arg !== undefined) {
        parts.push(String.fromCharCode(Number(arg)));
        remaining = group.fallback;
      }
      if (word === 'row' && parts.at(-1) === '\t') parts.pop();
      if (word === 'par' || word === 'row') parts.push('\n\n');
      const boundary = word === 'page' || word === 'column' || word === 'sect';
      if (word === 'line') {
        flushText();
        output.push(null);
      } else if (boundary && !parts.at(-1)?.endsWith('\n') && (parts.length || output.at(-1) !== null)) parts.push('\n');
      if (word === 'tab' || word === 'cell') parts.push('\t');
      const character = rtfCharacters.get(word);
      if (character) parts.push(character);
    } else {
      const text = symbol ? rtfCharacters.get(symbol) ?? symbol : raw;
      parts.push(text.slice(remaining));
      remaining = Math.max(0, remaining - text.length);
    }
  }
  if (bytes && depth !== 1) throw new Error('WRITING_FORMAT');
  flushText();
  // Trim structural separators only outside the author's explicit line breaks.
  const lines = [''];
  for (const part of output) {
    if (part === null) lines.push('');
    else lines[lines.length - 1] += part;
  }
  lines[0] = lines[0].replace(/^\n+/, '');
  lines[lines.length - 1] = lines.at(-1)!.replace(/(?<!\n)\n+$/, '');
  const text = lines.join('\n');
  if (!text.trim()) throw new Error('WRITING_FORMAT');
  if (textOnly) return text;
  // Keep whitespace-only lines visible to Markdown, including a single nonbreaking space.
  // A hard break also needs to distinguish existing spaces from its two-space suffix.
  const literal = text.replace(/(?:^|\n)[^\S\n]+(?=\n|$)|[^\S\n](?=\n(?!\n))/g, escapeLineEnds);
  return literalLines(literal, true);
}

export function parsePortableDocument(raw: string, fallbackFolder = '') {
  const value = JSON.parse(raw);
  if (value && typeof value === 'object' && typeof value.markdown === 'string') {
    const parsed = writingContent.safeParse({
      title: typeof value.title === 'string' && value.title.trim() ? value.title.trim() : 'Imported',
      folder: typeof value.folder === 'string' ? value.folder.trim() : fallbackFolder,
      markdown: value.markdown,
      deleted: false,
      docx: value.docx,
      originalDocx: value.originalDocx,
    });
    if (!parsed.success) throw new Error('WRITING_FORMAT');
    return parsed.data;
  }
  throw new Error('WRITING_FORMAT');
}

export function portableDocumentJson(document: WritingRevision) {
  return JSON.stringify({ title: document.title, folder: document.folder, markdown: document.markdown, docx: document.docx, originalDocx: document.originalDocx }, undefined, 2);
}

function extensionOf(name: string) {
  return name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
}

function titleFromPath(path: string, fallback = 'document') {
  const base = path.split('/').pop() ?? path;
  return graphemePrefix(base.replace(/\.[^.]+$/, '').trim(), writingTitleLimit) || fallback;
}

async function bytesFrom(file: File, limit: number) {
  if (file.size > limit) throw new Error('WRITING_SIZE');
  return new Uint8Array(await file.arrayBuffer());
}

async function wordBytes(file: File) {
  const bytes = await bytesFrom(file, writingDocxLimit);
  // Detect the container, including DOCX packages saved with a .doc suffix.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return bytes;
  if (![0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((byte, i) => bytes[i] === byte)) {
    throw new Error('WRITING_FORMAT');
  }
  const { importLegacyWord } = await loadWordReader(() => import('./importLegacyWord'), 'legacy');
  return importLegacyWord(bytes);
}

// Normalize line endings before mapping selections.
const normalizeEndings = (text: string) => text.replace(/\r\n?/g, '\n');

function markdownFromText(text: string, ext: string) {
  if (ext === 'md' || ext === 'markdown') return normalizeEndings(text);
  if (ext === 'txt' || ext === 'text') {
    return literalLines(escapeLineEnds(escapeMarkdown(normalizeEndings(text))));
  }
  if (ext === 'html' || ext === 'htm') return htmlToMarkdown(text);
  throw new Error('WRITING_FORMAT');
}

export async function importZip(file: File, folder: string, choose?: ChooseZipFolder) {
  const files = unpackZip(await bytesFrom(file, zipImportLimit.maxCompressed), {
    ...zipImportLimit, allowDirectories: true, writingNames: true, error: 'WRITING',
    allowName: (name, directory) => directory || /\.(md|markdown|txt|text|html|htm)$/i.test(name),
  });
  const entries = Object.entries(files);
  // A sanitized archive name can also be an unrelated, literal folder.
  const paths = Object.keys(files);
  const match = folder && matchingZipFolder(paths, folder);
  let base = match ? '' : folder;
  if (choose && match && match !== folder + '/' && paths.every(path => folder.length + path.lastIndexOf('/') + 1 <= writingFolderLimit)) {
    const choice = await choose(file.name, folder, paths.find(path => path.startsWith(match))!);
    if (!choice) throw new Error('WRITING_IMPORT_CANCELLED');
    if (choice === 'current') base = folder;
  }
  return entries.sort(([a], [b]) => a.localeCompare(b)).map(([path, data]) => {
    const ext = extensionOf(path);
    const markdown = markdownFromText(decodeWritingText(data), ext);
    const parent = path.split('/').slice(0, -1).join('/');
    return { title: titleFromPath(path), folder: [base, parent].filter(Boolean).join('/'), markdown };
  });
}

// References keep their body text even if the native layout reader cannot
// open the package. No editable targets or auxiliary stories leave this path.
export async function wordReference(file: File) {
  const bytes = await wordBytes(file);
  const { officePackage, wordHtml } = await loadOfficeImport();
  const { wordForEditing } = await loadWordReader(() => import('./wordRoundTrip'), 'wordRoundTrip');
  const { assistantWordCopy } = await loadWordReader(() => import('./wordPrivacy'), 'wordPrivacy');
  const source = await wordForEditing({ bytes, files: officePackage(bytes) });
  const copy = assistantWordCopy(source.files);
  const text = markdownFromText(await wordHtml(copy.files, { textOnly: true, styleMap: ['u => u'], bodyOnly: true }), 'html');
  const budget = Math.min(24_000, writingAttachmentTextLimit - text.length - 32);
  if (!text.trim() || budget <= 0) return { text };
  try {
    const { inspectWordSource, fittedLayout } = await import('./wordFormatActions');
    const { wordLayout } = await inspectWordSource(source);
    if (wordLayout) {
      // Forward body formatting without text, editing targets or auxiliary stories.
      const { count, formats, page, sections, incomplete } = wordLayout;
      const paragraphs = wordLayout.paragraphs.map(({ n, style, format, runs, cell, list, level }) =>
        ({ n, style, format, runs, cell, list, level }));
      const layout = fittedLayout({ count, formats, page, sections, incomplete, paragraphs, styles: [] }, budget);
      if (layout) return { text, layout: '\n\n' + JSON.stringify({ referenceLayout: layout }) };
    }
  } catch { /* Formatting is optional. */ }
  return { text };
}

export async function importDocument(file: File, textOnly = false) {
  const ext = extensionOf(file.name);
  if (ext === 'zip') throw new Error('WRITING_FORMAT');
  if (ext === 'json') return normalizeEndings(parsePortableDocument(await readWritingText(file)).markdown);
  if (ext === 'rtf') return rtfToMarkdown(new Uint8Array(await file.arrayBuffer()), textOnly);
  if (ext === 'docx' || ext === 'doc' || ext === 'odt') {
    const { importOffice } = await loadOfficeImport();
    const bytes = ext === 'odt' ? await bytesFrom(file, zipImportLimit.maxCompressed) : await wordBytes(file);
    const html = await importOffice(bytes, ext === 'odt' ? ext : 'docx', textOnly);
    const markdown = htmlToMarkdown(html, true);
    if (!markdown.trim()) throw new Error('WRITING_FORMAT');
    return markdown;
  }
  if (ext === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return markdownFromText(await pdfText(file), 'txt');
  }
  if (!textExtensions.has(ext) && ext !== 'html' && ext !== 'htm') throw new Error('WRITING_FORMAT');
  return markdownFromText(await readWritingText(file), ext);
}

export async function importWritingFiles(file: File, folder: string, untitled: string, chooseZipFolder?: ChooseZipFolder) {
  const ext = extensionOf(file.name);
  if (ext === 'zip') return importZip(file, folder, chooseZipFolder);
  if (ext === 'json') {
    const doc = parsePortableDocument(await readWritingText(file), folder);
    return [{ title: doc.title, folder: doc.folder, markdown: normalizeEndings(doc.markdown), docx: doc.docx, originalDocx: doc.originalDocx }];
  }
  const title = titleFromPath(file.name, untitled);
  if (ext === 'docx' || ext === 'doc') {
    const bytes = await wordBytes(file);
    const markdown = await projectWord(bytes);
    return [{ title, folder, markdown, docx: encodeBase64(bytes) }];
  }
  return [{ title, folder, markdown: await importDocument(file) }];
}

function formattedHtml(html: string) {
  const content = globalThis.document.createElement('div');
  content.innerHTML = cleanWritingHtml(html);
  for (const formula of content.querySelectorAll('[data-latex]')) {
    const latex = formula.getAttribute('data-latex') ?? '';
    formula.innerHTML = renderToString(latex, { output: 'mathml', trust: false, throwOnError: false, maxExpand: 100, maxSize: 20 });
  }
  return content.innerHTML;
}

export function renderMarkdown(markdown: string) {
  return formattedHtml(markdownToHtml(markdown));
}

const mime: Record<Format, string> = {
  md: 'text/markdown;charset=utf-8', txt: 'text/plain;charset=utf-8', html: 'text/html;charset=utf-8',
  json: 'application/json;charset=utf-8', rtf: 'application/rtf;charset=utf-8', docx: wordMime, odt: 'application/vnd.oasis.opendocument.text',
};

// Older Markdown indexes always started ordered lists at one.
function defaultListStarts(html: string) {
  return html.replace(/<ol start="\d+">/g, '<ol>');
}

export async function wordMarkdown(files: Record<string, Uint8Array>, keepEmpty = false, bodyOnly = false,
  stored?: string | ((index: string) => boolean)) {
  const { wordHtml } = await loadOfficeImport();
  const html = await wordHtml(files, { styleMap: ['u => u'], keepEmpty, projection: true, bodyOnly });
  function project(version: 'current' | 'beforeLists' | 'previous' | 'wordCode', source = html) {
    const markdown = htmlToMarkdown(source, true, version);
    if (markdown.length <= writingLimit || !source.includes('<img')) return markdown;
    return htmlToMarkdown(source.replace(/<img\b[^>]*>/gi, ''), true, version);
  }
  const styledCode = html.includes('<code>') && /<(?:strong|em|s|u|a)\b|<code> |[ \\]<\/code>/.test(html);
  const version = styledCode ? 'wordCode' : 'current';
  const markdown = project(version);
  if (stored !== undefined) {
    const matches = typeof stored === 'function' ? stored : (index: string) => index === stored;
    const earlier = defaultListStarts(html);
    const variants: Parameters<typeof project>[0][] = [];
    if (html !== earlier) variants.push(version);
    // Older indexes omitted marks around code and escaped fewer delimiters.
    if (styledCode) variants.push('current');
    if (/\\[.)]|&#(?:10|35);|^\x60{4}|\]\(</m.test(markdown)) variants.push('beforeLists');
    if (/&#|\\[$.)]|^\x60{4}|\]\(</m.test(markdown)) variants.push('previous');
    if (!variants.length || matches(markdown)) return markdown;
    if (styledCode && html !== earlier) {
      const plainCode = project('current');
      if (matches(plainCode)) return plainCode;
    }
    for (const variant of variants) {
      const candidate = project(variant, earlier);
      if (matches(candidate)) return candidate;
    }
  }
  return markdown;
}

// Older indexes omit empty paragraphs. Match their layout when mapping edits.
export function hasEmptyParagraphs(markdown: string) {
  return /^\n\n|\n{4}|\n\n$|&nbsp;/.test(markdown) || /^[ \t]*(?:\d+\.|[-+*])[ \t]*$/m.test(markdown);
}

async function matchingWordMarkdown(files: Record<string, Uint8Array>, keepEmpty: boolean, stored?: string) {
  const markdown = await wordMarkdown(files, keepEmpty, false, stored);
  if (stored === undefined || markdown === stored) return markdown;
  const { wordHtml } = await loadOfficeImport();
  // Recognize stored indexes with collapsed breaks or missing underlines.
  if (stored === htmlToMarkdown(defaultListStarts(await wordHtml(files, { projection: true })), false, 'legacy')) return stored;
  if ((markdown.includes('&#') || /\\[$.)]|[\u0085\u2028]|^\x60{4}|\]\(</mu.test(markdown)) &&
    stored === htmlToMarkdown(defaultListStarts(await wordHtml(files, { styleMap: ['u => u'], projection: true })), true, 'legacy')) return stored;
  return markdown;
}

async function indexWord(bytes: Uint8Array<ArrayBuffer>, files: Record<string, Uint8Array>, keepEmpty = true, stored?: string) {
  try {
    return { markdown: await matchingWordMarkdown(files, keepEmpty, stored), textOnly: false };
  } catch {
    const { nativeBodyText } = await import('./nativeWordPackage');
    const text = await nativeBodyText({ bytes, files });
    const literal = escapeLineEnds(escapeMarkdown(normalizeEndings(text)));
    const markdown = literalLines(literal);
    if (stored !== undefined && stored !== markdown && stored === literalLines(literal, false, true)) return { markdown: stored, textOnly: true };
    return { markdown, textOnly: true };
  }
}

export async function verifyWordProjection(files: Record<string, Uint8Array>, expected: string, stored?: string) {
  const { wordProjectionHtml, wordProjectionKey, WordEditUnsupported } = await import('./wordRoundTrip');
  const matches = async (keepEmpty: boolean) =>
    wordProjectionKey(wordProjectionHtml(renderMarkdown(await matchingWordMarkdown(files, keepEmpty, stored)))) === expected;
  // Removing a selected paragraph can leave a real blank line. Verify it
  // against the package rather than silently discarding it on either side.
  if (await matches(false) || /<(p|li)><\/\1>/.test(expected) && await matches(true)) return;
  throw new WordEditUnsupported('reimport differs');
}

// Some stored paragraphs begin with initials that the editor would now parse as list markers.
function alignWordParagraphs(before: string, after: string, current: string) {
  const source = before.split('\n'), edited = after.split('\n'), indexed = current.split('\n');
  if (source.length !== edited.length || source.length !== indexed.length) return [before, after];
  for (const [i, line] of indexed.entries()) {
    const literal = /^([A-Za-z0-9]+)\\([.)])(?=\s)/.exec(line);
    if (!literal) continue;
    const prefix = literal[1] + literal[2];
    if (source[i] !== prefix + line.slice(literal[0].length) || !edited[i].startsWith(prefix)) continue;
    source[i] = line;
    edited[i] = literal[0] + edited[i].slice(prefix.length);
  }
  return [source.join('\n'), edited.join('\n')];
}

// A text edit based on a saved index can omit every starting number.
function restoreWordListStarts(source: DocumentFragment, edited: DocumentFragment) {
  if (!source.querySelector('ol[start]') || edited.querySelector('ol[start]')) return;
  const before = source.querySelectorAll('ol'), after = edited.querySelectorAll('ol');
  if (before.length !== after.length || [...before].some((list, i) => list.childElementCount !== after[i].childElementCount)) return;
  before.forEach((list, i) => {
    const start = list.getAttribute('start');
    if (start) after[i].setAttribute('start', start);
  });
}

export async function currentWord(source: string, markdown: string, previous?: string) {
  const { openWordSource, wordForEditing, writeWordChanges, WordEditUnsupported, wordProjectionHtml, wordProjectionKey } = await import('./wordRoundTrip');
  const { bytes, files } = openWordSource(source);
  const original = previous ?? markdown;
  const keepEmpty = hasEmptyParagraphs(original);
  const { markdown: baseline, textOnly } = await indexWord(bytes, files, keepEmpty, original);
  if (markdown === baseline) return { bytes, files, recovered: textOnly };
  // An index recovered from plain text cannot identify formatting boundaries
  // for an older Markdown-only revision or an Assistant rewrite.
  if (textOnly) throw new WordEditUnsupported();
  const [beforeText, editedText] = previous === baseline && /^(?:[A-Za-z]+[.)]|[0-9]+\))\s/m.test(baseline)
    ? alignWordParagraphs(baseline, markdown, await wordMarkdown(files, keepEmpty))
    : [baseline, markdown];
  let sourceHtml = wordProjectionHtml(renderMarkdown(beforeText));
  const editedHtml = wordProjectionHtml(renderMarkdown(editedText));
  if (previous === undefined) restoreWordListStarts(sourceHtml.content, editedHtml.content);
  const expected = wordProjectionKey(editedHtml);
  if (wordProjectionKey(sourceHtml) === expected) return { bytes, files };
  if (!keepEmpty && expected.includes('<p></p>') && expected !== '<p></p>') {
    sourceHtml = wordProjectionHtml(renderMarkdown(await wordMarkdown(files,true)));
    if (wordProjectionKey(sourceHtml) === expected) return { bytes, files };
  }
  const working = await wordForEditing({ bytes, files });
  const updated = await writeWordChanges(working.files, sourceHtml, editedHtml);
  if (!updated) throw new WordEditUnsupported();
  // Verify the projection after reimport.
  await verifyWordProjection(updated, expected, previous === baseline ? editedText : undefined);
  const packed = new Uint8Array(zipSync(updated));
  if (packed.length > writingDocxLimit) throw new WordEditUnsupported();
  return { bytes: packed, files: updated };
}

async function exportBody(row: WritingRevision, printing = false) {
  if (row.docx) {
    const { formattedWordBody, WordEditUnsupported } = await import('./wordRoundTrip');
    try {
      const { files } = await currentWord(row.docx, row.markdown);
      return await formattedWordBody(files, printing);
    } catch (error) {
      // Older saved revisions can contain changes that exist only in Markdown.
      if (!(error instanceof WordEditUnsupported)) throw error;
    }
  }
  const root = document.createElement('div');
  root.innerHTML = renderMarkdown(row.markdown);
  return root;
}

async function exportWord(row: WritingRevision) {
  if (!row.docx) {
    const { exportOffice } = await import('./officeExport');
    return exportOffice(await exportBody(row), 'docx', row.title);
  }
  const { bytes } = await currentWord(row.docx, row.markdown);
  return new Blob([bytes], { type: mime.docx });
}

export async function projectWord(bytes: Uint8Array<ArrayBuffer>) {
  const { assertWordPackage, officePackage } = await loadOfficeImport();
  const files = officePackage(bytes);
  assertWordPackage(files);
  return (await indexWord(bytes, files)).markdown;
}

export async function exportLegacyWord(row: WritingRevision) {
  const docx = await exportWord(row);
  const route = '/api/writing/local-doc';
  const adapter = location.hostname === '127.0.0.1' && docx.size <= 4_000_000 &&
    await fetch(route, { cache: 'no-store', signal: AbortSignal.timeout(2000) })
      .then(reply => reply.ok && reply.headers.get('X-Lingfern-DOC') === '1').catch(() => false);
  let output: Blob;
  if (adapter) {
    const response = await fetch(route, { method: 'POST', body: docx, redirect: 'error', signal: AbortSignal.timeout(90_000) });
    if (!response.ok || response.headers.get('Content-Type') !== 'application/msword') throw new Error('WRITING_FORMAT');
    output = await response.blob();
  } else {
    const { legacyWord } = await import('./legacyWord');
    output = new Blob([legacyWord(new Uint8Array(await docx.arrayBuffer()))], { type: 'application/msword' });
  }
  downloadBlob(fileStem(row.title) + '.doc', output);
}

export async function exportDocument(row: WritingRevision, format: Format) {
  const name = fileStem(row.title) + '.' + format;
  if (format === 'docx') {
    downloadBlob(name, await exportWord(row));
    return;
  }
  if (format === 'odt' || format === 'rtf') {
    const { exportOffice } = await import('./officeExport');
    let overLimit = false;
    downloadBlob(name, await exportOffice(await exportBody(row), format, row.title, () => { overLimit = true; }));
    return overLimit ? 'overImportLimit' as const : undefined;
  }
  const payload = format === 'json' ? portableDocumentJson(row)
    : format === 'html' ? '<!doctype html><meta charset="utf-8"><article dir="auto">' + (await exportBody(row)).innerHTML + '</article>'
    : format === 'md' ? row.markdown : plainText(row.markdown);
  downloadTextFile(name, payload, mime[format]);
}

// ZIP paths need to work on normalization-insensitive filesystems and those
// that limit each name to 255 UTF-8 bytes.
const zipPathKey = (path: string) => path.normalize('NFC').toLowerCase().toUpperCase().normalize('NFC');
type ZipLayout = 'portable' | 'literal' | 'legacy';

function zipName(stem: string, suffix = '', maxUnits = Infinity, layout: ZipLayout = 'portable'): string {
  // Extensions and collision suffixes are ASCII.
  const prefix = fileNamePrefix(stem, 255 - suffix.length, maxUnits - suffix.length);
  if (layout === 'legacy') return prefix + suffix;
  const clean = prefix.replace(/^[.\s]+|[.\s]+$/gu, '');
  const safe = layout === 'portable' ? portableFileName(clean) : clean;
  return safe === clean ? clean + suffix : zipName(safe, suffix, maxUnits, 'literal');
}

// ZIP entries supply the title and folder on reimport. Keep their existing
// path budget independent of the compact name used for single downloads.
const zipStem = (value: string, layout?: ZipLayout) => zipName(safeStem(value), '', 120, layout) || 'document';

// Preserve extra slashes as part of a segment. The filename sanitizer
// replaces them with underscores, keeping distinct folders separate.
const zipSegments = (path: string) => path ? path.split(/(?<=[^/])\/(?=\/*[^/])/u) : [];

function zipFileName(stem: string, suffix = '.md') {
  const name = zipName(stem, suffix);
  return name === suffix ? 'document' + suffix : name;
}

function zipDirectoryName(stem: string, limit: number, suffix: number, layout?: ZipLayout) {
  if (suffix === 1) return zipName(stem, '', limit, layout) || '_';
  const ending = '-' + suffix;
  const compact = suffix.toString(36);
  return ending.length <= limit ? zipName(stem, ending, limit, layout)
    : compact.length <= limit ? compact : String.fromCharCode(0x4e00 + suffix);
}

// Match whole directory names, including a collision suffix only if all
// preceding siblings exist. An unrelated ZIP must keep its target folder.
function matchingZipFolder(paths: string[], folder: string, layout: ZipLayout = 'portable'): string | undefined {
  if (layout === 'portable' && paths.some(path => path.startsWith(folder + '/'))) return folder + '/';
  const segments = layout === 'legacy' ? folder.split('/').filter(Boolean) : zipSegments(folder);
  const cursors = paths.map(path => ({ path, start: 0, depth: path.split('/').length - 2 }));
  let parents = new Set(['']);
  for (const [index, segment] of segments.entries()) {
    const children = new Map<string, Map<string, number>>();
    for (const row of cursors) {
      const start = row.start, end = row.path.indexOf('/', start);
      if (end < 0 || end > writingFolderLimit) continue;
      row.start = end + 1;
      const parent = row.path.slice(0, start);
      if (!parents.has(parent)) continue;
      const name = row.path.slice(start, end);
      const siblings = children.get(parent) ?? new Map<string, number>();
      siblings.set(name, Math.max(siblings.get(name) ?? 0, row.depth - index));
      children.set(parent, siblings);
    }
    const stem = zipStem(segment, layout), next = new Set<string>();
    for (const [parent, siblings] of children) {
      const folded = new Set(Array.from(siblings.keys(), zipPathKey));
      // Match the space the exporter reserved for the deepest child.
      for (const depth of new Set(siblings.values())) {
        const limit = writingFolderLimit - parent.length - 2 * depth;
        if (limit < 1) continue;
        // A compact suffix can repeat the first name.
        for (let n = 1; n <= siblings.size + 1; n++) {
          const name = zipDirectoryName(stem, limit, n, layout);
          if (!folded.has(zipPathKey(name))) break;
          if (!siblings.has(name)) continue;
          if (siblings.get(name) === depth) next.add(parent + name + '/');
          if (n === 1 && name === segment) break;
        }
      }
    }
    // Accept existing archives with literal device names or collapsed slashes.
    if (!next.size) return layout === 'legacy' ? undefined : matchingZipFolder(paths, folder, layout === 'portable' ? 'literal' : 'legacy');
    parents = next;
  }
  if (segments.length) return parents.values().next().value;
}

// Suffixes of the same width leave the same space for the stem. Distinct
// long names can share a prefix only after fitting the numbered suffix.
function numberedZipName(suffixes: Map<string, number>, keyPrefix: string,
  make: (n: number) => string, taken: (name: string) => boolean) {
  for (let first = 2, end = 10; ; first = end, end *= 10) {
    const candidate = make(first);
    const key = keyPrefix + zipPathKey(candidate);
    for (let n = suffixes.get(key) ?? first; n < end; n++) {
      const name = n === first ? candidate : make(n);
      if (!taken(name)) {
        suffixes.set(key, n + 1);
        return name;
      }
    }
    suffixes.set(key, end);
  }
}

export function exportDocuments(documents: WritingRevision[]) {
  if (documents.length > zipImportLimit.maxFiles) throw new Error('WRITING_SIZE');
  const entries: Record<string, Uint8Array> = Object.create(null);
  let total = 0;
  const names = new Set<string>();
  const suffixes = new Map<string, number>();
  const directories = new Set<string>();
  const directoryNames = new Map<string, string>();
  const directorySuffixes = new Map<string, number>();
  const folders = documents.map(document => ({ document, segments: zipSegments(document.folder) }));
  const descendantDepth = new Map<string, number>();
  for (const { segments } of folders) {
    let prefix = '';
    for (const [index, segment] of segments.entries()) {
      prefix += segment + '/';
      descendantDepth.set(prefix, Math.max(descendantDepth.get(prefix) ?? 0, segments.length - index - 1));
    }
  }
  const paths = folders.map(({ document, segments }) => {
    let source = '';
    let directory = '';
    for (const segment of segments) {
      const parent = source;
      source += segment + '/';
      const known = directoryNames.get(source);
      if (known) { directory = known; continue; }
      const stem = zipStem(segment);
      // Reserve a segment and delimiter for every descendant to keep the
      // exported folder editable and importable even after collisions.
      const limit = writingFolderLimit - directory.length - 2 * (descendantDepth.get(source) ?? 0);
      // Leave a sibling's literal name available even if it is exported later.
      const taken = (name: string) => {
        if (directories.has(zipPathKey(directory + name + '/'))) return true;
        const depth = descendantDepth.get(parent + name + '/');
        return name !== segment && depth !== undefined && name === zipStem(name)
          && name.length <= writingFolderLimit - directory.length - 2 * depth;
      };
      let name = zipDirectoryName(stem, limit, 1);
      if (taken(name)) {
        name = numberedZipName(directorySuffixes, limit + '/' + directory,
          n => zipDirectoryName(stem, limit, n), taken);
      }
      const candidate = directory + name + '/';
      directories.add(zipPathKey(candidate));
      directoryNames.set(source, candidate);
      directory = candidate;
    }
    return { document, directory, stem: zipStem(document.title) };
  });
  for (const { document, directory, stem } of paths) {
    const data = strToU8(document.markdown);
    total += data.length;
    if (total > zipImportLimit.maxExpanded || names.size >= zipImportLimit.maxFiles) throw new Error('WRITING_SIZE');
    let path = directory + zipFileName(stem);
    // A file and a directory cannot have the same name on extraction.
    const taken = (name: string) => names.has(zipPathKey(name)) || directories.has(zipPathKey(name + '/'));
    if (taken(path)) path = numberedZipName(suffixes, '', n => directory + zipFileName(stem, '-' + n + '.md'), taken);
    names.add(zipPathKey(path));
    entries[path] = data;
  }
  const zip = zipSync(entries);
  if (zip.length > zipImportLimit.maxCompressed) throw new Error('WRITING_SIZE');
  downloadBlob('lingfern-writing.zip', new Blob([new Uint8Array(zip)], { type: 'application/zip' }));
}

export async function printDocument(row: WritingRevision) {
  const sheet = document.createElement('article');
  sheet.className = 'writing-print-sheet';
  sheet.dir = 'auto';
  const title = document.createElement('h1');
  title.textContent = row.title;
  sheet.appendChild(title);
  sheet.appendChild(await exportBody(row, true));
  document.body.appendChild(sheet);
  const cleanup = () => { sheet.remove(); window.removeEventListener('afterprint', cleanup); };
  try {
    await Promise.all([...sheet.querySelectorAll<HTMLImageElement>('img[src]')].map(image => image.decode()));
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  } catch (error) { cleanup(); throw error; }
}
