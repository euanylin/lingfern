import { afterEach, expect, it, vi } from 'vitest';
import { needsProviderSettings, replyFailureText, streamProvider, validatedReply } from '../src/app/api/provider';
import { languagePacks } from '../src/locales';
import { assistantTurn } from '../src/app/api/turn';
import { replyDecoder } from '../src/shared/providerStream';
import { writingPlan } from '../src/shared/writingAi';
import { writingRoute } from '../worker/writing';

const path = '/api/writing/generate';
const connection = { provider:'openai' as const, key:'local-protocol-fixture', model:'draft' };
const action = {intent:'answer',answer:'First line\n第二行'};
const args = JSON.stringify(action);
const tool = 'writing_action';
const headers = {'Content-Type':'text/event-stream'};
const event = (data:unknown) => 'data: '+(typeof data === 'string' ? data : JSON.stringify(data))+'\n\n';
const events = (...data:unknown[]) => new Response(data.map(event).join(''),{headers});
const choice = (delta:object,finish_reason?:string,index=0) => ({choices:[{index,delta,finish_reason}]});
const segment = (id:string,part:string,name?:string) => ({tool_calls:[{index:0,id,type:'function',function:{name,arguments:part}}]});
const stream = (signal=new AbortController().signal) => streamProvider(path,connection,signal);
const request = (provider:string,context:object={}) => new Request('https://lingfern.com'+path,{
  method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},
  body:JSON.stringify({...connection,provider,messages:[{role:'user',content:JSON.stringify(context)}]}),
});

afterEach(()=>vi.unstubAllGlobals());

it.each(['json','sse','native'])('preserves complete multi-megabyte %s replies through the Worker and client',async format=>{
  const text='长句📄 '.repeat(190000)+'END';
  const body=JSON.stringify({intent:'answer',answer:text});
  vi.stubGlobal('fetch',async()=>format==='json' ? Response.json({choices:[{message:{content:body},finish_reason:'stop'}]})
    : format==='sse' ? events(choice({content:body},'stop')) : events(choice(segment('one',body,tool),'tool_calls')));
  const result=(await writingRoute(request('openai'),{}))!;
  vi.stubGlobal('fetch',async()=>result);
  await expect(stream()).resolves.toBe(body);
});

it('continues an active stream beyond the idle interval but releases a stalled reader',async()=>{
  vi.useFakeTimers();
  try {
    let controller!:ReadableStreamDefaultController<Uint8Array>;
    const cancel=vi.fn();
    vi.stubGlobal('fetch',async()=>new Response(new ReadableStream({
      start(value){controller=value;},cancel,
    }),{headers}));
    const pending=stream();
    for(const part of ['one',' two',' three']){
      await vi.advanceTimersByTimeAsync(240000);
      controller.enqueue(new TextEncoder().encode(event(choice({content:part}))));
    }
    controller.enqueue(new TextEncoder().encode(event('[DONE]')));
    await expect(pending).resolves.toBe('one two three');
    const stalled=expect(stream()).rejects.toMatchObject({name:'TimeoutError'});
    await vi.advanceTimersByTimeAsync(300001);
    await stalled;
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  } finally {vi.useRealTimers();}
});

it('uses the advertised Anthropic maximum with no second discovery for a saved capability',async()=>{
  const upstream=vi.fn(async(_url:string,init:RequestInit)=>init.method==='GET'
    ? Response.json({data:[{id:'claude-test',max_tokens:128000}]})
    : events({type:'message_stop'}));
  vi.stubGlobal('fetch',upstream);
  const post=(route:string,data:object)=>writingRoute(new Request('https://lingfern.com/api/writing/'+route,{
    method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},
    body:JSON.stringify({key:connection.key,provider:'anthropic',...data}),
  }),{});
  const catalog=await (await post('models',{}))!.json() as {models:{id:string;anthropicMaxTokens:number}[]};
  expect(catalog.models).toEqual([{id:'claude-test',anthropicMaxTokens:128000}]);
  const [model]=catalog.models;
  await post('generate',{model:model.id,anthropicMaxTokens:model.anthropicMaxTokens,messages:[{role:'user',content:'Hello'}]});
  expect(upstream).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(upstream.mock.calls[1][1].body)).max_tokens).toBe(128000);
});

