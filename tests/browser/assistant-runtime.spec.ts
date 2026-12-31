import { test,expect } from '@playwright/test';
import { createMcpHandler,McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { writingMcpRoute,writingRoute } from '../../worker/writing';
import { openWritingPanels } from './writing-workspace';

const endpoint='https://tools.example/mcp', key='model-fixture-only', token='mcp-fixture-only';
const origin='http://127.0.0.1:8787';

test.use({serviceWorkers:'block'});
test('a real SDK server and the built assistant exchange approved calls over multiple rounds',async({page})=>{
  test.setTimeout(60_000);
  const errors:string[]=[],executions:string[]=[],requests:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if (message.type()==='error') errors.push(message.location().url+' '+message.text());});
  const handler=createMcpHandler(()=>{
    const server=new McpServer({name:'local',version:'1'});
    for (const name of ['define','example']) server.registerTool(name,{
      inputSchema:z.object({term:z.enum(['leaf','tree','root']),options:z.object({ids:z.array(z.number().int()).min(1)})}),
      outputSchema:z.object({term:z.string()}),
    },async({term})=>{
      executions.push(name+' '+term);
      return {content:[{type:'text',text:'Reviewed '+term}],structuredContent:{term}};
    });
    return server;
  },{maxSubscriptions:0,keepAliveMs:0});
  const realFetch=globalThis.fetch;
  let round=0;
  // No requests leave the test process. Only the model and auth are fixtures.
  globalThis.fetch=async(url,init)=>{
    const request=new Request(url,init);
    const body=await request.clone().text();
    requests.push(body);
    if (request.url===endpoint) {
      expect(request.headers.get('authorization')).toBe('Bearer '+token);
      expect(body).not.toContain(key);
      return handler.fetch(request);
    }
    expect(request.headers.get('authorization')).toBe('Bearer '+key);
    expect(body).not.toContain(token);
    expect(body).not.toContain(endpoint);
    if (request.url==='https://api.openai.com/v1/models') return Response.json({data:[{id:'sample-model'}]});
    expect(request.url).toBe('https://api.openai.com/v1/chat/completions');
    const {messages,tools}=JSON.parse(body);
    if (tools?.[0]?.function.name==='lf_mcp_1') {
      const call=(id:string,index:number,name:string,term:string)=>({id,index,type:'function',function:{name,
        arguments:JSON.stringify({term,options:{ids:[1]}})}});
      const calls=round===0?[call('first',0,'lf_mcp_1','root'),call('second',1,'lf_mcp_2','tree')]:
        round===1?[call('third',0,'lf_mcp_2','root')]:[];
      const results=messages.filter((row:{role:string})=>row.role==='tool');
      expect(results.map((row:{tool_call_id:string})=>row.tool_call_id)).toEqual([[],['first','second'],['first','second','third']][round]);
      if (round) {
        expect(results[0].content).toContain('Reviewed leaf');
        expect(messages.find((row:{tool_calls?:unknown[]})=>row.tool_calls)?.tool_calls[0].function.arguments).toContain('leaf');
      }
      round++;
      const choice=(delta:object,finish_reason:string|null)=>({choices:[{index:0,delta,finish_reason}]});
      const events=calls.length?[
        choice({tool_calls:calls.map(c=>({...c,function:{...c.function,arguments:c.function.arguments.slice(0,6)}}))},null),
        choice({tool_calls:calls.map(c=>({index:c.index,function:{arguments:c.function.arguments.slice(6)}})).reverse()},'tool_calls'),
      ]:[choice({content:'{"calls":[]}'},'stop')];
      return new Response(events.map(item=>'data: '+JSON.stringify(item)+'\n\n').join(''),{headers:{'Content-Type':'text/event-stream'}});
    }
    const task=JSON.parse(messages.at(-1).content);
    if (task.instruction.startsWith('Return only')) {
      expect(task.documents).toEqual([]);
      return Response.json({choices:[{message:{content:task.instruction.split(': ').at(-1)},finish_reason:'stop'}]});
    }
    if (task.instruction==='Continue') {
      expect(task.externalToolResult).toBeUndefined();
      expect(messages.at(-2).content).toContain('Combined answer');
    } else {
      expect(round).toBe(3);
      expect(task.externalToolResult).toContain('Reviewed root');
    }
    return Response.json({choices:[{message:{content:'Combined answer '+task.instruction},finish_reason:'stop'}]});
  };
  try {
    await page.route('**/api/session',route=>route.fulfill({json:{account:null,syncAvailable:false}}));
    await page.route('**/api/writing/**',async route=>{
      const request=route.request();
      const local=new Request(request.url(),{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:request.postData()});
      const result=await writingMcpRoute(local,{LOCAL_AUTH:'true',WRITING_MCP_ENDPOINTS:endpoint})??await writingRoute(local,{LOCAL_AUTH:'true'});
      expect(result!.headers.get('cache-control')).toContain('no-store');
      await route.fulfill({status:result!.status,contentType:result!.headers.get('content-type')!,body:await result!.text()});
    });
    await page.goto(origin+'/settings/assistant');
    await page.getByRole('button',{name:'添加密钥',exact:true}).click();
    const form=page.locator('.writing-model-form');
    await form.getByLabel('API 密钥').fill(key);
    await form.getByRole('button',{name:'添加密钥'}).click();
    await page.getByRole('checkbox',{name:'sample-model'}).check();
    await page.getByRole('button',{name:'添加所选模型'}).click();
    await page.locator('.model-probe summary').click();
    await page.locator('.model-probe').getByRole('button',{name:'测试生成',exact:true}).click();
    await expect(page.locator('.model-probe')).toContainText('生成测试通过');
    await page.goto(origin+'/writing');
    await openWritingPanels(page,'assistant');
    const panel=page.locator('#writing-assistant');
    await panel.getByRole('button',{name:'助手设置'}).click();
    await panel.getByRole('menuitem',{name:'MCP 服务'}).click();
    const settings=panel.locator('.assistant-mcp-settings');
    const dialog=page.locator('dialog.assistant-mcp');
    await expect(settings).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(settings.getByRole('heading',{name:'外部工具'})).toBeVisible();
    await settings.getByLabel('HTTPS URL').fill(endpoint);
    await settings.getByLabel('MCP 令牌').fill(token);
    await settings.getByRole('button',{name:'连接',exact:true}).click();
    await settings.getByRole('button',{name:/供下次请求选择/}).click();
    await expect(settings).toHaveCount(0);
    await expect(dialog).toHaveCount(0);
    const prompt=panel.getByRole('textbox',{name:'你想如何处理？'});
    await prompt.fill('Explain these terms');
    await expect(prompt).toHaveValue('Explain these terms');
    await prompt.press('Enter');
    const args=dialog.locator('textarea');
    const run=dialog.getByRole('button',{name:'执行所选操作'});
    await expect(args).toHaveValue(/root/);
    await args.fill('{"term":"leaf","options":{"ids":["invalid"]}}');
    await run.click();
    await expect(dialog).toContainText('请按工具定义');
    expect(executions).toEqual([]);
    await args.fill('{"term":"leaf","options":{"ids":[1]}}');
    for (const [i,term] of ['leaf','tree','root'].entries()) {
      await expect(args).toHaveValue(new RegExp(term));
      expect(executions).toHaveLength(i);
      await run.click();
      await expect(dialog).toContainText('Reviewed '+term);
      expect(executions).toHaveLength(i+1);
      await expect(run).toHaveCount(0);
      await dialog.getByRole('button',{name:'发送给服务商'}).click();
    }
    await expect(panel.getByRole('log')).toContainText('Combined answer Explain');
    await expect(dialog).toHaveCount(0);
    await expect(panel.locator('.mcp-receipt')).toContainText('define (tools.example), example (tools.example), example (tools.example)');
    await prompt.fill('Continue');
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await prompt.press('Enter');
    await expect(panel.getByRole('log')).toContainText('Combined answer Continue');
    await expect(panel.locator('.mcp-receipt')).toHaveCount(0);
    expect(executions).toEqual(['define leaf','example tree','example root']);
    expect(requests.join('')).not.toContain(token);
    expect(errors).toEqual([]);
  } finally {
    globalThis.fetch=realFetch;
    await handler.close();
  }
});

