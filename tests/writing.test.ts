import { beforeEach, expect, it, vi } from 'vitest';
import { saveExtensions,readExtensions,savedMcpServer,checkMcpServer } from '../src/app/writing/extensionRecords';
import { db, profiles, settings, syncClocks } from '../src/data/db';
import { chatPrefix, readChats, saveChat } from '../src/data/assistantChats';
import { deleteWritingVersion, exportWriting, purgeWriting, readWriting, restoreWriting, saveWriting, saveWritingEdits, writingHistory } from '../src/data/writing';
import { adoptWriting, applyWritingSync, queueWriting, syncedWriting } from '../src/data/writingSync';
import { exportBackup, inspectBackup } from '../src/data/backup';
import { appendSyncEvent, confirmSyncBatch, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import { writingRoute, writingMcpRoute } from '../worker/writing';
import { strToU8, zipSync } from 'fflate';
import { fromExtensionFile, importExtensions } from '../src/app/writing/extensionStore';
import { writingSyncFits, type WritingRevision } from '../src/shared/writing';

const content = { title: 'Draft', folder: 'Notes', markdown: '# Before', deleted: false };
beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

it('keeps local conversations scoped and removes only a purged document’s chats', async () => {
  const doc = await saveWriting('p', crypto.randomUUID(), undefined, content);
  const scope = { area: 'writing' as const, profileId: 'p', target: doc.id };
  const tree = { ...scope, area: 'tree' as const };
  const chat = { id: crypto.randomUUID(), updated: 1, messages: [
    { role: 'user' as const, content: 'Local question' }, { role: 'assistant' as const, content: 'Local answer' },
  ] };
  await saveChat(scope, chat);
  await saveChat(tree, chat);
  await settings.put({ key: chatPrefix(scope) + crypto.randomUUID(), value: '{broken' });
  await saveChat(scope, { ...chat, updated: 2 });
  expect(await readChats(scope)).toEqual([{ ...chat, updated: 2 }]);
  expect(await readChats({ ...scope, profileId: 'other' })).toEqual([]);
  expect(await readChats({ ...scope, target: undefined })).toEqual([]);
  expect(JSON.stringify(await exportWriting('p'))).not.toContain('Local question');
  const trash = await saveWriting('p', doc.id, doc.revision, { ...content, deleted: true });
  await purgeWriting('p', [trash]);
  expect(await readChats(scope)).toEqual([]);
  expect(await readChats(tree)).toEqual([chat]);
  await expect(saveChat(scope, chat)).rejects.toThrow('WRITING_MISSING');
});

it('preserves newer trash and rolls back a stale purge after another tab restores and deletes it again', async () => {
  const first = await saveWriting('p', crypto.randomUUID(), undefined, { ...content, deleted: true });
  const old = await saveWriting('p', crypto.randomUUID(), undefined, { ...content, deleted: true });
  const restored = await saveWriting('p', old.id, old.revision, { ...content, markdown: 'Updated' }, true);
  const newer = await saveWriting('p', old.id, restored.revision, { ...content, markdown: 'Updated', deleted: true }, true);
  await expect(purgeWriting('p', [first, old])).rejects.toThrow('WRITING_CONFLICT');
  expect((await readWriting('p')).documents).toEqual(expect.arrayContaining([first, newer]));
  expect(await writingHistory('p', old.id)).toContainEqual(restored);
});

it('keeps original versions and rolls back a multi-document edit if any revision is stale', async () => {
  const first = await saveWriting('p', crypto.randomUUID(), undefined, content);
  const second = await saveWriting('p', crypto.randomUUID(), undefined, content);
  const update = await saveWriting('p', first.id, first.revision, { ...content, markdown: '# After' }, true);
  await expect(saveWritingEdits('p', [
    { id: second.id, expected: second.revision, content: { ...content, markdown: 'Edited' } },
    { id: first.id, expected: first.revision, content },
  ])).rejects.toThrow('WRITING_CONFLICT');
  expect((await readWriting('p')).documents).toContainEqual(second);
  expect((await writingHistory('p', first.id))).toEqual([first]);
  expect((await writingHistory('p', second.id))).toEqual([]);
  expect((await readWriting('p')).documents).toContainEqual(update);
});

it('deletes only the selected local checkpoint, leaving the current document and other copies intact', async () => {
  const first = await saveWriting('p', crypto.randomUUID(), undefined, content);
  const second = await saveWriting('p', first.id, first.revision, { ...content, markdown: 'Second' }, true);
  const current = await saveWriting('p', first.id, second.revision, { ...content, markdown: 'Current' }, true);
  const copy = { ...first, id: crypto.randomUUID() };
  await db.table('writingVersions').bulkPut([{ ...first, profileId: 'q' }, { ...copy, profileId: 'p' }]);
  await deleteWritingVersion('p', first.id, first.revision);
  expect(await writingHistory('p', first.id)).toEqual([second]);
  expect(await writingHistory('q', first.id)).toEqual([first]);
  expect(await writingHistory('p', copy.id)).toEqual([copy]);
  expect((await readWriting('p')).documents).toEqual([current]);
});

it('restores drafts and history as copies without overwriting originals', async () => {
  const initial = await saveWriting('p', crypto.randomUUID(), undefined, content);
  const latest = await saveWriting('p', initial.id, initial.revision, { ...content, deleted: true }, true);
  const backup = await exportWriting('p');
  await restoreWriting('p', backup);
  const { documents } = await readWriting('p');
  expect(documents).toHaveLength(2);
  expect(documents).toContainEqual(latest);
  const recovered = documents.find(row => row.id !== initial.id)!;
  expect(recovered).toMatchObject({ revision: latest.revision, deleted: true });
  expect(await writingHistory('p', recovered.id)).toEqual([{ ...initial, id: recovered.id }]);
  expect((await readWriting('q')).documents).toEqual([]);
  await syncClocks.put({ profileId: 'p', deleted: true });
  await expect(restoreWriting('p', backup)).rejects.toThrow('PROFILE_DELETED');
});

it('queues only explicitly opted-in revisions, preserves concurrent branches, and excludes them from learning backups', async () => {
  await profiles.put({ id: 'local', name: 'Synthetic', createdAt: new Date().toISOString() });
  await syncClocks.put({ profileId: 'local', logicalProfileId: 'shared', deviceId: 'browser1', counter: 0 });
  const local = await saveWriting('local', crypto.randomUUID(), undefined, { ...content, docx: 'UEsDBA==', originalDocx: 'UEsDBAE=' });
  await expect(queueWriting('local', local)).rejects.toThrow('SYNC_NOT_BOUND');
  await settings.bulkPut([
    { key: 'profile:local:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'shared' }) },
    { key: 'profile:local:syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope: { accountId: 1, profileId: 'shared', bindingVersion: 's'.repeat(43) } }) },
  ]);
  await queueWriting('local', local);
  await queueWriting('local', local);
  const sealed = (await pendingSyncBatch('local'))!;
  expect(sealed.batch.formatVersion).toBe(4);
  expect(sealed.batch.events).toHaveLength(1);
  const remote: WritingRevision = { ...local, revision: crypto.randomUUID(), markdown: '# Device two' };
  const incoming = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: 'shared', deviceId: 'browser2', batchId: 'batch2', events: [
    { type: 'writing_version', id: 'incoming', deviceId: 'browser2', counter: 2, occurredAt: remote.updatedAt, payload: { ...remote, parents: [] } },
  ] });
  await receiveSyncBatch('local', incoming.batch, incoming.hash);
  expect(await syncedWriting('local')).toEqual(expect.arrayContaining([expect.objectContaining({ conflict: true, version: { ...local, parents: [] } }), expect.objectContaining({ conflict: true, version: { ...remote, parents: [] } })]));
  expect((await readWriting('local')).documents).toEqual([local]);
  await adoptWriting('local', { ...remote, parents: [] }, local.revision);
  expect((await writingHistory('local', local.id))[0]).toEqual(local);
  const merged = (await readWriting('local')).documents[0];
  expect(merged.docx).toBe(local.docx);
  expect(merged.originalDocx).toBe(local.originalDocx);
  expect(writingSyncFits(merged)).toBe(true);
  expect(writingSyncFits({ ...merged, originalDocx: 'A'.repeat(220_000) })).toBe(false);
  await queueWriting('local', merged);
  expect(await readSyncEvents('local', db, ['writing_version'])).toHaveLength(3);
  expect(await syncedWriting('local')).toEqual([expect.objectContaining({ conflict: false, version: expect.objectContaining({ revision: merged.revision }) })]);
  const backup = await inspectBackup(await exportBackup('local'));
  expect(backup.records.writingDocuments[0].docx).toBe(local.docx);
  expect(backup.records.writingDocuments[0].originalDocx).toBe(local.originalDocx);
  expect(backup.records.syncEvents).toEqual([]);
  expect(backup.records.syncBatches).toEqual([]);
});

it('seals existing plain-text edits with absent Word packages without blocking later events', async () => {
  const version = await saveWriting('local', crypto.randomUUID(), undefined, { ...content, docx: undefined, originalDocx: undefined });
  const event = await appendSyncEvent('local', { type: 'writing_version', payload: { ...version, parents: [] } });
  // Older editors saved explicit undefined fields in IndexedDB.
  await db.table('syncEvents').put({ ...event, profileId: 'local', payload: { ...version, parents: [] } });
  await appendSyncEvent('local', { type: 'setting', payload: { key: 'locale', value: 'en' } });
  const sealed = (await pendingSyncBatch('local'))!;
  expect(sealed.batch.events[0].payload).not.toHaveProperty('docx');
  expect(sealed.batch.events[0].payload).not.toHaveProperty('originalDocx');
  expect((await validateSyncBatch(JSON.parse(JSON.stringify(sealed.batch)))).hash).toBe(sealed.hash);
  await confirmSyncBatch('local', sealed.deviceId, sealed.batchId, sealed.hash);
  expect((await pendingSyncBatch('local'))?.batch.events[0].type).toBe('setting');
});

it('resumes sync after restoring a matching document without creating a duplicate checkpoint', async () => {
  const restored = await saveWriting('local', crypto.randomUUID(), undefined, content);
  await appendSyncEvent('local', { type: 'writing_version', payload: { ...restored, parents: [] } });
  expect(await applyWritingSync('local')).toEqual({ applied: 0, conflicts: 0 });
  expect(await writingHistory('local', restored.id)).toEqual([]);
  await appendSyncEvent('local', { type: 'writing_version', payload: {
    ...restored, markdown: 'Remote edit', revision: crypto.randomUUID(), parents: [restored.revision],
  } });
  expect(await applyWritingSync('local')).toEqual({ applied: 1, conflicts: 0 });
  expect(await writingHistory('local', restored.id)).toEqual([restored]);
});

it('keeps the local sync parent when a matching download overlaps an upload queue', async () => {
  const profile = 'local';
  await syncClocks.put({ profileId: profile, logicalProfileId: 'shared', deviceId: 'browser1', counter: 0 });
  await settings.bulkPut([
    { key: 'profile:local:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'shared' }) },
    { key: 'profile:local:syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope: { accountId: 1, profileId: 'shared', bindingVersion: 's'.repeat(43) } }) },
  ]);
  const local = await saveWriting(profile, crypto.randomUUID(), undefined, content);
  await appendSyncEvent(profile, { type: 'writing_version', payload: { ...local, revision: crypto.randomUUID(), parents: [] } });
  const transaction = db.transaction.bind(db);
  const intercept = vi.spyOn(db, 'transaction').mockImplementation((...args) => {
    intercept.mockRestore();
    expect(args[0]).toBe('r');
    return transaction(...args).then(async snapshot => {
      await queueWriting(profile, local);
      return snapshot;
    });
  });
  try { await applyWritingSync(profile); } finally { intercept.mockRestore(); }
  // Once sealed, this parent must survive subsequent queue coalescing.
  await pendingSyncBatch(profile);
  const next = await saveWriting(profile, local.id, local.revision, { ...content, markdown: 'Next draft' });
  await queueWriting(profile, next);
  const events = await readSyncEvents(profile, db, ['writing_version']);
  expect(events).toContainEqual(expect.objectContaining({ payload: expect.objectContaining({ revision: next.revision, parents: [local.revision] }) }));
});

it('adopts a single remote writing head and leaves a conflicting pair to the writer', async () => {
  await profiles.put({ id: 'local', name: 'Synthetic', createdAt: new Date().toISOString() });
  await syncClocks.put({ profileId: 'local', logicalProfileId: 'shared', deviceId: 'browser1', counter: 0 });
  const base = { ...content, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
  const remote: WritingRevision = { ...base, revision: crypto.randomUUID(), markdown: '# From the other device' };
  const deliver = async (events: object[]) => {
    const incoming = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: 'shared', deviceId: 'browser2',
      batchId: 'batch-' + crypto.randomUUID(), events: events.map((payload, index) => ({ type: 'writing_version', id: 'event-' + index, deviceId: 'browser2', counter: index + 2, occurredAt: remote.updatedAt, payload })) });
    await receiveSyncBatch('local', incoming.batch, incoming.hash);
  };

  // An established remote head advances the local copy and keeps its earlier revision.
  await adoptWriting('local', { ...base, parents: [] }, undefined, true);
  await deliver([{ ...remote, parents: [base.revision] }]);
  expect(await applyWritingSync('local')).toEqual({ applied: 1, conflicts: 0 });
  expect((await readWriting('local')).documents[0].markdown).toBe('# From the other device');
  expect(await writingHistory('local', base.id)).toHaveLength(1);

  // Two sibling heads from the same parent are a genuine conflict; neither copy is overwritten.
  const clash: WritingRevision = { ...base, id: crypto.randomUUID(), revision: crypto.randomUUID(), markdown: '# Left' };
  const rival: WritingRevision = { ...clash, revision: crypto.randomUUID(), markdown: '# Right' };
  const simultaneous = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: 'shared', deviceId: 'browser3', batchId: 'batch-clash', events: [
    { type: 'writing_version', id: 'clash-1', deviceId: 'browser3', counter: 2, occurredAt: clash.updatedAt, payload: { ...clash, parents: [] } },
    { type: 'writing_version', id: 'clash-2', deviceId: 'browser3', counter: 3, occurredAt: rival.updatedAt, payload: { ...rival, parents: [] } },
  ] });
  await receiveSyncBatch('local', simultaneous.batch, simultaneous.hash);
  const before = (await readWriting('local')).documents.some(row => row.id === clash.id);
  expect(await applyWritingSync('local')).toEqual({ applied: 0, conflicts: 1 });
  expect((await readWriting('local')).documents.some(row => row.id === clash.id)).toBe(before);
  expect(await syncedWriting('local')).toEqual(expect.arrayContaining([{ id: clash.id, version: expect.objectContaining({ markdown: '# Left' }), conflict: true }]));
});

