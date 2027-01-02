import { expect, test, type Page } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { selectPicker } from './picker';

const endpoint = 'http://127.0.0.1:8787/mcp';
const keyId = 'aba500b1-c219-42de-8f1f-987654321abc';
const agentId = '0a42a047-8995-4ec1-8433-f1b208ec391a';
const group = '1d0b06fa-2bf6-4de7-be02-caf329f37c11';
const key = 'fixture-credential-hQ89';
const target = '/settings#mcp';
test.use({ serviceWorkers: 'block' });

async function configure(page: Page, mixed = false) {
  await page.evaluate(async ({ key, keyId, mixed }) => {
    const [{ db }, { saveAiKey }, { writeApiSettings }, { saveExtensions }] = await Promise.all([
      import('/src/data/db.ts' as string), import('/src/data/aiVault.ts' as string),
      import('/src/data/apiSettings.ts' as string), import('/src/app/writing/extensionRecords.ts' as string),
    ]);
    const profile = (await db.table('settings').get('activeProfile')).value;
    const gateway = { provider: 'custom', baseUrl: 'https://api.deepseek.com/v1' };
    await saveAiKey(profile, { ...gateway, id: keyId, key, label: '' });
    const models = ['deepseek-chat', 'deepseek-reasoner'].map(model => ({ ...gateway, model, credentialId: keyId }));
    const writing = 'mcp/codex/study-pro';
    await writeApiSettings(profile, (prior: object) => ({
      ...prior, models, defaultModel: 'custom/deepseek-chat#' + keyId,
      choices: mixed ? { writing, listening: 'custom/deepseek-reasoner#' + keyId } : {},
      ...(mixed && { writingEffort: { modelId: writing, level: 'high' } }),
    }));
    await saveExtensions(profile, ...['dictionary.example', 'archive.example'].map((name, index) => ({
      id: crypto.randomUUID(), name, kind: 'mcp', enabled: !index,
      content: JSON.stringify({ url: 'https://' + name + '/private-path' }), description: '', files: [],
    })));
  }, { key, keyId, mixed });
}

async function mockDirectory(page: Page) {
  const requests: string[] = [];
  const state = { up: true, fail: false, model: 'study-pro', name: 'Codex', supportsFast: true };
  await page.addInitScript(({ agentId, group }) => {
    sessionStorage.setItem('lingfern-mcp-agent:local-guest', JSON.stringify({ id: agentId }));
    sessionStorage.setItem('lingfern-mcp-agent:local-guest:group', group);
  }, {agentId, group});
  await page.route('**/api/ai/agents?discover=1', route => {
    const request = route.request();
    expect(request.headers()['x-lingfern-group']).toBe(group);
    expect(request.method()).toBe('GET');
    expect(request.postData()).toBeNull();
    requests.push(request.url());
    if (state.fail) return route.fulfill({ status: 503, json: { error: 'AGENT_FAILED' } });
    return route.fulfill({ json: { authorized: false, pairing: true, channels: !state.up ? [] : [{
      id: agentId, name: state.name, paired: true, models: [
        { agent: 'codex', model: state.model, ...(state.supportsFast && { fast: true, effort: { levels: ['medium', 'high'] } }) },
        { agent: 'codex', model: 'study-mini' },
      ],
    }] } });
  });
  return { state, requests };
}

