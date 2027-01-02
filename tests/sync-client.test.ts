import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { db, profiles, settings } from '../src/data/db';
import { appendSyncEvent, nextSyncUpload } from '../src/data/sync';
import { allowSyncUpload, downloadSyncPage, pauseSyncConfiguration, prepareAutoSync, readSyncState, requestSyncNow, restartSyncDownload, readSyncConsent, stopSyncUpload, synchronize, syncRetryUntil, uploadSyncBatch } from '../src/data/syncClient';
import { validateSyncBatch } from '../src/shared/sync';
import { type SessionSummary } from '../src/shared/auth';
import { exportBackup, inspectBackup, importBackup } from '../src/data/backup';
import { readLookupHistory } from '../src/data/lookupHistory';

const scope = { accountId: 1, profileId: 'p', bindingVersion: 'a'.repeat(43) };
const summary: SessionSummary = { account: { id: 1, login: 'learner' }, csrfToken: 't'.repeat(43), syncAvailable: true, bindings: [{ name: 'lingfern-data', owner: 'learner', profileId: 'p', disabled: false, bindingVersion: scope.bindingVersion }] };
beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  await settings.put({ key: 'activeProfile', value: 'p' });
  await profiles.put({ id: 'p', name: 'Local', createdAt: new Date().toISOString() });
  await settings.put({ key: 'profile:p:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'p' }) });
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('defaults a configured scope to automatic sync while preserving opt-out and account isolation', async () => {
  const [one, two] = await Promise.all([prepareAutoSync('p', summary), prepareAutoSync('p', summary)]);
  expect(one).toEqual(two); expect(one?.scope).toEqual(scope);
  await stopSyncUpload('p', scope);
  expect(await prepareAutoSync('p', summary)).toBeUndefined();
  db.close(); await db.open();
  expect(await prepareAutoSync('p', summary)).toBeUndefined();
  expect(await prepareAutoSync('p', { ...summary, account: { id: 2, login: 'other' } })).toBeUndefined();
  const enabled = await allowSyncUpload('p', scope, summary);
  expect(await prepareAutoSync('p', summary)).toEqual(enabled);
});

it('upgrades older bindings without a new prompt, rescanning the same commit for answers and chats', async () => {
  const prior = await allowSyncUpload('p', scope, summary);
  await settings.put({ key: 'profile:p:syncConsent', value: JSON.stringify({ ...prior, chats: true }) });
  await settings.put({ key: 'profile:p:autoSync:1:p:' + scope.bindingVersion + ':answers', value: '0' });
  expect(await prepareAutoSync('p', summary)).toEqual(prior);
  const commit = 'c'.repeat(40);
  await db.table('syncDownloads').put({ ...scope, profileId: 'p', format: 7, commit, cursor: 'legacy', nextCursor: 'legacy-page' });
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    expect(new Headers(init.headers).get('X-Lingfern-Sync')).toBe('12');
    expect(path).not.toMatch(/cursor=|sinceCommit=/);
    return Response.json({ scope, commit, cursor: 'current', total: 0, files: [], batches: [] });
  });
  await downloadSyncPage('p', scope);
  expect(await db.table('syncDownloads').toArray()).toMatchObject([{ format: 12, cursor: 'current' }]);
});

it('a stale tab cannot rotate the consent of a newer binding back to its old session', async () => {
  await prepareAutoSync('p', summary);
  const current = { ...summary, bindings: [{ ...summary.bindings![0], bindingVersion: 'b'.repeat(43) }] };
  vi.stubGlobal('fetch', async () => Response.json(current));
  const consent = await prepareAutoSync('p', current);
  expect(consent?.scope.bindingVersion).toBe('b'.repeat(43));
  await expect(prepareAutoSync('p', summary)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  expect(await readSyncConsent('p')).toEqual(consent);
});

it('two configuration actions cannot replace or prematurely release each other’s pause', async () => {
  const resume = await pauseSyncConfiguration('p');
  await expect(pauseSyncConfiguration('p')).rejects.toThrow('SYNC_CONFIGURATION_CHANGED');
  await resume();
  expect(await prepareAutoSync('p', summary)).toBeDefined();
});

it('retiring a binding prevents a stale tab from restarting it and preserves the outbox', async () => {
  await prepareAutoSync('p', summary);
  const resume = await pauseSyncConfiguration('p');
  await resume(scope);
  expect(await readSyncConsent('p')).toBeUndefined();
  await expect(requestSyncNow('p', scope)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(await prepareAutoSync('p', summary)).toBeUndefined();
  expect(await nextSyncUpload('p', scope)).toBeDefined();
});

it('does not strand configuration or local error recovery when the clock is set back', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  const consent = (await prepareAutoSync('p', summary))!;
  const pause = await pauseSyncConfiguration('p');
  clock.mockReturnValue(Date.now() - 3600_000);
  expect(await readSyncConsent('p')).toEqual(consent);
  await pause();
  const fetch = vi.fn(async () => new Response('Unavailable', { status: 524 }));
  vi.stubGlobal('fetch', fetch);
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await expect(run()).rejects.toThrow('SYNC_HTTP_524');
  expect((await readSyncState('p', scope))?.retryAt).toBeGreaterThan(Date.now());
  await run();
  expect(fetch).toHaveBeenCalledOnce();
  clock.mockReturnValue(Date.now() - 3600_000);
  await expect(run()).rejects.toThrow('SYNC_HTTP_524');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('automatically retries failed projection before sending anything, even with an unchanged head', async () => {
  const page = await remotePage(), consent = (await prepareAutoSync('p', summary))!;
  const apply = vi.fn().mockRejectedValueOnce(new Error('SYNC_APPLY_FAILED')).mockResolvedValue(undefined);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  let posts = 0;
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.includes('sinceCommit')) return Response.json({ scope, commit: page.commit, unchanged: true });
    if (path.includes('changes?')) return Response.json({ ...page, batches: path.includes('metadata=1') ? [] : page.batches });
    expect(apply).toHaveBeenCalledTimes(2);
    posts++;
    const { batch, hash } = JSON.parse(init.body as string);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  const run = () => synchronize('p', consent, apply, new AbortController().signal);
  await expect(run()).rejects.toThrow('SYNC_APPLY_FAILED');
  expect(posts).toBe(0);
  clock.mockReturnValue(Date.now() + 16_000);
  await run();
  expect(posts).toBe(1);
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'synced', needsApply: false });
});

