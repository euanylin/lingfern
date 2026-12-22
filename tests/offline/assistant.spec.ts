import { expect, test } from '@playwright/test';

test('an installed assistant keeps local settings but never caches authenticated API and MCP traffic',async({page,context})=>{
  const key='synthetic-credential-6732';
  const endpoint='https://tools.example/mcp';
  const models='**/api/writing/models';
  let reads=0;
  const catalogue=()=>page.route(models,route=>{
    expect(route.request().postDataJSON()).toEqual({provider:'openai',key});
    reads++;
    return route.fulfill({json:{models:[{id:'offline-check'}]}});
  });
  await catalogue();
  await page.goto('/settings/assistant');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await page.getByRole('button',{name:'添加密钥',exact:true}).click();
  const form=page.locator('.writing-model-form');
  await form.getByLabel('API 密钥').fill(key);
  await form.getByRole('button',{name:'添加密钥'}).click();
  await page.getByRole('checkbox',{name:'offline-check'}).check();
  await page.getByRole('button',{name:'添加所选模型'}).click();
  await expect(page.locator('.model-probe')).toHaveCount(1);
  const tools=page.locator('.api-tools > summary');
  await tools.click();
  const servers=page.locator('.mcp-servers');
  await servers.getByLabel('HTTPS URL').fill(endpoint);
  await servers.getByRole('button',{name:'保存',exact:true}).click();
  await expect(servers.locator('.mcp-server small')).toHaveText(endpoint);
  await servers.getByLabel('MCP 令牌').fill('temporary-only-fixture');
  await page.unroute(models);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.api-defaults')).toContainText('offline-check');
  await tools.click();
  await expect(servers.locator('.mcp-server small')).toHaveText(endpoint);
  await servers.getByRole('button',{name:/tools\.example/}).click();
  await expect(servers.getByLabel('MCP 令牌')).toHaveValue('');
  const offline=await page.evaluate(async()=>{
    const paths=['/api/ai/agents?discover=1','/api/session','/mcp','/api/writing/models','/api/writing/generate',
      '/api/writing/mcp','/api/ai/grade','/api/ai/growth','/api/ai/tree',
      '/mcp','/api/ai/agents/pair','/api/ai/agents/pair/'+crypto.randomUUID()];
    const checks=await Promise.all(paths.map(async (path,index)=>{
      try {
        const res=await fetch(path,{method:index<3?'GET':'POST',headers:{Authorization:'Bearer synthetic-only'}});
        return res.status;
      } catch { return 'offline'; }
    }));
    const cached=(await Promise.all((await caches.keys()).map(async name=>(await caches.open(name)).keys()))).flat();
    return {checks,privateCache:cached.some(row=>/^\/(?:api\/|mcp(?:\/|$)|oauth\/)/.test(new URL(row.url).pathname)||row.headers.has('Authorization'))};
  });
  expect(offline.privateCache).toBe(false);
  expect(offline.checks).toEqual(Array(12).fill('offline'));
  const before=reads;
  await catalogue();
  await context.setOffline(false);
  await page.getByRole('button',{name:/^可用模型:/}).click();
  await expect(page.getByText('已获取模型列表')).toBeVisible();
  expect(reads).toBe(before+1);
});
