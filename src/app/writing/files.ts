import { saveWritingEdits } from '../../data/writing';

export const importAccept = '.md,.markdown,.txt,.text,.html,.htm,.json,.zip,.docx,.odt,.rtf,.pdf';
export const fileStem = (title: string) => title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').slice(0, 120) || 'document';

export async function importBatch(profileId: string, files: File[], folder: string, untitled: string, allowPartial = false) {
  if (files.length > 50 || files.reduce((size, file) => size + file.size, 0) > 24_000_000) throw new Error('WRITING_SIZE');
  const { importWritingFiles } = await import('./formats');
  const inputs = [];
  let failed = false;
  for (const file of files) {
    try {
      for (const item of await importWritingFiles(file, folder, untitled)) {
        inputs.push({ id: crypto.randomUUID(), content: { ...item, deleted: false as const } });
      }
    } catch (error) {
      if (!allowPartial) throw error;
      failed = true;
    }
    if (inputs.length > 50) throw new Error('WRITING_SIZE');
  }
  if (!inputs.length) throw new Error('WRITING_FORMAT');
  return { imported: await saveWritingEdits(profileId, inputs), failed };
}