it('reads and applies remote events before uploading, drains both directions and never echoes received batches', async () => {
  const remote = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: 'history', events: [{ id: 'lookup-remote', deviceId: 'remote', counter: 1, occurredAt: '2026-10-01T00:00:00.000Z', type: 'lookup', payload: { kind: 'grammar', term: 'each / every', lookedUpAt: '2026-10-01T00:00:00.000Z' } }] });
  const file = { deviceId: 'remote', batchId: 'history', blobSha: 'b'.repeat(40), bytes: remote.bytes.length };
  let applied = false, reads = 0, posts = 0;
  const fetch = vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const params = new URL(path, 'https://local.test').searchParams;
      if (params.has('sinceCommit')) return Response.json({ scope, commit: 'c'.repeat(40), unchanged: true });
      reads++;
      return Response.json({ scope, commit: 'c'.repeat(40), cursor: 'full', total: 1, files: [file], batches: params.has('metadata') ? [] : [{ batch: remote.batch, hash: remote.hash, blobSha: file.blobSha }] });
    }
    expect(applied).toBe(true); posts++;
    const value = JSON.parse(init.body as string);
    expect(value.batch.deviceId).not.toBe('remote');
    return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: false });
  });
  vi.stubGlobal('fetch', fetch);
  const consent = (await prepareAutoSync('p', summary))!;
  const merge = async () => { expect((await readLookupHistory('p'))[0].term).toBe('each / every'); applied = true; };
  await synchronize('p', consent, merge, new AbortController().signal);
  expect(reads).toBe(2); expect(posts).toBe(1);
  expect(await nextSyncUpload('p', scope)).toBeUndefined();
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'synced', attempts: 0 });
  const success = (await readSyncState('p', scope))!.lastSuccessAt;
  const before = fetch.mock.calls.length;
  await synchronize('p', consent, merge, new AbortController().signal);
  expect(fetch.mock.calls).toHaveLength(before);
  await requestSyncNow('p', scope);
  await synchronize('p', consent, merge, new AbortController().signal);
  expect(fetch.mock.calls).toHaveLength(before + 2); expect(posts).toBe(1);
  expect((await readSyncState('p', scope))!.lastSuccessAt! >= success!).toBe(true);
  const scan = vi.spyOn(db.table('syncBatches'), 'where');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 125000);
  await synchronize('p', consent, merge, new AbortController().signal);
  expect(scan).not.toHaveBeenCalled(); clock.mockRestore();
});

it('does not mark a draft saved during upload preparation as synced before sending it', async () => {
  await db.table('syncEvents').clear();
  const consent = (await prepareAutoSync('p', summary))!;
  const { createSession, claimSession, saveWorkspaceDraft } = await import('../src/data/db');
  const { default: lesson } = await import('./fixtures/content/b1-summary-reading.json');
  const chat = await import('../src/data/assistantSync');
  // This save lands after the practice snapshot but before the queue is inspected.
  vi.spyOn(chat, 'prepareChatUploads').mockImplementationOnce(async () => {
    const session = await createSession(lesson, 'p');
    await claimSession(session.id, 'writer');
    await saveWorkspaceDraft(session.id, 'writer', lesson.materials[0].questions[0].id, 'Late edit');
  });
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const commit = 'c'.repeat(40);
      return Response.json(path.includes('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    sent.push(JSON.stringify(batch));
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  const next = await run();
  if (next) {
    expect((await readSyncState('p', scope))?.phase).toBe('pending');
    vi.spyOn(Date, 'now').mockReturnValue(next.wakeAt);
    await run();
  }
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
  expect(sent.filter(body => body.includes('Late edit'))).toHaveLength(1);
});

it('makes upload progress even when each head check takes longer than the soft round budget', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  let posts = 0;
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const query = new URL(path, 'https://local.test').searchParams;
      if (query.has('metadata')) clock.mockReturnValue(Date.now() + 21_000);
      const commit = 'c'.repeat(40);
      return Response.json(query.has('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    posts++;
    const { batch, hash } = JSON.parse(init.body as string);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  await requestSyncNow('p', scope);
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal, true);
  const next = await run();
  expect(posts).toBe(1);
  expect(next).toEqual({ wakeAt: Date.now() + 1000 });
  expect((await readSyncState('p', scope))?.lastSuccessAt).toBeUndefined();
  clock.mockReturnValue(next!.wakeAt);
  await run();
  expect(posts).toBe(1);
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('releases the sync lock on backgrounding even if the response stream never finishes cancelling', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  const controller = new AbortController();
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
    pull() { setTimeout(() => controller.abort(), 0); },
    cancel,
  }), { headers: { 'Content-Type': 'application/json' } }));
  await synchronize('p', consent, async () => {}, controller.signal);
  expect(cancel).toHaveBeenCalledOnce();
  expect(await settings.get('profile:p:syncLease')).toBeUndefined();
  expect(await db.table('syncUploads').count()).toBe(0);
  expect(await nextSyncUpload('p', scope)).toBeDefined();
}, 1500);

