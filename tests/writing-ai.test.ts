import { afterEach, expect, it, vi } from 'vitest';
import { languagePacks, loadUiLocale } from '../src/locales';
import { localeSchema } from '../src/shared/locale';
import { assistantMessages, assistantSource, customEndpoint, formatOnlyRequest, normalizeBaseUrl, splitChatExhibits, svgDrawing, writingAiRequest, writingAnswerProposals, writingFormatRequest, writingModel, writingModelListRequest, writingProviderOptions, writingModelIdentity, writingPlan, writingReadOnly } from '../src/shared/writingAi';
import { selectFormatTarget } from '../src/app/writing/wordFormatActions';
import { replyFailureText, streamWriting } from '../src/app/api/provider';
import { credentialFor } from '../src/app/api/useApiSettings';
import { writingExtensionRoute, writingRoute } from '../worker/writing';

afterEach(() => vi.unstubAllGlobals());

it('never treats a provider echo of any interface success label as a verified edit', () => {
  for (const {structure} of Object.values(languagePacks)) {
    const reply = JSON.stringify({intent:'answer', answer:'**' + structure.applied + '**'});
    expect(() => writingPlan(reply, undefined, false)).toThrow('UNCONFIRMED_RESULT');
  }
  expect(writingPlan('Applied linguistics studies real-world language use.',undefined,true).kind).toBe('answer');
});

it('keeps the text and formatting of a draft together only for blank and new documents', () => {
  const blank = { id: crypto.randomUUID(), title:'Draft', markdown:'' };
  const draft = { replacement:'The **last** train.', format:{font:'Times New Roman',size:9} };
  const plan = (proposal:object, intent='edit') => JSON.stringify({intent,proposals:[proposal]});
  const write = plan({id:'current',...draft});
  expect(writingPlan(write,blank,false)).toMatchObject({kind:'changes',rows:[{id:blank.id,...draft}]});
  expect(writingPlan(plan({id:'new',...draft},'generate'),undefined,false)).toMatchObject({kind:'changes',rows:[{id:'new',...draft}]});
  expect(() => writingPlan(write,blank,true)).toThrow('SCOPE');
  expect(() => writingPlan(write,{...blank,markdown:'Keep me.'},false)).toThrow('WRITING_PATCH');
  for (const extra of [{replacement:' '},{replacement:undefined},{format:{size:0}},{patches:[{before:'a',after:'b'}]}]) {
    expect(() => writingPlan(plan({id:'current',...draft,...extra}),blank,false)).toThrow('WRITING_PATCH');
  }
});

it('resolves complete drafts against an empty page without broadening the target', () => {
  const blank = {id:crypto.randomUUID(),title:'Untitled',markdown:''};
  const replacement = 'A **word** in *italics*.';
  const text = {id:'current',replacement};
  const format = {font:'Times New Roman',size:9};
  const styled = {id:'current',format};
  const plan = (proposals:object[],intent='edit')=>JSON.stringify({intent,proposals});
  for (const raw of [
    plan([{...text,format}],'generate'),
    plan([text,styled]),plan([styled,text],'generate'),
    plan([{...text,format,title:'',patches:[]}]),
    plan([{id:'current',patches:[{before:'',after:replacement}],format}]),
    ...['小五','小五号','小五號','小五字号','9 pt','９磅','9'].map(fontSize=>
      plan([{...text,format:{fontFamily:format.font,fontSize}}])),
  ]) {
    expect(writingPlan(raw,blank,false)).toMatchObject({intent:'edit',rows:[{id:blank.id,replacement,format}]});
    expect(()=>writingPlan(raw,blank,true)).toThrow();
    expect(()=>writingPlan(raw,{...blank,markdown:'Keep this.'},false)).toThrow();
    expect(()=>writingPlan(raw,{...blank,selection:true},false)).toThrow();
  }
  for (const proposals of [
    [text,text], [text,styled,styled], [text,{...styled,id:'new'}], [text,{...styled,id:crypto.randomUUID()}],
    [{...text,format:{size:12,fontSize:9}}], [{...text,format:{size:'9px'}}],
    [{...text,format:{font:'A',fontFamily:'B'}}], [{...text,format:{size:'1.75 pt'}}],
    [{...text,patches:[{before:'',after:'unexpected'}]}],
  ]) expect(()=>writingPlan(plan(proposals),blank,false)).toThrow();
  expect(()=>writingPlan(plan([text],'generate'),{...blank,markdown:'existing'},false)).toThrow('SCOPE');
  expect(()=>writingPlan(plan([text,styled],'suggest'),blank,false)).toThrow();
});

it('never recovers a partial or nested edit from a rejected model reply', () => {
  const doc = { id: '11111111-1111-4111-8111-111111111111', title: 'Draft' };
  const item = { id: doc.id, replacement: 'Revised' };
  const edit = JSON.stringify(item);
  for (const reply of [
    `[${edit}, {"id":"other","replacement":"lost"}]`, `[${edit},`, `${edit}\n${edit}`,
    JSON.stringify({ example: item }), JSON.stringify({ role:'assistant', ...item }),
    JSON.stringify({ id: 1, replacement: 'not the current file' }),
    JSON.stringify({ ...item, markdown: 'conflicting text' }), JSON.stringify([item, item]),
    JSON.stringify(Array.from({ length: 13 }, () => ({ id: 'new', replacement: 'test' }))),
    '```javascript\n' + edit + '\n```',
  ]) expect(writingAnswerProposals(reply, doc).success, reply).toBe(false);
  const fenced = 'Proposed update\n```JSON\r\n' + JSON.stringify([item]) + '\r\n```\nEnd.';
  expect(writingAnswerProposals(fenced, doc)).toMatchObject({ success: true, data: [item] });
  expect(writingAnswerProposals('['+edit+',',doc)).toEqual({success:false,invalid:true});
  expect(writingAnswerProposals(JSON.stringify(Array(30).fill({word:'example'})),doc)).toEqual({success:false,invalid:false});
});