test('persists Responses and custom authentication across reload and tests the selected generation route',async({page})=>{
  const baseUrl='https://tools.example/proxy/v1';
  const calls:{apiMode:string;authHeader:string;messages:{role:string;content:string}[]}[]=[];
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/session',route=>route.fulfill({json:{account:null,syncAvailable:false}}));
  await page.route('**/api/writing/models',route=>{
    expect(route.request().postDataJSON()).toEqual({provider:'custom',baseUrl,key,apiMode:'responses',authHeader:'api-key'});
    return route.fulfill({json:{models:[{id:'r-model'}]}});
  });
  await page.route('**/api/writing/generate',route=>{
    const input=route.request().postDataJSON();
    calls.push(input);
    expect(input).toMatchObject({provider:'custom',model:'r-model',baseUrl,key,apiMode:'responses',authHeader:'api-key'});
    expect(input.messages).toHaveLength(1);
    const data=JSON.parse(input.messages[0].content);
    expect(data.documents).toEqual([]);
    const code=data.instruction.split(': ').at(-1);
    const answer=calls.length===1?'catalogue only':input.mcpPlan?JSON.stringify({calls:[{
      id:'probe',name:'lf_mcp_1',arguments:{code},
    }]}):code;
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:answer}})+'\n\ndata: [DONE]\n\n'});
  });
  let grades=0,toolRequests=0;
  await page.route('**/api/writing/mcp',route=>{toolRequests++;return route.abort();});
  await page.route('**/api/ai/grade',route=>{
    const input=route.request().postDataJSON();
    expect(input).toMatchObject({provider:'custom',model:'r-model',baseUrl,key,apiMode:'responses',authHeader:'api-key'});
    const {context}=input;
    expect(context.items).toHaveLength(1);
    expect(context.items[0].id).toMatch(/^Lingfern-/);
    grades++;
    const answer=JSON.stringify({results:[{id:context.items[0].id,criteria:[{points:1,reason:'Monday'},{points:1,reason:'Room C'}]}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:answer}})+'\n\ndata: [DONE]\n\n'});
  });
  await page.setViewportSize({width:360,height:800});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/settings/assistant');
  await page.getByRole('button',{name:'添加密钥',exact:true}).click();
  const form=page.locator('.writing-model-form');
  await form.getByRole('button',{name:/^服务商:/}).click();
  await page.getByRole('option',{name:'自定义（OpenAI 兼容）'}).click();
  await form.getByLabel('基础 URL').fill(baseUrl+'///');
  const protocol=form.getByRole('button',{name:/^API: Chat Completions/});
  await protocol.press('Enter');
  await page.getByRole('option',{name:'Responses'}).click();
  await expect(form.getByRole('button',{name:'API: Responses'})).toBeFocused();
  await form.getByRole('button',{name:/^HTTP:/}).click();
  await page.getByRole('option',{name:'api-key',exact:true}).click();
  await form.getByLabel('API 密钥').fill(key);
  await form.getByRole('button',{name:'添加密钥'}).click();
  await page.getByRole('checkbox',{name:'r-model'}).check();
  await page.getByRole('button',{name:'添加所选模型'}).click();
  await expect(page.locator('.model-probe')).toHaveCount(1);
  await page.reload();
  const probe=page.locator('.model-probe');
  await probe.locator('summary').click();
  await probe.getByRole('button',{name:'测试生成'}).click();
  await expect(probe.getByRole('status')).toBeVisible();
  await expect(probe.getByRole('button',{name:'测试生成'})).toBeEnabled();
  await expect(probe).not.toContainText('生成测试通过');
  await probe.getByRole('button',{name:'测试生成'}).click();
  await expect(probe).toContainText('生成测试通过');
  expect(calls).toHaveLength(2);
  for (const name of ['工具参数（不执行）','模拟批改（不保存）']) {
    await probe.getByRole('button',{name:/^测试内容:/}).click();
    await page.getByRole('option',{name,exact:true}).click();
    await expect(probe.getByRole('status')).toHaveCount(0);
    await probe.getByRole('button',{name:'测试生成'}).click();
    await expect(probe).toContainText('生成测试通过');
  }
  expect([calls.length,grades,toolRequests]).toEqual([3,1,0]);
  const failures=[504,429,0];
  await page.route('**/api/ai/grade',route=>{
    const status=failures.shift();
    return status ? route.fulfill({status,json:{}}) : route.abort();
  });
  for (const message of ['请求超时','HTTP 429','无法连接服务商']) {
    await probe.getByRole('button',{name:'测试生成'}).click();
    await expect(probe.getByRole('status')).toContainText(message);
    await expect(probe).not.toContainText('回复未通过检查');
  }
  expect(failures).toEqual([]);
  await page.getByRole('button',{name:/^编辑密钥:/}).click();
  const rename=page.locator('.writing-credential-rename');
  const savedProtocol=rename.getByRole('button',{name:'API: Responses'});
  await savedProtocol.click();
  await page.getByRole('option',{name:'Responses'}).press('Escape');
  await expect(savedProtocol).toBeFocused();
  await expect(rename.getByRole('button',{name:/^HTTP: api-key/})).toBeVisible();
  await expect(rename.locator('[name="authHeader"]')).toHaveValue('api-key');
  const destination=rename.locator('input[name="baseUrl"]');
  await destination.fill('https://elsewhere.example/proxy/v1');
  // Count each implicit or explicit submit. Keep the synthetic destination unsaved even on failure.
  await rename.evaluate(form=>{
    let count=0;
    form.addEventListener('submit',event=>{
      form.setAttribute('data-submits',String(++count));
      if(count>1){event.preventDefault();event.stopPropagation();}
    });
  });
  for(const target of [destination,rename.locator('button[type=submit]')]){
    await target.focus();
    await page.keyboard.down('Enter');
    try {
      await expect(rename.getByRole('alert')).toContainText('elsewhere.example');
      await page.keyboard.down('Enter');
    } finally {await page.keyboard.up('Enter');}
    await expect(rename).toHaveAttribute('data-submits',target===destination?'1':'2');
  }
  await rename.getByRole('button',{name:'取消',exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(errors).toEqual([]);
});

