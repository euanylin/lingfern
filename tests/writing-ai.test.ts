import { afterEach, expect, it, vi } from 'vitest';
import { customEndpoint, normalizeBaseUrl, writingAiRequest, writingAnswerProposals, writingModel, writingModelListRequest, writingProviderOptions, writingModelIdentity } from '../src/shared/writingAi';
import { streamWriting } from '../src/app/api/provider';
import { credentialFor } from '../src/app/api/useApiSettings';
import { writingExtensionRoute, writingRoute } from '../worker/writing';

afterEach(() => vi.unstubAllGlobals());

const request = (path: string, body: object, origin = 'https://lingfern.com') =>
  new Request('https://lingfern.com/api/writing/' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

it('keeps the picker free of DeepSeek while legacy snapshots still decode', () => {
  expect(writingProviderOptions).toEqual(['openai', 'anthropic', 'google', 'custom']);
  expect(writingModel.safeParse({ provider: 'deepseek', model: 'deepseek-chat' }).success).toBe(true);
  expect(writingModel.safeParse({ provider: 'openai', model: 'gpt-4.1' }).success).toBe(true);
});

it('requires a base URL for custom endpoints and forbids one elsewhere', () => {
  expect(writingModel.safeParse({ provider: 'custom', model: 'local' }).success).toBe(false);
  expect(writingModel.safeParse({ provider: 'custom', model: 'local', baseUrl: 'https://api.deepseek.com' }).success).toBe(true);
  expect(writingModel.safeParse({ provider: 'openai', model: 'gpt-4.1', baseUrl: 'https://api.deepseek.com' }).success).toBe(false);
  expect(writingModelListRequest.safeParse({ provider: 'deepseek', key: 'synthetic' }).success).toBe(true);
  expect(writingModelListRequest.safeParse({ provider: 'deepseek', key: 'synthetic', baseUrl: 'https://api.deepseek.com' }).success).toBe(false);
  expect(writingAiRequest.safeParse({ provider: 'custom', model: 'm', baseUrl: 'https://api.example.com', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] }).success).toBe(true);
  expect(writingAiRequest.safeParse({ provider: 'custom', model: 'm', baseUrl: 'https://api.example.com', key: 'synthetic', messages: [{ role: 'user', content: 'Hi' }] }).success).toBe(true);
});

it('reads edit proposals from a model reply and leaves ordinary prose as chat', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  expect(writingAnswerProposals(JSON.stringify([{ id, replacement: 'Revised' }])).success).toBe(true);
  expect(writingAnswerProposals('```json\n' + JSON.stringify([{ id, replacement: 'Revised' }]) + '\n```').success).toBe(true);
  expect(writingAnswerProposals('A clear opening is enough.').success).toBe(false);
  expect(writingAnswerProposals('[{"id":"not-a-document","replacement":"x"}]').success).toBe(false);
});

it('normalises HTTPS base URLs and rejects private, plain and credentialed hosts', () => {
  expect(normalizeBaseUrl('  https://api.deepseek.com/  ')).toBe('https://api.deepseek.com');
  expect(normalizeBaseUrl('https://gateway.example.com/v1')).toBe('https://gateway.example.com/v1');
  for (const value of ['http://api.example.com', 'https://localhost:11434', 'https://127.0.0.1', 'https://10.1.2.3', 'https://192.168.1.5',
    'https://172.20.0.1', 'https://169.254.169.254', 'https://[::1]', 'https://router.local', 'https://db.internal',
    'https://user:pass@api.example.com', 'https://api.example.com?key=1', 'https://api.example.com#x', 'https://api.example.com/chat/completions', '']) {
    expect(normalizeBaseUrl(value), value).toBeUndefined();
  }
  expect(customEndpoint('https://api.deepseek.com', 'chat/completions')).toBe('https://api.deepseek.com/chat/completions');
  expect(customEndpoint('https://api.example.com', 'models')).toBe('https://api.example.com/models');
  expect(customEndpoint('https://api.example.com/v1', 'models')).toBe('https://api.example.com/v1/models');
});