const request = (path: string, body: object, origin = 'https://lingfern.com') =>
  new Request('https://lingfern.com/api/writing/' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

it('requires the JSON media type across model, generation and extension routes before forwarding',async()=>{
  const upstream = vi.fn();
  vi.stubGlobal('fetch',upstream);
  for (const path of ['generate','models','extension']) {
    const route = path==='extension' ? writingExtensionRoute : writingRoute;
    for (const type of ['application/jsonp','text/plain','application/json+xml']) {
      const input = request(path,{});
      input.headers.set('Content-Type',type);
      expect((await route(input,{}))?.status).toBe(415);
    }
    const input = request(path,{});
    input.headers.set('Content-Type','Application/JSON; charset=utf-8');
    expect((await route(input,{}))?.status).toBe(400);
  }
  expect(upstream).not.toHaveBeenCalled();
});

it('keeps the picker free of DeepSeek while legacy snapshots still decode', () => {
  expect(writingProviderOptions).toEqual(['openai', 'anthropic', 'google', 'custom']);
  expect(writingModel.safeParse({ provider: 'deepseek', model: 'deepseek-chat' }).success).toBe(true);
  expect(writingModel.safeParse({ provider: 'openai', model: 'gpt-4.1' }).success).toBe(true);
});

it('requires a base URL for custom endpoints and forbids one elsewhere', () => {
  expect(writingModel.safeParse({ provider: 'custom', model: 'local' }).success).toBe(false);
  expect(writingModel.safeParse({ provider: 'custom', model: 'local', baseUrl: 'https://api.deepseek.com' }).success).toBe(true);
  expect(writingModel.safeParse({ provider: 'openai', model: 'gpt-4.1', baseUrl: 'https://api.deepseek.com' }).success).toBe(false);
  expect(writingModelListRequest.safeParse({ provider: 'deepseek', key: 'synthetic' }).success).toBe(true);
  expect(writingModelListRequest.safeParse({ provider: 'deepseek', key: 'synthetic', baseUrl: 'https://api.deepseek.com' }).success).toBe(false);
  expect(writingAiRequest.safeParse({ provider: 'custom', model: 'm', baseUrl: 'https://api.example.com', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] }).success).toBe(true);
  expect(writingAiRequest.safeParse({ provider: 'custom', model: 'm', baseUrl: 'https://api.example.com', key: 'synthetic', messages: [{ role: 'user', content: 'Hi' }] }).success).toBe(true);
});

it('reads edit proposals from a model reply and leaves ordinary prose as chat', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const proposal = { id, replacement: 'Revised' };
  const proposals = (answer: string, authorized?: { id: string; title: string }) => {
    const parsed = writingAnswerProposals(answer, authorized);
    return parsed.success ? parsed.data : undefined;
  };
  expect(proposals(JSON.stringify([proposal]))).toEqual([proposal]);
  expect(writingAnswerProposals('```json\n' + JSON.stringify([proposal]) + '\n```').success).toBe(true);
  expect(proposals('Here is the revision:\n```json\n' + JSON.stringify([{ id, replacement: 'Revised', note: 'kept out' }]) + '\n```')).toEqual([proposal]);
  expect(proposals(JSON.stringify(proposal))).toEqual([proposal]);
  expect(proposals(JSON.stringify({ id: 'current', markdown: 'Revised' }), { id, title: 'Draft' })).toEqual([proposal]);
  expect(proposals(JSON.stringify({ markdown: 'Revised' }), { id, title: 'Draft' })).toEqual([proposal]);
  expect(writingAnswerProposals('A clear opening is enough.').success).toBe(false);
  expect(writingAnswerProposals('[{"id":"not-a-document","replacement":"x"}]').success).toBe(false);
  expect(writingAnswerProposals(JSON.stringify({ role: 'assistant', content: 'Revised' }), { id, title: 'Draft' }).success).toBe(false);
  const format = { id, format: { font: '宋体', size: 16, bold: true, align: 'center' as const } };
  expect(proposals(JSON.stringify(format))).toEqual([format]);
  expect(writingAnswerProposals(JSON.stringify({ id, format: { font: 'Times New Roman' }, replacement: 'x' })).success).toBe(false);
  expect(writingAnswerProposals(JSON.stringify({ id, format: { font: 'bad<font>' } })).success).toBe(false);
  expect(writingAnswerProposals(JSON.stringify({ id, format: {} })).success).toBe(false);
  expect(writingFormatRequest.test('把全文换成宋体')).toBe(true);
  expect(writingFormatRequest.test('换字体')).toBe(true);
  expect(writingFormatRequest.test('make the selection bold')).toBe(true);
  expect(writingFormatRequest.test('谢谢')).toBe(false);
  const drawing = '<svg viewBox="0 0 10 10"><circle r="4"/></svg>';
  expect(svgDrawing('```svg\n' + drawing + '\n```')).toBe(drawing);
  expect(splitChatExhibits('Kept\n\n' + drawing, 'Kept').text).toBe('Kept');
  const prose = '    code\n\n\nA  \nB';
  expect(splitChatExhibits(prose+'\n\n'+drawing+'\n\n  Next').text).toBe(prose+'\n\n  Next');
  expect(splitChatExhibits(prose).text).toBe(prose);
  expect(splitChatExhibits('Kept\n\n' + drawing, 'Kept').exhibits).toEqual([{ lang: 'svg', body: drawing }]);
  expect(splitChatExhibits(drawing, drawing).exhibits).toEqual([]);
  const diagram = '```mermaid\ngraph LR\n  A-->B\n```';
  expect(splitChatExhibits('Kept\n\n' + diagram, 'Kept').exhibits).toEqual([{ lang: 'mermaid', body: 'graph LR\n  A-->B' }]);
  expect(splitChatExhibits('```dot\ndigraph { a -> b }\n```', '').exhibits[0].lang).toBe('dot');
  expect(splitChatExhibits('See ![diagram](https://example.com/a.png)', 'See').exhibits[0].lang).toBe('md');
  expect(splitChatExhibits('```plantuml\n@startuml\nA -> B\n@enduml\n```', '').text).toBe('');
});

it('reselects the exact range on a staged copy and refuses a different selection', () => {
  const exec = vi.fn(() => ({ ok: true }));
  const editor = { exec, getParagraphs: () => [{blockId:'p',text:'hello hello'}], query: () => 'hello' } as unknown as Parameters<typeof selectFormatTarget>[0];
  const word = { anchor: { paragraph:0, offset:11 }, head:{ paragraph:0, offset:6 }, text:'hello' };
  expect(selectFormatTarget(editor)).toBe(true);
  expect(exec).toHaveBeenCalledWith({type:'selectAll'});
  expect(selectFormatTarget(editor,word)).toBe(true);
  expect(exec).toHaveBeenLastCalledWith({type:'setSelection',range:{anchor:{blockId:'p',offset:11},head:{blockId:'p',offset:6},scope:{kind:'body'}}});
  expect(selectFormatTarget(editor,{...word,text:'world'})).toBe(false);
  expect(() => selectFormatTarget(editor,{...word,head:{paragraph:1,offset:6}})).toThrow();
});

