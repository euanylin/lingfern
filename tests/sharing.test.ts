import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { version } from '../package.json';
import { digest, revokeAccount } from '../worker/auth';
import { webhookRoute } from '../worker/webhook';
import { mcpFetch } from '../worker/mcp';
import { agentPairRoute } from '../worker/agentPairs';
import { browserTask, finishAgentTask, nextAgentTask } from '../worker/agents';
import { cleanupShares, listSharedContexts, readSharedContext, sharingRoute, type SharingEnv } from '../worker/sharing';
import { oauthRoute, type OAuthEnv } from '../worker/oauth';
import { sharingConnectionsSchema } from '../src/shared/sharing';
import { localeSchema, localeDirection } from '../src/shared/locale';
import { consentCopy } from '../src/locales/consent';

// Isolate the consent handler; real Provider/KV/PKCE behaviour has workerd coverage.
vi.mock('@cloudflare/workers-oauth-provider', () => ({
  default: class {
    constructor(private options: { defaultHandler: { fetch(request: Request, env: OAuthEnv): Promise<Response> } }) {}
    fetch(request: Request, env: OAuthEnv) { return this.options.defaultHandler.fetch(request, env); }
  },
  AuthorizationError: class extends Error {}, OAuthError: class extends Error {}, getOAuthApi: vi.fn(),
}));

async function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  for (const file of readdirSync('worker/migrations').filter(file => file.endsWith('.sql')).sort()) sqlite.exec(readFileSync(`worker/migrations/${file}`, 'utf8'));
  const primary: string[] = [];
  let beforeQuery: ((sql: string) => void) | undefined;
  const database = {
    withSession(value: string) { primary.push(value); return database; },
    prepare(sql: string) {
      let values: (string | number | Uint8Array | null)[] = [];
      const query = {
        bind(...parameters: (string | number | ArrayBuffer | null)[]) {
          values = parameters.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value);
          return query;
        },
        async first() { beforeQuery?.(sql); return sqlite.prepare(sql).get(...values) ?? null; },
        async run() { beforeQuery?.(sql); return { meta: sqlite.prepare(sql).run(...values) }; },
        async all() { beforeQuery?.(sql); return { results: sqlite.prepare(sql).all(...values) }; },
      };
      return query;
    },
    async batch(queries: { run(): Promise<unknown> }[]) { sqlite.exec('BEGIN'); try { const result = []; for (const query of queries) result.push(await query.run()); sqlite.exec('COMMIT'); return result; } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
  };
  const time = Math.floor(Date.now() / 1000), connectionId = crypto.randomUUID(), cookie = 's'.repeat(43), csrf = 'c'.repeat(43);
  sqlite.prepare('INSERT INTO accounts(id,login,encrypted_tokens,updated_at) VALUES(1,?,?,?)').run('synthetic-learner', 'unused-encrypted-token', time);
  sqlite.prepare('INSERT INTO sessions(hash,account_id,csrf,expires_at,absolute_expires_at) VALUES(?,1,?,?,?)').run(await digest(cookie), csrf, time + 86400, time + 86400);
  sqlite.prepare('INSERT INTO mcp_connections(id,account_id,client_id,name,created_at,expires_at,contexts_read,materials_read) VALUES(?,1,?,?,?,?,1,0)').run(connectionId, 'synthetic-client', 'Synthetic approved client', time, time + 2 * 86400);
  const env: SharingEnv = { AUTH_DB: database as unknown as D1Database, LOCAL_AUTH: 'true', GITHUB_CLIENT_ID: 'synthetic-app', GITHUB_CLIENT_SECRET: 'synthetic-secret', TOKEN_ENCRYPTION_KEY: btoa('k'.repeat(32)), SHARE_ENCRYPTION_KEY: btoa('h'.repeat(32)) };
  const value = { profileId: 'local-guest', connectionId, title: 'Synthetic context', text: 'Synthetic private response', confirm: true };
  const request = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => new Request(`http://127.0.0.1:8787${path}`, { method, headers: { Cookie: `lingfern_local_session=${cookie}`, Origin: 'http://127.0.0.1:8787', 'X-CSRF-Token': csrf, 'Content-Type': 'application/json', ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const create = (body: unknown = value) => sharingRoute(request('/api/ai/shares', 'POST', body), env).then(response => response!);
  return { env, sqlite, value, request, create, primary, intercept: (callback?: typeof beforeQuery) => { beforeQuery = callback; } };
}

async function pairingFixture() {
  const f = await fixture();
  const path = '/api/ai/agents/pair', group = crypto.randomUUID(), owner = 'p'.repeat(43);
  const headers = { Cookie: 'lingfern_local_agent=' + owner, 'X-Lingfern-Group': group };
  const model = { agent: 'external' as const, model: 'example' };
  const invite = (ticket = crypto.randomUUID()) =>
    agentPairRoute(f.request(path, 'POST', { action: 'invite', ticket }, headers), f.env).then(response => response!);
  async function connect(register = true) {
    const ticket = crypto.randomUUID(), response = await invite(ticket);
    expect(response.status).toBe(200);
    const { id } = await response.json() as { id: string };
    const claim = new Request(f.request(path).url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'claim', client: 'External', ticket, models: register ? [model] : undefined }),
    });
    expect((await agentPairRoute(claim, f.env))?.status).toBe(200);
    return id;
  }
  return { ...f, invite, connect, model, sender: { browser: await digest(owner + ':' + group) } };
}

