import { afterEach, expect, it, vi } from 'vitest';
import { writingRoute } from '../worker/writing';
import { streamProvider, validatedReply } from '../src/app/api/provider';
import type { HistoryBoundaries } from '../src/app/api/request';
import { historyScope, inheritHistory } from '../src/app/growth/history';
import { applyResponse, artworkDiscussion, artworkAnswer, artworkIntent, artworkQuestion, assistantInput, assistantReply } from '../src/growth/assistant';
import { productionPrompt, template } from '../src/growth/instructions';
import { WorkError } from '../src/growth/work';
import { builtins } from '../src/growth/catalogue';
import { loadBuiltin } from '../src/growth/library';
import { writingMessageLimit } from '../src/shared/writingAi';

it('keeps recipient cutoffs independent when a companion chat moves to a new artwork',()=>{
  const prior={model:'painter',connection:Symbol(),count:2};
  const boundaries:HistoryBoundaries=new Map([[historyScope('boston-fern','chat'),prior]]);
  inheritHistory(boundaries,'boston-fern','first','chat');
  inheritHistory(boundaries,'first','second','chat');
  inheritHistory(boundaries,'first','third','other');
  inheritHistory(boundaries,'first','blank');
  expect(boundaries.size).toBe(3);
  const copy=boundaries.get(historyScope('first','chat'))!;
  expect(copy).toEqual(prior);
  copy.count=0;
  expect(prior.count).toBe(2);
  expect(boundaries.get(historyScope('second','chat'))).toEqual(prior);
});

function startDiscussion(description: string, followUp = false) {
  const readOnly = artworkQuestion(description, followUp);
  const brief = {description, locale: 'en', reference: false, ...artworkIntent(description, undefined), ...(readOnly && {readOnly})};
  const open = {...template, name: 'Open artwork fixture'};
  return {brief, ...assistantInput(brief, open, false)};
}

it('keeps an initial discussion and its follow-up separate from the open artwork', () => {
  for (const [first, next] of [
    ['先讨论一下配色', '那构图呢？'],
    ['請先討論構圖', '那配色呢？'],
    ['Discuss the palette and composition.', 'And the composition?'],
  ]) {
    for (const turn of [startDiscussion(first), startDiscussion(next, true)]) {
      expect(turn.brief.readOnly).toBe(true);
      expect(turn.canAsk).toBe(false);
      expect(turn.content).not.toContain('Open artwork fixture');
      expect(turn.content).not.toContain('Valid compact example');
    }
  }
  expect(artworkAnswer('{"answer":"Try sage green."}')).toBe('Try sage green.');
  expect(() => artworkAnswer(JSON.stringify(template))).toThrow();
});

it('still creates from colors, a subject or an explicit request after discussion', async () => {
  for (const text of [
    '深绿色的叶子，橘色的小花', '配色清淡一点，构图居中。', 'An indigo and lime palette',
    '先讨论配色，然后画一盆花', 'Discuss the palette first, then draw a plant.', 'And draw the second one?',
  ]) {
    const turn = startDiscussion(text, true);
    expect(turn.brief.readOnly, text).not.toBe(true);
    expect(turn.content).not.toContain('Open artwork fixture');
    await expect(assistantReply(JSON.stringify(template), undefined, turn.brief, turn.canAsk))
      .resolves.toMatchObject({work: template});
  }
});

it('accepts a separate answer without treating text, mixed output or receipts as artwork', async () => {
  const reply = {answer: 'Un vert doux irait bien.'};
  await expect(assistantReply(JSON.stringify(reply), undefined, {}, true)).resolves.toEqual(reply);
  for (const raw of ['Plain text', '{"answer":"Done."}', '{"answer":"Green","edits":[]}', '{"answer":"Green","question":"Which?"}']) {
    await expect(assistantReply(raw, undefined, {}, true)).rejects.toThrow();
  }
  await expect(assistantReply(JSON.stringify(reply), undefined, {}, false)).rejects.toThrow();
  const ask = {question: 'A plant or an animal?'};
  await expect(assistantReply(JSON.stringify(ask), undefined, {}, true)).resolves.toEqual(ask);
  await expect(assistantReply(JSON.stringify(ask), undefined, {}, false)).rejects.toThrow();
});

