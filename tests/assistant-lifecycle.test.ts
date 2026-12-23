import { expect, it, vi } from 'vitest';
import { agentProgress, requestSlot, sameRecipient } from '../src/app/api/request';
import { pause, retryRead } from '../src/app/api/retry';
import { readWriting, saveWriting, saveWritingEdits, writingHistory } from '../src/data/writing';

it('isolates pairing groups while allowing display name changes',()=>{
  const credential={provider:'mcp' as const,id:'example',key:'local',client:'One',group:'first'};
  const active={id:'demo',credential};
  expect(sameRecipient(active,{...active,credential:{...credential,client:'Two'}})).toBe(true);
  expect(sameRecipient(active,{...active,credential:{...credential,group:'second'}})).toBe(false);
  expect(sameRecipient(active,{...active,credential:{...credential,key:'replacement'}})).toBe(false);
  expect(sameRecipient(active,{...active,id:'other'})).toBe(false);
  expect(sameRecipient(active,undefined)).toBe(false);
});

it('does not retain a timer listener or restart a cancelled request',async()=>{
  const signal=AbortSignal.abort();
  const listen=vi.spyOn(signal,'addEventListener');
  const read=vi.fn();
  await expect(pause(signal,500)).rejects.toBe(signal.reason);
  await expect(retryRead(signal,read)).rejects.toBe(signal.reason);
  expect(read).not.toHaveBeenCalled();
  expect(listen).not.toHaveBeenCalled();
});

it('does not let a late completion close or cancel the next request',()=>{
  const requests = requestSlot();
  const stopped = vi.fn();
  const a = requests.begin(stopped)!;
  expect(agentProgress.has(a.signal)).toBe(true);
  expect(requests.begin(vi.fn())).toBeUndefined();
  requests.cancel();
  expect(a.signal.aborted).toBe(true);
  expect(agentProgress.has(a.signal)).toBe(false);
  expect(stopped).toHaveBeenCalledExactlyOnceWith('stop');
  const b = requests.begin(stopped)!;
  expect(a.current()).toBe(false);
  expect(a.finish()).toBe(false);
  expect(b.current()).toBe(true);
  expect(requests.pending()).toBe(true);
  expect(b.finish()).toBe(true);
  expect(agentProgress.has(b.signal)).toBe(false);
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
