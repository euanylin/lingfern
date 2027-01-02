import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { chromium, expect } from '@playwright/test';
import './agent-pairs.mjs';

const directory = await mkdtemp(path.join(tmpdir(), 'lingfern-mcp-test-'));
const origin = 'http://127.0.0.1:8787', address = 'http://127.0.0.1:8789';
const configPath = path.join(directory, 'wrangler.json'), entry = path.join(directory, 'worker.ts'), state = path.join(directory, 'state');
const root = process.cwd(), cookie = 's'.repeat(43), csrf = 'c'.repeat(43);
const instance = randomUUID();
let callbackOrigin, callbackUrl;
const callbacks = [];
const callbackServer = createServer((request, response) => {
  const url = new URL(request.url, callbackOrigin);
  if (request.method !== 'GET' || url.pathname !== '/callback') { response.writeHead(404).end(); return; }
  callbacks.push({ url, referer: request.headers.referer });
  response.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('Synthetic callback');
});
const hash = value => createHash('sha256').update(value).digest('base64url');
// Bridge isolated ports without changing the production-like resource identifier.
await writeFile(entry, `import worker from ${JSON.stringify(path.join(root, 'worker/index.ts'))}; export default {fetch(request,env,ctx){const url=new URL(request.url);if(url.pathname==='/__mcp_test_instance')return new Response('${instance}');url.port='8787';const headers=new Headers(request.headers);if(headers.get('Origin')==='${address}')headers.set('Origin','${origin}');return worker.fetch(new Request(url,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body}),env,ctx)}};`);
await writeFile(configPath, JSON.stringify({ name: 'lingfern-mcp-test', main: entry, compatibility_date: '2026-09-27', version_metadata: { binding: 'CF_VERSION_METADATA' }, compatibility_flags: ['nodejs_compat', 'global_fetch_strictly_public'], kv_namespaces: [{ binding: 'OAUTH_KV', id: '0'.repeat(32) }], d1_databases: [{ binding: 'AUTH_DB', database_name: 'mcp-test', database_id: '00000000-0000-0000-0000-000000000001', migrations_dir: path.join(root, 'worker/migrations') }], assets: { directory: path.join(root, 'dist'), binding: 'ASSETS', run_worker_first: true }, vars: { LOCAL_AUTH: 'true', GITHUB_CLIENT_ID: 'synthetic-app', GITHUB_CLIENT_SECRET: 'synthetic-secret', TOKEN_ENCRYPTION_KEY: btoa('k'.repeat(32)), SHARE_ENCRYPTION_KEY: btoa('h'.repeat(32)) } }));
const cli = ['wrangler', '--config', configPath];
function sql(command) { execFileSync('npx', [...cli, 'd1', 'execute', 'mcp-test', '--local', '--persist-to', state, '--command', command], { stdio: 'pipe' }); }
execFileSync('npx', [...cli, 'd1', 'migrations', 'apply', 'mcp-test', '--local', '--persist-to', state], { stdio: 'pipe' });
const time = Math.floor(Date.now() / 1000);
sql(`INSERT INTO accounts(id,login,encrypted_tokens,updated_at) VALUES(1,'synthetic-learner','unused',${time}); INSERT INTO sessions(hash,account_id,csrf,expires_at,absolute_expires_at) VALUES('${hash(cookie)}',1,'${csrf}',${time + 86400},${time + 86400});`);
const server = spawn('npx', [...cli, 'dev', '--local', '--ip', '127.0.0.1', '--port', '8789', '--persist-to', state], { stdio: 'ignore', detached: true });
const otherCookie='y'.repeat(43);
sql(`INSERT INTO sessions(hash,account_id,csrf,expires_at,absolute_expires_at) VALUES('${hash(otherCookie)}',1,'${csrf}',${time+86400},${time+86400});`);
const otherBrowser=new Map([['lingfern_local_session',otherCookie]]);
const jar = new Map([['lingfern_local_session', cookie]]);
async function request(route, options = {}, cookies = jar) {
  const headers = new Headers(options.headers);
  if (cookies.size) headers.set('Cookie', [...cookies].map(([name, value]) => `${name}=${value}`).join('; '));
  const response = await fetch(address + route, { ...options, headers, redirect: 'manual' });
  for (const value of response.headers.getSetCookie()) { const [name, content] = value.split(';')[0].split('='); if (/Max-Age=0(?:;|$)/i.test(value)) cookies.delete(name); else cookies.set(name, content); }
  return response;
}
const post = (body, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(body) });
async function json(response, expected) { assert.equal(response.status, expected); return response.json(); }
async function submitConsent(page, decision) {
  const callbackCount = callbacks.length;
  const cookies = new Map((await page.context().cookies(address)).map(value => [value.name, value.value]));
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url() === `${address}/oauth/authorize` && response.request().method() === 'POST'),
    page.locator(`button[value=${decision}]`).click(),
  ]);
  assert.equal(response.request().headers().origin, address, 'the native consent form must retain its same-origin Origin');
  assert.equal(response.status(), 302);
  assert.equal(response.headers()['referrer-policy'], 'no-referrer');
  await page.waitForURL(`${callbackUrl}?*`);
  await page.waitForLoadState('domcontentloaded');
  assert.equal(callbacks.length, callbackCount + 1, 'one actual callback must arrive without a navigation retry');
  assert.equal(callbacks.at(-1).referer, undefined, 'authorization details must not reach the client as a referrer');
  return { redirect: callbacks.at(-1).url, form: new URLSearchParams(response.request().postData()), cookies };
}
try {
  await new Promise((resolve, reject) => { callbackServer.once('error', reject); callbackServer.listen(0, '127.0.0.1', resolve); });
  callbackOrigin = `http://127.0.0.1:${callbackServer.address().port}`; callbackUrl = `${callbackOrigin}/callback`;
  assert.notEqual(callbackOrigin, address);
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    assert.equal(server.exitCode, null, 'this isolated Worker exited before becoming ready');
    try { if (await (await request('/__mcp_test_instance')).text() === instance) { ready = true; break; } } catch { /* Wait for the owned child server to listen. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated Worker did not start');
  const metadata = await json(await request('/.well-known/oauth-authorization-server'), 200);
  assert.equal(metadata.issuer, origin); assert.equal(metadata.revocation_endpoint, `${origin}/oauth/token`);
  const protectedResource = await json(await request('/.well-known/oauth-protected-resource/mcp'), 200);
  assert.equal(protectedResource.resource, `${origin}/mcp`);
  assert.deepEqual(protectedResource.scopes_supported, ['mcp:read', 'contexts:read']);
  assert.equal(metadata.client_id_metadata_document_supported, true);
  const missing = await request('/mcp'); assert.equal(missing.status, 401); assert.ok(missing.headers.get('WWW-Authenticate')?.includes('resource_metadata')); assert.ok(missing.headers.get('WWW-Authenticate')?.includes('scope="mcp:read contexts:read"'));
  const clientLabel = 'Synthetic <client>'.padEnd(119, '.');
  const registered = await json(await request('/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: clientLabel + '🌱', redirect_uris: [callbackUrl, 'https://client.example/callback', 'cursor://lingfern/callback'], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }) }), 201);
  const verifier = 'v'.repeat(43), query = new URLSearchParams({ response_type: 'code', client_id: registered.client_id, redirect_uri: callbackUrl, resource: `${origin}/mcp`, scope: 'mcp:read contexts:read materials:read offline_access', state: 'synthetic-state', code_challenge: hash(verifier), code_challenge_method: 'S256' });
  const scopeLess = new URLSearchParams(query); scopeLess.delete('scope');
  const scopeLessPage = await request(`/oauth/authorize?${scopeLess}`);
  assert.equal(scopeLessPage.status, 200);
  const scopeLessHtml = await scopeLessPage.text();
  assert.ok(scopeLessHtml.includes('value="contexts:read"'));
  assert.ok(!scopeLessHtml.includes('value="offline_access"'));
  const scopeLessDenied = await request('/oauth/authorize', post({ handle: scopeLessHtml.match(/name="handle" value="([^"]+)"/)[1], csrf, decision: 'deny' }, { Origin: origin }));
  assert.equal(scopeLessDenied.status, 302);
  const nativeQuery = new URLSearchParams(query); nativeQuery.set('redirect_uri', 'cursor://lingfern/callback');
  const nativePage = await request(`/oauth/authorize?${nativeQuery}`);
  assert.equal(nativePage.status, 200);
  assert.equal(nativePage.headers.get('Content-Security-Policy').match(/form-action ([^;]+)/)[1], "'self' cursor:");
  const nativeHtml = await nativePage.text();
  const nativeDenied = await request('/oauth/authorize', post({ handle: nativeHtml.match(/name="handle" value="([^"]+)"/)[1], csrf, decision: 'deny' }, { Origin: origin }));
  assert.equal(nativeDenied.status, 302); assert.equal(new URL(nativeDenied.headers.get('Location')).protocol, 'cursor:');
  // Delegate CIMD to the Provider's public-only fetch guard; never proxy private URLs.
  const privateClient = new URLSearchParams(query); privateClient.set('client_id', `${origin}/private-client.json`);
  assert.notEqual((await request(`/oauth/authorize?${privateClient}`)).status, 200);
  sql('DELETE FROM auth_limits');
  const httpsQuery = new URLSearchParams(query); httpsQuery.set('redirect_uri', 'https://client.example/callback');
  const httpsPage = await request(`/oauth/authorize?${httpsQuery}`);
  assert.equal(httpsPage.status, 200); assert.equal(httpsPage.headers.get('Content-Security-Policy').match(/form-action ([^;]+)/)[1], "'self' https://client.example");
  const httpsHandle = (await httpsPage.text()).match(/name="handle" value="([^"]+)"/)[1];
  const httpsDenied = await request('/oauth/authorize', post({ handle: httpsHandle, csrf, decision: 'deny' }, { Origin: origin }));
  assert.equal(httpsDenied.status, 302); assert.equal(new URL(httpsDenied.headers.get('Location')).origin, 'https://client.example');
  assert.equal(new URL(httpsDenied.headers.get('Location')).searchParams.get('error'), 'access_denied');
  assert.equal(httpsDenied.headers.get('Referrer-Policy'), 'no-referrer');
  const icon = await request('/icon.svg');
  assert.equal(icon.status, 200); assert.equal(await icon.text(), await readFile('public/icon.svg', 'utf8'));
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
  try {
    await mkdir('output/playwright', { recursive: true });
    for (const [locale, width, height, colorScheme, heading] of [['zh-CN', 375, 812, 'light', '授权助手'], ['en-US', 1440, 900, 'dark', 'Authorize an assistant'], ['zh-TW', 320, 640, 'dark', '授權助手'], ['ar', 320, 640, 'light', 'تخويل المساعد']]) {
      const context = await browser.newContext({ locale, viewport: { width, height }, colorScheme });
      await context.addCookies([{ name: 'lingfern_local_session', value: cookie, url: address }]);
      await context.addInitScript(({ mode }) => localStorage.setItem('lingfern-appearance-v1', JSON.stringify({ palette: 'plum', mode })), { mode: colorScheme });
      const page = await context.newPage(); const document = await page.goto(`${address}/oauth/authorize?${query}`);
      assert.equal(document.headers()['referrer-policy'], 'same-origin');
      assert.equal(document.headers()['content-security-policy'].match(/form-action ([^;]+)/)[1], `'self' ${callbackOrigin}`);
      await page.getByRole('heading', { name: heading }).waitFor();
      if (locale === 'ar') {
        assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
        await page.getByRole('button', { name: 'السماح', exact: true }).focus();
        await page.keyboard.press('Tab');
        assert.ok(await page.getByRole('button', { name: 'رفض', exact: true }).evaluate(button => button === document.activeElement));
      }
      assert.ok(await page.getByRole('img', { name: 'Lingfern', exact: true }).evaluate(el => getComputedStyle(el).maskImage.includes('/icon.svg')));
      assert.ok(await page.evaluate(async () => { const image = new Image(); image.src = '/icon.svg'; await image.decode(); return image.naturalWidth > 0 && image.naturalWidth === image.naturalHeight; }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.locator('button[value=approve]').isVisible());
      assert.equal(await page.locator('html').getAttribute('data-palette'), 'plum');
      assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme);
      const brand = await page.evaluate(() => {
        const sample = document.createElement('span');
        sample.style.color = 'var(--brand-accent)';
        document.body.append(sample);
        const color = getComputedStyle(sample).color;
        sample.remove();
        return color;
      });
      assert.equal(await page.locator('.logo').evaluate(el => getComputedStyle(el).backgroundColor), brand);
      assert.equal(await page.locator('main p').first().evaluate(el => getComputedStyle(el, '::selection').backgroundColor), brand);
      await page.screenshot({ path: `output/playwright/oauth-consent-${width}-${locale}-${colorScheme}.png`, fullPage: true });
      if (locale === 'en-US') {
        await page.route('https://foreign.example/**', route => route.abort());
        const blocked = await page.evaluate(() => new Promise(resolve => {
          const timeout = setTimeout(() => resolve(null), 5000);
          document.addEventListener('securitypolicyviolation', event => { clearTimeout(timeout); resolve({ directive: event.effectiveDirective, uri: event.blockedURI }); }, { once: true });
          const form = document.querySelector('form');
          form.action = 'https://foreign.example/callback'; form.requestSubmit(document.querySelector('button[value=deny]'));
        }));
        assert.ok(blocked, 'the unregistered form destination must trigger a CSP violation');
        assert.equal(blocked.directive, 'form-action'); assert.equal(new URL(blocked.uri).origin, 'https://foreign.example');
        await page.reload();
      }
      const denied = await submitConsent(page, 'deny');
      assert.equal(denied.redirect.searchParams.get('error'), 'access_denied');
      await context.close();
    }
  } finally { await browser.close(); }
  sql('DELETE FROM auth_limits');
  const page = await request(`/oauth/authorize?${query}`, { headers: { 'Accept-Language': 'en;q=0.1, zh-CN;q=0.9' } });
  assert.equal(page.status, 200); const html = await page.text();
  assert.ok(html.includes('<form autocomplete="off" method="post" action="/oauth/authorize">'));
  assert.ok(html.includes('授权助手')); assert.ok(html.includes('Synthetic &#60;client&#62;')); assert.ok(!html.includes('Synthetic <client>'));
  assert.ok(page.headers.get('Content-Security-Policy').includes("frame-ancestors 'none'"));
  const appearanceIntegrity = 'sha256-' + createHash('sha256').update(await readFile('public/appearance.js')).digest('base64');
  assert.ok(page.headers.get('Content-Security-Policy').includes(`script-src '${appearanceIntegrity}';`));
  const handle = html.match(/name="handle" value="([^"]+)"/)[1];
  const approval = { handle, csrf, decision: 'approve', scope: 'contexts:read' };
  assert.equal((await request('/oauth/authorize', post({ ...approval, csrf: 'wrong' }, { Origin: origin }))).status, 403);
  assert.equal((await request('/oauth/authorize', post(approval, { Origin: 'https://evil.example' }))).status, 403);
  for (const headers of [{}, { Origin: 'null' }]) assert.equal((await request('/oauth/authorize', post(approval, headers))).status, 403);
  assert.equal((await request('/oauth/authorize', post(approval, { Origin: origin }), new Map([['lingfern_local_session', cookie]]))).status, 400);
  const consentBrowser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
  let approved;
  try {
    const context = await consentBrowser.newContext();
    await context.addCookies([{ name: 'lingfern_local_session', value: cookie, url: address }]);
    const consentPage = await context.newPage();
    await consentPage.goto(`${address}/oauth/authorize?${query}`);
    approved = await submitConsent(consentPage, 'approve');
  } finally { await consentBrowser.close(); }
  const { redirect } = approved; assert.equal(redirect.origin, callbackOrigin); assert.equal(redirect.searchParams.get('state'), 'synthetic-state'); assert.equal(redirect.searchParams.get('iss'), origin);
  assert.equal((await request('/oauth/authorize', post(approved.form, { Origin: origin }), approved.cookies)).status, 400);
  const tokenRequest = { grant_type: 'authorization_code', client_id: registered.client_id, code: redirect.searchParams.get('code'), code_verifier: verifier, redirect_uri: callbackUrl, resource: `${origin}/mcp` };
  const tokenResponse = await request('/oauth/token', post(tokenRequest));
  assert.equal(tokenResponse.headers.get('Referrer-Policy'), 'no-referrer');
  const token = await json(tokenResponse, 200);
  assert.ok(token.access_token && token.refresh_token);
  const connection = (await json(await request('/api/ai/connections'), 200)).connections[0];
  assert.equal(connection.name, clientLabel);
  const shareWith = async connectionId => json(await request('/api/ai/shares', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'X-CSRF-Token': csrf }, body: JSON.stringify({ profileId: 'local-guest', connectionId, title: 'Synthetic context', text: 'Synthetic private text', confirm: true }) }), 201);
  const shared = await shareWith(connection.id);
  const checkExpiry = process.argv.includes('--check-share-expiry');
  const expiresAt = shared.createdAt + 300;
  if (checkExpiry) {
    assert.equal(shared.expiresAt - shared.createdAt, 86400);
    sql(`UPDATE shared_contexts SET expires_at=${expiresAt} WHERE id='${shared.id}' AND created_at=${shared.createdAt} AND expires_at=${shared.expiresAt}`);
  }
  const rpc = async (method, params = {}, access = token.access_token, browserOrigin) => {
    const response = await request('/mcp', { method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25', ...(browserOrigin ? { Origin: browserOrigin } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }, new Map());
    const raw = await response.text();
    return { response, body: JSON.parse(raw.startsWith('event:') ? raw.split('\n').find(line => line.startsWith('data: ')).slice(6) : raw) };
  };
  const initialized = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'Synthetic client', version: '1' } }); assert.equal(initialized.response.status, 200, JSON.stringify(initialized.body)); assert.equal(initialized.body.result.serverInfo.name, 'Lingfern');
  const modern=async(method,params={})=>{
    const protocol='2026-07-28';
    const headers={Authorization:'Bearer '+token.access_token,'Content-Type':'application/json',Accept:'application/json, text/event-stream',
      'MCP-Protocol-Version':protocol,'Mcp-Method':method,...(params.name && {'Mcp-Name':params.name})};
    const response=await request('/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:5,method,params:{...params,
      _meta:{'io.modelcontextprotocol/protocolVersion':protocol,'io.modelcontextprotocol/clientCapabilities':{}}}})},new Map());
    assert.equal(response.headers.get('Mcp-Session-Id'),null);
    assert.match(response.headers.get('Cache-Control'),/no-store/);
    return (await json(response,200)).result;
  };
  assert.ok((await modern('server/discover')).capabilities.tools);
  assert.equal((await modern('tools/list')).tools.length,8);
  assert.equal((await modern('tools/call',{name:'list_shared_contexts',arguments:{}})).structuredContent.contexts.length,1);
  const listed = await rpc('tools/list'); assert.equal(listed.body.result.tools.length, 8);
  for (const [name, limit] of [['search', 65_536], ['agent_reply', 4_100_000]]) {
    const { response, body } = await rpc('tools/call', { name, arguments: { text: '字'.repeat(Math.ceil(limit / 3)) } });
    assert.equal(response.status, 413);
    assert.equal(body.error, 'MCP_REQUEST_SIZE');
    assert.equal(response.headers.get('WWW-Authenticate'), null);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
  }
  const exchange=async(name,args)=>(await rpc('tools/call',{name,arguments:args})).body.result;
  const client=async(data,cookies=jar)=>request('/api/ai/agents/'+connection.id,{method:'POST',headers:{Origin:origin,'X-CSRF-Token':csrf,'Content-Type':'application/json'},body:JSON.stringify(data)},cookies);
  const models=[{agent:'codex',model:'test-codex',effort:{levels:['low','high']},fast:true},
    {agent:'claude_code',model:'test-claude[1m]',effort:{levels:['low','max']}}];
  const discovery=async (cookies=jar)=>json(await request('/api/ai/agents?discover=1',{},cookies),200);
  // Reproduce the actual client capability shapes. Merely authorizing,
  // initializing and listing tools must never synthesize a model catalogue.
  for (const [name,protocolVersion,capabilities] of [
    ['codex-mcp-client','2025-06-18',{elicitation:{form:{},url:{}}}],
    ['claude-code','2025-11-25',{roots:{listChanged:true},elicitation:{}}],
  ]) {
    const hello=await rpc('initialize',{protocolVersion,capabilities,clientInfo:{name,version:'synthetic'}});
    assert.equal(hello.body.result.protocolVersion,protocolVersion);
    await rpc('tools/list');
    assert.deepEqual(await discovery(),{authorized:true,channels:[],pairing:true});
  }
  assert.deepEqual(await json(await request('/api/ai/agents'),200),[]);
  assert.deepEqual((await exchange('agent_next',{models})).structuredContent,{job:null});
  assert.deepEqual(await discovery(new Map()),{authorized:false,channels:[],pairing:true});
  assert.deepEqual((await json(await request('/api/ai/agents'),200))[0].models,models);
  const options={agent:'codex',model:'test-codex',effort:'high',fast:true};
  const task={...options,prompt:'Synthetic review',images:[]};
  for (const changed of [{model:'other'},{effort:'extreme'},{agent:'claude_code',model:'test-claude[1m]',effort:'max'}]) {
    assert.equal((await client({action:'send',task:{...task,...changed}})).status,409);
  }
  const {job}=await json(await client({action:'send',task}),200);
  assert.equal((await client({action:'send',task})).status,409);
  assert.deepEqual((await exchange('agent_next',{})).structuredContent,{job,...task});
  assert.deepEqual((await exchange('agent_next',{})).structuredContent,{job:null});
  assert.equal((await exchange('agent_reply',{job,...options,effort:'low',text:'wrong level'})).isError,true);
  assert.deepEqual((await exchange('agent_reply',{job,...options,text:'Final reply'})).structuredContent,{accepted:true});
  assert.deepEqual(await json(await client({job,action:'read'}),200),{text:'Final reply'});
  assert.equal((await client({job,action:'read'})).status,404);
  const receipt=randomUUID();
  assert.deepEqual(await json(await client({action:'send',task,job:receipt}),200),{job:receipt});
  const peek=()=>client({action:'peek',job:receipt});
  assert.deepEqual(await json(await peek(),200),{pending:true,phase:'ready'});
  assert.equal((await client({action:'ack',job:receipt})).status,409);
  await exchange('agent_next',{});
  assert.deepEqual(await json(await peek(),200),{pending:true,phase:'claimed'});
  assert.equal((await exchange('agent_next',{check:receipt,models})).isError,true);
  await exchange('agent_reply',{...options,job:receipt,text:'Recoverable'});
  // A different signed-in browser of the same account cannot consume or clear another session's task.
  assert.equal((await client({action:'peek',job:receipt},otherBrowser)).status,404);
  assert.equal((await client({action:'cancel',job:receipt},otherBrowser)).status,200);
  for (let i=0;i<2;i++) assert.deepEqual(await json(await peek(),200),{text:'Recoverable'});
  assert.equal((await client({action:'ack',job:receipt})).status,200);
  assert.equal((await peek()).status,404);
  const cancelled=await json(await client({action:'send',task}),200);
  assert.deepEqual(await json(await client({action:'ack',job:receipt}),200),{acknowledged:true});
  assert.deepEqual(await json(await client({action:'peek',job:cancelled.job}),200),{pending:true,phase:'ready'});
  await exchange('agent_next',{});
  assert.deepEqual(await json(await client({...cancelled,action:'cancel'}),200),{cancelled:true});
  assert.deepEqual((await exchange('agent_next',{check:cancelled.job})).structuredContent,{active:false});
  assert.equal((await exchange('agent_reply',{...cancelled,...options,text:'Late reply'})).isError,true);
  assert.equal((await exchange('agent_next',{stop:true,wait:true})).isError,true);
  // Exercise encrypted multi-row storage and the MCP response contract in both directions.
  const big={...task,images:[{mime:'image/png',data:'A'.repeat(1_040_000)}]};
  const large=await json(await client({action:'send',task:big}),200);
  const taken=(await exchange('agent_next',{})).structuredContent;
  assert.equal(taken.job,large.job);
  assert.equal(hash(taken.images[0].data),hash(big.images[0].data));
  const answer='合成回传'.repeat(90_000);
  const replied=await exchange('agent_reply',{...large,...options,text:answer});
  assert.deepEqual(replied.structuredContent,{accepted:true});
  const text=await json(await client({action:'peek',...large}),200);
  assert.equal(hash(text.text),hash(answer));
  assert.equal((await client({action:'ack',...large})).status,200);
  const stopped=await json(await client({action:'send',task}),200);
  assert.deepEqual((await exchange('agent_next',{stop:true})).structuredContent,{stopped:true});
  assert.equal((await client({action:'peek',...stopped})).status,404);
  assert.deepEqual((await exchange('agent_next',{})).structuredContent,{job:null});
  assert.deepEqual(await discovery(),{authorized:true,channels:[],pairing:true});
  // Test the built site with isolated OAuth. Stub GitHub verification, model discovery and the
  // tool. Block generation calls.
  const agentBrowser=await chromium.launch({channel:process.env.CI?undefined:'chrome',headless:true});
  try {
    const context=await agentBrowser.newContext({locale:'zh-CN',serviceWorkers:'block',colorScheme:'dark',viewport:{width:390,height:844}});
    await context.addCookies([{name:'lingfern_local_session',value:cookie,url:address}]);
    await context.route('**/api/session',route=>route.fulfill({json:{account:{id:1,login:'synthetic-learner'},csrfToken:csrf,syncAvailable:false}}));
    const http=[];
    await context.route(/\/api\/(writing\/(generate|models)|ai\/(tree|growth|grade))$/,route=>{http.push(route.request().url());return route.abort();});
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(address+'/settings/assistant');
    // An available API model must stay idle when an agent handles the turn.
    const apiKey='synthetic-catalogue-only';
    await page.route('**/api/writing/models',route=>{
      assert.equal(route.request().postDataJSON().key,apiKey);
      return route.fulfill({json:{models:[{id:'alternate-api-model'}]}});
    });
    await page.getByRole('button',{name:'添加密钥',exact:true}).click();
    const form=page.locator('.writing-model-form');
    await form.getByLabel('API 密钥').fill(apiKey);
    await form.getByRole('button',{name:'添加密钥'}).click();
    await page.getByRole('checkbox',{name:'alternate-api-model'}).check();
    await page.getByRole('button',{name:'添加所选模型'}).click();
    await page.getByRole('button',{name:/^全局默认模型: alternate-api-model/}).waitFor();
    await page.unroute('**/api/writing/models');
    const card=page.locator('.agent-settings');
    await card.locator('summary').first().click();
    assert.equal((await card.locator('summary > span').first().innerText()).trim(),'外部 Agent');
    await card.getByText('已授权，等待 Agent 提供模型。').waitFor();
    assert.equal(await card.locator('.sharing-endpoint').innerText(), address+'/mcp');
    assert.equal(await card.locator('a[download],pre,details').count(),0);
    assert.equal(await card.locator('.setting-trigger').count(),0);
    assert.ok(!(await card.innerText()).includes('agent_next'));
    const prompt=await readFile('docs/lingfern-agent.en.md','utf8');
    assert.match(prompt,/^[\x09\x0a\x0d\x20-\x7e]+$/);
    assert.ok(prompt.includes('model/list') && prompt.includes('agent_reply') && prompt.includes('connectLingfern'));
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async text=>{window.copiedSetup=text;},
    }}));
    await card.getByRole('button',{name:'复制接入提示词'}).click();
    await card.getByText('已复制',{exact:true}).waitFor();
    const checkCopy=async text=>{
      assert.ok(text.length<4500 && !text.includes('tools/list'));
      assert.ok(text.includes('agent_next({models})') && text.includes('connectLingfern') && text.includes('agent_reply'));
      assert.ok(text.includes('verify invite.sha256') && text.includes('--preview'));
      const invite=JSON.parse(text.match(/const invite = (.+)/)[1]);
      assert.match(invite.ticket,/^[0-9a-f-]{36}$/);
      assert.equal(invite.site,address);
      assert.equal(invite.endpoint,address+'/mcp');
      assert.equal(new URL(invite.runner).origin,address);
      const script=await readFile('scripts/lingfern-agent.py');
      assert.equal(invite.sha256,createHash('sha256').update(script).digest('hex'));
      assert.equal(text.includes(csrf)||text.includes(cookie)||text.includes(apiKey),false);
      return invite.ticket;
    };
    const firstTicket=await checkCopy(await page.evaluate(()=>window.copiedSetup));
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
    await card.getByRole('button',{name:'复制接入提示词'}).click();
    const fallback=card.getByRole('textbox',{name:'复制接入提示词'});
    const manual=await fallback.inputValue();
    assert.notEqual(await checkCopy(manual),firstTicket);
    assert.equal(await fallback.evaluate(el=>el.selectionEnd-el.selectionStart),manual.length);
    assert.equal((await request('/api/ai/agents/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'claim',ticket:firstTicket,client:'External'})},new Map())).status,403);
    // Only this synthetic client supports model sharing. The website learns
    // about it when focus returns, without any Connect click.
    await exchange('agent_next',{models});
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(card.locator('.setting-trigger')).toContainText('test-codex');
    await card.getByRole('button',{name:'断开连接',exact:true}).click();
    await page.reload();
    // A saved model without a live recipient opens the recovery controls.
    if (!await card.evaluate(el=>el.open)) await card.locator('summary').first().click();
    await card.getByRole('button',{name:'连接',exact:true}).click();
    await expect(card.locator('.setting-trigger')).toContainText('test-codex');
    await page.reload();
    if (!await card.evaluate(el=>el.open)) await card.locator('summary').first().click();
    await expect(card.locator('.setting-trigger')).toContainText('test-codex');
    await page.getByRole('button',{name:/^全局默认模型: test-codex/}).waitFor();
    // A fresh tab shares the model preference but has no trusted recipient.
    const second=await context.newPage();
    await second.goto(address+'/settings/assistant');
    const recipient=second.locator('.agent-settings');
    await recipient.locator('.setting-trigger').waitFor();
    assert.equal(await recipient.getByRole('button',{name:'断开连接',exact:true}).count(),0);
    await recipient.locator('.setting-trigger').click();
    await second.getByRole('option',{name:new RegExp(connection.id.slice(0,8))}).click();
    await recipient.getByRole('button',{name:'断开连接',exact:true}).waitFor();
    await second.close();
    await page.goto(address+'/writing');
    await page.locator('.writing-editor-toolbar [aria-controls="writing-assistant"]').click();
    const panel=page.locator('#writing-assistant');
    const picker=panel.locator('.writing-compose-options .setting-trigger');
    await expect(picker).toHaveText(/MCP.*Synthetic/,{useInnerText:true});
    await picker.click();
    const slider=panel.getByRole('slider',{name:'思考强度'});
    const fast=panel.getByRole('button',{name:'快速模式'});
    await slider.press('End');
    await fast.click();
    assert.equal(await fast.getAttribute('aria-pressed'),'true');
    assert.ok((await fast.boundingBox()).x<(await panel.locator('.writing-effort-heading').boundingBox()).x);
    await slider.press('Escape');
    const send=page.waitForResponse(r=>r.url().endsWith('/api/ai/agents/'+connection.id) && r.request().postDataJSON().action==='send');
    await panel.locator('textarea').last().fill('What do you see?');
    await panel.getByRole('button',{name:'发送给服务商'}).click();
    assert.equal((await send).status(),200);
    await panel.getByText(/等待 Agent 领取任务.*Synthetic/).waitFor();
    const received=(await exchange('agent_next',{})).structuredContent;
    await panel.getByText(/Agent 正在处理.*Synthetic/).waitFor();
    assert.ok(received.prompt.includes('What do you see?'));
    for(const [key,value] of Object.entries(options)) assert.equal(received[key],value);
    await exchange('agent_reply',{...options,job:received.job,text:'Synthetic agent reply'});
    await panel.getByRole('log').getByText('Synthetic agent reply').waitFor();
    // Exercise the full recipient and approval flow with a synthetic tool
    // behind the proxy. The separate Worker suite uses a real SDK server.
    const toolToken='synthetic-tool-only', toolUrl='https://tools.example/mcp';
    const toolCalls=[];
    await page.route('**/api/writing/mcp',route=>{
      const input=route.request().postDataJSON();
      assert.equal(input.endpoint,toolUrl);
      assert.equal(input.token,toolToken);
      assert.equal(JSON.stringify(input).includes(apiKey),false);
      assert.equal(JSON.stringify(input).includes('Synthetic agent reply'),false);
      const {id,method,params}=input.message;
      const reply=result=>route.fulfill({json:{session:null,message:{jsonrpc:'2.0',id,result}}});
      if (method==='server/discover') return reply({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
      if (method==='tools/list') return reply({tools:[{name:'lookup',inputSchema:{
        type:'object',properties:{term:{type:'string'}},required:['term'],additionalProperties:false,
      }}]});
      assert.equal(method,'tools/call');
      toolCalls.push(params);
      return reply({content:[{type:'text',text:'Synthetic evidence: one leaf'}]});
    });
    await panel.getByRole('button',{name:'助手设置'}).click();
    await panel.getByRole('menuitem',{name:'MCP 服务'}).click();
    const settings=panel.locator('.assistant-mcp-settings');
    const dialog=page.locator('dialog.assistant-mcp');
    await settings.getByRole('heading',{name:'外部工具'}).waitFor();
    assert.equal(await settings.locator('summary').count(),0);
    assert.equal(await dialog.count(),0);
    await settings.getByLabel('HTTPS URL').fill(toolUrl);
    await settings.getByLabel('MCP 令牌').fill(toolToken);
    await settings.getByRole('button',{name:'连接',exact:true}).click();
    await settings.getByRole('button',{name:/供下次请求选择/}).click();
    await settings.waitFor({state:'detached'});
    assert.equal(await dialog.count(),0);
    const composer=panel.getByRole('textbox',{name:'你想如何处理？'});
    await composer.fill('Explain leaf using lookup /');
    await panel.locator('.writing-skill-menu').getByRole('option',{name:/Learning feedback/}).click();
    await composer.press('Enter');
    const jobs=new Set();
    async function serveTurn(text) {
      const task=(await exchange('agent_next',{wait:true})).structuredContent;
      assert.ok(task.job && !jobs.has(task.job));
      jobs.add(task.job);
      for (const secret of [apiKey,toolToken,toolUrl,connection.id]) assert.equal(task.prompt.includes(secret),false);
      const data=JSON.parse(task.prompt.split('\n\n').at(-1));
      const input=JSON.parse(data.messages.at(-1).content);
      assert.equal(input.instruction,'Explain leaf using lookup');
      assert.deepEqual(input.requestedSkills.map(skill=>skill.name),['english-learning-feedback']);
      assert.ok(input.requestedSkills[0].content.length>20);
      assert.deepEqual((await exchange('agent_reply',{...options,job:task.job,text})).structuredContent,{accepted:true});
      return {plan:data.mcpPlan,input};
    }
    const draft=await serveTurn(JSON.stringify({calls:[{id:'lookup_1',name:'lf_mcp_1',arguments:{term:'leaf'}}]}));
    assert.equal(draft.plan.tools[0].tool.name,'lookup');
    assert.deepEqual(draft.plan.rounds,[]);
    assert.deepEqual(toolCalls,[]);
    await dialog.getByRole('button',{name:'执行所选操作'}).click();
    await dialog.getByText(/Synthetic evidence: one leaf/).waitFor();
    assert.deepEqual(toolCalls,[{name:'lookup',arguments:{term:'leaf'}}]);
    assert.equal((await exchange('agent_next',{})).structuredContent.job,null);
    await dialog.getByRole('button',{name:'发送给服务商'}).click();
    const follow=await serveTurn('{"calls":[]}');
    assert.equal(follow.plan.rounds[0][0].id,'lookup_1');
    assert.match(follow.plan.rounds[0][0].result,/Synthetic evidence: one leaf/);
    const finished=await serveTurn('A leaf is singular.');
    assert.equal(finished.plan,undefined);
    assert.match(finished.input.externalToolResult,/Synthetic evidence: one leaf/);
    await panel.getByRole('log').getByText('A leaf is singular.').waitFor();
    assert.equal(toolCalls.length,1);
    assert.match(await panel.locator('.mcp-receipt').innerText(),/lookup \(tools.example\)/);
    await picker.click();
    await panel.locator('.writing-effort-heading').click();
    await panel.getByRole('option',{name:/test-claude/}).click();
    await slider.waitFor();
    assert.equal(await fast.count(),0);
    assert.equal(await slider.inputValue(),'0');
    assert.deepEqual(http,[]);
  } finally {await agentBrowser.close();}
  assert.equal((await rpc('tools/list', {}, token.access_token, 'https://client.example')).response.status, 200);
  assert.equal((await rpc('tools/list', {}, token.access_token, callbackOrigin)).response.status, 200);
  assert.equal((await rpc('tools/list', {}, token.access_token, 'https://foreign.example')).response.status, 403);
  assert.equal((await rpc('tools/list', {}, token.access_token, 'null')).response.status, 403);
  const compatibleSearch = await rpc('tools/call', { name: 'search', arguments: { query: 'synthetic' } });
  assert.deepEqual(compatibleSearch.body.result.structuredContent.results, [{id:shared.id,title:'Synthetic context',url:`${origin}/settings#mcp`}]);
  assert.deepEqual(JSON.parse(compatibleSearch.body.result.content[0].text), compatibleSearch.body.result.structuredContent);
  const compatibleFetch = await rpc('tools/call', { name: 'fetch', arguments: { id: shared.id } });
  assert.equal(compatibleFetch.body.result.structuredContent.text, 'Synthetic private text');
  assert.deepEqual(JSON.parse(compatibleFetch.body.result.content[0].text), compatibleFetch.body.result.structuredContent);
  const read = await rpc('tools/call', { name: 'read_shared_context', arguments: { id: shared.id } }); assert.equal(JSON.parse(read.body.result.content[0].text).text, 'Synthetic private text');
  const removed = await rpc('tools/call', { name: 'search_materials', arguments: { keywords: 'meeting', level: 'A1' } });
  assert.deepEqual(JSON.parse(removed.body.result.content[0].text).materials, []);
  const search = await rpc('tools/call', { name: 'search_materials', arguments: { keywords: 'Sherlock', level: 'B2' } });
  const materials = JSON.parse(search.body.result.content[0].text).materials;
  assert.equal(materials.length, 1);
  assert.equal(materials[0].id, 'gutenberg-1661');
  assert.equal(materials[0].reviewStatus, 'draft');
  assert.deepEqual(Object.keys(materials[0]).sort(), ['goal', 'goalId', 'id', 'level', 'reviewStatus', 'skill', 'title']);
  assert.ok(!JSON.stringify(materials).includes('answer'));
  const template = await rpc('tools/call', { name: 'get_practice_template', arguments: { goalId: 'find-meeting-place', level: 'A1' } });
  assert.deepEqual(JSON.parse(template.body.result.content[0].text), { available: false, reason: 'NO_REVIEWED_TEMPLATE' });
  for (const method of ['GET', 'DELETE']) assert.equal((await request('/mcp', { method, headers: { Authorization: `Bearer ${token.access_token}`, 'MCP-Protocol-Version': '2025-11-25' } }, new Map())).status, 405);
  const refreshed = await json(await request('/oauth/token', post({ grant_type: 'refresh_token', refresh_token: token.refresh_token, client_id: registered.client_id, resource: `${origin}/mcp` })), 200);
  assert.ok(refreshed.access_token);
  if (checkExpiry) {
    assert.deepEqual((await rpc('tools/call', { name: 'list_shared_contexts', arguments: {} }, refreshed.access_token)).body.result.structuredContent.contexts.map(item => item.id), [shared.id]);
    assert.equal((await rpc('tools/call', { name: 'read_shared_context', arguments: { id: shared.id } }, refreshed.access_token)).body.result.structuredContent.text, 'Synthetic private text');
    await new Promise(resolve => setTimeout(resolve, Math.max(0, expiresAt * 1000 - Date.now() + 250)));
    assert.equal((await rpc('tools/list', {}, refreshed.access_token)).response.status, 200);
    assert.deepEqual((await rpc('tools/call', { name: 'list_shared_contexts', arguments: {} }, refreshed.access_token)).body.result.structuredContent.contexts, []);
    assert.equal((await rpc('tools/call', { name: 'read_shared_context', arguments: { id: shared.id } }, refreshed.access_token)).body.result.content[0].text, 'SHARE_NOT_FOUND');
  }
  // An active website account must not revive an already-revoked MCP connection.
  sql(`UPDATE mcp_connections SET revoked=1 WHERE id='${connection.id}'`);
  assert.ok(!(await discovery()).channels.some(row=>row.id===connection.id));
  assert.equal((await rpc('tools/list', {}, refreshed.access_token)).response.status, 401);
  const inactiveRefresh = await json(await request('/oauth/token', post({ grant_type: 'refresh_token', refresh_token: refreshed.refresh_token, client_id: registered.client_id, resource: `${origin}/mcp` })), 400);
  assert.equal(inactiveRefresh.error, 'invalid_grant');
  assert.equal(inactiveRefresh.error_description, 'Authorization has been revoked or expired.');
  assert.equal((await json(await request('/api/ai/connections'), 200)).connections.some(item => item.id === connection.id), false);
  // Restore this isolated fixture for the separate normal revocation path below.
  sql(`UPDATE mcp_connections SET revoked=0 WHERE id='${connection.id}'`);
  const revoked = await request(`/api/ai/connections/${connection.id}`, { method: 'DELETE', headers: { Origin: origin, 'X-CSRF-Token': csrf } }); assert.equal(revoked.status, 200);
  assert.equal((await rpc('tools/list', {}, refreshed.access_token)).response.status, 401);
  assert.equal((await request('/oauth/token', post({ grant_type: 'refresh_token', refresh_token: refreshed.refresh_token, client_id: registered.client_id, resource: `${origin}/mcp` }))).status, 400);
  assert.equal((await json(await request('/api/ai/shares'), 200)).shares.length, 0);
  // Test code reuse after valid tokens because reuse may revoke the grant.
  assert.equal((await request('/oauth/token', post(tokenRequest))).status, 400);
  sql('DELETE FROM auth_limits');
  const pendingJar = new Map();
  const loginPage = await request(`/oauth/authorize?${query}`, {}, pendingJar);
  assert.equal(loginPage.status, 200); assert.ok((await loginPage.text()).includes('/api/auth/start?return=%2Foauth%2Fresume'));
  assert.equal((await request('/oauth/resume', {}, pendingJar)).status, 401);
  pendingJar.set('lingfern_local_session', cookie);
  const resumed = await request('/oauth/resume', {}, pendingJar); assert.equal(resumed.status, 200);
  assert.equal((await request('/oauth/resume', {}, pendingJar)).status, 400);
  const resumedHandle = (await resumed.text()).match(/name="handle" value="([^"]+)"/)[1];
  const denied = await request('/oauth/authorize', post({ handle: resumedHandle, csrf, decision: 'deny' }, { Origin: origin }), pendingJar);
  assert.equal(denied.status, 302); assert.equal(new URL(denied.headers.get('Location')).searchParams.get('error'), 'access_denied');
  const invalidQuery = new URLSearchParams(query); invalidQuery.set('redirect_uri', 'https://evil.example/callback');
  const invalidCallback = await request(`/oauth/authorize?${invalidQuery}`); assert.equal(invalidCallback.status, 400); assert.ok(!invalidCallback.headers.has('Location'));
  const plainQuery = new URLSearchParams(query); plainQuery.set('code_challenge_method', 'plain');
  assert.notEqual((await request(`/oauth/authorize?${plainQuery}`)).status, 200);
  const wrongResource = new URLSearchParams(query); wrongResource.set('resource', 'https://other.example/mcp');
  assert.notEqual((await request(`/oauth/authorize?${wrongResource}`)).status, 200);
  sql('DELETE FROM auth_limits');
  const shortQuery = new URLSearchParams(query); shortQuery.set('scope', 'mcp:read contexts:read');
  const shortPage = await request(`/oauth/authorize?${shortQuery}`), shortHtml = await shortPage.text();
  const shortHandle = shortHtml.match(/name="handle" value="([^"]+)"/)[1];
  const shortApproval = await request('/oauth/authorize', post({ handle: shortHandle, csrf, decision: 'approve', scope: 'contexts:read' }, { Origin: origin }));
  assert.equal(shortApproval.status, 302);
  const shortCode = new URL(shortApproval.headers.get('Location')).searchParams.get('code');
  const shortToken = await json(await request('/oauth/token', post({ ...tokenRequest, code: shortCode })), 200);
  assert.ok(!shortToken.refresh_token, 'declining persistent access must not issue a refresh token');
  const shortConnection = (await json(await request('/api/ai/connections'), 200)).connections[0];
  assert.equal(shortConnection.expiresAt - shortConnection.createdAt, 3600);
  const shortShare = await shareWith(shortConnection.id);
  assert.equal(shortShare.expiresAt, shortConnection.expiresAt);
  const clientList = await rpc('tools/call', { name: 'list_shared_contexts', arguments: {} }, shortToken.access_token);
  assert.equal(clientList.body.result.structuredContent.contexts.find(item => item.id === shortShare.id).expiresAt, shortConnection.expiresAt);
  assert.equal((await rpc('tools/call', { name: 'search_materials', arguments: { keywords: 'meeting' } }, shortToken.access_token)).body.result.isError, true);
  sql('DELETE FROM auth_limits');
  for (let count = 0; count < 10; count++) assert.notEqual((await request('/oauth/authorize')).status, 429);
  const limited = await request('/oauth/authorize'); assert.equal(limited.status, 429); assert.equal(limited.headers.get('Retry-After'), '60');
  sql('DELETE FROM auth_limits');
  assert.equal((await request('/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(65537) })).status, 413);
  assert.equal(callbacks.length, 5);
  console.log('PASS: actual isolated Worker/Provider/KV/D1 consent, PKCE code exchange, SDK tools, refresh, ownership and immediate business/library revocation. Synthetic identity only; no GitHub or external client acceptance.');
} finally {
  callbackServer.closeAllConnections();
  await new Promise(resolve => callbackServer.close(resolve));
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* Ignore an already-exited child. */ }
  if (server.exitCode === null) await new Promise(resolve => server.once('exit', resolve));
  await rm(directory, { recursive: true, force: true });
}
