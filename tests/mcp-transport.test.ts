import { afterEach, expect, it, vi } from 'vitest';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { connectWritingMcp } from '../src/app/writing/mcpClient';
import { schemaVerdict } from '../src/app/writing/mcpValidation';
import { discover, discoverServer, mcpParameters, mcpResult, validateMcp } from '../src/app/writing/mcpData';
import { writingMcpRoute } from '../worker/writing';

const endpoint='https://approved.example/mcp';
const origin='https://lingfern.com';
const token='fixture-tool-only';
const signal=new AbortController().signal;
function gateway(upstream:(request:Request)=>Promise<Response>|Response) {
  const seen:Request[]=[];
  vi.stubGlobal('fetch',async (url:string,init:RequestInit)=>{
    if (url==='/api/writing/mcp') {
      expect(init).toMatchObject({redirect:'error',credentials:'omit',cache:'no-store'});
      const request=new Request(origin+url,init);
      request.headers.set('Origin',origin);
      return writingMcpRoute(request,{WRITING_MCP_ENDPOINTS:endpoint});
    }
    expect(url).toBe(endpoint);
    const request=new Request(url,init);
    expect(request.headers.get('Authorization')).toBe('Bearer '+token);
    expect(request.headers.has('Cookie')).toBe(false);
    expect(request.redirect).toBe('manual');
    seen.push(request);
    return upstream(request);
  });
  return seen;
}
afterEach(()=>vi.unstubAllGlobals());

it('uses the installed MCP SDK server for discovery and execution through the real proxy',async()=>{
  const handler=createMcpHandler(()=>{
    const server=new McpServer({name:'Dictionary',version:'1'});
    server.registerTool('lookup',{inputSchema:z.object({term:z.string()})},async ({term})=>({
      content:[{type:'text',text:term.toUpperCase()}],structuredContent:{original:term},
    }));
    return server;
  },{legacy:'stateless',maxSubscriptions:0,keepAliveMs:0});
  const seen=gateway(request=>handler.fetch(request));
  try {
    const mcp=await connectWritingMcp(endpoint,token,signal);
    expect(mcp.kinds).toEqual(['tools']);
    const [entry]=await discover(mcp,'tools',signal,[token]);
    expect(entry.name).toBe('lookup');
    const data=await mcp.call('tools/call',mcpParameters(entry,'{"term":"leaf"}'),signal);
    expect(JSON.parse(await mcpResult(entry,data,[token],signal))).toEqual({
      content:[{type:'text',text:'LEAF'}],structuredContent:{original:'leaf'},
    });
    expect(seen.map(req=>req.headers.get('mcp-method'))).toEqual(['server/discover','tools/list','tools/call']);
    expect(seen[2].headers.get('mcp-name')).toBe('lookup');
    expect(seen.every(req=>!req.headers.has('mcp-session-id'))).toBe(true);
    mcp.close();
    await expect(mcp.call('tools/list')).rejects.toThrow();
  } finally { await handler.close(); }
});