it('recovers a deferred Writing checkpoint after a device clock correction', async () => {
  const time = Date.now(), clock = vi.spyOn(Date, 'now').mockReturnValue(time);
  const updatedAt = new Date(time).toISOString();
  await appendSyncEvent('p', { type: 'writing_version', payload: { id: crypto.randomUUID(), revision: crypto.randomUUID(),
    title: 'Synthetic draft', folder: '', markdown: 'Draft', deleted: false, parents: [], updatedAt } }, db, { occurredAt: updatedAt });
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const commit = 'c'.repeat(40);
      return Response.json(path.includes('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    sent.push(batch.events[0].type);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  const consent = (await prepareAutoSync('p', summary))!;
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  expect(await run()).toEqual({ wakeAt: time + 30_000 });
  clock.mockReturnValue(time - 3600_000);
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'new', saved: true } });
  await run();
  expect(sent).toEqual(['saved_item', 'writing_version', 'saved_item']);
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('uploads learning records before a fresh automatic Writing checkpoint', async () => {
  const time = Date.now();
  const now = vi.spyOn(Date, 'now').mockReturnValue(time);
  const updatedAt = new Date(time).toISOString();
  await appendSyncEvent('p', { type: 'writing_version', payload: { id: crypto.randomUUID(), revision: crypto.randomUUID(),
    title: 'Synthetic draft', folder: '', markdown: 'Fresh draft', deleted: false, parents: [], updatedAt } }, db, { occurredAt: updatedAt });
  const kinds: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const params = new URL(path, 'https://local.test').searchParams;
      return Response.json(params.has('sinceCommit') ? { scope, commit: 'c'.repeat(40), unchanged: true }
        : { scope, commit: 'c'.repeat(40), cursor: 'full', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    kinds.push(batch.events[0].type);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  }));
  const consent = (await prepareAutoSync('p', summary))!;
  const run = (wake = false) => synchronize('p', consent, async () => {}, new AbortController().signal, wake);
  const deferred = await run();
  expect(kinds).toEqual(['saved_item']);
  expect(deferred).toEqual({ wakeAt: time + 30_000 });
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'pending', nextCheckAt: time + 30_000 });
  now.mockReturnValue(time + 4_000);
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'another', saved: true } });
  await run();
  expect(kinds).toEqual(['saved_item', 'saved_item']);
  now.mockReturnValue(time + 31_000);
  await run(true);
  expect(kinds).toEqual(['saved_item', 'saved_item', 'writing_version']);
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'synced' });
});

it('a manual Writing upload survives an interrupted download and a foreground restart', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  const updatedAt = new Date().toISOString();
  await appendSyncEvent('p', { type: 'writing_version', payload: { id: crypto.randomUUID(), revision: crypto.randomUUID(),
    title: 'Mobile', folder: '', markdown: 'Fresh text', deleted: false, parents: [], updatedAt } });
  const first = new AbortController(), sent: number[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      first.abort();
      const commit = 'c'.repeat(40);
      return Response.json(path.includes('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    sent.push(batch.formatVersion);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  await requestSyncNow('p', scope);
  await synchronize('p', consent, async () => {}, first.signal);
  expect(sent).toHaveLength(0);
  await synchronize('p', consent, async () => {}, new AbortController().signal, true);
  expect(sent).toEqual([1, 4]);
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

function blockedUploads(code: string) {
  const sent: { type: string; batchId: string }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const params = new URL(path, 'https://local.test').searchParams;
      return Response.json(params.has('sinceCommit') ? { scope, commit: 'c'.repeat(40), unchanged: true }
        : { scope, commit: 'c'.repeat(40), cursor: 'full', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    sent.push({ type: batch.events[0].type, batchId: batch.batchId });
    if ([4, 5, 7, 8, 9, 10].includes(batch.formatVersion)) return Response.json({ error: code }, { status: 413 });
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  }));
  return sent;
}

it.each(['writing_version', 'growth_piece', 'assistant_part', 'submitted_answer'] as const)('continues learning sync when %s is blocked by capacity', async kind => {
  await db.table('syncEvents').clear();
  const version = { id: crypto.randomUUID(), revision: crypto.randomUUID(), title: 'Synthetic draft', folder: '', markdown: 'Body',
    deleted: false, parents: [], updatedAt: '2026-04-01T00:00:00.000Z' };
  const code = kind === 'writing_version' ? 'WRITING_REPOSITORY_CAPACITY' : 'MEDIA_REPOSITORY_CAPACITY';
  if (kind === 'writing_version') await appendSyncEvent('p', { type: kind, payload: version }, db, { occurredAt: version.updatedAt });
  if (kind === 'growth_piece') await appendSyncEvent('p', { type: kind, payload: { hash: 'a'.repeat(64), data: 'AAAA' } });
  if (kind === 'submitted_answer') await appendSyncEvent('p', { type: kind, payload: {
    recordId: 'record', sessionId: 'session', rootId: 'root', questionId: 'question', contentHash: 'a'.repeat(64),
    title: 'Material', prompt: 'Question', answer: 'Synthetic response',
  } });
  if (kind === 'assistant_part') {
    await appendSyncEvent('p', { type: kind, payload: { id: crypto.randomUUID(), scope: { area: 'writing', target: 'empty' }, role: 'user', content: 'Synthetic' } });
  }
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'sense', saved: true } });
  await appendSyncEvent('p', { type: 'practice_skip', payload: { sourceId: 'source', sourceHash: 'b'.repeat(64) } });
  const sent = blockedUploads(code);
  const consent = (await prepareAutoSync('p', summary))!;
  await synchronize('p', consent, async () => {}, new AbortController().signal);
  expect(sent.map(row => row.type)).toEqual([kind, 'saved_item', 'practice_skip']);
  expect((await nextSyncUpload('p', scope))?.batchId).toBe(sent[0].batchId);
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', error: code });
  await appendSyncEvent('p', { type: 'saved_item', payload: { memoryId: 'second', saved: true } });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20_000);
  await synchronize('p', consent, async () => {}, new AbortController().signal);
  expect(sent.map(row => row.type)).toEqual([kind, 'saved_item', 'practice_skip', 'saved_item']);
  expect((await nextSyncUpload('p', scope))?.batchId).toBe(sent[0].batchId);
  const page = await remotePage();
  const merge = vi.fn(async () => {});
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    expect(path).toMatch(/^\/api\/sync\/changes\?/);
    return Response.json(path.includes('metadata=1') ? { ...page, batches: [] } : page);
  });
  clock.mockReturnValue(Date.now() + 125_000);
  await synchronize('p', consent, merge, new AbortController().signal);
  expect(merge).toHaveBeenCalledOnce();
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', error: code });
});