it('decodes the same completed action at every byte boundary, including within UTF-8 and CRLF',()=>{
  const reply = {...action,answer:action.answer+' 📄'};
  const serialized = JSON.stringify(reply);
  const inputs = [
    [choice(segment('one',serialized.slice(0,14),'writing_')),choice(segment('one',serialized.slice(14),'action'),'tool_calls')],
    [{type:'content_block_start',index:0,content_block:{type:'tool_use',name:tool,input:{}}},
      {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:serialized}},
      {type:'content_block_stop',index:0},{type:'message_delta',delta:{stop_reason:'tool_use'}}],
    [{candidates:[{content:{parts:[{functionCall:{name:tool,args:reply}}]},finishReason:'STOP'}]}],
    [{functionCall:{name:tool,args:reply}},'[DONE]'],
  ];
  for (const frames of inputs) {
    const payload = ': ping\n\n'+frames.map(event).join('');
    const bytes = new TextEncoder().encode(payload.replaceAll('\n','\r\n'));
    for (let i=0;i<=bytes.length;i++) {
      const decoder = replyDecoder(path);
      const output = [...decoder.push(bytes.subarray(0,i)),...decoder.push(bytes.subarray(i)),...decoder.push()];
      expect(output).toEqual([{text:'',done:true,args:serialized}]);
    }
  }
});

it.each([
  ['different call IDs', [choice(segment('first',args.slice(0,12),tool)),choice(segment('second',args.slice(12)),'tool_calls')]],
  ['different completion indices', [choice({content:args.slice(0,12)}),choice({content:args.slice(12)},'stop',1)]],
  ['two completions', [{choices:[{index:0,delta:{content:args},finish_reason:'stop'},{index:1,delta:{content:'other'}}]}]],
  ['a non-assistant message', [choice({role:'user',content:args},'stop')]],
  ['an unknown content field type', [choice({content:args}),choice({content:{bad:true}},'stop')]],
  ['a refused answer', [choice({refusal:'blocked',content:args},'stop')]],
  ['incomplete tool arguments', [choice(segment('one',args.slice(0,-1),tool))]],
] as const)('never accepts a reply containing %s',async(_,chunks)=>{
  vi.stubGlobal('fetch',async()=>events(...chunks,'[DONE]'));
  await expect(stream()).rejects.toThrow(/INVALID_TOOL|PROVIDER_/);
});

it.each([
  ['mixed provider formats',[choice({content:args.slice(0,12)}),{type:'message_delta',delta:{text:args.slice(12),stop_reason:'end_turn'}}]],
  ['crossed completion IDs',[{...choice({content:args.slice(0,9)}),id:'one'},{...choice({content:args.slice(9)},'stop'),id:'two'}]],
  ['a mismatched terminal marker',[choice({content:args},'tool_use')]],
  ['a null role masquerading as an assistant',[choice({role:false,content:args},'stop')]],
  ['two content slots in one event',[{...choice({content:args},'stop'),candidates:[{content:{parts:[{text:args}]},finishReason:'STOP'}]}]],
  ['a non-model candidate',[{candidates:[{content:{role:'user',parts:[{text:args}]},finishReason:'STOP'}]}]],
  ['a tool that continues beyond its content block',[
    {type:'content_block_start',index:1,content_block:{type:'tool_use',name:tool,input:{}}},
    {type:'content_block_stop',index:1},
    {type:'content_block_delta',index:1,delta:{type:'input_json_delta',partial_json:args}},
    {type:'message_delta',delta:{stop_reason:'tool_use'}},
  ]],
] as const)('refuses %s without publishing text or an action',async(_,chunks)=>{
  vi.stubGlobal('fetch',async()=>events(...chunks,'[DONE]'));
  await expect(stream()).rejects.toThrow(/PROVIDER_INVALID|PROVIDER_INTERRUPTED|INVALID_TOOL/);
});