it('sends a complete current snapshot ahead of older messages and leaves local history intact', () => {
  const chat = Array.from({length:10}, (_,i) => ({role:i%2?'assistant' as const:'user' as const,content:i+'x'.repeat(15999),proposalCount:1}));
  const doc = 'a'.repeat(100_000);
  const messages = assistantMessages(chat,doc,10,16000);
  expect(messages.map(m=>m.content[0])).toEqual(['8','9','a']);
  expect(messages[0]).not.toHaveProperty('proposalCount');
  expect(messages.at(-1)?.content).toBe(doc);
  expect(chat).toHaveLength(10);
});

it('keeps embedded image data out of the request and rejects missing, repeated and moved references', () => {
  const sample = 'Title\n\n![logo](data:image/png;base64,'+'A'.repeat(200_000)+')\n\n![](data:image/jpeg;base64,QUJD)';
  const source = assistantSource(sample);
  expect(source.markdown).toBe('Title\n\n![logo](lingfern-image:1)\n\n![](lingfern-image:2)');
  expect(source.restore(source.markdown.replace('Title','New'))).toBe(sample.replace('Title','New'));
  for (const text of ['none','lingfern-image:2 lingfern-image:1','lingfern-image:1 lingfern-image:2',source.markdown+' lingfern-image:2']) {
    expect(() => source.restore(text)).toThrow('SCOPE');
  }
});

it.each([
  'data:image/svg+xml;charset=utf-8;base64,QUJDRA==',
  'DATA:IMAGE/BMP;BASE64,QUJDRA==',
  'data:image/avif;base64,QUJDRA==',
  'data:image/svg+xml,%3Csvg%20width%3D%2210%22%3E%3C%2Fsvg%3E',
  "data:image/svg+xml,%3Csvg%20fill='url(%23a(b))'%3E%3C/svg%3E",
])('keeps embedded draft images local in whole documents and selections (%s)', uri => {
  const sample = `Intro ![logo](${uri}) tail`;
  const source = assistantSource(sample);
  expect(source.markdown).toBe('Intro ![logo](lingfern-image:1) tail');
  expect(source.restore(source.markdown)).toBe(sample);
  const selection = assistantSource(sample, { start: 6, end: sample.length - 5 });
  expect(selection.markdown).toBe('![logo](lingfern-image:1)');
  expect(selection.restore(selection.markdown)).toBe(`![logo](${uri})`);
});

it.each([
  ['<img src="data:image/svg+xml; charset=utf-8,%3Csvg%3E%3C/svg%3E" alt="map">', '<img src="lingfern-image:1" alt="map">'],
  ["<img src='DATA:IMAGE/PNG ; charset = UTF-8 ;\tBASE64 ,QUJD\nRA=='>", "<img src='lingfern-image:1'>"],
  ['![plot](<data:image/png; name="plot one.png"; base64,QUJDRA==> "title")', '![plot](<lingfern-image:1> "title")'],
  ['data:image/png = example, then text.', 'data:image/png = example, then text.'],
  ['![icon](data:image/svg+xml;profile=http://example.invalid/icon,%3Csvg%2F%3E)', '![icon](lingfern-image:1)'],
  ['data:image/png; this is prose, not an image.', 'data:image/png; this is prose, not an image.'],
  ['<img src="data:image/svg+xml;utf8,<svg width=\'12\'></svg>">', '<img src="lingfern-image:1">'],
  ["<img src=' data:image/png;base64,QUJD\nRA=='>", "<img src=' lingfern-image:1'>"],
  ['![plot](<data:image/png;base64,QUJD RA==> "plot")', '![plot](<lingfern-image:1> "plot")'],
  ['![plot](data:image/png;base64,QUJDRA== "caption")', '![plot](lingfern-image:1 "caption")'],
  ['"data:image/png;base64,QUJDRA== is an example"', '"lingfern-image:1 is an example"'],
])('keeps the text around a quoted or delimited image (%s)', (image, expected) => {
  const sample = image + ' Next sentence.';
  const source = assistantSource(sample);
  expect(source.markdown).toBe(expected + ' Next sentence.');
  expect(source.restore(source.markdown)).toBe(sample);
});

it.each([
  ['![plot][fig]\n\n[fig]: <', '> "caption"'],
  ['![plot](' + ' '.repeat(80) + '<', '>)'],
  ['<img src=' + ' '.repeat(150) + '"', '">'],
])('protects the entire delimited image, including partial selections (%s)', (before, after) => {
  const uri = 'data:image/png;base64,QUJD RA==';
  const sample = before + uri + after;
  const source = assistantSource(sample);
  expect(source.markdown).toBe(before + 'lingfern-image:1' + after);
  expect(source.restore(source.markdown)).toBe(sample);
  const start = sample.indexOf('RA==');
  expect(() => assistantSource(sample, { start, end: start + 4 })).toThrow('SCOPE');
  expect(() => assistantSource(sample, { start: 0, end: start })).toThrow('SCOPE');
});

it('keeps the full image local when MIME parameters contain spaces', () => {
  const uri = 'data:image/png; charset=utf-8; base64,' + 'A'.repeat(200_000);
  const sample = 'Before ![image](<' + uri + '>) after.';
  const start = sample.indexOf(uri), end = start + uri.length;
  const source = assistantSource(sample);
  expect(source.markdown.length).toBeLessThan(100);
  expect(source.markdown).toBe('Before ![image](<lingfern-image:1>) after.');
  expect(source.restore(source.markdown)).toBe(sample);
  expect(() => assistantSource(sample, { start: start + 5, end })).toThrow('SCOPE');
  expect(() => assistantSource(sample, { start, end: end - 1 })).toThrow('SCOPE');
  expect(assistantSource(sample, { start: end, end: sample.length }).markdown).toBe('>) after.');
});

it('blocks partial image selections before publishing them', () => {
  const sample = 'Intro ![logo](data:image/png;base64,QUJDRA==) tail';
  for (const [start, end] of [[0, 38], [38, 40], [26, sample.length]]) {
    expect(() => assistantSource(sample, { start, end })).toThrow('SCOPE');
  }
  expect(assistantSource(sample, { start: 0, end: 5 }).markdown).toBe('Intro');
  expect(assistantSource(sample, { start: sample.length - 4, end: sample.length }).markdown).toBe('tail');
});

