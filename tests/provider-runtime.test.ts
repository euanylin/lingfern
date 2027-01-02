import { afterEach,expect,it,vi } from 'vitest';
import { writingRoute } from '../worker/writing';
import { planningHistory } from '../worker/toolPlanning';
import { listModels,resolveMcp,streamProvider } from '../src/app/api/provider';
import { sendAgentTask } from '../src/app/api/agent';
import { replyDecoder } from '../src/shared/providerStream';
import { visibleAnswer } from '../src/shared/assistant';
import { writingAiRequest,assistantQuestion } from '../src/shared/writingAi';
import { runTools } from '../src/app/api/toolLoop';

const key='network-fixture-key';
const path='/api/writing/generate';
const signal=new AbortController().signal;
const response={object:'response',id:'resp_sample',status:'completed',output:[
  {type:'reasoning',summary:'not visible'},
  {type:'function_call',name:'writing_action',call_id:'one',arguments:JSON.stringify({intent:'answer',answer:'示例'}),status:'completed'},
]};
const encoder=new TextEncoder();
const event=(value:unknown)=>'data: '+JSON.stringify(value)+'\r\n\r\n';
const request=(body:object)=>new Request('https://lingfern.com'+path,{method:'POST',
  headers:{Origin:'https://lingfern.com','Content-Type':'application/json'},body:JSON.stringify(body)});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it.each(['openai','custom'])('sends explicit Responses requests, instructions and image parts to %s and reads completed outputs',async provider=>{
  const upstream=vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(async()=>Response.json(response));
  vi.stubGlobal('fetch',upstream);
  const input={key,provider,apiMode:'responses',model:'model-a',messages:[{role:'user',content:'Check'}],
    ...(provider==='custom' && {baseUrl:'https://gateway.example/proxy/v1/',authHeader:'api-key'}),
    attachments:[{kind:'image',name:'leaf.png',data:'aW1hZ2U=',mime:'image/png'}]};
  const result=(await writingRoute(request(input),{}))!;
  expect(result.status).toBe(200);
  const [url,init]=upstream.mock.calls[0];
  expect(url).toBe(provider==='custom'?'https://gateway.example/proxy/v1/responses':'https://api.openai.com/v1/responses');
  const headers=new Headers(init.headers);
  expect(headers.get('authorization')).toBe(provider==='custom'?null:'Bearer '+key);
  expect(headers.get('api-key')).toBe(provider==='custom'?key:null);
  const payload=JSON.parse(String(init.body));
  expect(payload.store).toBe(false);
  expect(payload.instructions).toBeTruthy();
  expect(payload.tools[0]).toMatchObject({type:'function',name:'writing_action',strict:false});
  expect(payload.input[0].content[1]).toMatchObject({type:'input_image',image_url:'data:image/png;base64,aW1hZ2U='});
  expect(JSON.stringify(payload)).not.toContain(key);
  vi.stubGlobal('fetch',async()=>result);
  expect(await streamProvider(path,input,signal)).toBe(response.output[1].arguments);
});

it.each([
  [{code:'invalid_api_key'},'PROVIDER_AUTH'],
  [{code:'insufficient_quota'},'PROVIDER_QUOTA'],
  [{code:'rate_limit_exceeded'},'PROVIDER_RATE'],
  [{code:'model_not_found'},'PROVIDER_MODEL'],
  [{code:'rate_limit_exceeded',error:{code:'insufficient_quota'}},'PROVIDER_QUOTA'],
  [{code:'unknown'},'PROVIDER_ERROR'],
] as const)('classifies Responses errors by machine code and hides diagnostics: %j',async(fields,expected)=>{
  const payload={type:'error',...fields,message:'invalid_api_key '+key};
  const input={provider:'openai',apiMode:'responses',key,model:'model-a',messages:[{role:'user',content:'Check'}]};
  for (const upstream of [Response.json(payload),new Response(event(payload),{headers:{'Content-Type':'text/event-stream'}})]) {
    vi.stubGlobal('fetch',async()=>upstream);
    const result=(await writingRoute(request(input),{}))!;
    expect(await result.clone().text()).not.toContain(key);
    vi.stubGlobal('fetch',async()=>result);
    await expect(streamProvider(path,input,signal)).rejects.toThrow(expected);
  }
});