it('rejects a tool call in the wrong protocol even if its name and module match',async()=>{
  vi.stubGlobal('fetch',async()=>events({candidates:[{content:{parts:[{functionCall:{name:tool,args:action}}]},finishReason:'STOP'}]}));
  const response=(await writingRoute(request('openai'),{}))!;
  vi.stubGlobal('fetch',async()=>response);
  await expect(stream()).rejects.toThrow('PROVIDER_INVALID');
});

it.each([[401,'errorAuth'],[403,'errorAuth'],[402,'errorQuota'],[429,'errorRate']] as const)('maps HTTP %i even if an intermediary returns HTML',async(status,reason)=>{
  vi.stubGlobal('fetch',async()=>new Response('<!doctype html>redacted',{status}));
  const text=await stream().catch(error=>replyFailureText(error,'en','failed'));
  expect(text).toBe('HTTP '+status+' · '+languagePacks.en.writing[reason]);
});

it.each([
  [{code:'invalid_api_key'},'auth','errorAuth'],
  [{type:'authentication_error'},'auth','errorAuth'],
  [{code:403,status:'PERMISSION_DENIED'},'auth','errorAuth'],
  [{code:429},'rate','errorRate'],
  [{type:'rate_limit_error'},'rate','errorRate'],
  [{code:'insufficient_quota',type:'rate_limit_error'},'quota','errorQuota'],
  [{code:'model_not_found'},'model','errorModel'],
] as const)('recognises a provider error inside a successful HTTP response: %j',async(error,reason,label)=>{
  const payload = {error:{...error,message:'private diagnostic '+connection.key}};
  for (const format of ['stream','json','catalogue']) {
    const upstream=vi.fn(async()=>format==='stream' ? events(payload) : Response.json({...payload,data:[{id:'ignored'}]}));
    vi.stubGlobal('fetch',upstream);
    const input = format==='catalogue' ? new Request('https://lingfern.com/api/writing/models',{
      method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},
      body:JSON.stringify({provider:'openai',key:connection.key}),
    }) : request('openai');
    const result = (await writingRoute(input,{}))!;
    const wire=await result.clone().text();
    expect(wire).not.toContain(connection.key);
    expect(wire).not.toContain('private diagnostic');
    expect(upstream).toHaveBeenCalledOnce();
    if(format==='catalogue'){
      expect(result.ok).toBe(false);
      expect(await result.json()).toMatchObject({reason});
      continue;
    }
    vi.stubGlobal('fetch',async()=>result);
    const failure=await stream().catch(error=>error);
    expect(replyFailureText(failure,'en','failed')).toContain(languagePacks.en.writing[label]);
    expect(needsProviderSettings(failure)).toBe(reason==='auth'||reason==='model');
  }
});

it.each([
  [{type:'authentication_error',message:'tool use is not allowed'},'auth'],
  [{code:'model_not_found',message:'unknown model with tools enabled'},'model'],
  [{code:'context_length_exceeded',message:'unsupported message length, including tools'},'unavailable'],
  [{message:'Unsupported token limit',request:{tools:[{description:'tools unsupported'}]}},'unavailable'],
] as const)('never retries a tool request after a %s error with a misleading message',async(error,reason)=>{
  const upstream=vi.fn(async()=>Response.json({error},{status:400}));
  vi.stubGlobal('fetch',upstream);
  const result=(await writingRoute(request('openai'),{}))!;
  expect(await result.json()).toMatchObject({reason,status:400});
  expect(upstream).toHaveBeenCalledOnce();
});

