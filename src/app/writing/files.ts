import { saveWritingEdits } from '../../data/writing';
import { compactExportStem, portableFileName } from '../../shared/exportName';
import { writingContent, writingDocumentLimit, writingDocxLimit } from '../../shared/writing';
import { loadWritingFormats } from './wordReader';

function textDecoder(bytes: Uint8Array) {
  const littleEndian = bytes[0] === 0xff && bytes[1] === 0xfe;
  const bigEndian = bytes[0] === 0xfe && bytes[1] === 0xff;
  return new TextDecoder(littleEndian ? 'utf-16le' : bigEndian ? 'utf-16be' : 'utf-8', { fatal: true });
}

export function decodeWritingText(bytes: Uint8Array) {
  return textDecoder(bytes).decode(bytes);
}

export async function readWritingText(file: File) {
  const chunk = 4 * 1024 * 1024;
  if (file.size <= chunk) return decodeWritingText(new Uint8Array(await file.arrayBuffer()));
  // Keep only one byte chunk while decoding, including split multibyte characters.
  let decoder: TextDecoder | undefined, text = '';
  for (let start = 0; start < file.size; start += chunk) {
    const bytes = new Uint8Array(await file.slice(start, start + chunk).arrayBuffer());
    decoder ??= textDecoder(bytes);
    text += decoder.decode(bytes, { stream: start + chunk < file.size });
  }
  return text;
}

export const importAccept = '.md,.markdown,.txt,.text,.html,.htm,.json,.zip,.docx,.doc,.odt,.rtf,.pdf';
export const extendedImage = (file: File) => /^image\/(?:svg\+xml|webp|(?:x-ms-)?bmp)$/i.test(file.type)
  || /\.(svg|webp|bmp)$/i.test(file.name)
  || (!file.type || file.type === 'application/octet-stream') && /\.(png|jpe?g|gif)$/i.test(file.name);
export const writingImage = (file: File) => file.type.startsWith('image/') || extendedImage(file);
export const safeStem = (title: string) => title.replace(/[\\/:*?"<>|\p{Cc}\p{Cs}]/gu, '_').trim().replace(/^\.+|[. ]+$/gu, '') || 'document';
export const fileStem = (title: string) => compactExportStem(portableFileName(safeStem(title)).split(' '), { fallback: 'document' });

export type ChooseZipFolder = (file: string, folder: string, example: string) => Promise<'archive' | 'current' | undefined>;

export async function importBatch(profileId: string, files: File[], folder: string, untitled: string,
  allowPartial = false, chooseZipFolder?: ChooseZipFolder) {
  // A single portable JSON can hold the full local text and two Word packages.
  const portable = files.length === 1 && /\.json$/i.test(files[0].name);
  if (files.length > 50 || !portable && files.reduce((size, file) => /\.pdf$/i.test(file.name) ? size : size + file.size, 0) > writingDocxLimit) {
    throw new Error('WRITING_SIZE');
  }
  const { importWritingFiles } = await loadWritingFormats();
  const inputs = [];
  let failed = false;
  for (const file of files) {
    try {
      const contents = (await importWritingFiles(file, folder, untitled, chooseZipFolder)).map(item => ({ ...item, deleted: false }));
      if (allowPartial) for (const content of contents) writingContent.parse(content);
      inputs.push(...contents.map(content => ({ id: crypto.randomUUID(), content })));
    } catch (error) {
      if (error instanceof Error && error.message === 'WRITING_IMPORT_CANCELLED') return { imported: [], failed: false };
      if (!allowPartial) throw error;
      failed = true;
    }
    if (inputs.length > (files.length === 1 ? writingDocumentLimit : 50)) throw new Error('WRITING_SIZE');
  }
  if (!inputs.length) throw new Error('WRITING_FORMAT');
  return { imported: await saveWritingEdits(profileId, inputs), failed };
}
