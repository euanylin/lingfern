import { writingBackup } from '../../shared/writing';
import { graphemePrefix } from '../../shared/graphemes';
import { assistantSource, attachmentBudgetCost, pdfMime, writingAttachmentBudget, writingAttachmentLimit,
  writingAttachmentTextLimit as MAX_TEXT, type WritingAttachment } from '../../shared/writingAi';
import { readWritingText } from './files';

const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'ico', 'tif', 'tiff', 'heic', 'heif']);
const documentExtensions = new Set(['pdf', 'doc', 'docx', 'docm', 'odt', 'rtf', 'pptx', 'pptm', 'xlsx', 'xlsm']);
const documentTypes = new Map([
  ['application/msword','doc'],
  [pdfMime,'pdf'], ['application/rtf','rtf'], ['text/rtf','rtf'],
  ['application/vnd.oasis.opendocument.text','odt'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation','pptx'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx'],
]);
const MAX_FILE = 24_000_000;
const MAX_EDGE = 1568;

export type AttachmentFailure = 'ATTACHMENT_COUNT' | 'ATTACHMENT_SIZE' | 'ATTACHMENT_TYPE';
export type LocalAttachment = WritingAttachment & { layout?:string };

export function providerAttachments(items:LocalAttachment[],formatting:boolean):WritingAttachment[] {
  return items.map(({layout,...item})=>item.kind==='text' && formatting && layout ? {...item,text:item.text+layout} : item);
}

const extension = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

function base64(bytes: string) {
  return bytes.slice(bytes.indexOf(',') + 1);
}

async function readImage(file: File): Promise<{ mime: 'image/png' | 'image/jpeg'; data: string }> {
  const bitmap = await createImageBitmap(file).catch(() => undefined);
  if (!bitmap) throw new Error('ATTACHMENT_TYPE');
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  // Preserve alpha outside JPEG.
  const mime: 'image/png' | 'image/jpeg' = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  try {
    if (!context) throw new Error('ATTACHMENT_TYPE');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally { bitmap.close(); }
  return { mime, data: base64(canvas.toDataURL(mime, .85)) };
}

async function readText(file: File, ext: string) {
  const markdown = ext === 'md' || ext === 'markdown' || file.type === 'text/markdown';
  const json = ext === 'json' || file.type === 'application/json';
  if (!markdown && !json && file.size > MAX_TEXT * 4 + 3) throw new Error('ATTACHMENT_SIZE');
  const text = await readWritingText(file);
  if (/[\x00-\x08\x0b\x0e-\x1f]/.test(text)) throw new Error('ATTACHMENT_TYPE');
  if (markdown) return assistantSource(text).markdown;
  if (json && text.trimStart().startsWith('{')) {
    let value: unknown;
    try { value = JSON.parse(text); } catch { return text; } // Use only current Markdown as an AI reference. Portable Writing files may also contain two binary packages.
    if (value && typeof value === 'object') {
      if ('markdown' in value && typeof value.markdown === 'string' && ('docx' in value || 'originalDocx' in value)) {
        return assistantSource(value.markdown).markdown;
      }
      // A workspace backup also holds deleted documents, versions and extensions.
      if ('product' in value && value.product === 'Lingfern' && 'kind' in value && value.kind === 'writing') {
        const { documents } = writingBackup.parse(value);
        return documents.filter(doc=>!doc.deleted).map(doc=>JSON.stringify({
          title:doc.title, markdown:assistantSource(doc.markdown).markdown,
        })).join('\n');
      }
    }
  }
  return text;
}

async function readAttachment(file: File): Promise<LocalAttachment> {
  const suffix = extension(file.name);
  const ext = documentExtensions.has(suffix) ? suffix : documentTypes.get(file.type) ?? suffix;
  const name = graphemePrefix(file.name, 200) || 'file';
  if (ext === 'pdf') {
    const { pdfText } = await import('./pdfImport');
    return { kind: 'text', name, mime: pdfMime, text: await pdfText(file) };
  }
  if (file.size > MAX_FILE) throw new Error('ATTACHMENT_SIZE');
  // Treat SVG as source text.
  if ((file.type.startsWith('image/') && file.type !== 'image/svg+xml' && ext !== 'svg') || imageExtensions.has(ext)) {
    return { kind: 'image', name, ...await readImage(file) };
  }
  const {text,layout} = ext==='doc' || ext==='docx' ? await (await import('./formats')).wordReference(file)
    : {text:documentExtensions.has(ext)
      ? await (await import('./attachmentDocument')).attachmentDocumentText(ext === suffix ? file : new File([file], 'attachment.' + ext), ext)
      : await readText(file, ext),layout:undefined};
  if (text.length > MAX_TEXT) throw new Error('ATTACHMENT_SIZE');
  if (!text.trim()) throw new Error('ATTACHMENT_TYPE');
  return { kind: 'text', name, mime: file.type.slice(0, 120) || 'text/plain', text, ...(layout && {layout}) };
}

export async function addAttachments(current: LocalAttachment[], files: File[]) {
  const accepted: LocalAttachment[] = [];
  let failure: AttachmentFailure | undefined;
  const sizeOf=(item:LocalAttachment)=>attachmentBudgetCost(item)+(item.layout?.length ?? 0);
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
      failure = error instanceof Error && ['ATTACHMENT_SIZE', 'WRITING_SIZE'].includes(error.message) ? 'ATTACHMENT_SIZE' : 'ATTACHMENT_TYPE';
    }
  }
  return { items: [...current, ...accepted], failure };
}

export const attachmentLabel = (attachment: WritingAttachment) =>
  attachment.kind === 'text' ? `${attachment.name} · ${Math.max(1, Math.round(attachment.text.length / 1000))}k` : attachment.name;
