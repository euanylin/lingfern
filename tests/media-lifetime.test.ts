import { afterEach, expect, it, vi } from 'vitest';
import { checkPreviewMedia } from '../src/data/exerciseRecording';
import { checkRecording, installCommunityPack } from '../src/data/communityInstall';
import { downloadBlob } from '../src/app/downloadTextFile';
import { addAttachments } from '../src/app/writing/attachments';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each(['cancel', 'timeout', 'invalid'])('closes a decoded illustration once on %s', async reason => {
  vi.useFakeTimers();
  const caches = { has: async () => false };
  vi.stubGlobal('window', { caches });
  vi.stubGlobal('caches', caches);
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: {} }) } });
  const started = Promise.withResolvers<void>();
  const decoded = Promise.withResolvers<{ width: number; height: number; close: () => void }>();
  vi.stubGlobal('createImageBitmap', () => { started.resolve(); return decoded.promise; });
  const controller = new AbortController();
  const pack = { id: 'illustrated', hash: 'b'.repeat(64), lessons: [], sources: [], dictionary: [], media: { 'leaf.png': new Uint8Array(1) } };
  const result = installCommunityPack(pack, 'reader', controller.signal);
  const failure = expect(result).rejects.toMatchObject(reason === 'cancel' ? { name: 'AbortError' } : { message: 'COMMUNITY_MEDIA' });
  await started.promise;
  const close = vi.fn();
  if (reason === 'timeout') await vi.advanceTimersByTimeAsync(10_000);
  if (reason === 'cancel') controller.abort();
  decoded.resolve({ width: reason === 'invalid' ? 2049 : 32, height: 32, close });
  await failure;
  expect(close).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('releases a writing attachment when canvas initialization fails', async () => {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', async () => ({ width: 64, height: 48, close }));
  vi.stubGlobal('document', { createElement: () => { throw new Error('Canvas unavailable'); } });
  const image = new File(['image'], 'leaf.png', { type: 'image/png' });
  expect(await addAttachments([], [image])).toEqual({ items: [], failure: 'ATTACHMENT_TYPE' });
  expect(close).toHaveBeenCalledTimes(1);
});

it.each(['constructor', 'load', 'reset', 'cancel', 'timeout', 'ready'])('releases recording resources on %s', async phase => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:recording');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const audio = {
    duration: 1, onloadedmetadata: null as (() => void) | null, onerror: null, removeAttribute: vi.fn(),
    load() {
      if (phase === 'load' && this.onloadedmetadata || phase === 'reset' && !this.onloadedmetadata) throw new Error('Audio unavailable');
      if (phase === 'ready' || phase === 'reset') this.onloadedmetadata?.();
    },
  };
  vi.stubGlobal('Audio', function() {
    if (phase === 'constructor') throw new Error('Audio unavailable');
    return audio;
  });
  const task = checkRecording(new Uint8Array(1), [{ duration: 1, lastEvidence: 1 }], controller.signal);
  if (phase === 'ready') await expect(task).resolves.toBeUndefined();
  else {
    const expected = phase === 'cancel' ? { name: 'AbortError' } : { message: phase === 'timeout' ? 'COMMUNITY_MEDIA' : 'Audio unavailable' };
    const failure = expect(task).rejects.toMatchObject(expected);
    if (phase === 'cancel') controller.abort();
    if (phase === 'timeout') await vi.advanceTimersByTimeAsync(10_000);
    await failure;
  }
  expect(revoke).toHaveBeenCalledTimes(create.mock.calls.length);
  if (create.mock.calls.length) expect(revoke).toHaveBeenCalledWith('blob:recording');
  expect(audio.onloadedmetadata).toBeNull();
  expect(audio.onerror).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

it('does not leave a download URL behind if the browser cannot create a link', () => {
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:download');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.stubGlobal('document', { createElement: () => { throw new Error('No document'); } });
  expect(() => downloadBlob('notes.txt', new Blob(['test']))).toThrow('No document');
  expect(revoke).toHaveBeenCalledTimes(create.mock.calls.length);
});

it('releases a stalled preview even if its media stream ignores cancellation', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const pending = checkPreviewMedia(new AbortController().signal, 'audio/', async () => new Response(stream));
  const failure = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(30_000);
  await failure;
  expect(stream.locked).toBe(false);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it.each([0, 1])('extends the preview timeout only for new bytes (chunk size %i)', async size => {
  vi.useFakeTimers();
  let source!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(controller) { source = controller; } });
  const preview = checkPreviewMedia(new AbortController().signal, 'audio/', async () => new Response(stream));
  const result = size ? expect(preview).resolves.toBeUndefined() : expect(preview).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(20_000);
  source.enqueue(new Uint8Array(size));
  await vi.advanceTimersByTimeAsync(20_000);
  if (size) source.close();
  await result;
  expect(stream.locked).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('rejects missing and mismatched media while accepting older nonempty offline entries', async () => {
  const check = (type: string, data = new Uint8Array([1, 2, 3])) => checkPreviewMedia(new AbortController().signal,
    'image/', async () => new Response(data, { headers: { 'Content-Type': type } }));
  for (const type of ['', 'text/plain; charset=utf-8', 'application/octet-stream', 'image/png']) await check(type);
  for (const type of ['text/html; charset=utf-8', 'audio/mpeg']) await expect(check(type)).rejects.toThrow('MISSING_MEDIA');
  await expect(check('image/png', new Uint8Array())).rejects.toThrow('MISSING_MEDIA');
});
