import { afterEach, expect, it, vi } from 'vitest';
import { invalidateResourcePaths, workerResourcePaths } from '../src/workerResourcePaths';

const file = { path: '/corpus/example.json', bytes: 5, sha256: '0'.repeat(64) };
function available() {
  return Response.json({
    version: 1, offline: { version: 'v1', groups: [{ id: 'example', version: 'v1', bytes: 5, files: [file] }] },
    sources: { version: 1, packs: [] }, downloads: { version: 1, packs: [] },
  });
}
function installCache() {
  const match = vi.fn<() => Promise<Response | undefined>>(async () => available());
  vi.stubGlobal('caches', { has: async () => true, open: async () => ({ match }) });
  return match;
}

afterEach(() => { invalidateResourcePaths(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('retries absent, interrupted and malformed reads while sharing an installed catalogue', async () => {
  const match = installCache().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error('IO'))
    .mockResolvedValueOnce(new Response('{'));
  for (let i = 0; i < 3; i++) expect(await workerResourcePaths()).toBeUndefined();
  const [first, second] = await Promise.all([workerResourcePaths(), workerResourcePaths()]);
  expect(first?.get(file.path)).toEqual({ id: 'example', version: 'v1', bytes: file.bytes, sha256: file.sha256 });
  expect(first).toBe(second);
  expect(await workerResourcePaths()).toBe(first);
  expect(match).toHaveBeenCalledTimes(4);
});

it('limits a stalled catalogue read and lets the next offline request recover', async () => {
  vi.useFakeTimers();
  const match = installCache().mockReturnValueOnce(new Promise(() => {}));
  const stalled = workerResourcePaths();
  await vi.advanceTimersByTimeAsync(2000);
  expect(await stalled).toBeUndefined();
  expect((await workerResourcePaths())?.has(file.path)).toBe(true);
  expect(match).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it('does not evict a newer catalogue when an invalidated lookup fails late', async () => {
  let finish!: () => void;
  const match = installCache().mockReturnValueOnce(new Promise(resolve => { finish = () => resolve(undefined); }));
  const older = workerResourcePaths();
  invalidateResourcePaths();
  const newer = await workerResourcePaths();
  expect(newer?.has(file.path)).toBe(true);
  finish();
  expect(await older).toBeUndefined();
  expect(await workerResourcePaths()).toBe(newer);
  expect(match).toHaveBeenCalledTimes(2);
});

it('releases a stalled cached catalogue body before retrying the next read', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({ cancel });
  const match = installCache().mockResolvedValueOnce(new Response(body));
  const read = workerResourcePaths();
  await vi.advanceTimersByTimeAsync(1_500);
  expect(await read).toBeUndefined();
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
  expect((await workerResourcePaths())?.has(file.path)).toBe(true);
  expect(match).toHaveBeenCalledTimes(2);
});