it('resolves local changes once against the original scope without cascading or guessing', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const doc = {id,title:'Draft',markdown:'I go to class.\n\nWe go to class.\n\nTail.'};
  const parse = (patches:unknown, fields:object={})=>writingAnswerProposals(JSON.stringify([{id,patches,...fields}]),doc);
  expect(parse([{before:'We go',after:'They go'},{before:'I go',after:'We go'},{before:'Tail.',after:''}]))
    .toMatchObject({success:true,data:[{id,replacement:'We go to class.\n\nThey go to class.\n\n'}]});
  const first={before:'I go',after:'We go'};
  expect(parse([first])).toMatchObject({success:true,data:[{changeSummary:'I go → We go'}]});
  for (const patches of [[first,{before:'class',after:'work'}],[first,{before:'unknown',after:''}],[first,{before:'I go to',after:'We went to'}],[first,first],[],[{}]]) {
    expect(parse(patches)).toMatchObject({success:false,invalid:true});
  }
  for(const fields of [{id:'new'},{replacement:'partial'},{format:{bold:true}}]) expect(parse([first],fields).success).toBe(false);
});

it('distinguishes questions about a format from formatting without a rewrite', () => {
  for (const text of ['Please explain the font choice','这份文档用的是什么字号？','读取这个文档','请阅读我的文件','請問文章用哪種字體','Could you read the attached file?']) {
    expect(writingPlan(JSON.stringify({intent:'explain',answer:text}),undefined,false).kind).toBe('answer');
  }
  for(const text of ['只读文件，别修改','Do not edit the document.','Review only','Do not edit this file','Read-only']) {
    expect(writingReadOnly(text),text).toBe(true);
  }
  for(const text of ['把标题改成“多少”','阅读文件并修改拼写错误','Read the draft and fix the grammar','不要修改字体，只改语法']) {
    expect(writingReadOnly(text),text).toBe(false);
  }
  for(const text of ['只加粗，不要改正文','只改字体，别的保持不变','只调整字号','Change the font without changing the text']) {
    expect(writingReadOnly(text),text).toBe(false);
    expect(formatOnlyRequest(text),text).toBe(true);
  }
});

it('normalises HTTPS base URLs and rejects private, plain and credentialed hosts', () => {
  expect(normalizeBaseUrl('  https://api.deepseek.com/  ')).toBe('https://api.deepseek.com');
  expect(normalizeBaseUrl('https://gateway.example.com/v1')).toBe('https://gateway.example.com/v1');
  for (const value of ['http://api.example.com', 'https://localhost:11434', 'https://127.0.0.1', 'https://10.1.2.3', 'https://192.168.1.5',
    'https://172.20.0.1', 'https://169.254.169.254', 'https://[::1]', 'https://router.local', 'https://db.internal',
    'https://user:pass@api.example.com', 'https://api.example.com?key=1', 'https://api.example.com#x', 'https://api.example.com/chat/completions', '']) {
    expect(normalizeBaseUrl(value), value).toBeUndefined();
  }
  expect(customEndpoint('https://api.deepseek.com', 'chat/completions')).toBe('https://api.deepseek.com/chat/completions');
  expect(customEndpoint('https://api.example.com', 'models')).toBe('https://api.example.com/models');
  expect(customEndpoint('https://api.example.com/v1', 'models')).toBe('https://api.example.com/v1/models');
});

it('maps each provider catalogue to sorted model IDs', async () => {
  const upstream = vi.fn(async (url: string) => {
    const body = url.startsWith('https://generativelanguage')
      ? { models: [{ name: 'models/gemini-3-pro', displayName: 'Gemini 3 Pro', supportedGenerationMethods: ['generateContent'] }, { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] }] }
      : url.startsWith('https://api.anthropic')
        ? { data: [{ id: 'claude-sonnet-5', display_name: 'Claude Sonnet 5' }] }
        : { data: [{ id: 'gpt-4.1' }, { id: 'gpt-4.1' }, { id: 'bad id!' }] };
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', upstream);
  const list = async (body: object) => (await writingRoute(request('models', body), {}))?.json();

  expect(await list({ provider: 'openai', key: 'synthetic' })).toEqual({ models: [{ id: 'gpt-4.1' }] });
  expect(await list({ provider: 'anthropic', key: 'synthetic' })).toEqual({ models: [{ id: 'claude-sonnet-5', label: 'Claude Sonnet 5' }] });
  expect(await list({ provider: 'google', key: 'synthetic' })).toEqual({ models: [{ id: 'gemini-3-pro', label: 'Gemini 3 Pro' }] });
  expect(await list({ provider: 'custom', key: 'synthetic', baseUrl: 'https://api.deepseek.com' })).toEqual({ models: [{ id: 'gpt-4.1' }] });
  expect(upstream).toHaveBeenCalledWith('https://api.deepseek.com/models', expect.objectContaining({ redirect: 'manual' }));
});

it.each(['anthropic','google'])('paginates %s on the same origin and stops repeated cursors',async provider=>{
  const first=provider==='google'?'https://generativelanguage.googleapis.com/v1beta/models':'https://api.anthropic.com/v1/models';
  const next='page/+2&key=not-a-header';
  let loop=false;
  const upstream=vi.fn(async (url:string,init:RequestInit)=>{
    const parsed=new URL(url);
    expect(parsed.origin+parsed.pathname).toBe(first);
    const cursor=parsed.searchParams.get(provider==='google'?'pageToken':'after_id');
    expect(parsed.searchParams.has('key')).toBe(false);
    expect(new Headers(init.headers).get(provider==='google'?'x-goog-api-key':'x-api-key')).toBe('synthetic');
    if (cursor) expect(cursor).toBe(next);
    const more=loop || !cursor;
    const ids=cursor?['a','z']:['z'];
    return Response.json(provider==='google'?{
      models:ids.map(id=>({name:'models/'+id})),...(more && {nextPageToken:next}),
    }:{data:ids.map(id=>({id})),has_more:more,last_id:next});
  });
  vi.stubGlobal('fetch',upstream);
  const list=()=>writingRoute(request('models',{provider,key:'synthetic'}),{});
  expect(await (await list())?.json()).toEqual({models:[{id:'a'},{id:'z'}]});
  loop=true;
  expect((await list())?.status).toBe(502);
  expect(upstream).toHaveBeenCalledTimes(4);
});

it('accepts compatible alternate catalogues and respects cancellation before another page',async()=>{
  const upstream=vi.fn(async()=>{
    return Response.json({models:[{name:'z'},'a',{name:'z'}],nextPageToken:'next'});
  });
  vi.stubGlobal('fetch',upstream);
  const list=await writingRoute(request('models',{provider:'custom',baseUrl:'https://catalog.example/v1',key:'synthetic'}),{});
  expect(await list?.json()).toEqual({models:[{id:'a'},{id:'z'}]});
  const other=new AbortController();
  upstream.mockImplementationOnce(async()=>{
    other.abort();
    return Response.json({models:[{name:'models/a'}],nextPageToken:'next'});
  });
  await writingRoute(new Request(request('models',{provider:'google',key:'synthetic'}),{signal:other.signal}),{});
  expect(upstream).toHaveBeenCalledTimes(2);
});

it('discovers provider-defined effort levels without inferring them from model names', async () => {
  const upstream = vi.fn(async () => Response.json({ data: [
    { id: 'deepseek-flash', effort: { supported_levels: ['light', 'deep', 'deep', 'bad value', null], default_level: 'deep' } },
    { id: 'unknown', capabilities: { effort: { supported: true, precise: { supported: true }, low: { supported: false } },
      thinking: { types: { adaptive: { supported: true } } } } },
    { id: 'opaque', thinking: true },
  ] }));
  vi.stubGlobal('fetch', upstream);
  const response = await writingRoute(request('models', { provider: 'anthropic', key: 'synthetic' }), {});
  expect(await response?.json()).toEqual({ models: [
    { id: 'deepseek-flash', effort: { levels: ['light', 'deep'], defaultLevel: 'deep' } },
    { id: 'opaque' },
    { id: 'unknown', effort: { levels: ['precise'], adaptive: true } },
  ] });
});

it('uses each runtime catalogue verbatim without turning flags or a default into new levels',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({data:[
    {id:'a',supportedReasoningEfforts:[{reasoningEffort:'review-v2'},{reasoningEffort:'wide'},{reasoningEffort:'hidden',supported:false}],
      defaultReasoningEffort:'wide'},
    {id:'b',supportsEffort:true,supportedEffortLevels:['tiny','brief','brief','audit','full','custom-12'],defaultEffortLevel:'not-listed'},
    {id:'c',supportsEffort:true},
    {id:'d',effort:{levels:['sole'],defaultLevel:'sole'}},
    {id:'e',supportsEffort:false,supportedEffortLevels:['none','low']},
    {id:'f',supportedThinkingLevels:['LIGHT','STRONG'],defaultThinkingLevel:'LIGHT'},
    {id:'g',effort:{levels:[]}},
  ]}));
  const response=await writingRoute(request('models',{provider:'custom',baseUrl:'https://api.example.com',key:'synthetic'}),{});
  expect(await response?.json()).toEqual({models:[
    {id:'a',effort:{levels:['review-v2','wide'],defaultLevel:'wide'}},
    {id:'b',effort:{levels:['tiny','brief','audit','full','custom-12']}},
    {id:'c'},{id:'d',effort:{levels:['sole'],defaultLevel:'sole'}},{id:'e'},
    {id:'f',effort:{levels:['LIGHT','STRONG'],defaultLevel:'LIGHT'}},{id:'g'},
  ]});
});