const brief={description:'A shoot with green leaves',locale:'en',reference:false};
const key='synthetic-private-header';
const request=(body:unknown)=>new Request('http://127.0.0.1:8787/api/ai/growth',{
  method:'POST',headers:{Origin:'http://127.0.0.1:8787','Content-Type':'application/json'},body:JSON.stringify(body),
});

afterEach(()=>vi.unstubAllGlobals());
it('reads one complete artwork or patch from model prose without mining nested edits', async () => {
  const patch = {scope:'$colors',edits:[{path:['colors','leaf'],value:'#123abc'}]};
  const json = JSON.stringify(patch);
  const result = await applyResponse('Here is the update.\n```JSON\r\n'+json+'\r\n```\nDone.',template);
  expect(result.work.colors.leaf).toBe('#123abc');
  expect(template.colors.leaf).toBe('#70aa62');
  for (const raw of [JSON.stringify({example:patch}), '['+json, json+'\n'+json, '```json\n'+json]) {
    await expect(applyResponse(raw,template)).rejects.toThrow();
  }
});

it('keeps scoped edits tied to the original part and rejects a conflicting declared scope', async () => {
  const rename = {scope:'left',edits:[{path:['parts',1,'id'],value:'changed'}]};
  await expect(applyResponse(JSON.stringify(rename),template)).rejects.toThrow();
  const edit = {scope:'$motion',edits:[{path:['colors','leaf'],value:'#112233'}]};
  await expect(applyResponse(JSON.stringify(edit),template,'$colors')).rejects.toThrow('scope');
});

it('reads the current file without accepting edits and preserves explicit author restrictions', async () => {
  for(const text of ['介绍当前作品','请描述这个文件','这份作品用了哪些配色？','Is the leaf green?','What is the current palette?','List the stages','How would I edit the motion?']) {
    expect(artworkDiscussion(JSON.stringify({answer:text})),text).toBe(text);
    expect(artworkIntent(text,template)).toEqual({});
  }
  const request=assistantInput({...brief,description:'Describe this',readOnly:true,reference:true},template,false);
  expect(request.content).toContain('"current"');
  expect(request.content).toContain('"readOnly":true');
  expect(request.content).not.toContain('Valid compact example');
  expect(request.canAsk).toBe(false);
  expect(artworkAnswer('```json\n{"answer":"Three stages"}\n```')).toBe('Three stages');
  expect(artworkAnswer('Three stages')).toBe('Three stages');
  expect(()=>artworkAnswer(JSON.stringify(template))).toThrow();
  expect(()=>artworkAnswer('{"answer":"Done","edits":[]}')).toThrow();
  for(const [request,scope] of [['只改叶子的颜色','$colors'],['请仅调整动作','$motion'],['仅修改阶段名称','$stages'],['Only change part left','left'],['Edit only the palette','$colors']]) {
    expect(artworkIntent(request,template),request).toEqual({scope});
    await expect(applyResponse(JSON.stringify({edits:[{path:['name'],value:'Unrequested'}]}),template,scope)).rejects.toThrow('scope');
  }
  expect(artworkIntent('Change the colors and motion',template)).toEqual({});
});
it('keeps exclusions out of the requested scope across a clarification',async()=>{
  for(const text of ['只改颜色，不要改动作。','只改颜色，不要更改动作。','只改配色，請勿修改動作。',
    '只改颜色，不要对动作做任何修改。','只改颜色，不要改动作和阶段。',
    'Only change the colors. Do not change the motion.', 'Only edit the palette without changing the stages.',
    'Only change the colors, do not make any changes to the motion.']) {
    const intent=artworkIntent(text,template);
    expect(intent,text).toMatchObject({scope:'$colors'});
    expect(artworkIntent('Green',template,text)).toEqual(intent);
    await expect(applyResponse(JSON.stringify({edits:[{path:['name'],value:'Unrequested'}]}),template,intent)).rejects.toThrow('scope');
    await expect(applyResponse(JSON.stringify({edits:[{path:['colors','leaf'],value:'#123abc'}]}),template,intent)).resolves.toMatchObject({work:{colors:{leaf:'#123abc'}}});
  }
  expect(artworkIntent('不要改动作。',template,'只改颜色')).toEqual({scope:'$colors',preserve:['$motion']});
  expect(artworkIntent('Only change motion. Do not change the colors or stages.',template)).toEqual({scope:'$motion',preserve:['$colors','$stages']});
  expect(artworkIntent('只改动作，不要改颜色和阶段。',template)).toEqual({scope:'$motion',preserve:['$colors','$stages']});
  expect(artworkIntent('Do not change the motion.',template,'Make the leaves larger.')).toEqual({preserve:['$motion']});
  expect(artworkIntent('请不要改动作，谢谢。',template)).toEqual({readOnly:true});
  expect(artworkIntent('不要改颜色。',template,'只改颜色')).toEqual({readOnly:true});
  expect(artworkIntent('Do not change the motion.',template)).toEqual({readOnly:true});
  expect(artworkIntent('Only change the colors. Do not change the palette.',template)).toEqual({readOnly:true});
  expect(artworkIntent('Only change the colors.',template,'Do not edit; just explain.')).toEqual({readOnly:true});
  expect(artworkIntent('请不要对作品做任何修改。',template,'只改颜色')).toEqual({readOnly:true});
});