it('validates complete Responses snapshots at every byte split and refuses partial or crossed replies',()=>{
  const frames=[{type:'response.created',response:{id:response.id}},
    {type:'response.function_call_arguments.delta',delta:'{"intent":'},
    {type:'response.completed',response}];
  const data=encoder.encode(frames.map(event).join(''));
  for (let at=0;at<data.length;at++) {
    const decoder=replyDecoder(path,'responses');
    expect([...decoder.push(data.slice(0,at)),...decoder.push(data.slice(at))]).toEqual([
      {text:'',done:true,args:response.output[1].arguments},
    ]);
  }
  for (const tail of ['',event({type:'response.completed',response:{...response,id:'someone-else'}}),
    event({type:'response.incomplete',response:{...response,status:'incomplete'}}),'data: [DONE]\n\n']) {
    const decoder=replyDecoder(path,'responses');
    expect(()=>[...decoder.push(encoder.encode(event(frames[0])+tail)),...decoder.push()]).toThrow(/PROVIDER/);
  }
  expect(writingAiRequest.safeParse({provider:'google',model:'x',key,apiMode:'responses',messages:[{role:'user',content:'a'}]}).success).toBe(false);
});

it('binds interleaved calls and preserves the actual tool IDs for native history',()=>{
  const names=['lf_mcp_1','lf_mcp_2'];
  const chat=(calls:object[],finish_reason:string|null)=>event({choices:[{index:0,delta:{tool_calls:calls},finish_reason}]});
  const data=encoder.encode(chat(names.map((name,index)=>({id:'call'+index,index,function:{name,arguments:'{"q":"'}})),null)
    +chat([1,0].map(index=>({index,function:{arguments:'树'+index+'"}'}})),'tool_calls'));
  const calls=names.map((name,index)=>({name,id:'call'+index,arguments:{q:'树'+index}}));
  for (let i=0;i<data.length;i++) {
    const decoder=replyDecoder(path,'openai',names);
    const [result]=[...decoder.push(data.slice(0,i)),...decoder.push(data.slice(i))];
    expect(JSON.parse(result.text)).toEqual({calls});
  }
  const anthropic=replyDecoder(path,'anthropic',names);
  const frames=calls.flatMap((call,index)=>[
    {type:'content_block_start',index,content_block:{type:'tool_use',name:call.name,id:call.id,input:{}}},
    {type:'content_block_delta',index,delta:{type:'input_json_delta',partial_json:JSON.stringify(call.arguments)}},
    {type:'content_block_stop',index},
  ]);
  const [result]=[...anthropic.push(encoder.encode(frames.map(event).join('')+event({type:'message_delta',delta:{stop_reason:'tool_use'}})))];
  expect(JSON.parse(result.text)).toEqual({calls});
  const plan={tools:names.map(alias=>({alias,tool:{name:'lookup'}})),rounds:[calls.map(call=>({...call,result:'answer'}))]};
  expect(planningHistory(plan,'anthropic')[1]).toMatchObject({role:'user',content:calls.map(call=>({type:'tool_result',tool_use_id:call.id}))});
  expect(planningHistory(plan,'chat').slice(1)).toMatchObject(calls.map(call=>({role:'tool',tool_call_id:call.id})));
});