test.each(['stopped', 'idle'])('%s pairings free their slots without admitting a ninth active client', async mode => {
  const f = await pairingFixture();
  const id = await f.connect();
  for (let i = 0; i < 7; i++) await f.connect(i !== 0);
  expect((await f.invite()).status).toBe(429);
  if (mode === 'stopped') await nextAgentTask(f.env, id, { stop: true }, undefined, 'pair');
  else f.sqlite.prepare('UPDATE mcp_agent_pairs SET available_until=unixepoch() WHERE connection_id=?').run(id);
  await f.connect();
  expect((await f.invite()).status).toBe(429);
  await expect(nextAgentTask(f.env, id, {}, undefined, 'pair')).rejects.toThrow('AGENT_INACTIVE');
});

test('a pairing cannot renew an idle lease that expired between authorization and the final write', async () => {
  const f = await pairingFixture(), id = await f.connect();
  f.intercept(sql => {
    if (sql.startsWith('UPDATE mcp_agent_pairs SET catalogue')) f.sqlite.exec('UPDATE mcp_agent_pairs SET available_until=0');
  });
  await expect(nextAgentTask(f.env, id, {}, undefined, 'pair')).rejects.toThrow('AGENT_INACTIVE');
});

test('a claimed task and its final reply keep the slot through client withdrawal until acknowledgement', async () => {
  const f = await pairingFixture(), id = await f.connect(), job = crypto.randomUUID();
  for (let i = 0; i < 7; i++) await f.connect();
  const browser = (action: Parameters<typeof browserTask>[2]) => browserTask(f.env, id, action, new AbortController().signal, f.sender);
  await browser({ action: 'send', job, task: { ...f.model, prompt: 'Review', images: [] } });
  expect(await nextAgentTask(f.env, id, {}, undefined, 'pair')).toMatchObject({ job });
  f.sqlite.prepare('UPDATE mcp_agent_pairs SET available_until=0 WHERE connection_id=?').run(id);
  expect((await f.invite()).status).toBe(429);
  await finishAgentTask(f.env, id, { ...f.model, job, text: 'Done' }, 'pair');
  await nextAgentTask(f.env, id, { stop: true }, undefined, 'pair');
  expect((await f.invite()).status).toBe(429);
  expect(await (await browser({ action: 'peek', job })).json()).toEqual({ text: 'Done' });
  await browser({ action: 'ack', job });
  await f.connect();
});

test('stopping pairings does not reset the separate hourly invitation limit', async () => {
  const f = await pairingFixture(), now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  try {
    for (let i = 0; i < 60; i++) await nextAgentTask(f.env, await f.connect(), { stop: true }, undefined, 'pair');
    expect((await f.invite()).status).toBe(429);
    clock.mockReturnValue(now + 3_600_000);
    expect((await f.invite()).status).toBe(200);
  } finally { clock.mockRestore(); }
});

for (const queue of ['pair', 'oauth'] as const) {
  test.each(['disconnect', 'read error', 'cancel'])('%s during ' + queue + ' task pickup preserves the sender’s intent', async failure => {
    const { env, sqlite, value, intercept } = await fixture();
    const id = value.connectionId, job = crypto.randomUUID();
    const model = { agent: 'external' as const, model: 'example' };
    const task = { ...model, prompt: 'Review my note', images: [] };
    const sender = queue === 'pair' ? { browser: 'local' } : { id: 1, hash: await digest('s'.repeat(43)) };
    if (queue === 'pair') sqlite.prepare(
      "INSERT INTO mcp_agent_pairs(connection_id,browser,bucket,proof,expires_at,available_until) VALUES(?,'local','local','test',unixepoch()+600,unixepoch()+90)"
    ).run(id);
    const controller = new AbortController();
    const browser = new AbortController().signal;
    await nextAgentTask(env, id, { models: [model] }, undefined, queue);
    await browserTask(env, id, { action: 'send', task, job }, browser, sender);
    intercept(sql => {
      if (!sql.startsWith('SELECT payload')) return;
      intercept();
      if (failure === 'cancel') {
        const table = queue === 'pair' ? 'mcp_agent_pairs' : 'mcp_agents';
        sqlite.prepare(`UPDATE ${table} SET job=NULL,owner=NULL,state=NULL,deadline=NULL WHERE connection_id=?`).run(id);
      }
      if (failure === 'disconnect') controller.abort();
      else throw new Error('Read interrupted');
    });
    await expect(nextAgentTask(env, id, {}, controller.signal, queue)).rejects.toThrow();
    const take = () => nextAgentTask(env, id, {}, undefined, queue);
    if (failure === 'cancel') {
      expect(await take()).toEqual({ job: null });
      await expect(browserTask(env, id, { action: 'peek', job }, browser, sender)).rejects.toThrow('AGENT_CONNECTION');
      return;
    }
    expect(await (await browserTask(env, id, { action: 'peek', job }, browser, sender)).json()).toEqual({ pending: true, phase: 'ready' });
    expect(await take()).toEqual({ ...task, job });
    expect(await take()).toEqual({ job: null });
    expect(await finishAgentTask(env, id, { ...model, job, text: 'Done' }, queue)).toEqual({ accepted: true });
    expect(await (await browserTask(env, id, { action: 'read', job }, browser, sender)).json()).toEqual({ text: 'Done' });
  });
}