it.each([
  ['Make the leaves larger. Do not change the motion.',undefined],
  ['把叶片放大，不要改动作。',undefined],
  ['把叶片放大，保持动作不变。',undefined],
  ['Enlarge the leaves. Keep the motion unchanged.',undefined],
  ['只改部件 left，不要改动作。','left'],
  ['Only edit part left. Do not change the motion.','left'],
] as const)('keeps protected motion out of every reply to %s',async(description,scope)=>{
  const intent=artworkIntent(description,template);
  expect(intent).toEqual({...(scope && {scope}),preserve:['$motion']});
  const followUp=artworkIntent('A little larger',template,description);
  expect(followUp).toEqual(intent);
  const task={...brief,description,reference:true,...intent};
  const changed=structuredClone(template);
  changed.parts[1].motion![0].angle=-19;
  const path=['parts',1,'motion',0,'angle'];
  for(const candidate of [
    {edits:[{path,value:-19}]}, {edits:[{path:path.map(String),valueJson:'-19'}]},
    {edits:[{path:['parts',1],value:changed.parts[1]}]}, {edits:[{path:['parts'],value:changed.parts}]},
    changed, {workJson:JSON.stringify(changed)},
  ]) {
    const raw=JSON.stringify(candidate);
    await expect(assistantReply(raw,template,followUp,true)).rejects.toThrow('scope');
    await expect(applyResponse(raw,template,task)).rejects.toThrow('scope');
  }
  const repair={raw:'{"edits":[]}',error:'edits'};
  for(const prompt of [assistantInput(task,template,false).content,assistantInput(task,template,false,repair).content,productionPrompt(task)]) {
    expect(prompt).toContain('"preserve":["$motion"]');
  }
  const valid={edits:[{path:['parts',1,'pivot',0],value:122}]};
  const result=await assistantReply(JSON.stringify(valid),template,task,false);
  if(!('work' in result))throw Error('Expected an updated work');
  expect(result.work.parts[1].pivot?.[0]).toBe(122);
  expect(result.work.parts[1].motion).toEqual(template.parts[1].motion);
  expect(template.parts[1].motion![0].angle).toBe(-5);
});