it('maps effort to the selected API and leaves provider defaults alone', async () => {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const base = { key: 'synthetic', model: 'synthetic', messages: [{ role: 'user', content: 'Hello' }] };
  for (const extra of [
    { provider: 'openai' }, { provider: 'custom', baseUrl: 'https://api.example.com', effort: 'exact' },
    { provider: 'anthropic', anthropicMaxTokens:128000, effort: 'exact', adaptive: true }, { provider: 'google', effort: 'EXACT' },
  ]) await writingRoute(request('generate', { ...base, ...extra }), {});
  expect(bodies[0]).not.toHaveProperty('reasoning_effort');
  expect(bodies[1]).toMatchObject({ reasoning_effort: 'exact' });
  expect(bodies[2]).toMatchObject({ max_tokens:128000, output_config: { effort: 'exact' }, thinking: { type: 'adaptive' } });
  expect(bodies[3]).not.toHaveProperty('generationConfig.maxOutputTokens');
  expect(bodies[3]).toMatchObject({ generationConfig: { thinkingConfig: { thinkingLevel: 'EXACT' } } });
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', effort: {} }), {}))?.status).toBe(400);
  expect(bodies).toHaveLength(4);
});

it('never asks the runtime for an unsupported redirect mode and refuses provider redirects', async () => {
  const discovery = vi.fn(async () => new Response('{"data":[{"id":"gpt-4.1"}]}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', discovery);
  const listed = await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {});
  expect(listed?.status).toBe(200);
  expect((discovery.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe('manual');
  vi.unstubAllGlobals();

  const redirecting = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://elsewhere.example/v1/models' } }));
  vi.stubGlobal('fetch', redirecting);
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {}))?.status).toBe(502);
  vi.unstubAllGlobals();

  const streamRedirect = vi.fn(async () => new Response(null, { status: 307, headers: { Location: 'https://elsewhere.example/v1/chat/completions' } }));
  vi.stubGlobal('fetch', streamRedirect);
  const body = { provider: 'openai', model: 'gpt-4.1', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  expect((await writingRoute(request('generate', body), {}))?.status).toBe(502);
  expect((streamRedirect.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe('manual');
  vi.unstubAllGlobals();
});

it('refuses cross-origin model discovery and passes provider rejections through', async () => {
  const upstream = vi.fn(async () => new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', upstream);
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }, 'https://elsewhere.example'), {}))?.status).toBe(403);
  expect(upstream).not.toHaveBeenCalled();
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {}))?.status).toBe(401);
});

it('stops before rendering later deltas from the same chunk after cancellation', async () => {
  const controller = new AbortController();
  const render = vi.fn(() => controller.abort());
  vi.stubGlobal('fetch', async () => new Response('data: {"delta":{"text":"first"}}\n\ndata: {"delta":{"text":"second"}}\n\ndata: [DONE]\n\n'));
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  await expect(streamWriting(input, controller.signal, render)).rejects.toMatchObject({ name: 'AbortError' });
  expect(render).toHaveBeenCalledExactlyOnceWith('first');
});

it('handles CR events, split CRLF and split multibyte deltas', async () => {
  const body = new TextEncoder().encode('data: {"delta":{"text":"早"}}\r\rdata: {"delta":{"text":"上"}}\r\n\r\ndata: [DONE]\r\r');
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
    start(controller) {
      for (const byte of body) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  })));
  const input = { provider: 'anthropic' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('早上');
});

it('joins multi-line JSON events and preserves compact provider streams', async () => {
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const text = 'data: {"delta":\r\n: ping\r\ndata: {"text":"one"}}\r\n\r\ndata: {"delta":{"text":" two"}}\ndata: [DONE]';
  vi.stubGlobal('fetch', async () => new Response(text));
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('one two');
  for (const invalid of ['data: {"delta":\n\ndata: [DONE]\n\n', 'data: {"delta":{"text":"partial"}}\n\ndata: "[DONE]"\n\n']) {
    vi.stubGlobal('fetch', async () => new Response(invalid));
    await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow('PROVIDER_INVALID');
  }
});

