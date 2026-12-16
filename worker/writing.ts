import { assistantProtocol } from './assistant';
import { replyBufferLimit, assistantTools, containsCredential, type AssistantPath } from '../src/shared/assistant';
import { z } from 'zod';
import { writingMcpRequest } from '../src/shared/writingMcp';
import { anthropicMaxTokens, effortLevel, type EffortOptions, customEndpoint, legacyDeepSeekBaseUrl, writingAiRequest, writingMessageLimit, writingModelListRequest, writingModelListResponse, type WritingAttachment, type WritingMessage, type WritingModelListRequest } from '../src/shared/writingAi';
import { boundedBody, privateJson } from './auth';
import { gradeContextSchema } from '../src/shared/aiGrading';
import { eventStreamLines } from '../src/shared/eventStream';
import { replyDecoder, reportedFailure, streamError, streamReason, type ReplyFrame } from '../src/shared/providerStream';

const endpoints: Readonly<Record<string, string>> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
};
const modelEndpoints = {
  openai: 'https://api.openai.com/v1/models',
  anthropic: 'https://api.anthropic.com/v1/models?limit=1000',
} as const;
const google = 'https://generativelanguage.googleapis.com/v1beta/models';

// Only forward public text, a single completed call or a bounded error code.
// Keep the SSE representation readable by previously installed clients.
function providerResponse(upstream:Response,path:AssistantPath,provider:WritingModelListRequest['provider']) {
  const decoder = replyDecoder(path,provider);
  const headers = { 'Content-Type': 'text/event-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  const encoder = new TextEncoder();
  const event = (value: unknown) => 'data: ' + JSON.stringify(value) + '\n\n';
  function* wire(frame:ReplyFrame) {
    if (frame.args) yield event({functionCall:{name:assistantTools[path],args:JSON.parse(frame.args)}});
    else if (frame.text) yield event({delta:{text:frame.text}});
    if (frame.done) yield 'data: [DONE]\n\n';
  }
  const type = upstream.headers.get('Content-Type')?.toLowerCase() ?? '';
  if (type.includes('application/json') || type.includes('+json')) {
    return boundedJson(upstream,replyBufferLimit).then(payload => new Response([...wire(decoder.json(payload))].join(''), { headers }))
      .catch((error:unknown) => {
        const reason = error instanceof Error && error.message === 'BODY_SIZE' ? 'capacity'
          : error instanceof SyntaxError || error instanceof TypeError ? 'interrupted'
          : error instanceof Error ? streamReason(error.message) ?? 'unavailable' : 'unavailable';
        return privateJson({ error:'PROVIDER_REJECTED', reason },502);
      });
  }
  let lastOutput = Date.now();
  function consume(chunk:Uint8Array | undefined, controller:TransformStreamDefaultController<Uint8Array>) {
    try {
      for (const frame of decoder.push(chunk)) {
        lastOutput = Date.now();
        for (const line of wire(frame)) controller.enqueue(encoder.encode(line));
        if (frame.done) { controller.terminate(); return; }
      }
      // Pass along liveness while private reasoning or tool arguments are still arriving.
      if (chunk?.length && Date.now() - lastOutput >= 15_000) {
        controller.enqueue(encoder.encode(': progress\n\n'));
        lastOutput = Date.now();
      }
    } catch (error) {
      const code = error instanceof Error && streamError(error.message) || 'PROVIDER_INVALID';
      controller.enqueue(encoder.encode(event({error:code})));
      controller.terminate();
    }
  }
  return new Response(upstream.body!.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform:consume, flush(controller) { consume(undefined,controller); },
  })), {headers});
}

function googleBody(system: string, messages: WritingMessage[], attachments: WritingAttachment[], effort?: string, tools?: unknown[]) {
  return JSON.stringify({
    tools, ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents: messages.map((message, index) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      // Attach files only to the current turn.
      parts: index === messages.length - 1 ? [{ text: message.content }, ...attachmentParts(attachments, 'google')] : [{ text: message.content }],
    })),
    ...(effort && { generationConfig: { thinkingConfig: { thinkingLevel: effort } } }),
  });
}