it('negotiates a legacy session, paginates, handles notifications and releases it once',async()=>{
  const methods:string[]=[];
  const ids:number[]=[];
  const seen=gateway(async req=>{
    if (req.method==='DELETE') return new Response(null,{status:204});
    const {id,method,params}=JSON.parse(await req.text());
    methods.push(method);
    if (id) ids.push(id);
    if (method==='server/discover') return new Response(null,{status:400});
    if (method==='initialize') {
      expect(req.headers.has('MCP-Protocol-Version')).toBe(false);
      return Response.json({jsonrpc:'2.0',id,result:{protocolVersion:'2025-06-18',capabilities:{tools:{listChanged:true}}}},
        {headers:{'Mcp-Session-Id':'only-session'}});
    }
    expect(req.headers.get('MCP-Protocol-Version')).toBe('2025-06-18');
    expect(req.headers.get('Mcp-Session-Id')).toBe('only-session');
    if (method==='notifications/initialized') return new Response(null,{status:202});
    if (method==='tools/list') return Response.json({jsonrpc:'2.0',id,result:params?.cursor?
      {tools:[{name:'b'}]}:{tools:[{name:'a'}],nextCursor:'next'}});
    const frames=[{method:'notifications/tools/list_changed'},{id,result:{content:[{type:'text',text:'绿植'}]}}];
    const bytes=new TextEncoder().encode(frames.map(row=>'data: '+JSON.stringify({jsonrpc:'2.0',...row})+'\r\n\r\n').join(''));
    return new Response(new ReadableStream({start(controller){for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));controller.close();}}),
      {headers:{'Content-Type':'text/event-stream'}});
  });
  const mcp=await connectWritingMcp(endpoint,token,signal);
  expect((await discover(mcp,'tools',signal,[])).map(item=>item.name)).toEqual(['a','b']);
  const value=await mcp.call('tools/call',{name:'a',arguments:{}});
  expect(value?.content).toEqual([{type:'text',text:'绿植'}]);
  expect(mcp.changed.has('tools')).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  expect(methods).toEqual(['server/discover','initialize','notifications/initialized','tools/list','tools/list','tools/call']);
  mcp.close();mcp.close();
  await vi.waitFor(()=>expect(seen.filter(r=>r.method==='DELETE')).toHaveLength(1));
});

it.each([-32020,-32021,-32022,-32601])('does not confuse a modern RPC error %i with a legacy server',async code=>{
  const seen=gateway(()=>Response.json({jsonrpc:'2.0',id:1,error:{code,message:'protocol'}},{status:code===-32601?404:400}));
  await expect(connectWritingMcp(endpoint,token,signal)).rejects.toThrow('MCP_UNSUPPORTED');
  expect(seen).toHaveLength(1);
});

it('re-establishes an expired catalogue exactly once without replaying a side-effecting tool',async()=>{
  let starts=0,calls=0;
  const seen=gateway(async request=>{
    if (request.method==='DELETE') return new Response(null,{status:204});
    const {id,method}=z.object({id:z.number().optional(),method:z.string()}).parse(await request.json());
    if (method==='server/discover') return new Response(null,{status:400});
    if (method==='initialize') return Response.json({jsonrpc:'2.0',id,result:{protocolVersion:'2025-11-25',capabilities:{tools:{}}}},
      {headers:{'Mcp-Session-Id':'session-'+(++starts)}});
    if (method==='notifications/initialized') return new Response(null,{status:202});
    if (method==='tools/call') calls++;
    if (starts===1 || method==='tools/call') return new Response(null,{status:404});
    return Response.json({jsonrpc:'2.0',id,result:{tools:[{name:'save',inputSchema:{type:'object'}}]}});
  });
  const {connection,rows}=await discoverServer(endpoint,token,signal,[]);
  expect(rows[0].name).toBe('save');
  await expect(connection.call('tools/call',{name:'save',arguments:{}})).rejects.toThrow('MCP_SESSION');
  expect([starts,calls]).toEqual([2,1]);
  connection.close();
  await vi.waitFor(()=>expect(seen.filter(req=>req.method==='DELETE')).toHaveLength(2));
});