test('a shared MCP endpoint can be edited, disabled and removed without retaining credentials',async({page})=>{
  const requests:string[]=[];
  await page.route('**/api/session',route=>route.fulfill({json:{account:null,syncAvailable:false}}));
  await page.route('**/api/writing/mcp',route=>{
    const {message,endpoint:url,token:secret}=route.request().postDataJSON();
    expect(url).toBe(endpoint);
    requests.push(message.method);
    if (secret!==token) return route.fulfill({status:401,json:{error:'MCP_AUTH'}});
    const result=message.method==='server/discover'?{supportedVersions:['2026-07-28'],capabilities:{tools:{}}}:
      {tools:[{name:'inspect',inputSchema:{type:'object'}}]};
    return route.fulfill({json:{session:null,message:{jsonrpc:'2.0',id:message.id,result}}});
  });
  await page.setViewportSize({width:320,height:700});
  await page.goto('/settings/assistant');
  const card=page.locator('.mcp-servers');
  await expect(page.locator('.api-tools > summary')).toContainText('未添加');
  await page.locator('.api-tools > summary').click();
  const url=card.getByLabel('HTTPS URL');
  const control=(name:string)=>card.getByRole('button',{name,exact:true});
  await url.fill(endpoint);
  await control('保存').click();
  await expect(card.locator('.mcp-server')).toHaveCount(1);
  await control('连接').click();
  await expect(card).toContainText('请检查令牌');
  await card.getByLabel('MCP 令牌').fill(token);
  await control('连接').click();
  await expect(card).toContainText('tools · inspect');
  await control('断开连接').click();
  await expect(card.getByLabel('MCP 令牌')).toHaveValue('');
  await expect(card.locator('.mcp-list')).toHaveCount(0);
  await card.getByLabel('MCP 令牌').fill(token);
  await control('禁用').click();
  await expect(page.locator('.api-tools > summary')).toContainText('已启用 0 / 1');
  await expect(card.locator('.mcp-controls')).toHaveCount(0);
  await control('启用').click();
  await expect(card.getByLabel('MCP 令牌')).toHaveValue('');
  await control('编辑').click();
  await url.fill(endpoint+'-2');
  await control('保存').click();
  await expect(card.locator('.mcp-server')).toHaveCount(1);
  await expect(card.locator('.mcp-server small')).toHaveText(endpoint+'-2');
  await page.reload();
  await expect(page.locator('.api-tools > summary')).toContainText('已启用 1 / 1');
  await page.locator('.api-tools > summary').press('Enter');
  await expect(card.locator('.mcp-server small')).toHaveText(endpoint+'-2');
  await control('移除').focus();
  await page.keyboard.down('Enter');
  try {
    await expect(control('确认')).toBeFocused();
    await page.keyboard.down('Enter');
  } finally {await page.keyboard.up('Enter');}
  await expect(control('确认')).toBeEnabled();
  await expect(card.locator('.mcp-server')).toHaveCount(1);
  await control('确认').press('Enter');
  await expect(card.locator('.mcp-server')).toHaveCount(0);
  expect(requests).toEqual(['server/discover','server/discover','tools/list']);
});