it.each(['lesson', 'progress'])('sends only a new multipart %s skip proof after capacity is reached', async split => {
  const { claimSession, createSession, releaseSession, saveWorkspaceDraft, skipWorkspaceQuestion, submitWorkspace } = await import('../src/data/db');
  const { questions } = await import('../src/shared/content');
  const { skippedQuestionHash } = await import('../src/data/progress');
  const { readSyncEvents } = await import('../src/data/sync');
  const { default: response } = await import('./fixtures/content/b1-summary-reading.json');
  const practice = await import('../src/data/practiceSync');
  const code = split === 'lesson' ? 'MEDIA_REPOSITORY_CAPACITY' : 'WRITING_REPOSITORY_CAPACITY';
  if (split === 'lesson') await appendSyncEvent('p', { type: 'growth_piece', payload: { hash: 'a'.repeat(64), data: 'AAAA' } });
  else await appendSyncEvent('p', { type: 'writing_version', payload: { id: crypto.randomUUID(), revision: crypto.randomUUID(),
    title: 'Draft', folder: '', markdown: 'Body', deleted: false, parents: [], updatedAt: '2026-04-01T00:00:00.000Z' } }, db, { occurredAt: '2026-04-01T00:00:00.000Z' });
  const sent = blockedUploads(code);
  const consent = (await prepareAutoSync('p', summary))!;
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await run();
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', error: code });
  const blocked = (await nextSyncUpload('p', scope))!.batchId;
  const draft = await createSession(response, 'p');
  const lesson = structuredClone(response);
  const parts = Array.from({ length: 12 }, (_, i) => 'Explain point ' + (i + 1));
  if (split === 'lesson') lesson.materials[0].blocks[0].text += 'A long reading passage. '.repeat(1600);
  else Object.assign(lesson.materials[0].questions[0], { parts });
  const source = await createSession(lesson, 'p');
  const [first, second] = questions(source.lesson).map(item => item.question.id);
  await claimSession(source.id, 'writer');
  await saveWorkspaceDraft(source.id, 'writer', first, split === 'lesson' ? 'One answer' : parts.map(() => 'Test'.repeat(900)));
  await skipWorkspaceQuestion(source.id, 'writer', second, true);
  await submitWorkspace(source.id, 'writer');
  await releaseSession(source.id, 'writer');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20_000);
  const before = sent.length;
  await run();
  expect(sent.slice(before).map(row => row.type).sort()).toEqual(['completion', 'growth_activity', 'practice_skip']);
  const proofs = await readSyncEvents('p', db, ['practice_skip', 'practice_part']);
  expect(proofs.map(event => event.payload)).toEqual([{ contentHash: source.contentHash,
    questionHashes: [await skippedQuestionHash(source.id, source.contentHash, second)] }]);
  expect((await nextSyncUpload('p', scope))?.batchId).toBe(blocked);
  const prepare = vi.spyOn(practice, 'preparePracticeUploads');
  clock.mockReturnValue(Date.now() + 125_000);
  await run();
  expect(prepare).not.toHaveBeenCalled();
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', error: code });
  await requestSyncNow('p', scope);
  await run();
  const pending = await readSyncEvents('p', db, ['practice_part']);
  expect(pending.some(event => event.type === 'practice_part' && event.payload.sessionId === draft.id)).toBe(true);
  expect(pending.some(event => event.type === 'practice_part' && event.payload.sessionId === source.id)).toBe(true);
  expect(sent.filter(row => row.type === 'practice_skip')).toHaveLength(1);
});

it('retains the outbox and never reports success when the initial remote read fails', async () => {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => path === '/api/session' ? Response.json(summary) : Response.json({ error: 'REPOSITORY_FAILED' }, { status: 503 })));
  const consent = (await prepareAutoSync('p', summary))!;
  await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('REPOSITORY_FAILED');
  const state = await readSyncState('p', scope);
  expect(state).toMatchObject({ phase: 'error', attempts: 1, error: 'REPOSITORY_FAILED' });
  expect(state!.lastSuccessAt).toBeUndefined();
  expect(await nextSyncUpload('p', scope)).toBeDefined();
  expect(await db.table('syncUploads').count()).toBe(0);
});

it('needs explicit scoped consent, never transfers it through backups, and checks fresh session/CSRF before a bounded upload', async () => {
  const fetch = vi.fn(async (path: string, init: RequestInit) => {
    expect(init.credentials).toBe('same-origin'); expect(init.cache).toBe('no-store'); expect(init.redirect).toBe('error');
    if (path === '/api/session') return Response.json({ ...summary, csrfToken: 'n'.repeat(43) });
    expect(path).toBe('/api/sync/batches'); expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'X-CSRF-Token': 'n'.repeat(43) });
    const value = JSON.parse(init.body as string);
    expect(value.scope).toEqual(scope);
    expect(value.batch.events[0].payload).toEqual({ memoryId: 'sense', saved: true });
    return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: false });
  });
  vi.stubGlobal('fetch', fetch);
  expect(await readSyncConsent('p')).toBeUndefined();
  const consent = await allowSyncUpload('p', scope, summary);
  expect(fetch).not.toHaveBeenCalled();
  expect(await readSyncConsent('p')).toEqual(consent);
  const restored = await importBackup(await inspectBackup(await exportBackup('p')));
  expect(await readSyncConsent(restored)).toBeUndefined();
  await settings.put({ key: 'activeProfile', value: 'p' });
  expect(await uploadSyncBatch('p', consent)).toBe('uploaded');
  expect(await uploadSyncBatch('p', consent)).toBe('idle');
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(await db.table('syncUploads').count()).toBe(1);
});

it('stops before POST after an account, binding, availability or local-association change', async () => {
  const consent = await allowSyncUpload('p', scope, summary);
  for (const changed of [{ ...summary, account: { id: 2, login: 'other' } }, { ...summary, syncAvailable: false }, { ...summary, bindings: [{ ...summary.bindings![0], bindingVersion: 'b'.repeat(43) }] }]) {
    const fetch = vi.fn(async () => Response.json(changed)); vi.stubGlobal('fetch', fetch);
    await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_SCOPE_CHANGED');
    expect(fetch).toHaveBeenCalledTimes(1);
  }
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await settings.put({ key: 'profile:p:syncAccount', value: JSON.stringify({ accountId: 2, profileId: 'p' }) });
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  expect(fetch).not.toHaveBeenCalled();
  expect(await db.table('syncUploads').count()).toBe(0);
});