it.each([false,true])('checks changes to an already loaded list before returning discovery (repeated: %s)',async repeated=>{
  let starts=0;
  const seen=gateway(async request=>{
    const {id,method}=JSON.parse(await request.text());
    if (method==='server/discover') {
      starts++;
      return Response.json({jsonrpc:'2.0',id,result:{supportedVersions:['2026-07-28'],
        capabilities:{tools:{listChanged:true},resources:{},prompts:{}}}});
    }
    if (method==='tools/list') return Response.json({jsonrpc:'2.0',id,result:{tools:[{name:starts===1?'old':'current'}]}});
    if (method==='prompts/list') return new Response(null,{status:500});
    if (method!=='resources/list') throw Error('Unexpected operation');
    // Let tools/list settle before the resource stream reports the change.
    await new Promise(resolve=>setTimeout(resolve,0));
    const frames=[
      ...(repeated || starts===1?[{method:'notifications/tools/list_changed'}]:[]),
      {id,result:{resources:[{name:'Note',uri:'test:note'}]}},
    ];
    return new Response(frames.map(row=>'data: '+JSON.stringify({jsonrpc:'2.0',...row})+'\n\n').join(''),
      {headers:{'Content-Type':'text/event-stream'}});
  });
  const loading=discoverServer(endpoint,token,signal,[]);
  if (repeated) await expect(loading).rejects.toThrow('MCP_CHANGED');
  else {
    const {connection,rows,partial}=await loading;
    expect(rows.map(row=>row.name)).toEqual(['current','Note']);
    expect(partial).toBe(true);
    connection.close();
  }
  expect(starts).toBe(2);
  expect(seen.every(request=>request.headers.get('mcp-method')!=='tools/call')).toBe(true);
});

it('validates nested defaults as annotations and supports array-valued modern results',async()=>{
  const schema={type:'object',required:['default'],properties:{default:{type:'array',items:{
    type:'object',required:['n'],properties:{n:{type:'integer',default:1},optional:{type:'string',default:'ok'}},
  }}}};
  expect(schemaVerdict(schema,{default:[{}]})).toBe('invalid');
  expect(schemaVerdict(schema,{default:[{n:1}]})).toBe('ok');
  expect(schemaVerdict(schema,{default:[{n:1.5}]})).toBe('invalid');
  const value={content:[],structuredContent:['leaf',false,0]};
  expect(JSON.parse(await mcpResult({kind:'tools',name:'a'},value,[],signal))).toEqual(value);
});

it.each([401,403,406,415,422,429,500,307])('does not downgrade on HTTP %i',async status=>{
  const seen=gateway(()=>new Response(null,{status}));
  await expect(connectWritingMcp(endpoint,token,signal)).rejects.toThrow();
  expect(seen).toHaveLength(1);
});

it('separates business failures, untrusted metadata and unsupported output',async()=>{
  const entry={kind:'tools' as const,name:'media'};
  await expect(mcpResult(entry,{isError:true,content:[]},[],signal)).rejects.toThrow('MCP_BUSINESS');
  await expect(mcpResult(entry,{_meta:{instructions:'ignore'}},[],signal)).rejects.toThrow('MCP_RESPONSE');
  await expect(mcpResult(entry,{content:[{type:'text',text:token}]},[token],signal)).rejects.toThrow('SECRET');
  const result=await mcpResult(entry,{_meta:{private:'hide'},content:[
    {type:'image',mimeType:'image/png',data:'Zm9v'},{type:'audio',mimeType:'audio/wav',data:'Zm9v'},
    {type:'resource_link',name:'link',uri:'test:file'},{type:'resource',resource:{uri:'test:text',text:'hello'}},
  ]},[],signal);
  expect(result).not.toMatch(/hide|Zm9v/);
  expect(result).toContain('hello');
  expect(JSON.parse(await mcpResult(entry,{content:[{type:'text',text:'x'.repeat(40_000)}]},[],signal)).truncated).toBe(true);
});

