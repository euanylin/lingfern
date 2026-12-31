import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// Use the same build and runtime versions as the locked Wrangler dependency.
const wrangler = createRequire(import.meta.resolve('wrangler'));
const { build } = wrangler('esbuild');
const { Miniflare, Response: Upstream, convertV4MiniflareOptions } = wrangler('miniflare');
const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
const { outputFiles } = await build({
  entryPoints: [config.main], bundle: true, format: 'esm', target: 'es2022', platform: 'browser', loader: { '.sql': 'text' },
  external: ['node:*', 'cloudflare:*'], conditions: ['worker', 'workerd'], write: false,
});

const origin = 'http://127.0.0.1:8787';
const key = 'synthetic-bridge-only';
const displayPrefix = '字'.repeat(199);
const hosts = {
  openai: 'api.openai.com', google: 'generativelanguage.googleapis.com', anthropic: 'api.anthropic.com',
  deepseek: 'api.deepseek.com', custom: 'local-fixture.example.org',
};
const headers = { 'Content-Type': 'text/event-stream' };
const events = (...frames) => frames.map(f => 'data: ' + (typeof f === 'string' ? f : JSON.stringify(f)) + '\r\n\r\n').join('');
const response = (...frames) => new Upstream(events(...frames), { headers });
const message = (content, finish_reason = 'stop') => ({ choices: [{ index: 0, delta: { role: 'assistant', content }, finish_reason }] });
const context = {
  skill: 'reading', locale: 'en', sources: [{ id: 'f', text: 'One source.' }],
  items: [{ id: 'q', source: 'f', question: 'When?', rationale: 'For a test', criteria: ['One', 'Two'], answers: ['Now.'] }],
};
const routes = [
  ['/api/writing/generate', 'writing_action', { intent: 'answer', answer: '合成文本 📄' }],
  ['/api/ai/tree', 'tree_action', { intent: 'answer', answer: '合成节点 📄' }],
  ['/api/ai/growth', 'illustration_action', { answer: '合成伙伴 📄' }],
  ['/api/ai/grade', 'grade_answers', { results: [{ id: 'q', criteria: [{ reason: 'One', points: 1 }, { reason: 'Two', points: 0.5 }] }] }],
];

function nativeReply(provider, name, result, stream) {
  const args = JSON.stringify(result);
  const middle = Math.floor(args.length / 2);
  const call = (part, first) => ({
    index: 0, ...(first && { id: 'fixture', type: 'function' }), function: { ...(first && { name }), arguments: part },
  });
  let frames;
  if (provider === 'anthropic') {
    if (!stream) return Upstream.json({ type: 'message', role: 'assistant', content: [{ type: 'tool_use', name, input: result }], stop_reason: 'tool_use' });
    frames = [
      { type: 'message_start', message: { id: 'fixture', role: 'assistant' } },
      { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: 'HIDDEN' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', name, input: {} } },
      ...[args.slice(0, middle), args.slice(middle)].map(partial_json => ({
        type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json },
      })),
      { type: 'content_block_stop', index: 1 }, { type: 'message_delta', delta: { stop_reason: 'tool_use' } }, { type: 'message_stop' },
    ];
  } else if (provider === 'google') {
    const reply = { candidates: [{ index: 0, content: {
      role: 'model', parts: [{ thought: true, text: 'HIDDEN' }, { functionCall: { name, args: result } }],
    }, finishReason: 'STOP' }] };
    if (!stream) return Upstream.json(reply);
    frames = [reply];
  } else {
    if (!stream) return Upstream.json({ choices: [{ message: {
      role: 'assistant', content: null, tool_calls: [call(args, true)],
    }, finish_reason: 'tool_calls' }] });
    frames = [
      { id: 'one', choices: [{ index: 0, delta: { reasoning_content: 'HIDDEN', tool_calls: [call(args.slice(0, middle), true)] }, finish_reason: null }] },
      { id: 'one', choices: [{ index: 0, delta: { tool_calls: [call(args.slice(middle), false)] }, finish_reason: 'tool_calls' }] },
      '[DONE]',
    ];
  }
  // Split inside the first multibyte character whenever possible.
  const bytes = new TextEncoder().encode(events(...frames));
  const pos = Math.max(5, bytes.findIndex(byte => byte >= 224) + 1);
  return new Upstream(new ReadableStream({
    async start(controller) {
      controller.enqueue(bytes.slice(0, pos));
      await new Promise(resolve => setTimeout(resolve, 4));
      controller.enqueue(bytes.slice(pos));
      controller.close();
    },
  }), { headers });
}

