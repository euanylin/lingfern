import { wordMime, writingBackup, writingBranchLabel, writingDocxLimit } from '../../shared/writing';
import { graphemePrefix } from '../../shared/graphemes';
import { assistantSource, attachmentBudgetCost, pdfMime, writingAttachmentBudget, writingAttachmentLimit,
  writingAttachmentTextLimit as MAX_TEXT, type WritingAttachment } from '../../shared/writingAi';
import { readWritingText } from './files';
import { loadWritingFormats } from './wordReader';
import { imageExtensions } from './attachmentFormats';

const documentExtensions = new Set(['pdf', 'doc', 'docx', 'docm', 'odt', 'rtf', 'pptx', 'pptm', 'xlsx', 'xlsm']);
const documentTypes = new Map([
  ['application/msword','doc'],
  [pdfMime,'pdf'], ['application/rtf','rtf'], ['text/rtf','rtf'],
  ['application/vnd.oasis.opendocument.text','odt'],
  ['application/vnd.ms-word.document.macroenabled.12','docm'],
  ['application/vnd.ms-powerpoint.presentation.macroenabled.12','pptm'],
  ['application/vnd.ms-excel.sheet.macroenabled.12','xlsm'],
  [wordMime,'docx'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation','pptx'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx'],
]);
const MAX_EDGE = 1568;

export type AttachmentFailure = 'ATTACHMENT_COUNT' | 'ATTACHMENT_SIZE' | 'ATTACHMENT_TYPE' | 'ATTACHMENT_LOAD';
export type LocalAttachment = WritingAttachment & { layout?: string; sourceFormat: string };

export function providerAttachments(items: LocalAttachment[], formatting: boolean): WritingAttachment[] {
  return items.map(item => item.kind === 'image'
    ? { kind: item.kind, name: item.name, mime: item.mime, data: item.data }
    : { kind: item.kind, name: item.name, mime: item.mime, text: item.text + (formatting ? item.layout ?? '' : '') });
}

const extension = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

function base64(bytes: string) {
  return bytes.slice(bytes.indexOf(',') + 1);
}

async function readImage(file: File): Promise<{ mime: 'image/png' | 'image/jpeg'; data: string }> {
  const bitmap = await createImageBitmap(file).catch(() => undefined);
  if (!bitmap) throw new Error('ATTACHMENT_TYPE');
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const mime: 'image/png' | 'image/jpeg' = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('ATTACHMENT_TYPE');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { mime, data: base64(canvas.toDataURL(mime, .85)) };
  } finally { bitmap.close(); }
}

async function referenceMarkdown(markdown: string, docx: unknown) {
  if (typeof docx !== 'string' || !docx.startsWith('UEs')) return assistantSource(markdown).markdown;
  const [{ currentWord }, { wordForEditing }, { wordAssistantSource }] = await Promise.all([
    loadWritingFormats(), import('./wordRoundTrip'), import('./wordPrivacy'),
  ]);
  // A portable revision may carry an older package with Markdown-only edits.
  const { files } = await wordForEditing(await currentWord(docx, markdown));
  return (await wordAssistantSource(files, markdown)).markdown;
}

