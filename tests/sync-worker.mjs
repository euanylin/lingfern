import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomUUID, webcrypto } from 'node:crypto';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

// Run Chrome against isolated workerd, D1 and a synthetic GitHub provider.
const root = process.cwd(), directory = await mkdtemp(path.join(tmpdir(), 'lingfern-sync-test-'));
const instance = randomUUID();
const origin = 'http://127.0.0.1:8787', address = 'http://127.0.0.1:8791', browserOrigin = 'http://127.0.0.1:5191';
const state = path.join(directory, 'state'), entry = path.join(directory, 'worker.ts'), configPath = path.join(directory, 'wrangler.json');
const cookie = 's'.repeat(43), cookie2 = 'u'.repeat(43), csrf = 'c'.repeat(43), logical = 'integration-shared';
const hash = value => createHash('sha256').update(value).digest('base64url');
const cli = ['wrangler', '--config', configPath];
await writeFile(entry, `import worker from ${JSON.stringify(path.join(root, 'worker/index.ts'))};import {installProvider,fixtureControl} from ${JSON.stringify(path.join(root, 'tests/fixtures/sync-provider.ts'))};export default {async fetch(request,env,ctx){const url=new URL(request.url);if(url.pathname==='/__sync_test_instance')return new Response('${instance}');if(url.pathname==='/__fixture')return fixtureControl(request,env);installProvider(env);url.port='8787';const headers=new Headers(request.headers);if(headers.get('Origin')==='${browserOrigin}')headers.set('Origin','${origin}');return worker.fetch(new Request(url,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body}),env,ctx)}};`);
await writeFile(configPath, JSON.stringify({ name: 'lingfern-sync-test', main: entry, compatibility_date: '2026-09-27', version_metadata: { binding: 'CF_VERSION_METADATA' }, compatibility_flags: ['nodejs_compat'], d1_databases: [{ binding: 'AUTH_DB', database_name: 'sync-test', database_id: '00000000-0000-0000-0000-000000000002', migrations_dir: path.join(root, 'worker/migrations') }], vars: { SYNC_ENABLED: 'true', LOCAL_AUTH: 'true', GITHUB_CLIENT_ID: 'synthetic-app', GITHUB_CLIENT_SECRET: 'synthetic-secret', TOKEN_ENCRYPTION_KEY: btoa('k'.repeat(32)), GITHUB_APP_SLUG: 'synthetic', GITHUB_WEBHOOK_SECRET: 'synthetic-webhook' } }));
function sql(command) { execFileSync('npx', [...cli, 'd1', 'execute', 'sync-test', '--local', '--persist-to', state, '--command', command], { stdio: 'pipe' }); }
execFileSync('npx', [...cli, 'd1', 'migrations', 'apply', 'sync-test', '--local', '--persist-to', state], { stdio: 'pipe' });
const time = Math.floor(Date.now() / 1000), key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode('k'.repeat(32)), 'AES-GCM', false, ['encrypt']);
for (const [id, credential] of [[1, cookie], [2, cookie2]]) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const encrypted = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`github:${id}`) }, key, new TextEncoder().encode(JSON.stringify({ access_token: `synthetic-access-${id}`, token_type: 'bearer', obtainedAt: time, expires_in: 28800 })));
  const sealed = JSON.stringify({ iv: Buffer.from(iv).toString('base64'), data: Buffer.from(encrypted).toString('base64') });
  sql(`INSERT INTO accounts(id,login,encrypted_tokens,updated_at) VALUES(${id},'synthetic${id === 1 ? '' : '2'}','${sealed}',${time});INSERT INTO sessions(hash,account_id,csrf,expires_at,absolute_expires_at) VALUES('${hash(credential)}',${id},'${csrf}',${time + 86400},${time + 86400});`);
}
const server = spawn('npx', [...cli, 'dev', '--local', '--ip', '127.0.0.1', '--port', '8791', '--persist-to', state], { stdio: 'ignore', detached: true });
let vite, browser, secondOrigin, secondRequests = 0;
const evidence = { scope: 'Synthetic GitHub, isolated local workerd/D1, two learning profiles within one isolated Chrome context/database; no real provider/two-device/website availability acceptance', availability: 'Real server SYNC_ENABLED=true with synthetic App/credentials in isolated config; no response flag rewriting. Default preview/production configuration is unchanged by this test.', operations: [] };
try { const prior = JSON.parse(await readFile('private/verification/sync-worker-integration.json', 'utf8')); evidence.previousRuns = [...(prior.previousRuns ?? []), { status: prior.status, failure: prior.failure, diagnostic: prior.diagnostic }]; } catch { /* Allow missing evidence on the first local run. */ }
async function request(route, body) { return fetch(address + route, { method: body ? 'POST' : 'GET', headers: { Cookie: `lingfern_local_session=${cookie}`, Origin: origin, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
async function control(mode) { const response = await request('/__fixture?mode=' + mode); assert.equal(response.status, 200); return response.json(); }
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    assert.equal(server.exitCode, null, 'isolated sync Worker exited before startup');
    try { if (await (await fetch(address + '/__sync_test_instance', { signal: AbortSignal.timeout(1000) })).text() === instance) { ready = true; break; } } catch { /* The listener is starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'isolated sync Worker did not start');
  const original = await (await request('/api/session')).json();
  if (original.error) evidence.diagnostic = { ...await control('diagnostic'), ...await control('native-redirect') };
  assert.equal(original.syncAvailable, true, JSON.stringify({ original, diagnostic: evidence.diagnostic })); assert.equal(original.account.id, 1);
  const choice = { installationId: 31, repositoryId: 21, name: 'lingfern-data', profileId: logical };
  const inspected = await request('/api/sync/inspect', choice); assert.equal(inspected.status, 200);
  const intent = (await inspected.json()).intent;
  const competing = await request('/api/sync/inspect', choice); assert.equal(competing.status, 200);
  const bound = await request('/api/sync/bind', { intent, confirm: true }); assert.equal(bound.status, 200); assert.equal((await bound.json()).syncAvailable, true);
  const outdated = await request('/api/sync/bind', { intent: (await competing.json()).intent, confirm: true });
  assert.equal(outdated.status, 409); assert.deepEqual(await outdated.json(), { error: 'BINDING_EXPIRED' });
  const summary = await (await request('/api/session')).json(); assert.equal(summary.syncAvailable, true);
  const scope = { accountId: 1, profileId: logical, bindingVersion: summary.bindings[0].bindingVersion };
  const firstPage = await (await request(`/api/sync/changes?profileId=${logical}&metadata=1`)).json();
  assert.equal(firstPage.files.length, 0);
  const treeCount = (await control('stats')).trees;
  const unchanged = await request(`/api/sync/changes?profileId=${logical}&metadata=1&sinceCommit=${firstPage.commit}`);
  assert.equal(unchanged.status, 200); assert.deepEqual(await unchanged.json(), { scope, commit: firstPage.commit, unchanged: true });
  assert.equal((await control('stats')).trees, treeCount);
  for (const suffix of [`sinceCommit=${firstPage.commit}`, 'metadata=1&sinceCommit=invalid', `metadata=1&cursor=${encodeURIComponent(firstPage.cursor)}&sinceCommit=${firstPage.commit}`]) assert.equal((await request(`/api/sync/changes?profileId=${logical}&${suffix}`)).status, 400);
  evidence.operations.push('Conditional current-head metadata skips tree/blob reads, retains verified scope, and rejects invalid SHA/cursor combinations');
  sql('DELETE FROM auth_limits');

  secondOrigin = createHttpServer((_request, response) => { secondRequests++; response.end('forbidden synthetic second origin'); });
  await new Promise((resolve, reject) => { secondOrigin.once('error', reject); secondOrigin.listen(8792, '127.0.0.1', resolve); });
  assert.equal((await control('native-manual')).status, 302);
  const beforeRedirect = await control('redirect');
  assert.equal((await request('/api/session')).status, 503);
  assert.equal((await request('/api/sync/repositories')).status, 503);
  const afterRedirect = await control('clear-redirect');
  assert.equal(afterRedirect.calls - beforeRedirect.calls, 2); assert.equal(secondRequests, 0);
  evidence.operations.push('Actual native workerd manual fetch returns a local 302 response; auth/Octokit reject redirected fixture responses; no second-origin request or credentials forwarded');
  vite = await createServer({ server: { host: '127.0.0.1', port: 5191, strictPort: true, hmr: false, ws: false } }); await vite.listen();
  browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
  const context = await browser.newContext(); await context.addCookies([{ name: 'lingfern_local_session', value: cookie, url: browserOrigin }]);
  const page = await context.newPage(), sent = [], appends = [];
  await page.route(browserOrigin + '/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Synthetic sync integration</title>' }));
  // The isolated fixture doesn't load the app shell that provides the scoring version.
  await page.addInitScript(hashes => { globalThis.__LINGFERN_RULE_HASHES__ = hashes; }, JSON.parse(vite.config.define.__LINGFERN_RULE_HASHES__));
  await page.route('**/api/**', async route => {
    try {
    const r = route.request(), url = new URL(r.url());
    const response = await fetch(address + url.pathname + url.search, { method: r.method(), headers: r.headers(), ...(r.postData() ? { body: r.postData() } : {}) });
    if (url.pathname === '/api/sync/batches') {
      sent.push(r.postDataJSON().batch.batchId);
      if (response.ok) appends.push((await response.clone().json()).append);
    }
    const headers = Object.fromEntries(response.headers); delete headers['content-encoding']; delete headers['content-length'];
    await route.fulfill({ status: response.status, headers, body: Buffer.from(await response.arrayBuffer()) });
    } catch (error) { evidence.bridgeFailure = String(error); await route.abort('failed'); }
  });
  await page.goto(browserOrigin + '/');
  await page.evaluate(async ({ scope, summary }) => {
    const { db } = await import('/src/data/db.ts'); const { allowSyncUpload } = await import('/src/data/syncClient.ts');
    const { appendSyncEvent } = await import('/src/data/sync.ts');
    globalThis.integration = { scope, consents: {}, db };
    for (const id of ['local-a', 'local-b']) {
      await db.table('profiles').put({ id, name: 'Synthetic local profile', createdAt: new Date().toISOString() });
      await db.table('syncClocks').put({ profileId: id, logicalProfileId: scope.profileId, deviceId: crypto.randomUUID(), counter: 0 });
      await db.table('settings').bulkPut([{ key: 'activeProfile', value: id }, { key: `profile:${id}:syncAccount`, value: JSON.stringify({ accountId: 1, profileId: scope.profileId }) }]);
      globalThis.integration.consents[id] = await allowSyncUpload(id, scope, summary);
    }
    await db.table('settings').put({ key: 'activeProfile', value: 'local-a' });
    await appendSyncEvent('local-a', { type: 'completion', payload: { recordId: 'synthetic-record', sessionId: 'synthetic-session', questionId: 'synthetic-question', rootId: 'synthetic-root', goalId: 'synthetic-goal', skill: 'reading', level: 'A1', mode: 'practice', contentHash: 'a'.repeat(64), correct: true, assistance: { hintLevel: 0, dictionaryUsed: false, audioCompleted: false, playbackRequests: 0 } } });
  }, { scope, summary });
  const backupRoute = '/api/sync/key-backup';
  assert.equal((await request(backupRoute)).status, 405);
  const vault = await page.evaluate(async () => {
    const { keyBackupTarget, uploadKeyBackup } = await import('/src/data/syncClient.ts');
    const { saveAiKey, sealAiKeys } = await import('/src/data/aiVault.ts');
    const signal = AbortSignal.timeout(30000);
    const target = await keyBackupTarget('local-a', signal);
    if (target.owner !== 'synthetic' || target.name !== 'lingfern-data') throw Error('unexpected repository');
    await saveAiKey('local-a', { id: 'portable', label: 'Private label', provider: 'openai', key: 'synthetic-secret-key' });
    await uploadKeyBackup('local-a', target, await sealAiKeys('local-a', 'synthetic-backup-passphrase'), signal);
    await saveAiKey('local-a', { id: 'portable', label: 'Private label', provider: 'openai', key: 'synthetic-updated-key' });
    const sealed = await sealAiKeys('local-a', 'synthetic-backup-passphrase');
    await uploadKeyBackup('local-a', target, sealed, signal);
    return sealed;
  });
  const saved = await control('backup'), raw = atob(saved.content);
  assert.equal(saved.backupWrites, 2);
  assert.equal(raw, JSON.stringify(vault));
  assert.doesNotMatch(raw, /synthetic-updated-key|Private label|synthetic-backup-passphrase/);
  assert.equal(await page.evaluate(async raw => {
    const { openAiKeys } = await import('/src/data/aiVault.ts');
    return (await openAiKeys('synthetic-backup-passphrase', JSON.parse(raw))).content.secrets.portable;
  }, raw), 'synthetic-updated-key');
  assert.equal((await request(backupRoute, { scope, vault })).status, 200);
  assert.equal((await request(backupRoute, { scope, vault, path: 'profile.json' })).status, 400);
  assert.equal((await request(backupRoute, { scope, vault: { ...vault, key: 'plaintext' } })).status, 400);
  assert.equal((await request(backupRoute, { scope: { ...scope, accountId: 2 }, vault })).status, 403);
  assert.equal((await request(backupRoute, { scope: { ...scope, bindingVersion: 'z'.repeat(43) }, vault })).status, 409);
  assert.equal((await control('backup')).backupWrites, 2);
  const afterBackup = await (await request(`/api/sync/changes?profileId=${logical}&metadata=1`)).json();
  assert.deepEqual(afterBackup.files, []);
  evidence.operations.push('Manual encrypted key backup creates, updates and verifies one portable file, outside automatic sync. Extra fields, stale bindings and wrong accounts rejected.');
  sql('DELETE FROM auth_limits');
  async function client(action, profile = 'local-a') {
    return page.evaluate(async ({ action, profile }) => {
      const { db, scope, consents } = globalThis.integration; const client = await import('/src/data/syncClient.ts');
      await db.table('settings').put({ key: 'activeProfile', value: profile });
      try { return { value: action === 'upload' ? await client.uploadSyncBatch(profile, consents[profile]) : await client.downloadSyncPage(profile, scope) }; } catch (error) { return { error: error.message }; }
    }, { action, profile });
  }
  async function drain(profile) {
    for (let i = 0; i < 5; i++) { const result = await client('upload', profile); assert.equal(result.error, undefined, JSON.stringify(result)); if (result.value === 'idle') return; assert.equal(result.value, 'uploaded'); }
    assert.fail('bounded synthetic upload queue did not drain');
  }
  await control('lost'); assert.ok((await client('upload')).error); assert.equal((await control('stats')).writes, 1);
  const retried = await client('upload'); assert.equal(retried.value, 'uploaded', JSON.stringify(retried)); assert.equal(sent.length, 2); assert.equal(new Set(sent).size, 1); assert.equal((await control('stats')).writes, 1);
  assert.deepEqual(appends, [undefined], 'An existing blob cannot prove an append');
  assert.equal(await page.evaluate(() => globalThis.integration.db.table('syncReceipts').where('profileId').equals('local-a').count()), 1);
  evidence.operations.push('Provider writes then loses ack; retry identical batchID acknowledges existing blob without second write');
  assert.ok((await client('download', 'local-b')).value);
  await page.evaluate(async () => { const { deleteLearningRecord } = await import('/src/data/deletion.ts'); await deleteLearningRecord('local-b', 'synthetic-record'); });
  await drain('local-b'); assert.ok((await client('download')).value);
  const beforeRecheck = await control('stats');
  const rechecked = (await client('download', 'local-b')).value;
  assert.equal(appends.at(-1)?.total, 2);
  assert.equal(rechecked.commit, appends.at(-1).commit);
  assert.equal((await control('stats')).trees, beforeRecheck.trees, 'A verified append only needs a conditional head check');
  await drain('local-a');
  const projected = await page.evaluate(async () => { const { readSyncEvents } = await import('/src/data/sync.ts'); const { projectSyncEvents } = await import('/src/shared/sync.ts'); return Promise.all(['local-a', 'local-b'].map(async id => { const p = projectSyncEvents(await readSyncEvents(id)); return { completions: p.completions.length, deleted: [...p.deletedRecords] }; })); });
  assert.deepEqual(projected, [{ completions: 0, deleted: ['synthetic-record'] }, { completions: 0, deleted: ['synthetic-record'] }]); evidence.operations.push('Second local profile downloads completion and uploads real deletion event; both projections retain tombstone after repeated downloads');
  await page.evaluate(async () => { const { appendSyncEvent } = await import('/src/data/sync.ts'); await appendSyncEvent('local-a', { type: 'saved_item', payload: { memoryId: 'synthetic-sense', saved: true } }); });
  const beforeSwitch = sent.length;
  await context.addCookies([{ name: 'lingfern_local_session', value: cookie2, url: browserOrigin }]);
  assert.equal((await client('upload')).error, 'SYNC_SCOPE_CHANGED'); assert.equal(sent.length, beforeSwitch); evidence.operations.push('Actual second-account session rejected against first-account pending batch/consent/binding before batch dispatch');
  await context.addCookies([{ name: 'lingfern_local_session', value: cookie, url: browserOrigin }]);
  await control('revoke-on-put'); assert.ok((await client('upload')).error);
  const receiptCount = await page.evaluate(() => globalThis.integration.db.table('syncUploads').where('profileId').equals('local-a').count()); assert.equal(receiptCount, 1);
  assert.equal((await client('upload')).error, 'SYNC_SCOPE_CHANGED'); await control('restore'); assert.equal((await client('upload')).value, 'uploaded'); evidence.operations.push('Revocation after provider write denies acknowledgment and later dispatch; restored synthetic account retries same pending batch without overwrite');

  sql('DELETE FROM auth_limits');
  await page.evaluate(async () => { const { recordLookup } = await import('/src/data/lookupHistory.ts'); await recordLookup('local-a', 'dictionary', 'apple'); await recordLookup('local-b', 'grammar', 'each / every'); await recordLookup('local-b', 'ipa', 'ɪ'); });
  await control('legacy'); await control('race');
  for (const profile of ['local-a', 'local-b', 'local-a']) {
    const result = await page.evaluate(async profile => { const { db, scope, consents } = globalThis.integration; const { requestSyncNow, synchronize, readSyncState } = await import('/src/data/syncClient.ts'); await db.table('settings').put({ key: 'activeProfile', value: profile }); await requestSyncNow(profile, scope); await synchronize(profile, consents[profile], async () => {}, new AbortController().signal); return readSyncState(profile, scope); }, profile);
    assert.equal(result.phase, 'synced', JSON.stringify(result)); assert.ok(result.lastSuccessAt);
  }
  const lookups = await page.evaluate(async () => { const { readLookupHistory } = await import('/src/data/lookupHistory.ts'); return Promise.all(['local-a', 'local-b'].map(id => readLookupHistory(id))); });
  assert.deepEqual(lookups[0], lookups[1]); assert.equal(lookups[0].length, 3);
  const archives = await page.evaluate(async () => { const { readSyncEvents } = await import('/src/data/sync.ts'); return Promise.all(['local-a', 'local-b'].map(async id => (await readSyncEvents(id)).filter(event => event.deviceId === 'legacy'))); });
  assert.deepEqual(archives[0], archives[1]); assert.equal(archives[0].length, 3); assert.equal(archives[0][0].payload.reviewEnabled, false);
  evidence.operations.push('Full coordinator round merges three lookup kinds across isolated local profiles, rechecks after upload, handles HTTP 409 from the provider by rereading before retry, and preserves original legacy wire events');
  sql('DELETE FROM auth_limits');
  const legacyHash = await page.evaluate(async () => {
    const { scope } = globalThis.integration;
    const { validateSyncBatch } = await import('/src/shared/sync.ts');
    const { receiveSyncBatch } = await import('/src/data/sync.ts');
    const { recordLookup } = await import('/src/data/lookupHistory.ts');
    const seed = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: scope.profileId, deviceId: 'numeric-boundary', batchId: 'numeric-boundary', events: [{ id: 'numeric-boundary', deviceId: 'numeric-boundary', counter: Number.MAX_SAFE_INTEGER, occurredAt: '2026-01-01T00:00:00.000Z', type: 'setting', payload: { key: 'theme', value: 'dark' } }] });
    await receiveSyncBatch('local-a', seed.batch, seed.hash);
    await recordLookup('local-a', 'dictionary', 'overflow lookup');
    return seed.hash;
  });
  await drain('local-a');
  const extendedDownload = await client('download', 'local-b'); assert.equal(extendedDownload.error, undefined, JSON.stringify(extendedDownload));
  assert.equal(extendedDownload.value.nextCursor, undefined);
  const extended = await page.evaluate(async () => {
    const { db } = globalThis.integration;
    const { readLookupHistory, removeLookup, recordLookup } = await import('/src/data/lookupHistory.ts');
    const rows = await readLookupHistory('local-b'), record = rows.find(row => row.term === 'overflow lookup');
    const batches = await db.table('syncBatches').where('profileId').equals('local-b').toArray();
    const legacy = batches.find(row => row.deviceId === 'numeric-boundary');
    const expanded = batches.find(row => row.batch.formatVersion === 2);
    if (!record || !legacy || !expanded) throw new Error('EXTENDED_SYNC_MISSING');
    await removeLookup('local-b', record.id);
    await recordLookup('local-b', 'dictionary', 'after overflow');
    return { legacyHash: legacy.hash, legacyCounter: legacy.batch.events[0].counter, extendedCounter: expanded.batch.events.find(event => event.type === 'lookup' && event.payload.term === 'overflow lookup').counter };
  });
  assert.deepEqual(extended, { legacyHash, legacyCounter: Number.MAX_SAFE_INTEGER, extendedCounter: '9007199254740992' });
  await drain('local-b');
  const returned = await client('download'); assert.equal(returned.error, undefined, JSON.stringify(returned)); assert.equal(returned.value.nextCursor, undefined);
  const extendedLookups = await page.evaluate(async () => { const { readLookupHistory } = await import('/src/data/lookupHistory.ts'); return Promise.all(['local-a', 'local-b'].map(id => readLookupHistory(id))); });
  assert.deepEqual(extendedLookups[0], extendedLookups[1]); assert.ok(extendedLookups[0].some(row => row.term === 'after overflow')); assert.ok(extendedLookups[0].every(row => row.term !== 'overflow lookup'));
  evidence.operations.push('Actual browser/Worker/provider uploads and downloads format 2 decimal counters after numeric MAX, retains the original format 1 hash, and converges removal/re-addition with extended observation clocks');
  const malformed = await page.evaluate(async () => {
    const { scope } = globalThis.integration, { canonicalJson } = await import('/src/shared/sync.ts');
    const batch = { product: 'Lingfern', formatVersion: 1, profileId: scope.profileId, deviceId: 'invalid-observation', batchId: 'invalid-observation', events: [{ id: 'invalid-observation', deviceId: 'invalid-observation', counter: 1, occurredAt: '2026-01-01T00:00:00.000Z', type: 'lookup_clear', payload: { seen: { 'numeric-boundary': Number.MAX_SAFE_INTEGER } } }] };
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(batch))))].map(value => value.toString(16).padStart(2, '0')).join('');
    return { scope, batch, hash };
  });
  sql('DELETE FROM auth_limits');
  const writesBeforeInvalid = (await control('stats')).writes;
  const invalidUpload = await request('/api/sync/batches', malformed);
  assert.equal(invalidUpload.status, 400); assert.deepEqual(await invalidUpload.json(), { error: 'SYNC_INTEGRITY' });
  assert.equal((await control('stats')).writes, writesBeforeInvalid);
  evidence.operations.push('Worker rejects a correctly hashed but causally impossible observation with HTTP 400 SYNC_INTEGRITY before any provider write');

  sql('DELETE FROM auth_limits');
  await page.evaluate(async () => {
    const { db } = globalThis.integration;
    const { saveWriting } = await import('/src/data/writing.ts');
    const { queueWriting } = await import('/src/data/writingSync.ts');
    await db.table('settings').put({ key: 'activeProfile', value: 'local-a' });
    const draft = await saveWriting('local-a', crypto.randomUUID(), undefined, { title: 'Synthetic note', folder: 'Sample', markdown: '# Draft', deleted: false });
    await queueWriting('local-a', draft);
  });
  await drain('local-a');
  assert.ok((await client('download', 'local-b')).value);
  const writingVersions = await page.evaluate(async () => {
    const { syncedWriting } = await import('/src/data/writingSync.ts');
    const { readWriting } = await import('/src/data/writing.ts');
    return { imported: await syncedWriting('local-b'), drafts: (await readWriting('local-b')).documents };
  });
  assert.equal(writingVersions.imported.length, 1);
  assert.equal(writingVersions.imported[0].version.markdown, '# Draft');
  assert.deepEqual(writingVersions.drafts, []);
  evidence.operations.push('Writing format 4 travels through the browser, Worker and synthetic GitHub repository; download leaves the local draft untouched until adopted');
  sql('DELETE FROM auth_limits');
  await page.evaluate(async () => {
    const { commitGarden, readGarden } = await import('/src/data/garden.ts');
    const { importWork } = await import('/src/growth/exchange.ts');
    const { db } = globalThis.integration;
    await db.table('settings').put({ key: 'activeProfile', value: 'local-a' });
    const { work } = await importWork('<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg"><path d="M10 80Q20 0 100 10Q80 91 10 80Z" fill="#427455"/></svg>', 'plant', 'Synthetic shoot');
    work.id = 'synthetic-shoot';
    await commitGarden('local-a', (await readGarden('local-a')).stamp, { id: work.id, work, apply: true, look: { base: 'pot', idle: false } });
  });
  await drain('local-a');
  const fetchAll = async () => {
    let page;
    do {
      const reply = await client('download', 'local-b');
      assert.equal(reply.error, undefined, JSON.stringify(reply));
      page = reply.value;
    } while (page.nextCursor);
  };
  await fetchAll();
  const garden = await page.evaluate(async () => {
    const { readGarden } = await import('/src/data/garden.ts');
    const target = await readGarden('local-b');
    const item = target.works.get(target.selected);
    return { id: target.selected, look: target.looks.get(target.selected), path: item?.resources.image.vector?.children[0]?.attrs.d, damaged: target.damaged };
  });
  assert.deepEqual(garden, { id: 'synthetic-shoot', look: { base: 'pot', idle: false }, path: 'M10 80Q20 0 100 10Q80 91 10 80Z', damaged: false });
  evidence.operations.push('Growth format 5 rebuilds a checked SVG, selection and per-work appearance on the receiving profile');
  sql('DELETE FROM auth_limits');
  await page.evaluate(async () => {
    const { saveChat } = await import('/src/data/assistantChats.ts');
    const { appendSyncEvent } = await import('/src/data/sync.ts');
    await globalThis.integration.db.table('settings').put({ key: 'activeProfile', value: 'local-a' });
    await appendSyncEvent('local-a', { type: 'submitted_answer', payload: { recordId: 'sample-answer', sessionId: 'sample-session',
      rootId: 'synthetic-root', questionId: 'synthetic-question', contentHash: 'a'.repeat(64),
      title: 'Synthetic material', prompt: 'Synthetic prompt', answer: 'Synthetic answer' } });
    await appendSyncEvent('local-a', { type: 'growth_activity', payload: { contentHash: 'a'.repeat(64), skill: 'reading', mode: 'practice',
      items: [{ rootId: 'synthetic-root', questionId: 'synthetic-question', slots: 1 }] } });
    await saveChat({ profileId: 'local-a', area: 'writing' }, { id: crypto.randomUUID(), updated: 1,
      messages: [{ role: 'user', content: 'Synthetic question' }, { role: 'assistant', content: 'Synthetic reply' }] });
  });
  await drain('local-a');
  const receivedTypes = () => page.evaluate(async () => {
    const { readChats } = await import('/src/data/assistantChats.ts');
    const { readSyncEvents } = await import('/src/data/sync.ts');
    return { activity: (await readSyncEvents('local-b', undefined, ['growth_activity'])).length,
      answers: (await readSyncEvents('local-b', undefined, ['submitted_answer'])).map(row => row.payload.answer),
      chats: (await readChats({ profileId: 'local-b', area: 'writing' })).map(chat => chat.messages.at(-1).content) };
  });
  await fetchAll();
  assert.deepEqual(await receivedTypes(), { activity: 1, answers: ['Synthetic answer'], chats: ['Synthetic reply'] });
  const legacy = await (await request(`/api/sync/changes?profileId=${logical}&metadata=1`)).json();
  assert.equal(legacy.total, (await control('stats')).paths.length - 3);
  evidence.operations.push('Activity, submitted answers and saved chats reach the peer with learning sync. Legacy pagination excludes all three formats.');
  sql('DELETE FROM auth_limits');
  const draft = await page.evaluate(async () => {
    const { settings, createSession, claimSession, saveWorkspaceDraft, selectWorkspaceQuestion } = await import('/src/data/db.ts');
    await settings.put({ key: 'activeProfile', value: 'local-a' });
    const { default: lesson } = await import('/tests/fixtures/content/b1-summary-reading.json');
    const session = await createSession(lesson, 'local-a');
    await claimSession(session.id, 'synthetic-owner');
    const question = lesson.materials.flatMap(m => m.questions)[1].id;
    await selectWorkspaceQuestion(session.id, 'synthetic-owner', question);
    await saveWorkspaceDraft(session.id, 'synthetic-owner', question, 'Synthetic unfinished draft');
    return { id: session.id, question };
  });
  await drain('local-a');
  await fetchAll();
  const restored = await page.evaluate(async () => {
    const { applyPracticeUpdates } = await import('/src/data/practiceSync.ts');
    await applyPracticeUpdates('local-b');
    const session = await globalThis.integration.db.table('sessions').where('profileId').equals('local-b').first();
    return { id: session?.syncSessionId, question: session?.workspace?.selected, answer: session?.workspace?.drafts[session.workspace.selected] };
  });
  assert.deepEqual(restored, { ...draft, answer: 'Synthetic unfinished draft' });
  evidence.operations.push('A saved exercise resumes on the second profile with its selected question and unsubmitted draft.');
  sql('DELETE FROM auth_limits');
  await control('conflict'); assert.ok((await client('download')).value);
  const conflicts = await page.evaluate(() => globalThis.integration.db.table('syncConflicts').where('profileId').equals('local-a').count()); assert.equal(conflicts, 1); evidence.operations.push('Changed same-path remote batch with new blob SHA is quarantined; no incoming conflicting completion projected');
  const after = await page.evaluate(async () => { const { readSyncEvents } = await import('/src/data/sync.ts'); const { projectSyncEvents } = await import('/src/shared/sync.ts'); const events = await readSyncEvents('local-a'); return { completions: projectSyncEvents(events).completions.length, originalCorrect: events.find(event => event.type === 'completion').payload.correct }; }); assert.deepEqual(after, { completions: 0, originalCorrect: true });
  const { owner, name, bindingVersion } = summary.bindings[0];
  const disconnect = { profileId: logical, confirm: true, binding: { owner, name, bindingVersion } };
  const stale = await request('/api/sync/disconnect', { ...disconnect, binding: { owner, name, bindingVersion: 'x'.repeat(43) } });
  assert.equal(stale.status, 409); assert.deepEqual(await stale.json(), { error: 'AUTHORISATION_CHANGED' });
  assert.equal((await (await request('/api/session')).json()).bindings[0].bindingVersion, bindingVersion);
  const removed = await request('/api/sync/disconnect', disconnect);
  assert.equal(removed.status, 200); assert.deepEqual(await removed.json(), { disconnected: true });
  assert.deepEqual((await (await request('/api/session')).json()).bindings, []);
  evidence.operations.push('A stale binding confirmation preserves the replacement. Its exact generation disconnects in local D1.');
  await control('redirect'); const disconnected = await request('/api/auth/disconnect', { confirm: true });
  assert.equal(disconnected.status, 200); assert.deepEqual(await disconnected.json(), { disconnected: true, providerRevoked: false });
  assert.equal((await (await request('/api/session')).json()).account, null); assert.equal(secondRequests, 0);
  evidence.operations.push('Actual workerd grant DELETE redirect reports providerRevoked false, still revokes local identity/session, and sends no requests to the second origin');
  evidence.status = 'passed'; evidence.requests = sent.length; evidence.provider = await control('stats');
} catch (error) { evidence.status = 'failed'; evidence.failure = String(error); throw error; }
finally {
  await mkdir('private/verification', { recursive: true }); await writeFile('private/verification/sync-worker-integration.json', JSON.stringify(evidence, null, 2) + '\n');
  await browser?.close(); await vite?.close(); if (secondOrigin) await new Promise(resolve => secondOrigin.close(resolve)); try { process.kill(-server.pid, 'SIGTERM'); } catch { /* Ignore an already-ended child. */ } await rm(directory, { recursive: true, force: true });
}
console.log('Isolated sync client/Worker/D1/synthetic-provider integration passed.');