it('retries an immutable batch after a lost acknowledgement and rejects oversized or forged replies', async () => {
  const consent = await allowSyncUpload('p', scope, summary), ids: string[] = [];
  let mode = 'lost';
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    const value = JSON.parse(init.body as string); ids.push(value.batch.batchId);
    if (mode === 'lost') throw new Error('NETWORK');
    if (mode === 'large') return Response.json({ text: 'x'.repeat(65536) });
    return Response.json({ scope: mode === 'wrong' ? { ...scope, accountId: 2 } : scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: true });
  }));
  for (const [next, error] of [['lost', 'NETWORK'], ['large', 'SYNC_RESPONSE_LIMIT'], ['wrong', 'SYNC_ACK_INVALID']]) {
    mode = next;
    await expect(uploadSyncBatch('p', consent)).rejects.toThrow(error);
    expect(await db.table('syncUploads').count()).toBe(0);
  }
  mode = 'valid'; expect(await uploadSyncBatch('p', consent)).toBe('uploaded');
  expect(new Set(ids).size).toBe(1);
});

it('revocation or renewed consent during an upload cannot confirm its late reply', async () => {
  let consent = await allowSyncUpload('p', scope, summary);
  for (const renew of [false, true]) {
    vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
      if (path === '/api/session') return Response.json(summary);
      const value = JSON.parse(init.body as string);
      if (renew) await allowSyncUpload('p', scope, summary); else await stopSyncUpload('p');
      return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: true });
    }));
    await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_CONSENT_CHANGED');
    expect(await db.table('syncUploads').count()).toBe(0);
    expect((await nextSyncUpload('p', scope))?.state).toBe('pending');
    consent = await allowSyncUpload('p', scope, summary);
  }
  await stopSyncUpload('p');
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(fetch).not.toHaveBeenCalled();
});


it('does not grant consent after storage failure or send when the active profile changes', async () => {
  const fail = () => { throw new Error('STORAGE_FAILURE'); };
  settings.hook('creating', fail);
  await expect(allowSyncUpload('p', scope, summary)).rejects.toThrow('STORAGE_FAILURE');
  settings.hook('creating').unsubscribe(fail);
  expect(await readSyncConsent('p')).toBeUndefined();
  const consent = await allowSyncUpload('p', scope, summary);
  await settings.put({ key: 'activeProfile', value: 'other' });
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_SCOPE_CHANGED');
  expect(fetch).not.toHaveBeenCalled();
});


async function remotePage() {
  const value = await validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: 'remote-one', events: [{ id: 'remote-event', deviceId: 'remote', counter: 2, occurredAt: '2026-01-01T00:00:00.000Z', type: 'saved_item', payload: { memoryId: 'remote-sense', saved: true } }] });
  const file = { deviceId: 'remote', batchId: 'remote-one', blobSha: 'b'.repeat(40), bytes: value.bytes.length };
  return { scope, commit: 'c'.repeat(40), cursor: 'first', total: 1, files: [file], batches: [{ batch: value.batch, hash: value.hash, blobSha: file.blobSha }] };
}

it('uses prefetched metadata only under the same commit and rechecks the head after the last page', async () => {
  const page = await remotePage();
  const second = await validateSyncBatch({ ...page.batches[0].batch, batchId: 'remote-two',
    events: page.batches[0].batch.events.map(event => ({ ...event, id: 'event-2', counter: 3 })) });
  const files = [{ ...page.files[0], batchId: second.batch.batchId, bytes: second.bytes.length, blobSha: 'd'.repeat(40) }];
  const reads: string[] = [];
  await db.table('syncEvents').clear();
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    const query = new URL(path, 'http://local').searchParams;
    reads.push(query.has('sinceCommit') ? 'head' : query.has('metadata') ? 'listing' : query.get('cursor')!);
    if (query.has('sinceCommit')) return Response.json({ scope, commit: page.commit, unchanged: true });
    if (query.has('metadata')) {
      expect(new Headers(init.headers).get('X-Lingfern-Sync-Pages')).toBe('6');
      return Response.json({ ...page, total: 2, batches: [], nextCursor: 'second', following: [{ files }] });
    }
    if (query.get('cursor') === 'first') return Response.json({ ...page, total: 2, nextCursor: 'alternate-seal' });
    return Response.json({ ...page, cursor: 'second', total: 2, files, batches: [{ batch: second.batch, hash: second.hash, blobSha: files[0].blobSha }] });
  });
  const consent = (await prepareAutoSync('p', summary))!;
  await synchronize('p', consent, async () => {}, new AbortController().signal);
  expect(reads).toEqual(['listing', 'first', 'second', 'head']);
  expect(await db.table('syncReceipts').count()).toBe(2);
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('does not claim success or replay private records after a remote rollback, and resumes when restored', async () => {
  const page = await remotePage();
  let missing = false;
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    if (!path.startsWith('/api/sync/changes?')) throw new Error('UNEXPECTED_UPLOAD');
    if (missing) return Response.json({ scope, commit: 'd'.repeat(40), cursor: 'empty', total: 0, files: [], batches: [] });
    if (path.includes('sinceCommit')) return Response.json({ scope, commit: page.commit, unchanged: true });
    return Response.json({ ...page, batches: path.includes('metadata') ? [] : page.batches });
  });
  await db.table('syncEvents').clear();
  const consent = (await prepareAutoSync('p', summary))!;
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await run();
  const success = (await readSyncState('p', scope))?.lastSuccessAt;
  missing = true;
  await requestSyncNow('p', scope);
  await expect(run()).rejects.toThrow('SYNC_REMOTE_MISSING');
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', lastSuccessAt: success });
  expect(await db.table('syncEvents').count()).toBe(1);
  expect((await db.table('syncDownloads').toCollection().first()).commit).toBe(page.commit);
  missing = false;
  await requestSyncNow('p', scope); await run();
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('a slow metadata request does not consume the blob request timeout', async () => {
  const page = await remotePage();
  const timers: AbortController[] = [];
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
    const timer = new AbortController();
    timers.push(timer);
    return timer.signal;
  });
  let metadataTimer: AbortController;
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.includes('metadata=1')) {
      metadataTimer = timers.at(-1)!;
      return Response.json({ ...page, batches: [] });
    }
    metadataTimer.abort(new DOMException('Timeout', 'TimeoutError'));
    init.signal!.throwIfAborted();
    return Response.json(page);
  });
  const result = await downloadSyncPage('p', scope, new AbortController().signal);
  expect(result.results).toEqual(['received']);
  expect(await db.table('syncReceipts').count()).toBe(1);
});

