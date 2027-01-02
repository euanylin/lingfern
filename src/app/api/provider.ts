import type { TextKey } from '../useMessageKey';
import type { WritingCopy } from '../writing/copy';
import { retryRead } from './retry';
import { agentProgress, assistantBody } from './request';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { z } from 'zod';
import { writingAiRequest, writingModelListResponse, writingRequestBytes, type WritingModelListRequest } from '../../shared/writingAi';
import { closeTools, runTools, type McpInput } from './toolLoop';
export type { McpInput } from './toolLoop';
import { containsCredential, envelope, type AssistantPath } from '../../shared/assistant';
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

export type ReplyFailure = {
  structure?: TextKey<ReturnType<typeof messages<'structure'>>['en']>;
  writing?: TextKey<WritingCopy>;
  status?: number;
};

// Store only known keys and status codes so late replies follow the current language.
export function describeReplyFailure(error: unknown): ReplyFailure {
  if (!(error instanceof Error)) return {};
  const status = error instanceof ProviderFailure ? error.status : undefined;
  if (error.name === 'TimeoutError' || status === 408 || status === 504) return { structure: 'timeout' };
  switch (error.message) {
    case 'PROVIDER_INTERRUPTED': return { structure: 'incompleteReply' };
    case 'PROVIDER_INVALID': case 'INVALID_TOOL': return { structure: 'replyFormat' };
    case 'PROVIDER_EMPTY': return { structure: 'emptyReply' };
    case 'PROVIDER_OUTPUT_LIMIT': case 'PROVIDER_CAPACITY': return { structure: 'outputLimit' };
    case 'PROVIDER_BLOCKED': return { structure: 'blockedReply' };
    case 'PROVIDER_ERROR': return { structure: 'providerError' };
    case 'PROVIDER_NETWORK': return { structure: 'connectionError' };
    case 'PROVIDER_UNAVAILABLE': return { structure: 'connectionError', status };
    case 'PROVIDER_AUTH': return { writing: 'errorAuth', status };
    case 'PROVIDER_RATE': return { writing: 'errorRate', status };
    case 'PROVIDER_QUOTA': return { writing: 'errorQuota', status };
    case 'PROVIDER_MODEL': return { writing: 'errorModel', status };
    case 'AGENT_BUSY': return { writing: 'agentBusy' };
    case 'SHARING_RATE_LIMITED': return { writing: 'errorRate' };
    case 'MCP_CHANGED': return { writing: 'mcpReconnect' };
    case 'MCP_ENDPOINT_DISABLED': return { writing: 'mcpDisabled' };
    case 'AGENT_CONNECTION': return { writing: 'agentConnection' };
    case 'AGENT_FAILED': return { writing: 'agentFailure' };
    case 'CONTEXT': return { writing: 'contextLimit' };
    case 'SECRET': return { structure: 'privateData' };
    case 'SKILL_UNAVAILABLE': return { structure: 'skillUnavailable' };
    default: return { status };
  }
}

export function formatReplyFailure({ structure, writing, status }: ReplyFailure, locale: Locale, fallback: string) {
  const message = structure ? messages('structure')[locale][structure] : writing ? messages('writing')[locale][writing] : fallback;
  return status === undefined ? message : `HTTP ${status} · ${message}`;
}

export function replyFailureText(error: unknown, locale: Locale, fallback: string) {
  return formatReplyFailure(describeReplyFailure(error), locale, fallback);
}

export async function listModels(input: WritingModelListRequest, signal: AbortSignal) {
  return retryRead(signal,async()=>{
    const response=await fetch('/api/writing/models',{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(input),signal:AbortSignal.any([signal,AbortSignal.timeout(35_000)]),
    });
    if (!response.ok) throw await failure(response);
    const models=writingModelListResponse.parse(await response.json()).models;
    signal.throwIfAborted();
    return models;
  });
}

export async function streamWriting(input: z.input<typeof writingAiRequest>, signal: AbortSignal, render: (text: string) => void) {
  return streamProvider('/api/writing/generate', writingAiRequest.parse(input), signal, render);
}

export async function streamProvider(path: AssistantPath, input: unknown, signal: AbortSignal, render?: (text: string) => void) {
  return (await providerReply(path,input,signal,render)).text;
}

// Tool consent is scoped to this turn and never repeated during repair.
export async function resolveMcp(mcp: McpInput | undefined, path: AssistantPath, prepare: () => object,
  signal: AbortSignal, guard?: () => void) {
  if (!mcp || typeof mcp === 'string') return mcp;
  const check = () => { signal.throwIfAborted(); guard?.(); };
  try {
    check();
    const offers='offers' in mcp?mcp.offers:[mcp];
    const keys=offers.flatMap(item=>item.keys);
    const body=prepare();
    const data=Object.fromEntries(Object.entries(body).filter(([k])=>!['key','pairing'].includes(k)));
    if (containsCredential(JSON.stringify(data),keys)) throw Error('SECRET');
    if ('offers' in mcp) return await runTools(offers,signal,check,async mcpPlan=>
      (await providerReply(path,{...body,mcpPlan},signal)).text);
    await mcp.checkServer?.();
    check();
    if (containsCredential(JSON.stringify(mcp.tool),keys)) throw Error('SECRET');
    const {text}=await providerReply(path,{...body,mcpTool:mcp.tool},signal);
    check();
    const parsed=z.strictObject({arguments:z.record(z.string(),z.unknown())}).safeParse(envelope(text));
    if (!parsed.success) throw Error('INVALID_TOOL');
    const args=JSON.stringify(parsed.data.arguments,null,2);
    if (args.length>8000) throw Error('CONTEXT');
    if (containsCredential(args,keys)) throw Error('SECRET');
    const reviewed=await mcp.review(args,signal,check);
    check();
    const result=typeof reviewed==='string'?reviewed:reviewed.result;
    if (containsCredential(result,keys)) throw Error('SECRET');
    return result;
  } finally { closeTools(mcp); }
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
  if (input && typeof input==='object' && 'provider' in input && input.provider==='mcp') {
    const {agentReply}=await import('./agentReply');
    const progress=agentProgress.get(signal);
    try { return await agentReply(path,input,AbortSignal.any([signal,AbortSignal.timeout(305_000)]),progress); }
    finally {progress?.();}
  }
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
    method: 'POST', credentials: 'omit',cache:'no-store',redirect:'error', priority: 'high', headers: { 'Content-Type': 'application/json' },
    body: assistantBody(input, writingRequestBytes), signal,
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
