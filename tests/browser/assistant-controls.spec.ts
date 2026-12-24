import { expect, test, type Locator, type Page } from '@playwright/test';
import { openWritingPanels } from './writing-workspace';
import { expectPickerAlignment } from './picker';

const origin = 'http://127.0.0.1:8787';
test.use({ serviceWorkers: 'block', colorScheme: 'dark' });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/ai/agents*', route => route.fulfill({ json: { authorized: false, pairing: true, channels: [] } }));
  await page.route('**/api/writing/models', route => route.fulfill({ json: { models: [{id:'study-pro'}, {id:'study-mini'}] } }));
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{
    writeText: async (text: string) => { Reflect.set(window, 'address', text); },
  }}));
});

async function credential(page: Page) {
  await page.goto(origin+'/settings/assistant');
  await page.locator('.writing-add-credential').click();
  const form = page.locator('.writing-model-form');
  await form.getByRole('button',{name:/^服务商:/}).click();
  await page.getByRole('option',{name:'自定义（OpenAI 兼容）'}).click();
  await form.getByLabel('基础 URL').fill('https://api.deepseek.com');
  await form.getByLabel('API 密钥',{exact:true}).fill('synthetic-local-ab46');
  await form.getByRole('button',{name:'添加密钥'}).click();
  await page.getByRole('checkbox',{name:/^study-pro/}).check();
  await page.getByRole('button',{name:'添加所选模型'}).click();
  await expect(page.locator('.api-defaults')).toContainText('study-pro');
  await page.evaluate(()=>scrollTo(0, 0));
}

async function chevron(summary: Locator) {
  await expect(summary).toBeVisible();
  const geometry = await summary.evaluate(el => {
    const css = getComputedStyle(el, '::after');
    const rect = el.getBoundingClientRect();
    const marker = parseFloat(css.width);
    return { display: getComputedStyle(el).display, position: css.position,
      square: marker === parseFloat(css.height) && marker >= 6,
      target: rect.width >= 44 && rect.height >= 44,
      border: parseFloat(css.borderRightWidth) > 0 && parseFloat(css.borderBottomWidth) > 0 };
  });
  expect(geometry).toEqual({display:'flex',position:'static',square:true,target:true,border:true});
}

for (const surface of ['settings', 'trees']) test(`API opens one picker next to its value in ${surface}`, async ({page}) => {
  await page.setViewportSize({width:1512,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  if (surface === 'settings') {
    await page.goto(origin+'/settings/assistant');
    await page.locator('.writing-add-credential').click();
  } else {
    await page.goto(origin+'/library/trees');
    await page.getByRole('button',{name:'AI 助手',exact:true}).click();
    const panel=page.locator('#structure-assistant');
    await panel.getByRole('button',{name:'助手设置'}).click();
    await panel.getByRole('menuitem',{name:'API 设置'}).click();
  }
  const form=page.locator('.writing-model-form');
  const api=form.getByRole('button',{name:/^API: /});
  await expect(form.getByText('Chat Completions',{exact:true})).toHaveCount(1);
  await expect(form.getByRole('button',{name:/^HTTP:/})).toHaveCount(0);
  for (const mode of ['Responses','Chat Completions']) {
    await api.click();
    const menu=form.getByRole('listbox',{name:'API',exact:true});
    await expect(menu).toBeVisible();
    const anchor=(await api.boundingBox())!, box=(await menu.boundingBox())!;
    expect(Math.abs(anchor.x+anchor.width-box.x-box.width)).toBeLessThan(1);
    await menu.getByRole('option',{name:mode}).click();
    await expect(api).toHaveAccessibleName('API: '+mode);
    await expect(api).toBeFocused();
  }
  await form.getByRole('button',{name:/^服务商:/}).click();
  await form.getByRole('option',{name:'Anthropic'}).click();
  await expect(api).toHaveCount(0);
  await expect(form.locator('[name=apiMode],[name=authHeader]')).toHaveCount(0);
});

test('an API model leaves one Agent prompt and all model selectors open beside the value', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/ai/agents*', route => route.fulfill({json:{authorized:true,channels:[{
    id:'83265448-a98f-4fe2-95d9-5781770024c4', name:'Synthetic', models:[{agent:'external', model:'test-fast'}],
  }]}}));
  await credential(page);
  const probe = page.locator('.model-probe');
  await probe.locator('summary').click();
  await expect(probe.locator('.setting-trigger')).toHaveCount(2);
  for (const trigger of await probe.locator('.setting-trigger').all()) {
    await trigger.click();
    await expectPickerAlignment(trigger, 'end');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
  const agent = page.locator('.agent-settings');
  await agent.locator('summary').click();
  const model = agent.locator('.setting-trigger');
  await expect(model).toHaveAccessibleName('选择模型');
  await expect(model.getByText('选择模型', {exact:true}).filter({visible:true})).toHaveCount(1);
  await model.click();
  await agent.getByRole('option',{name:/test-fast/}).click();
  await expect(model).toHaveAccessibleName(/test-fast/);
  await model.click();
  await expectPickerAlignment(model, 'end');
});