it('downloads a fixed page atomically, resumes next cursors and sends only verified known receipts', async () => {
  const page = await remotePage();
  const second = await validateSyncBatch({ ...page.batches[0].batch, batchId: 'remote-two', events: page.batches[0].batch.events.map(event => ({ ...event, id: 'remote-event-two', counter: 3 })) });
  const secondPage = { ...page, cursor: 'second', total: 2, files: [{ ...page.files[0], batchId: 'remote-two', blobSha: 'e'.repeat(40), bytes: second.bytes.length }], batches: [{ batch: second.batch, hash: second.hash, blobSha: 'e'.repeat(40) }] };
  let round = 0; const known: unknown[] = [];
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    const query = new URL(path, 'http://local').searchParams;
    expect(query.get('profileId')).toBe('p');
    if (round === 0) {
      if (query.get('metadata')) { expect(query.get('cursor')).toBeNull(); return Response.json({ ...page, nextCursor: 'second', total: 2, batches: [] }); }
      expect(query.get('cursor')).toBe('first'); known.push(JSON.parse(query.get('known')!));
      return Response.json({ ...page, nextCursor: 'second', total: 2 });
    }
    if (round === 1) {
      expect(query.get('cursor')).toBe('second');
      return Response.json(query.get('metadata') ? { ...secondPage, batches: [] } : secondPage);
    }
    const mixed = { ...page, commit: 'd'.repeat(40), cursor: 'new-round', files: [...page.files, ...secondPage.files], total: 2 };
    if (query.get('metadata')) return Response.json({ ...mixed, batches: [] });
    expect(query.get('cursor')).toBe('new-round'); known.push(JSON.parse(query.get('known')!));
    return Response.json({ ...mixed, batches: secondPage.batches });
  }));
  expect((await downloadSyncPage('p', scope)).nextCursor).toBe('second');
  round = 1; expect((await downloadSyncPage('p', scope)).nextCursor).toBeUndefined();
  round = 2; await downloadSyncPage('p', scope);
  expect(known).toEqual([[]]); // Fully verified page, including the new cursor.
  await db.table('syncReceipts').delete(['p', scope.accountId, scope.bindingVersion, 'remote', 'remote-two']);
  await downloadSyncPage('p', scope);
  expect(known).toEqual([[], [{ deviceId: 'remote', batchId: 'remote-one', blobSha: 'b'.repeat(40) }]]);
  expect(await db.table('syncEvents').count()).toBe(3);
  expect(await db.table('syncReceipts').count()).toBe(2);
  expect(await readSyncConsent('p')).toBeUndefined(); // Reading does not authorize uploads.
});

it('failed, foreign or changed download pages do not advance cursors or overwrite local events', async () => {
  const page = await remotePage(); let mode = 'lost';
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    if (new URL(path, 'http://local').searchParams.has('metadata')) return Response.json({ ...page, batches: [] });
    if (mode === 'lost') throw new Error('NETWORK');
    if (mode === 'scope') return Response.json({ ...page, scope: { ...scope, accountId: 2 } });
    if (mode === 'commit') return Response.json({ ...page, commit: 'd'.repeat(40) });
    if (mode === 'profile') await settings.put({ key: 'activeProfile', value: 'other' });
    return Response.json(page);
  }));
  for (const [next, error] of [['lost', 'NETWORK'], ['scope', 'SYNC_SCOPE_CHANGED'], ['commit', 'SYNC_DOWNLOAD_CHANGED'], ['profile', 'SYNC_SCOPE_CHANGED']]) {
    mode = next; await expect(downloadSyncPage('p', scope)).rejects.toThrow(error);
    expect(await db.table('syncDownloads').count()).toBe(0); expect(await db.table('syncReceipts').count()).toBe(0);
    expect(await db.table('syncEvents').count()).toBe(1);
  }
  await settings.put({ key: 'activeProfile', value: 'p' }); mode = 'valid';
  const fail = () => { throw new Error('STORAGE_FAILURE'); }; db.table('syncDownloads').hook('creating', fail);
  await expect(downloadSyncPage('p', scope)).rejects.toThrow('STORAGE_FAILURE');
  expect(await db.table('syncEvents').count()).toBe(1); expect(await db.table('syncReceipts').count()).toBe(0);
  db.table('syncDownloads').hook('creating').unsubscribe(fail);
  await downloadSyncPage('p', scope); expect(await db.table('syncEvents').count()).toBe(2);
});


it('does not mark a partial snapshot complete if the body drops the continuation or metadata omits files', async () => {
  const page = { ...await remotePage(), total: 2 };
  for (const nextCursor of ['second', undefined]) {
    vi.stubGlobal('fetch', async (path: string) => {
      if (path === '/api/session') return Response.json(summary);
      return Response.json(path.includes('metadata=1') ? { ...page, nextCursor, batches: [] } : page);
    });
    await expect(downloadSyncPage('p', scope)).rejects.toThrow('SYNC_DOWNLOAD_CHANGED');
    expect(await db.table('syncDownloads').count()).toBe(0);
    expect(await db.table('syncReceipts').count()).toBe(0);
  }
});

it('an interrupted merge marker write rolls back the downloaded page and its cursor', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  const page = await remotePage();
  vi.stubGlobal('fetch', async (path: string) => path === '/api/session' ? Response.json(summary)
    : Response.json(path.includes('metadata=1') ? { ...page, batches: [] } : page));
  const fail = (changes: unknown) => {
    if (changes && typeof changes === 'object' && 'value' in changes && String(changes.value).includes('"needsApply":true')) throw new Error('STORAGE_FAILURE');
  };
  settings.hook('updating', fail);
  try {
    await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('STORAGE_FAILURE');
    expect(await db.table('syncDownloads').count()).toBe(0);
    expect(await db.table('syncReceipts').count()).toBe(0);
    expect(await db.table('syncEvents').get(['p', 'remote-event'])).toBeUndefined();
  } finally { settings.hook('updating').unsubscribe(fail); }
});