it.each([
  {error:{code:'unsupported_parameter',param:'tools'}},
  {error:{code:'invalid_function_parameters',param:'tools[0].function.parameters'}},
  {detail:[{type:'extra_forbidden',loc:['body','tools'],msg:'Extra inputs are not permitted'}]},
  {error:{message:'Unknown field: "tool_choice"'}},
  {error:'This model does not support function calling.'},
  {error:{message:'Tool calls are not supported by this model'}},
])('tries exactly one plain reply for a tool-specific rejection %j',async rejection=>{
  const upstream=vi.fn(async(_url:string,init:RequestInit)=>JSON.parse(String(init.body)).tools
    ? Response.json(rejection,{status:422}) : events(choice({content:'ok'},'stop')));
  vi.stubGlobal('fetch',upstream);
  const result=(await writingRoute(request('openai'),{}))!;
  expect(await result.text()).toContain('"text":"ok"');
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('does not offer credentials echoed by a catalogue as model IDs, display names or effort levels',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({data:[
    {id:connection.key},{id:'one',display_name:'Echo '+connection.key},
    {id:'two',supported_reasoning_efforts:[connection.key]},
    {id:'three',display_name:'Usable model'},
  ]}));
  const input = new Request('https://lingfern.com/api/writing/models',{
    method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},
    body:JSON.stringify({provider:'openai',key:connection.key}),
  });
  const result=(await writingRoute(input,{}))!;
  expect(await result.json()).toEqual({models:[{id:'one'},{id:'three',label:'Usable model'},{id:'two'}]});
});

it('distinguishes a shared call repeated by a gateway from crossed calls',async()=>{
  vi.stubGlobal('fetch',async()=>events(choice(segment('one',args.slice(0,9),tool)),choice(segment('one',args.slice(9),tool),'tool_calls')));
  await expect(stream()).resolves.toBe(args);
});

it.each(['openai','google','anthropic','custom','deepseek'] as const)('carries scoped text and formatting through %s native calls and plain JSON fallback',async provider=>{
  const file={id:crypto.randomUUID(),title:'Sample',markdown:'# Title\n\nA note.'};
  const layout={count:2,paragraphs:[{n:1,text:'Title'},{n:2,text:'A note.',target:'p2'}]};
  const context={module:'writing',instruction:'Refine this',documents:[file],documentScope:'current',wordLayout:layout};
  const plan=(raw:string)=>writingPlan(raw,file,false,undefined,layout);
  const formats=[{from:1,align:'center',size:16},{from:2,lineSpacing:1.5,firstLineIndent:18}];
  const format={intent:'edit',proposals:[{id:'current',format:{paragraphs:formats}}]};
  const edit={intent:'edit',proposals:[{id:'current',patches:[{before:'A note.',after:'The note.'}]}]};
  const sent:Record<string,unknown>[]=[];
  vi.stubGlobal('fetch',async(url:string,init:RequestInit)=>{
    if (url===path) return writingRoute(new Request('https://lingfern.com'+url,{...init,headers:{Origin:'https://lingfern.com','Content-Type':'application/json'}}),{});
    const body=JSON.parse(String(init.body));
    sent.push(body);
    if (sent.length===2) return Response.json({error:{message:'Tool use is not supported'}},{status:400});
    const call=!!body.tools, text=JSON.stringify(edit);
    if (provider==='google') return Response.json({candidates:[{content:{role:'model',parts:[call ? {functionCall:{name:tool,args:format}} : {text}]},finishReason:'STOP'}]});
    if (provider==='anthropic') return Response.json({type:'message',role:'assistant',content:[call ? {type:'tool_use',name:tool,input:format} : {type:'text',text}],stop_reason:call?'tool_use':'end_turn'});
    return Response.json({choices:[{message:call ? {tool_calls:[{function:{name:tool,arguments:provider==='custom' ? format : JSON.stringify(format)}}]} : {content:text},finish_reason:call?'tool_calls':'stop'}]});
  });
  const send=()=>assistantTurn({path,connection:{...connection,provider,...(provider==='custom' && {baseUrl:'https://example.org/v1'}),
    ...(provider==='anthropic' && {anthropicMaxTokens:4096})},signal:new AbortController().signal,keys:[connection.key],
    current:()=>true,context:()=>context,parse:plan,stale:'STALE',history:[]});
  await expect(send()).resolves.toMatchObject({kind:'changes',intent:'edit',rows:[{id:file.id,format:{paragraphs:formats}}]});
  await expect(send()).resolves.toMatchObject({kind:'changes',intent:'edit',rows:[{id:file.id,replacement:'# Title\n\nThe note.'}]});
  expect(sent).toHaveLength(3);
  for(const body of sent) {
    expect(JSON.stringify(body)).not.toContain(connection.key);
    expect(JSON.stringify(body)).toContain('wordLayout');
  }
  expect(sent[2].tools).toBeUndefined();
});