it('keeps unqueued changes and does not recreate purged tombstones on sync replay', async () => {
  await profiles.put({ id: 'local', name: 'Synthetic', createdAt: new Date().toISOString() });
  await syncClocks.put({ profileId: 'local', logicalProfileId: 'shared', deviceId: 'browser1', counter: 0 });
  const deliver = async (counter: number, payload: WritingRevision, parents: string[]) => {
    const incoming = await validateSyncBatch({ product: 'Lingfern', formatVersion: 4, profileId: 'shared', deviceId: 'browser2',
      batchId: 'batch-' + counter, events: [{ type: 'writing_version', id: 'event-' + counter, deviceId: 'browser2', counter,
        occurredAt: payload.updatedAt, payload: { ...payload, parents } }] });
    await receiveSyncBatch('local', incoming.batch, incoming.hash);
    return applyWritingSync('local');
  };
  const first = { ...content, id: crypto.randomUUID(), revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
  const restored = await saveWriting('local', first.id, undefined, { ...content, markdown: 'Restored local draft' });
  expect(await deliver(1, first, [])).toEqual({ applied: 0, conflicts: 1 });
  expect((await readWriting('local')).documents).toEqual([restored]);
  await adoptWriting('local', { ...first, parents: [] }, restored.revision);
  expect(await applyWritingSync('local')).toEqual({ applied: 0, conflicts: 0 });
  const second = { ...first, revision: crypto.randomUUID(), markdown: 'Second' };
  expect((await deliver(2, second, [first.revision])).applied).toBe(1);
  const saved = (await readWriting('local')).documents[0];
  const changed = await saveWriting('local', saved.id, saved.revision, { ...content, markdown: 'Local only' });
  expect(await applyWritingSync('local')).toEqual({ applied: 0, conflicts: 1 });
  expect((await readWriting('local')).documents).toEqual([changed]);

  const trashed = { ...first, id: crypto.randomUUID(), revision: crypto.randomUUID(), deleted: true };
  const localTrash = await saveWriting('local', trashed.id, undefined, { ...content, deleted: true });
  await deliver(3, trashed, []);
  await purgeWriting('local', [localTrash]);
  await applyWritingSync('local');
  expect((await readWriting('local')).documents).toEqual([changed]);
});

it('imports Agent Skills metadata while stripping connection secrets from imported MCP configs', () => {
  expect(fromExtensionFile('draft/SKILL.md', '---\nname: draft\ndescription: |\n  Help draft.\n---\nWrite clearly.')).toMatchObject({ name: 'draft', kind: 'skill', content: 'Write clearly.', enabled: false });
  expect(fromExtensionFile('.mcp.json', '{"mcpServers":{"test":{"url":"https://example.com/mcp","headers":{"Authorization":"secret"}}}}')).toMatchObject({ kind: 'mcp', content: '{"url":"https://example.com/mcp"}', enabled: false });
  expect(() => fromExtensionFile('draft/SKILL.md', '---\nname: Invalid Name\ndescription: Help draft.\n---\nText')).toThrow();
});

it('streams only to the selected fixed provider and rejects cross-origin and unknown MCP requests without sending secrets', async () => {
  const external = vi.fn(async () => new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', external);
  try {
    const request = (path: string, origin: string, body: object) => new Request('https://lingfern.com/api/writing/' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const payload = { provider: 'openai', model: 'test', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Draft' }] };
    expect((await writingRoute(request('generate', 'https://elsewhere.example', payload), {}))?.status).toBe(403);
    expect((await writingMcpRoute(request('mcp', 'https://lingfern.com', { endpoint: 'https://unapproved.example/mcp', token: 'synthetic', protocol: '2025-11-25', message: { jsonrpc: '2.0', id: 1, method: 'tools/list' } }), {}))?.status).toBe(403);
    expect(external).not.toHaveBeenCalled();
    const output = await writingRoute(request('generate', 'https://lingfern.com', payload), {});
    expect(await output?.text()).toContain('[DONE]');
    expect(external).toHaveBeenCalledWith('https://api.openai.com/v1/chat/completions', expect.objectContaining({ redirect: 'manual' }));
    expect(output?.headers.get('Cache-Control')).toBe('private, no-store');
  } finally { vi.unstubAllGlobals(); }
});

it('requires a matching MCP reply for calls and accepts an empty acknowledgment only for notifications', async () => {
  const endpoint = 'https://approved.example/mcp';
  const send = (message: object) => writingMcpRoute(new Request('https://lingfern.com/api/writing/mcp', {
    method: 'POST', headers: { Origin: 'https://lingfern.com', 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint, token: '', protocol: '2025-11-25', message: { jsonrpc: '2.0', ...message } }),
  }), { WRITING_MCP_ENDPOINTS: endpoint });
  const upstream = vi.fn(async () => new Response(null, { status: 202 }));
  vi.stubGlobal('fetch', upstream);
  try {
    expect((await send({ method: 'tools/call' }))?.status).toBe(400);
    expect((await send({ method: 'notifications/initialized', id: 2 }))?.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    expect((await send({ method: 'notifications/initialized' }))?.status).toBe(200);
    expect((await send({ method: 'tools/call', id: 1 }))?.status).toBe(502);
    upstream.mockResolvedValueOnce(Response.json({ jsonrpc: '2.0', id: 1, method: 'tools/call' }));
    expect((await send({ method: 'tools/call', id: 1 }))?.status).toBe(502);
  } finally { vi.unstubAllGlobals(); }
});

it.each(['\n', '\r', '\r\n'])('lists and invokes an allowlisted MCP operation through a bounded SSE response (%j)', async newline => {
  const captured: { endpoint: string; request?: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (endpoint: string, request?: RequestInit) => {
    captured.push({ endpoint, request });
    return new Response('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"lookup"}]}}\n\n'.replaceAll('\n', newline), {
      headers: { 'Content-Type': 'text/event-stream', 'Mcp-Session-Id': 'test-session' },
    });
  });
  try {
    const endpoint = 'https://approved.example/mcp';
    const message = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
    const request = (contentType?:string) => new Request('https://lingfern.com/api/writing/mcp', {
      method: 'POST', headers: { Origin: 'https://lingfern.com', ...(contentType && {'Content-Type':contentType}) },
      body: JSON.stringify({ endpoint, token: 'synthetic', session: 'test-session', protocol: '2025-11-25', message }),
    });
    expect((await writingMcpRoute(request(), {WRITING_MCP_ENDPOINTS:endpoint}))?.status).toBe(415);
    expect(captured).toHaveLength(0);
    const response = await writingMcpRoute(request('application/json; charset=utf-8'), { WRITING_MCP_ENDPOINTS: endpoint });
    expect(await response?.json()).toEqual({ session: 'test-session', message: { jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'lookup' }] } } });
    expect(captured[0].endpoint).toBe(endpoint);
    expect(captured[0].request?.redirect).toBe('manual');
    expect(new Headers(captured[0].request?.headers).get('Mcp-Session-Id')).toBe('test-session');
  } finally { vi.unstubAllGlobals(); }
});

it('keeps an enabled server selectable when restoring disabled copies of the same endpoint',async()=>{
  const url='https://tools.example/mcp';
  const active={id:crypto.randomUUID(),name:'Tools',kind:'mcp' as const,description:'',content:JSON.stringify({url}),enabled:true,files:[]};
  await saveExtensions('p',active);
  await restoreWriting('p',await exportWriting('p'));
  const servers=await readExtensions('p');
  const restored=servers.find(item=>item.id!==active.id)!;
  expect(restored.enabled).toBe(false);
  for (const list of [[restored,active],[active,restored]]) {
    expect(savedMcpServer(list,url)).toBe(active);
    expect(savedMcpServer(list,url+'/missing')).toBeUndefined();
  }
  expect(savedMcpServer([restored],url)).toBe(restored);
  await saveExtensions('p',{...active,enabled:false});
  expect(savedMcpServer(await readExtensions('p'),url)?.enabled).toBe(false);
  await saveExtensions('p',active);
  const updated=await readExtensions('p');
  expect(updated).toHaveLength(2);
  expect(updated).toContainEqual(restored);
  expect(savedMcpServer(updated,url)).toEqual(active);
});

it('prevents duplicate grants and respects a saved server being disabled between planning and execution',async()=>{
  const url='https://tools.example/mcp';
  const server={id:crypto.randomUUID(),name:'Tools',kind:'mcp' as const,description:'',content:JSON.stringify({url}),enabled:true,files:[]};
  const other={...server,id:crypto.randomUUID()};
  const grants=await Promise.allSettled([saveExtensions('p',server),saveExtensions('p',other)]);
  expect(grants.filter(row=>row.status==='fulfilled')).toHaveLength(1);
  const [saved]=await readExtensions('p');
  await checkMcpServer('p',saved.id,url);
  await saveExtensions('p',{...saved,enabled:false});
  await expect(checkMcpServer('p',saved.id,url)).rejects.toThrow('MCP_ENDPOINT_DISABLED');
  await saveExtensions('other',server);
  await expect(checkMcpServer('other',server.id,url+'/wrong')).rejects.toThrow('MCP_ENDPOINT_DISABLED');
  await expect(saveExtensions('p',{...server,content:JSON.stringify({url:'https://localhost/mcp'})})).rejects.toThrow();
});

it('rejects active plug-ins with duplicate commands and rolls back the entire import',async()=>{
  const plugin={id:crypto.randomUUID(),name:'Tools',kind:'plugin' as const,description:'',enabled:true,files:[]};
  const command={name:'Read',prompt:'Explain the text'};
  const valid={...plugin,content:JSON.stringify({commands:[command]})};
  await expect(saveExtensions('p',valid,{...plugin,id:crypto.randomUUID(),
    content:JSON.stringify({commands:[command,command]})})).rejects.toThrow();
  expect(await readExtensions('p')).toEqual([]);
  await expect(saveExtensions('p',{...plugin,content:JSON.stringify({commands:[{...command,prompt:'api_key=fixture-secret'}]})}))
    .rejects.toThrow('SECRET');
});

it('keeps connection settings out of imported rules, skill files and restored workspaces', async () => {
  const url = 'https://approved.example/mcp';
  const server = { url, headers: { 'X-Session': 'hidden-header' }, env: { LANGUAGE: 'hidden-value' }, command: 'hidden-command' };
  const config = JSON.stringify({ mcpServers: { client: server } });
  const clean = { kind: 'mcp', enabled: false, files: [], content: JSON.stringify({ url }) };
  for (const name of ['.mcp.json', 'MCP.json', 'team.MCP.JSON', 'claude_desktop_config.json', 'connection.json']) {
    expect(fromExtensionFile(name, config)).toMatchObject(clean);
  }
  expect(fromExtensionFile('server.json', JSON.stringify(server))).toMatchObject(clean);
  expect(() => fromExtensionFile('config.json', '{"mcpServers":{"client":{"command":"hidden-command"}}}')).toThrow();
  const ordinary = JSON.stringify({ title: 'Documentation', url: 'https://example.com' });
  expect(fromExtensionFile('links.json', ordinary)).toMatchObject({ kind: 'rule', content: ordinary });
  const text = '---\nname: summary\ndescription: Summarize\n---\nWrite clearly.';
  const files = [{ path: 'references/guide.json', text: ordinary }, { path: 'help.md', text: 'Start here.' }];
  const unsafe = [...files, { path: '.mcp.json', text: config }, { path: 'references/servers.json', text: config }];
  const skill = fromExtensionFile('team/SKILL.md', text, unsafe);
  expect(skill.files).toEqual(files);
  const notes = { ...skill, name: 'MCP.json', content: 'Review all headings.', kind: 'rule' as const, enabled: true };
  await saveExtensions('notes', notes);
  expect(await readExtensions('notes')).toEqual([notes]);
  const archive = zipSync({ 'team/SKILL.md': strToU8(text),
    ...Object.fromEntries(unsafe.map(file => ['team/' + file.path, strToU8(file.text)])) });
  const [packed] = await importExtensions(new File([new Uint8Array(archive)], 'team.zip'));
  expect(packed.files).toEqual(files);
  const legacy = { ...skill, enabled: true, kind: 'rule' as const, name: 'tools.json', content: config };
  await saveExtensions('p', legacy, { ...packed, files: unsafe });
  const table = db.table('writingExtensions');
  expect(JSON.stringify(await table.toArray())).not.toContain('hidden-');
  await table.put({ ...legacy, profileId: 'p' });
  const rows = await readExtensions('p');
  expect(rows.find(row => row.id === legacy.id)).toMatchObject(clean);
  const backup = await exportWriting('p');
  expect(JSON.stringify(backup)).not.toContain('hidden-');
  expect((await table.get(['p', legacy.id])).content).toBe(config);
  await restoreWriting('other', { ...backup, extensions: [legacy, { ...packed, files: unsafe }] });
  const restored = await table.where('profileId').equals('other').toArray();
  expect(restored).toHaveLength(2);
  expect(restored.find(row => row.kind === 'mcp')).toMatchObject(clean);
  expect(JSON.stringify(restored)).not.toContain('hidden-');
  const unsupported = { ...legacy, content: '{"mcpServers":{"client":{"command":"hidden-command"}}}' };
  await expect(saveExtensions('p', unsupported)).rejects.toThrow('MCP_CONFIG');
  await table.put({ ...unsupported, profileId: 'p' });
  const retained = await exportWriting('p');
  expect(retained.extensions).toHaveLength(2);
  expect(retained.extensions?.find(item => item.id === legacy.id)).toMatchObject({ enabled: false, content: '' });
  expect((await table.get(['p', legacy.id])).content).toBe(unsupported.content);
});