test.each(localeSchema.options)('the standalone consent page uses %s for login and the requested sharing and agent permission', async locale => {
  const f = await fixture();
  const oauth = {
    parseAuthRequest: async () => ({ clientId: 'synthetic-client', scope: ['mcp:read', 'contexts:read'], redirectUri: 'https://client.example/callback' }),
    describeConsent: async () => ({ clientName: 'External client', redirectHost: 'client.example' }),
    beginConsent: async () => ({ handle: 'synthetic-consent', headers: new Headers() }),
  };
  const env = { ...f.env, OAUTH_KV: {} as KVNamespace, OAUTH_PROVIDER: oauth as unknown as OAuthEnv['OAUTH_PROVIDER'] };
  const response = (await oauthRoute(new Request('http://127.0.0.1:8787/oauth/authorize', { headers: { 'Accept-Language': locale } }), env, {} as ExecutionContext))!;
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain(`lang="${locale}" dir="${localeDirection(locale)}"`);
  expect(html).toContain(`<h1>${consentCopy[locale].title}</h1>`);
  expect(html).toContain(consentCopy[locale].login);

  const signedIn = f.request('/oauth/authorize', 'GET', undefined, { 'Accept-Language': locale });
  const form = await (await oauthRoute(signedIn, env, {} as ExecutionContext))!.text();
  expect(form).toContain(`value="contexts:read" checked> ${consentCopy[locale].contexts}</label>`);
  expect(form).not.toContain('value="materials:read"');
  expect(form).not.toContain('value="offline_access"');
});

test('shares are encrypted, explicitly approved, scoped, expiring and absent from metadata responses', async () => {
  const f = await fixture();
  const created = await f.create(); expect(created.status).toBe(201);
  expect(created.headers.get('Cache-Control')).toBe('private, no-store');
  const summary = await created.json() as { id: string; createdAt: number; expiresAt: number };
  expect(summary.expiresAt - summary.createdAt).toBe(86400);
  const row = f.sqlite.prepare('SELECT * FROM shared_contexts').get()!;
  expect(row.encrypted_context).not.toContain(f.value.text);
  const listed = await (await sharingRoute(f.request('/api/ai/shares'), f.env))!.text();
  expect(listed).toContain(summary.id); expect(listed).not.toContain('encrypted_context'); expect(listed).not.toContain(f.value.text);
  expect(await readSharedContext(f.env, 1, 'synthetic-client', f.value.connectionId, summary.id)).toMatchObject({ text: f.value.text, profileId: 'local-guest' });
  await expect(readSharedContext(f.env, 2, 'synthetic-client', f.value.connectionId, summary.id)).rejects.toThrow('SHARE_NOT_FOUND');
  await expect(readSharedContext(f.env, 1, 'other-client', f.value.connectionId, summary.id)).rejects.toThrow('SHARE_NOT_FOUND');
  f.sqlite.exec('UPDATE mcp_connections SET contexts_read=0');
  const managed = await (await sharingRoute(f.request('/api/ai/connections'), f.env))!.json();
  expect(managed).toMatchObject({ connections: [{ id: f.value.connectionId, contextsRead: 0, materialsRead: 0 }] });
  await expect(readSharedContext(f.env, 1, 'synthetic-client', f.value.connectionId, summary.id)).rejects.toThrow('SHARE_NOT_FOUND');
  f.sqlite.exec('UPDATE mcp_connections SET contexts_read=1');
  f.sqlite.exec('UPDATE shared_contexts SET expires_at=0');
  await expect(readSharedContext(f.env, 1, 'synthetic-client', f.value.connectionId, summary.id)).rejects.toThrow('SHARE_NOT_FOUND');
  await cleanupShares(f.env); expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
  expect(f.primary.every(value => value === 'first-primary')).toBe(true);
});

