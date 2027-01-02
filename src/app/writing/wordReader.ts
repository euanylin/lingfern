type Reader = 'formats' | 'officeImport' | 'wordRoundTrip' | 'wordPrivacy';
declare const __LINGFERN_WORD_MODULES__: Record<Reader, string> & { shared: string[]; legacy: string[] };

export function builtWordModules() {
  return typeof __LINGFERN_WORD_MODULES__ === 'undefined' ? undefined : __LINGFERN_WORD_MODULES__;
}

// WebKit can retain a failed static import on its parent. Load the implementation first.
export const loadWordChunk = (path: string) => import(/* @vite-ignore */ path);

// Retry only the import. Parsing a file or sending a message must never run twice.
export async function loadWordReader<T>(load: () => Promise<T>, reader?: Reader | 'legacy') {
  const paths = reader && builtWordModules()?.[reader];
  const attempt = async () => {
    if (paths) for (const path of typeof paths === 'string' ? [paths] : paths) await loadWordChunk(path);
    return load();
  };
  try { return await attempt(); }
  catch {
    try { return await attempt(); }
    catch (cause) { throw new Error('WRITING_MODULE', { cause }); }
  }
}

export const loadWritingFormats = () => loadWordReader(() => import('./formats'), 'formats');
export const loadOfficeImport = () => loadWordReader(() => import('./officeImport'), 'officeImport');
