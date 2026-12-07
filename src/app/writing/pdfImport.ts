import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { writingLimit } from '../../shared/writing';

export async function pdfText(bytes: Uint8Array<ArrayBuffer>) {
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: bytes, useWasm: false, enableXfa: false, stopAtErrors: true });
  const pages: string[] = [];
  let length = 0;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 250) throw new Error('WRITING_SIZE');
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.flatMap(item => 'str' in item ? [item.str, item.hasEOL ? '\n' : ' '] : []).join('').trim();
      length += text.length + 2;
      if (length > writingLimit) throw new Error('WRITING_SIZE');
      pages.push(text);
      page.cleanup();
    }
    if (!pages.some(Boolean)) throw new Error('WRITING_PDF_NO_TEXT');
    return pages.filter(Boolean).join('\n\n');
  } finally { await task.destroy(); }
}