test('the settings card follows key, assignment and tool changes from another tab without a model or sharing request', async ({ page, context }) => {
  const sent: string[] = [];
  await context.route(/\/api\/(writing|ai)\//, route => { sent.push(route.request().url()); return route.abort(); });
  await page.goto(target);
  const card = page.locator('#mcp');
  await expect(card.locator('.sharing-endpoint')).toBeVisible();
  await expect(card.locator(':scope > p')).toHaveCount(0);
  await expect(card.locator('.assistant-overview')).toHaveCount(0);
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.locator('#mcp .sharing-endpoint')).toBeVisible();
  await configure(other);
  await expect(card.locator('.assistant-model')).toHaveText('deepseek-chat');
  await expect(card.locator('.assistant-overview p')).toHaveCount(0);
  await expect(card.locator('.api-provider-list')).toContainText('api.deepseek.com');
  await expect(card).not.toContainText('dictionary.example');
  expect(sent).toEqual([]);
  await other.route('**/api/ai/agents?discover=1',route=>route.fulfill({json:{authorized:false,channels:[]}}));
  await other.locator('#mcp a').click();
  const tools=other.locator('.api-tools > summary');
  const defaults=other.locator('.api-defaults .setting-trigger');
  await expect(tools).toContainText('已启用 1 / 2');
  await expect(other.locator('.api-saved-models > summary')).toContainText('2');
  const html = await card.innerHTML();
  for (const hidden of [key, keyId, key.slice(-4), 'private-path']) expect(html).not.toContain(hidden);
  await other.evaluate(async keyId => {
    const { db } = await import('/src/data/db.ts' as string);
    const { renameAiKey } = await import('/src/data/aiVault.ts' as string);
    const { chooseApiModel } = await import('/src/app/api/useApiSettings.ts' as string);
    const profile = (await db.table('settings').get('activeProfile')).value;
    await chooseApiModel(profile, 'reading', 'custom/deepseek-reasoner#' + keyId);
    await renameAiKey(profile, keyId, 'Lab account', false);
    await db.table('writingExtensions').where('profileId').equals(profile).modify({ enabled: false });
  }, keyId);
  await expect(defaults.nth(2)).toContainText('deepseek-reasoner');
  await expect(defaults.nth(3)).toContainText('使用全局默认模型');
  await expect(card.locator('.api-provider-list')).toContainText('Lab account');
  await expect(tools).toContainText('已启用 0 / 2');
  await expect(card.locator('.assistant-overview')).toContainText('密钥已停用');
  await other.evaluate(async keyId => {
    const { db } = await import('/src/data/db.ts' as string);
    const { renameAiKey } = await import('/src/data/aiVault.ts' as string);
    const profile = (await db.table('settings').get('activeProfile')).value;
    await renameAiKey(profile, keyId, '', true);
  }, keyId);
  await expect(card.locator('.assistant-overview')).toContainText('阅读批改另用模型');
  await expect(card).not.toContainText('Lab account');
  await expect(card).not.toContainText(key.slice(-4));
  expect(sent).toEqual([]);
  await other.close();
});

test('the overview refreshes live model capabilities, declines stale recipients and recovers after going offline', async ({page, context}) => {
  const {state,requests}=await mockDirectory(page);
  await page.goto(target);
  const card=page.locator('#mcp');
  const agent=card.locator('.assistant-agent-state'), writing=card.locator('.assistant-model');
  const check=()=>page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(agent).toContainText('已连接');
  await configure(page,true);
  await expect(writing).toContainText('study-pro');
  await expect(agent).toContainText('Codex');
  await expect(card).toContainText('阅读和听力批改另用模型');
  await expect(card).not.toContainText(/思考强度|快速模式|密钥|deepseek|dictionary.example|Chat Completions/);
  for (const secret of [key, keyId, agentId, group]) expect(await card.innerHTML()).not.toContain(secret);
  state.supportsFast=false;
  await check();
  await expect.poll(()=>requests.length).toBeGreaterThan(1);
  await expect(card.locator('.assistant-model')).toHaveText('study-pro');
  state.model='other';
  await check();
  await expect(card).toContainText('模型不可用');
  await expect(writing).not.toContainText('other');
  state.model='study-pro';
  state.fail=true;
  await check();
  await expect(agent).toContainText('状态获取失败');
  await expect(agent).not.toContainText('已连接');
  await context.setOffline(true);
  await expect(agent).toContainText('已离线');
  state.fail=false;
  await context.setOffline(false);
  await expect(agent).toContainText('已连接');
  await expect(card).not.toContainText('模型不可用');
  state.up=false;
  // The visible card must detect expiry even without a navigation or focus event.
  await expect(agent).toContainText('未连接',{timeout:12000});
  await expect(card).toContainText('模型不可用');
  expect(requests.length).toBeGreaterThanOrEqual(6);
});

