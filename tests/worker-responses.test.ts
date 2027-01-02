import { afterEach, expect, it, vi } from 'vitest';
import { priorityHeader } from '../src/shared/listeningRanges';
import { modernMcp } from '../src/shared/writingMcp';
import { boundedBody, githubJson } from '../worker/auth';
import { github } from '../worker/github';
import { listeningStream } from '../worker/listeningStream';
import { writingMcpRoute, writingRoute } from '../worker/writing';

afterEach(() => vi.unstubAllGlobals());

function stalledCleanup(text = '') {
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const body = new ReadableStream<Uint8Array>({
    start(controller) { if (text) controller.enqueue(new TextEncoder().encode(text)); },
    cancel,
  });
  return { body, cancel };
}

it('releases an over-limit reader without waiting for upstream cleanup', async () => {
  const { body, cancel } = stalledCleanup('large');
  await expect(boundedBody(body, 4)).rejects.toThrow('BODY_SIZE');
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});

it.each([206, 503])('preserves GitHub status %i when body cleanup stalls', async status => {
  const { body, cancel } = stalledCleanup();
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
  await expect(githubJson('https://example.test/user', {})).rejects.toMatchObject({ status });
  expect(cancel).toHaveBeenCalledOnce();
});

it.each([206, 302])('rejects incomplete or redirected repository responses (%i) even if cleanup stalls', async status => {
  const { body, cancel } = stalledCleanup('{}');
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
  await expect(github('synthetic')('GET /user')).rejects.toThrow(status === 206 ? 'GITHUB_PARTIAL' : 'GITHUB_REDIRECT');
  expect(cancel).toHaveBeenCalledOnce();
});

it('keeps only the bytes read when the final chunk does not fill the buffer', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(Uint8Array.of(1, 2, 3, 4));
      controller.enqueue(Uint8Array.of(5));
      controller.close();
    },
  });
  expect([...await boundedBody(body, 10)]).toEqual([1, 2, 3, 4, 5]);
  expect(body.locked).toBe(false);
});

const origin = 'https://lingfern.com';
const post = (route: string, body: BodyInit) => new Request(origin + '/api/writing/' + route, {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body,
});
const connection = { provider: 'openai', key: 'local-protocol-fixture' };
const input = { ...connection, model: 'draft', messages: [{ role: 'user', content: 'Sample' }] };
const generate = () => writingRoute(post('generate', JSON.stringify(input)), {});
const reply = { choices: [{ message: { content: 'Sample' }, finish_reason: 'stop' }] };

function damaged(value: unknown) {
  const bytes = Buffer.from(JSON.stringify(value));
  bytes[bytes.indexOf('Sample')] = 0xff;
  return bytes;
}

it('rejects malformed UTF-8 before sending a writing request', async () => {
  const upstream = vi.fn(async () => Response.json(reply));
  vi.stubGlobal('fetch', upstream);
  expect((await writingRoute(post('generate', damaged(input)), {}))?.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});

it.each(['generate', 'models'])('rejects malformed UTF-8 in a complete %s response', async route => {
  const payload = route === 'generate' ? reply : { data: [{ id: 'draft', displayName: 'Sample' }] };
  vi.stubGlobal('fetch', async () => new Response(damaged(payload), { headers: { 'Content-Type': 'application/json' } }));
  const result = await writingRoute(post(route, JSON.stringify(route === 'generate' ? input : connection)), {});
  expect(result?.status).toBe(502);
  expect(await result?.json()).toMatchObject({ error: 'PROVIDER_REJECTED' });
});

it.each(['application/json', 'text/event-stream'])('rejects partial %s even with a valid finish marker', async type => {
  const text = JSON.stringify(reply);
  const { body, cancel } = stalledCleanup(type === 'application/json' ? text : 'data: ' + text + '\n\n');
  vi.stubGlobal('fetch', async () => new Response(body, { status: 206, headers: { 'Content-Type': type } }));
  expect((await generate())?.status).toBe(502);
  expect(cancel).toHaveBeenCalledOnce();
});

it('rejects a partial model list without publishing its entries', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ data: [{ id: 'draft' }] }, { status: 206 }));
  expect((await writingRoute(post('models', JSON.stringify(connection)), {}))?.status).toBe(502);
});

it('returns a rate limit after reading the bounded error prefix', async () => {
  const { body, cancel } = stalledCleanup('x'.repeat(4097));
  vi.stubGlobal('fetch', async () => new Response(body, { status: 429 }));
  expect((await generate())?.status).toBe(429);
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});

it.each([200, 206, 401])('settles an MCP response with HTTP %i while cleanup is pending', async status => {
  const endpoint = 'https://approved.example/mcp';
  const message = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
  const answer = { jsonrpc: '2.0', id: 1, result: { tools: [] } };
  const { body, cancel } = stalledCleanup('data: ' + JSON.stringify(answer) + '\n\n');
  vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } }));
  const request = post('mcp', JSON.stringify({ endpoint, protocol: modernMcp, token: '', message }));
  const response = await writingMcpRoute(request, { WRITING_MCP_ENDPOINTS: endpoint });
  expect(response?.status).toBe(status === 206 ? 502 : status);
  if (status === 200) expect(await response?.json()).toMatchObject({ message: answer });
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});

it.each([200, 202])('discards an HTTP %i body for an MCP notification', async status => {
  const endpoint = 'https://approved.example/mcp';
  const message = { jsonrpc: '2.0', method: 'notifications/initialized' };
  const { body, cancel } = stalledCleanup();
  vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'Content-Type': 'application/json' } }));
  const request = post('mcp', JSON.stringify({ endpoint, protocol: '2025-11-25', token: '', message }));
  const response = await writingMcpRoute(request, { WRITING_MCP_ENDPOINTS: endpoint });
  expect(response?.status).toBe(status === 202 ? 200 : 502);
  expect(cancel).toHaveBeenCalledOnce();
});

it.each(['reorder', 'cancel'])('does not block audio %s on a stalled asset cleanup', async action => {
  const source = '0123456789';
  const { body, cancel } = stalledCleanup(action === 'reorder' ? source : '');
  const headers = { 'Content-Type': 'application/zip' };
  const fetch = vi.fn().mockResolvedValueOnce(new Response(body, { headers }))
    .mockResolvedValueOnce(new Response(source, { headers }));
  const request = new Request('https://example.test/api/listening-stream/listening-travel-5aa64a886921.zip', {
    headers: { [priorityHeader]: '2-5' },
  });
  const response = await listeningStream(request, { fetch } as unknown as Env['ASSETS']);
  if (action === 'reorder') expect(await response.text()).toBe('2340156789');
  else {
    const reader = response.body!.getReader();
    const pending = reader.read();
    await reader.cancel();
    expect((await pending).done).toBe(true);
  }
  expect(fetch).toHaveBeenCalledTimes(action === 'reorder' ? 2 : 1);
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});