it('checks protected data by part ID after a full replacement or a reordered list',async()=>{
  const limits=artworkIntent('Make the leaves larger. Do not change the motion, colors or stages.',template);
  expect(limits.preserve).toEqual(['$motion','$colors','$stages']);
  const [stem,left,right]=template.parts;
  const reordered={...template,parts:[stem,right,{...left,pivot:[125,110]}],colors:Object.fromEntries(Object.entries(template.colors).reverse())};
  await expect(assistantReply(JSON.stringify({workJson:JSON.stringify(reordered)}),template,limits,false)).resolves.toMatchObject({work:reordered});
  const addPath=(fill:string)=>JSON.stringify({edits:[{path:['parts',1,'paths',2],value:{d:'M114 111L70 66Z',fill}}]});
  await expect(applyResponse(addPath('$leaf'),template,limits)).resolves.toBeDefined();
  await expect(applyResponse(addPath('#123abc'),template,limits)).rejects.toThrow('scope');
  const moved={...reordered,parts:[stem,{...right,motion:left.motion},{...left,motion:right.motion}]};
  await expect(applyResponse(JSON.stringify(moved),template,limits)).rejects.toThrow('scope');
  for(const [path,value] of [
    [['colors','leaf'],'#123abc'],[['parts',1,'paths',0,'fill'],'$stem'],[['parts',1,'paths',1,'stroke'],'#125612'],
    [['stages',1,'at'],.4],[['parts',1,'frames',0,'sx'],.55],
    [['parts',1,'paths',1,'morph'],{d:'M114 111L69 68',from:0,to:1}],
    [['parts',1,'id'],'renamed'],[['parts',1],{...left,motion:undefined}],
  ]) {
    const raw=JSON.stringify({edits:[{path,value}]});
    await expect(applyResponse(raw,template,limits)).rejects.toThrow('scope');
  }
});

it('keeps the same restriction after a native tool retry and manual repair',async()=>{
  const description='Make the leaves larger. Do not change the motion.';
  const task={...brief,description,reference:true,...artworkIntent(description,template)};
  const action={edits:[{path:['parts','1','motion','0','angle'],valueJson:'-19'}]};
  const transport=vi.fn(async(_url:string,init:RequestInit)=>{
    const args=JSON.parse(String(init.body)).retryTool?action:{edits:[]};
    const chunk={candidates:[{content:{parts:[{functionCall:{name:'illustration_action',args}}]},finishReason:'STOP'}]};
    return new Response('data: '+JSON.stringify(chunk)+'\n\n',{headers:{'Content-Type':'text/event-stream'}});
  });
  vi.stubGlobal('fetch',transport);
  const result=validatedReply('/api/ai/growth',{},new AbortController().signal,
    raw=>assistantReply(raw,template,task,true),error=>error instanceof WorkError && error.field==='edits');
  await expect(result).rejects.toThrow('scope');
  expect(transport).toHaveBeenCalledTimes(2);
  const repair=assistantInput(task,template,false,{raw:JSON.stringify(action),error:'scope'});
  expect(repair.canAsk).toBe(false);
  await expect(assistantReply(JSON.stringify(action),template,task,repair.canAsk)).rejects.toThrow('scope');
});

it.each([
  ['Only change the colors','Only adjust the motion','Only edit the part named left'],
  ['只改配色','仅调整动作','只修改部件 left'],
  ['只改配色','僅調整動作','只修改部件 left'],
  ['Nur die Farben ändern','Nur die Bewegung anpassen','Nur das Teil left bearbeiten'],
  ['Modifier uniquement les couleurs','Ajuster uniquement les mouvements','Modifier uniquement le composant left'],
  ['Cambia solo los colores','Ajusta solo el movimiento','Modifica solo la parte left'],
  ['Modifica solo i colori','Regola solo il movimento','Modifica solo la parte left'],
  ['Mude apenas as cores','Ajuste apenas o movimento','Edite apenas a parte left'],
  ['Ubah hanya warna','Sesuaikan hanya gerakan','Ubah hanya bagian left'],
  ['Измени только цвета','Настрой только движение','Измени только компонент left'],
  ['عدّل فقط الألوان','عدّل فقط الحركة','عدّل فقط الجزء left'],
  ['केवल रंग बदलें','केवल गति बदलें','केवल भाग left बदलें'],
  ['色だけ変更','動作のみ調整','left パーツだけ変更'],
  ['색상만 변경','동작만 조정','left 부품만 수정'],
])('respects explicit artwork limits in the language of the request (%s)', (colors,motion,part)=>{
  expect(artworkIntent(colors,template)).toEqual({scope:'$colors'});
  expect(artworkIntent(motion,template)).toEqual({scope:'$motion'});
  expect(artworkIntent(part,template)).toEqual({scope:'left'});
});