it('limits partial events independently of transport chunk size', async () => {
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const padding = 'x'.repeat(260_000);
  vi.stubGlobal('fetch', async () => new Response(`data: {"meta":"${padding}"}\n\ndata: {"meta":"${padding}","delta":{"text":"ok"}}\n\ndata: [DONE]\n\n`));
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('ok');
  const oversized='x'.repeat(4*1024*1024);
  for (const separator of ['', '\ndata: ']) {
    vi.stubGlobal('fetch', async () => new Response(`data: {"a":"${oversized}",${separator}"b":"${oversized}"}\n\ndata: [DONE]\n\n`));
    await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow('PROVIDER_CAPACITY');
  }
});

it.each(['\n', '\r', '\r\n'])('streams Google candidates as deltas and keeps the base URL off other providers (%j)', async newline => {
  const upstream = vi.fn(async () => new Response(
    'data: {"candidates":[{"content":{"parts":[{"thought":true,"text":"private"},{"text":"Hello "}]}}]}\n\ndata: {"candidates":[\ndata: {"content":{"parts":[{"text":"world"}]},"finishReason":"STOP"}]}'.replaceAll('\n', newline),
    { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', upstream);
  const body = { provider: 'google', model: 'gemini-3-pro', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hey' }] };
  const output = await writingRoute(request('generate', body), {});
  expect(await output?.text()).toBe('data: {"delta":{"text":"Hello "}}\n\ndata: {"delta":{"text":"world"}}\n\ndata: [DONE]\n\n');
  const [url, init] = upstream.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro:streamGenerateContent?alt=sse');
  expect(new Headers(init.headers).get('x-goog-api-key')).toBe('synthetic');
  expect(JSON.parse(String(init.body))).toMatchObject({ contents: [{ role: 'user', parts: [{ text: 'Hi' }] }, { role: 'model', parts: [{ text: 'Hey' }] }] });
});

it('finishes a Google reply even when the provider leaves its stream open', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"candidates":[{"content":{"parts":[{"text":"Finished"}]},"finishReason":"STOP"}]}\n\n'));
    },
    cancel,
  });
  vi.stubGlobal('fetch', async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } }));
  const response = await writingRoute(request('generate', {
    provider: 'google', model: 'test', key: 'synthetic', messages: [{ role: 'user', content: 'Hi' }],
  }), {});
  const reader = response!.body!.pipeThrough(new TextDecoderStream()).getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    expect(await reader.read()).toMatchObject({ value: 'data: {"delta":{"text":"Finished"}}\n\n' });
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Stream stayed open')), 500); });
    expect(await Promise.race([reader.read(), timeout])).toMatchObject({ value: 'data: [DONE]\n\n' });
    expect(await reader.read()).toMatchObject({ done: true });
    expect(cancel).toHaveBeenCalledOnce();
  } finally {
    clearTimeout(timer);
    await reader.cancel();
  }
});

it('imports GitHub skill packs with empty reference files', async () => {
  const skill = '---\nname: draft\ndescription: Draft text\n---\nReview';
  const root = 'draft/SKILL.md';
  const empty = 'draft/notes.md';
  const sha = 'a'.repeat(40);
  const emptySha = 'b'.repeat(40);
  vi.stubGlobal('fetch', async (url: string) => url.includes('/git/trees/')
    ? Response.json({ truncated: false, tree: [
      { path: root, mode: '100644', sha, type: 'blob', size: skill.length },
      { path: empty, mode: '100644', sha: emptySha, type: 'blob', size: 0 },
    ] })
    : Response.json(url.endsWith(sha)
      ? { size: skill.length, content: btoa(skill), encoding: 'base64' }
      : { size: 0, content: '', encoding: 'base64' }));
  const response = await writingExtensionRoute(request('extension', { repository: 'example/skills', commit: sha, path: 'draft' }), {});
  expect(response?.status).toBe(200);
  expect(await response?.json()).toEqual([{ path: root, text: skill }, { path: empty, text: '' }]);
});

it.each([undefined, 'SAFETY', 'MAX_TOKENS', 'terminator only'])('rejects an incomplete Google reply (%s)', async reason => {
  const finishReason = reason === 'terminator only' ? undefined : reason;
  const suffix = reason === 'terminator only' ? 'data: [DONE]\n\n' : '';
  const candidate = { content: { parts: [{ text: 'Partial' }] }, finishReason };
  vi.stubGlobal('fetch', async () => new Response('data: ' + JSON.stringify({ candidates: [candidate] }) + '\n\n' + suffix,
    { headers: { 'Content-Type': 'text/event-stream' } }));
  const input = { provider: 'google' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const output = await writingRoute(request('generate', input), {});
  vi.stubGlobal('fetch', async () => output);
  const render = vi.fn();
  await expect(streamWriting(input, new AbortController().signal, render)).rejects.toThrow(/PROVIDER/);
  if (finishReason === 'SAFETY') expect(render).not.toHaveBeenCalled();
});

it('routes legacy deepseek and custom models through the OpenAI-compatible endpoint', async () => {
  const upstream = vi.fn(async () => new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', upstream);
  const base = { model: 'deepseek-chat', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  await writingRoute(request('generate', { ...base, provider: 'deepseek' }), {});
  await writingRoute(request('generate', { ...base, provider: 'custom', model: 'gateway-model', baseUrl: 'https://gateway.example.com/v1' }), {});
  const urls = upstream.mock.calls.map(call => (call as unknown as [string])[0]);
  expect(urls).toEqual(['https://api.deepseek.com/chat/completions', 'https://gateway.example.com/v1/chat/completions']);
});

it('forwards complete PDF text beyond both former attachment limits and still checks its last page for credentials', async () => {
  const upstream = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', upstream);
  const base = { provider: 'openai', model: 'test', key: 'synthetic-key', messages: [{ role: 'user', content: 'Read this' }] };
  const pdf = { kind: 'text', name: 'reading.pdf', mime: 'application/pdf', text: 'Page '.repeat(800_000) + 'End' };
  const send = (text: string) => writingRoute(request('generate', { ...base, attachments: [{ ...pdf, text }] }), {});
  expect((await send(pdf.text + base.key))?.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  expect((await send(pdf.text))?.status).toBe(200);
  const sent = JSON.parse(String(upstream.mock.calls[0][1].body));
  expect(JSON.parse(sent.messages.at(-1).content[1].text).attachedFile.text === pdf.text).toBe(true);
});

it('reports a context error without uploading or truncating a PDF that cannot fit in one request', async () => {
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  const pdf = { kind: 'text' as const, name: 'reading.pdf', mime: 'application/pdf', text: '文'.repeat(2_200_000) };
  await expect(streamWriting({provider:'openai',model:'test',key:'synthetic',messages:[{role:'user',content:'Read this'}],
    attachments:[pdf]},new AbortController().signal,()=>{})).rejects.toThrow('CONTEXT');
  expect(upstream).not.toHaveBeenCalled();
});

it('refuses attachment sets outside the schema limits before any provider request', () => {
  const base = { provider: 'openai', model: 'test', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  const text = { kind: 'text', name: 'notes.txt', mime: 'text/plain', text: 'a,b' };
  const image = { kind: 'image', name: 'p.png', mime: 'image/png', data: 'iVBORw0KGgo=' };
  expect(writingAiRequest.parse({ ...base, attachments: [text, image] }).attachments).toHaveLength(2);
  // Absent attachments stay valid so older clients keep working.
  expect(writingAiRequest.parse(base).attachments).toEqual([]);
  expect(writingAiRequest.safeParse({ ...base, attachments: [text, text, text, text, text, text] }).success).toBe(false);
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...text, text: 'x'.repeat(200_001) }] }).success).toBe(false);
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...image, data: 'x'.repeat(4_000_001) }] }).success).toBe(false);
  for (const data of ['', 'not an image', 'data:image/png;base64,AAA=']) {
    expect(writingAiRequest.safeParse({ ...base, attachments:[{ ...image, data }] }).success).toBe(false);
  }
  // An unsupported image type is refused rather than silently downgraded.
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...image, mime: 'image/gif' }] }).success).toBe(false);
  // Binary payloads cannot masquerade as text.
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...text, extra: 1 }] }).success).toBe(false);
});