test('the key selector, edit and remove have independent hover, keyboard and touch feedback', async ({ page, browserName }) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await credential(page);
  const row = page.locator('.writing-credential');
  const open = row.locator('.writing-credential-open');
  const controls = row.locator('button');
  await expect(controls).toHaveCount(3);
  const rest = 'rgba(0, 0, 0, 0)';
  await expect(open).toHaveAttribute('aria-expanded','true');
  await page.mouse.move(0, 0);
  const bounds = await controls.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  for (const box of bounds) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  for (const [index, item] of (await controls.all()).entries()) {
    await item.hover();
    await expect(row).toHaveCSS('background-color',rest);
    await expect(item).not.toHaveCSS('background-color',rest);
    for (const [other, sibling] of (await controls.all()).entries())
      if (index!==other) await expect(sibling).toHaveCSS('background-color',rest);
    await page.mouse.move(0,0);
    await item.dispatchEvent('pointerdown',{isPrimary:true,pointerType:'touch',pointerId:3});
    await expect(item).not.toHaveCSS('background-color',rest);
    await expect(row).toHaveCSS('background-color',rest);
    await item.dispatchEvent('pointercancel',{pointerId:3});
    await expect(item).toHaveCSS('background-color',rest);
  }
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await page.locator('.writing-add-credential').press(tab);
  for (const [index, item] of (await controls.all()).entries()) {
    await expect(item).toBeFocused();
    await expect(item).toHaveCSS('outline-style','solid');
    await expect(item).not.toHaveCSS('background-color',rest);
    for (const [other, sibling] of (await controls.all()).entries())
      if (index!==other) await expect(sibling).toHaveCSS('background-color',rest);
    await expect(row).toHaveCSS('background-color',rest);
    await page.keyboard.press(tab);
  }
  await open.click();
  await expect(open).toHaveAttribute('aria-expanded','false');
  await page.mouse.move(0,0);
  await expect(row).toHaveCSS('background-color',rest);
  await expect(open).toHaveCSS('background-color',rest);
  expect(await controls.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()))).toEqual(bounds);
});

test('fast add and cancel keep the whole trigger visible, retain the folding form and discard its secret',async({page})=>{
  await credential(page);
  await page.locator('.writing-credential-open').click();
  await page.locator('.writing-credential').evaluate(el=>Promise.allSettled(el.closest('li')!.getAnimations({subtree:true}).map(a=>a.finished)));
  const add=page.locator('.writing-add-credential');
  for (const width of [1512,375]) {
    await page.setViewportSize({width,height:900});
    await add.hover();
    const result=await add.evaluate(async target=>{
      const trigger=target as HTMLButtonElement;
      const original=trigger.getBoundingClientRect();
      const shell=document.getElementById(trigger.getAttribute('aria-controls')!)!;
      const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      const inspect=()=>{
        const r=trigger.getBoundingClientRect();
        const solid=[r.top+2,r.bottom-2].every(y=>trigger.contains(document.elementFromPoint(r.left+r.width/2,y)));
        const moved=['x','y','width','height'].some(key=>Math.abs(Reflect.get(r,key)-Reflect.get(original,key))>0.5);
        return {solid,moved};
      };
      const states=[];
      for (let i=0;i<6;i++) {
        trigger.click();
        for(let j=0;j<3;j++) { await frame(); states.push(inspect()); }
      }
      await Promise.allSettled(shell.getAnimations().map(a=>a.finished));
      return states;
    });
    expect(result.filter(s=>s.moved || !s.solid)).toEqual([]);
    await expect(add).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('.writing-model-form')).toHaveCount(0);
    await add.click();
    const form=page.locator('.writing-model-form');
    await form.getByLabel('API 密钥',{exact:true}).fill('synthetic-for-cancellation');
    await page.locator('.api-new-key').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    const during=await add.evaluate(async el=>{
      const shell=document.getElementById(el.getAttribute('aria-controls')!)!;
      const start=shell.getBoundingClientRect().height;
      (el as HTMLButtonElement).click();
      await new Promise(requestAnimationFrame);
      const transition=shell.getAnimations().find(a=>a instanceof CSSTransition && a.transitionProperty==='grid-template-rows')!;
      transition.pause();
      transition.currentTime=60;
      const input=shell.querySelector<HTMLInputElement>('.writing-secret')!;
      const mid={start,height:shell.getBoundingClientRect().height,inert:shell.inert,empty:input.value==='',mounted:input.isConnected};
      transition.play();
      return mid;
    });
    expect(during).toMatchObject({inert:true,empty:true,mounted:true});
    expect(during.height).toBeGreaterThan(0);
    expect(during.height).toBeLessThan(during.start);
    await expect(form).toHaveCount(0);
  }
  expect(await page.pageErrors()).toEqual([]);
});

