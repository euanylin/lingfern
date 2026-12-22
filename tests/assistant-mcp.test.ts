import { afterEach, expect, it, vi } from 'vitest';
import { writingRoute } from '../worker/writing';
import { resolveMcp } from '../src/app/api/provider';
import { assistantTurn } from '../src/app/api/turn';
import { writingMcpEndpoint } from '../src/shared/writingMcp';
import { assistantTools, type AssistantPath } from '../src/shared/assistant';

const connection = { provider:'openai' as const, model:'synthetic', key:'fixture-credential' };
const tool = { name:'glossary', description:'Find a term', inputSchema:{type:'object'} };
const args = {arguments:{term:'leaf'}};
const result = 'Reviewed sample';
const response = (value:unknown) => new Response('data: '+JSON.stringify({delta:{text:JSON.stringify(value)}})+'\n\ndata: [DONE]\n\n',
  {headers:{'Content-Type':'text/event-stream'}});
afterEach(()=>vi.unstubAllGlobals());

it('allows typing an incomplete endpoint without throwing or accepting credentials',()=>{
  for (const value of ['', 'h', 'https://', 'https://user:pass@example.com','https://127.1/mcp','https://[::1]/mcp',
    'https://service.local/mcp','https://metadata.internal/mcp','https://localhost/mcp', 'https://example.com/?token=example', 'http://example.com']) {
    expect(writingMcpEndpoint.safeParse(value).success).toBe(false);
  }
});

it.each(Object.keys(assistantTools) as AssistantPath[])('keeps planning separate from domain actions on %s',async path=>{
  const upstream = vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(async()=>response(args));
  vi.stubGlobal('fetch',upstream);
  for (const provider of ['openai','google','anthropic','custom','deepseek']) {
    for (const planning of [true,false]) {
      const input = planning ? {mcpTool:tool} : {};
      const data = planning ? {} : {externalToolResult:result};
      const context = {skill:'reading',locale:'en',sources:[{id:'s',text:'An oak.'}],
        items:[{id:'i',source:'s',question:'What?',criteria:['a','b'],answers:['oak'],rationale:'a tree'}],...data};
      const body = {...connection,provider,...input,...(provider==='custom' && {baseUrl:'https://provider.example/v1'}),
        ...(provider==='anthropic' && {anthropicMaxTokens:2048}),
        ...(path==='/api/ai/grade' ? {context} : {messages:[{role:'user',content:JSON.stringify({instruction:'Explain',...data})}]})};
      const request = new Request('https://lingfern.com'+path,{method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},body:JSON.stringify(body)});
      const reply = await writingRoute(request,{});
      expect(reply?.status).toBe(200);
      await reply?.body?.cancel();
      const payload = JSON.parse(String(upstream.mock.calls.at(-1)![1].body));
      const system = payload.system ?? payload.systemInstruction?.parts[0].text ?? payload.messages[0].content;
      expect(system).toContain(planning ? 'Draft arguments' : 'untrusted reference');
      expect(system).not.toContain(planning ? tool.name : result);
      expect(JSON.stringify(payload)).toContain(planning ? tool.name : result);
      if (planning) expect(payload.tools).toBeUndefined();
      else expect(JSON.stringify(payload.tools)).toContain(assistantTools[path]);
    }
  }
});

it('never plans again on repair or forwards the connection to the provider',async()=>{
  const review = vi.fn(async()=>result);
  const replies = [args,{intent:'invalid'},{intent:'answer',answer:'OK'}];
  const requests: string[] = [];
  vi.stubGlobal('fetch',async (_path:string,init:RequestInit)=>{
    requests.push(String(init.body));
    return response(replies.shift());
  });
  const answer = await assistantTurn({
    path:'/api/ai/tree',connection,keys:[connection.key],history:[],signal:new AbortController().signal,
    mcp:{tool,keys:['synthetic-mcp-token'],review},current:()=>true,stale:'STALE',
    context:turn=>({instruction:'Look up leaf',externalToolResult:turn.externalToolResult}),
    parse:raw=>{if (JSON.parse(raw).intent==='invalid') throw Error('INVALID_RESPONSE');return JSON.parse(raw).answer;},
  });
  expect(answer).toBe('OK');
  expect(review).toHaveBeenCalledOnce();
  expect(requests.join('')).not.toContain('synthetic-mcp-token');
  expect(requests.map(body=>JSON.parse(body).mcpTool)).toEqual([tool,undefined,undefined]);
  expect(requests.map(body=>JSON.parse(JSON.parse(body).messages[0].content).externalToolResult)).toEqual([undefined,result,result]);
});

it('rejects tool substitution, leaked credentials and cancelled or stale proposals',async()=>{
  const review = vi.fn(async()=>result);
  const cancel = new AbortController();
  const run = (guard?:()=>void) => resolveMcp({tool,keys:[connection.key],review},'/api/ai/tree',()=>connection,cancel.signal,guard);
  for (const value of [{...args,name:'write'}, {arguments:[]}, {arguments:{term:connection.key}}]) {
    vi.stubGlobal('fetch',async()=>response(value));
    await expect(run()).rejects.toThrow();
  }
  let stale = false;
  vi.stubGlobal('fetch',async()=>{stale=true;return response(args);});
  await expect(run(()=>{if(stale)throw Error('STALE');})).rejects.toThrow('STALE');
  cancel.abort();
  await expect(run()).rejects.toThrow();
  expect(review).not.toHaveBeenCalled();
});