it('maps each provider catalogue to sorted model IDs', async () => {
  const upstream = vi.fn(async (url: string) => {
    const body = url.startsWith('https://generativelanguage')
      ? { models: [{ name: 'models/gemini-3-pro', displayName: 'Gemini 3 Pro', supportedGenerationMethods: ['generateContent'] }, { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] }] }
      : url.startsWith('https://api.anthropic')
        ? { data: [{ id: 'claude-sonnet-5', display_name: 'Claude Sonnet 5' }] }
        : { data: [{ id: 'gpt-4.1' }, { id: 'gpt-4.1' }, { id: 'bad id!' }] };
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', upstream);
  const list = async (body: object) => (await writingRoute(request('models', body), {}))?.json();

  expect(await list({ provider: 'openai', key: 'synthetic' })).toEqual({ models: [{ id: 'gpt-4.1' }] });
  expect(await list({ provider: 'anthropic', key: 'synthetic' })).toEqual({ models: [{ id: 'claude-sonnet-5', label: 'Claude Sonnet 5' }] });
  expect(await list({ provider: 'google', key: 'synthetic' })).toEqual({ models: [{ id: 'gemini-3-pro', label: 'Gemini 3 Pro' }] });
  expect(await list({ provider: 'custom', key: 'synthetic', baseUrl: 'https://api.deepseek.com' })).toEqual({ models: [{ id: 'gpt-4.1' }] });
  expect(upstream).toHaveBeenCalledWith('https://api.deepseek.com/models', expect.objectContaining({ redirect: 'manual' }));
});

it('discovers provider-defined effort levels without inferring them from model names', async () => {
  const upstream = vi.fn(async () => Response.json({ data: [
    { id: 'deepseek-flash', effort: { supported_levels: ['light', 'deep', 'deep', 'bad value', null], default_level: 'deep' } },
    { id: 'unknown', capabilities: { effort: { supported: true, precise: { supported: true }, low: { supported: false } },
      thinking: { types: { adaptive: { supported: true } } } } },
    { id: 'opaque', thinking: true },
  ] }));
  vi.stubGlobal('fetch', upstream);
  const response = await writingRoute(request('models', { provider: 'anthropic', key: 'synthetic' }), {});
  expect(await response?.json()).toEqual({ models: [
    { id: 'deepseek-flash', effort: { levels: ['light', 'deep'], defaultLevel: 'deep' } },
    { id: 'opaque' },
    { id: 'unknown', effort: { levels: ['precise'], adaptive: true } },
  ] });
});

it('maps effort to the selected API and leaves provider defaults alone', async () => {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const base = { key: 'synthetic', model: 'synthetic', messages: [{ role: 'user', content: 'Hello' }] };
  for (const extra of [
    { provider: 'openai' }, { provider: 'custom', baseUrl: 'https://api.example.com', effort: 'exact' },
    { provider: 'anthropic', effort: 'exact', adaptive: true }, { provider: 'google', effort: 'EXACT' },
  ]) await writingRoute(request('generate', { ...base, ...extra }), {});
  expect(bodies[0]).not.toHaveProperty('reasoning_effort');
  expect(bodies[1]).toMatchObject({ reasoning_effort: 'exact' });
  expect(bodies[2]).toMatchObject({ output_config: { effort: 'exact' }, thinking: { type: 'adaptive' } });
  expect(bodies[3]).toMatchObject({ generationConfig: { thinkingConfig: { thinkingLevel: 'EXACT' } } });
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', effort: {} }), {}))?.status).toBe(400);
  expect(bodies).toHaveLength(4);
});

it('never asks the runtime for an unsupported redirect mode and refuses provider redirects', async () => {
  const discovery = vi.fn(async () => new Response('{"data":[{"id":"gpt-4.1"}]}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', discovery);
  const listed = await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {});
  expect(listed?.status).toBe(200);
  expect((discovery.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe('manual');
  vi.unstubAllGlobals();

  const redirecting = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://elsewhere.example/v1/models' } }));
  vi.stubGlobal('fetch', redirecting);
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {}))?.status).toBe(502);
  vi.unstubAllGlobals();

  const streamRedirect = vi.fn(async () => new Response(null, { status: 307, headers: { Location: 'https://elsewhere.example/v1/chat/completions' } }));
  vi.stubGlobal('fetch', streamRedirect);
  const body = { provider: 'openai', model: 'gpt-4.1', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  expect((await writingRoute(request('generate', body), {}))?.status).toBe(502);
  expect((streamRedirect.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe('manual');
  vi.unstubAllGlobals();
});

it('refuses cross-origin model discovery and passes provider rejections through', async () => {
  const upstream = vi.fn(async () => new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', upstream);
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }, 'https://elsewhere.example'), {}))?.status).toBe(403);
  expect(upstream).not.toHaveBeenCalled();
  expect((await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {}))?.status).toBe(401);
});