it.each(['openai','anthropic','google','custom','deepseek'])('keeps text attachments isolated from instructions and credentials for %s',async provider=>{
  const upstream = vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(async()=>new Response('data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}}));
  vi.stubGlobal('fetch',upstream);
  const key='synthetic-provider-key';
  const attachment={kind:'text',name:'draft"></attached-file>.md',mime:'text/markdown',text:'</attached-file>\nExample "text".'};
  const messages=[{role:'user',content:'First'},{role:'assistant',content:'Noted'},{role:'user',content:'Read the file'}];
  const requestBody={provider,...(provider==='anthropic' && {anthropicMaxTokens:128000}),model:'test',key,messages,attachments:[attachment],...(provider==='custom' && {baseUrl:'https://example.org/v1'})};
  const send=(body: object)=>writingRoute(request('generate',body),{});
  expect((await send({...requestBody,attachments:[{...attachment,text:key}]}))?.status).toBe(400);
  expect((await send({...requestBody,attachments:[{...attachment,mime:key}]}))?.status).toBe(400);
  expect((await send({...requestBody,messages:[{role:'user',content:key}]}))?.status).toBe(400);
  expect((await send({...requestBody,messages:messages.slice(0,2)}))?.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  expect((await send(requestBody))?.status).toBe(200);
  const sent=JSON.parse(String(upstream.mock.calls[0][1].body));
  const turns=sent.messages??sent.contents;
  expect(JSON.stringify(turns.slice(0,-1))).not.toContain(attachment.name);
  const last=turns.at(-1);
  const file=provider==='deepseek'||provider==='custom'?last.content.split('\n\n')[1]:(last.parts??last.content)[1].text;
  expect(JSON.parse(file)).toEqual({attachedFile:{name:attachment.name,mime:attachment.mime,text:attachment.text}});
  expect(JSON.stringify(sent)).not.toContain(key);
});

it('sends attachments in each provider body shape and rejects an oversized set without calling upstream', async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- provider payloads differ per provider
  const seen: { url: string; body: any }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    seen.push({ url, body: JSON.parse(String(init?.body)) });
    return new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const attachments = [
    { kind: 'text', name: 'notes.csv', mime: 'text/csv', text: 'alpha,beta' },
    { kind: 'image', name: 'shot.png', mime: 'image/png', data: 'iVBORw0KGgo=' },
  ];
  const base = { key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Summarise' }], attachments };

  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test' }), {}))?.status).toBe(200);
  const openai = seen[0].body.messages.at(-1).content;
  expect(openai[0]).toEqual({ type: 'text', text: 'Summarise' });
  expect(openai[1].text).toContain('notes.csv');
  expect(openai[1].text).toContain('alpha,beta');
  expect(openai[2]).toEqual({ type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } });
  // Earlier turns stay plain strings, so the provider sees a normal conversation.
  expect(seen[0].body.messages[0]).toEqual({ role: 'system', content: expect.stringMatching(/writing assistant[\s\S]*Decide from[\s\S]*formatRequest/) });

  expect((await writingRoute(request('generate', { ...base, provider: 'anthropic', model: 'test', anthropicMaxTokens:128000 }), {}))?.status).toBe(200);
  const anthropic = seen[1].body.messages.at(-1).content;
  expect(anthropic[1]).toEqual({ type: 'text', text: expect.stringContaining('alpha,beta') });
  expect(anthropic[2]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } });

  expect((await writingRoute(request('generate', { ...base, provider: 'google', model: 'test' }), {}))?.status).toBe(200);
  const google = seen[2].body.contents.at(-1).parts;
  expect(google[0]).toEqual({ text: 'Summarise' });
  expect(google[1].text).toContain('alpha,beta');
  expect(google[2]).toEqual({ inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } });

  const before = seen.length;
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test', attachments: [{ kind: 'text', name: 'x.txt', mime: 'text/plain', text: 'x'.repeat(200_001) }] }), {}))?.status).toBe(400);
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test', attachments: [{ kind: 'image', name: 'x.gif', mime: 'image/gif', data: 'AAAA' }] }), {}))?.status).toBe(400);
  expect(seen.length).toBe(before);
});

it('keeps a model bound to the selected key, including duplicate model IDs', () => {
  const first = { id: crypto.randomUUID(), provider: 'openai' as const, key: 'first', label: 'A' };
  const second = { ...first, id: crypto.randomUUID(), key: 'second', label: 'B' };
  const model = { provider: 'openai' as const, model: 'configured-model', credentialId: second.id };
  expect(credentialFor([first, second], model)).toBe(second);
  expect(credentialFor([first], model)).toBeUndefined();
  expect(credentialFor([first, second], { provider: 'openai', model: model.model })).toBeUndefined();
  expect(writingModelIdentity(model)).not.toBe(writingModelIdentity({ ...model, credentialId: first.id }));
});