it('does not treat an upstream error string as a local repair instruction',async()=>{
  const upstream=vi.fn(async()=>events({error:'INVALID_TOOL'}));
  vi.stubGlobal('fetch',async(url:string)=>url===path ? writingRoute(request('openai'),{}) : upstream());
  await expect(assistantTurn({path,connection,keys:[connection.key],signal:new AbortController().signal,
    current:()=>true,context:()=>({instruction:'Give feedback'}),parse:raw=>raw,stale:'STALE',history:[]}))
    .rejects.toThrow('PROVIDER_ERROR');
  expect(upstream).toHaveBeenCalledOnce();
});

it('honours refusal even when a JSON message also contains a valid action',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({choices:[{finish_reason:'stop',message:{content:args,refusal:'unavailable'}}]}));
  const output = (await writingRoute(request('openai'),{}))!;
  expect(output.status).toBe(502);
  expect(await output.json()).toMatchObject({reason:'blocked'});
});

it.each(['anthropic','google','openai'])('normalises a non-streaming %s reply and suppresses hidden provider content',async provider=>{
  const payload = provider==='anthropic'
    ? {type:'message',role:'assistant',content:[{type:'thinking',thinking:'private-thought'},{type:'tool_use',id:'one',name:tool,input:action}],stop_reason:'tool_use'}
    : provider==='google'
      ? {candidates:[{content:{parts:[{thought:true,text:'private-thought'},{functionCall:{name:tool,args:action}}]},finishReason:'STOP'}]}
      : {choices:[{message:{role:'assistant',reasoning_content:'private-thought',content:[{type:'text',text:args}]},finish_reason:'stop'}]};
  vi.stubGlobal('fetch',async()=>Response.json(payload));
  const response=(await writingRoute(request(provider),{}))!;
  expect(response.status).toBe(200);
  expect(await response.clone().text()).not.toContain('private-thought');
  vi.stubGlobal('fetch',async()=>response);
  await expect(stream()).resolves.toBe(args);
});

it('keeps untrusted provider metadata and reasoning out of the Worker response',async()=>{
  vi.stubGlobal('fetch',async()=>events(choice({reasoning_content:'private-thought'}),choice({content:'visible'},'stop')));
  const output=(await writingRoute(request('openai'),{}))!;
  const wire=await output.text();
  expect(wire).toContain('visible');
  expect(wire).not.toContain('private-thought');
});

it('handles initial Anthropic text, while excluding thinking blocks from the result',async()=>{
  vi.stubGlobal('fetch',async()=>events(
    {type:'content_block_start',index:0,content_block:{type:'thinking',thinking:'private-thought'}},
    {type:'content_block_stop',index:0},
    {type:'content_block_start',index:1,content_block:{type:'text',text:'First '}},
    {type:'content_block_delta',index:1,delta:{type:'text_delta',text:'second'}},
    {type:'message_delta',delta:{stop_reason:'end_turn'}}));
  await expect(stream()).resolves.toBe('First second');
});

it('aborts a stalled stream even if its producer ignores fetch cancellation',async()=>{
  const controller = new AbortController();
  const opened = Promise.withResolvers<void>();
  const cancel = vi.fn();
  let body!:ReadableStreamDefaultController<Uint8Array>;
  vi.stubGlobal('fetch',async()=>new Response(new ReadableStream({
    start(control){body=control;},
    pull(){opened.resolve();},cancel,
  }),{headers}));
  const pending = stream(controller.signal);
  await opened.promise;
  await new Promise(resolve=>setTimeout(resolve,5));
  controller.abort();
  const fallback = setTimeout(()=>body.close(),100);
  try {
    await expect(pending).rejects.toMatchObject({name:'AbortError'});
    expect(cancel).toHaveBeenCalledOnce();
  } finally { clearTimeout(fallback); }
});

