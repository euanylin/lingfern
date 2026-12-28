import { expect, it } from 'vitest';
import { forPackageFiles } from '../src/data/packageFiles';

it('bounds parallel media work and drains in-flight cache writes before propagating a failure', async () => {
  const items = Array.from({ length: 30 }, (_, i) => i);
  const started: number[] = [], finished: number[] = [];
  const gate = Promise.withResolvers<void>();
  const work = forPackageFiles(items, async i => {
    started.push(i);
    if (i === 1) throw new Error('disk full');
    await gate.promise;
    finished.push(i);
  });
  let settled = false;
  const checked = work.catch(error => { settled = true; return error; });
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(started).toEqual([0, 1, 2, 3]);
  expect(settled).toBe(false);
  gate.resolve();
  expect(await checked).toMatchObject({ message: 'disk full' });
  expect(finished).toEqual([0, 2, 3]);
  expect(started).toHaveLength(4);
});

it('does not schedule further recordings or mark success after cancellation', async () => {
  const controller = new AbortController(), started: number[] = [];
  await expect(forPackageFiles([1, 2, 3, 4, 5, 6], async i => {
    started.push(i);
    if (i === 2) controller.abort();
  }, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(started).toEqual([1, 2]);
});