it('expired cursors require an explicit CAS rescan that keeps records and receipts', async () => {
  const page = await remotePage(); let expired = false;
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    if (expired) return Response.json({ error: 'SYNC_CURSOR_INVALID' }, { status: 400 });
    return Response.json({ ...page, total: 2, nextCursor: 'expired-next', batches: path.includes('metadata=1') ? [] : page.batches });
  }));
  await downloadSyncPage('p', scope); expired = true;
  await expect(downloadSyncPage('p', scope)).rejects.toThrow('SYNC_CURSOR_INVALID');
  await expect(restartSyncDownload('p', scope, 'stale-tab')).rejects.toThrow('SYNC_DOWNLOAD_CHANGED');
  const before = await db.table('syncEvents').toArray();
  const receipts = await db.table('syncReceipts').toArray();
  await restartSyncDownload('p', scope, 'first');
  expect(await db.table('syncDownloads').count()).toBe(0);
  expect(await db.table('syncEvents').toArray()).toEqual(before);
  expect(await db.table('syncReceipts').toArray()).toEqual(receipts);
});

it('serializes fallback-tab uploads, releases the lease and preserves immutable retry identity', async () => {
  vi.stubGlobal('navigator', {});
  const consent = await allowSyncUpload('p', scope, summary);
  let enter!: () => void, release!: () => void;
  const entered = new Promise<void>(resolve => { enter = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  const fetch = vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') { enter(); await gate; return Response.json(summary); }
    const value = JSON.parse(init.body as string);
    return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: false });
  });
  vi.stubGlobal('fetch', fetch);
  const first = uploadSyncBatch('p', consent); await entered;
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_BUSY');
  expect(fetch).toHaveBeenCalledTimes(1);
  release(); expect(await first).toBe('uploaded');
  expect(await settings.get('profile:p:syncLease')).toBeUndefined();
  expect(await uploadSyncBatch('p', consent)).toBe('idle');
});

it.each(['{', JSON.stringify({ owner: crypto.randomUUID(), expiresAt: Date.now() + 3600000 })])('recovers the fallback lock after corruption or a clock correction (%s)', async value => {
  vi.stubGlobal('navigator', {});
  const consent = (await prepareAutoSync('p', summary))!;
  await settings.put({ key: 'profile:p:syncLease', value });
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    const { batch, hash } = JSON.parse(init.body as string);
    return Response.json({ scope, batchId: batch.batchId, hash, previouslyWritten: false });
  });
  expect(await uploadSyncBatch('p', consent)).toBe('uploaded');
  expect(await settings.get('profile:p:syncLease')).toBeUndefined();
});

it.each(['{"scope":', '{}', 'partial'])('retries an incomplete success response (%s) without acknowledging or resealing the pending batch', async body => {
  const consent = (await prepareAutoSync('p', summary))!;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  const ids: string[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      const commit = 'c'.repeat(40);
      return Response.json(path.includes('sinceCommit') ? { scope, commit, unchanged: true }
        : { scope, commit, cursor: 'empty', total: 0, files: [], batches: [] });
    }
    const { batch, hash } = JSON.parse(init.body as string);
    ids.push(batch.batchId);
    const receipt = { scope, batchId: batch.batchId, hash, previouslyWritten: true };
    if (ids.length > 1) return Response.json(receipt);
    return body === 'partial' ? Response.json(receipt, { status: 206 })
      : new Response(body, { headers: { 'Content-Type': 'application/json' } });
  });
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await expect(run()).rejects.toThrow('SYNC_RESPONSE_INVALID');
  expect(await db.table('syncUploads').count()).toBe(0);
  expect((await readSyncState('p', scope))?.retryAt).toBeGreaterThan(Date.now());
  clock.mockReturnValue(Date.now() + 16_000);
  await run();
  expect(ids).toEqual([ids[0], ids[0]]);
  expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it.each([
  [429, 'text/html', 'Busy'],
  [503, 'application/json', '{"error":'],
  [502, 'application/json', 'x'.repeat(4100)],
] as const)('respects retry timing on an unreadable HTTP %i response', async (status, contentType, body) => {
  const consent = (await prepareAutoSync('p', summary))!;
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const fetch = vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': contentType, 'Retry-After': '95' } }));
  vi.stubGlobal('fetch', fetch);
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await expect(run()).rejects.toThrow(`SYNC_HTTP_${status}`);
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', retryAt: now + 95_000 });
  await requestSyncNow('p', scope);
  await expect(run()).rejects.toThrow('SYNC_RETRY_LATER');
  expect(fetch).toHaveBeenCalledOnce();
  expect(await nextSyncUpload('p', scope)).toBeDefined();
});