const endpoint='https://approved.example/mcp';
const toolKey='synthetic-tool-only';
const executed=[];
const sdk=createMcpHandler(()=>{
  const server=new McpServer({name:'Local glossary',version:'1'});
  server.registerTool('lookup',{inputSchema:z.object({word:z.string()})},async({word})=>{
    executed.push(word);
    return {content:[{type:'text',text:word.toUpperCase()}],structuredContent:{word}};
  });
  return server;
},{maxSubscriptions:0,keepAliveMs:0});

let calls = 0, handle;
const errors = [];
const runtime = new Miniflare(convertV4MiniflareOptions({
  cf: false, modules: true, script: outputFiles[0].text, compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags, bindings: { LOCAL_AUTH: 'true',WRITING_MCP_ENDPOINTS:endpoint }, host: '127.0.0.1', port: 0, verbose: false,
  // Intercept every outbound request in workerd, including unrecognised hosts.
  async outboundService(request) {
    try {
      if (request.url===endpoint) {
        assert.equal(request.headers.get('Authorization'),'Bearer '+toolKey);
        assert.equal(request.headers.has('cookie'),false);
        const body=await request.text();
        assert(!body.includes(key));
        const reply=await sdk.fetch(new Request(endpoint,{method:request.method,headers:[...request.headers],body}));
        return new Upstream(await reply.text(),{status:reply.status,headers:[...reply.headers]});
      }
      if (request.method==='GET' && request.url==='https://api.openai.com/v1/models') {
        assert.equal(request.headers.get('Authorization'),'Bearer '+key);
        return Upstream.json({data:[
          {id:'one',display_name:displayPrefix+'🌱'},
          {id:'two',displayName:displayPrefix+'a\u0301'},
        ]});
      }
      if (request.method==='GET') {
        assert.equal(request.url,'https://api.anthropic.com/v1/models/anthropic%2Fnative');
        assert.equal(request.headers.get('x-api-key'),key);
        return Upstream.json({id:'anthropic/native',max_tokens:128000});
      }
      const input = await request.json();
      const host = new URL(request.url).hostname;
      const provider = host === hosts.google ? 'google' : input.model.split('/')[0];
      assert.equal(host, hosts[provider]);
      if (input.model?.endsWith('/responses')) {
        assert.equal(request.url,'https://'+host+'/v1/responses');
        assert.equal(input.store,false);
        assert.equal(input.tools[0].type,'function');
        assert.equal(input.input[0].role,'user');
      }
      const header = provider==='custom' && input.model.endsWith('/responses')?'api-key':provider === 'anthropic' ? 'x-api-key' : provider === 'google' ? 'x-goog-api-key' : 'authorization';
      assert.equal(request.headers.get(header), (header === 'authorization' ? 'Bearer ' : '') + key);
      if (header!=='authorization') assert(!request.headers.has('authorization'));
      assert(!JSON.stringify(input).includes(key));
      calls++;
      return await handle(input, provider);
    } catch (error) {
      errors.push(error.message);
      return new Upstream('unexpected call', { status: 500 });
    }
  },
}));