it('cancels during asynchronous validation and never publishes the late result',async()=>{
  const controller = new AbortController();
  vi.stubGlobal('fetch',async()=>events(choice({content:'candidate'},'stop')));
  const reply = validatedReply('/api/ai/growth',{},controller.signal,async()=>{controller.abort();return 'stale';},()=>true);
  await expect(reply).rejects.toMatchObject({name:'AbortError'});
});

it('does not send a repair request until a malformed tool call actually finishes',async()=>{
  const fetcher=vi.fn(async()=>events(choice({tool_calls:[{index:0},{index:1}]})));
  vi.stubGlobal('fetch',fetcher);
  const result=assistantTurn({path,connection,keys:[connection.key],signal:new AbortController().signal,
    current:()=>true,context:()=>({instruction:'Show details'}),parse:raw=>raw,stale:'STALE',history:[]});
  await expect(result).rejects.toThrow('PROVIDER_INTERRUPTED');
  expect(fetcher).toHaveBeenCalledOnce();
});

it('exposes no editing tools for a read-only document and never includes a rejected change in its correction',async()=>{
  const calls:Record<string,unknown>[]=[];
  const snapshot={module:'writing',documentScope:'current',documents:[{id:'current',markdown:'One.'}],responseMode:'chat only',availableSkills:[]};
  vi.stubGlobal('fetch',async(url:string,init:RequestInit)=>{
    if(url===path) return writingRoute(new Request('https://lingfern.com'+url,{
      ...init,headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},
    }),{});
    calls.push(JSON.parse(String(init.body)));
    return events(choice({content:calls.length===1?'{"intent":"invalid","edits":["never-forward"]}':'Visible.'},'stop'));
  });
  await assistantTurn({path,connection,keys:[connection.key],signal:new AbortController().signal,current:()=>true,
    context:()=>snapshot,parse:raw=>{if (raw!=='Visible.') throw Error('INVALID_RESPONSE');return raw;},stale:'STALE',history:[]});
  expect(calls).toHaveLength(2);
  for (const call of calls) {
    expect(call.tools).toBeUndefined();
    expect(JSON.stringify(call)).not.toContain('never-forward');
  }
});

it.each([
  ['openai',{service_tiers:[{id:'priority'}]},'priority','service_tier'],
  ['custom',{supportsFastMode:true},'fast','service_tier'],
  ['anthropic',{capabilities:{fast_mode:{supported:true}}},'fast','speed'],
  ['google',{supportedServiceTiers:['priority']},'priority','serviceTier'],
] as const)('discovers explicit fast support and opts in per request for %s',async(provider,metadata,tier,parameter)=>{
  const account={provider,key:connection.key,...(provider==='custom' && {baseUrl:'https://gateway.example.com/v1'})};
  const records=[{id:'fast-name-only'},{id:'real',...metadata},{id:'disabled',...metadata,supportsFastMode:false}];
  const sent:Record<string,unknown>[]=[];
  vi.stubGlobal('fetch',async (_url:string,init:RequestInit)=>{
    if(init.method==='POST'){
      sent.push(JSON.parse(String(init.body)));
      return events(choice({content:'ok'},'stop'));
    }
    return Response.json(provider==='google'?{models:records.map(row=>({...row,name:row.id}))}:{data:records});
  });
  const route=async(endpoint:string,data:object)=>(await writingRoute(new Request('https://lingfern.com/api/writing/'+endpoint,{
    method:'POST',headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},body:JSON.stringify({...account,...data}),
  }),{}))!;
  expect(await (await route('models',{})).json()).toEqual({models:[{id:'disabled'},{id:'fast-name-only'},{id:'real',fast:tier}]});
  for(const fast of [undefined,tier]) await route('generate',{model:'real',fast,anthropicMaxTokens:1024,messages:[{role:'user',content:'Hi'}]});
  expect(sent[0]).not.toHaveProperty(parameter);
  expect(sent[1][parameter]).toBe(tier);
});
