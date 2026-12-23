import { saveWritingEdits } from '../../data/writing';
import { compactExportStem } from '../../shared/exportName';
import { writingContent, writingDocumentLimit, writingDocxLimit, writingLimit } from '../../shared/writing';

export function decodeWritingText(bytes: Uint8Array) {
  const littleEndian = bytes[0] === 0xff && bytes[1] === 0xfe;
  const bigEndian = bytes[0] === 0xfe && bytes[1] === 0xff;
  return new TextDecoder(littleEndian ? 'utf-16le' : bigEndian ? 'utf-16be' : 'utf-8', { fatal: true }).decode(bytes);
}

export const readWritingText = async (file: File) => decodeWritingText(new Uint8Array(await file.arrayBuffer()));

export const importAccept = '.md,.markdown,.txt,.text,.html,.htm,.json,.zip,.docx,.doc,.odt,.rtf,.pdf';
export const extendedImage = (file: File) => /^image\/(?:svg\+xml|webp|(?:x-ms-)?bmp)$/i.test(file.type)
  || /\.(svg|webp|bmp)$/i.test(file.name);
export const safeStem = (title: string) => title.replace(/[\\/:*?"<>|\p{Cc}\p{Cs}]/gu, '_').trim().replace(/^\.+|[. ]+$/gu, '') || 'document';
export const fileStem = (title: string) => compactExportStem(safeStem(title).split(' '), { fallback: 'document' });

export async function importBatch(profileId: string, files: File[], folder: string, untitled: string, allowPartial = false) {
  // JSON can hold two Word packages plus escaped Markdown.
  const maxBytes = files.length === 1 && /\.json$/i.test(files[0].name)
    ? writingDocxLimit * 8 / 3 + writingLimit * 6 + 8192 : writingDocxLimit;
  // PDFs are read one at a time and do not consume the other formats' byte budget.
  if (files.length > 50 || files.reduce((size, file) => /\.pdf$/i.test(file.name) ? size : size + file.size, 0) > maxBytes) {
    throw new Error('WRITING_SIZE');
  }
  const { importWritingFiles } = await import('./formats');
  const inputs = [];
  let failed = false;
  for (const file of files) {
    try {
      const contents = (await importWritingFiles(file, folder, untitled)).map(item => ({ ...item, deleted: false }));
      if (allowPartial) for (const content of contents) writingContent.parse(content);
      inputs.push(...contents.map(content => ({ id: crypto.randomUUID(), content })));
    } catch (error) {
      if (!allowPartial) throw error;
      failed = true;
    }
    if (inputs.length > (files.length === 1 ? writingDocumentLimit : 50)) throw new Error('WRITING_SIZE');
  }
  if (!inputs.length) throw new Error('WRITING_FORMAT');
  return { imported: await saveWritingEdits(profileId, inputs), failed };
}