function dispatch(provider, model, path = routes[0][0]) {
  return runtime.dispatchFetch(origin + path, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({
      ...(model==='responses' && {apiMode:'responses',...(provider==='custom' && {authHeader:'api-key'})}),
      provider, key, model: provider + '/' + model, ...(provider === 'custom' && { baseUrl: 'https://' + hosts.custom + '/v1' }),
      ...(path === '/api/ai/grade' ? { context } : { messages: [{ role: 'user', content: 'Please answer.' }] }),
    }),
  });
}
async function send(provider, model, path) {
  const result = await dispatch(provider, model, path);
  const body = await result.text();
  assert.deepEqual(errors, []);
  assert.equal(result.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert(result.headers.get('cache-control').includes('no-store'));
  assert(!body.includes(key));
  assert(!body.includes('HIDDEN'));
  return { result, body };
}

try {
  const models = await runtime.dispatchFetch(origin + '/api/writing/models', {
    method:'POST', headers:{ origin, 'content-type':'application/json' },
    body:JSON.stringify({provider:'openai',key}),
  });
  assert.equal(models.status,200);
  assert.deepEqual((await models.json()).models,[{id:'one',label:displayPrefix},{id:'two',label:displayPrefix}]);
  for (const provider of Object.keys(hosts)) {
    for (const [path, name, args] of routes) {
      for (const stream of [true, false]) {
        handle = (input, actual) => {
          const tool = input.tools?.[0];
          assert.equal(tool?.function?.name ?? tool?.functionDeclarations?.[0]?.name ?? tool?.name, name);
          assert.equal(actual, provider);
          if(provider==='anthropic') assert.equal(input.max_tokens,128000);
          else assert(!('max_tokens' in input));
          assert(!('max_completion_tokens' in input));
          assert(!input.generationConfig || !('maxOutputTokens' in input.generationConfig));
          return nativeReply(provider, name, args, stream);
        };
        const { result, body } = await send(provider, 'native', path);
        assert.equal(result.status, 200);
        const lines = body.trim().split('\n\n');
        assert.equal(lines.pop(), 'data: [DONE]');
        assert.equal(lines.length, 1);
        assert.deepEqual(JSON.parse(lines[0].slice(6)), { functionCall: { name, args } });
      }
    }
    console.log(provider, 'passed all four routes in JSON and streaming modes');
  }

  for (const provider of ['openai','custom']) {
    for (const [path,name,args] of routes) {
      for (const stream of [true,false]) {
        handle=input=>{
          assert.equal(input.tools[0].name,name);
          const payload={object:'response',id:'resp_local',status:'completed',output:[
            {type:'reasoning',summary:'HIDDEN'},
            {type:'function_call',name,call_id:'a',arguments:JSON.stringify(args),status:'completed'},
          ]};
          return stream?response({type:'response.created',response:{id:payload.id}},
            {type:'response.completed',response:payload}):Upstream.json(payload);
        };
        const {result,body}=await send(provider,'responses',path);
        assert.equal(result.status,200);
        assert.deepEqual(JSON.parse(body.split('\n')[0].slice(6)),{functionCall:{name,args}});
      }
    }
  }
  console.log('OpenAI and custom Responses passed all four routes in JSON and streaming modes.');
  const tool=async(method,id,params,url=endpoint)=>{
    const res=await runtime.dispatchFetch(origin+'/api/writing/mcp',{method:'POST',
      headers:{origin,'content-type':'application/json',Cookie:'local=do-not-forward'},
      body:JSON.stringify({endpoint:url,protocol:'2026-07-28',token:toolKey,message:{method,jsonrpc:'2.0',id,params}}),
    });
    assert(res.headers.get('cache-control')?.includes('no-store'));
    const text=await res.text();
    assert(!text.includes(toolKey));
    assert.deepEqual(errors,[]);
    if (url!==endpoint) {assert.equal(res.status,403);return;}
    assert.equal(res.status,200,text);
    const data=JSON.parse(text);
    assert.equal(data.message.id,id);
    return data.message.result;
  };
  assert((await tool('server/discover',1)).capabilities.tools);
  assert.equal((await tool('tools/list',2)).tools[0].name,'lookup');
  const params={name:'lookup',arguments:{word:'leaf'}};
  assert.deepEqual((await tool('tools/call',3,params)).structuredContent,{word:'leaf'});
  await tool('tools/call',4,params,endpoint+'/other');
  assert.deepEqual(executed,['leaf']);
  console.log('Verified SDK discovery, execution, credential separation and exact endpoint allowlist through workerd.');

  for (const [status, reason] of [[401, 'auth'], [402, 'quota'], [403, 'auth'], [429, 'rate'], [503, 'unavailable']]) {
    const before = calls;
    handle = () => Upstream.json({ error: { message: key + ' tools unsupported' } }, { status });
    const { body } = await send('custom', 'error');
    assert.equal(JSON.parse(body).reason, reason);
    assert.equal(calls, before + 1);
  }
  const before = calls;
  handle = input => input.tools ? Upstream.json({ error: { message: 'tool calling is not supported' } }, { status: 400 }) : response(message('Fallback.'));
  assert((await send('openai', 'fallback')).body.includes('Fallback.'));
  assert.equal(calls, before + 2);
  const streamAttempt=calls;
  handle = input => Object.hasOwn(input,'stream')?Upstream.json({error:{param:'stream',code:'unsupported_parameter'}},{status:422}):
    Upstream.json({choices:[{message:{content:'JSON fallback.'},finish_reason:'stop'}]});
  assert((await send('custom','stream-rejected')).body.includes('JSON fallback.'));
  assert.equal(calls,streamAttempt+2);
  handle = () => response(message('Partial', null));
  assert((await send('custom', 'interrupted')).body.includes('PROVIDER_INTERRUPTED'));
  handle = () => response(message('HIDDEN', 'length'));
  assert((await send('openai', 'limited')).body.includes('PROVIDER_OUTPUT_LIMIT'));
  handle = () => response(message('Visible.'), message('HIDDEN'));
  assert((await send('openai', 'end')).body.includes('Visible.'));
  handle = () => response({ error: { code: 'insufficient_quota', message: key } });
  assert((await send('custom', 'embedded-error')).body.includes('PROVIDER_QUOTA'));

  handle = input => response(message(input.model + ' 🔤'));
  await Promise.all(Array.from({ length: 12 }, async (_, i) => {
    const { body } = await send('openai', 'parallel-' + i);
    assert(body.includes('openai/parallel-' + i + ' 🔤'));
  }));
  console.log('Verified errors, fallback, termination and 12 parallel requests.', calls, 'intercepted upstream calls.');
} finally { await runtime.dispose();await sdk.close(); }
