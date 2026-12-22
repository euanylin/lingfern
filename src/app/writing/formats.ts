import { renderToString } from 'katex';
import { strToU8, zipSync } from 'fflate';
import { writingContent, writingDocxLimit, writingDocumentLimit, writingFolderLimit, writingLimit, type WritingRevision } from '../../shared/writing';
import { unpackZip } from '../../data/zip';
import { downloadBlob, downloadTextFile } from '../downloadTextFile';
import { decodeWritingText, readWritingText, fileStem } from './files';
import { cleanWritingHtml, escapeParagraphIndent, htmlToMarkdown, markdownToHtml, plainText } from './markdown';

export type Format = 'md' | 'txt' | 'html' | 'json' | 'rtf' | 'docx' | 'odt';

export const zipImportLimit = { maxCompressed: 24_000_000, maxExpanded: 32_000_000, maxFiles: writingDocumentLimit };

const textExtensions = new Set(['md', 'markdown', 'txt', 'text']);

const escapeMarkdown = (text: string) => text.replace(/[\\`*_{}\[\]()#+\-.!|<>~$]/g, '\\$&');
const rtfCharacters = new Map([
  ['emdash', '—'], ['endash', '–'], ['lquote', '‘'], ['rquote', '’'], ['ldblquote', '“'], ['rdblquote', '”'],
  ['bullet', '•'], ['~', '\u00a0'], ['_', '\u2011'], ['-', '\u00ad'],
]);
const rtfCodePages = new Map([
  [874, 'windows-874'], [932, 'shift_jis'], [936, 'gbk'], [949, 'euc-kr'], [950, 'big5'], [65001, 'utf-8'],
]);

export function rtfToMarkdown(rtf: string, textOnly = false) {
  if (!rtf.trimStart().startsWith('{\\rtf')) throw new Error('WRITING_FORMAT');
  const parts: string[] = [];
  const groups = [{ skip: false, fallback: 1 }];
  let ansi: TextDecoder | undefined = new TextDecoder('windows-1252', { fatal: true });
  let remaining = 0;
  let depth = 1;
  const tokens = /\{\\pict\b([^{}]*)\}|\{(?=\\(\*|fonttbl\b|colortbl\b|stylesheet\b|info\b|listtable\b|listoverridetable\b|object\b))|[{}]|((?:\\'[a-f\d]{2}[\r\n]*)+)|\\([a-z]+)(-?\d+)? ?|\\([^\r\n])|[^{}\\\r\n]+/gi;
  for (const token of rtf.matchAll(tokens)) {
    const [raw, picture, hidden, hex, word, arg, symbol] = token;
    const group = groups[depth - 1];
    if (raw === '{') {
      remaining = 0;
      if (depth >= 256) throw new Error('WRITING_FORMAT');
      groups[depth++] = { ...group, skip: group.skip || Boolean(hidden) };
      continue;
    }
    if (raw === '}') { remaining = 0; depth = Math.max(1, depth - 1); continue; }
    if (group.skip) continue;
    if (picture !== undefined) {
      remaining = 0; // The token includes the picture group's braces.
      if (textOnly) continue;
      const type = /\\pngblip\b/.test(picture) ? 'png' : /\\jpegblip\b/.test(picture) ? 'jpeg' : '';
      const data = picture.replace(/\\[a-z]+-?\d* ?|\s+/gi, '');
      if (!type || !/^(?:[0-9a-f]{2})+$/i.test(data)) continue;
      if (data.length > 1_536_000) throw new Error('WRITING_IMAGE');
      const binary = data.replace(/../g, pair => String.fromCharCode(parseInt(pair, 16)));
      parts.push('\n\n![](data:image/' + type + ';base64,' + btoa(binary) + ')\n\n');
    } else if (hex) {
      const escapes = hex.replace(/[\r\n]/g, '');
      const count = escapes.length / 4;
      const skipped = Math.min(remaining, count);
      remaining -= skipped;
      if (skipped === count) continue;
      if (!ansi) throw new Error('WRITING_FORMAT');
      const bytes = new Uint8Array(count - skipped);
      for (let index = 0; index < bytes.length; index++) {
        const offset = (index + skipped) * 4;
        bytes[index] = parseInt(escapes.slice(offset + 2, offset + 4), 16);
      }
      parts.push(escapeMarkdown(ansi.decode(bytes)));
    } else if (word) {
      if (remaining) { remaining--; continue; }
      if (word === 'ansicpg' && arg !== undefined) {
        const page = Number(arg);
        const encoding = page >= 1250 && page <= 1258 ? 'windows-' + page : rtfCodePages.get(page);
        ansi = encoding ? new TextDecoder(encoding, { fatal: true }) : undefined;
      }
      if (word === 'uc') group.fallback = Math.max(0, Math.min(16, Number(arg) || 0));
      if (word === 'u' && arg !== undefined) {
        parts.push(escapeMarkdown(String.fromCharCode(Number(arg))));
        remaining = group.fallback;
      }
      if (word === 'par') parts.push('\n\n');
      if (word === 'line') parts.push('  \n');
      if (word === 'tab') parts.push('\t');
      const character = rtfCharacters.get(word);
      if (character) parts.push(character);
    } else {
      const text = symbol ? rtfCharacters.get(symbol) ?? symbol : raw;
      parts.push(escapeMarkdown(text.slice(remaining)));
      remaining = Math.max(0, remaining - text.length);
    }
  }
  const text = parts.join('').trim();
  if (!text) throw new Error('WRITING_FORMAT');
  return text;
}

export function parsePortableDocument(raw: string) {
  const value = JSON.parse(raw);
  if (value && typeof value === 'object' && typeof value.markdown === 'string') {
    const parsed = writingContent.safeParse({
      title: typeof value.title === 'string' && value.title.trim() ? value.title.trim() : 'Imported',
      folder: typeof value.folder === 'string' ? value.folder.trim() : '',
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

function titleFromPath(path: string) {
  const base = path.split('/').pop() ?? path;
  return base.replace(/\.[^.]+$/, '').slice(0, 160) || 'document';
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
  return (await import('./importLegacyWord')).importLegacyWord(bytes);
}

// Normalize line endings before mapping selections.
const normalizeEndings = (text: string) => text.replace(/\r\n?/g, '\n');

function markdownFromText(text: string, ext: string) {
  if (ext === 'md' || ext === 'markdown') return normalizeEndings(text);
  if (ext === 'txt' || ext === 'text') return escapeParagraphIndent(escapeMarkdown(normalizeEndings(text).replaceAll('&', '&amp;')));
  if (ext === 'html' || ext === 'htm') return htmlToMarkdown(text);
  throw new Error('WRITING_FORMAT');
}

export async function importZip(file: File, folder: string) {
  const files = unpackZip(await bytesFrom(file, zipImportLimit.maxCompressed), {
    ...zipImportLimit, allowDirectories: true, writingNames: true, error: 'WRITING',
    allowName: (name, directory) => directory || /\.(md|markdown|txt|text|html|htm)$/i.test(name),
  });
  return Object.entries(files).sort(([a], [b]) => a.localeCompare(b)).map(([path, data]) => {
    const ext = extensionOf(path);
    const markdown = markdownFromText(decodeWritingText(data), ext);
    if (markdown.length > writingLimit) throw new Error('WRITING_SIZE');
    const parent = path.split('/').slice(0, -1).join('/');
    return { title: titleFromPath(path), folder: [folder, parent].filter(Boolean).join('/'), markdown };
  });
}

// References keep their body text even if the native layout reader cannot
// open the package. No editable targets or auxiliary stories leave this path.
export async function wordReference(file:File) {
  const bytes=await wordBytes(file);
  const {officePackage,wordHtml}=await import('./officeImport');
  const files=officePackage(bytes);
  const text=markdownFromText(await wordHtml(files,{textOnly:true,styleMap:['u => u']}),'html');
  if (!text.trim() || text.length>=200_000) return {text};
  try {
    const [{inspectWordSource,fittedLayout},{wordForEditing}]=await Promise.all([import('./wordFormatActions'),import('./wordRoundTrip')]);
    const {wordLayout}=await inspectWordSource(await wordForEditing({bytes,files}));
    if (wordLayout) {
      const reference={...wordLayout,styles:[],paragraphs:wordLayout.paragraphs.map(({n,style,format,runs,cell,list,level})=>
        ({n,style,format,runs,cell,list,level}))};
      const layout=fittedLayout(reference,Math.min(24000,200_000-text.length-32));
      if (layout) return {text,layout:'\n\n'+JSON.stringify({referenceLayout:layout})};
    }
  } catch { /* The validated text is still useful independently. */ }
  return {text};
}

export async function importDocument(file: File, textOnly = false) {
  const ext = extensionOf(file.name);
  if (ext === 'zip') throw new Error('WRITING_FORMAT');
  if (ext === 'json') return normalizeEndings(parsePortableDocument(await readWritingText(file)).markdown);
  if (ext === 'rtf') return rtfToMarkdown(await readWritingText(file), textOnly);
  if (ext === 'docx' || ext === 'doc' || ext === 'odt') {
    const { importOffice } = await import('./officeImport');
    const bytes = ext === 'odt' ? await bytesFrom(file, zipImportLimit.maxCompressed) : await wordBytes(file);
    const markdown = markdownFromText(await importOffice(bytes, ext === 'odt' ? ext : 'docx', textOnly), 'html');
    if (!markdown.trim()) throw new Error('WRITING_FORMAT');
    return markdown;
  }
  if (ext === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return markdownFromText(await pdfText(await bytesFrom(file, zipImportLimit.maxCompressed)), 'txt');
  }
  if (!textExtensions.has(ext) && ext !== 'html' && ext !== 'htm') throw new Error('WRITING_FORMAT');
  return markdownFromText(await readWritingText(file), ext);
}

export async function importWritingFiles(file: File, folder: string, untitled: string) {
  const ext = extensionOf(file.name);
  if (ext === 'zip') return importZip(file, folder);
  if (ext === 'json') {
    const doc = parsePortableDocument(await readWritingText(file));
    return [{ title: doc.title, folder: doc.folder || folder, markdown: normalizeEndings(doc.markdown), docx: doc.docx, originalDocx: doc.originalDocx }];
  }
  const title = file.name.replace(/\.[^.]+$/, '').slice(0, 160) || untitled;
  if (ext === 'docx' || ext === 'doc') {
    const bytes = await wordBytes(file);
    const { encodeWordSource } = await import('./wordRoundTrip');
    const markdown = await projectWord(bytes);
    return [{ title, folder, markdown, docx: encodeWordSource(bytes) }];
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
  json: 'application/json;charset=utf-8', rtf: 'application/rtf;charset=utf-8', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text',
};

export async function wordMarkdown(files: Record<string, Uint8Array>, keepEmpty = false) {
  const { wordHtml } = await import('./officeImport');
  const html = await wordHtml(files, { styleMap: ['u => u'], keepEmpty, projection: true });
  const markdown = htmlToMarkdown(html, true);
  if (markdown.length <= writingLimit || !html.includes('<img')) return markdown;
  return htmlToMarkdown(html.replace(/<img\b[^>]*>/gi, ''), true);
}

async function indexWord(bytes: Uint8Array<ArrayBuffer>, files: Record<string, Uint8Array>) {
  try {
    return { markdown: await wordMarkdown(files), textOnly: false };
  } catch {
    const { nativeBodyText } = await import('./nativeWordPackage');
    const text = await nativeBodyText({ bytes, files });
    return { markdown: markdownFromText(text, 'txt'), textOnly: true };
  }
}

export async function verifyWordProjection(files: Record<string, Uint8Array>, expected: string) {
  const { wordProjectionHtml, wordProjectionKey, WordEditUnsupported } = await import('./wordRoundTrip');
  const matches = async (keepEmpty: boolean) =>
    wordProjectionKey(wordProjectionHtml(renderMarkdown(await wordMarkdown(files,keepEmpty)))) === expected;
  // Removing a selected paragraph can leave a real blank line. Verify it
  // against the package rather than silently discarding it on either side.
  if (await matches(false) || expected.includes('<p></p>') && await matches(true)) return;
  throw new WordEditUnsupported('reimport differs');
}

export async function currentWord(source: string, markdown: string) {
  const { openWordSource, wordForEditing, writeWordChanges, WordEditUnsupported, wordProjectionHtml, wordProjectionKey } = await import('./wordRoundTrip');
  const { bytes, files } = openWordSource(source);
  const { wordHtml } = await import('./officeImport');
  const { markdown: baseline, textOnly } = await indexWord(bytes, files);
  if (markdown === baseline) return { bytes, files, recovered: textOnly };
  // An index recovered from plain text cannot identify formatting boundaries
  // for an older Markdown-only revision or an Assistant rewrite.
  if (textOnly) throw new WordEditUnsupported();
  // Previously stored projections omitted underlines and collapsed whitespace.
  if (markdown === htmlToMarkdown(await wordHtml(files, { projection: true }))) return { bytes, files };
  let sourceHtml = wordProjectionHtml(renderMarkdown(baseline));
  const editedHtml = wordProjectionHtml(renderMarkdown(markdown));
  const expected = wordProjectionKey(editedHtml);
  if (wordProjectionKey(sourceHtml) === expected) return { bytes, files };
  if (expected.includes('<p></p>') && expected !== '<p></p>') {
    sourceHtml = wordProjectionHtml(renderMarkdown(await wordMarkdown(files,true)));
    if (wordProjectionKey(sourceHtml) === expected) return { bytes, files };
  }
  const working = await wordForEditing({ bytes, files });
  const updated = await writeWordChanges(working.files, sourceHtml, editedHtml);
  if (!updated) throw new WordEditUnsupported();
  // Verify the projection after reimport.
  await verifyWordProjection(updated,expected);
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

export async function exportWord(row: WritingRevision) {
  if (!row.docx) {
    const { exportOffice } = await import('./officeExport');
    return exportOffice(await exportBody(row), 'docx', row.title);
  }
  const { bytes } = await currentWord(row.docx, row.markdown);
  return new Blob([bytes], { type: mime.docx });
}

export async function projectWord(bytes: Uint8Array<ArrayBuffer>) {
  const { assertWordPackage, officePackage } = await import('./officeImport');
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
    downloadBlob(name, await exportOffice(await exportBody(row), format, row.title));
    return;
  }
  const payload = format === 'json' ? portableDocumentJson(row)
    : format === 'html' ? '<!doctype html><meta charset="utf-8"><article dir="auto">' + (await exportBody(row)).innerHTML + '</article>'
    : format === 'md' ? row.markdown : plainText(row.markdown);
  downloadTextFile(name, payload, mime[format]);
}

// ZIP paths need to work on normalization-insensitive filesystems and those
// that limit each name to 255 UTF-8 bytes.
const zipPathKey = (path: string) => path.normalize('NFC').toLowerCase();
function zipName(stem: string, suffix = '', maxUnits = Infinity) {
  let bytes = suffix.length; // Suffixes are ASCII.
  let end = 0;
  for (const character of stem) {
    const point = character.codePointAt(0)!;
    const length = point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    if (bytes + length > 255 || end + character.length + suffix.length > maxUnits) break;
    bytes += length;
    end += character.length;
  }
  return stem.slice(0, end) + suffix;
}

// fileStem's length cap can fall between the two halves of a surrogate pair.
const zipStem = (value: string) => fileStem(value).replace(/[\uD800-\uDFFF]/gu, '') || 'document';

export function exportDocuments(documents: WritingRevision[]) {
  if (documents.length > zipImportLimit.maxFiles) throw new Error('WRITING_SIZE');
  const entries: Record<string, Uint8Array> = Object.create(null);
  let total = 0;
  const names = new Set<string>();
  const suffixes = new Map<string, number>();
  const directories = new Set<string>();
  const directoryNames = new Map<string, string>();
  const folders = documents.map(document => ({ document, segments: document.folder.split('/').filter(Boolean) }));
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
      source += segment + '/';
      const known = directoryNames.get(source);
      if (known) { directory = known; continue; }
      const stem = zipStem(segment);
      // Reserve a segment and delimiter for every descendant to keep the
      // exported folder editable and importable even after collisions.
      const limit = writingFolderLimit - directory.length - 2 * (descendantDepth.get(source) ?? 0);
      let candidate = directory + (zipName(stem, '', limit) || '_') + '/';
      let suffix = 2;
      while (directories.has(zipPathKey(candidate))) {
        const ending = '-' + suffix;
        const compact = suffix.toString(36);
        const name = ending.length <= limit ? zipName(stem, ending, limit)
          : compact.length <= limit ? compact : String.fromCharCode(0x4e00 + suffix);
        candidate = directory + name + '/';
        suffix++;
      }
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
    let path = directory + zipName(stem, '.md');
    const key = zipPathKey(path);
    let suffix = suffixes.get(key) ?? 2;
    // A file and a directory cannot have the same name on extraction.
    while (names.has(zipPathKey(path)) || directories.has(zipPathKey(path + '/'))) {
      path = directory + zipName(stem, '-' + suffix++ + '.md');
    }
    suffixes.set(key, suffix);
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
