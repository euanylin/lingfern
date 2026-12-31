// Test the deployed-origin code path without a single production request.
import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium,expect } from '@playwright/test';

const site='https://lingfern.com', pairPath='/api/ai/agents/pair';
const wrangler=createRequire(import.meta.resolve('wrangler'));
const {Miniflare,convertV4MiniflareOptions,Response:Asset}=wrangler('miniflare');
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
const {outputFiles}=await wrangler('esbuild').build({
  entryPoints:[config.main],bundle:true,format:'esm',target:'es2022',platform:'browser',loader:{'.sql':'text'},
  external:['node:*','cloudflare:*'],conditions:['worker','workerd'],write:false,
});
const types={'.mp3':'audio/mpeg','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.html':'text/html',
  '.json':'application/json','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.png':'image/png','.wasm':'application/wasm'};
const errors=[],requests=[];
const runtime=new Miniflare(convertV4MiniflareOptions({
  cf:false,modules:true,script:outputFiles[0].text,compatibilityDate:config.compatibility_date,
  compatibilityFlags:config.compatibility_flags,bindings:{CF_VERSION_METADATA:{id:'test'},SHARE_ENCRYPTION_KEY:btoa('a'.repeat(32)),
    GITHUB_CLIENT_ID:'synthetic',GITHUB_CLIENT_SECRET:'unused',TOKEN_ENCRYPTION_KEY:btoa('b'.repeat(32))},
  host:'127.0.0.1',port:0,d1Databases:['AUTH_DB'],kvNamespaces:['OAUTH_KV'],
  serviceBindings:{ASSETS:async request=>{
    const path=new URL(request.url).pathname;
    const file=path==='/'?'/index.html':path==='/404'?'/404.html':path;
    try {return new Asset(await readFile('dist'+file),{headers:{'Content-Type':types[extname(file)]??'application/octet-stream'}});}
    catch {return new Asset(null,{status:404});}
  }},
  outboundService:async()=>{errors.push('Unexpected remote fetch');return new Asset(null,{status:403});},
}));
const [guide,runner]=await Promise.all([readFile('docs/lingfern-agent.en.md','utf8'),readFile('scripts/lingfern-agent.py')]);
const source=guide.match(/^```js\r?\n([\s\S]*?)\r?\n```\r?$/m)?.[1];
assert.ok(source, 'Missing JavaScript example in the agent guide');
const start=source.indexOf('async function connectLingfern(');
assert.notEqual(start, -1, 'Missing connector in the agent example');
const connector=source.slice(start);
const fixture=(url,init={})=>{
  assert.equal(new URL(url).origin,site);
  return runtime.dispatchFetch(url,{...init,redirect:'manual'});
};
const post=(body,headers={})=>({method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const send=async(input,value)=>{await input.fill(value);await input.press('Enter');};
const decode=task=>JSON.parse(task.prompt.split('\n\n').at(-1));
const fields=task=>Object.fromEntries(['job','agent','model','effort','fast'].filter(k=>k in task).map(k=>[k,task[k]]));
const stats=new Set();
const clean=task=>{
  for(const secret of stats) assert.ok(!task.prompt.includes(secret),'The task leaked a credential');
  return decode(task);
};

let browser;
try {
  const db=await runtime.getD1Database('AUTH_DB');
  const schema=await readFile('worker/migrations/0010_agent_pairs.sql','utf8');
  await db.batch(schema.split('-- statement').map(sql=>db.prepare(sql.trim())));
  browser=await chromium.launch({channel:process.env.CI?undefined:'chrome',headless:true,
    args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const context=await browser.newContext({locale:'zh-CN',serviceWorkers:'block',colorScheme:'dark',viewport:{width:1400,height:950}});
  await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async value=>{window.copiedAddress=value;},
    write:async items=>{window.copiedSetup=await (await items[0].getType('text/plain')).text();},
  }}));
  let group, cookie;
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if (url.origin!==site) {errors.push('Non-fixture origin '+url.origin);return route.abort();}
    if (/^\/api\/(writing\/generate|ai\/(tree|growth|grade))$/.test(url.pathname)) {
      errors.push('Unexpected provider call');return route.abort();
    }
    const headers=await request.allHeaders();
    if (headers['x-lingfern-group']) {
      group=headers['x-lingfern-group'];
      stats.add(group);
      if (headers.cookie) cookie=headers.cookie;
    }
    const result=await fixture(url.href,{method:request.method(),headers,body:request.postDataBuffer()??undefined});
    const responseHeaders=Object.fromEntries(result.headers);
    delete responseHeaders['content-encoding'];
    delete responseHeaders['content-length'];
    if (url.pathname.startsWith('/api/ai/agents')) {
      assert.match(responseHeaders['cache-control'],/no-store/);
      requests.push([url.pathname,result.status]);
      if (result.status>=400) console.log('Browser status',url.pathname.split('/').slice(0,5).join('/'),result.status);
    }
    await route.fulfill({status:result.status,headers:responseHeaders,body:Buffer.from(await result.arrayBuffer())});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',event=>{if(event.type()==='error')errors.push(event.text());});
  await page.goto(site+'/settings#mcp');
  const overview=page.locator('#mcp');
  await expect(overview.locator('.sharing-endpoint')).toHaveText(site+'/mcp');
  await overview.getByRole('button',{name:'复制地址'}).click();
  assert.equal(await page.evaluate(()=>window.copiedAddress),site+'/mcp');
  await overview.getByRole('link',{name:'AI 助手'}).click();
  const card=page.locator('.agent-settings');
  if (!await card.evaluate(el=>el.open)) await card.locator('summary').click();
  await expect(card.locator('.sharing-endpoint')).toHaveText(site+'/mcp');
  const copy=async()=>{
    await card.getByRole('button',{name:'复制接入提示词'}).click();
    await card.getByText('已复制',{exact:true}).waitFor();
    const text=await page.evaluate(()=>window.copiedSetup);
    assert.ok(text.endsWith('```js\n'+connector+'\n```'));
    assert.ok(text.length < 4500 && !text.includes('tools/list'));
    assert.ok(text.includes('verify invite.sha256') && !text.includes('--preview'));
    assert.ok(!/127\.0\.0\.1|localhost|Bearer [\w-]{30}/.test(text));
    const invite=JSON.parse(text.match(/const invite = (.+)/)[1]);
    assert.equal(invite.site,site);
    assert.equal(invite.endpoint,site+'/mcp');
    assert.ok(!text.includes('/mcp/agent'));
    assert.equal(invite.sha256,createHash('sha256').update(runner).digest('hex'));
    assert.equal(new URL(invite.runner).origin,site);
    assert.ok(!text.includes(group));
    stats.add(invite.ticket);
    return invite;
  };
  const expired=await copy();
  await db.prepare('UPDATE mcp_agent_pairs SET expires_at=unixepoch()-1 WHERE ticket IS NOT NULL').run();
  assert.equal((await fixture(site+pairPath,post({action:'claim',ticket:expired.ticket,client:'External'}))).status,403);
  await card.getByRole('button',{name:'复制接入提示词'}).waitFor();
  const response=page.waitForResponse(res=>res.url()===site+pairPath && res.request().method()==='POST');
  const invite=await copy();
  const pending=await db.prepare('SELECT * FROM mcp_agent_pairs').first();
  assert.deepEqual(await (await response).json(),{created:true,id:pending.connection_id});
  assert.ok(!JSON.stringify(invite).includes(pending.connection_id));
  assert.equal(pending.proof,null);
  assert.ok(!JSON.stringify(pending).includes(invite.ticket));
  const claim={action:'claim',ticket:invite.ticket,client:'External'};
  for (const origin of [site,'https://other.invalid','null'])
    assert.equal((await fixture(site+pairPath,post(claim,{Origin:origin}))).status,403);
  assert.equal((await fixture(site+pairPath,post({action:'invite',ticket:randomUUID()}))).status,403);
  // Run only the local example, never clipboard, client or model data.
  let bearer;
  const calls=[];
  const {connect,modelEntry}=runInNewContext(source+'\n({connect:connectLingfern,modelEntry:lingfernModel})',{
    AbortSignal,fetch:async(url,init)=>{
      const response=await fixture(url,init);
      calls.push(new URL(url).pathname);
      if (url===site+pairPath) {
        const registration=await response.clone().json();
        assert.equal(registration.registered,true);
        assert.deepEqual(registration.tools,['agent_next','agent_reply']);
        bearer='Bearer '+registration.token;
        stats.add(registration.token);
      }
      assert.match(response.headers.get('Cache-Control'),/no-store/);
      return response;
    },
  },{contextCodeGeneration:{strings:false,wasm:false}});
  const models=[modelEntry('external','learn-a'),modelEntry('external','learn-b',['low','high'],undefined,true),
    modelEntry('external','learn-c',undefined,undefined,true)];
  assert.equal(modelEntry('external','unspecified',true).effort,undefined);
  assert.equal(modelEntry('external','empty',[]).effort,undefined);
  // Bad catalogues must not redeem the invitation or make a client visible.
  const large=Array.from({length:135},(_,i)=>modelEntry('external','model-'+i,
    Array.from({length:24},(_,j)=>'effort-id-'+j)));
  assert.ok(JSON.stringify(large).length>48000 && JSON.stringify(large).length<63000);
  for (const invalid of [[],[models[0],models[0]],large])
    assert.equal((await fixture(site+pairPath,post({...claim,models:invalid}))).status,400);
  assert.equal((await db.prepare('SELECT catalogue FROM mcp_agent_pairs').first()).catalogue,null);
  const link=await connect(invite,'External',models);
  assert.deepEqual(calls,[pairPath]);
  assert.match(link.name,/^External · [0-9a-f]{8}$/);
  const token=bearer;
  assert.match(token,/^Bearer lf_agent_[\w-]{43}$/);
  assert.equal((await fixture(site+'/mcp/agent',post({},{Authorization:token}))).status,404);
  assert.equal((await fixture(site+'/mcp',post({},{Authorization:'Bearer lf_agent_invalid'}))).status,401);
  const restricted=await fixture(site+'/mcp',post({jsonrpc:'2.0',id:71,method:'tools/call',
    params:{name:'list_shared_contexts',arguments:{},_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientCapabilities':{}}}},
    {Authorization:token,'MCP-Protocol-Version':'2026-07-28','Mcp-Method':'tools/call','Mcp-Name':'list_shared_contexts',Accept:'application/json, text/event-stream'}));
  const denied=await restricted.json();
  assert.ok(denied.error || denied.result?.isError);
  assert.equal(denied.result?.structuredContent,undefined);
  assert.equal((await fixture(site+pairPath,post(claim))).status,403);
  assert.equal((await fixture(site+'/mcp',post({}))).status,401);
  assert.equal((await fixture(site+'/mcp',post({},{Authorization:token,Origin:'https://other.invalid'}))).status,403);
  const session=(await context.cookies()).find(c=>c.name==='__Host-lingfern_agent');
  assert.ok(session?.httpOnly && session.secure && session.sameSite==='Strict');
  assert.ok(!JSON.stringify(await db.prepare('SELECT * FROM mcp_agent_pairs').first()).includes(token.slice(7)));
  stats.add(session.value);
  await expect(card).toContainText(link.name,{timeout:11000});
  const channels=async headers=>(await (await fixture(site+'/api/ai/agents?discover=1',{headers})).json()).channels;
  assert.equal((await channels({'X-Lingfern-Group':group})).length,0);
  assert.equal((await channels({Cookie:cookie})).length,0);
  assert.equal((await channels({Cookie:cookie,'X-Lingfern-Group':randomUUID()})).length,0);
  const [paired]=await channels({Cookie:cookie,'X-Lingfern-Group':group});
  assert.equal(paired.id,pending.connection_id);
  assert.equal(paired.name,link.name);
  assert.deepEqual(paired.models,JSON.parse(JSON.stringify(models)));
  stats.add(paired.id);
  assert.equal((await fixture(site+pairPath+'/'+paired.id,post({action:'peek',job:randomUUID()},{Origin:site,Cookie:cookie}))).status,403);
  await expect(card.locator('.setting-trigger')).toContainText('learn-a');
  await expect(page.getByRole('button',{name:/^全局默认模型: learn-a/})).toBeVisible();
  assert.equal((await link.next({})).job,null);
  // Manual changes still take precedence over subsequent discovery polls.
  await card.locator('.setting-trigger').click();
  await page.getByRole('option',{name:/learn-b/}).click();
  await page.getByRole('button',{name:/^全局默认模型: learn-b/}).waitFor();
  const probe=page.locator('.model-probe');
  await probe.locator('summary').click();
  await expect(probe.getByRole('button',{name:/^选择模型:/})).toContainText('learn-b');
  for (const choice of ['文本回复','工具参数（不执行）','模拟批改（不保存）']) {
    await probe.getByRole('button',{name:/^测试内容:/}).click();
    await page.getByRole('option',{name:choice,exact:true}).click();
    const next=link.next({wait:true});
    await probe.getByRole('button',{name:'测试生成'}).click();
    const t=await next;
    assert.equal(t.model,'learn-b');
    const data=clean(t);
    const code=t.prompt.match(/Lingfern-[a-f0-9]{8}/)[0];
    if (data.messages) assert.deepEqual(JSON.parse(data.messages.at(-1).content).documents,[]);
    const result=choice==='文本回复'?code:choice.startsWith('工具')?
      JSON.stringify({calls:[{id:'test',name:'lf_mcp_1',arguments:{code}}]}):
      JSON.stringify([{id:code,criteria:data.context.items[0].criteria.map(()=>({points:1,reason:'Both facts supplied.'}))}]);
    assert.equal((await link.reply({...fields(t),text:result})).accepted,true);
    await expect(probe).toContainText('生成测试通过');
  }
  console.log('PASS: hosted invitation, no identity, secure cookie, exact setup code, recipient isolation and three generation checks.');
  await page.goto(site+'/settings#mcp');
  await expect(overview.locator('.assistant-model')).toHaveText('learn-b');
  await expect(overview.locator('.assistant-overview p')).toHaveCount(0);
  await page.goto(site+'/writing');
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({name:'draft.md',mimeType:'text/markdown',buffer:Buffer.from('She go to school.')});
  const editor=page.locator('#root .docx-pages');
  await expect(editor).toContainText('She go to school.');
  await page.locator('.writing-editor-toolbar [aria-controls="writing-assistant"]').click();
  const panel=page.locator('#writing-assistant'),input=panel.locator('.writing-chat-compose textarea');
  const picker=panel.locator('.writing-compose-options .setting-trigger');
  await expect(picker).toContainText('learn-b');
  await picker.click();
  const slider=panel.getByRole('slider',{name:'思考强度'});
  await expect(slider).toHaveAttribute('aria-valuetext','默认');
  await expect(slider).toHaveAttribute('max','1');
  await expect(panel.locator('.writing-effort-stops span')).toHaveCount(2);
  await expect(panel.locator('.writing-effort-thumb')).toBeHidden();
  await slider.click({position:{x:6,y:20}});
  await expect(slider).toHaveAttribute('aria-valuetext','低');
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext','高');
  await panel.getByRole('button',{name:'快速模式'}).click();
  await page.keyboard.press('Escape');
  const job=async(input,value)=>{
    const waiting=link.next({wait:true});
    await send(input,value);
    const task=await waiting;
    assert.ok(task.job,'An agent must receive the submitted job');
    assert.equal((await link.next({check:task.job})).active,true);
    return task;
  };
  const reply=async(task,text)=>{
    assert.equal(await link.deliver(task,typeof text==='string'?text:JSON.stringify(text)),true);
  };
  const t1=await job(input,'请读一下当前文档，向我解释主谓一致的问题，不要修改。');
  const a=clean(t1);
  assert.equal(t1.model,'learn-b');assert.equal(t1.fast,true);assert.equal(t1.effort,'high');
  assert.ok(a.messages.at(-1).content.includes('She go to school.'));
  assert.equal((await link.next({})).job,null);
  await assert.rejects(link.reply({...fields(t1),model:'learn-a',text:'incorrect model'}));
  const stored=await db.prepare('SELECT payload FROM mcp_agent_pair_parts WHERE job=?').bind(t1.job).first();
  assert.ok(stored && !Buffer.from(stored.payload).includes('She go to school.'));
  await reply(t1,{intent:'answer',answer:'Use the singular verb goes.'});
  await expect(panel.getByRole('log')).toContainText('Use the singular verb goes.');
  await expect(editor).toContainText('She go to school.');
  const t2=await job(input,'请帮我直接把文档里的动词改正确。');
  assert.ok(clean(t2).messages.some(m=>m.content.includes('Use the singular verb goes.')));
  await reply(t2,{intent:'edit',proposals:[{id:'current',patches:[{before:'She go',after:'She goes'}]}]});
  await expect(editor).toContainText('She goes to school.');
  await panel.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(editor).toContainText('She go to school.');
  await picker.click();
  await panel.locator('.writing-effort-heading').click();
  await panel.getByRole('option',{name:/learn-a/}).click();
  await expect(picker).toContainText('learn-a');
  const t3=await job(input,'Please wait.');
  assert.equal(t3.model,'learn-a');
  assert.ok(!t3.fast && !t3.effort);
  await db.prepare('UPDATE mcp_agent_pairs SET available_until=unixepoch()-1 WHERE job=?').bind(t3.job).run();
  assert.equal((await link.next({check:t3.job})).active,true);
  await panel.getByRole('button',{name:'停止',exact:true}).click();
  await expect.poll(async()=>(await link.next({check:t3.job})).active).toBe(false);
  assert.equal(await link.deliver(t3,'too late'),false);
  await assert.rejects(link.reply({...fields(t3),text:'too late'}));
  await expect(panel).not.toContainText('too late');
  await picker.click();
  await panel.getByRole('option',{name:/learn-c/}).click();
  const fastOnly=panel.getByRole('button',{name:'快速模式',exact:true});
  await expect(fastOnly).toHaveAttribute('aria-pressed','false');
  await expect(panel.getByRole('slider',{name:'思考强度'})).toHaveCount(0);
  await fastOnly.click();
  await page.keyboard.press('Escape');
  const fastTask=await job(input,'Is this draft one sentence?');
  assert.equal(fastTask.model,'learn-c');
  assert.equal(fastTask.fast,true);
  assert.equal(fastTask.effort,undefined);
  await reply(fastTask,{intent:'answer',answer:'One sentence.'});
  await expect(panel.getByRole('log')).toContainText('One sentence.');
  await picker.click();
  await panel.locator('.writing-effort-heading').click();
  await panel.getByRole('option',{name:/learn-b/}).click();
  await expect(fastOnly).toHaveAttribute('aria-pressed','false');
  await expect(panel.getByRole('slider',{name:'思考强度'})).toBeVisible();
  await panel.locator('.writing-effort-heading').click();
  await panel.getByRole('option',{name:/learn-a/}).click();
  await expect(picker).toContainText('learn-a');
  // The same model can gain or lose options without a new pairing. Keep the
  // exact identifiers, including levels that have no built-in translation.
  const updated=modelEntry('external','learn-a',['scan','verify.v2','careful','inspect','audit-v4'],undefined,false);
  assert.equal((await link.next({models:[updated,...models.slice(1)]})).job,null);
  await picker.click();
  await expect(slider).toHaveAttribute('max','4');
  await expect(slider).toHaveAttribute('title','scan · verify.v2 · careful · inspect · audit-v4');
  await expect(panel.locator('.writing-effort-stops span')).toHaveCount(5);
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext','scan');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext','verify.v2');
  await page.keyboard.press('Escape');
  const updatedTask=await job(input,'Please explain this verb.');
  assert.equal(updatedTask.model,'learn-a');
  assert.equal(updatedTask.effort,'verify.v2');
  assert.equal(updatedTask.fast,undefined);
  await reply(updatedTask,{intent:'answer',answer:'A singular subject.'});
  await expect(panel.getByRole('log')).toContainText('A singular subject.');
  assert.equal((await link.next({models})).job,null);
  await picker.click();
  await expect(panel.getByRole('option',{name:/learn-a/})).toBeVisible();
  await expect(slider).toHaveCount(0);
  await page.keyboard.press('Escape');
  console.log('PASS: read, follow-up, live effort changes, fast-only mode, document edit, undo, switch and cancellation.');
  await page.goto(site+'/library/trees');
  await send(page.locator('#tree-source'),'[S [NP Birds] [VP sing]]');
  const node=page.locator('.tree-board [data-tree-node=n2]');
  await expect(node).toHaveAccessibleName('NP');
  await page.getByRole('button',{name:'AI 助手',exact:true}).click();
  const tree=page.locator('.structure-agent');
  await expect(tree.locator('.writing-compose-options .setting-trigger')).toContainText('learn-a');
  const t4=await job(tree.locator('textarea'),'把 n2 的标签改为 NP-SBJ');
  assert.equal(t4.effort,undefined);
  assert.ok(!t4.prompt.includes('She go'));
  const treeInput=JSON.parse(clean(t4).messages.at(-1).content);
  assert.equal(treeInput.instruction,'把 n2 的标签改为 NP-SBJ');
  assert.ok(JSON.stringify(treeInput.tree).includes('NP'));
  assert.equal(treeInput.task,'auto');
  const leaf=treeInput.tree.nodes.find(n=>n.label==='Birds');
  assert.ok(leaf);
  await reply(t4,{intent:'edit',edits:[{op:'set',id:leaf.id,label:'Lost'}]});
  const repair=await link.next({wait:true});
  assert.ok(repair.job);
  const corrected=JSON.parse(clean(repair).messages.at(-1).content);
  assert.equal(corrected.repair.code,'TREE_YIELD');
  await expect(node).toHaveAccessibleName('NP');
  await reply(repair,{intent:'edit',edits:[{op:'set',id:'n2',label:'NP-SBJ'}]});
  await expect(node).toHaveAccessibleName('NP-SBJ');
  await page.getByRole('button',{name:'撤销 · AI 助手',exact:true}).click();
  await expect(node).toHaveAccessibleName('NP');
  await page.goto(site+'/settings/growth');
  await page.locator('.growth-studio [data-tab=create]').click();
  const creator=page.locator('.growth-create');
  await expect(creator.locator('.writing-compose-options .setting-trigger')).toContainText('learn-a');
  const t5=await job(creator.locator('textarea'),'What companion would suit a quiet desk?');
  assert.ok(!t5.prompt.includes('She go')&&!t5.prompt.includes('把 n2 的标签'));
  clean(t5);
  await reply(t5,{answer:'A **fern** would suit a quiet desk.'});
  await expect(creator.getByRole('log').locator('strong')).toHaveText('fern');
  // Seed only the lesson snapshot, then submit and save through the hosted UI without
  // credentials or a helper.
  for (const listening of [false,true]) {
    const name=listening?'a1-listening':'b1-summary-reading';
    const lesson=JSON.parse(await readFile('tests/fixtures/content/'+name+'.json','utf8'));
    const [first,second]=lesson.materials;
    const original=first.questions[0];
    if (listening) first.questions=[{
      id:original.id,blockId:original.blockId,kind:'response',prompt:'Name the object you heard.',
      modelAnswer:'A book',criteria:[original.explanations[0],lesson.goal],explanation:original.explanations[0],
      evidence:original.evidence,hints:original.hints,
    }];
    lesson.materials=[first,second];
    const id=randomUUID(),contentHash=createHash('sha256').update(JSON.stringify(lesson)).digest('hex');
    await page.evaluate(snapshot=>new Promise((resolve,reject)=>{
      const request=indexedDB.open('lingfern');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result,tx=db.transaction('sessions','readwrite');
        tx.objectStore('sessions').add({...snapshot,profileId:'local-guest',position:0,status:'active',
          startedAt:new Date().toISOString(),assistance:{hintLevel:0},leaseUntil:0});
        tx.oncomplete=()=>{db.close();resolve();};
        tx.onabort=()=>{db.close();reject(tx.error);};
      };
    }),{id,contentHash,lesson});
    await page.goto(site+'/learn/'+id);
    const answer=listening?'a book':'Wait for the Friday email.';
    const play=async()=>{
      const audio=page.locator('audio');
      await audio.evaluate(el=>{el.muted=true;});
      await page.locator('.audio-play').click();
      await expect.poll(()=>audio.evaluate(el=>el.ended)).toBe(true);
    };
    const focus=async number=>{
      const card=page.locator('.workspace-card');
      await card.evaluate(el=>{el.open=true;});
      await card.getByRole('button',{name:new RegExp('^'+number+'[.]')}).click();
      return page.locator('.workspace-question').filter({has:page.locator('[id="prompt-'+lesson.materials[number-1].questions[0].id+'"]')});
    };
    await (await focus(1)).getByRole('textbox').fill(answer);
    if (listening) {
      await play();
      await (await focus(2)).getByRole('radio').nth(second.questions[0].answer).check();
      await play();
    } else await (await focus(2)).getByRole('button',{name:'跳过此题'}).click();
    await page.locator('button[type=submit]').click();
    const grading=page.getByRole('region',{name:'AI 批改'});
    await expect(grading).toContainText(t1.model);
    const next=link.next({wait:true});
    await grading.getByRole('button',{name:'批改尚未批改的答案'}).click();
    const task=await next;
    assert.equal(task.model,t1.model);
    assert.ok(!task.prompt.includes('She go') && !task.prompt.includes('quiet desk'));
    const {context}=clean(task);
    assert.equal(context.skill,lesson.skill);
    assert.equal(context.items.length,1);
    const [item]=context.items;
    assert.equal(item.id,original.id);
    assert.equal(item.question,first.questions[0].prompt);
    assert.equal(item.reference,first.questions[0].modelAnswer);
    assert.deepEqual(item.answers,[answer]);
    assert.deepEqual(context.sources,[{id:item.source,text:first.blocks.map(block=>block.text).join('\n\n')}]);
    assert.equal(item.criteria.length,listening?2:3);
    const reason='Hosted '+lesson.skill+' feedback.';
    await reply(task,[{id:item.id,criteria:item.criteria.map(()=>({points:1,reason}))}]);
    await expect(grading).toContainText(listening?'2/2':'3/3');
    await page.reload();
    await expect(page.locator('.api-grade-result')).toContainText(reason);
    await expect(grading.getByRole('button',{name:/^选择模型:/})).toContainText(t1.model);
    const handoff=page.locator('.ai-handoff').first();
    await handoff.locator(':scope > summary').click();
    await handoff.getByRole('checkbox',{name:'材料',exact:true}).uncheck();
    const waiting=link.next({wait:true});
    await handoff.getByRole('button',{name:/发送预览内容并提问.*learn-b/}).click();
    const ask=await waiting;
    assert.equal(ask.model,t1.model);
    const chat=clean(ask).messages;
    assert.equal(chat.length,1);
    const {practice}=JSON.parse(chat[0].content);
    assert.equal(practice.skill,lesson.skill);
    assert.ok(!practice.sections.some(s=>s.label==='材料'));
    assert.ok(practice.sections.some(s=>s.text===answer));
    await reply(ask,{intent:'answer',answer:'Only this selected preview.'});
    await expect(handoff.locator('.ai-import .ai-preview')).toContainText('Only this selected preview.');
    await expect(grading).toContainText(listening?'2/2':'3/3');
    console.log('PASS: hosted '+lesson.skill+' with first Writing model, submission, grading, reload and selective feedback.');
  }
  await page.goto(site+'/settings#mcp');
  await expect(overview.locator('.assistant-agent-state')).toContainText('已连接');
  await expect(overview.locator('.assistant-agent-state')).toContainText(link.name);
  await expect(overview.locator('.assistant-model')).toHaveText('learn-a');
  await expect(overview).toContainText('阅读和听力批改另用模型');
  for (const secret of [group,paired.id,invite.ticket,token.slice(7)]) assert.ok(!(await overview.innerHTML()).includes(secret));
  await overview.getByRole('link',{name:'AI 助手'}).click();
  const defaults=page.locator('.api-defaults .setting-trigger');
  await expect(defaults.nth(0)).toContainText('learn-b');
  await expect(defaults.nth(1)).toContainText('learn-a');
  for (const row of [2,3]) await expect(defaults.nth(row)).toContainText('使用全局默认模型');
  if (!await card.evaluate(el=>el.open)) await card.locator('summary').click();
  await expect(card).toContainText(link.name);
  await card.getByRole('button',{name:'断开连接'}).click();
  await expect(card.getByRole('button',{name:'连接',exact:true})).toBeVisible();
  await page.goto(site+'/settings#mcp');
  await expect(overview.locator('.assistant-agent-state')).toContainText('已断开');
  await expect(overview.locator('.assistant-overview .error')).toContainText('模型不可用');
  await expect(overview).not.toContainText(link.name);
  console.log('PASS: hosted settings card, copied endpoint, shared model, overrides and disconnection.');
  await assert.rejects(link.next({}));
  assert.equal(await db.prepare('SELECT 1 FROM mcp_agent_pair_parts').first(),null);
  assert.equal(await db.prepare('SELECT 1 FROM mcp_agent_pairs').first(),null);
  assert.deepEqual(errors,[]);
  assert.ok(requests.every(([,status])=>status===200));
  console.log('PASS: tree edit and undo, companion, module isolation, revocation and encrypted queue cleanup.');
  // Runners downloaded before the combined claim must remain usable. A
  // ticket without a catalogue is not enough to advertise a live model.
  const headers={Origin:site,Cookie:cookie,'X-Lingfern-Group':group};
  const ticket=randomUUID();
  const legacy=await (await fixture(site+pairPath,post({action:'invite',ticket},headers))).json();
  const old=await (await fixture(site+pairPath,post({action:'claim',ticket,client:'External'}))).json();
  assert.deepEqual(Object.keys(old).sort(),['name','token']);
  assert.deepEqual(await channels(headers),[]);
  const version='2026-07-28';
  const rpc=async(method,name)=>{
    const params={_meta:{'io.modelcontextprotocol/protocolVersion':version,'io.modelcontextprotocol/clientCapabilities':{}},
      ...(name && {name,arguments:{models}})};
    const result=await fixture(site+'/mcp',post({jsonrpc:'2.0',id:1,method,params},{
      Authorization:'Bearer '+old.token,Accept:'application/json, text/event-stream',
      'MCP-Protocol-Version':version,'Mcp-Method':method,...(name && {'Mcp-Name':name}),
    }));
    return (await result.json()).result;
  };
  assert.deepEqual((await rpc('tools/list')).tools.map(row=>row.name).sort(),['agent_next','agent_reply']);
  assert.deepEqual((await rpc('tools/call','agent_next')).structuredContent,{job:null});
  assert.equal((await channels(headers))[0].id,legacy.id);
  assert.equal((await fixture(site+pairPath,post({action:'disconnect',id:legacy.id},headers))).status,200);
  console.log('PASS: single-request registration and compatibility with separate claim, discovery and registration.');
} finally {
  await browser?.close();
  await runtime.dispose();
}
