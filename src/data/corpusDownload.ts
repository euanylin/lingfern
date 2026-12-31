import { readResourceBytes } from './resourceBytes';
import { withDeadline } from '../shared/deadline';

const stalled = 'CORPUS_DOWNLOAD_TIMEOUT';

export function corpusUnavailable(error: unknown) {
  return error instanceof TypeError || error instanceof Error && (error.message === 'MISSING_CORPUS'
    || error.name === 'TimeoutError' && error.message === stalled);
}

// Keep slow downloads alive while bytes arrive. Verification and storage run separately.
const idle = 30_000;
export function downloadCorpusBytes(file: { path: string; bytes: number }, signal?: AbortSignal, archive?: { onProgress: (bytes: number) => void }) {
  return withDeadline(signal ?? new AbortController().signal, idle, async (operation, extend) => {
    const init: RequestInit = { credentials: 'omit', signal: operation };
    if (archive) { init.cache = 'no-cache'; init.redirect = 'error'; }
    const response = await fetch(file.path, init);
    if (!response.ok || !response.body || operation.aborted) {
      void response.body?.cancel().catch(() => {});
      operation.throwIfAborted();
      throw new Error('MISSING_CORPUS');
    }
    extend(idle);
    return readResourceBytes(response.body, file.bytes, 'CORPUS_INTEGRITY', {
      signal: operation, releaseFetchChunks: !!archive,
      onProgress(bytes) { extend(idle); archive?.onProgress(bytes); },
    });
  }, stalled);
}