it('stops before rendering later deltas from the same chunk after cancellation', async () => {
  const controller = new AbortController();
  const render = vi.fn(() => controller.abort());
  vi.stubGlobal('fetch', async () => new Response('data: {"delta":{"text":"first"}}\n\ndata: {"delta":{"text":"second"}}\n\ndata: [DONE]\n\n'));
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  await expect(streamWriting(input, controller.signal, render)).rejects.toMatchObject({ name: 'AbortError' });
  expect(render).toHaveBeenCalledExactlyOnceWith('first');
});

it('handles CR events, split CRLF and split multibyte deltas', async () => {
  const body = new TextEncoder().encode('data: {"delta":{"text":"早"}}\r\rdata: {"delta":{"text":"上"}}\r\n\r\ndata: [DONE]\r\r');
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
    start(controller) {
      for (const byte of body) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  })));
  const input = { provider: 'anthropic' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('早上');
});

it('joins multi-line JSON events and preserves compact provider streams', async () => {
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const text = 'data: {"delta":\r\n: ping\r\ndata: {"text":"one"}}\r\n\r\ndata: {"delta":{"text":" two"}}\ndata: [DONE]';
  vi.stubGlobal('fetch', async () => new Response(text));
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('one two');
  for (const invalid of ['data: {"delta":\n\ndata: [DONE]\n\n', 'data: {"delta":{"text":"partial"}}\n\ndata: "[DONE]"\n\n']) {
    vi.stubGlobal('fetch', async () => new Response(invalid));
    await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow('PROVIDER_INVALID');
  }
});

it('limits partial events independently of transport chunk size', async () => {
  const input = { provider: 'openai' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const padding = 'x'.repeat(260_000);
  vi.stubGlobal('fetch', async () => new Response(`data: {"meta":"${padding}"}\n\ndata: {"meta":"${padding}","delta":{"text":"ok"}}\n\ndata: [DONE]\n\n`));
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).resolves.toBe('ok');
  for (const separator of ['', '\ndata: ']) {
    vi.stubGlobal('fetch', async () => new Response(`data: {"a":"${padding}",${separator}"b":"${padding}"}\n\ndata: [DONE]\n\n`));
    await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow('PROVIDER_CAPACITY');
  }
});

it.each(['\n', '\r', '\r\n'])('streams Google candidates as deltas and keeps the base URL off other providers (%j)', async newline => {
  const upstream = vi.fn(async () => new Response(
    'data: {"candidates":[{"content":{"parts":[{"thought":true,"text":"private"},{"text":"Hello "}]}}]}\n\ndata: {"candidates":[\ndata: {"content":{"parts":[{"text":"world"}]},"finishReason":"STOP"}]}'.replaceAll('\n', newline),
    { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', upstream);
  const body = { provider: 'google', model: 'gemini-3-pro', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hey' }] };
  const output = await writingRoute(request('generate', body), {});
  expect(await output?.text()).toBe('data: {"delta":{"text":"Hello "}}\n\ndata: {"delta":{"text":"world"}}\n\ndata: [DONE]\n\n');
  const [url, init] = upstream.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro:streamGenerateContent?alt=sse');
  expect(new Headers(init.headers).get('x-goog-api-key')).toBe('synthetic');
  expect(JSON.parse(String(init.body))).toMatchObject({ contents: [{ role: 'user', parts: [{ text: 'Hi' }] }, { role: 'model', parts: [{ text: 'Hey' }] }] });
});

it('finishes a Google reply even when the provider leaves its stream open', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"candidates":[{"content":{"parts":[{"text":"Finished"}]},"finishReason":"STOP"}]}\n\n'));
    },
    cancel,
  });
  vi.stubGlobal('fetch', async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } }));
  const response = await writingRoute(request('generate', {
    provider: 'google', model: 'test', key: 'synthetic', messages: [{ role: 'user', content: 'Hi' }],
  }), {});
  const reader = response!.body!.pipeThrough(new TextDecoderStream()).getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    expect(await reader.read()).toMatchObject({ value: 'data: {"delta":{"text":"Finished"}}\n\n' });
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Stream stayed open')), 500); });
    expect(await Promise.race([reader.read(), timeout])).toMatchObject({ value: 'data: [DONE]\n\n' });
    expect(await reader.read()).toMatchObject({ done: true });
    expect(cancel).toHaveBeenCalledOnce();
  } finally {
    clearTimeout(timer);
    await reader.cancel();
  }
});

