import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.mjs?worker&url';

export async function pdfText(source: Blob | Uint8Array<ArrayBuffer>) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: bytes, useWasm: false, enableXfa: false, stopAtErrors: true });
  const pages: string[] = [];
  try {
    const pdf = await task.promise;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      try {
        const content = await page.getTextContent();
        const text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim();
        if (text) pages.push(text);
      } finally { page.cleanup(); }
    }
    if (!pages.length) throw new Error('WRITING_PDF_NO_TEXT');
    return pages.join('\n\n');
  } finally { await task.destroy(); }
}