test('one Worker endpoint is shown and copied by the summary, setup view and invitation', async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{ configurable:true, value:{
    writeText:async (value:string)=>{Reflect.set(window,'copied',value);},
  }}));
  await page.route('**/api/ai/agents?discover=1',route=>route.fulfill({json:{authorized:false,channels:[],pairing:true}}));
  await page.route('**/api/ai/agents/pair',route=>route.fulfill({json:{created:true}}));
  await page.goto(target);
  for (const area of ['#mcp','.agent-settings']) {
    const scope=page.locator(area);
    if (area!== '#mcp') await scope.locator('summary').click();
    await expect(scope.locator('.sharing-endpoint')).toHaveText(endpoint);
    await page.evaluate(()=>Reflect.deleteProperty(window,'copied'));
    await scope.getByRole('button',{name:'复制地址'}).click();
    expect(await page.evaluate(()=>Reflect.get(window,'copied'))).toBe(endpoint);
    if (area==='#mcp') await scope.getByRole('link',{name:'AI 助手'}).click();
  }
  await page.getByRole('button',{name:'复制接入提示词'}).click();
  await expect(page.locator('.agent-settings').getByRole('button',{name:'已复制',exact:true})).toBeVisible();
  const setup=await page.evaluate(()=>Reflect.get(window,'copied'));
  const invite=JSON.parse(setup.match(/const invite = (.+)/)[1]);
  expect(invite.endpoint).toBe(endpoint);
  expect(invite.site).toBe(new URL(endpoint).origin);
  await page.locator('.settings-subheading .about-back').click();
  await expect(page.locator('#mcp .assistant-agent-state')).toContainText('正在等待 Agent');
  expect(await page.locator('#mcp').innerHTML()).not.toContain(invite.ticket);
});

test('a verified invitation remains selectable when clipboard access is denied',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{get(){throw new DOMException('Blocked','NotAllowedError');}}));
  await page.route('**/api/ai/agents?discover=1',route=>route.fulfill({json:{authorized:false,channels:[],pairing:true}}));
  await page.route('**/api/ai/agents/pair',route=>route.fulfill({json:{created:true}}));
  await page.goto(target);
  await page.locator('#mcp').getByRole('link',{name:'AI 助手'}).click();
  await page.locator('.agent-settings summary').click();
  await page.getByRole('button',{name:'复制接入提示词'}).click();
  const manual=page.getByRole('textbox',{name:'复制接入提示词'});
  await expect(manual).toBeFocused();
  await expect(manual).toHaveValue(/const invite = /);
  expect(await manual.evaluate((el:HTMLTextAreaElement)=>el.selectionStart===0 && el.selectionEnd===el.value.length)).toBe(true);
});

test('a single native agent is ready without a picker and keeps its model when only Reading changes', async({page})=>{
  const discovery = '**/api/ai/agents?discover=1';
  await page.route(discovery,route=>route.fulfill({json:{authorized:true,channels:[{
    id:agentId,name:'Synthetic',models:[{agent:'external',model:'ready'},{agent:'external',model:'review'}],
  }]}}));
  const [response] = await Promise.all([page.waitForResponse(discovery), page.goto('/settings/assistant')]);
  expect(response.ok()).toBe(true);
  const defaults=page.locator('.api-defaults .setting-trigger');
  await expect(defaults.first()).toHaveAttribute('data-value','mcp/external/ready');
  const saved=()=>page.evaluate(async()=>{
    const {readApiSettings}=await import('/src/data/apiSettings.ts' as string);
    return readApiSettings('local-guest');
  });
  expect(await saved()).toBeUndefined();
  await defaults.nth(2).click();
  await page.getByRole('option',{name:/review/}).click();
  await expect(defaults.nth(2)).toHaveAttribute('data-value','mcp/external/review');
  await expect(defaults.first()).toHaveAttribute('data-value','mcp/external/ready');
  expect(await saved()).toMatchObject({defaultModel:'mcp/external/ready',choices:{reading:'mcp/external/review'}});
});