it('honours provider retry timing across calls without confirming batches or blocking a different binding', async () => {
  const consent = await allowSyncUpload('p', scope, summary);
  const fetch = vi.fn(async () => Response.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Retry-After': '60' } }));
  vi.stubGlobal('fetch', fetch);
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('RATE_LIMITED');
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_RETRY_LATER');
  expect(fetch).toHaveBeenCalledTimes(1); expect(await db.table('syncUploads').count()).toBe(0);
  const other = { ...scope, bindingVersion: 'b'.repeat(43) };
  const otherSummary = { ...summary, bindings: [{ ...summary.bindings![0], bindingVersion: other.bindingVersion }] };
  const next = await allowSyncUpload('p', other, otherSummary);
  await expect(uploadSyncBatch('p', next)).rejects.toThrow('RATE_LIMITED');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([120_000, 90 * 86_400_000])('recovers a rate-limited sync after a clock rollback of %i ms', async rollback => {
  const consent = await allowSyncUpload('p', scope, summary);
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const fetch = vi.fn(async () => Response.json({ error: 'AUTH_UNAVAILABLE' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Retry-After': '60' } }));
  vi.stubGlobal('fetch', fetch);
  const run = () => synchronize('p', consent, async () => {}, new AbortController().signal);
  await expect(run()).rejects.toThrow('RATE_LIMITED');
  db.close(); await db.open();
  clock.mockReturnValue(now + 59_999);
  expect(await syncRetryUntil('p', scope)).toBe(now + 60_000);
  await expect(run()).rejects.toThrow('SYNC_RETRY_LATER');
  expect(fetch).toHaveBeenCalledOnce();
  clock.mockReturnValue(now - rollback);
  expect(await syncRetryUntil('p', scope)).toBe(0);
  await expect(run()).rejects.toThrow('AUTH_UNAVAILABLE');
  expect(fetch).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(now);
  expect(await syncRetryUntil('p', scope)).toBe(0);
  expect(await nextSyncUpload('p', scope)).toBeDefined();
});

it('keeps legacy provider deadlines within the one-day response limit', async () => {
  const key = 'profile:p:syncRetry:1:' + scope.bindingVersion;
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  await settings.put({ key, value: String(now + 86_400_000) });
  expect(await syncRetryUntil('p', scope)).toBe(now + 86_400_000);
  await settings.put({ key, value: String(now + 86_400_001) });
  expect(await syncRetryUntil('p', scope)).toBe(0);
});


it('rejects withdrawn consent before a busy native lock and makes no network request', async () => {
  const consent = await allowSyncUpload('p', scope, summary);
  await stopSyncUpload('p');
  const request = vi.fn(async (_name: string, _options: unknown, run: (lock: null) => unknown) => run(null));
  const fetch = vi.fn(); vi.stubGlobal('navigator', { locks: { request } }); vi.stubGlobal('fetch', fetch);
  await expect(uploadSyncBatch('p', consent)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(request).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
});

it('resumes a bounded multi-page read before sending any local batch and never marks a partial round successful', async () => {
  let reads = 0, posts = 0;
  const now = Date.now(), clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const remote = await Promise.all(Array.from({ length: 4 }, (_, i) => validateSyncBatch({ product: 'Lingfern', formatVersion: 1, profileId: 'p', deviceId: 'remote', batchId: `page-${i}`, events: [{ id: `entry-${i}`, deviceId: 'remote', counter: i + 1, occurredAt: '2026-10-01T00:00:00.000Z', type: 'lookup', payload: { kind: 'dictionary', term: `word-${i}`, lookedUpAt: '2026-10-01T00:00:00.000Z' } }] })));
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) {
      reads++;
      const params = new URL(path, 'https://local.test').searchParams;
      if (params.has('sinceCommit')) return Response.json({ scope, commit: 'c'.repeat(40), unchanged: true });
      const index = Number(params.get('cursor') ?? 0), value = remote[index];
      const blobSha = String(index + 1).repeat(40), files = [{ deviceId: 'remote', batchId: value.batch.batchId, blobSha, bytes: value.bytes.length }];
      return Response.json({ scope, commit: 'c'.repeat(40), cursor: String(index), total: 4, ...(index < 3 ? { nextCursor: String(index + 1) } : {}), files, batches: params.has('metadata') ? [] : [{ batch: value.batch, hash: value.hash, blobSha }] });
    }
    expect(reads).toBe(9); // Four metadata/body pairs and a current-head check before upload.
    posts++; expect((await readLookupHistory('p'))).toHaveLength(4);
    const value = JSON.parse(init.body as string); return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: false });
  }));
  const consent = (await prepareAutoSync('p', summary))!;
  const continuation = await synchronize('p', consent, async () => {}, new AbortController().signal);
  expect(reads).toBe(6); expect(posts).toBe(0);
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'pending' });
  expect((await readSyncState('p', scope))?.lastSuccessAt).toBeUndefined();
  expect(continuation).toEqual({ wakeAt: now + 1000 });
  expect(await synchronize('p', consent, async () => {}, new AbortController().signal, true)).toEqual(continuation);
  expect(reads).toBe(6);
  clock.mockReturnValue(continuation!.wakeAt);
  await synchronize('p', consent, async () => {}, new AbortController().signal, true);
  expect(reads).toBe(10); expect(posts).toBe(1); expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('rejects configuration races before sending and after a late read, preserving all pending events', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  let resume = await pauseSyncConfiguration('p');
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('SYNC_CONFIGURATION_CHANGED');
  expect(fetch).not.toHaveBeenCalled(); await resume();
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    resume = await pauseSyncConfiguration('p');
    return Response.json({ scope, commit: 'c'.repeat(40), cursor: 'empty', total: 0, files: [], batches: [] });
  }));
  await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('SYNC_CONFIGURATION_CHANGED');
  expect(await db.table('syncUploads').count()).toBe(0);
  expect(await db.table('syncDownloads').count()).toBe(0); await resume();
  expect(await nextSyncUpload('p', scope)).toBeDefined();
});

it('keeps received data for an apply retry and never acknowledges failed or expired authorisation', async () => {
  const consent = (await prepareAutoSync('p', summary))!;
  const page = await remotePage();
  let deny = false;
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    if (deny) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
    if (path === '/api/session') return Response.json(summary);
    if (path.startsWith('/api/sync/changes?')) return Response.json({ ...page, batches: path.includes('metadata=1') ? [] : page.batches });
    const value = JSON.parse(init.body as string); return Response.json({ scope, batchId: value.batch.batchId, hash: value.hash, previouslyWritten: false });
  }));
  await expect(synchronize('p', consent, async () => { throw new Error('LOCAL_PROJECTION_FAILED'); }, new AbortController().signal)).rejects.toThrow('LOCAL_PROJECTION_FAILED');
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', needsApply: true });
  expect(await db.table('syncReceipts').count()).toBe(1); expect(await db.table('syncUploads').count()).toBe(0);
  deny = true; await requestSyncNow('p', scope);
  await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('UNAUTHENTICATED');
  expect(await readSyncState('p', scope)).toMatchObject({ phase: 'error', error: 'UNAUTHENTICATED', needsApply: true });
  expect((await readSyncState('p', scope))?.lastSuccessAt).toBeUndefined();
  deny = false; await requestSyncNow('p', scope); let applied = 0;
  await synchronize('p', consent, async () => { applied++; }, new AbortController().signal);
  expect(applied).toBe(1); expect((await readSyncState('p', scope))?.phase).toBe('synced');
});

it('stops the automatic download before its next request when automatic sync is turned off mid-read', async () => {
  const consent = (await prepareAutoSync('p', summary))!, page = await remotePage();
  const fetch = vi.fn(async (path: string) => {
    if (path === '/api/session') return Response.json(summary);
    await stopSyncUpload('p'); return Response.json({ ...page, batches: [] });
  });
  vi.stubGlobal('fetch', fetch);
  await expect(synchronize('p', consent, async () => {}, new AbortController().signal)).rejects.toThrow('SYNC_CONSENT_CHANGED');
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(await db.table('syncDownloads').count()).toBe(0); expect(await db.table('syncReceipts').count()).toBe(0);
  expect((await readSyncState('p', scope))?.lastSuccessAt).toBeUndefined();
});
