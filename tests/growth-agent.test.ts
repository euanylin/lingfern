import { afterEach, expect, it, vi } from 'vitest';
import { writingRoute } from '../worker/writing';
import { streamProvider } from '../src/app/api/provider';
import { applyResponse, assistantInput, assistantReply } from '../src/growth/assistant';
import { template } from '../src/growth/instructions';
import { builtins } from '../src/growth/catalogue';
import { loadBuiltin } from '../src/growth/library';
import { writingMessageLimit } from '../src/shared/writingAi';

const brief={description:'A shoot with green leaves',locale:'en',reference:false};
const key='synthetic-private-header';
const request=(body:unknown)=>new Request('http://127.0.0.1:8787/api/ai/growth',{
  method:'POST',headers:{Origin:'http://127.0.0.1:8787','Content-Type':'application/json'},body:JSON.stringify(body),
});

afterEach(()=>vi.unstubAllGlobals());
it.each(['openai','google','anthropic','custom','deepseek'])('shares %s credentials, transports v1 data through the Worker and validates streamed work',async provider=>{
  const body={key,provider,model:provider==='deepseek'?'deepseek-chat':'synthetic-model',
    ...(provider==='custom' && {baseUrl:'https://gateway.example.com/v1'}),
    messages:[{role:'user',content:assistantInput(brief,template,false).content}]};
  const text=JSON.stringify(template);
  const upstream=vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(async()=>{
    const part=provider==='google'?{candidates:[{content:{parts:[{text}]},finishReason:'STOP'}]}:
      provider==='anthropic'?{type:'content_block_delta',delta:{type:'text_delta',text}}:
        {choices:[{delta:{content:text},finish_reason:'stop'}]};
    const end=provider==='anthropic'?'{"type":"message_stop"}':'[DONE]';
    return new Response('data: '+JSON.stringify(part)+'\n\ndata: '+end+'\n\n',{headers:{'Content-Type':'text/event-stream'}});
  });
  vi.stubGlobal('fetch',upstream);
  const env={LOCAL_AUTH:'true'};
  expect((await writingRoute(request({...body,messages:[{role:'user',content:key}]}),env))?.status).toBe(400);
  expect((await writingRoute(request({...body,attachments:[{kind:'text',name:'test.txt',mime:'text/plain',text:'unrelated'}]}),env))?.status).toBe(400);
  const response=await writingRoute(request(body),env);
  expect(response?.status).toBe(200);
  expect(response?.headers.get('cache-control')).toContain('no-store');
  expect(upstream).toHaveBeenCalledTimes(1);
  const [url,init]=upstream.mock.calls[0];
  const header=provider==='google'?'x-goog-api-key':provider==='anthropic'?'x-api-key':'Authorization';
  expect(new Headers(init.headers).get(header)).toContain(key);
  expect(url+init.body).not.toContain(key);
  expect(String(init.body)).toContain('Lingfern growth illustration');
  expect(String(init.body)).toContain('lingfern.growth');
  vi.stubGlobal('fetch',async()=>response);
  const raw=await streamProvider('/api/ai/growth',body,new AbortController().signal);
  await expect(applyResponse(raw,undefined)).resolves.toMatchObject({work:template});
});

it('fits every built-in into a reference request and sends bitmap data only on explicit attachment',async()=>{
  for(const id of builtins) {
    const {work}=await loadBuiltin(id);
    const {content}=assistantInput({...brief,reference:true,description:'x'.repeat(4000)},work,false);
    expect(content.length,id).toBeLessThan(writingMessageLimit);
    expect(content).not.toContain('attach the reference artwork');
  }
  const raw=btoa('synthetic raster sample');
  const base={...template,assets:{leaf:'data:image/jpeg;base64,'+raw}};
  const input=assistantInput({...brief,reference:true},base,false);
  expect(input.attachments).toEqual([]);
  expect(input.content).not.toContain(raw);
  expect(input.content).toContain('@keep:leaf');
  expect(assistantInput({...brief,reference:true},base,true).attachments).toMatchObject([{data:raw}]);
  expect(assistantInput(brief,base,true).attachments).toEqual([]);
  const repair=assistantInput(brief,base,false,{raw:'{bad}',error:'invalid'});
  expect(repair.content).not.toContain('@keep:leaf');
});

it('allows one bounded question without opening the work or repair paths',async()=>{
  const ask=assistantInput(brief,template,false);
  expect(ask.canAsk).toBe(true);
  const value={question:'What should grow?'};
  await expect(assistantReply(JSON.stringify(value),undefined,undefined,true)).resolves.toEqual(value);
  for(const invalid of [{question:' '},{question:'x'.repeat(481)},{...value,edits:[]}])
    await expect(assistantReply(JSON.stringify(invalid),undefined,undefined,true)).rejects.toThrow('question');
  const reply=assistantInput({...brief,clarification:{...value,request:'My first request'}},template,false);
  expect(reply.content).toContain('My first request');
  expect(reply.canAsk).toBe(false);
  expect(assistantInput({...brief,decide:true},template,false).canAsk).toBe(false);
  expect(assistantInput(brief,template,false,{raw:'{}',error:'work'}).canAsk).toBe(false);
  await expect(assistantReply(JSON.stringify(value),undefined,undefined,false)).rejects.toThrow();
  const changed=JSON.stringify({scope:'$colors',edits:[{path:['colors','leaf'],value:'#abcdef'}]});
  await expect(assistantReply(changed,template,undefined,false)).resolves.toMatchObject({work:{colors:{leaf:'#abcdef'}}});
  await expect(assistantReply(changed,template,'$motion',false)).rejects.toThrow('scope');
  await expect(assistantReply(changed.replace('$colors','$motion'),template,undefined,false)).rejects.toThrow('scope');
});

it('restricts the scope of colour, motion and stage edits without rewriting other fields',async()=>{
  const edit=(path:(number|string)[],value:unknown,scope:string)=>applyResponse(JSON.stringify({edits:[{path,value}]}),template,scope);
  const palette=await edit(['colors','leaf'],'#825536','$colors');
  expect(palette.work.parts).toEqual(template.parts);
  const motion=await edit(['parts',0,'motion',0,'ms'],3333,'$motion');
  expect(motion.work.parts[0].motion?.[0].ms).toBe(3333);
  expect(motion.work.parts[0].frames).toEqual(template.parts[0].frames);
  const stages=await edit(['stages',1,'at'],.36,'$stages');
  expect(stages.work.stages[1].at).toBe(.36);
  await expect(edit(['colors','leaf'],'#825536','$stages')).rejects.toThrow('scope');
  await expect(edit(['parts',0,'frames',0,'sx'],.42,'$motion')).rejects.toThrow('scope');
  await expect(edit(['parts',0,'id'],'new','$colors')).rejects.toThrow('scope');
});