test('the original tab remembers a pending invitation across reload, including concurrent clients', async({page})=>{
  const channels:{id:string;name:string;paired:true;models:{agent:string;model:string}[]}[]=[];
  const tasks:string[]=[];
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}}));
  await page.route('**/api/ai/agents/pair/*',route=>{tasks.push(route.request().url());return route.abort();});
  await page.route('**/api/ai/agents?discover=1',route=>route.fulfill({json:{authorized:false,channels,pairing:true}}));
  await page.route('**/api/ai/agents/pair',route=>route.fulfill({json:{created:true,id:agentId}}));
  await page.goto('/settings/assistant');
  const agent=page.locator('.agent-settings');
  await agent.locator('summary').click();
  await agent.getByRole('button',{name:'复制接入提示词'}).click();
  await expect(agent.getByRole('button',{name:'已复制',exact:true})).toBeVisible();
  await page.locator('.settings-subheading .about-back').click();
  const status=page.locator('#mcp .assistant-agent-state');
  await expect(status).toContainText('正在等待 Agent');
  channels.push({id:keyId,name:'Synthetic',paired:true,models:[{agent:'external',model:'other'}]});
  await page.reload();
  await expect(status).toContainText('正在等待 Agent');
  channels.push({...channels[0],id:agentId,models:[{agent:'external',model:'intended'}]});
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#mcp .assistant-model')).toHaveText('intended');
  await expect(status).toContainText('已连接');
  channels.pop();
  await page.reload();
  await expect(status).toContainText('请选择 Agent');
  await expect(page.locator('#mcp')).toContainText('模型不可用');
  expect(tasks).toEqual([]);
});

test('mixed assignments stay readable in every language with long credentials, narrow screens and RTL', async({page})=>{
  test.setTimeout(90000);
  const {state}=await mockDirectory(page);
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await page.goto(target);
  const card=page.locator('#mcp');
  await expect(card.locator('.assistant-agent-state')).toContainText('已连接');
  await configure(page,true);
  await expect(card.locator('.assistant-model')).toContainText('study-pro');
  const capture=async (name:string)=> {
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready);
    await card.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    const covered=await card.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return [box.top+14,box.bottom-14].some(y=>!el.contains(document.elementFromPoint(box.left+box.width/2,y)));
    });
    expect(covered).toBe(false);
    const height=await card.evaluate(el=>el.getBoundingClientRect().height);
    expect(height).toBeLessThan(260);
    await card.screenshot({path:'output/playwright/assistant-summary-'+name+'.png',animations:'disabled'});
  };
  await capture('dark');
  await page.setViewportSize({width:375,height:960});
  await capture('mobile');
  await page.emulateMedia({colorScheme:'light'});
  await page.setViewportSize({width:1366,height:950});
  await capture('light');
  state.name='Agent-'+ 'x'.repeat(110);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(card).toContainText(state.name);
  await page.evaluate(async keyId=>{
    const { db }=await import('/src/data/db.ts' as string);
    const { renameAiKey }=await import('/src/data/aiVault.ts' as string);
    const profile=(await db.table('settings').get('activeProfile')).value;
    await renameAiKey(profile,keyId,'Gateway'+'G'.repeat(71));
  },keyId);
  const picker=page.locator('.settings-language .setting-trigger');
  for (const locale of Object.keys(languagePacks) as (keyof typeof languagePacks)[]) {
    await selectPicker(page,(await picker.getAttribute('aria-label'))!,locale);
    await expect(card).toContainText(languagePacks[locale].api.summary.both);
    await expect(card).toContainText(languagePacks[locale].writing.connected);
    for (const width of [320,620,1366]) {
      await page.setViewportSize({width,height:920});
      const clipped=await card.evaluate(root=>[root,...root.querySelectorAll('.assistant-current,.assistant-model,.assistant-agent-state,.sharing-endpoint')].filter(el=>
        el.scrollWidth>el.clientWidth+1 || el.getBoundingClientRect().left < -1 || el.getBoundingClientRect().right>innerWidth+1
      ).map(el=>el.className || el.tagName));
      expect(clipped,locale+' '+width).toEqual([]);
    }
  }
  expect(await page.pageErrors()).toEqual([]);
});