test('leaving MCP during discovery ends the session and a late response cannot enter the next visit',async({page})=>{
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  const events:string[]=[];
  await page.route('**/api/writing/mcp',async route=>{
    const {message,session,close,token}=route.request().postDataJSON();
    expect(token).toBe('temporary-tool-only');
    events.push(close?'close':message.method);
    if(close) {
      expect(session).toBe('fixture-session');
      return route.fulfill({json:{closed:true}});
    }
    if(message.method==='server/discover') return route.fulfill({status:409,json:{error:'MCP_LEGACY'}});
    if(message.method==='tools/list') await pending;
    const result=message.method==='initialize'?{protocolVersion:'2025-11-25',capabilities:{tools:{}}}
      : {tools:[{name:'late-result',inputSchema:{type:'object'}}]};
    await route.fulfill({json:{session:'fixture-session',message:message.id?{jsonrpc:'2.0',id:message.id,result}:null}});
  });
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const rail=page.locator('#writing-assistant');
  const open=async()=>{
    await rail.getByRole('button',{name:'助手设置'}).click();
    await rail.getByRole('menuitem',{name:'MCP 服务'}).click();
  };
  await open();
  const settings=rail.getByRole('region',{name:'MCP 服务'});
  const url=settings.getByLabel('HTTPS URL');
  await url.fill('https://tools.example/mcp');
  const token=settings.getByLabel('MCP 令牌');
  await token.fill('temporary-tool-only');
  await settings.getByRole('button',{name:'连接',exact:true}).click();
  try {
    await expect.poll(()=>events.at(-1)).toBe('tools/list');
    await rail.getByRole('button',{name:'关闭',exact:true}).click();
    await expect(settings).toHaveCount(0);
    await expect.poll(()=>events).toEqual(['server/discover','initialize','notifications/initialized','tools/list','close']);
    await openWritingPanels(page,'assistant');
    await open();
    await expect(url).toHaveValue('');
    await url.fill('https://tools.example/mcp');
  } finally { release(); }
  await expect(token).toHaveValue('');
  await expect(settings.locator('.mcp-list')).toHaveCount(0);
  await expect(rail.locator('.mcp-chip')).toHaveCount(0);
  expect(await page.pageErrors()).toEqual([]);
});

test('opening a key silently checks the catalogue without flashing a manual form or discarding the last list',async({page})=>{
  await credential(page);
  await page.reload();
  const key=page.locator('.writing-credential-open');
  await expect(key).toHaveAttribute('aria-expanded','false');
  const panel=page.locator('.writing-model-discover');
  const refresh=panel.getByRole('button',{name:'获取可用模型',exact:true});
  const manual=panel.getByRole('textbox',{name:'手动输入模型 ID'});
  const replies: Array<() => void> = [];
  await page.route('**/api/writing/models',async route=>{
    await new Promise<void>(resolve=>replies.push(resolve));
    if (replies.length===3) return route.fulfill({status:401,json:{status:401,reason:'auth'}});
    return route.fulfill({json:{models:[{id:'study-pro'},{id:'new-'+replies.length}]}});
  });
  await page.evaluate(()=>{
    const keys=document.querySelector('.api-keys')!;
    const frames:string[]=[];
    const observer=new MutationObserver(()=>{
      if(keys.textContent?.includes('正在获取'))frames.push('loading');
      if(keys.querySelector('.writing-model-actions button:disabled'))frames.push('disabled');
      if(keys.querySelector('.writing-model-manual'))frames.push('manual');
    });
    observer.observe(keys,{subtree:true,childList:true,characterData:true,attributeFilter:['disabled']});
    Reflect.set(window,'stopOpeningCheck',()=>{observer.disconnect();return frames;});
  });
  for (const n of [1,2]) {
    await key.click();
    await expect.poll(()=>replies.length).toBe(n);
    await expect(refresh).toHaveAttribute('aria-busy','false');
    await expect(refresh).toBeEnabled();
    await expect(manual).toHaveCount(0);
    await expect(panel.getByRole('button',{name:'手动输入模型 ID'})).toBeEnabled();
    if (n===2) await expect(panel.getByText('new-1')).toBeVisible();
    replies[n-1]();
    await expect(refresh).toBeEnabled();
    await expect(panel.getByText('new-'+n)).toBeVisible();
    if (n===1) await key.click();
  }
  await expect(panel.getByText('new-1')).toHaveCount(0);
  expect(await page.evaluate(()=>Reflect.get(window,'stopOpeningCheck')())).toEqual([]);
  await refresh.click();
  await expect.poll(()=>replies.length).toBe(3);
  await expect(panel.getByRole('button',{name:'正在获取…'})).toBeDisabled();
  replies[2]();
  await expect(panel.getByRole('alert')).toContainText('HTTP 401');
  await expect(manual).toBeEditable();
  await expect(refresh).toBeEnabled();
  await key.click();
  await key.click();
  await expect.poll(()=>replies.length).toBe(4);
  await expect(refresh).toBeEnabled();
  await panel.getByRole('button',{name:'手动输入模型 ID'}).click();
  await manual.fill('chosen-manually');
  replies[3]();
  await expect(panel.locator('.writing-model-status')).toBeVisible();
  await expect(manual).toHaveValue('chosen-manually');
  expect(await page.pageErrors()).toEqual([]);
});

