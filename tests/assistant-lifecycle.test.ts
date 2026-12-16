import { expect, it, vi } from 'vitest';
import { requestSlot } from '../src/app/api/request';
import { readWriting, saveWriting, saveWritingEdits, writingHistory } from '../src/data/writing';

it('does not let a late completion close or cancel the next request',()=>{
  const requests = requestSlot();
  const stopped = vi.fn();
  const a = requests.begin(stopped)!;
  expect(requests.begin(vi.fn())).toBeUndefined();
  requests.cancel();
  expect(a.signal.aborted).toBe(true);
  expect(stopped).toHaveBeenCalledExactlyOnceWith('stop');
  const b = requests.begin(stopped)!;
  expect(a.current()).toBe(false);
  expect(a.finish()).toBe(false);
  expect(b.current()).toBe(true);
  expect(requests.pending()).toBe(true);
  expect(b.finish()).toBe(true);
  expect(b.finish()).toBe(false);
  requests.cancel();
  expect(b.signal.aborted).toBe(false);
  expect(stopped).toHaveBeenCalledTimes(1);
});

it('detaches first when cancelling and never updates an unmounted component',()=>{
  const requests = requestSlot();
  const stopped = vi.fn();
  const old = requests.begin(()=>requests.begin(stopped))!;
  requests.cancel('recipient');
  expect(old.signal.aborted).toBe(true);
  expect(requests.pending()).toBe(true);
  requests.cancel('unmount');
  expect(stopped).not.toHaveBeenCalled();
  expect(requests.pending()).toBe(false);
});

it.each([1,2,3])('rolls back the full document batch when stopped at guard %i',async at=>{
  const profile = crypto.randomUUID();
  const before = {title:'Demo',folder:'',markdown:'Original',deleted:false};
  const original = await saveWriting(profile,crypto.randomUUID(),undefined,before);
  const request = requestSlot();
  const op = request.begin(vi.fn())!;
  let calls = 0;
  await expect(saveWritingEdits(profile,[
    {id:original.id,expected:original.revision,content:{...before,markdown:'After'}},
    {id:crypto.randomUUID(),content:before},
  ],()=>{
    if (++calls===at) request.cancel();
    op.signal.throwIfAborted();
  })).rejects.toMatchObject({name:'AbortError'});
  expect((await readWriting(profile)).documents).toEqual([original]);
  expect(await writingHistory(profile,original.id)).toEqual([]);
});