it('does not turn a clarification into permission to edit outside the original request',()=>{
  expect(artworkIntent('只改颜色',template,'改一下')).toEqual({scope:'$colors'});
  expect(artworkIntent('Blue',template,'Only edit the palette')).toEqual({scope:'$colors'});
  expect(artworkIntent('Only change the motion',template,'Only change the colors')).toEqual({readOnly:true});
  expect(artworkIntent('Do not edit',template,'Only edit the palette')).toEqual({readOnly:true});
  expect(artworkIntent('不要改',undefined,'画一片叶子')).toEqual({readOnly:true});
  expect(artworkIntent('只改配色',undefined)).toEqual({});
  expect(artworkIntent('Only edit the part named left-side',template)).toEqual({readOnly:true});
  expect(artworkIntent('Edit only part “right”',template)).toEqual({scope:'right'});
  for(const text of ['Change only the colors and motion','Nur die Farben und die Bewegung ändern','Cambiar la parte left','Update the title','The motion is lonely']){
    expect(artworkIntent(text,template),text).toEqual({});
  }
});

it.each(['openai','google','anthropic','custom','deepseek'])('shares %s credentials, transports v1 data through the Worker and validates streamed work',async provider=>{
  const body={key,provider,...(provider==='anthropic' && {anthropicMaxTokens:64000}),model:provider==='deepseek'?'deepseek-chat':'synthetic-model',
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

it('reassembles a large companion snapshot before forwarding or checking its contents',async()=>{
  const upstream=vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(async()=>new Response('data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}}));
  vi.stubGlobal('fetch',upstream);
  const prefix='{"current":"'.padEnd(writingMessageLimit-1,'x');
  const send=(a:string,b:string)=>writingRoute(request({key,provider:'openai',model:'synthetic',
    messages:[{role:'user',content:a},{role:'user',content:b}]}),{LOCAL_AUTH:'true'});
  expect((await send(prefix.slice(0,-4)+key.slice(0,5),key.slice(5)+'"}'))?.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  const tail='🌱"}';
  expect((await send(prefix,tail))?.status).toBe(200);
  const {messages}=JSON.parse(String(upstream.mock.calls[0][1].body));
  expect(messages.slice(1)).toEqual([{role:'user',content:prefix+tail}]);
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

it('allows one question without opening the work or repair paths',async()=>{
  const ask=assistantInput(brief,template,false);
  expect(ask.canAsk).toBe(true);
  const value={question:'What should grow?'};
  await expect(assistantReply(JSON.stringify(value),undefined,undefined,true)).resolves.toEqual(value);
  const longer={question:'x'.repeat(481)};
  await expect(assistantReply(JSON.stringify(longer),undefined,undefined,true)).resolves.toEqual(longer);
  for(const invalid of [{question:' '},{...value,edits:[]}])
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
  expect((await edit(['parts','0','motion','0','ms'],3333,'$motion')).work).toEqual(motion.work);
  for(const bad of ['00','-1','0.0','1e0','1000',''])await expect(edit(['parts',bad,'motion',0,'ms'],3333,'$motion')).rejects.toThrow();
  expect(motion.work.parts[0].frames).toEqual(template.parts[0].frames);
  const stages=await edit(['stages',1,'at'],.36,'$stages');
  expect(stages.work.stages[1].at).toBe(.36);
  await expect(edit(['colors','leaf'],'#825536','$stages')).rejects.toThrow('scope');
  await expect(edit(['parts',0,'frames',0,'sx'],.42,'$motion')).rejects.toThrow('scope');
  await expect(edit(['parts',0,'id'],'new','$colors')).rejects.toThrow('scope');
});