test('a refresh during automatic model discovery uses the pending request in Writing',async({page})=>{
  await credential(page);
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const rail=page.locator('#writing-assistant');
  let requests=0, release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/writing/models',async route=>{
    requests++;
    await pending;
    await route.fulfill({json:{models:[{id:'study-latest'}]}});
  });
  await rail.getByRole('button',{name:'助手设置'}).click();
  await rail.getByRole('menuitem',{name:'模型设置'}).click();
  const refresh=rail.locator('.writing-model-actions button').first();
  try {
    await expect.poll(()=>requests).toBe(1);
    await expect(refresh).toBeEnabled();
    await refresh.click();
    await expect(refresh).toHaveText('正在获取…');
    await expect(refresh).toBeDisabled();
    await expect(refresh).toHaveAttribute('aria-busy','true');
  } finally { release(); }
  await expect(rail.getByText('study-latest')).toBeVisible();
  await expect(refresh).toBeEnabled();
  expect(requests).toBe(1);
});

test('model and MCP views share one sidebar and keep arrows and copy controls stable',async({page})=>{
  await page.setViewportSize({width:1512,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await credential(page);
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const rail=page.locator('#writing-assistant');
  await rail.getByRole('button',{name:'助手设置'}).click();
  await rail.getByRole('menuitem',{name:'模型设置'}).click();
  const settings=rail.locator('.writing-chat-settings:visible');
  const modelRect=await settings.boundingBox();
  const back=rail.getByRole('button',{name:'返回',exact:true});
  const controlRect=await back.boundingBox();
  const probe=settings.locator('.model-probe');
  await chevron(settings.locator('.agent-settings > summary'));
  await chevron(probe.locator('summary'));
  await chevron(settings.locator('.api-backup > summary'));
  await probe.locator('summary').click();
  const triggers=probe.locator('.setting-trigger');
  await expect(triggers).toHaveCount(2);
  for(const control of await triggers.all()) {
    const free=await control.evaluate(el=>{
      const text=el.querySelector('bdi')!.getBoundingClientRect(), bounds=el.getBoundingClientRect();
      const arrow=getComputedStyle(el,'::after');
      return bounds.right-text.right-parseFloat(arrow.right)-parseFloat(arrow.width);
    });
    expect(free).toBeGreaterThanOrEqual(6);
  }
  await rail.getByRole('button',{name:'返回',exact:true}).click();
  await rail.getByRole('button',{name:'助手设置'}).click();
  await rail.getByRole('menuitem',{name:'MCP 服务'}).click();
  const mcp=rail.getByRole('region',{name:'MCP 服务'});
  await expect(mcp).toBeVisible();
  await expect(page.locator('dialog.assistant-mcp')).toHaveCount(0);
  expect(await mcp.boundingBox()).toEqual(modelRect);
  expect(await back.boundingBox()).toEqual(controlRect);
  await expect(mcp.locator('details,summary')).toHaveCount(0);
  await expect(mcp.getByRole('heading')).toHaveText(['外部 Agent','外部工具']);
  await expect(mcp.locator('.mcp-servers')).toBeVisible();
  await expect(mcp.getByLabel('HTTPS URL')).toBeEditable();
  const address=mcp.locator('.sharing-endpoint');
  await expect(address).toHaveText(origin+'/mcp');
  for(const width of [1512,390,360,320]) {
    await page.setViewportSize({width,height:800});
    const row=mcp.locator('.mcp-endpoint-field');
    const initial=(await row.boundingBox())!;
    const copy=row.locator('button');
    await copy.click();
    await expect(copy.getByRole('status')).toHaveText('已复制');
    expect(await page.evaluate(()=>Reflect.get(window,'address'))).toBe(origin+'/mcp');
    expect((await row.boundingBox())!.height).toBe(initial.height);
    expect(initial.height).toBeLessThanOrEqual(50);
    expect(await address.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    expect(await mcp.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await back.click();
  await expect(mcp).toHaveCount(0);
  await expect(rail.locator('.writing-chat-compose')).toBeVisible();
  expect(await page.pageErrors()).toEqual([]);
});