it('imports GitHub skill packs with empty reference files', async () => {
  const skill = '---\nname: draft\ndescription: Draft text\n---\nReview';
  const root = 'draft/SKILL.md';
  const empty = 'draft/notes.md';
  const sha = 'a'.repeat(40);
  const emptySha = 'b'.repeat(40);
  vi.stubGlobal('fetch', async (url: string) => url.includes('/git/trees/')
    ? Response.json({ truncated: false, tree: [
      { path: root, mode: '100644', sha, type: 'blob', size: skill.length },
      { path: empty, mode: '100644', sha: emptySha, type: 'blob', size: 0 },
    ] })
    : Response.json(url.endsWith(sha)
      ? { size: skill.length, content: btoa(skill), encoding: 'base64' }
      : { size: 0, content: '', encoding: 'base64' }));
  const response = await writingExtensionRoute(request('extension', { repository: 'example/skills', commit: sha, path: 'draft' }), {});
  expect(response?.status).toBe(200);
  expect(await response?.json()).toEqual([{ path: root, text: skill }, { path: empty, text: '' }]);
});

it.each([undefined, 'SAFETY', 'MAX_TOKENS', 'terminator only'])('rejects an incomplete Google reply (%s)', async reason => {
  const finishReason = reason === 'terminator only' ? undefined : reason;
  const suffix = reason === 'terminator only' ? 'data: [DONE]\n\n' : '';
  const candidate = { content: { parts: [{ text: 'Partial' }] }, finishReason };
  vi.stubGlobal('fetch', async () => new Response('data: ' + JSON.stringify({ candidates: [candidate] }) + '\n\n' + suffix,
    { headers: { 'Content-Type': 'text/event-stream' } }));
  const input = { provider: 'google' as const, model: 'test', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const output = await writingRoute(request('generate', input), {});
  vi.stubGlobal('fetch', async () => output);
  const render = vi.fn();
  await expect(streamWriting(input, new AbortController().signal, render)).rejects.toThrow(/PROVIDER/);
  if (finishReason === 'SAFETY') expect(render).not.toHaveBeenCalled();
});

it('routes legacy deepseek and custom models through the OpenAI-compatible endpoint', async () => {
  const upstream = vi.fn(async () => new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', upstream);
  const base = { model: 'deepseek-chat', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  await writingRoute(request('generate', { ...base, provider: 'deepseek' }), {});
  await writingRoute(request('generate', { ...base, provider: 'custom', model: 'gateway-model', baseUrl: 'https://gateway.example.com/v1' }), {});
  const urls = upstream.mock.calls.map(call => (call as unknown as [string])[0]);
  expect(urls).toEqual(['https://api.deepseek.com/chat/completions', 'https://gateway.example.com/v1/chat/completions']);
});

it('refuses attachment sets outside the schema limits before any provider request', () => {
  const base = { provider: 'openai', model: 'test', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  const text = { kind: 'text', name: 'notes.txt', mime: 'text/plain', text: 'a,b' };
  const image = { kind: 'image', name: 'p.png', mime: 'image/png', data: 'iVBORw0KGgo=' };
  expect(writingAiRequest.parse({ ...base, attachments: [text, image] }).attachments).toHaveLength(2);
  // Absent attachments stay valid so older clients keep working.
  expect(writingAiRequest.parse(base).attachments).toEqual([]);
  expect(writingAiRequest.safeParse({ ...base, attachments: [text, text, text, text, text, text] }).success).toBe(false);
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...text, text: 'x'.repeat(200_001) }] }).success).toBe(false);
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...image, data: 'x'.repeat(4_000_001) }] }).success).toBe(false);
  // An unsupported image type is refused rather than silently downgraded.
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...image, mime: 'image/gif' }] }).success).toBe(false);
  // Binary payloads cannot masquerade as text.
  expect(writingAiRequest.safeParse({ ...base, attachments: [{ ...text, extra: 1 }] }).success).toBe(false);
});

