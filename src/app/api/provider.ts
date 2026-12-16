import type { WritingCopy } from '../writing/copy';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { z } from 'zod';
import { writingAiRequest, writingModelListResponse, type WritingModelListRequest } from '../../shared/writingAi';
import type { AssistantPath } from '../../shared/assistant';
import { failureCodes, replyDecoder } from '../../shared/providerStream';

class ProviderFailure extends Error {
  constructor(code: string, readonly status: number) { super(code); }
}

export function needsProviderSettings(error: unknown) {
  return error instanceof Error && (error.message === 'PROVIDER_AUTH' || error.message === 'PROVIDER_MODEL');
}

async function failure(response: Response) {
  const fallback = (status:number) => status === 401 || status === 403 ? failureCodes.auth :
    status === 402 ? failureCodes.quota : status === 429 ? failureCodes.rate :
    status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_REJECTED';
  try {
    const body = await response.json() as { reason?: keyof typeof failureCodes; status?: number };
    const status = Number.isInteger(body.status) && body.status! >= 400 && body.status! < 600 ? body.status! : response.status;
    return new ProviderFailure(body.reason && Object.hasOwn(failureCodes,body.reason) ? failureCodes[body.reason] : fallback(status), status);
  } catch { return new ProviderFailure(fallback(response.status), response.status); }
}

export function providerFailureText(error: unknown, t: WritingCopy, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  const code = error.message;
  const message = code === 'PROVIDER_AUTH' ? t.errorAuth : code === 'PROVIDER_RATE' ? t.errorRate
    : code === 'PROVIDER_QUOTA' ? t.errorQuota : code === 'PROVIDER_MODEL' ? t.errorModel : fallback;
  return error instanceof ProviderFailure ? `HTTP ${error.status} · ${message}` : message;
}

// Replies share one protocol, even when the surface has its own validation errors.
export function replyFailureText(error: unknown, locale: Locale, fallback: string) {
  const t = messages('structure')[locale], writing = messages('writing')[locale];
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') return t.timeout;
    switch (error.message) {
      case 'PROVIDER_INTERRUPTED': return t.incompleteReply;
      case 'PROVIDER_INVALID': case 'INVALID_TOOL': return t.replyFormat;
      case 'PROVIDER_EMPTY': return t.emptyReply;
      case 'PROVIDER_OUTPUT_LIMIT': return t.outputLimit;
      case 'PROVIDER_BLOCKED': return t.blockedReply;
      case 'PROVIDER_ERROR': return t.providerError;
      case 'PROVIDER_NETWORK': return t.connectionError;
      case 'PROVIDER_CAPACITY': return t.outputLimit;
      case 'CONTEXT': return writing.contextLimit;
      case 'SECRET': return t.privateData;
      case 'SKILL_UNAVAILABLE': return t.skillUnavailable;
    }
  }
  return providerFailureText(error, writing, fallback);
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

// A logical turn shares cancellation and a single repair budget across all
// reads and refinements. Only a completed, validated result leaves this loop.
export const continueTurn = Symbol('continue');
type Exchange<T> = {
  path: AssistantPath; signal: AbortSignal; guard?: () => void;
  prepare: (repair: boolean) => object;
  parse: (text: string) => T | typeof continueTurn | Promise<T | typeof continueTurn>;
  repair: (error: unknown, native: boolean, text?: string) => boolean;
};

export async function exchange<T>({path,signal,guard,prepare,parse,repair}: Exchange<T>):Promise<T> {
  const check = () => { signal.throwIfAborted(); guard?.(); };
  let repairing = false;
  // At most one skill expansion, one excerpt and one repair after the initial call.
  for (let step = 0; step < 4; step++) {
    check();
    const body = prepare(repairing);
    let reply;
    try {
      reply = await providerReply(path,body,signal);
      check();
      const result = await parse(reply.text);
      check();
      if (result !== continueTurn) return result;
    } catch (error) {
      check();
      if (repairing || !repair(error,reply?.native ?? false,reply?.text)) throw error;
      repairing = true;
    }
  }
  throw Error('INVALID_RESPONSE');
}

export function validatedReply<T>(path:'/api/ai/grade'|'/api/ai/growth', input:object, signal:AbortSignal,
  parse:(raw:string)=>T|Promise<T>, retryable:(error:unknown)=>boolean) {
  return exchange<T>({path,signal,prepare:retry=>retry ? {...input,retryTool:true} : input,parse,
    repair:(error,native)=>error instanceof Error && error.message === 'INVALID_TOOL' || native && retryable(error)});
}

async function providerReply(path: AssistantPath, input: unknown, signal: AbortSignal, render?: (text: string) => void) {
  signal.throwIfAborted();
  // A running stream has no wall-clock deadline. Cancel a stalled connection
  // even when a provider never sends the first byte or stops mid-reply.
  const idle = new AbortController();
  const active = AbortSignal.any([signal,idle.signal]);
  let timer:ReturnType<typeof setTimeout>;
  const progress = () => {
    clearTimeout(timer);
    timer = setTimeout(() => idle.abort(new DOMException('No response data','TimeoutError')),300_000);
  };
  progress();
  try { return await readReply(path,input,active,progress,render); }
  finally { clearTimeout(timer!); }
}

async function readReply(path:AssistantPath,input:unknown,signal:AbortSignal,progress:()=>void,render?:(text:string)=>void) {
  const response = await fetch(path, {
    method: 'POST', credentials: 'omit', priority: 'high', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  }).catch(error=>{
    signal.throwIfAborted();
    if (error instanceof TypeError) throw Error('PROVIDER_NETWORK');
    throw error;
  });
  if (!response.ok || !response.body) throw await failure(response);
  progress();
  const reader = response.body.getReader();
  const decoder = replyDecoder(path);
  // Fetch polyfills and intermediary streams need not cancel a pending read
  // when the request signal aborts. Release the consumer independently.
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort',cancel,{once:true});
  let text = '';
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value } = await reader.read().catch(error=>{
        signal.throwIfAborted();
        // Flush a final line after a reset, still requiring explicit completion.
        if (error instanceof TypeError) return { value: undefined };
        throw error;
      });
      signal.throwIfAborted();
      if (value?.byteLength) progress();
      for (const frame of decoder.push(value)) {
        if (frame.args) return {text:frame.args,native:true};
        if (frame.text) {
          text += frame.text;
          render?.(text);
          signal.throwIfAborted();
        }
        if (frame.done) {
          if (!text.trim()) throw Error('PROVIDER_EMPTY');
          return {text,native:false};
        }
      }
    }
  } finally {
    signal.removeEventListener('abort',cancel);
    cancel();
    reader.releaseLock();
  }
}