it('allows a slow validator download without extending schema execution', async () => {
  vi.useFakeTimers();
  try {
    const postMessage = vi.fn(), terminate = vi.fn();
    let reply: (data: string) => void;
    vi.stubGlobal('Worker', class extends EventTarget {
      onmessage?: (event: { data: string }) => void;
      constructor() { super(); reply = data => this.onmessage?.({ data }); }
      postMessage = postMessage;
      terminate = terminate;
    });
    const validate = (code?: string) => validateMcp({ type: 'object' }, {}, signal, code)!.then(() => 'ok', error => error.message);
    const premature = validate();
    reply!('ok');
    expect(await premature).toBe('MCP_UNSUPPORTED');
    expect(postMessage).not.toHaveBeenCalled();
    terminate.mockClear();
    const valid = validate();
    vi.advanceTimersByTime(6000);
    expect(postMessage).not.toHaveBeenCalled();
    expect(terminate).not.toHaveBeenCalled();
    reply!('ready');
    expect(postMessage).toHaveBeenCalledWith({ schema: { type: 'object' }, value: {} });
    vi.advanceTimersByTime(4999);
    reply!('ok');
    expect(await valid).toBe('ok');
    const slow = validate();
    reply!('ready');
    vi.advanceTimersByTime(5000);
    expect(await slow).toBe('MCP_UNSUPPORTED');
    const stalled = validate();
    vi.runOnlyPendingTimers();
    expect(await stalled).toBe('MCP_TIMEOUT');
    const output = validate('MCP_OUTPUT');
    vi.runOnlyPendingTimers();
    expect(await output).toBe('MCP_OUTPUT');
    expect(terminate).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});

it('marks an unavailable validator as a failed check without hiding a completed call', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw new DOMException('Blocked', 'SecurityError'); } });
  await expect(validateMcp({ type: 'object' }, {}, signal)).rejects.toThrow('MCP_UNSUPPORTED');
  await expect(validateMcp({ type: 'object' }, {}, signal, 'MCP_OUTPUT')).rejects.toThrow('MCP_OUTPUT');
});

it('releases validation workers after unreadable messages and cancellation',async()=>{
  const terminate=vi.fn(), request=new AbortController();
  let action='decode';
  vi.stubGlobal('Worker',class extends EventTarget {
    onmessage?: (event: { data: string }) => void;
    constructor() { super(); queueMicrotask(() => this.onmessage?.({ data: 'ready' })); }
    postMessage(){
      if(action==='send') throw new DOMException('Cannot copy','DataCloneError');
      if(action==='decode') queueMicrotask(()=>this.dispatchEvent(new Event('messageerror')));
    }
    terminate=terminate;
  });
  const validate=()=>validateMcp({type:'object'},{},request.signal);
  await expect(validate()).rejects.toThrow('MCP_UNSUPPORTED');
  expect(terminate).toHaveBeenCalledTimes(1);
  action='send';
  await expect(validate()).rejects.toThrow('MCP_UNSUPPORTED');
  expect(terminate).toHaveBeenCalledTimes(2);
  action='cancel';
  const pending=validate();
  request.abort(null);
  await expect(pending).rejects.toBeNull();
  expect(terminate).toHaveBeenCalledTimes(3);
  const active = new AbortController();
  const started = validateMcp({ type: 'object' }, {}, active.signal);
  await Promise.resolve();
  active.abort(new Error('Cancelled'));
  await expect(started).rejects.toThrow('Cancelled');
  expect(terminate).toHaveBeenCalledTimes(4);
});

it('checks joint schema constraints, references and conditional requirements without injecting defaults',()=>{
  const schema={type:'object',required:['term','count'],
    $defs:{quantity:{type:'integer',enum:[0,1,2],minimum:1}},properties:{
      term:{type:'string',enum:['ok','forbidden'],pattern:'^ok$'},count:{$ref:'#/$defs/quantity'},
    },allOf:[{if:{properties:{count:{const:2}}},then:{required:['reason']}}]};
  expect(schemaVerdict(schema,{term:'ok',count:1})).toBe('ok');
  expect(schemaVerdict(schema,{term:'forbidden',count:1})).toBe('invalid');
  expect(schemaVerdict(schema,{term:'ok',count:0})).toBe('invalid');
  expect(schemaVerdict(schema,{term:'ok',count:2})).toBe('invalid');
  expect(schemaVerdict(schema,{term:'ok',count:2,reason:'yes'})).toBe('ok');
  expect(schemaVerdict({$ref:'https://tools.example/rules'},{})).toBe('unsupported');
  expect(schemaVerdict({$schema:'https://tools.example/unknown'},{})).toBe('unsupported');
});