it('sends attachments in each provider body shape and rejects an oversized set without calling upstream', async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- provider payloads differ per provider
  const seen: { url: string; body: any }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    seen.push({ url, body: JSON.parse(String(init?.body)) });
    return new Response('data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const attachments = [
    { kind: 'text', name: 'notes.csv', mime: 'text/csv', text: 'alpha,beta' },
    { kind: 'image', name: 'shot.png', mime: 'image/png', data: 'iVBORw0KGgo=' },
  ];
  const base = { key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Summarise' }], attachments };

  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test' }), {}))?.status).toBe(200);
  const openai = seen[0].body.messages.at(-1).content;
  expect(openai[0]).toEqual({ type: 'text', text: 'Summarise' });
  expect(openai[1].text).toContain('notes.csv');
  expect(openai[1].text).toContain('alpha,beta');
  expect(openai[2]).toEqual({ type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } });
  // Earlier turns stay plain strings, so the provider sees a normal conversation.
  expect(seen[0].body.messages[0]).toEqual({ role: 'system', content: expect.stringMatching(/writing assistant[\s\S]*Decide from/) });

  expect((await writingRoute(request('generate', { ...base, provider: 'anthropic', model: 'test' }), {}))?.status).toBe(200);
  const anthropic = seen[1].body.messages.at(-1).content;
  expect(anthropic[1]).toEqual({ type: 'text', text: expect.stringContaining('alpha,beta') });
  expect(anthropic[2]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } });

  expect((await writingRoute(request('generate', { ...base, provider: 'google', model: 'test' }), {}))?.status).toBe(200);
  const google = seen[2].body.contents.at(-1).parts;
  expect(google[0]).toEqual({ text: 'Summarise' });
  expect(google[1].text).toContain('alpha,beta');
  expect(google[2]).toEqual({ inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } });

  const before = seen.length;
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test', attachments: [{ kind: 'text', name: 'x.txt', mime: 'text/plain', text: 'x'.repeat(200_001) }] }), {}))?.status).toBe(400);
  expect((await writingRoute(request('generate', { ...base, provider: 'openai', model: 'test', attachments: [{ kind: 'image', name: 'x.gif', mime: 'image/gif', data: 'AAAA' }] }), {}))?.status).toBe(400);
  expect(seen.length).toBe(before);
});

it('keeps a model bound to the selected key, including duplicate model IDs', () => {
  const first = { id: crypto.randomUUID(), provider: 'openai' as const, key: 'first', label: 'A' };
  const second = { ...first, id: crypto.randomUUID(), key: 'second', label: 'B' };
  const model = { provider: 'openai' as const, model: 'configured-model', credentialId: second.id };
  expect(credentialFor([first, second], model)).toBe(second);
  expect(credentialFor([first], model)).toBeUndefined();
  expect(credentialFor([first, second], { provider: 'openai', model: model.model })).toBeUndefined();
  expect(writingModelIdentity(model)).not.toBe(writingModelIdentity({ ...model, credentialId: first.id }));
});

it('queues a custom completion at its explicit API prefix and accepts JSON and SSE responses', async () => {
  const input = { provider: 'custom' as const, model: 'fixture', key: 'synthetic', intent: 'ask' as const,
    baseUrl: 'https://gateway.example.com/api/paas/v4', messages: [{ role: 'user' as const, content: 'Hi' }] };
  const formatted = '    Answer with code indentation\n';
  const upstream = vi.fn(async () => Response.json({ choices: [{ message: { content: formatted } }] }));
  vi.stubGlobal('fetch', upstream);
  const output = await writingRoute(request('generate', input), {});
  expect(upstream).toHaveBeenCalledWith('https://gateway.example.com/api/paas/v4/chat/completions', expect.anything());
  expect(customEndpoint(input.baseUrl, 'models')).toBe('https://gateway.example.com/api/paas/v4/models');
  expect(await output?.text()).toContain('data: ' + JSON.stringify({ delta: { text: formatted } }));

  vi.stubGlobal('fetch', vi.fn(async () => new Response('data: {"choices":[{"delta":{"content":"Answer"},"finish_reason":"stop"}]}')));
  const render = vi.fn();
  await expect(streamWriting(input, new AbortController().signal, render)).resolves.toBe('Answer');
  expect(render).toHaveBeenCalledWith('Answer');
});

