import type { WritingCopy } from '../writing/copy';
import { z } from 'zod';
import { writingAiRequest, writingModelListResponse, type WritingModelListRequest } from '../../shared/writingAi';
import { toolAccumulator, type AssistantPath } from '../../shared/assistant';
import { providerEvents } from '../../shared/eventStream';

const failureCodes = { auth: 'PROVIDER_AUTH', rate: 'PROVIDER_RATE', quota: 'PROVIDER_QUOTA', model: 'PROVIDER_MODEL' } as const;

class ProviderFailure extends Error {
  constructor(code: string, readonly status: number) { super(code); }
}

export function needsProviderSettings(error: unknown) {
  return error instanceof ProviderFailure && (error.message === 'PROVIDER_AUTH' || error.message === 'PROVIDER_MODEL');
}

async function failure(response: Response) {
  const fallback = response.status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_REJECTED';
  try {
    const body = await response.json() as { reason?: keyof typeof failureCodes; status?: number };
    const status = Number.isInteger(body.status) && body.status! >= 400 && body.status! < 600 ? body.status! : response.status;
    return new ProviderFailure(body.reason ? failureCodes[body.reason] ?? fallback : fallback, status);
  } catch { return new ProviderFailure(fallback, response.status); }
}

export function providerFailureText(error: unknown, t: WritingCopy, fallback: string) {
  if (!(error instanceof ProviderFailure)) return fallback;
  const code = error.message;
  const message = code === 'PROVIDER_AUTH' ? t.errorAuth : code === 'PROVIDER_RATE' ? t.errorRate
    : code === 'PROVIDER_QUOTA' ? t.errorQuota : code === 'PROVIDER_MODEL' ? t.errorModel : fallback;
  return `HTTP ${error.status} · ${message}`;
}

export async function listModels(input: WritingModelListRequest, signal: AbortSignal) {
  const response = await fetch('/api/writing/models', {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  });
  if (!response.ok) throw await failure(response);
  return writingModelListResponse.parse(await response.json()).models;
}

export async function streamWriting(input: z.input<typeof writingAiRequest>, signal: AbortSignal, render: (text: string) => void) {
  return streamProvider('/api/writing/generate', writingAiRequest.parse(input), signal, render);
}

export async function streamProvider(path: AssistantPath, input: unknown, signal: AbortSignal, render?: (text: string) => void) {
  return (await providerReply(path,input,signal,render)).text;
}

// Grading and illustration have no skill or excerpt turns. Retry only malformed
// tool arguments, under the same cancellation deadline and before any mutation.
export async function validatedReply<T>(path:'/api/ai/grade'|'/api/ai/growth', input:object, signal:AbortSignal,
  parse:(raw:string)=>T|Promise<T>, retryable:(error:unknown)=>boolean) {
  for (let retry=false; ; retry=true) {
    signal.throwIfAborted();
    let native = false;
    try {
      const reply = await providerReply(path,retry ? {...input,retryTool:true} : input,signal);
      native = reply.native;
      signal.throwIfAborted();
      return await parse(reply.text);
    } catch (error) {
      if (retry || !(error instanceof Error && error.message === 'INVALID_TOOL' || native && retryable(error))) throw error;
    }
  }
}

async function providerReply(path: AssistantPath, input: unknown, signal: AbortSignal, render?: (text: string) => void) {
  const response = await fetch(path, {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  }).catch(error=>{
    signal.throwIfAborted();
    if (error instanceof TypeError) throw Error('PROVIDER_NETWORK');
    throw error;
  });
  if (!response.ok || !response.body) throw await failure(response);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const events = providerEvents();
  const tool = toolAccumulator(path);
  let answer = '', complete = false, finished = false, called = false;
  try {
    while (!complete) {
      const { done, value } = await reader.read().catch(error=>{
        signal.throwIfAborted();
        if (error instanceof TypeError) throw Error('PROVIDER_INTERRUPTED');
        throw error;
      });
      signal.throwIfAborted();
      for (const event of events(done ? '\n\n' : value)) {
        if (event === '[DONE]') { complete = true; break; }
        if (event.error || event.type === 'error') throw new Error('PROVIDER_ERROR');
        const finish = event.choices?.[0]?.finish_reason;
        const stop = event.delta?.stop_reason;
        if ((finish != null && finish !== 'stop' && finish !== 'tool_calls') || (stop != null && !['end_turn','stop_sequence','tool_use'].includes(stop))) throw new Error('PROVIDER_INTERRUPTED');
        if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
          tool.start(event.index,event.content_block.name,event.content_block.input);
        }
        if (event.delta?.type === 'input_json_delta') tool.delta(event.index,event.delta.partial_json);
        if (event.functionCall) tool.start(0,event.functionCall.name,event.functionCall.args);
        const calls = event.choices?.[0]?.delta?.tool_calls;
        if (calls != null && !(Array.isArray(calls) && calls.length === 0)) {
          if (!Array.isArray(calls) || calls.length !== 1 || !calls[0]) throw Error('INVALID_TOOL');
          tool.openai(calls[0].index ?? 0,calls[0].function ?? {});
        }
        if (finish === 'tool_calls' || stop === 'tool_use') called = true;
        const part = event.choices?.[0]?.delta?.content ?? event.delta?.text;
        if (typeof part === 'string') {
          answer += part;
          if (answer.length > 200_000) throw new Error('PROVIDER_CAPACITY');
          render?.(answer);
          signal.throwIfAborted();
        }
        if (finish === 'stop' || finish === 'tool_calls') finished = true;
        if (event.type === 'message_stop') { complete = true; break; }
      }
      if (done) break;
    }
    if (!(complete || finished)) throw new Error('PROVIDER_INTERRUPTED');
    const args = tool.result(called);
    if (args) return {text:args,native:true};
    if (!answer.trim()) throw new Error('PROVIDER_INTERRUPTED');
    return {text:answer,native:false};
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