it.each(['responses','google'])('returns approved results in native %s envelopes only for replayable calls',async format=>{
  const google=format==='google';
  const calls=[{name:'lf_mcp_1',id:'actual-1',arguments:{q:'query'},result:'reviewed'}];
  const plan={tools:[{tool:{name:'lookup'},alias:'lf_mcp_1'}],rounds:[calls]};
  const inputs:Record<string,unknown>[]=[];
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    inputs.push(JSON.parse(String(init.body)));
    return Response.json(google?{candidates:[{content:{parts:[{text:'{"calls":[]}'}]},finishReason:'STOP'}]}:
      {object:'response',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'{"calls":[]}'}]}]});
  });
  for (const evidenceOnly of [undefined,true]) {
    const result=await writingRoute(request({
      provider:google?'google':'openai',model:'example',key,apiMode:google?undefined:'responses',
      mcpPlan:{...plan,evidenceOnly},messages:[{role:'user',content:'define this word'}],
    }),{});
    expect(result?.status).toBe(200);
  }
  if (google) expect(inputs[0].contents).toMatchObject([{role:'user'},
    {role:'model',parts:[{functionCall:{id:'actual-1',name:'lf_mcp_1',args:{q:'query'}}}]},
    {role:'user',parts:[{functionResponse:{id:'actual-1',name:'lf_mcp_1',response:{result:'reviewed'}}}]}]);
  else expect(inputs[0].input).toMatchObject([{role:'user'},{type:'function_call',call_id:'actual-1'},
    {type:'function_call_output',call_id:'actual-1',output:'reviewed'}]);
  expect(JSON.stringify(inputs[1])).toContain('reviewedToolRounds');
  expect(JSON.stringify(inputs[1])).not.toMatch(/function_call_output|functionResponse/);
  const decoder=replyDecoder(path,google?'google':'responses',['lf_mcp_1']);
  const reply=decoder.json(google?
    {candidates:[{content:{parts:[{thoughtSignature:'HIDDEN',functionCall:{id:'a',name:'lf_mcp_1',args:{}}}]},finishReason:'STOP'}]}:
    {object:'response',status:'completed',output:[{type:'reasoning',encrypted_content:'HIDDEN'},
      {type:'function_call',call_id:'a',name:'lf_mcp_1',arguments:'{}'}]});
  expect(JSON.parse(reply.text)).toMatchObject({evidenceOnly:true,calls:[{id:'a'}]});
  expect(reply.text).not.toContain('HIDDEN');
});

it('uses local IDs only for evidence when a completed native plan omits IDs',()=>{
  const name='lf_mcp_1';
  const call={type:'function',function:{name,arguments:'{}'}};
  const native=[
    ['openai',{choices:[{message:{tool_calls:[call]},finish_reason:'tool_calls'}]}],
    ['anthropic',{content:[{type:'tool_use',name,input:{}}],stop_reason:'tool_use'}],
    ['responses',{status:'completed',output:[{type:'function_call',name,arguments:'{}'}]}],
    ['google',{candidates:[{content:{parts:[{functionCall:{name}}]},finishReason:'STOP'}]}],
  ] as const;
  for (const [provider,payload] of native) {
    const reply=replyDecoder(path,provider,[name]).json(payload);
    expect(JSON.parse(reply.text)).toEqual({calls:[{id:expect.any(String),name,arguments:{}}],evidenceOnly:true});
  }
  const chat=(id:unknown)=>({choices:[{message:{tool_calls:[{...call,id}]},finish_reason:'tool_calls'}]});
  for (const id of ['',false,'bad id']) expect(()=>replyDecoder(path,'openai',[name]).json(chat(id))).toThrow('INVALID_TOOL');
});

it('waits for the last call delta before deciding whether a plan has native IDs',()=>{
  const name='lf_mcp_1';
  const chunk=(fn:object,id?:string,finish_reason?:string)=>event({choices:[{delta:{tool_calls:[{index:0,id,function:fn}]},finish_reason}]});
  const first=chunk({name,arguments:'{'});
  const done=chunk({arguments:'}'},'native','tool_calls');
  const [result]=[...replyDecoder(path,'openai',[name]).push(encoder.encode(first+done))];
  expect(JSON.parse(result.text)).toEqual({calls:[{id:'native',name,arguments:{}}]});
});

