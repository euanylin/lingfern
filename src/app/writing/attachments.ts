import { attachmentSize, writingAttachmentBudget, writingAttachmentLimit, type WritingAttachment } from '../../shared/writingAi';

const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'ico', 'tif', 'tiff', 'heic', 'heif']);
const documentExtensions = new Set(['pdf', 'docx', 'docm', 'odt', 'rtf', 'pptx', 'pptm', 'xlsx', 'xlsm']);
const MAX_FILE = 24_000_000;
const MAX_TEXT = 200_000;
const MAX_EDGE = 1568;

export type AttachmentFailure = 'ATTACHMENT_COUNT' | 'ATTACHMENT_SIZE' | 'ATTACHMENT_TYPE';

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
  if (!context) { bitmap.close(); throw new Error('ATTACHMENT_TYPE'); }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { mime, data: base64(canvas.toDataURL(mime, .85)) };
}

async function readText(file: File) {
  if (file.size > MAX_TEXT * 4 + 3) throw new Error('ATTACHMENT_SIZE');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const littleEndian = bytes[0] === 0xff && bytes[1] === 0xfe;
  const bigEndian = bytes[0] === 0xfe && bytes[1] === 0xff;
  const text = new TextDecoder(littleEndian ? 'utf-16le' : bigEndian ? 'utf-16be' : 'utf-8', { fatal: true }).decode(bytes);
  if (/[\x00-\x08\x0b\x0e-\x1f]/.test(text)) throw new Error('ATTACHMENT_TYPE');
  return text;
}

async function readAttachment(file: File): Promise<WritingAttachment> {
  if (file.size > MAX_FILE) throw new Error('ATTACHMENT_SIZE');
  const ext = extension(file.name);
  const name = file.name.slice(0, 200) || 'file';
  // Treat SVG as source text.
  if ((file.type.startsWith('image/') && file.type !== 'image/svg+xml' && ext !== 'svg') || imageExtensions.has(ext)) {
    return { kind: 'image', name, ...await readImage(file) };
  }
  const text = documentExtensions.has(ext)
    ? await (await import('./attachmentDocument')).attachmentDocumentText(file, ext)
    : await readText(file);
  if (text.length > MAX_TEXT) throw new Error('ATTACHMENT_SIZE');
  if (!text.trim()) throw new Error('ATTACHMENT_TYPE');
  return { kind: 'text', name, mime: file.type.slice(0, 120) || 'text/plain', text };
}

export async function addAttachments(current: WritingAttachment[], files: File[]) {
  const accepted: WritingAttachment[] = [];
  let failure: AttachmentFailure | undefined;
  let total = current.reduce((size, item) => size + attachmentSize(item), 0);
  for (const file of files) {
    if (current.length + accepted.length >= writingAttachmentLimit) { failure = 'ATTACHMENT_COUNT'; break; }
    try {
      const attachment = await readAttachment(file);
      const size = attachmentSize(attachment);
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