// Label text files separately from the instruction.
function attachmentText(attachment: Extract<WritingAttachment, { kind: 'text' }>) {
  return JSON.stringify({ attachedFile: { name: attachment.name, mime: attachment.mime, text: attachment.text } });
}

function attachmentParts(attachments: WritingAttachment[], provider: 'openai' | 'anthropic' | 'google') {
  if (provider === 'google') return attachments.map(attachment => attachment.kind === 'text'
    ? { text: attachmentText(attachment) }
    : { inlineData: { mimeType: attachment.mime, data: attachment.data } });
  if (provider === 'anthropic') return attachments.map(attachment => attachment.kind === 'text'
    ? { type: 'text', text: attachmentText(attachment) }
    : { type: 'image', source: { type: 'base64', media_type: attachment.mime, data: attachment.data } });
  return attachments.map(attachment => attachment.kind === 'text'
    ? { type: 'text', text: attachmentText(attachment) }
    : { type: 'image_url', image_url: { url: `data:${attachment.mime};base64,${attachment.data}` } });
}

function providerHeaders(provider: WritingModelListRequest['provider'], key: string, headers: Headers) {
  if (provider === 'anthropic') {
    headers.set('x-api-key', key);
    headers.set('anthropic-version', '2023-06-01');
  } else if (provider === 'google') headers.set('x-goog-api-key', key);
  else headers.set('Authorization', 'Bearer ' + key);
  return headers;
}

function modelTarget(input: WritingModelListRequest) {
  const headers = providerHeaders(input.provider, input.key, new Headers({ Accept: 'application/json' }));
  if (input.provider === 'anthropic') return { url: modelEndpoints.anthropic, headers };
  if (input.provider === 'google') return { url: google + '?pageSize=1000', headers };
  if (input.provider === 'custom' || input.provider === 'deepseek') {
    const url = customEndpoint(input.provider === 'deepseek' ? legacyDeepSeekBaseUrl : input.baseUrl ?? '', 'models');
    return url ? { url, headers } : undefined;
  }
  return { url: modelEndpoints[input.provider], headers };
}

async function boundedJson(response: Response, limit = 1_000_000): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await boundedBody(response.body, limit)));
}

const item = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined);

// Messages requires max_tokens. Older saved entries and manual IDs may not
// have been through discovery. Only send the model ID for this lookup.
async function claudeOutput(model:string, key:string, signal:AbortSignal) {
  if (model !== '.' && model !== '..') {
    try {
      const response = await fetch('https://api.anthropic.com/v1/models/'+encodeURIComponent(model), {
        method:'GET', redirect:'manual', headers:providerHeaders('anthropic',key,new Headers({Accept:'application/json'})),
        signal:AbortSignal.any([signal,AbortSignal.timeout(6000)]),
      });
      if (response.ok) {
        const limit = anthropicMaxTokens.safeParse(item(await boundedJson(response))?.max_tokens);
        if (limit.success && limit.data) return limit.data;
      } else await response.body?.cancel();
    } catch { /* A key can allow Messages but not model discovery. */ }
  }
  // Retain the previous compatible value only when the provider gives no limit.
  return 8192;
}

function modelEffort(provider: WritingModelListRequest['provider'], model: Record<string, unknown>): EffortOptions | undefined {
  const capabilities = item(model.capabilities);
  const effort = item(model.effort) ?? item(capabilities?.effort) ?? item(model.reasoning_effort);
  if (effort?.supported === false) return;
  const advertised = effort?.supported_levels ?? effort?.enum ?? model.supported_reasoning_efforts ??
    model.reasoning_effort_levels ?? model.supportedThinkingLevels ?? model.supported_reasoning_levels;
  const listed = Array.isArray(advertised) ? advertised : Object.entries(effort ?? {})
    .filter(([, option]) => item(option)?.supported === true).map(([name]) => name);
  const levels = [...new Set(listed.flatMap(value => {
    const parsed = effortLevel.safeParse(item(value)?.effort ?? value);
    return parsed.success ? [parsed.data] : [];
  }))].slice(0, 32);
  if (!levels.length) return;
  const preferred = effort?.default_level ?? model.default_reasoning_effort;
  const adaptive = provider === 'anthropic' && item(item(item(capabilities?.thinking)?.types)?.adaptive)?.supported === true;
  return { levels, ...(typeof preferred === 'string' && levels.includes(preferred) && { defaultLevel: preferred }), ...(adaptive && { adaptive: true }) };
}