it('rejects invalid plans before execution, rechecks recipients and blocks repeated equivalent calls',async()=>{
  const review=vi.fn(async()=>'ok');
  const offered={tool:{name:'same'},keys:[key],review};
  const first={id:'a',name:'lf_mcp_1',arguments:{a:1,b:2}};
  for (const second of [first,{...first,id:'b',name:'writing_action'},{...first,id:'b',arguments:{b:2,a:1}},
    {...first,id:'b',arguments:{term:key}}]) {
    await expect(runTools([offered],signal,()=>{},async()=>JSON.stringify({calls:[first,second]}))).rejects.toThrow();
    expect(review).not.toHaveBeenCalled();
  }
  await expect(runTools([offered],signal,()=>{},async({rounds})=>JSON.stringify({
    calls:[{...first,id:'round'+rounds.length}],
  }))).rejects.toThrow('INVALID_TOOL');
  expect(review).toHaveBeenCalledOnce();
  const close=vi.fn();
  await expect(resolveMcp({offers:[{...offered,close}]},path,()=>({}),AbortSignal.abort())).rejects.toThrow();
  expect(close).toHaveBeenCalledOnce();
});

it('keeps combined accents intact when shortening reviewed tool results',async()=>{
  const full='x'+'e\u0301'.repeat(20_000);
  const offer={tool:{name:'lookup'},keys:[],review:async()=>full};
  const text=await runTools([offer],signal,()=>{},async({rounds})=>{
    if (!rounds.length) return JSON.stringify({calls:[{id:'a',name:'lf_mcp_1',arguments:{}}]});
    const {excerpt}=JSON.parse(rounds[0][0].result);
    expect(excerpt.length).toBeGreaterThan(0);
    expect(excerpt.endsWith('\u0301')).toBe(true);
    return '{"calls":[]}';
  });
  expect(JSON.parse(JSON.parse(text)[0].result).excerpt.endsWith('\u0301')).toBe(true);
});

it('bounds every round and keeps all six reviewed result IDs with explicit truncation',async()=>{
  const review=vi.fn(async()=>JSON.stringify({text:'"\\'.repeat(7800)}));
  const offer={tool:{name:'lookup'},review,keys:[]};
  const text=await runTools([offer],signal,()=>{},async plan=>{
    expect(JSON.stringify(plan.rounds).length).toBeLessThanOrEqual(84_000);
    return JSON.stringify({calls:[0,1].map(index=>{
      const id=String(plan.rounds.length*2+index);
      return {id,name:'lf_mcp_1',arguments:{id}};
    })});
  });
  expect(review).toHaveBeenCalledTimes(6);
  expect(text.length).toBeLessThanOrEqual(32_000);
  const summary=JSON.parse(text);
  expect(summary.map((c:{id:string})=>c.id)).toEqual(['0','1','2','3','4','5']);
  for(const call of summary) expect(JSON.parse(call.result).truncated).toBe(true);
  expect(await runTools([offer],signal,()=>{},async()=>'{"calls":[]}')).toBe('[]');
  expect(review).toHaveBeenCalledTimes(6);
});

it('only retries transient catalogue reads, never generation or invalid credentials',async()=>{
  vi.useFakeTimers();
  const fetcher=vi.fn(async()=>Response.json({models:[{id:'ok'}]}));
  fetcher.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(Response.json({},{status:503}));
  vi.stubGlobal('fetch',fetcher);
  const found=listModels({provider:'openai',key},signal);
  await vi.advanceTimersByTimeAsync(1201);
  expect(await found).toEqual([{id:'ok'}]);
  expect(fetcher).toHaveBeenCalledTimes(3);
  fetcher.mockResolvedValueOnce(Response.json({},{status:401}));
  await expect(listModels({provider:'openai',key},signal)).rejects.toThrow('PROVIDER_AUTH');
  fetcher.mockRejectedValueOnce(new TypeError('offline'));
  await expect(streamProvider(path,{},signal)).rejects.toThrow('PROVIDER_NETWORK');
  expect(fetcher).toHaveBeenCalledTimes(5);
});