async function writingExportText(text: string) {
  if (!text.includes('"')) return;
  let value: unknown;
  if (text.trimStart().startsWith('{')) {
    try { value = JSON.parse(text); } catch { value = undefined; }
  }
  if (value === undefined) {
    // Never fall back to sending a damaged export as raw text.
    const backup = /"kind"\s*:\s*"writing"/.test(text) &&
      (/"product"\s*:\s*"Lingfern"/.test(text) || /"documents"\s*:/.test(text));
    const draft = /"folder"\s*:/.test(text) && /"title"\s*:/.test(text) &&
      (/^\s*[{"]/.test(text) || /"markdown"\s*:/.test(text)) ||
      /"markdown"\s*:/.test(text) && /"(?:docx|originalDocx)"\s*:/.test(text);
    if (backup || draft) throw new Error('ATTACHMENT_TYPE');
    return;
  }
  if (!value || typeof value !== 'object') return;
  const product = 'product' in value && value.product === 'Lingfern';
  const writing = 'kind' in value && value.kind === 'writing';
  if (product && writing || (product || writing) && 'documents' in value && 'versions' in value) {
    const { documents } = writingBackup.parse(value);
    const rows: string[] = [];
    let length = 0;
    for (const doc of documents) {
      // Backups keep deleted conflicts as recoverable copies until edited.
      const label = writingBranchLabel(doc.revision, true);
      if (doc.deleted || doc.title === label || doc.title.endsWith(' ' + label)) continue;
      const row = JSON.stringify({ title: doc.title, markdown: await referenceMarkdown(doc.markdown, doc.docx) });
      length += row.length + (rows.length ? 1 : 0);
      if (length > MAX_TEXT) throw new Error('ATTACHMENT_SIZE');
      rows.push(row);
    }
    return rows.join('\n');
  }
  const packageData = 'docx' in value || 'originalDocx' in value;
  const metadata = 'title' in value && 'folder' in value;
  const portable = packageData && ('markdown' in value || metadata) ||
    metadata && 'markdown' in value && Object.keys(value).length === 3;
  if (portable) {
    if (!('markdown' in value) || typeof value.markdown !== 'string') throw new Error('ATTACHMENT_TYPE');
    return referenceMarkdown(value.markdown, 'docx' in value ? value.docx : undefined);
  }
}

async function readText(file: File, ext: string, mime: string) {
  const markdown = ext === 'md' || ext === 'markdown' || mime === 'text/markdown';
  const json = ext === 'json' || mime === 'application/json';
  if (!markdown && !json && file.size > MAX_TEXT * 4 + 3) throw new Error('ATTACHMENT_SIZE');
  const text = await readWritingText(file);
  if (/[\x00-\x08\x0b\x0e-\x1f]/.test(text)) throw new Error('ATTACHMENT_TYPE');
  return await writingExportText(text) ?? (markdown ? assistantSource(text).markdown : text);
}

async function readReference(file: File, ext: string, mime: string): Promise<{ text: string; layout?: string }> {
  if (ext === 'doc' || ext === 'docx' || ext === 'docm') {
    const { wordReference } = await loadWritingFormats();
    return wordReference(file);
  }
  if (!documentExtensions.has(ext)) return { text: await readText(file, ext, mime) };
  const { attachmentDocumentText } = await import('./attachmentDocument');
  const source = ext === extension(file.name) ? file : new File([file], 'attachment.' + ext);
  return { text: await attachmentDocumentText(source, ext) };
}

async function readAttachment(file: File): Promise<LocalAttachment> {
  const suffix = extension(file.name);
  const mime = file.type.split(';', 1)[0].trim();
  const ext = documentExtensions.has(suffix) ? suffix : documentTypes.get(mime) ?? suffix;
  const name = graphemePrefix(file.name, 200) || 'file';
  if (ext === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return { kind: 'text', name, sourceFormat: ext, mime: pdfMime, text: await pdfText(file) };
  }
  if (file.size > writingDocxLimit) throw new Error('ATTACHMENT_SIZE');
  // Treat SVG as source text.
  if ((mime.startsWith('image/') && mime !== 'image/svg+xml' && ext !== 'svg') || imageExtensions.has(ext)) {
    return { kind: 'image', name, sourceFormat: imageExtensions.has(ext) ? ext : mime.slice(6), ...await readImage(file) };
  }
  const { text, layout } = await readReference(file, ext, mime);
  if (text.length > MAX_TEXT) throw new Error('ATTACHMENT_SIZE');
  if (!text.trim()) throw new Error('ATTACHMENT_TYPE');
  const sourceFormat = documentExtensions.has(ext) ? ext : mime === 'text/markdown' ? 'md'
    : mime === 'application/json' ? 'json' : mime === 'text/csv' ? 'csv' : !file.name.includes('.') && mime === 'text/plain' ? 'txt' : ext;
  return { kind: 'text', name, sourceFormat, mime: file.type.slice(0, 120) || 'text/plain', text, ...(layout && { layout }) };
}

export async function addAttachments(current: LocalAttachment[], files: File[]) {
  const accepted: LocalAttachment[] = [];
  let failure: AttachmentFailure | undefined;
  const sizeOf = (item: LocalAttachment) => attachmentBudgetCost(item) + (item.layout?.length ?? 0);
  let total = current.reduce((size, item) => size + sizeOf(item), 0);
  for (const file of files) {
    if (current.length + accepted.length >= writingAttachmentLimit) { failure = 'ATTACHMENT_COUNT'; break; }
    try {
      const attachment = await readAttachment(file);
      const size = sizeOf(attachment);
      if (total + size > writingAttachmentBudget) { failure = 'ATTACHMENT_SIZE'; continue; }
      total += size;
      accepted.push(attachment);
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      failure = code === 'WRITING_MODULE' ? 'ATTACHMENT_LOAD'
        : code === 'ATTACHMENT_SIZE' || code === 'WRITING_SIZE' ? 'ATTACHMENT_SIZE' : 'ATTACHMENT_TYPE';
    }
  }
  return { items: [...current, ...accepted], failure };
}

export const attachmentLabel = (attachment: WritingAttachment) =>
  attachment.kind === 'text' ? `${attachment.name} · ${Math.max(1, Math.round(attachment.text.length / 1000))}k` : attachment.name;