function modelEntries(input: WritingModelListRequest, payload: unknown) {
  const list = input.provider === 'google' ? item(payload)?.models : item(payload)?.data;
  if (!Array.isArray(list)) throw new Error('MODEL_LIST_SHAPE');
  const entries = new Map<string, { id: string; label?: string; effort?: EffortOptions; anthropicMaxTokens?: number }>();
  const sensitive = (text:string) => containsCredential(text,[input.key]);
  for (const entry of list.slice(0, 500)) {
    const value = item(entry);
    if (!value) continue;
    if (input.provider === 'google' && Array.isArray(value.supportedGenerationMethods) && !value.supportedGenerationMethods.includes('generateContent')) continue;
    const raw = input.provider === 'google' && typeof value.name === 'string' ? value.name.replace(/^models\//, '') : value.id;
    if (typeof raw !== 'string' || !/^[a-zA-Z0-9._:/-]{1,120}$/.test(raw) || sensitive(raw) || entries.has(raw)) continue;
    // These fields are visible in Settings or saved outside the encrypted vault.
    const label = value.displayName ?? value.display_name;
    const effort = modelEffort(input.provider, value);
    const limit = anthropicMaxTokens.safeParse(input.provider === 'anthropic' ? value.max_tokens : undefined);
    entries.set(raw, { id: raw,
      ...(limit.success && limit.data && { anthropicMaxTokens:limit.data }),
      ...(typeof label === 'string' && label && !sensitive(label) && { label: label.slice(0,200) }),
      ...(effort && !sensitive(JSON.stringify(effort)) && { effort }),
    });
    if (entries.size === 200) break;
  }
  return [...entries.values()].sort((a, b) => a.id.localeCompare(b.id));
}

// Workers require manual redirect checks.
const refused = (response: Response) => response.status >= 300 && response.status < 400;

type FailureReason = 'auth' | 'rate' | 'quota' | 'model' | 'unavailable';

// Map provider-specific errors to shared failure codes.
function failureReason(status: number, text: string): FailureReason {
  if (status === 401 || status === 403) return 'auth';
  if (status === 402) return 'quota';
  try {
    const reason = reportedFailure(item(JSON.parse(text))?.error);
    if (reason) return reason;
  } catch { /* A bounded error prefix may contain HTML or incomplete JSON. */ }
  if (/API_KEY_INVALID|API key not valid|invalid[ _]api[ _]key|invalid x-api-key|incorrect api key/i.test(text)) return 'auth';
  if (/insufficient.quota|insufficient.balance|exceeded your current quota|billing/i.test(text)) return 'quota';
  if (status === 429) return 'rate';
  if (status === 404 || /model_not_found|model .* does not exist|no such model|unknown model|models?[ /][^"\n]{0,120}not supported for/i.test(text)) return 'model';
  return 'unavailable';
}

// A gateway may echo the whole request in an unrelated error. Only retry
// when the diagnostic actually identifies the tool parameter as unsupported.
function unsupportedTools(text:string) {
  const parameter = /^(?:tools?|tool_choice|tool_use|function_declarations?)(?:$|[.[])/i;
  let message = text;
  try {
    const payload = item(JSON.parse(text));
    const error = item(payload?.error) ?? payload;
    if (typeof error?.param === 'string' && parameter.test(error.param) &&
      ['unsupported_parameter','unknown_parameter','invalid_function_parameters'].includes(String(error.code))) return true;
    if (Array.isArray(payload?.detail) && payload.detail.some(detail =>
      detail?.type === 'extra_forbidden' && Array.isArray(detail.loc) && detail.loc.some((field:unknown) =>
        typeof field === 'string' && parameter.test(field)))) return true;
    message = typeof payload?.error === 'string' ? payload.error : typeof error?.message === 'string' ? error.message : '';
  } catch { /* Plain text diagnostics are also supported. */ }
  const diagnostic = message.toLowerCase().replace(/['"\x60]/g,'').replace(/[_-]/g,' ');
  return /\b(?:tools?|tool (?:calling|calls?|choice|use)|function (?:calling|calls?|declarations?)) (?:is |are )?(?:unsupported|not (?:supported|available|allowed|permitted))\b/.test(diagnostic)
    || /\b(?:does not support|unsupported|unknown|unrecognized|invalid schema for)(?: (?:parameter|argument|field|name))?[: ]+(?:tools?|function(?:s| calling)?)\b/.test(diagnostic);
}

async function providerFailure(response: Response, tools?: { unsupported: boolean }): Promise<{ reason: FailureReason; status: number }> {
  const reader = response.body?.getReader();
  let text = '';
  if (reader) {
    const decoder = new TextDecoder();
    let remaining = 4096;
    try {
      while (remaining > 0) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value.subarray(0, remaining), { stream: true });
        remaining -= value.byteLength;
      }
      text += decoder.decode();
    } catch { /* Fall back to the status and any readable prefix. */ }
    finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  }
  const reason = failureReason(response.status, text);
  if (tools) tools.unsupported = reason === 'unavailable' && unsupportedTools(text);
  return { reason, status: response.status };
}

const failureStatus = (reason: FailureReason) => reason === 'auth' ? 401 : reason === 'rate' ? 429 : reason === 'quota' ? 402 : 502;

function writingOrigin(request: Request, env: { LOCAL_AUTH?: string }) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const production = url.origin === 'https://lingfern.com' && origin === url.origin;
  const local = env.LOCAL_AUTH === 'true' && url.origin === 'http://127.0.0.1:8787' && (origin === url.origin || origin === 'http://127.0.0.1:5173');
  return (production || local) && request.headers.get('Sec-Fetch-Site') !== 'cross-site';
}

export async function writingRoute(request: Request, env: { LOCAL_AUTH?: string }) {
  const url = new URL(request.url);
  if (url.pathname === '/api/writing/models') return writingModelsRoute(request, env);
  const grading = url.pathname === '/api/ai/grade';
  const tree = url.pathname === '/api/ai/tree';
  const growth = url.pathname === '/api/ai/growth';
  if (!grading && !tree && !growth && url.pathname !== '/api/writing/generate') return;
  if (request.method !== 'POST') return privateJson({ error: 'METHOD' }, 405);
  if (!writingOrigin(request, env)) return privateJson({ error: 'ORIGIN' }, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return privateJson({ error: 'INPUT' }, 415);
  let input;
  let retryTool = false;
  try {
    const raw = JSON.parse(new TextDecoder().decode(await boundedBody(request.body, grading ? 90_000 : 6_000_000)));
    if ((grading || growth) && raw?.retryTool === true) {
      retryTool = true;
      delete raw.retryTool;
    }
    if (grading) {
      const { context, ...connection } = z.object({
        provider: writingAiRequest.shape.provider, baseUrl: writingAiRequest.shape.baseUrl, anthropicMaxTokens,
        key: writingAiRequest.shape.key, model: writingAiRequest.shape.model,
        context: gradeContextSchema,
      }).strict().parse(raw);
      input = writingAiRequest.parse({ ...connection, messages: [{ role: 'user', content: JSON.stringify(context) }] });
    } else input = writingAiRequest.parse(raw);
  } catch { return privateJson({ error: 'INPUT' }, 400); }
  const { provider, model, key, messages, attachments, effort } = input;
  // A large companion snapshot crosses the per-message transport limit.
  // Reassemble it before credential checks and provider-specific serialization
  // so no provider can insert a turn separator inside a JSON string.
  const first = messages.at(-2), last = messages.at(-1);
  if (growth && first?.role === 'user' && last?.role === 'user' && first.content.length >= writingMessageLimit - 1) {
    first.content += last.content;
    messages.pop();
  }
  if (tree && attachments.length || growth && attachments.some(a => a.kind !== 'image')
    || attachments.length && messages.at(-1)?.role !== 'user') return privateJson({ error: 'INPUT' }, 400);
  if (messages.some(m => containsCredential(m.content,[key]))
    || attachments.some(a => containsCredential(a.name,[key]) || a.kind === 'text' && containsCredential(a.text,[key]))) return privateJson({ error: 'INPUT' }, 400);
  const { system:guidance, definitions, fallback, direct, treeDiscussion } = assistantProtocol(url.pathname as AssistantPath,provider,messages.at(-1)?.content,growth && input.intent === 'ask');
  const instructions = retryTool ? guidance + '\nThe previous tool arguments failed validation. Check the required fields, IDs, types and scope against the same input and return a corrected result.' : guidance;
  const anthropic = provider === 'anthropic';
  // A read-only tree result is only shown after validation. Ask Chat Completions
  // for one bounded message, but still handle gateways that always return SSE.
  const stream = !treeDiscussion || anthropic || provider === 'google';
  const headers = providerHeaders(provider, key, new Headers({ 'Content-Type': 'application/json', Accept: stream ? 'text/event-stream' : 'application/json' }));
  // Resolve saved DeepSeek models through the compatible endpoint.
  const compatible = provider === 'custom' ? input.baseUrl : provider === 'deepseek' ? legacyDeepSeekBaseUrl : undefined;
  const target = provider === 'google' ? google + '/' + encodeURIComponent(model.replace(/^models\//, '')) + ':streamGenerateContent?alt=sse'
    : compatible ? customEndpoint(compatible, 'chat/completions')
    : endpoints[provider];
  if (!target) return privateJson({ error: 'INPUT' }, 400);
  const deepseek = new URL(target).hostname === 'api.deepseek.com';
  const legacyThinking = deepseek
    ? model === 'deepseek-chat' ? 'disabled' : model === 'deepseek-reasoner' ? 'enabled' : undefined
    : undefined;
  const chat = provider === 'google' ? [] : messages.map((message, index) => {
    if (index !== messages.length - 1 || !attachments.length) return message;
    // Text-only compatible endpoints can reject even a list of text parts.
    if (compatible && attachments.every(a => a.kind === 'text')) {
      return { ...message, content: [message.content,...attachments.map(attachmentText)].join('\n\n') };
    }
    return { ...message, content: [{ type: 'text', text: message.content }, ...attachmentParts(attachments, anthropic ? 'anthropic' : 'openai')] };
  });

  const signal = request.signal;
  const maxTokens = anthropic ? input.anthropicMaxTokens ?? await claudeOutput(model,key,signal) : undefined;
  const send = (tools?: unknown[], system = tools ? instructions : instructions + fallback) => fetch(target, {
    method: 'POST', headers, redirect: 'manual', signal,
    body: anthropic ? JSON.stringify({ model, tools, stream: true, max_tokens: maxTokens, ...(effort && { output_config: { effort }, ...(input.adaptive && { thinking: { type: 'adaptive' } }) }), system, messages: chat })
      : provider === 'google' ? googleBody(system, messages, attachments, effort, tools)
      : JSON.stringify({ model: legacyThinking ? 'deepseek-flash' : model, tools, ...(effort ? { reasoning_effort: effort } : legacyThinking && { thinking: { type: legacyThinking } }), stream, messages: [{ role: 'system', content: system }, ...chat] }),
  });
  let upstream;
  try {
    signal.throwIfAborted();
    upstream = direct ? await send(undefined,instructions) : await send(definitions);
    if (!direct && [400,422].includes(upstream.status)) {
      const tools = { unsupported:false };
      const failure = await providerFailure(upstream,tools);
      if (!tools.unsupported) return privateJson({ error:'PROVIDER_REJECTED', ...failure },failureStatus(failure.reason));
      signal.throwIfAborted();
      upstream = await send();
    }
  } catch { return privateJson({ error: 'PROVIDER_UNAVAILABLE', reason: 'unavailable' }, 502); }
  if (refused(upstream)) {
    await upstream.body?.cancel().catch(() => {});
    return privateJson({ error: 'PROVIDER_REJECTED', reason: 'unavailable', status: 502 }, 502);
  }
  const type = upstream.headers.get('Content-Type')?.toLowerCase() ?? '';
  if (!upstream.ok || !upstream.body || !/^(?:text\/event-stream|application\/(?:[\w.-]+\+)?json)(?:\s*;|$)/.test(type)) {
    const failure = await providerFailure(upstream);
    return privateJson({ error: 'PROVIDER_REJECTED', ...failure }, failureStatus(failure.reason));
  }
  return providerResponse(upstream,url.pathname as AssistantPath,provider);
}

async function writingModelsRoute(request: Request, env: { LOCAL_AUTH?: string }) {
  if (request.method !== 'POST') return privateJson({ error: 'METHOD' }, 405);
  if (!writingOrigin(request, env)) return privateJson({ error: 'ORIGIN' }, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return privateJson({ error: 'INPUT' }, 415);
  let input;
  try {
    input = writingModelListRequest.parse(JSON.parse(new TextDecoder().decode(await boundedBody(request.body, 32_000))));
  } catch { return privateJson({ error: 'INPUT' }, 400); }
  const target = modelTarget(input);
  if (!target) return privateJson({ error: 'INPUT' }, 400);
  let upstream: Response;
  try {
    upstream = await fetch(target.url, { method: 'GET', headers: target.headers, redirect: 'manual', signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]) });
  } catch { return privateJson({ error: 'PROVIDER_UNAVAILABLE', reason: 'unavailable' }, 502); }
  if (!upstream.ok) {
    const failure = await providerFailure(upstream);
    return privateJson({ error: 'PROVIDER_REJECTED', ...failure }, failureStatus(failure.reason));
  }
  let models;
  try {
    const payload = await boundedJson(upstream);
    const error = item(payload)?.error;
    if (error) {
      const reason = reportedFailure(error) ?? 'unavailable';
      return privateJson({error:'PROVIDER_REJECTED',reason},failureStatus(reason));
    }
    models = modelEntries(input, payload);
  } catch { return privateJson({ error: 'PROVIDER_REJECTED' }, 502); }
  const parsed = writingModelListResponse.safeParse({ models });
  if (!parsed.success) return privateJson({ error: 'PROVIDER_REJECTED' }, 502);
  return privateJson(parsed.data);
}

export async function writingMcpRoute(request: Request, env: { LOCAL_AUTH?: string; WRITING_MCP_ENDPOINTS?: string }) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/writing/mcp') return;
  if (request.method !== 'POST') return privateJson({ error: 'METHOD' }, 405);
  if (!writingOrigin(request, env)) return privateJson({ error: 'ORIGIN' }, 403);
  let input;
  try {
    input = writingMcpRequest.parse(JSON.parse(new TextDecoder().decode(await boundedBody(request.body, 96_000))));
  } catch { return privateJson({ error: 'INPUT' }, 400); }
  const { endpoint, token, session, protocol, message } = input;
  const configured = (env.WRITING_MCP_ENDPOINTS ?? '').split(',').map(value => value.trim());
  if (!configured.includes(endpoint)) return privateJson({ error: 'MCP_ENDPOINT_DISABLED' }, 403);
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': protocol });
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (session) headers.set('Mcp-Session-Id', session);
  try {
    const upstream = await fetch(endpoint, { method: 'POST', body: JSON.stringify(message), headers, redirect: 'manual', signal: AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]) });
    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {});
      return privateJson({ error: 'MCP_UPSTREAM' }, 502);
    }
    const type = upstream.headers.get('Content-Type') ?? '';
    if (upstream.status === 202 || (!type.includes('application/json') && !type.includes('text/event-stream'))) {
      await upstream.body?.cancel().catch(() => {});
      if (upstream.status === 202 && message.id === undefined) return privateJson({ session: session ?? null, message: null });
      throw new Error('MCP_RESPONSE');
    }
    let payload;
    if (type.includes('text/event-stream')) payload = await readMcpReply(upstream.body, message.id);
    else payload = JSON.parse(new TextDecoder().decode(await boundedBody(upstream.body, 384_000)));
    if (!payload || payload.jsonrpc !== '2.0' || payload.id !== message.id || message.id === undefined
      || ('result' in payload) === ('error' in payload)) throw new Error('MCP_RESPONSE');
    return privateJson({ session: upstream.headers.get('Mcp-Session-Id') ?? session ?? null, message: payload });
  } catch { return privateJson({ error: 'MCP_UPSTREAM' }, 502); }
}