test('pausing a key cancels a different tab and keeps its assignments without a recipient fallback',async({page,context})=>{
  const secret='Q7x';
  let reads=0;
  await context.route('**/api/session',route=>route.fulfill({json:{account:null,syncAvailable:false}}));
  await context.route('**/api/writing/models',route=>{
    expect(route.request().postDataJSON().key).toBe(secret);
    reads++;
    return route.fulfill({json:{models:[{id:'pause-check'}]}});
  });
  await page.setViewportSize({width:360,height:736});
  await page.goto('/settings/assistant');
  await page.getByRole('button',{name:'添加密钥',exact:true}).click();
  const form=page.locator('.writing-model-form');
  await form.getByLabel('API 密钥').fill(secret);
  await form.getByRole('button',{name:'添加密钥'}).click();
  await page.getByRole('checkbox',{name:'pause-check'}).check();
  await page.getByRole('button',{name:'添加所选模型'}).click();
  const defaults=page.locator('.api-defaults');
  await expect(defaults).toContainText('pause-check');
  await expect(page.locator('.writing-credentials')).not.toContainText(secret);
  await page.reload();
  const other=await context.newPage();
  const calls:string[]=[];
  let release! : ()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  await other.route('**/api/writing/generate',async route=>{
    const {key,model,messages}=route.request().postDataJSON();
    expect([key,model]).toEqual([secret,'pause-check']);
    calls.push(JSON.parse(messages.at(-1).content).instruction);
    const first=calls.length===1;
    if(first) await gate;
    await route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:first?'Stale text':'Current text'}})+'\n\ndata: [DONE]\n\n'}).catch(()=>{});
  });
  await other.goto('/writing');
  await openWritingPanels(other,'assistant');
  const panel=other.locator('#writing-assistant');
  await expect(panel.getByRole('button',{name:/选择模型: pause-check/})).toBeVisible();
  const prompt=panel.getByRole('textbox',{name:'你想如何处理？'});
  await prompt.fill('First request');
  await prompt.press('Enter');
  await expect.poll(()=>calls).toEqual(['First request']);
  const toggle=async(enabled:boolean)=>{
    await page.getByRole('button',{name:/^编辑密钥:/}).click();
    const edit=page.locator('.writing-credential-rename');
    const control=edit.getByRole('checkbox',{name:'启用',exact:true});
    await expect(control).toBeChecked({checked:!enabled});
    await control.setChecked(enabled);
    await edit.getByRole('button',{name:'保存',exact:true}).click();
    await expect(edit).toHaveCount(0);
  };
  try {
    await toggle(false);
    await expect(panel.getByRole('button',{name:'停止',exact:true})).toHaveCount(0);
    await expect(panel.getByRole('button',{name:'添加模型',exact:true})).toBeVisible();
    await expect(prompt).toHaveValue('First request');
    await page.reload();
    await expect(defaults).toContainText('密钥已停用');
    await expect(page.locator('.writing-credential-open')).toBeDisabled();
    await expect(page.locator('.model-probe')).toHaveCount(0);
    expect(reads).toBe(1);
  } finally {release();}
  await toggle(true);
  await expect(defaults).not.toContainText('密钥已停用');
  await expect(panel.getByRole('button',{name:/选择模型: pause-check/})).toBeVisible();
  await prompt.fill('New request');
  await prompt.press('Enter');
  await expect(panel.getByRole('log')).toContainText('Current text');
  await expect(panel.getByRole('log')).not.toContainText('Stale text');
  expect(calls).toEqual(['First request','New request']);
  await other.close();
});