test('client snapshot pagination returns only authorized summaries and validates bounded inputs', async () => {
  const f = await fixture();
  for (let i = 0; i < 3; i++) expect((await f.create()).status).toBe(201);
  const first = await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId, { count: 2 });
  expect(first.contexts).toHaveLength(2); expect(first.cursor).toBe(first.contexts[1].id);
  expect(JSON.stringify(first)).not.toContain(f.value.text);
  expect(Object.keys(first.contexts[0]).sort()).toEqual(['createdAt', 'expiresAt', 'id', 'profileId', 'title']);
  f.sqlite.prepare('DELETE FROM shared_contexts WHERE id=?').run(first.contexts[0].id);
  const last = await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId, { count: 2, cursor: first.cursor });
  expect(last.contexts).toHaveLength(1); expect(last.cursor).toBeUndefined();
  expect(first.contexts.map(value => value.id)).not.toContain(last.contexts[0].id);
  expect((await listSharedContexts(f.env, 2, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  expect((await listSharedContexts(f.env, 1, 'foreign-client', f.value.connectionId)).contexts).toEqual([]);
  for (const input of [{ count: 21 }, { count: 0 }, { cursor: 'invalid' }, { accountId: 1 }]) await expect(listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId, input)).rejects.toThrow();
  f.sqlite.exec('UPDATE mcp_connections SET contexts_read=0');
  expect((await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  f.sqlite.exec('UPDATE mcp_connections SET contexts_read=1,revoked=1');
  expect((await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  f.sqlite.exec('UPDATE mcp_connections SET revoked=0,expires_at=0');
  expect((await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  f.sqlite.exec('UPDATE mcp_connections SET expires_at=2147483647; UPDATE accounts SET revoked=1');
  expect((await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  f.sqlite.exec('UPDATE accounts SET revoked=0; UPDATE shared_contexts SET expires_at=0');
  expect((await listSharedContexts(f.env, 1, 'synthetic-client', f.value.connectionId)).contexts).toEqual([]);
  expect(f.primary.every(value => value === 'first-primary')).toBe(true);
});

test('official stateless SDK serves initialization, six read-only tools and two agent tools with per-request authorization', async () => {
  const f = await fixture(), summary = await (await f.create()).json() as { id: string };
  f.sqlite.exec('UPDATE mcp_connections SET materials_read=1');
  const auth = { token: 'synthetic-verified-token', clientId: 'synthetic-client', scopes: ['mcp:read', 'contexts:read', 'materials:read'], expiresAt: Math.floor(Date.now() / 1000) + 3600, resource: new URL('http://127.0.0.1:8787/mcp'), extra: { accountId: 1, connectionId: f.value.connectionId } };
  const catalogue = [{ id: 'synthetic-teaching', title: 'Public reading', goal: 'Find information', goalId: 'find', level: 'A1' as const, skill: 'reading' as const, reviewStatus: 'draft' as const }];
  const call = async (method: string, params: unknown = {}, identity: Parameters<typeof mcpFetch>[2] = auth) => {
    const response = await mcpFetch(new Request('http://127.0.0.1:8787/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), f.env, identity, catalogue);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    const raw = await response.text();
    const body = JSON.parse(raw.startsWith('event:') ? raw.split('\n').find(line => line.startsWith('data: '))!.slice(6) : raw);
    return { status: response.status, body, challenge: response.headers.get('WWW-Authenticate') };
  };
  expect((await call('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'Synthetic protocol client', version: '1' } })).body.result.serverInfo).toMatchObject({ name: 'Lingfern', version });
  const tools = (await call('tools/list')).body.result.tools;
  expect(tools.map((tool: { name: string }) => tool.name).sort()).toEqual(['agent_next', 'agent_reply', 'fetch', 'get_practice_template', 'list_shared_contexts', 'read_shared_context', 'search', 'search_materials']);
  expect(tools.every((tool: {name:string; annotations: { readOnlyHint: boolean } }) =>
    tool.annotations.readOnlyHint===!tool.name.startsWith('agent_'))).toBe(true);
  const limitBefore = f.sqlite.prepare('SELECT sum(count) AS total FROM auth_limits').get()!.total;
  for (const query of [Array(33).fill(0), { nested: Array(31).fill(0) }]) {
    const rejected = (await call('tools/call', { name: 'search', arguments: { query } })).body.result;
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0].text).toContain('maximum of 32 elements');
  }
  expect(f.sqlite.prepare('SELECT sum(count) AS total FROM auth_limits').get()!.total).toBe(limitBefore);
  const found = (await call('tools/call', { name: 'search', arguments: { query: 'synthetic context' } })).body.result;
  expect(found.structuredContent.results).toEqual([{ id: summary.id, title: f.value.title, url: 'http://127.0.0.1:8787/settings#mcp' }]);
  expect(JSON.parse(found.content[0].text)).toEqual(found.structuredContent);
  expect(found.content[0].text).not.toContain(f.value.text);
  const fetched = (await call('tools/call', { name: 'fetch', arguments: { id: summary.id } })).body.result;
  expect(fetched.structuredContent).toMatchObject({ id: summary.id, title: f.value.title, text: f.value.text });
  expect(JSON.parse(fetched.content[0].text)).toEqual(fetched.structuredContent);
  expect((await call('tools/call', { name: 'search', arguments: { query: 'absent title' } })).body.result.structuredContent.results).toEqual([]);
  for (const name of ['search', 'fetch']) {
    const args = name === 'search' ? { query: '' } : { id: summary.id };
    expect((await call('tools/call', { name, arguments: args }, { ...auth, scopes: ['mcp:read'] })).body.result.isError).toBe(true);
    expect((await call('tools/call', { name, arguments: { ...args, accountId: 2 } })).body.result.isError).toBe(true);
  }
  const read = (await call('tools/call', { name: 'read_shared_context', arguments: { id: summary.id } })).body.result;
  expect(JSON.parse(read.content[0].text).text).toBe(f.value.text);
  const list = (await call('tools/call', { name: 'list_shared_contexts', arguments: {} })).body.result;
  expect(list.content[0].text).not.toContain(f.value.text);
  expect(JSON.parse(list.content[0].text).contexts).toHaveLength(1);
  const search = (await call('tools/call', { name: 'search_materials', arguments: { keywords: 'reading', level: 'A1' } })).body.result;
  expect(JSON.parse(search.content[0].text).materials).toEqual(catalogue);
  const template = (await call('tools/call', { name: 'get_practice_template', arguments: { goalId: 'find', level: 'A1' } })).body.result;
  expect(JSON.parse(template.content[0].text)).toEqual({ available: false, reason: 'NO_REVIEWED_TEMPLATE' });
  expect((await call('tools/call', { name: 'read_shared_context', arguments: { id: summary.id, accountId: 1 } })).body.result.isError).toBe(true);
  expect((await call('tools/call', { name: 'read_shared_context', arguments: { id: summary.id } }, { ...auth, scopes: ['mcp:read'] })).body.result.isError).toBe(true);
  for (const identity of [{ ...auth, clientId: 'foreign-client' }, { ...auth, expiresAt: 0 }, { ...auth, resource: new URL('https://other.example/mcp') }, { ...auth, extra: { ...auth.extra, accountId: 2 } }, { ...auth, scopes: [] }]) expect((await call('tools/list', {}, identity)).status).toBe(401);
  const malformed = await call('tools/list', {}, { ...auth, extra: { ...auth.extra, connectionId: '' } });
  expect(malformed.status).toBe(401);
  expect(malformed.challenge).toContain('invalid_token');
  f.intercept(() => { throw new Error('Database offline'); });
  expect(await call('tools/list')).toEqual({ status: 503, body: { error: 'MCP_REQUEST_FAILED' }, challenge: null });
  f.intercept();
  f.sqlite.exec('UPDATE mcp_connections SET revoked=1');
  expect((await call('tools/list')).status).toBe(401);
});

test('rejects missing confirmation, arbitrary clients/accounts, malformed/oversized bodies, Origin and CSRF failures', async () => {
  const f = await fixture();
  expect((await f.create({ ...f.value, confirm: false })).status).toBe(400);
  expect((await f.create({ ...f.value, accountId: 2 })).status).toBe(400);
  expect((await f.create({ ...f.value, connectionId: crypto.randomUUID() })).status).toBe(409);
  expect((await f.create({ ...f.value, text: '汉'.repeat(12000) })).status).toBe(400);
  expect((await f.create({ ...f.value, text: 'x'.repeat(70000) })).status).toBe(413);
  expect((await sharingRoute(f.request('/api/ai/shares', 'POST', f.value, { 'X-CSRF-Token': 'wrong' }), f.env))!.status).toBe(403);
  expect((await sharingRoute(f.request('/api/ai/shares', 'POST', f.value, { Origin: 'https://evil.test' }), f.env))!.status).toBe(403);
  expect((await sharingRoute(f.request('/api/ai/shares', 'POST', f.value, { Cookie: '' }), f.env))!.status).toBe(401);
  expect((await sharingRoute(f.request('/api/ai/shares', 'PUT'), f.env))!.status).toBe(405);
  expect((await sharingRoute(f.request('/api/ai/shares'), { ...f.env, SHARE_ENCRYPTION_KEY: undefined }))!.status).toBe(503);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
});

test.each(['search', 'list_shared_contexts', 'fetch', 'read_shared_context'])('MCP %s cannot cross connections belonging to the same client', async name => {
  const f = await fixture(), summary = await (await f.create()).json() as { id: string };
  const otherConnection = crypto.randomUUID(), time = Math.floor(Date.now() / 1000);
  f.sqlite.prepare('INSERT INTO mcp_connections(id,account_id,client_id,name,created_at,expires_at,contexts_read,materials_read) VALUES(?,1,?,?,?,?,1,0)').run(otherConnection, 'synthetic-client', 'Another approval of the same client', time, time + 86400);
  const call = async (connectionId: string) => {
    const auth = { token: 'synthetic-verified-token', clientId: 'synthetic-client', scopes: ['mcp:read', 'contexts:read'], expiresAt: time + 3600, resource: new URL('http://127.0.0.1:8787/mcp'), extra: { accountId: 1, connectionId } };
    const args = name === 'search' ? { query: '' } : name === 'list_shared_contexts' ? {} : { id: summary.id };
    const response = await mcpFetch(new Request('http://127.0.0.1:8787/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), f.env, auth, []);
    expect(response.status).toBe(200);
    const raw = await response.text();
    return JSON.parse(raw.startsWith('event:') ? raw.split('\n').find(line => line.startsWith('data: '))!.slice(6) : raw).result;
  };
  const authorized = await call(f.value.connectionId);
  expect(JSON.stringify(authorized)).toContain(summary.id);
  const unrelated = await call(otherConnection);
  if (name === 'search') expect(unrelated.structuredContent.results).toEqual([]);
  else if (name === 'list_shared_contexts') expect(unrelated.structuredContent.contexts).toEqual([]);
  else expect(unrelated).toMatchObject({ isError: true, content: [{ type: 'text', text: 'SHARE_NOT_FOUND' }] });
  expect(JSON.stringify(unrelated)).not.toContain(f.value.text);
});

test('atomic insertion enforces the twenty-share capacity and rejects revocation during encryption', async () => {
  const f = await fixture();
  const responses = await Promise.all(Array.from({ length: 21 }, () => f.create()));
  expect(responses.filter(response => response.status === 201)).toHaveLength(20);
  expect(responses.filter(response => response.status === 409)).toHaveLength(1);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(20);
  f.sqlite.exec('DELETE FROM shared_contexts');
  f.intercept(sql => { if (sql.startsWith('INSERT INTO shared_contexts')) f.sqlite.exec('UPDATE mcp_connections SET revoked=1'); });
  expect((await f.create()).status).toBe(409);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
});

test.each(['new', 'existing'])('the %s share expires with a short connection on every surface', async mode => {
  const f = await fixture();
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  f.sqlite.prepare('UPDATE mcp_connections SET expires_at=?').run(expiresAt);
  const response = await f.create();
  expect(response.status).toBe(201);
  const created = await response.json() as { id: string; expiresAt: number };
  if (mode === 'new') {
    expect(created.expiresAt).toBe(expiresAt);
    expect(f.sqlite.prepare('SELECT expires_at FROM shared_contexts').get()!.expires_at).toBe(expiresAt);
  } else {
    f.sqlite.exec('UPDATE shared_contexts SET expires_at=created_at+86400');
  }
  const expected = { id: created.id, expiresAt };
  const managed = await sharingRoute(f.request('/api/ai/shares'), f.env);
  expect(await managed!.json()).toMatchObject({ shares: [expected] });
  const client = [f.env, 1, 'synthetic-client', f.value.connectionId] as const;
  expect(await listSharedContexts(...client)).toMatchObject({ contexts: [expected] });
  expect(await readSharedContext(...client, created.id)).toMatchObject({ ...expected, text: f.value.text });
});

test.each(['session', 'absolute-session', 'connection'])('share creation rechecks %s expiry when the final write executes', async mode => {
  const f = await fixture(), startedAt = Math.floor(Date.now() / 1000);
  let databaseTime = startedAt;
  f.sqlite.function('unixepoch', () => databaseTime);
  if (mode === 'connection') f.sqlite.prepare('UPDATE mcp_connections SET expires_at=?').run(startedAt + 60);
  else f.sqlite.prepare(`UPDATE sessions SET ${mode === 'session' ? 'expires_at' : 'absolute_expires_at'}=?`).run(startedAt + 60);
  f.intercept(sql => { if (sql.startsWith('INSERT INTO shared_contexts')) databaseTime = startedAt + 61; });
  const response = await f.create();
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ error: 'SHARE_NOT_ALLOWED_OR_FULL' });
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
});

test('share creation measures capacity and its full lifetime at the final write', async () => {
  const f = await fixture(), startedAt = Math.floor(Date.now() / 1000);
  let databaseTime = startedAt;
  f.sqlite.function('unixepoch', () => databaseTime);
  for (let index = 0; index < 20; index++) expect((await f.create()).status).toBe(201);
  f.sqlite.prepare('UPDATE shared_contexts SET expires_at=?').run(startedAt + 60);
  f.intercept(sql => { if (sql.startsWith('INSERT INTO shared_contexts')) databaseTime = startedAt + 61; });
  const response = await f.create();
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ createdAt: databaseTime, expiresAt: databaseTime + 86400 });
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts WHERE expires_at>unixepoch()').get()!.n).toBe(1);
});

test.each(['session', 'absolute-session', 'live', 'offline'])('MCP consent uses final write-time authorization and lifetime for %s', async mode => {
  const f = await fixture(), startedAt = Math.floor(Date.now() / 1000);
  let databaseTime = startedAt;
  f.sqlite.function('unixepoch', () => databaseTime);
  const expired = mode === 'session' || mode === 'absolute-session';
  if (expired) f.sqlite.prepare(`UPDATE sessions SET ${mode === 'session' ? 'expires_at' : 'absolute_expires_at'}=?`).run(startedAt + 60);
  const completeAuthorization = vi.fn(async () => ({ redirectTo: 'https://client.example/callback' }));
  const helpers = {
    approveConsent: async () => ({ request: { clientId: 'synthetic-client' }, headers: new Headers() }),
    lookupClient: async () => { databaseTime = startedAt + 61; return { clientName: 'Synthetic client', clientId: 'synthetic-client' }; },
    completeAuthorization,
  };
  const env = { ...f.env, OAUTH_KV: {} as KVNamespace, OAUTH_PROVIDER: helpers as unknown as OAuthEnv['OAUTH_PROVIDER'] };
  const headers = new Headers(f.request('/oauth/authorize').headers);
  headers.set('Content-Type', 'application/x-www-form-urlencoded');
  const body = new URLSearchParams({ handle: 'synthetic-consent', csrf: 'c'.repeat(43), decision: 'approve', scope: 'contexts:read' });
  if (mode === 'offline') body.append('scope', 'offline_access');
  const response = await oauthRoute(new Request('http://127.0.0.1:8787/oauth/authorize', { method: 'POST', headers, body }), env, {} as ExecutionContext);
  if (expired) {
    expect(response!.status).toBe(409);
    expect(await response!.json()).toEqual({ error: 'MCP_APPROVAL_CHANGED_OR_FULL' });
    expect(completeAuthorization).not.toHaveBeenCalled();
    expect(f.sqlite.prepare('SELECT count(*) AS n FROM mcp_connections').get()!.n).toBe(1);
  } else {
    expect(response!.status).toBe(302);
    expect(completeAuthorization).toHaveBeenCalledTimes(1);
    expect(f.sqlite.prepare('SELECT created_at,expires_at FROM mcp_connections WHERE id!=?').get(f.value.connectionId)).toEqual(expect.objectContaining({ created_at: databaseTime, expires_at: databaseTime + (mode === 'offline' ? 30 * 86400 : 3600) }));
  }
});

test.each(['', '   ', '\t\n', undefined])('blank client name %j cannot hide existing approvals or block sharing management', async clientName => {
  const f = await fixture();
  f.sqlite.prepare('UPDATE mcp_connections SET name=?').run('');
  const helpers = {
    approveConsent: async () => ({ request: { clientId: 'new-client' }, headers: new Headers() }),
    lookupClient: async () => ({ clientName, clientId: 'new-client' }),
    completeAuthorization: async () => ({ redirectTo: 'https://client.example/callback' }),
  };
  const env = { ...f.env, OAUTH_KV: {} as KVNamespace, OAUTH_PROVIDER: helpers as unknown as OAuthEnv['OAUTH_PROVIDER'] };
  const headers = new Headers(f.request('/oauth/authorize').headers);
  headers.set('Content-Type', 'application/x-www-form-urlencoded');
  const body = new URLSearchParams({ handle: 'synthetic-consent', csrf: 'c'.repeat(43), decision: 'approve', scope: 'contexts:read' });
  const approved = await oauthRoute(new Request('http://127.0.0.1:8787/oauth/authorize', { method: 'POST', headers, body }), env, {} as ExecutionContext);
  expect(approved!.status).toBe(302);
  expect(f.sqlite.prepare('SELECT name FROM mcp_connections WHERE client_id=?').get('new-client')!.name).toBe('new-client');
  const response = await sharingRoute(f.request('/api/ai/connections'), f.env);
  expect(response!.status).toBe(200);
  const { connections } = sharingConnectionsSchema.parse(await response!.json());
  expect(connections.map(value => value.name).sort()).toEqual(['new-client', 'synthetic-client']);
  expect(connections.find(value => value.id === f.value.connectionId)).toMatchObject({ contextsRead: 1, materialsRead: 0 });
});

test('revocation and authenticated deletion block subsequent reads and physically remove shared text', async () => {
  const f = await fixture(), summary = await (await f.create()).json() as { id: string };
  const denied = await sharingRoute(f.request(`/api/ai/shares/${summary.id}`, 'DELETE', undefined, { 'X-CSRF-Token': 'wrong' }), f.env);
  expect(denied!.status).toBe(403);
  const time = Math.floor(Date.now() / 1000), otherCookie = 'r'.repeat(43);
  f.sqlite.prepare('INSERT INTO accounts(id,login,encrypted_tokens,updated_at) VALUES(2,?,?,?)').run('other-synthetic-learner', 'unused-token', time);
  f.sqlite.prepare('INSERT INTO sessions(hash,account_id,csrf,expires_at,absolute_expires_at) VALUES(?,2,?,?,?)').run(await digest(otherCookie), 'c'.repeat(43), time + 86400, time + 86400);
  expect((await sharingRoute(f.request(`/api/ai/shares/${summary.id}`, 'DELETE', undefined, { Cookie: `lingfern_local_session=${otherCookie}` }), f.env))!.status).toBe(404);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(1);

  f.intercept(sql => { if (sql.includes('s.encrypted_context=?')) f.sqlite.exec('UPDATE mcp_connections SET revoked=1'); });
  await expect(readSharedContext(f.env, 1, 'synthetic-client', f.value.connectionId, summary.id)).rejects.toThrow('SHARE_NOT_FOUND');
  f.intercept();
  expect((await sharingRoute(f.request(`/api/ai/shares/${summary.id}`, 'DELETE'), f.env))!.status).toBe(200);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
  f.sqlite.exec('UPDATE mcp_connections SET revoked=0');
  expect((await f.create()).status).toBe(201);
  await revokeAccount(f.env.AUTH_DB!, 1);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
  expect(f.sqlite.prepare('SELECT revoked FROM mcp_connections').get()!.revoked).toBe(1);
});

test('ciphertext cannot be transplanted to another snapshot and sharing rate limits fail explicitly', async () => {
  const f = await fixture(), a = await (await f.create()).json() as { id: string }, b = await (await f.create()).json() as { id: string };
  f.sqlite.prepare('UPDATE shared_contexts SET encrypted_context=(SELECT encrypted_context FROM shared_contexts WHERE id=?) WHERE id=?').run(a.id, b.id);
  await expect(readSharedContext(f.env, 1, 'synthetic-client', f.value.connectionId, b.id)).rejects.toThrow();
  f.sqlite.exec("UPDATE auth_limits SET count=30 WHERE key LIKE 'sharing:%'");
  const limited = (await sharingRoute(f.request('/api/ai/shares'), f.env))!;
  expect(limited.status).toBe(429); expect(limited.headers.get('Retry-After')).toBe('60');
  expect(await limited.text()).not.toContain(f.value.text);
});


test('signed identity revocation removes temporary text and cannot revive old client approvals', async () => {
  const f = await fixture();
  expect((await f.create()).status).toBe(201);
  f.env.GITHUB_WEBHOOK_SECRET = 'synthetic-webhook-secret';
  const body = JSON.stringify({ action: 'revoked', sender: { id: 1 } }), delivery = crypto.randomUUID();
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(f.env.GITHUB_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))), byte => byte.toString(16).padStart(2, '0')).join('');
  const request = () => new Request('http://127.0.0.1:8787/api/auth/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${signature}`, 'X-GitHub-Delivery': delivery, 'X-GitHub-Event': 'github_app_authorization' }, body });
  expect((await webhookRoute(request(), f.env))!.status).toBe(202);
  expect(f.sqlite.prepare('SELECT count(*) AS n FROM shared_contexts').get()!.n).toBe(0);
  expect(f.sqlite.prepare('SELECT revoked FROM mcp_connections').get()!.revoked).toBe(1);
  expect((await webhookRoute(request(), f.env))!.status).toBe(202);
  f.sqlite.exec('UPDATE accounts SET revoked=0');
  expect(f.sqlite.prepare('SELECT revoked FROM mcp_connections').get()!.revoked).toBe(1);
});


test('common legacy Streamable HTTP protocol revisions retain tool discovery and text fallback', async () => {
  const f = await fixture();
  const auth = {token:'synthetic-verified-token',clientId:'synthetic-client',scopes:['mcp:read','contexts:read'],expiresAt:Math.floor(Date.now()/1000)+3600,resource:new URL('http://127.0.0.1:8787/mcp'),extra:{accountId:1,connectionId:f.value.connectionId}};
  for (const version of ['2024-11-05','2025-03-26','2025-06-18','2025-11-25']) {
    const call = async (method:string, params:unknown = {}) => {
      const response = await mcpFetch(new Request('http://127.0.0.1:8787/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':version},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),f.env,auth,[]);
      expect(response.status).toBe(200); const raw = await response.text(); return JSON.parse(raw.startsWith('event:') ? raw.split('\n').find(line=>line.startsWith('data: '))!.slice(6) : raw) as {result:{protocolVersion?:string;tools?:{name:string}[]}};
    };
    const initialized = await call('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'Synthetic compatibility profile',version:'1'}});
    expect(initialized.result.protocolVersion).toBe(version);
    expect((await call('tools/list')).result.tools?.map(t=>t.name)).toContain('fetch');
  }
});


test('modern per-request clients discover and list tools without a legacy initialization session', async () => {
  const f = await fixture();
  const auth = {token:'synthetic-verified-token',clientId:'synthetic-client',scopes:['mcp:read','contexts:read'],expiresAt:Math.floor(Date.now()/1000)+3600,resource:new URL('http://127.0.0.1:8787/mcp'),extra:{accountId:1,connectionId:f.value.connectionId}};
  const meta = {'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientCapabilities':{},'io.modelcontextprotocol/clientInfo':{name:'Synthetic modern client',version:'1'}};
  const call = async (method:string) => {
    const response = await mcpFetch(new Request('http://127.0.0.1:8787/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2026-07-28','Mcp-Method':method},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:{_meta:meta}})}),f.env,auth,[]);
    const body = await response.json() as {result:{supportedVersions?:string[];tools?:{name:string}[]}}; expect(response.status, JSON.stringify(body)).toBe(200); return body;
  };
  expect((await call('server/discover')).result.supportedVersions).toContain('2026-07-28');
  expect((await call('tools/list')).result.tools?.map((t:{name:string})=>t.name)).toContain('fetch');
});