async function readMcpReply(body: ReadableStream<Uint8Array> | null, id: number | undefined) {
  if (!body) throw new Error('MCP_BODY');
  const reader = body.getReader();
  const decode = new TextDecoder();
  const lines = eventStreamLines();
  let event: string[] = [], size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('MCP_INCOMPLETE');
      size += value.length;
      if (size > 384_000) throw new Error('MCP_CAPACITY');
      for (const row of lines(decode.decode(value, { stream: true }))) {
        const line = row.trimEnd();
        if (line.startsWith('data:')) event.push(line.slice(5).trimStart());
        if (!line && event.length) {
          const message = JSON.parse(event.join('\n'));
          event = [];
          if (message.id === id && ('result' in message || 'error' in message)) return message;
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function writingExtensionRoute(request: Request, env: { LOCAL_AUTH?: string }) {
  if (new URL(request.url).pathname !== '/api/writing/extension') return;
  if (request.method !== 'POST') return privateJson({ error: 'METHOD' }, 405);
  if (!writingOrigin(request, env)) return privateJson({ error: 'ORIGIN' }, 403);
  try {
    const { repository, commit, path } = z.object({
      repository: z.string().regex(/^[a-zA-Z0-9_-]{1,39}\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,98}$/),
      commit: z.string().regex(/^[a-f0-9]{40}$/),
      path: z.string().max(200).refine(path => path.split('/').every(segment => /^[a-zA-Z0-9_.-]+$/.test(segment) && segment !== '.' && segment !== '..')),
    }).strict().parse(JSON.parse(new TextDecoder().decode(await boundedBody(request.body, 2048))));
    const prefix = 'https://api.github.com/repos/' + repository;
    const get = async (route: string, limit: number) => {
      const response = await fetch(prefix + route, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Lingfern' },
        redirect: 'manual', signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
      });
      if (!response.ok) { await response.body?.cancel(); throw new Error('GITHUB'); }
      return JSON.parse(new TextDecoder().decode(await boundedBody(response.body, limit)));
    };
    const tree = z.object({ truncated: z.literal(false), tree: z.array(z.object({ path: z.string(), type: z.string(), mode: z.string(), sha: z.string().regex(/^[a-f0-9]{40}$/), size: z.number().int().nonnegative().optional() })) })
      .parse(await get('/git/trees/' + commit + '?recursive=1', 2_000_000));
    const files = tree.tree.filter(item => item.type === 'blob' && item.mode === '100644' && (
      item.path === path || item.path.startsWith(path + '/') && /\.(md|txt|json|csv|yaml|yml|py|js|sh|ts)$/.test(item.path)
    ));
    if (!files.length || files.length > 12 || files.some(file => file.size === undefined || file.size > 64_000) || files.reduce((total, file) => total + file.size!, 0) > 300_000) throw new Error('GITHUB_SIZE');
    const published = await Promise.all(files.map(async file => {
      const blob = z.object({ encoding: z.literal('base64'), content: z.string(), size: z.literal(file.size!) }).parse(await get('/git/blobs/' + file.sha, 100_000));
      const bytes = Uint8Array.from(atob(blob.content.replace(/\s/g, '')), char => char.charCodeAt(0));
      if (bytes.length !== blob.size) throw new Error('GITHUB_SIZE');
      return { path: file.path, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
    }));
    return privateJson(published);
  } catch { return privateJson({ error: 'GITHUB_IMPORT' }, 400); }
}