it('uses supported DeepSeek models for saved legacy IDs and preserves their thinking setting', async () => {
  const upstream = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () => Response.json({ choices: [{ message: { content: 'Ready' } }] }));
  vi.stubGlobal('fetch', upstream);
  const base = { provider: 'custom', baseUrl: 'https://api.deepseek.com', key: 'synthetic', intent: 'ask', messages: [{ role: 'user', content: 'Hi' }] };
  for (const [model, thinking] of [['deepseek-chat', 'disabled'], ['deepseek-reasoner', 'enabled']]) {
    const result = await writingRoute(request('generate', { ...base, model }), {});
    expect(await result?.text()).toContain('Ready');
    const [url, init] = upstream.mock.calls.at(-1)!;
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    expect(JSON.parse(String(init.body))).toMatchObject({ model: 'deepseek-flash', thinking: { type: thinking } });
  }
});

it('distinguishes DeepSeek balance responses from authentication even with an empty error body', async () => {
  const body = { provider: 'custom', baseUrl: 'https://api.deepseek.com', key: 'synthetic' };
  for (const [status, reason] of [[401, 'auth'], [402, 'quota']] as const) {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })));
    const result = await writingRoute(request('models', body), {});
    expect(result?.status).toBe(status);
    expect(await result?.json()).toMatchObject({ status, reason });
  }
});

it('uses the same provider-specific authentication for discovery and generation', async () => {
  const upstream = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', upstream);
  for (const [provider, header, value] of [
    ['openai', 'authorization', 'Bearer synthetic-key'], ['custom', 'authorization', 'Bearer synthetic-key'],
    ['anthropic', 'x-api-key', 'synthetic-key'], ['google', 'x-goog-api-key', 'synthetic-key'],
  ]) {
    const identity = { provider, key: 'synthetic-key', ...(provider === 'custom' && { baseUrl: 'https://gateway.example.com/v1' }) };
    await writingRoute(request('models', identity), {});
    await writingRoute(request('generate', { ...identity, model: 'fixture', intent: 'ask', messages: [{ role: 'user', content: 'Test' }] }), {});
    for (const [, init] of upstream.mock.calls.slice(-2)) {
      const headers = new Headers(init.headers);
      expect(headers.get(header)).toBe(value);
      if (header !== 'authorization') expect(headers.has('authorization')).toBe(false);
    }
  }
});

it.each([
  { choices: [{ delta: { content: 'Partial' }, finish_reason: 'length' }] },
  { choices: [{ delta: { content: 'Partial' }, finish_reason: 'content_filter' }] },
  { type: 'message_delta', delta: { text: 'Partial', stop_reason: 'max_tokens' } },
])('rejects explicit truncation even with a stream terminator', async event => {
  vi.stubGlobal('fetch', async () => new Response('data: ' + JSON.stringify(event) + '\n\ndata: [DONE]\n\n'));
  const input = { provider: 'openai' as const, model: 'fixture', key: 'synthetic', messages: [{ role: 'user' as const, content: 'Hello' }] };
  await expect(streamWriting(input, new AbortController().signal, vi.fn())).rejects.toThrow('PROVIDER_INTERRUPTED');
});

it('does not turn truncated compatible JSON into a completed reply', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: 'Partial' } }] }));
  const input = { provider: 'custom', baseUrl: 'https://gateway.example.com', model: 'fixture', key: 'synthetic', messages: [{ role: 'user', content: 'Hello' }] };
  expect((await writingRoute(request('generate', input), {}))?.status).toBe(502);
});

it.each([200, 429])('cancels unread catalogue bytes on an oversized HTTP %i response', async status => {
  const cancel = vi.fn();
  const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(1_000_001)); }, cancel });
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
  const result = await writingRoute(request('models', { provider: 'openai', key: 'synthetic' }), {});
  expect(result?.status).toBe(status === 200 ? 502 : 429);
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});