it.each(['lost','truncated'])('recovers a %s agent peek without replaying the task, then acknowledges exactly once',async failure=>{
  vi.useFakeTimers();
  const actions:string[]=[],progress=vi.fn();
  let expected:string|undefined;
  vi.stubGlobal('fetch',async (url:string,init:RequestInit)=>{
    if (url==='/api/session') return Response.json({account:{id:1,login:'test'},syncAvailable:false,csrfToken:'x'.repeat(43)});
    const {action,job}=JSON.parse(String(init.body));
    actions.push(action);
    if (action==='send') {expected=job;return Response.json({job});}
    expect(job).toBe(expected);
    if (actions.length===2 && failure==='truncated') return new Response('{"text":"rep',{headers:{'Content-Type':'application/json'}});
    if (actions.length===2) throw new TypeError('connection lost');
    if (actions.length===3) return Response.json({pending:true,phase:'claimed'});
    return Response.json(action==='peek'?{text:'reply'}:{acknowledged:true});
  });
  const task=sendAgentTask(crypto.randomUUID(),signal,{prompt:'Synthetic'},progress);
  await Promise.all([expect(task).resolves.toBe('reply'), vi.advanceTimersByTimeAsync(3000)]);
  expect(progress.mock.calls).toEqual([['ready'],['claimed']]);
  expect(actions).toEqual(['send','peek','peek','peek','ack']);
});

it.each(['lost','truncated'])('releases a completed reply even when the first acknowledgement is %s',async failure=>{
  vi.useFakeTimers();
  const actions:string[]=[];
  vi.stubGlobal('fetch',async(url:string,init:RequestInit)=>{
    if (url==='/api/session') return Response.json({account:{id:1,login:'test'},syncAvailable:false,csrfToken:'x'.repeat(43)});
    const {action,job}=JSON.parse(String(init.body));
    actions.push(action);
    if (action==='send') return Response.json({job});
    if (action==='peek') return Response.json({text:'complete'});
    if (actions.length===3 && failure==='truncated') return new Response('{"acknowledged":',{headers:{'Content-Type':'application/json'}});
    if (actions.length===3) throw new TypeError('lost acknowledgement');
    return Response.json({acknowledged:true});
  });
  const task=sendAgentTask(crypto.randomUUID(),signal,{prompt:'Synthetic'});
  await Promise.all([expect(task).resolves.toBe('complete'), vi.advanceTimersByTimeAsync(1600)]);
  expect(actions).toEqual(['send','peek','ack','ack']);
});

it.each(['send','cancel','forbidden','rate','invalid','html','persistent'])('bounds agent recovery after %s',async mode=>{
  vi.useFakeTimers();
  const controller=new AbortController(), actions:string[]=[];
  vi.stubGlobal('fetch',async(_url:string,init:RequestInit)=>{
    const {action,job}=JSON.parse(String(init.body));
    actions.push(action);
    if (action==='send' && mode!=='send') return Response.json({job});
    if (action==='cancel') return Response.json({cancelled:true});
    if (mode==='forbidden') return Response.json({error:'AGENT_CONNECTION'},{status:403});
    if (mode==='rate') return Response.json({error:'SHARING_RATE_LIMITED'},{status:429});
    if (mode==='invalid') return Response.json({unexpected:true});
    if (mode==='html') return new Response('<html></html>');
    return new Response('{',{headers:{'Content-Type':'application/json'}});
  });
  const request=sendAgentTask(crypto.randomUUID(),controller.signal,{prompt:'Synthetic'},undefined,crypto.randomUUID());
  const result=expect(request).rejects.toThrow(mode==='cancel'?/abort/i:mode==='rate'?'SHARING_RATE_LIMITED':'AGENT_CONNECTION');
  if (mode==='cancel') setTimeout(()=>controller.abort(),1200);
  await Promise.all([result, vi.advanceTimersByTimeAsync(5200)]);
  const peeks=mode==='send'?0:mode==='persistent'?3:1;
  expect(actions).toEqual(['send',...Array(peeks).fill('peek'),'cancel']);
});

it('keeps informal questions read-only and refuses fabricated tool receipts',()=>{
  for (const question of ['Why is the subject missing','这句话有什么问题','為什麼要用 DP']) expect(assistantQuestion(question)).toBe(true);
  for (const claim of ['已调用工具。','I ran the MCP tool.','我已經執行查詢']) expect(()=>visibleAnswer(claim)).toThrow('UNCONFIRMED_RESULT');
});