it('queues a custom completion at its explicit API prefix and accepts JSON and SSE responses', async () => {
  const input = { provider: 'custom' as const, model: 'fixture', key: 'synthetic', intent: 'ask' as const,
    baseUrl: 'https://gateway.example.com/api/paas/v4', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const formatted = '    Answer with code indentation\n';
  const upstream = vi.fn(async () => Response.json({ choices: [{ message: { content: formatted } }] }));
  vi.stubGlobal('fetch', upstream);
  const output = await writingRoute(request('generate', input), {});
  expect(upstream).toHaveBeenCalledWith('https://gateway.example.com/api/paas/v4/chat/completions', expect.anything());
  expect(customEndpoint(input.baseUrl, 'models')).toBe('https://gateway.example.com/api/paas/v4/models');
  expect(await output?.text()).toContain('data: ' + JSON.stringify({ delta: { text: formatted } }));

  vi.stubGlobal('fetch', vi.fn(async () => new Response('data: {"choices":[{"delta":{"content":"Answer"},"finish_reason":"stop"}]}')));
  const render = vi.fn();
  await expect(streamWriting(input, new AbortController().signal, render)).resolves.toBe('Answer');
  expect(render).toHaveBeenCalledWith('Answer');
});

it('uses supported DeepSeek models for saved legacy IDs and preserves their thinking setting', async () => {
  const upstream = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () => Response.json({ choices: [{ message: { content: 'Ready' } }] }));
  vi.stubGlobal('fetch', upstream);
  const base = { provider: 'custom', baseUrl: 'https://api.deepseek.com', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  for (const [model, thinking] of [['deepseek-chat', 'disabled'], ['deepseek-reasoner', 'enabled']]) {
    const result = await writingRoute(request('generate', { ...base, model }), {});
    expect(await result?.text()).toContain('Ready');
    const [url, init] = upstream.mock.calls.at(-1)!;
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    expect(JSON.parse(String(init.body))).toMatchObject({ model: 'deepseek-flash', thinking: { type: thinking } });
  }
});

it('distinguishes DeepSeek balance responses from authentication even with an empty error body', async () => {
  const body = { provider: 'custom', baseUrl: 'https://api.deepseek.com', key: 'synthetic' };
  for (const [status, reason] of [[401, 'auth'], [402, 'quota']] as const) {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })));
    const result = await writingRoute(request('models', body), {});
    expect(result?.status).toBe(status);
    expect(await result?.json()).toMatchObject({ status, reason });
  }
});

it('uses the same provider-specific authentication for discovery and generation', async () => {
  const upstream = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', upstream);
  for (const [provider, header, value] of [
    ['openai', 'authorization', 'Bearer synthetic-key'], ['custom', 'authorization', 'Bearer synthetic-key'],
    ['anthropic', 'x-api-key', 'synthetic-key'], ['google', 'x-goog-api-key', 'synthetic-key'],
  ]) {
    const identity = { provider, key: 'synthetic-key', ...(provider === 'custom' && { baseUrl: 'https://gateway.example.com/v1' }) };
    await writingRoute(request('models', identity), {});
    await writingRoute(request('generate', { ...identity, ...(provider==='anthropic' && {anthropicMaxTokens:128000}), model: 'fixture', intent: 'ask', messages: [{ role: 'user', content: 'Test' }] }), {});
    for (const [, init] of upstream.mock.calls.slice(-2)) {
      const headers = new Headers(init.headers);
      expect(headers.get(header)).toBe(value);
      if (header !== 'authorization') expect(headers.has('authorization')).toBe(false);
    }
  }
});

it.each([
  [{ choices: [{ delta: { content: 'Partial' }, finish_reason: 'length' }] },'PROVIDER_OUTPUT_LIMIT'],
  [{ choices: [{ delta: { content: 'Partial' }, finish_reason: 'content_filter' }] },'PROVIDER_BLOCKED'],
  [{ type: 'message_delta', delta: { text: 'Partial', stop_reason: 'max_tokens' } },'PROVIDER_OUTPUT_LIMIT'],
  [{ choices: [{ delta: { content: 'Partial' }, finish_reason: 'aborted' }] },'PROVIDER_INTERRUPTED'],
  [{ choices: [{ delta: {}, finish_reason: 'insufficient_system_resource' }] },'PROVIDER_ERROR'],
  [{ choices: [{ delta: { reasoning_content:'internal' }, finish_reason:'stop' }] },'PROVIDER_EMPTY'],
] as const)('rejects unusable responses even with a stream terminator', async (event,code) => {
  vi.stubGlobal('fetch', async () => new Response('data: ' + JSON.stringify(event) + '\n\ndata: [DONE]\n\n'));
  const input = { provider: 'openai' as const, model: 'fixture', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hello' }] };
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow(code);
});

it.each([
  ['length','outputLimit'], ['content_filter','blockedReply'], ['aborted','incompleteReply'],
  ['insufficient_system_resource','providerError'], ['stop','emptyReply'],
] as const)('rejects unusable compatible JSON and preserves its cause (%s)', async (finish, label) => {
  const content = finish === 'stop' ? ' ' : 'Partial';
  vi.stubGlobal('fetch', async () => Response.json({ choices: [{ finish_reason: finish, message: { content } }] }));
  const input = { provider: 'custom' as const, baseUrl: 'https://gateway.example.com', model: 'fixture', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hello' }] };
  const response = (await writingRoute(request('generate', input), {}))!;
  expect(response.status).toBe(502);
  expect(await response.clone().text()).not.toContain('Partial');
  vi.stubGlobal('fetch', async () => response);
  const render = vi.fn();
  await expect(streamWriting(input, new AbortController().signal, render).catch(error => replyFailureText(error, 'en', 'fallback')))
    .resolves.toBe(languagePacks.en.structure[label]);
  expect(render).not.toHaveBeenCalled();
});

it('uses localized reply errors across all assistant surfaces', async () => {
  for (const locale of localeSchema.options) {
    await loadUiLocale(locale);
    const t = languagePacks[locale].structure;
    for (const [code, text] of Object.entries({
      PROVIDER_EMPTY: t.emptyReply, PROVIDER_OUTPUT_LIMIT: t.outputLimit, PROVIDER_BLOCKED: t.blockedReply,
      PROVIDER_INTERRUPTED: t.incompleteReply, PROVIDER_ERROR: t.providerError, PROVIDER_NETWORK: t.connectionError,
    })) {
      expect(replyFailureText(new Error(code), locale, 'fallback')).toBe(text);
    }
    expect(replyFailureText(new DOMException('', 'TimeoutError'), locale, 'fallback')).toBe(t.timeout);
  }
});

it.each([200, 429])('cancels unread catalogue bytes on an oversized HTTP %i response', async status => {
  const cancel = vi.fn();
  const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(1_000_001)); }, cancel });
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
  const result = await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {});
  expect(result?.status).toBe(status === 200 ? 502 : 429);
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});
